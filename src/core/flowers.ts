/**
 * 花田 / 数连（Numberlink）。
 *
 * 规则：场地上每种颜色恰好两朵花，用不共享格子的路径把它们连起来。
 * （可选）所有空格也必须被某条路径填满 —— 这是经典 Numberlink 规则。
 *
 * 求解：所有颜色同时从两端往中间长，每步只扩展「可用方向最少」的那一端（MCV）。
 *       逐条枚举单条路径在空旷场地上会指数爆炸（11×11 / 7 色实测 2000 万节点都搜不完），
 *       两端一起长之后死角会立刻撞上「可用方向 = 0」被剪掉，同一个谜题 100 多个节点就出解。
 */

import type { Board } from './board';

export interface FlowerState {
  board: Board;
  /** 每个格子的颜色：-1 = 无花，>= 0 = 颜色序号。只对场地内格子有意义。 */
  colors: Int8Array;
}

export interface FlowerSolution {
  /** paths[k] = 颜色 k 的路径格子索引序列，从一端到另一端（含两端）。 */
  paths: number[][];
}

export interface FlowerSolveOptions {
  /** 最多返回多少个解，0 = 不限。默认 1。 */
  limit?: number;
  /** 搜索节点上限。默认 5,000,000（配合时间预算，基本由时间先触发）。 */
  maxNodes?: number;
  /** 是否要求所有空格都被路径填满（经典 Numberlink）。默认 false。 */
  fillAll?: boolean;
  /** 时间预算（毫秒）。到点后停止搜索并返回已有结果。默认 2000。 */
  timeLimitMs?: number;
}

export interface FlowerSolveResult {
  solutions: FlowerSolution[];
  /** 搜索是否自然跑完（没有被 limit / 节点上限 / 时间预算打断）。 */
  complete: boolean;
  /** 是否因为节点上限或时间预算被截断。 */
  aborted: boolean;
  /** 是否因为时间预算耗尽而中断。 */
  timedOut: boolean;
  nodes: number;
  elapsedMs: number;
}

export interface FlowerIssue {
  level: 'error' | 'warn';
  code: string;
  message: string;
}

/** 颜色上限：A–L 共 12 种。 */
export const MAX_FLOWER_COLORS = 12;

const COLOR_LETTERS = 'ABCDEFGHIJKL';
const WALL_CHARS = ' ._-\u00B7\u00A0\u3000';

function isWallChar(ch: string): boolean {
  return ch.length === 0 || WALL_CHARS.indexOf(ch) >= 0;
}

/** 颜色字符 → 颜色序号：`A`-`L`（不区分大小写）或不带歧义的 `1`-`9`。 */
function colorOfChar(ch: string): number {
  const lower = ch.toLowerCase();
  if (lower.length !== 1) return -1;
  const code = lower.charCodeAt(0);
  if (code >= 49 && code <= 57) return code - 49; // 1..9 → 0..8
  if (code >= 97 && code <= 108) return code - 97; // a..l → 0..11
  return -1;
}

export function createFlowerState(board: Board): FlowerState {
  const colors = new Int8Array(board.w * board.h);
  for (let i = 0; i < colors.length; i++) colors[i] = -1;
  return { board: board, colors: colors };
}

export function cloneFlowerState(state: FlowerState): FlowerState {
  const cells = new Uint8Array(state.board.cells.length);
  for (let i = 0; i < state.board.cells.length; i++) cells[i] = state.board.cells[i];
  const colors = new Int8Array(state.colors.length);
  for (let i = 0; i < state.colors.length; i++) colors[i] = state.colors[i];
  return {
    board: { w: state.board.w, h: state.board.h, cells: cells, playable: state.board.playable },
    colors: colors,
  };
}

/**
 * 解析 ASCII：
 * - 空白 / `.` / `_` / `-` → 场地外
 * - `#` → 场地内空格
 * - `1`-`9`、`a`-`i` → 场地内 + 对应颜色的花
 */
