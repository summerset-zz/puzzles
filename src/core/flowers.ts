/**
 * 花田 / 数连（Numberlink）。
 *
 * 规则：场地上每种颜色恰好两朵花，用不共享格子的路径把它们连起来。
 * （可选）所有空格也必须被某条路径填满 —— 这是经典 Numberlink 规则。
 *
 * 求解：按「端点距离短的先连」的顺序做 DFS，逐条枚举路径，
 *       每次落一条路径后检查剩余颜色的两端是否还连通。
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

  const owner = new Int8Array(total);
  for (let i = 0; i < total; i++) owner[i] = -1;
  for (let k = 0; k < colorCount; k++) {
    owner[endpoints[k][0]] = k;
    owner[endpoints[k][1]] = k;
  }

  function distanceOf(k: number): number {
    const a = endpoints[k][0];
    const b = endpoints[k][1];
    const ax = a % w;
    const ay = (a - ax) / w;
    const bx = b % w;
    const by = (b - bx) / w;
    return Math.abs(ax - bx) + Math.abs(ay - by);
  }

  const order: number[] = [];
  for (let k = 0; k < colorCount; k++) {
    if (endpoints[k].length === 2) order.push(k);
  }
  order.sort(function (a, b): number {
    return distanceOf(a) - distanceOf(b);
  });

  /**
   * 每条颜色的最短可能格数（含两端）。
   * 空旷场地上一条路径有无穷多种绕法，不限制长度的话 DFS 会把它们全枚举一遍。
   * 所以从「只允许最短路」开始，逐格放宽（迭代加深）。
   */
  const baseLen: number[] = [];
  for (let k = 0; k < colorCount; k++) {
    baseLen.push(endpoints[k].length === 2 ? distanceOf(k) + 1 : 0);
  }

  let limits: number[] = [];

  function computeLimits(slack: number): void {
    limits = [];
    for (let k = 0; k < colorCount; k++) {
      limits.push(fillAll ? board.playable : baseLen[k] + slack);
    }
  }

  const visited = new Int32Array(total);
  let visitStamp = 0;
  const queue: number[] = [];
  function reachable(from: number, to: number, color: number): boolean {
    visitStamp++;
    queue.length = 0;
    queue.push(from);
    visited[from] = visitStamp;

    let head = 0;
    while (head < queue.length) {
      const current = queue[head];
      head++;
      if (current === to) return true;

      const list = neighbors[current];
      for (let i = 0; i < list.length; i++) {
        const next = list[i];
        if (visited[next] === visitStamp) continue;
        const ownerColor = owner[next];
        if (ownerColor >= 0 && ownerColor !== color) continue;
        visited[next] = visitStamp;
        queue.push(next);
      }
    }
    return false;
  }

  // ---------- 自由模式：随机重启 + 逐色最短路 ----------
  // 逐条 DFS 枚举路径在空旷场地上会爆炸（实测一亿节点也搜不完），
  // 所以先试「随机颜色顺序 + 每色 BFS 最短路」，通常几十次就能出一个可行解。
  const prevCell = new Int32Array(total);
  const seen = new Int32Array(total);
  let seenStamp = 0;
  let rngState = 20261203;
  let greedyNodes = 0;

  function nextRandom(): number {
    rngState = (rngState * 1103515245 + 12345) % 2147483648;
    return rngState;
  }

  function shuffleInPlace(list: number[]): void {
    for (let i = list.length - 1; i > 0; i--) {
      const j = nextRandom() % (i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
  }

  function bfsPath(from: number, to: number, color: number): number[] | null {
    seenStamp++;
    queue.length = 0;
    queue.push(from);
    seen[from] = seenStamp;
    prevCell[from] = -1;

    let head = 0;
    while (head < queue.length) {
      const current = queue[head];
      head++;
      if (current === to) break;

      const raw = neighbors[current];
      const pick: number[] = [];
      for (let i = 0; i < raw.length; i++) pick.push(raw[i]);
      shuffleInPlace(pick);

      for (let i = 0; i < pick.length; i++) {
        const next = pick[i];
        if (seen[next] === seenStamp) continue;
        const ownerColor = owner[next];
        if (ownerColor >= 0 && ownerColor !== color) continue;
        seen[next] = seenStamp;
        prevCell[next] = current;
        queue.push(next);
      }
    }

    if (seen[to] !== seenStamp) return null;

    const path: number[] = [];
    let cursor = to;
    while (cursor >= 0) {
      path.push(cursor);
      cursor = prevCell[cursor];
    }
    path.reverse();
    return path;
  }

  function resetOwner(): void {
    for (let i = 0; i < total; i++) owner[i] = -1;
    for (let k = 0; k < colorCount; k++) {
      if (endpoints[k].length === 2) {
        owner[endpoints[k][0]] = k;
        owner[endpoints[k][1]] = k;
      }
    }
  }

  function tryGreedy(): FlowerSolution | null {
    for (let attempt = 0; attempt < 5000; attempt++) {
      if (Date.now() - startedAt > timeLimitMs) return null;
      greedyNodes += 1;

      resetOwner();

      const sequence = order.slice();
      shuffleInPlace(sequence);

      const collected: number[][] = [];
      for (let k = 0; k < colorCount; k++) collected.push([]);

      let ok = true;
      for (let i = 0; i < sequence.length; i++) {
        const k = sequence[i];
        const path = bfsPath(endpoints[k][0], endpoints[k][1], k);
        if (!path) {
          ok = false;
          break;
        }
        for (let j = 0; j < path.length; j++) owner[path[j]] = k;
        collected[k] = path;
        greedyNodes += path.length;
      }

      if (ok) return { paths: collected };
    }
    return null;
  }

  if (!fillAll && limit !== 0) {
    const greedy = tryGreedy();
    if (greedy) {
      return {
        solutions: [greedy],
        complete: false,
        aborted: false,
        timedOut: false,
        nodes: greedyNodes,
        elapsedMs: Date.now() - startedAt,
      };
    }
    // 贪心失败时会把 owner 改脏，必须还原，否则后面的 DFS 一开始就被全部剪枝
    resetOwner();
  }

  const solutions: FlowerSolution[] = [];
  const pathsByColor: number[][] = [];
  for (let k = 0; k < colorCount; k++) pathsByColor.push([]);
  const onPath = new Uint8Array(total);

  let nodes = 0;
  let stop = false;
  let aborted = false;
  let timedOut = false;

  /**
   * 每扩展一格算一个节点。
   * 关键：以前只在「走到终点」时计数，导致单条颜色的路径枚举可以无限跑下去，
   * maxNodes 完全不生效 —— 那就是 11×11 卡死的根因。
   */
  function tick(): boolean {
    nodes++;
    if (nodes > maxNodes) {
      aborted = true;
      stop = true;
      return true;
    }
    if ((nodes & 1023) === 0 && Date.now() > deadline) {
      aborted = true;
      timedOut = true;
      stop = true;
      return true;
    }
    return false;
  }

  function record(): void {
    const paths: number[][] = [];
    for (let k = 0; k < colorCount; k++) paths.push([]);
    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      paths[k] = pathsByColor[k].slice();
    }
    solutions.push({ paths: paths });
    if (limit > 0 && solutions.length >= limit) stop = true;
  }

  function allRemainingReachable(fromIndex: number): boolean {
    for (let i = fromIndex; i < order.length; i++) {
      const k = order[i];
      if (!reachable(endpoints[k][0], endpoints[k][1], k)) return false;
    }
    return true;
  }

  function extend(k: number, current: number, target: number, nextIndex: number, path: number[]): void {
    if (stop) return;
    if (tick()) return;

    // 再延伸一格就会超过长度上限，整条分支都可以放弃
    if (path.length + 1 > limits[k]) return;

    const list = neighbors[current];

    for (let i = 0; i < list.length; i++) {
      if (stop) return;
      const next = list[i];

      if (next === target) {
        path.push(next);

        const added: number[] = [];
        for (let j = 1; j < path.length - 1; j++) {
          owner[path[j]] = k;
          added.push(path[j]);
        }
        pathsByColor[k] = path.slice();

        if (allRemainingReachable(nextIndex)) {
          search(nextIndex);
        }

        pathsByColor[k] = [];
        for (let j = 0; j < added.length; j++) owner[added[j]] = -1;
        path.pop();
        continue;
      }

      if (onPath[next]) continue;
      if (owner[next] >= 0) continue;

      path.push(next);
      onPath[next] = 1;
      extend(k, next, target, nextIndex, path);
      onPath[next] = 0;
      path.pop();

      if (stop) return;
    }
  }

  function search(index: number): void {
    if (stop) return;
    if (tick()) return;

    if (index === order.length) {
      if (fillAll) {
        for (let i = 0; i < total; i++) {
          if (board.cells[i] && owner[i] < 0) return;
        }
      }
      record();
      return;
    }

    const k = order[index];
    const from = endpoints[k][0];
    const to = endpoints[k][1];

    if (!reachable(from, to, k)) return;

    const path: number[] = [from];
    onPath[from] = 1;
    extend(k, from, to, index + 1, path);
    onPath[from] = 0;
  }

  if (limit === 0) {
    // 枚举全部解：直接用最宽松的长度上限（不做迭代加深）
    computeLimits(20);
    search(0);
  } else {
    const slackLimit = fillAll ? 0 : 60;
    for (let slack = 0; slack <= slackLimit; slack++) {
      if (stop || solutions.length > 0) break;
      computeLimits(slack);
      search(0);
    }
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
