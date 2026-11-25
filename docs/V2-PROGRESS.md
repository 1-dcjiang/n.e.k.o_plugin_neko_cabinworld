# 猫娘小屋 V2 开发进度

## 当前冲刺：HTML 全屋总览原型

状态：本轮完成

### 冲刺目标

在不改变 N.E.K.O 插件入口的前提下，增加一个可由浏览器直接打开的 V2 原型：

- 完整单层户型的等距三维总览
- 客厅作为视觉中心
- 点击房间后相机聚焦
- 按 Esc 或点击“全家总览”返回
- 当前六个后端房间接入现有家具与猫娘状态
- 其余五个规划房间只展示受控的结构预览，不伪造可执行交互
- 宿主可用时读取真实状态；本地 HTTP 预览时明确标注演示模式

### 本轮验收

- [x] 户型数据包含十一个房间且 ID 唯一
- [x] 页面在窄屏和 1440×900 静态截图中完整显示
- [x] 点击任意房间可进入对应构图
- [x] 返回总览后构图恢复
- [x] 六个现有房间可显示家具
- [x] 猫娘出现在宿主状态所在房间
- [x] 规划房间明确标记为“结构预览”
- [x] 实机控制台无新的未处理错误
- [x] `python -m pytest -q tests` 通过
- [x] `python -m ruff check .` 通过
- [x] JavaScript 语法检查通过

### 本轮产物

- `static/v2/index.html`：HTML V2 入口
- `static/v2/data/home-layout.json`：十一房间全屋布局
- `static/v2/js/main.js`：页面编排与宿主状态
- `static/v2/js/host-bridge.js`：N.E.K.O 状态和动作桥接
- `static/v2/js/scene/house-scene.js`：全屋 Three.js 场景
- `static/v2/js/scene/geometry.js`：房间与家具基础几何
- `static/v2/styles.css`：低遮挡 HTML 界面
- `docs/images/v2-progress-overview.png`：1440×900 全屋实机截图

## 后续冲刺

1. 家具编辑、碰撞与后端保存接入 V2
2. 补齐书房、衣帽间、客房、次卧和洗衣区后端房间数据
3. 猫娘跨房间真实移动和动作状态机
4. 动作库按需加载
5. 正式替换 `static/index.html` 入口

