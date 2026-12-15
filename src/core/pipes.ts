/**
 * 接水管（pipe rotation）。
 *
 * 规则：
 * - 棋盘外底边有入口（水往上流进棋盘），顶边有出口。
 * - 每格是一种管道：1 直线 / 2 拐角 / 3 三通 / 0 空白（这四个数字同时也是 ASCII 字符）。
 * - 旋转管道，让水从入口流到出口；
 *   并且**水淹到的每个格子，所有开口都必须接到别的被水淹的格子**（或入口 / 出口），
 *   否则就算漏水，不合法。
 *
 * 求解：从入口开始做「水扩散 + 旋转枚举」的回溯。
 * 水淹集合每扩大一格，该格的旋转就被 need 约束收紧；一旦某个开口无处可去就立即回退。
 */

/** 实体类型同时就是 ASCII 字符：0 空白 / 1 直线 / 2 拐角 / 3 三通。 */
export const PIPE_EMPTY = 0;
export const PIPE_I = 1;
export const PIPE_L = 2;
export const PIPE_T = 3;

/** 索引即类型值。 */
export const PIPE_TYPE_NAMES = ['空白', '直线', '拐角', 'T 型'];

/** 管型总数（也是左键 / 右键循环的档位数）。 */
export const PIPE_TYPE_COUNT = 4;

/** 方向：0 = 上，1 = 右，2 = 下，3 = 左。 */
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const UP = 0;
const DOWN = 2;

/** 每种管道的基准开口掩码（bit0 上、bit1 右、bit2 下、bit3 左），下标即类型值。 */
const BASE_MASK = [
  0, // 0 空白
  1 | 4, // 1 直线：上下
  1 | 2, // 2 拐角：上右
  1 | 2 | 4, // 3 三通：上右下
];

export interface PipeState {
  w: number;
  h: number;
  /** 长度 w*h，值是 PIPE_* 常量。 */
  types: Uint8Array;
  /** 入口所在列（底边）。 */
  entryCol: number;
  /** 出口所在列（顶边）。 */
  exitCol: number;
}

export interface PipeSolution {
  /** 长度 w*h：水路格子的开口掩码；不在水路上的格子为 -1。 */
  masks: Int8Array;
  /** 水路格子索引，按水扩散顺序。 */
  cells: number[];
}

export interface PipeSolveResult {
  solutions: PipeSolution[];
  /** 搜索是否自然跑完。 */
  complete: boolean;
  aborted: boolean;
  nodes: number;
  elapsedMs: number;
}

export interface PipeSolveOptions {
  maxNodes?: number;
  timeLimitMs?: number;
}

const CHAR_FOR_MASK: { [mask: number]: string } = {
  0: '',
  5: '\u2502', // │ 上下
  10: '\u2500', // ─ 左右
  3: '\u2514', // └ 上右
  6: '\u250C', // ┌ 右 下
  12: '\u2510', // ┐ 下左
  9: '\u2518', // ┘ 上左
  7: '\u251C', // ├ 上右下
  14: '\u252C', // ┬ 右 下左
  13: '\u2524', // ┤ 下左上
  11: '\u2534', // ┴ 上右左
  15: '\u253C', // ┼ 四向
};

export function maskChar(mask: number): string {
  if (mask < 0) return '';
  const ch = CHAR_FOR_MASK[mask];
  return ch === undefined ? '\u00B7' : ch;
}

export function charToType(ch: string): number {
  if (!ch) return PIPE_EMPTY;
  const c = ch.toUpperCase();
  // 数字是标准写法；字母 I/L/T 和画线字符也认，方便从别处抄过来
  if (c === '1' || c === 'I' || c === '|' || '\u2502\u2503\u2500\u2501-'.indexOf(c) >= 0) return PIPE_I;
  if (c === '2' || c === 'L' || '\u2514\u250C\u2510\u2518\u2517\u250F\u2513\u251B'.indexOf(c) >= 0) return PIPE_L;
  if (c === '3' || c === 'T' || '\u251C\u2524\u252C\u2534\u2523\u252B\u2533\u253B'.indexOf(c) >= 0) return PIPE_T;
  return PIPE_EMPTY;
}

const TYPE_CHARS = ['0', '1', '2', '3'];

export function typeChar(type: number): string {
  return TYPE_CHARS[type] === undefined ? '0' : TYPE_CHARS[type];
}

/** 沿档位循环切换管型：左键 +1，右键 -1。 */
export function cyclePipeType(type: number, step: number): number {
  return (((type + step) % PIPE_TYPE_COUNT) + PIPE_TYPE_COUNT) % PIPE_TYPE_COUNT;
}

export function parsePipeRows(rows: string[], entryCol?: number, exitCol?: number): PipeState {
  let w = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }
  if (w === 0) w = 1;
  const h = rows.length > 0 ? rows.length : 1;

  const types = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < w; x++) {
      types[y * w + x] = x < row.length ? charToType(row.charAt(x)) : PIPE_EMPTY;
    }
  }

  const middle = Math.floor(w / 2);
  return {
    w: w,
    h: h,
    types: types,
    entryCol: entryCol === undefined ? middle : Math.max(0, Math.min(w - 1, entryCol)),
    exitCol: exitCol === undefined ? middle : Math.max(0, Math.min(w - 1, exitCol)),
  };
}

export function pipesToRows(state: PipeState): string[] {
  const rows: string[] = [];
  for (let y = 0; y < state.h; y++) {
    let row = '';
    for (let x = 0; x < state.w; x++) {
      row += typeChar(state.types[y * state.w + x]);
    }
    rows.push(row);
  }
  return rows;
}

