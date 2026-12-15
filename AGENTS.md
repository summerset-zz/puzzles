# 谜题求解器 · 开发说明

给想读代码或想加新谜题的人看。只想用这个站点的话，看 [README.md](README.md) 就够了。

## 技术选型

- **Vue 3**（`<script setup>`）+ **TypeScript**（`strict`，开了 `noUnusedLocals` / `noUnusedParameters`）
- **vue-router**（hash 模式）+ **Pinia**（每个谜题一个 store，切路由不丢状态）
- **Vite 7** 构建，**Vitest 3** 跑测试，**Yarn 4.9.2**
- **不引入第三方 UI 组件库**。样式集中在 `src/styles/base.css`，颜色一律走 `var(--pz-*)`，
  需要换肤时只加一个 `themes/*.css` 并在 `main.ts` import 一行。

## 分层

| 位置 | 职责 | 约束 |
| --- | --- | --- |
| `src/core/*.ts` | 求解逻辑与规则判定 | 纯函数，不碰 DOM、不读全局、不 import Vue |
| `src/presets.ts` | 内置示例 | 每个预设都必须有解，且有单测兜住 |
| `src/stores/*.ts` | 盘面状态与操作 | 只调用 core，不写算法 |
| `src/components/*.vue` | 盘面渲染 | 只负责画，不求解 |
| `src/views/*.vue` | 页面装配 | 工具栏、校验提示、结果展示 |
| `tests/*.test.ts` | 单元测试 | 每个 core 模块一份 |

盘面渲染约定：能用一条 SVG 折线表达的东西（光路、花田连线、水管、方块轮廓）就不要用
「一格一个背景色」拼 —— 后者看不出形状边界。叠加层的 `padding` / `gap` 必须和对应网格的
CSS 对写（每个网格组件顶部都有 `PAD` / `GAP` 常量，改一边就要改另一边）。

## 求解器的三条约定

1. **纯函数**：`solve(state, options) → result`。同样的输入永远同样的输出，方便单测。
2. **必须有兜底**：都要接受 `maxNodes` / `timeLimitMs`，超预算就返回 `aborted: true`，
   而不是把页面挂住。搜索结果里要能区分「确认无解」和「没算完」。
3. **结果带统计**：`nodes` / `elapsedMs` 一并返回，界面上直接显示，方便发现性能退化。

搜索量特别大的（比如花田）放 `src/workers/` 里跑，主线程只负责收发消息。

## 谜题规则（权威定义）

界面文案和求解器都以这里的描述为准。

### 方块拼图

场地形状任意（不一定是矩形），方块是标准四格 Tetris 块：`I`、`O`、`T`、`L`、`L′`、`Z`、`Z′`。
要求刚好铺满场地，不多不少。方块数量不预设，一律从 0 开始，由使用者用 ± 按钮调。
内置场地预设：4×8 矩形、8×8 十字（48 格，中心 4×4 + 四臂 4×2）、自定义 8×8。
十字盘用 `I`×1、`L`×2、`L′`×1、`Z`×2、`Z′`×2、`T`×4 可解，可用作回归基准。

### 关灯

点击一格会翻转它自己与上下左右四格。同一格点两次等于没点，因此解 =「要点击的格子集合」，
与顺序无关。求解走 GF(2) 高斯消元，能直接给出全部解。

场地**不一定是矩形**：`board.cells` 为 0 的格子叫「空缺」（游戏里面板本身缺一块），
它不参与翻转也不参与求解，`pressAt` / `solveLights` 都以 `cells` 为准。
默认预设是 6×6 全亮；换预设 / 导 ASCII 时形状直接由 `rows` 决定（`.` / 空格 = 空缺）。
改尺寸时新长出来的格子默认算场地内（`resizeLightsState` 的 `fillNew` 参数），已画好的空缺保留。

### 花田

Numberlink：每种颜色恰好两朵花，用路径连起来，路径之间不能交叉、不能共用格子。
颜色固定为 12 种（`A`–`L`），每种最多放两朵。
默认**不**要求铺满所有空格（勾选后才是经典规则）。

