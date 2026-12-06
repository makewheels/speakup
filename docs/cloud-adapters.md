# 跨云运行外壳

目标：**业务代码不认云厂商，换平台只改外壳。**

## 分层

```
业务层（永不变）
  server/main.py          ASGI 应用 + 路由 + 静态托管
  server/routes/…         业务接口
  server/services/…       业务逻辑（LLM / ASR / OSS / Mongo）

外壳层（换云只改这里）
  server/adapters/serve.py    读 PORT → 启动 uvicorn
  server/scf_bootstrap        腾讯云 SCF 入口
  server/fc_bootstrap         阿里云 FC 入口

配置层（只读环境变量）
  server/config.py        所有外部依赖地址、密钥、开关都从这里取
```

## 三个硬约束（业务代码必须遵守）

1. **不 import 云厂商运行时 SDK**：`main.py` / `routes/` / `services/` 里不出现 `tencentcloud`、`aliyunsdk*`、`fc2` 之类的包。对象存储只通过 `oss2`（S3 兼容层），数据库只通过 `motor`（标准 Mongo 协议）——这两者换云不变。
2. **不写本地持久盘**：临时文件一律 `tempfile`，用完即删；上传/下载走对象存储。云函数实例随时回收，盘上的东西会消失。
3. **不起常驻后台线程**：需要异步做的事（如通知队列）改成「请求内 flush 或定时触发器」，不能依赖进程常驻。

## 平台映射

| | 腾讯云 SCF | 阿里云 FC | 本地 |
|---|---|---|---|
| 入口 | `scf_bootstrap` | `fc_bootstrap` | `python -m adapters.serve` |
| 端口 | 9000 | 9000 | 3001 |
| 运行时 | Web 函数代码包，目标 Python 3.12 | Custom Runtime | 本机 Python |
| 环境变量 | 函数配置 | 函数配置 | `.env` |
| 日志 | stdout → CLS（可选，不投递则免费） | stdout → SLS（可选） | 控制台 |

**换云动作清单**：把 `fc_bootstrap` 指给 FC 的自定义运行时、在 FC 里重配一份环境变量、对象存储换成 OSS/S3 兼容端点。业务代码零改动。

## SCF 冷启动对比包

在仓库根目录执行 `uv run --no-project --python 3.12 scripts/build_scf.py`，产物为 `build/speakup-code.zip`。依赖从 `server/uv.lock` 导出，目标为 Linux x86_64、glibc 2.28、CPython 3.12。ZIP 根目录的 `scf_bootstrap` 权限为 `0755`，由它启动 `main:app`。本地监听回环地址，SCF 环境监听所有接口，端口固定为 9000。当前产物覆盖后端，离线 IP 归属地数据库可以通过运行时配置提供。

包内的解释器由部署环境提供。腾讯云公开的创建函数 API 将 Python 3.10 列为最高的内置 Python 版本，云端实验仍需确认目标 Web 函数能提供兼容的 3.12 解释器。[腾讯云创建函数 API](https://cloud.tencent.com/document/api/583/18586)

## 为什么不直接用厂商的 "Web 函数" 适配器

阿里云 FC 的 HTTP 事件格式、腾讯云 SCF 的 API 网关事件格式、两者的 handler 签名都不一样。如果业务代码里出现 `mangum` / `fc_handler`，换云就要改业务代码。

两个平台都由启动脚本启动 Uvicorn，再由平台把请求转发给 Web 服务。

## 配置项约定

| 变量 | 用途 | 备注 |
|---|---|---|
| `PORT` | FC 和通用适配器的监听端口 | FC 默认 9000，通用适配器默认 3001 |
| `MONGO_URI` | Mongo 连接串 | 腾讯云走 VPC 内网，阿里云走公网或对等连接 |
| `OSS_*` | 对象存储 | 换成 OSS 兼容端点即可 |
| `LOG_DIR` | 日志目录 | 云函数里设成 `/tmp`，或干脆只打 stdout |
| `NOTIFY_ENABLED` | 通知开关 | 当前为 false |