export function parseFlowerRows(rows: string[]): FlowerState {
  let w = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }
  if (w === 0) w = 1;
  const h = rows.length > 0 ? rows.length : 1;

  const cells = new Uint8Array(w * h);
  const colors = new Int8Array(w * h);
  for (let i = 0; i < colors.length; i++) colors[i] = -1;
  let playable = 0;

  for (let y = 0; y < h; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < w; x++) {
      const ch = x < row.length ? row.charAt(x) : '';
      if (isWallChar(ch)) continue;

      const index = y * w + x;
      cells[index] = 1;
      playable++;

      const colorIndex = colorOfChar(ch);
      if (colorIndex >= 0) colors[index] = colorIndex;
    }
  }

  return {
    board: { w: w, h: h, cells: cells, playable: playable },
    colors: colors,
  };
}

export function flowersToRows(state: FlowerState, emptyChar?: string, wallChar?: string): string[] {
  const empty = emptyChar === undefined ? '#' : emptyChar;
  const wall = wallChar === undefined ? '.' : wallChar;
  const rows: string[] = [];

  for (let y = 0; y < state.board.h; y++) {
    let row = '';
    for (let x = 0; x < state.board.w; x++) {
      const index = y * state.board.w + x;
      if (!state.board.cells[index]) {
        row += wall;
      } else if (state.colors[index] >= 0) {
        row += COLOR_LETTERS.charAt(state.colors[index]);
      } else {
        row += empty;
      }
    }
    rows.push(row);
  }

  return rows;
}

/**
 * 改变尺寸，内容按左上角对齐，超出部分裁掉。
 * 新增出来的格子默认算「场地外」；`fillNew` 为 true 时改成「场地内空格」。
 */
export function resizeFlowerState(state: FlowerState, w: number, h: number, fillNew?: boolean): FlowerState {
  const cells = new Uint8Array(w * h);
  const colors = new Int8Array(w * h);
  for (let i = 0; i < colors.length; i++) colors[i] = -1;

  const cols = Math.min(w, state.board.w);
  const rows = Math.min(h, state.board.h);
  let playable = 0;

  if (fillNew) {
    for (let i = 0; i < cells.length; i++) cells[i] = 1;
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const src = y * state.board.w + x;
      const dst = y * w + x;
      cells[dst] = state.board.cells[src];
      colors[dst] = state.colors[src];
    }
  }

  for (let i = 0; i < cells.length; i++) {
    if (cells[i]) playable++;
  }

  return {
    board: { w: w, h: h, cells: cells, playable: playable },
    colors: colors,
  };
}

/** 把所有格子都变成「场地内」，已有的花保留。 */
export function fillFlowerField(state: FlowerState): FlowerState {
  const next = cloneFlowerState(state);
  for (let i = 0; i < next.board.cells.length; i++) next.board.cells[i] = 1;
  next.board.playable = next.board.cells.length;
  return next;
}

/** 每种颜色的花数（固定返回 12 项，方便界面直接拿来显示）。 */
export function countFlowers(state: FlowerState): number[] {
  const counts: number[] = [];
  for (let i = 0; i < MAX_FLOWER_COLORS; i++) counts.push(0);
  for (let i = 0; i < state.colors.length; i++) {
    if (!state.board.cells[i]) continue;
    const color = state.colors[i];
    if (color < 0 || color >= MAX_FLOWER_COLORS) continue;
    counts[color] = counts[color] + 1;
  }
  return counts;
}

export function validateFlowerState(state: FlowerState): FlowerIssue[] {
  const issues: FlowerIssue[] = [];

  if (state.board.playable === 0) {
    issues.push({
      level: 'error',
      code: 'empty-board',
      message: '场地还是空的，先画出场地形状。',
    });
    return issues;
  }

  const counts = countFlowers(state);
  let total = 0;
  for (let color = 0; color < counts.length; color++) total += counts[color];
  if (total === 0) {
    issues.push({
      level: 'error',
      code: 'no-flowers',
      message: '还没有放花。每种颜色需要恰好 2 朵。',
    });
    return issues;
  }

  total = 0;
  let kinds = 0;
  for (let color = 0; color < counts.length; color++) {
    if (counts[color] === 0) continue;
    total += counts[color];
    kinds++;
    if (counts[color] !== 2) {
      issues.push({
        level: 'error',
        code: 'flower-count',
        message: '颜色 ' + COLOR_LETTERS.charAt(color) + ' 有 ' + String(counts[color]) + ' 朵花，需要恰好 2 朵。',
      });
    }
  }

  if (issues.length === 0 && (total < 2 || kinds === 0)) {
    issues.push({
      level: 'error',
      code: 'too-few',
      message: '至少要有一对同色花。',
    });
  }

  return issues;
}

