# warcraftwiki-puzzlesolver

四个解谜工具的集合，部署在 GitHub Pages 上。

1. **方块拼图** —— 用标准 Tetris 方块铺满不规则场地。
2. **关灯（Lights Out）** —— 给定场地与初始灯态，给出要点击的格子及顺序。
3. **花田（Numberlink / 数连）** —— 每种颜色两朵花，用不相交的路径连起来。
4. **接水管** —— 旋转管道，把入口的水引到出口，且不能漏水。
5. **宝石** —— 推行 / 推列，把宝石挪到同色的底座上。

## 技术栈

Vue 3（`<script setup>`）+ vue-router（hash 模式）+ Pinia + Vite 7 + TypeScript。

- 求解逻辑全部在 `src/core/`，不依赖框架，可以单独测试。
- 每个玩法一个 Pinia store，切换路由不会丢状态。

## 命令

| 命令 | 作用 |
| --- | --- |
| `yarn dev` | Vite 开发服务器（<http://localhost:5180>） |
| `yarn test` | Vitest 单测（只测 core 逻辑） |
| `yarn type:check` | `vue-tsc --noEmit` |
| `yarn build` | 类型检查 + 构建到 `dist/` |
| `yarn preview` | 本地预览构建产物 |

## 部署到 GitHub Pages

- 仓库：`git@github.com:summerset-zz/puzzles.git`，站点是仓库站点 → <https://summerset-zz.github.io/puzzles/>
- 发布走 **GitHub Actions**（`.github/workflows/deploy.yml`），Pages 的 Source 选 "GitHub Actions"。
- 推送到 `main` 或手动 `workflow_dispatch` 触发：`yarn install --immutable` → `yarn test` → `yarn build` → 上传 `dist/`。
- `vite.config.mjs` 里 `base: './'`，仓库站点（`/puzzles/`）和用户站点（`/`）都能直接用。
- 路由是 **hash 模式**（`#/pack`），静态托管不需要 404.html 回退，也不用担心子路径 404。
- 本地不需要手动部署：`yarn build` 的产物只给 CI 用（`dist/` 不入库）。

## 路由

| 路径 | 页面 | 主题 |
| --- | --- | --- |
| `#/` | 站点首页（模块列表） | wow |
| `#/wow-talebound` | 魔兽世界：奇闻之境（谜题列表） | wow |
| `#/wow-talebound/pack` | 方块拼图 | wow |
| `#/wow-talebound/lights` | 关灯 | wow |
| `#/wow-talebound/flowers` | 花田 | wow |
| `#/wow-talebound/pipes` | 接水管 | wow |
| `#/wow-talebound/gems` | 宝石 | wow |
| 其它 | 重定向到 `#/` | |

`route.meta.theme` 决定主题；子路由不写时继承父路由。

## 主题分层

```
src/styles/base.css          全站布局 + 组件样式（颜色全部走 var(--pz-*)）
src/styles/themes/wow.css    wow 配色表（wow / wow-talebound 共用）
```

- `App.vue` 监听 `route.meta.theme`，把 `theme-<name>` 类挂到 `<body>`。
- 换肤只需新增 `themes/xxx.css` 并在 `main.ts` import 一行，变量值全部写在 `.theme-xxx` 里。
- 配色取自 2018 年那套魔兽 UI 设计稿：`#1a0f0b` 底 / `#ebdec2` 正文 / `#f7b10a` 金色强调。

## 结构

```
src/core/*.ts                纯求解逻辑（无框架依赖）
src/stores/*.ts              每个玩法一个 Pinia store
src/views/SiteHome.vue       站点首页
src/views/wow-talebound/     模块：TaleboundLayout（页头+子导航）、TaleboundHome、五个谜题页
src/components/*.vue         网格 / ASCII 面板等公共组件
src/components/ui/*.vue      基础 UI 组件（按钮 / 数字输入 / 下拉 / 复选框）
src/workers/                 flowers.worker.ts（花田长搜索跑在 Worker 里）
src/router/index.ts          hash 路由 + meta.theme
src/styles/                  base.css + themes/
src/palette.ts               谜题内部配色（方块 / 花色）
src/presets.ts               各玩法的内置谜题
tests/*.test.ts              core 逻辑单测
```

## 方块拼图：求解器要点

- 每步挑「当前可放方式最少」的空格（MRV），只枚举能覆盖它、且库存足够的摆放。
- 会反复放置同一 `kind` 视为不可区分，天然去重。
- `limit: 1` 首解即停；`limit: 0` 枚举全部（配合 `maxNodes` 兜底）。
- 方块总格数 ≠ 场地格数时直接短路返回空解。

十字谜题（12 块 / 48 格）实测：首解约 2 ms，全部 2375 个解约 640 ms。

