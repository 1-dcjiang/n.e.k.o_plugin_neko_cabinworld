# 猫娘小屋世界（开发草稿）

> 当前版本只用于玩法开发和浏览器测试，尚未达到发布与打包阶段。

N.E.K.O 的 HTML 原生生活模拟插件。它把 Cabin World 的核心玩法重新实现为独立的浏览器小世界：猫娘拥有身体、零花钱和一间自己的房子，会去公园、逛小卖部、互动并记录每天做了什么。

## 为什么不用 Godot Web

当前 Cabin World 是约 148MB 的 Godot 原生项目，依赖 TCP、本地文件和原生窗口。N.E.K.O 插件市场又不接收 `.wasm`、`.exe` 等二进制文件。因此本项目保留玩法幻想，重新实现为：

- 原生 HTML + CSS + Canvas：房间、角色移动和动画。
- Python：唯一可信的游戏状态机、存档和聊天工具。
- 程序化占位美术：先验证玩法，后续可整体替换为正式原创素材。

运行时不依赖 Node.js、npm、Phaser 或前端构建器。

## 玩法

- 六项身体状态：饱腹、水分、开心、精力、平静、温暖。
- 六个生活场景：小屋、公园、小卖部、汤屋、电玩城、餐厅。
- 家具互动、计时任务、每日零花钱、背包购买与食用。
- 餐厅点餐、随机电玩结果、温泉恢复、昼夜和天气信息。
- 每个渠道/用户独立存档。
- 支持 HTML 点击和 `cabin_world` LLM 工具。

运行配置位于 `data/config/game.json`，用户存档位于插件 `data_path("saves")`。

## 开发

```powershell
python -m pytest -q tests
```

HTML、CSS、Canvas 脚本和世界数据都直接位于 `static/`，修改后刷新面板即可。

## 开发检查

```powershell
$env:PYTHONPATH = "E:\pythonxx\tkry\neko源码\N.E.K.O"
python -m plugin.neko_plugin_cli check .
```

`data/config/game.json` 是实际运行配置；`config.example.toml` 只记录字段，不参与运行。