export function hasFlowerError(issues: FlowerIssue[]): boolean {
  for (let i = 0; i < issues.length; i++) {
    if (issues[i].level === 'error') return true;
  }
  return false;
}

/**
 * 求解：所有颜色同时从两端往中间长，每步只扩展「可用方向最少」的那一端（MCV）。
 *
 * 为什么不是「一条颜色一条颜色地枚举路径」：空旷场地上单条路径有无穷多种绕法，
 * 逐条枚举会指数爆炸（11×11 / 7 色实测 2000 万节点也搜不完）。
 * 改成两端一起长之后，死角会立刻撞上「可用方向 = 0」被剪掉，搜索树小得多。
 *
 * 剪枝：
 * 1. 任一端点没有可用方向 → 死路；
 * 2. 每步之后检查所有未完成颜色的两端是否还连通；
 * 3. fillAll 模式下，空格必须有 ≥2 个「还可能接进来」的邻居。
 */
/**
 * 求解：所有颜色同时从两端往中间长，每步只扩展「可用方向最少」的那一端（MCV），
 * 配合随机重启（同一顺序走进死胡同时换个顺序再来）。
 *
 * 为什么不是「一条颜色一条颜色地枚举路径」：空旷场地上单条路径有无穷多种绕法，
 * 逐条枚举会指数爆炸（11×11 / 7 色实测 2000 万节点也搜不完）。
 * 改成两端一起长之后，死角会立刻撞上「可用方向 = 0」被剪掉，同一个谜题 100 多个节点就出解。
 *
 * 剪枝：
 * 1. 任一端点没有可用方向 → 死路；
 * 2. 每步之后检查所有未完成颜色的两端是否还连通；
 * 3. fillAll 模式下，空格必须有 ≥2 个「还可能接进来」的邻居。
 */