求解不能「一条颜色一条颜色地枚举路径」：11×11 这种空旷盘面单条路径有无穷多种绕法，
逐条枚举实测 2000 万节点也搜不出解。现在的做法是**所有颜色同时从两端往中间长，
每步只扩展「可用方向最少」的那一端**（MCV），配上「任一未完成颜色的两端仍然连通」
的剪枝；第一次用固定顺序，卡住后再随机重启（`restartLimit` 逐次放宽）。
同一道 11×11 / 7 色谜题从「20M 节点无解」变成「115 节点 4 ms」。
注意 `complete: true` 只代表「整棵树搜完了」（确认无解），随机重启时靠「这一轮没被切断」来判断。
改尺寸时新格子默认算场地内（`resizeFlowerState` 的 `fillNew`），`fillFlowerField()` 可一键把整块矩形填满；
`.` 空缺只来自 ASCII / 预设，界面里没有画场地的入口。

### 接水管

水从底边入口进入、顶边出口离开。**凡是水经过的格子，它所有的开口都必须接到另一个通水的格子**
（入口 / 出口方向除外），否则判为漏水。朝向棋盘外的开口一律判漏水。

管型只有四种：直线 `1` / 拐角 `2` / 三通 `3` / 空白 `0`（数字既是类型常量也是 ASCII 字符，
见 `PIPE_EMPTY/PIPE_I/PIPE_L/PIPE_T`）。**没有十字管**，也没有墙格。
左键点格子循环 `1→2→3→0`（`cyclePipeType(type, +1)`），右键反向 `cyclePipeType(type, -1)`。
ASCII 面板在右栏且是实时的（`AsciiPanel` 的 `live`）：文本的行列数直接决定棋盘尺寸，
宽度变了入口 / 出口会重新居中。
求解结果就地画在原盘面上：通水的那部分亮起、其余变淡（`.wwps-ppipe--dim`），不再跳出一块预览盘面。

画法约定：每格的水管是「管身 + 卡箍」两段 —— 管身从格子中心伸到格子内侧，卡箍（更粗、平头）
从那里盖到格子边缘，相邻两格的卡箍在中间那道缝里正好对接，所以看起来是 `|===|` 一节一节的。
改 `PipesGrid.vue` 的 `COLLAR` 或几档 `*Width` 时留意：卡箍长度一改，整块盘面的节奏就变了。

### 宝石

场地是矩形，每格有一个底座颜色；每格当前摆着一颗宝石，各色宝石数与各色底座数相等。
颜色固定为 5 种：`R` 红 / `Y` 黄 / `G` 绿 / `B` 蓝 / `P` 紫。
一次操作是推一整行或一整列，该行 / 列**循环移动一格**。目标：每格宝石颜色等于该格底座颜色。
**竖直方向游戏里只有「向上」**，所以求解器只生成向上的推列（向下等价于向上推「行数 − 1」次）。
结果原地画在盘面上，并用箭头 + 整行 / 整列高亮回放每一步。

### 反光镜

场地是矩形，**最外一圈永远是墙**，只能放入口或出口，且入口 / 出口不能落在四个角上。
所以一个场景只需描述：入口、出口、内部的墙、镜子（内部格子为空白 / 墙 / 镜子）。
镜子可转不可移，共 4 种朝向（`╲`、`╱` 两条对角线 + `│`、`─` 两条轴线）：

- 对角线 → 反射；
- 垂直于光线 → 透过（继续直行）；
- 平行于光线 → 挡住。

所以光线打到镜子时只有三条出路（左转 / 右转 / 直穿），每种出路唯一确定一个朝向。
求解就是沿光走 + 边走边定朝向的回溯；(格子, 入射方向) 去重防绕圈，光路可以自我交叉。
结果里不在光路上的镜子要淡化。

### 坐标

所有盘面的上方 / 左侧都画坐标标尺：列用字母（A…Z, AA…），行用数字，`A1` 是左上角。
鼠标当前格子的坐标显示在标尺左上角的框里。预设里也用同一套坐标描述格子（`parseCoord` / `coordLabel`）。

## 地图模块

不是求解题，是各场景俯视图的浏览（`#/wow-talebound/maps`）。数据层很薄：

| 位置 | 内容 |
| --- | --- |
| `public/maps/index.json` | 地图列表（`id` / `name` / `preview`），顺序即展示顺序 |
| `public/maps/<id>/manifest.json` | `cols/rows/width/height/maxZoom` + 世界坐标 `bounds` |
| `public/maps/<id>/{z}/{x}/{y}.webp` | XYZ 瓦片，**y=0 是最上面一行**，一图 20–80 张 |
| `data/maps/<id>.json` | 标注（POI + 路径），坐标是**归一化 0…1**，`u` 向右 `v` 向下 |

