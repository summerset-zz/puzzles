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
要求刚好铺满场地，不多不少。内置的十字形示例为 48 格 / 12 块
（`I`×1、`L`×2、`L′`×1、`Z`×2、`Z′`×2、`T`×4），可用作回归基准。

### 关灯

点击一格会翻转它自己与上下左右四格。同一格点两次等于没点，因此解 =「要点击的格子集合」，
与顺序无关。

### 花田

Numberlink：每种颜色恰好两朵花，用路径连起来，路径之间不能交叉、不能共用格子。
默认要求铺满所有空格（可关闭）。

### 接水管

水从底边入口进入、顶边出口离开。**凡是水经过的格子，它所有的开口都必须接到另一个通水的格子**
（入口 / 出口方向除外），否则判为漏水。朝向棋盘外的开口一律判漏水。
结果只呈现连通入口与出口的那部分水路。

### 宝石

场地是矩形，每格有一个底座颜色；每格当前摆着一颗宝石，各色宝石数与各色底座数相等。
一次操作是推一整行或一整列，该行 / 列**循环移动一格**。目标：每格宝石颜色等于该格底座颜色。
求解给出最少步数与每一步的方向。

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
