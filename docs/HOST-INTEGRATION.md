# 宿主接入与权限清单

> 当前开发进度：V2-only。插件面板入口为 `static/house-v2/index.html`，
> 本地调试入口为 `start-dev.bat`。完整状态见 [`ASSET-PROGRESS.md`](./ASSET-PROGRESS.md)。

`neko_cabinworld` 是一个纯 HTML 生活模拟插件。V2 的 Three.js 场景负责连续住宅、
家具、光照和角色渲染，Python 插件负责时间、身体、金钱、背包、存档和工具回执。

## 红线

- 不写 N.E.K.O 本体记忆库、对话数据库或角色记忆卡。
- 猫娘可见台词只通过宿主当前人设生成；插件返回事实和 `summary`。
- 不截屏、不读取桌面、不注入键鼠、不启动游戏进程、不使用 DLL。
- 小屋存档只写 `data_path("saves")`。

## 权限清单

| 权限 | 用途 | 约束 |
|---|---|---|
| `state:read` | HTML 面板读取小屋状态 | 只读 UI surface |
| `action:call` | 面板移动、互动、购买、吃东西和停止 | 所有输入经过后端校验 |
| `@llm_tool` | 聊天中调用 `cabin_world` | 只操作插件自身世界 |
| 插件数据目录 | 每个用户的小屋存档 | 会话键隔离；不写宿主记忆 |
| 本地时间 | 身体自然衰减和每日零花钱 | 不读取日志或外部世界状态 |

世界内容全部来自插件内 `static/world.json`：住宅的玄关、客厅、卧室、厨房、卫生间、
阳台，室外五个生活场景、家具动作、餐厅菜单和商品均不依赖外部服务。

住宅通过 `house_map.links` 组成双向连接图。每个门带有 `to_room`、目标到达点
`arrival.x/y` 和 `arrival.facing`；移动时先走到门边，再切换房间。家具的
`collision.width/height` 同时供后端数据校验和前端自由行走避障使用。

`snapshot()` 额外返回：

- `journey`：`to_exit`、`map`、`walking` 或 `house_walk` 阶段。
- `house_map`：住宅入口和双向连接关系。
- `object_states`：当前房间家具最近一次使用状态。
- `environment.lighting`：全住宅统一的窗户光、灯光和色温。
- `lifecycle`：`idle`、`moving`、`acting` 或 `settling`。
电玩城的翻牌与扫雷由 Python 保留答案和结算，HTML 只收到脱敏后的可渲染状态；五子棋、
中国象棋和国际象棋由插件内独立规则模块推进。

天气、季节、户外状态、每日特价和口味记忆同样由后端计算。宿主人设只负责把这些事实说成
当前猫娘的口吻，不应自行编造未完成的活动、隐藏雷位、未揭开的牌面或不存在的好感变化。

多住户和访客邀请当前关闭。`core/adapters.py` 提供 `ResidentAdapter` 与
`VisitorAdapter` 协议，当前只实现单猫娘住户和明确拒绝邀请的保留适配器；以后接入
多住户时不需要改动房间、动作和推送主流程。

面板调用 `cabin_action` 时支持 `mini_start`、`mini_flip`、`mini_reveal` 和
`mini_quit`。`mini_flip` / `mini_reveal` 只接收格子序号，隐藏答案不会通过
`get_cabin_state` 或 `snapshot()` 返回。

每日目标通过 `claim_daily` 领取，参数 `task` 使用快照中 `daily.tasks[].id`；奖票兑换通过
`redeem_prize`，参数 `prize` 使用 `arcade.prizes[].id`。两项动作都会返回更新后的完整状态。
奖票、已兑换奖品、每日印章和当天进度均写入该用户自己的小屋存档。

猫娘亲密互动使用 `pet_cat` 与 `company`。快照中的 `affection` 给出冷却是否结束和剩余秒数，
`bond` 给出 0–100 的默契值与当前关系等级，`daily.wish` 是猫娘当天自己的心愿，
`bond_events` 是最近的关系记录。宿主人设负责把这些事实转换成当前猫娘的口吻，
插件不生成固定台词，也不写入宿主记忆库。

## 当前默认状态

- 无桌面截图。
- 无网络请求。
- 无本机进程启动。
- 无输入注入。
- 无可执行二进制文件；角色 GLB/VRM、图片和动画资源均为插件内静态素材。
- HTML 前端只同源请求宿主 `/runs`。

插件面板入口固定为 `static/house-v2/index.html`。调试阶段可运行
`start-dev.bat`，由本地服务提供同源 `/runs` 接口；该入口只用于开发，不写入宿主数据。

## 回滚

- 停用插件即停止所有面板与工具入口。
- 删除插件 `data_path("saves")` 可清空所有小屋进度。