export function solveFlowers(state: FlowerState, options?: FlowerSolveOptions): FlowerSolveResult {
  const startedAt = Date.now();
  const limit = options && options.limit !== undefined ? options.limit : 1;
  const maxNodes = options && options.maxNodes !== undefined ? options.maxNodes : 5000000;
  const fillAll = !!(options && options.fillAll);
  const timeLimitMs = options && options.timeLimitMs !== undefined ? options.timeLimitMs : 2000;
  const deadline = startedAt + timeLimitMs;

  const board = state.board;
  const w = board.w;
  const h = board.h;
  const total = w * h;

  const endpoints: number[][] = [];
  for (let i = 0; i < total; i++) {
    if (!board.cells[i]) continue;
    const color = state.colors[i];
    if (color < 0) continue;
    while (endpoints.length <= color) endpoints.push([]);
    endpoints[color].push(i);
  }

  const colorCount = endpoints.length;

  let valid = true;
  let activeCount = 0;
  for (let k = 0; k < colorCount; k++) {
    const found = endpoints[k].length;
    if (found === 0) continue; // 未使用的颜色，跳过
    if (found !== 2) {
      valid = false;
      break;
    }
    activeCount++;
  }
  if (activeCount === 0) valid = false;

  const emptyResult = function (): FlowerSolveResult {
    return {
      solutions: [],
      complete: true,
      aborted: false,
      timedOut: false,
      nodes: 0,
      elapsedMs: Date.now() - startedAt,
    };
  };
  if (!valid) return emptyResult();

  const neighbors: number[][] = [];
  for (let i = 0; i < total; i++) {
    const list: number[] = [];
    if (board.cells[i]) {
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0 && board.cells[i - 1]) list.push(i - 1);
      if (x + 1 < w && board.cells[i + 1]) list.push(i + 1);
      if (y > 0 && board.cells[i - w]) list.push(i - w);
      if (y + 1 < h && board.cells[i + w]) list.push(i + w);
    }
    neighbors.push(list);
  }

  /** -1 = 还没被占用；否则是占用它的颜色。 */
  const own = new Int8Array(total);
  /** 1 = 这一格是某个未完成颜色还开着的端点。 */
  const isHead = new Uint8Array(total);
  const startCell: number[] = [];
  const goalCell: number[] = [];
  const headA: number[] = [];
  const headB: number[] = [];
  const partA: number[][] = [];
  const partB: number[][] = [];
  const finished = new Uint8Array(Math.max(colorCount, 1));

  const scanOrder: number[] = [];
  for (let k = 0; k < colorCount; k++) {
    const ok = endpoints[k].length === 2;
    startCell.push(ok ? endpoints[k][0] : -1);
    goalCell.push(ok ? endpoints[k][1] : -1);
    headA.push(ok ? endpoints[k][0] : -1);
    headB.push(ok ? endpoints[k][1] : -1);
    partA.push([]);
    partB.push([]);
    if (ok) scanOrder.push(k);
  }

  let pending = activeCount;

  function resetState(): void {
    for (let i = 0; i < total; i++) {
      own[i] = -1;
      isHead[i] = 0;
    }
    for (let k = 0; k < colorCount; k++) finished[k] = 0;
    for (let i = 0; i < scanOrder.length; i++) {
      const k = scanOrder[i];
      const a = startCell[k];
      const b = goalCell[k];
      own[a] = k;
      own[b] = k;
      isHead[a] = 1;
      isHead[b] = 1;
      headA[k] = a;
      headB[k] = b;
      partA[k] = [a];
      partB[k] = [b];
    }
    pending = activeCount;
  }

  // ---------- 连通性检查 ----------

  const mark = new Int32Array(total);
  let markStamp = 0;
  const queue: number[] = [];

  function canConnect(k: number): boolean {
    const from = headA[k];
    const to = headB[k];
    markStamp++;
    queue.length = 0;
    queue.push(from);
    mark[from] = markStamp;

    let head = 0;
    while (head < queue.length) {
      const current = queue[head];
      head++;
      if (current === to) return true;

      const list = neighbors[current];
      for (let i = 0; i < list.length; i++) {
        const next = list[i];
        if (mark[next] === markStamp) continue;
        if (next !== to && own[next] >= 0) continue;
        mark[next] = markStamp;
        queue.push(next);
      }
    }
    return false;
  }

  function allConnectable(): boolean {
    for (let i = 0; i < scanOrder.length; i++) {
      const k = scanOrder[i];
      if (finished[k]) continue;
      if (!canConnect(k)) return false;
    }
    return true;
  }

  /** 经典规则下每个空格都必须被用上，所以它得有两个「还接得进来」的邻居。 */
  function fillAllSurvives(): boolean {
    for (let i = 0; i < total; i++) {
      if (!board.cells[i] || own[i] >= 0) continue;
      let usable = 0;
      const list = neighbors[i];
      for (let j = 0; j < list.length; j++) {
        const next = list[j];
        if (own[next] < 0 || isHead[next]) usable++;
        if (usable >= 2) break;
      }
      if (usable < 2) return false;
    }
    return true;
  }

  // ---------- 搜索 ----------

  let nodes = 0;
  let stop = false;
  let aborted = false;
  let timedOut = false;
  const solutions: FlowerSolution[] = [];

  /** 随机重启的哨兵，用异常把递归栈直接弹掉。 */
  const RESTART = { restart: true };

  let rngState = 0x2545f491;
  function rand(): number {
    rngState ^= rngState << 13;
    rngState = rngState >>> 0;
    rngState ^= rngState >>> 17;
    rngState ^= rngState << 5;
    rngState = rngState >>> 0;
    return rngState;
  }
  function randBelow(n: number): number {
    return n <= 1 ? 0 : rand() % n;
  }
  function shuffle(list: number[]): void {
    for (let i = list.length - 1; i > 0; i--) {
      const j = randBelow(i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
  }

  let restartAt = 0;
  let restartLimit = 2000;
  /** 第一次尝试用固定顺序，失败后才打乱。 */
  let randomize = false;

  function tick(): void {
    nodes++;
    if (nodes > maxNodes) {
      aborted = true;
      stop = true;
      return;
    }
    if (nodes - restartAt > restartLimit) throw RESTART;
    if ((nodes & 255) === 0 && Date.now() > deadline) {
      aborted = true;
      timedOut = true;
      stop = true;
    }
  }

  function record(): void {
    const paths: number[][] = [];
    for (let k = 0; k < colorCount; k++) {
      if (startCell[k] < 0) {
        paths.push([]);
        continue;
      }
      const a = partA[k];
      const b = partB[k];
      const full: number[] = [];
      for (let i = 0; i < a.length; i++) full.push(a[i]);
      for (let i = b.length - 1; i >= 0; i--) full.push(b[i]);
      paths.push(full);
    }
    solutions.push({ paths: paths });
    if (limit > 0 && solutions.length >= limit) stop = true;
  }

  function walk(): void {
    if (stop) return;
    tick();
    if (stop) return;

    if (pending === 0) {
      if (fillAll) {
        for (let i = 0; i < total; i++) {
          if (board.cells[i] && own[i] < 0) return;
        }
      }
      record();
      return;
    }

    // 第一遍：找「可用方向最少」的那一端（最受限优先）
    let bestColor = -1;
    let bestSide = 0;
    let bestCount = 99;
    for (let i = 0; i < scanOrder.length; i++) {
      const k = scanOrder[i];
      if (finished[k]) continue;
      for (let side = 0; side < 2; side++) {
        const head = side === 0 ? headA[k] : headB[k];
        const other = side === 0 ? headB[k] : headA[k];
        const list = neighbors[head];
        let count = 0;
        for (let j = 0; j < list.length; j++) {
          const next = list[j];
          if (next !== other && own[next] >= 0) continue;
          count++;
        }
        if (count === 0) return; // 这一端彻底被堵死，整条分支作废
        if (count < bestCount) {
          bestCount = count;
          bestColor = k;
          bestSide = side;
        }
      }
    }
    if (bestColor < 0) return;

    const k = bestColor;
    const side = bestSide;
    const head = side === 0 ? headA[k] : headB[k];
    const other = side === 0 ? headB[k] : headA[k];
    const list = neighbors[head];
    const part = side === 0 ? partA[k] : partB[k];
    const count = list.length;
    const offset = randomize && count > 1 ? randBelow(count) : 0;

    for (let step = 0; step < count; step++) {
      const next = list[(offset + step) % count];
      if (next !== other && own[next] >= 0) continue;

      if (next === other) {
        // 两半接上，这一色完成
        finished[k] = 1;
        isHead[headA[k]] = 0;
        isHead[headB[k]] = 0;
        pending--;
        if (allConnectable() && (!fillAll || fillAllSurvives())) walk();
        pending++;
        finished[k] = 0;
        isHead[headA[k]] = 1;
        isHead[headB[k]] = 1;
      } else {
        own[next] = k;
        isHead[head] = 0;
        isHead[next] = 1;
        part.push(next);
        if (side === 0) headA[k] = next;
        else headB[k] = next;

        if (allConnectable() && (!fillAll || fillAllSurvives())) walk();

        if (side === 0) headA[k] = head;
        else headB[k] = head;
        part.pop();
        isHead[next] = 0;
        isHead[head] = 1;
        own[next] = -1;
      }

      if (stop) return;
    }
  }

  // limit === 0 表示要穷举，随机重启会让「穷举」失去意义，所以关掉
  restartLimit = limit === 0 ? Number.MAX_SAFE_INTEGER : 2000;

  while (!stop) {
    resetState();
    if (randomize) shuffle(scanOrder);
    restartAt = nodes;

    let cut = false;
    try {
      walk();
    } catch (error) {
      if (error !== RESTART) throw error;
      cut = true;
    }

    if (stop) break;
    if (!cut) break; // 整棵树真的搜完了，确认无解
    if (nodes > maxNodes || Date.now() > deadline) {
      aborted = true;
      timedOut = Date.now() > deadline;
      break;
    }
    randomize = true;
    restartLimit = Math.min(Math.floor(restartLimit * 1.5) + 1, 200000);
  }

  return {
    solutions: solutions,
    complete: !stop,
    aborted: aborted,
    timedOut: timedOut,
    nodes: nodes,
    elapsedMs: Date.now() - startedAt,
  };
}