export function createEmptyPipeState(w: number, h: number): PipeState {
  const types = new Uint8Array(w * h);
  for (let i = 0; i < types.length; i++) types[i] = PIPE_EMPTY;
  const middle = Math.floor(w / 2);
  return { w: w, h: h, types: types, entryCol: middle, exitCol: middle };
}

/** 改变尺寸，内容按左上角对齐。 */
export function resizePipeState(state: PipeState, w: number, h: number): PipeState {
  const types = new Uint8Array(w * h);
  for (let i = 0; i < types.length; i++) types[i] = PIPE_EMPTY;

  const cols = Math.min(w, state.w);
  const rows = Math.min(h, state.h);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      types[y * w + x] = state.types[y * state.w + x];
    }
  }

  return {
    w: w,
    h: h,
    types: types,
    entryCol: Math.min(state.entryCol, w - 1),
    exitCol: Math.min(state.exitCol, w - 1),
  };
}

export function clonePipeState(state: PipeState): PipeState {
  const types = new Uint8Array(state.types.length);
  for (let i = 0; i < state.types.length; i++) types[i] = state.types[i];
  return {
    w: state.w,
    h: state.h,
    types: types,
    entryCol: state.entryCol,
    exitCol: state.exitCol,
  };
}

function rotateMask(mask: number, steps: number): number {
  let m = mask;
  for (let i = 0; i < steps; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

const candidateCache: { [type: number]: number[] } = {};

/** 某种管道去重后的所有开口掩码。 */
export function candidateMasks(type: number): number[] {
  const cached = candidateCache[type];
  if (cached) return cached;

  const base = BASE_MASK[type] === undefined ? 0 : BASE_MASK[type];
  const out: number[] = [];
  for (let step = 0; step < 4; step++) {
    const mask = rotateMask(base, step);
    if (out.indexOf(mask) < 0) out.push(mask);
  }
  candidateCache[type] = out;
  return out;
}

function failedResult(startedAt: number): PipeSolveResult {
  return {
    solutions: [],
    complete: true,
    aborted: false,
    nodes: 0,
    elapsedMs: Date.now() - startedAt,
  };
}

export function solvePipes(state: PipeState, options?: PipeSolveOptions): PipeSolveResult {
  const startedAt = Date.now();
  const maxNodes = options && options.maxNodes !== undefined ? options.maxNodes : 2000000;
  const timeLimitMs = options && options.timeLimitMs !== undefined ? options.timeLimitMs : 2000;
  const deadline = startedAt + timeLimitMs;

  const w = state.w;
  const h = state.h;
  const total = w * h;
  if (w < 1 || h < 1) return failedResult(startedAt);

  const entryCell = (h - 1) * w + state.entryCol;
  const exitCell = state.exitCol; // 顶边

  const need = new Uint8Array(total);
  const masks = new Int8Array(total);
  for (let i = 0; i < total; i++) masks[i] = -1;
  const water = new Uint8Array(total);

  const needLog: number[] = [];
  const waterLog: number[] = [];
  const waterOrder: number[] = [];

  let reachedExit = false;
  let nodes = 0;
  let aborted = false;

  need[entryCell] |= 1 << DOWN;
  water[entryCell] = 1;
  waterLog.push(entryCell);
  waterOrder.push(entryCell);

  function spread(cell: number): boolean {
    const mask = masks[cell];
    const x = cell % w;
    const y = (cell - x) / w;

    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) === 0) continue;

      if (cell === entryCell && d === DOWN) continue; // 入口来源，不算漏水
      if (cell === exitCell && d === UP) {
        reachedExit = true;
        continue;
      }

      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false; // 漏出棋盘

      const nb = ny * w + nx;
      const opp = 1 << ((d + 2) & 3);

      if (masks[nb] >= 0 && (masks[nb] & opp) === 0) return false; // 对方没有对应开口

      if ((need[nb] & opp) === 0) {
        needLog.push(nb);
        needLog.push(need[nb]);
        need[nb] |= opp;
      }
      if (!water[nb]) {
        water[nb] = 1;
        waterLog.push(nb);
        waterOrder.push(nb);
      }
    }
    return true;
  }

  function nextTarget(): number {
    for (let i = waterOrder.length - 1; i >= 0; i--) {
      const cell = waterOrder[i];
      if (masks[cell] < 0) return cell;
    }
    return -1;
  }

  function step(): boolean {
    nodes++;
    if (nodes > maxNodes || (nodes % 512 === 0 && Date.now() > deadline)) {
      aborted = true;
      return false;
    }

    const target = nextTarget();
    if (target < 0) return reachedExit;

    const candidates = candidateMasks(state.types[target]);

    for (let ci = 0; ci < candidates.length; ci++) {
      const mask = candidates[ci];
      if ((mask & need[target]) !== need[target]) continue;

      const needLen = needLog.length;
      const waterLen = waterLog.length;
      const prevExit = reachedExit;

      masks[target] = mask;
      if (spread(target) && step()) return true;

      reachedExit = prevExit;
      for (let i = needLog.length - 2; i >= needLen; i -= 2) {
        need[needLog[i]] = needLog[i + 1];
      }
      needLog.length = needLen;
      for (let i = waterLog.length - 1; i >= waterLen; i--) water[waterLog[i]] = 0;
      waterLog.length = waterLen;
      waterOrder.length = waterLen;
      masks[target] = -1;

      if (aborted) return false;
    }

    return false;
  }

  const solutions: PipeSolution[] = [];

  if (step()) {
    const snapshot = new Int8Array(total);
    for (let i = 0; i < total; i++) snapshot[i] = masks[i];
    solutions.push({ masks: snapshot, cells: waterOrder.slice() });
  }

  return {
    solutions: solutions,
    complete: !aborted,
    aborted: aborted,
    nodes: nodes,
    elapsedMs: Date.now() - startedAt,
  };
}