- 瓦片由 `warcraftwiki-puzzlesolver-py` 的 `tile_maps.py` 生成，规格见 `.notes/MAP_TILES_SPEC.md`；
  **那边改格式，这边 `src/core/map.ts` 要跟着改**。
- 坐标换算只写在 `src/core/map.ts`（`toLatLng` / `toUv`），组件里不许再乘乘除除。
- 标注数据用 `import.meta.glob('/data/maps/*.json')` 打进包，不做构建期复制。
- Leaflet 的两个坑（踩过）：默认 `CRS.Simple` 会让瓦片 y 变成负数；我们的瓦片层级从 0 开始，
  而 Leaflet 的 z0 是 1:1 —— 所以用 `Transformation(1, 0, -1, height)` + `zoomOffset: maxZoom`，
  地图缩放取 `-maxZoom … 0`。瓦片 URL 不能过 `new URL()`（会把 `{z}` 转义成 `%7Bz%7D`）。
- Leaflet 只在 `MapView.vue` 里动态 `import()`，别让它进谜题页的首屏包。

## 新增一个谜题

1. `src/core/xxx.ts` —— 数据结构、规则判定、求解器（带兜底）。
2. `tests/xxx.test.ts` —— 至少覆盖：规则判定、一个已知有解的样例、一个已知无解的样例、兜底路径。
3. `src/presets.ts` —— 加 `XXX_PRESETS` 与 `findXxxPreset()`，并让「每个预设都有解」的测试跑通。
4. `src/stores/xxx.ts` —— 盘面状态、编辑动作、`runSolve()`。
5. `src/components/XxxGrid.vue` —— 盘面渲染，`editable` 控制能否点击。
6. `src/views/wow-talebound/XxxView.vue` —— 工具栏 + 状态 + 结果。
7. 注册：`src/router/index.ts` 加子路由，`TaleboundLayout.vue` 加标签，`TaleboundHome.vue`
   加卡片，`SiteHome.vue` 的模块简介补一句。
8. `src/styles/base.css` 加样式；需要新颜色就在 `themes/*.css` 里加变量，不要在组件里写死色值。
9. 更新 `README.md` 的谜题表和使用说明。

## 提交前

```bash
yarn type:check   # 类型检查
yarn test         # 单元测试
```

`yarn build` 交给 CI 跑，本地不用执行；`dist/` 不入库。

## 分支与发布

- 主分支 `main`，推上去即由 `.github/workflows/deploy.yml` 发布到 GitHub Pages。
- 版本号在 `package.json` 的 `version`，页脚会直接读它显示，发版时改这一处即可。
- Commit 信息用 `feat:` / `fix:` / `refactor:` / `ci:` 之类的前缀。

## 版本更新与缓存（改这块之前先读）

GitHub Pages 每次部署都是**整站替换**，`assets/*-<hash>.js` 的哈希随之改变。于是：
已经打开旧页面的用户再切路由时，它要的旧 chunk 已经不存在了 —— 控制台里是
`Failed to fetch dynamically imported module`。而且 GitHub Pages **不能自定义 Cache-Control**，
HTML 默认还有约 10 分钟缓存，所以入口文档本身也可能是旧的。

现成的三层兜底（`src/update.ts` + `index.html`）：

1. `index.html` 里的内联脚本：`load` 之后 4 秒还没挂上 `#app`（旧 HTML 指向的入口 404 → 白屏，
   这时页面里没有任何自己的 JS 能跑），带 `?v=<时间戳>` 重载一次。启动成功后 `main.ts` 会清掉
   `puzzles:boot-guard` 标记，所以正常刷新不会误触发。
2. `vite:preloadError` / `router.onError` / `unhandledrejection` 三条监听捕获 chunk 失败，
   同样带 `?v=` 重载；20 秒内再失败就只显示横幅（`updateAvailable`），绝不进死循环。
3. 构建时生成 `version.json`（含 `buildId`，同一 id 通过 `define: __BUILD_ID__` 注入代码），
   页面每 5 分钟 / 回到前台时比对一次，不一致就提示「有新版本」。

关于 `?v=`：它只能绕开**入口文档**的缓存（换 URL = 换缓存键），**不能让已经 404 的 chunk 重新出现**。
所以不要指望用它修 404，也别为了「保留旧文件」去改部署流程 —— GitHub Pages 做不到增量部署，
上一次的 artifact 不会留在站点上。
