# warcraftwiki-puzzlesolver

嵌入式解谜小工具，目前包含四个玩法：

1. **方块拼图** —— 用标准 Tetris 方块铺满不规则场地。
2. **关灯（Lights Out）** —— 给定场地与初始灯态，给出要点击的格子及顺序。
3. **花田（Numberlink / 数连）** —— 每种颜色两朵花，用不相交的路径连起来。
4. **接水管** —— 旋转管道，把入口的水引到出口，且不能漏水。

四者用页签切换。

## 命令

| 命令 | 作用 |
| --- | --- |
| `yarn dev` | Vite 开发服务器（<http://localhost:5180>） |
| `yarn test` | Vitest 单测（core 逻辑） |
| `yarn type:check` | `tsc --noEmit`，只读 |
| `yarn build` | Rollup 打包 → `dist/` |

> **不要用 `vite build`**：Vite 的降级走 esbuild，而 esbuild 最低只到 ES2015，产不出 ES5。

## 产物

```
dist/warcraftwiki-puzzlesolver.js    # IIFE，全局变量 WCWPuzzleSolver
dist/warcraftwiki-puzzlesolver.css   # 所有选择器都带 .wwps 前缀
```

- 面板是**暗色主题**（`#0d1117` 底 / `#e6edf3` 字），色板与高亮色都按暗背景调过对比度。
- 所有样式作用域在 `.wwps` 下，不会影响维基页面本身。

引入方式：

```html
<link rel="stylesheet" href="…/warcraftwiki-puzzlesolver.css" />
<script src="…/warcraftwiki-puzzlesolver.js"></script>

<div data-wwps="cross-8x8"></div>
```

- `data-wwps` 的值是**方块拼图**的预设 id，留空则用默认 8×8 场地。
- `data-wwps-tab="lights"` / `"flowers"` / `"pipes"` 让该实例直接打开对应页。
- 也可以手动挂载：
  `WCWPuzzleSolver.mount(el, { tab: 'lights', pack: { preset: 'cross-8x8' }, lights: { preset: 'classic-5x5' } })`。

### 用地址参数控制初始页

`?wwps=pack` / `?wwps=lights` / `?wwps=flowers` / `?wwps=pipes`（也支持写在 hash 里）。
切换页签时会用 `history.replaceState` 把参数写回地址栏，方便直接分享链接；
传 `syncUrl: false` 可关闭写回。

## ES5 约束（重要）

`tsconfig.json` 里 `target: "ES5"` + `lib: ["ES5", "DOM"]`。

- 语法层面（箭头、`let/const`、模板串、解构、`?.`、`??`、展开）TS 会自动降级，随便写。
- **运行时 API 不降级**，以下一律禁用：
  `Map` / `Set` / `Symbol` / `Promise`、`Object.assign`、`Array.from`、
  `Array.prototype.includes/fill/find`、`String.prototype.repeat/padStart`、
  `async/await`（引入 Promise）、`function*`（`__generator` 依赖 `Symbol.iterator`）、`for...of`。
- `lib` 只到 ES5 会让上面这些**编译期就报错**，这是刻意的护栏。

## 结构

```
src/core/geometry.ts   7 种方块 → 去重旋转态（缓存）
src/core/board.ts      场地 Uint8Array 表示 + ASCII 互转
src/core/validate.ts   数量/连通性校验
src/core/solver.ts     精确覆盖回溯（MRV + 同种方块库存）
src/core/lights.ts     关灯：GF(2) 高斯消元
src/core/flowers.ts    花田：不相交路径回溯
src/core/pipes.ts      接水管：水扩散 + 旋转回溯
src/ui/app.ts          方块拼图界面
src/ui/lightsApp.ts    关灯界面
src/ui/flowersApp.ts   花田界面
src/ui/pipesApp.ts     接水管界面
src/ui/shell.ts        页签外壳 + URL 参数
src/ui/*               公共 DOM 组件（网格、计数、结果）
src/presets.ts         四个玩法的内置谜题
src/index.ts           对外入口 + data-wwps 自动挂载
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

- 求解跑在 **Web Worker** 里：`solveFlowers.toString()` 内联进 Blob，产物仍是单个 js 文件。
- 环境不允许 blob worker（站点 CSP）时自动降级为主线程同步计算。
- 两条路径都有兜底：**节点上限 2000 万 + 时间预算 2 秒**，到点一定返回。
- 实测 11×11 复杂谜题：点击返回 0.7 ms，求解期间切页签 1.2 ms 响应，1.2 秒后给出结论。

## 接水管：求解器要点

- 每格是 I / L / T / X / 空白，用 4 位开口掩码表示（上右下左），旋转 = 掩码循环左移。
- 从底边入口开始做**水扩散**：水淹到一格，就把该格的 `need` 掩码收紧成「必须接收来水的方向」。
- 被水淹格子的**每一个开口**都必须接到另一个被水淹的格子，否则算漏水，立刻回退。
- 开口朝向棋盘外也判漏水，只有入口 / 出口方向除外。
- 回溯用 undo 日志恢复 `need` / `water`，不复制整块棋盘。
- 7×9 例子实测：48 ms / 20 万节点，水路 45 格，其余 18 格隐藏。

## 许可

MIT
