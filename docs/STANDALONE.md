# 本地独立调试

> 当前开发进度：本地前端、Python 后端和 `/runs` 兼容接口已接通。
> V2 可在不启动宿主的情况下直接运行。完整状态见
> [`ASSET-PROGRESS.md`](./ASSET-PROGRESS.md)。

调试阶段可以直接双击仓库根目录的 `start-dev.bat`。脚本不需要 N.E.K.O 宿主，
会在本机启动一个标准库 Python 服务，同时提供：

- `/house-v2/`：浏览器前端。
- `/api/health`：本地后端健康状态。
- `/runs`：前端使用的运行接口兼容层。
- `data/dev-saves/`：独立调试存档，已被 Git 忽略。

脚本会优先使用 `.venv`，其次使用 `py -3`，最后使用 `python`。默认从 `5178`
开始寻找可用端口，并自动打开浏览器。

命令行用法：

```powershell
python tools/dev/standalone_server.py --port 5178
python tools/dev/standalone_server.py --port 5178 --no-browser
```

调试服务器只监听 `127.0.0.1`。按 `Ctrl+C` 停止。
