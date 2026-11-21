# 猫娘小屋世界

N.E.K.O 的 HTML 原生生活模拟插件。它把 Cabin World 的核心玩法重新实现为独立的浏览器小世界：猫娘拥有身体、零花钱和一间自己的房子，会去公园、逛小卖部、互动并记录每天做了什么。

## 为什么不用 Godot Web

当前 Cabin World 是约 148MB 的 Godot 原生项目，依赖 TCP、本地文件和原生窗口。N.E.K.O 插件市场又不接收 `.wasm`、`.exe` 等二进制文件。因此本项目保留玩法幻想，重新实现为：

- Phaser + TypeScript：房间、角色移动和动画。
- HTML + CSS：状态、背包、日志和操作层。
- Python：唯一可信的游戏状态机、存档和聊天工具。
- 程序化占位美术：先验证玩法，后续可整体替换为正式原创素材。

## 玩法

- 六项身体状态：饱腹、水分、开心、精力、平静、温暖。
- 三个首版场景：小屋、公园、小卖部。
- 家具互动、计时任务、每日零花钱、背包购买与食用。
- 每个渠道/用户独立存档。
- 支持 HTML 点击和 `cabin_world` LLM 工具。

运行配置位于 `data/config/game.json`，用户存档位于插件 `data_path("saves")`。

## 开发

```powershell
npm install
npm run build
python -m pytest -q tests
```

前端源码在 `frontend-src/`，构建后的插件静态面板在 `static/`。

## 规范化检查

```powershell
$env:PYTHONPATH = "E:\pythonxx\tkry\neko源码\N.E.K.O"
python -m plugin.neko_plugin_cli check .
python -m plugin.neko_plugin_cli build . -o dist\neko_cabinworld.neko-plugin
```

`data/config/game.json` 是实际运行配置；`config.example.toml` 只记录字段，不参与运行。
