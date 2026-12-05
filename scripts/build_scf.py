#!/usr/bin/env python3
"""将 SpeakUp 后端和锁定的生产依赖打包为 SCF Web 函数 ZIP。"""

import shutil
import signal
import subprocess
import tomllib
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "server"
OUTPUT = ROOT / "build" / "speakup-code.zip"
PYTHON_VERSION = "3.12"
SCF_PLATFORM = "x86_64-manylinux_2_28"


def install_dependencies(stage: Path, work: Path) -> None:
    requirements = work / "requirements.txt"
    subprocess.run(
        [
            "uv", "export", "--locked", "--python", PYTHON_VERSION, "--no-dev", "--no-emit-project",
            "--no-emit-package", "crcmod", "--no-header", "--format", "requirements.txt",
            "--output-file", str(requirements), "--quiet",
        ],
        cwd=SERVER,
        check=True,
    )
    subprocess.run(
        [
            "uv", "pip", "install", "--target", str(stage), "--python", PYTHON_VERSION,
            "--python-version", PYTHON_VERSION, "--python-platform", SCF_PLATFORM,
            "--no-deps", "--require-hashes", "--only-binary", ":all:",
            "--no-binary", "aliyun-python-sdk-core,oss2", "-r", str(requirements),
        ],
        cwd=SERVER,
        check=True,
    )
    install_crcmod(stage, requirements)


def install_crcmod(stage: Path, requirements: Path) -> None:
    # crcmod 只有源码包。先在构建机安装锁定版本，再保留其跨平台纯 Python 实现。
    with (SERVER / "uv.lock").open("rb") as lock_file:
        lock = tomllib.load(lock_file)
    crcmod = next(package for package in lock["package"] if package["name"] == "crcmod")
    version = crcmod["version"]
    requirements.write_text(f"crcmod=={version} --hash={crcmod['sdist']['hash']}\n", encoding="utf-8")
    subprocess.run(
        [
            "uv", "pip", "install", "--target", str(stage), "--python", PYTHON_VERSION,
            "--python-version", PYTHON_VERSION, "--no-deps", "--require-hashes", "-r", str(requirements),
        ],
        cwd=SERVER,
        check=True,
    )
    for extension in (stage / "crcmod").glob("_crcfunext*"):
        extension.unlink()
    record = stage / f"crcmod-{version}.dist-info" / "RECORD"
    entries = record.read_text(encoding="utf-8").splitlines(keepends=True)
    record.unlink()
    record.write_text("".join(line for line in entries if not line.startswith("crcmod/_crcfunext")), encoding="utf-8")


def copy_server(stage: Path) -> None:
    for name in ("config.py", "logging_config.py", "main.py", "scf_bootstrap"):
        shutil.copy2(SERVER / name, stage / name)
    for name in ("adapters", "db", "routes", "services", "utils"):
        shutil.copytree(
            SERVER / name, stage / name,
            ignore=shutil.ignore_patterns("__pycache__", ".*", "*.pyc"),
        )
    (stage / "data").mkdir()
    for source in sorted((SERVER / "data").glob("*.yaml")):
        shutil.copy2(source, stage / "data" / source.name)
    (stage / "scf_bootstrap").chmod(0o755)
    # 前端静态文件：镜像里由 Dockerfile 拷到 /app/static，代码包要自己带上
    dist = ROOT / "web" / "dist"
    if dist.is_dir():
        shutil.copytree(dist, stage / "static")
    else:
        print("警告：web/dist 不存在，包内将没有前端页面（先 pnpm build）")


def main() -> None:
    with TemporaryDirectory(prefix="speakup-scf-") as directory:
        work = Path(directory)
        stage = work / "package"
        stage.mkdir()
        install_dependencies(stage, work)
        copy_server(stage)

        archive = work / OUTPUT.name
        with ZipFile(archive, "w", ZIP_DEFLATED) as package:
            for path in sorted(stage.rglob("*")):
                relative = path.relative_to(stage)
                if path.is_file() and relative.parts[0] != "bin" and path.suffix not in {".lock", ".pyc"}:
                    package.write(path, relative)
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(archive, OUTPUT)
    size = OUTPUT.stat().st_size
    print(f"{OUTPUT}  {size:,} bytes ({size / 1024**2:.2f} MiB)")


def terminate(signum: int, _frame: object) -> None:
    raise SystemExit(128 + signum)


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, terminate)
    main()