## 关灯：求解器要点

- 同一格点两次等于没点，所以解就是「要点的格子集合」；点击顺序不影响结果。
- 建模成 GF(2) 上的 `A·x = b`，用位压缩高斯消元求行最简形。
- 无解时能明确报「无解」；有解时按自由变量数给出全部解的个数（2^k）。
- 解按按压次数升序排序，默认展示最短的那个；`maxSolutions` 限制枚举量。
- 经典 5×5 全亮实测：4 个解、最短 15 步、< 1 ms（与已知结论一致）。

## 花田：求解器要点
- 经典规则是 Numberlink：路径不能共用格子，且**所有空格都要被填满**；也可以关掉填满要求。
- **自由模式**（不填满）先用「随机重启 + 逐色 BFS 最短路」快速找解，最多 5000 次尝试。
- 失败后退回 DFS：按「两端曼哈顿距离短」排序颜色，逐条枚举路径，每落一条后检查剩余颜色两端是否连通。
- DFS 用**迭代加深**：从「每条路径只走最短路」开始，逐格放宽上限（最多 +60 格），避免在空旷场地上枚举海量绕路。
- 累计颜色编号允许不连续：只用 3 号色也没问题。

### 为什么不会卡死页面

- 求解跑在 **Web Worker** 里（`src/workers/flowers.worker.ts`，由 Vite 打包）。
- Worker 创建失败时自动降级为主线程同步计算。
- 两条路径都有兜底：**节点上限 2000 万 + 时间预算 2 秒**，到点一定返回。

## 接水管：求解器要点

- 每格是 I / L / T / X / 空白，用 4 位开口掩码表示（上右下左），旋转 = 掩码循环左移。
- 从底边入口开始做**水扩散**：水淹到一格，就把该格的 `need` 掩码收紧成「必须接收来水的方向」。
- 被水淹格子的**每一个开口**都必须接到另一个被水淹的格子，否则算漏水，立刻回退。
- 开口朝向棋盘外也判漏水，只有入口 / 出口方向除外。
- 回溯用 undo 日志恢复 `need` / `water`，不复制整块棋盘。
- 7×9 例子实测：48 ms / 20 万节点，水路 45 格，其余 18 格隐藏。

## 宝石：求解器要点

- 一次操作是「推一整行」或「推一整列」，该行 / 列**循环移动一格**（推出去的从另一端回来）。
- 目标：每格宝石的颜色 = 该格底座的颜色。所以只有「宝石落在哪些格子上」重要，底座是固定的目标。
- 状态 = 宝石在格子上的排列，用 BFS 求**最少步数**；状态数 = `(w*h)! / Π(各色数量!)`，小盘子上很小。
- 宽度为 2 的行 / 高度为 2 的列，左右（上下）推是同一个排列，只生成一种，避免重复状态翻倍。
- 先校验各色宝石数量与底座数量一致，不一致直接不给算。
- 搜索有**状态上限 40 万 + 时间预算 3 秒**；超了就明说是「没算完」而不是「无解」。
- 题面的 2×4 例子实测：7 步 / 2503 个状态 / 10 ms。
- 界面把底座画成格子外圈、宝石画成中间圆点；求解后可以逐步回放，也能点步骤条跳转。

## 页脚

`App.vue` 底部固定一段页脚：

- **版本号** 直接读 `package.json` 的 `version`（`import pkg from '../package.json'`），改版本号页脚自动跟着变。
- **作者** `summerset-zz`（链到 GitHub），**co-author** `deepseek in github copilot`。
- **捐赠二维码**：`src/assets/buymecoffee-wx.png`，点「请我喝杯咖啡」用原生 `<dialog>` + `showModal()` 弹出。
  支持 Esc（`cancel` 事件）、点遮罩、点「关闭」三种关法，点内容不关。

## 许可

MIT

## 站点和路由规划
项目预计发到`summerset-zz.github.io/puzzles`中，所以路由根是puzzles。
- 每个子路由都可以指定一组样式，基础组件库建议共用，但分别加载不同的配色表等。

目前已有的谜题属于`魔兽世界:奇闻之境`。子路由使用`wow-talebound`。
- 必定会存在多个路由模块共用样式的情况。例如`wow`和`wow-talebound`会共用一套样式。文件结构上注意一下。
- wow的样式方面，我曾经设计过一套UI，我把他们放在了`C:\Users\huiji-2022-1\Downloads\2018-原型及UI-魔兽世界数据库`。原本是为数据库准备的，但你可以考虑参考配色。

组件库方面：我们之前用的是`naive-ui`，但是除了默认样式之外定制起来比较困难。你可以看一下`D:\git repo\fontcover-workspace\fontcover-v2`用的是什么组件库。但是注意，我们做的是spa，fontcover是nuxt。
