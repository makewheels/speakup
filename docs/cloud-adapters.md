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
| 运行时 | Custom Runtime（Python 3.12） | Custom Runtime | 本机 Python |
| 环境变量 | 函数配置 | 函数配置 | `.env` |
| 日志 | stdout → CLS（可选，不投递则免费） | stdout → SLS（可选） | 控制台 |

**换云动作清单**：把 `fc_bootstrap` 指给 FC 的自定义运行时、在 FC 里重配一份环境变量、对象存储换成 OSS/S3 兼容端点。业务代码零改动。

## 为什么不直接用厂商的 "Web 函数" 适配器

阿里云 FC 的 HTTP 事件格式、腾讯云 SCF 的 API 网关事件格式、两者的 handler 签名都不一样。如果业务代码里出现 `mangum` / `fc_handler`，换云就要改业务代码。

改成「都跑一个监听端口的进程」之后，平台只负责把请求转给 9000，适配层只有三行 `uvicorn.run`。

## 配置项约定

| 变量 | 用途 | 备注 |
|---|---|---|
| `PORT` | 监听端口 | 云函数 9000，本地 3001 |
| `MONGO_URI` | Mongo 连接串 | 腾讯云走 VPC 内网，阿里云走公网或对等连接 |
| `OSS_*` | 对象存储 | 换成 OSS 兼容端点即可 |
| `LOG_DIR` | 日志目录 | 云函数里设成 `/tmp`，或干脆只打 stdout |
| `NOTIFY_ENABLED` | 通知开关 | 当前为 false |