"""跨云运行外壳：把 ASGI 应用跑成「监听一个端口」的服务。

设计原则（换云只改这一层）：
  1. 业务代码（main.py / routes / services）只依赖 ASGI，不认识任何云厂商 SDK；
  2. 平台差异全部收敛在 adapters/ 里：拿到端口号、启动服务、其余什么都不做；
  3. 端口从环境变量读，默认 9000（腾讯云 SCF、阿里云 FC 的自定义运行时都用 9000）；
  4. 不写本地持久盘、不起常驻后台线程——云函数随时会被回收。

接入方式：
  - 本地开发：python -m adapters.serve        （PORT 默认 3001）
  - 腾讯云 SCF：scf_bootstrap 调本模块，SCF 会把外部请求转到 9000
  - 阿里云 FC：fc_bootstrap 调本模块，同样是 9000
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

# 让 `from main import app` 在任何工作目录下都能找到 server/
SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))


def serve(default_port: int = 9000) -> None:
    import uvicorn

    port = int(os.getenv("PORT", str(default_port)))
    host = os.getenv("HOST", "0.0.0.0")
    # 云函数里不要 reload；本地可以设 RELOAD=1
    reload_flag = os.getenv("RELOAD") == "1"
    workers = int(os.getenv("WEB_CONCURRENCY", "1"))

    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=reload_flag,
        workers=workers if not reload_flag else None,
        log_level=os.getenv("LOG_LEVEL", "info"),
        access_log=os.getenv("ACCESS_LOG", "0") == "1",
    )


if __name__ == "__main__":
    serve()