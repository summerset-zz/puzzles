/**
 * 关灯问题（Lights Out）。
 *
 * 规则：点一个格子会翻转它自己和上下左右（同在场地内的）邻居。
 * 目标：把所有灯关掉。
 *
 * 性质：
 * - 同一格点两次等于没点，所以「解」就是「要点的格子集合」。
 * - 点击顺序不影响结果，因此只需给出集合；UI 再按行优先排序当作步骤。
 * - 整体是 GF(2) 上的线性方程组 A·x = b，用高斯消元求解。
 */

import type { Board } from './board';

export interface LightsState {
  board: Board;
  /** 长度 = board.w * board.h；1 = 灯亮（只对场地内格子有意义）。 */
  lights: Uint8Array;
}

export interface LightsSolveOptions {
  /** 最多枚举多少个解。默认 32。 */
  maxSolutions?: number;
}

export interface LightsSolveResult {
  /** 每个解是「按下格子的索引」数组，升序 —— 同时也是推荐的点击顺序。 */
  solutions: number[][];
  /** 是否已穷举全部解。 */
  complete: boolean;
  /** 全部解的个数（2^自由变量数）。 */
  totalSolutions: number;
  freeVariables: number;
  rank: number;
  elapsedMs: number;
}

const ON_CHARS = '*Oo0●◉○@';

function isOnChar(ch: string): boolean {
  return ch.length > 0 && ON_CHARS.indexOf(ch) >= 0;
}

/** 视为「空（场地外）」的字符。 */
const WALL_CHARS = ' ._-\u00B7\u00A0\u3000';

function isWallChar(ch: string): boolean {
  return ch.length === 0 || WALL_CHARS.indexOf(ch) >= 0;
}

export function createLightsState(board: Board, allOn: boolean): LightsState {
  const lights = new Uint8Array(board.w * board.h);
  if (allOn) {
    for (let i = 0; i < lights.length; i++) lights[i] = board.cells[i] ? 1 : 0;
  }
  return { board: board, lights: lights };
}

export function cloneLightsState(state: LightsState): LightsState {
  const cells = new Uint8Array(state.board.cells.length);
  for (let i = 0; i < state.board.cells.length; i++) cells[i] = state.board.cells[i];
  const lights = new Uint8Array(state.lights.length);
  for (let i = 0; i < state.lights.length; i++) lights[i] = state.lights[i];
  return {
    board: {
      w: state.board.w,
      h: state.board.h,
      cells: cells,
      playable: state.board.playable,
    },
    lights: lights,
  };
}

/**
 * 解析 ASCII：
 * - 空白 / `.` / `_` / `-` → 场地外
 * - `*` `O` `o` `0` `●` `◉` `○` `@` → 场地内 + 灯亮
 * - 其他任意非空字符（如 `#`、`x`、`□`）→ 场地内 + 灯灭
 */
export function parseLightsRows(rows: string[]): LightsState {
  let w = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }
  if (w === 0) w = 1;
  const h = rows.length > 0 ? rows.length : 1;

  const cells = new Uint8Array(w * h);
  const lights = new Uint8Array(w * h);
  let playable = 0;

  for (let y = 0; y < h; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < w; x++) {
      const ch = x < row.length ? row.charAt(x) : '';
      if (isWallChar(ch)) continue;
      const index = y * w + x;
      cells[index] = 1;
      playable++;
      if (isOnChar(ch)) lights[index] = 1;
    }
  }

  return {
    board: { w: w, h: h, cells: cells, playable: playable },
    lights: lights,
  };
}

export function lightsToRows(state: LightsState, onChar?: string, offChar?: string, wallChar?: string): string[] {
  const on = onChar === undefined ? '*' : onChar;
  const off = offChar === undefined ? '#' : offChar;
  const wall = wallChar === undefined ? '.' : wallChar;
  const rows: string[] = [];

  for (let y = 0; y < state.board.h; y++) {
    let row = '';
    for (let x = 0; x < state.board.w; x++) {
      const index = y * state.board.w + x;
      if (!state.board.cells[index]) row += wall;
      else row += state.lights[index] ? on : off;
    }
    rows.push(row);
  }

  return rows;
}

/** 在给定状态上按一次（会修改传入的 state）。 */
export function pressAt(state: LightsState, index: number): void {
  const board = state.board;
  if (!board.cells[index]) return;

  const w = board.w;
  const h = board.h;
  const x = index % w;
  const y = (index - x) / w;

  state.lights[index] ^= 1;
  if (x > 0 && board.cells[index - 1]) state.lights[index - 1] ^= 1;
  if (x + 1 < w && board.cells[index + 1]) state.lights[index + 1] ^= 1;
  if (y > 0 && board.cells[index - w]) state.lights[index - w] ^= 1;
  if (y + 1 < h && board.cells[index + w]) state.lights[index + w] ^= 1;
}

export function countOn(state: LightsState): number {
  let n = 0;
  for (let i = 0; i < state.lights.length; i++) {
    if (state.lights[i] && state.board.cells[i]) n++;
  }
  return n;
}

export function isAllOff(state: LightsState): boolean {
  return countOn(state) === 0;
}

/**
 * 改变尺寸，内容按左上角对齐，超出部分裁掉。
 * 新增出来的格子默认算「场地外」；`fillNew` 为 true 时改成「场地内 + 灯灭」。
 */
export function resizeLightsState(state: LightsState, w: number, h: number, fillNew?: boolean): LightsState {
  const cells = new Uint8Array(w * h);
  const lights = new Uint8Array(w * h);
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
      lights[dst] = state.lights[src];
    }
  }

  for (let i = 0; i < cells.length; i++) {
    if (cells[i]) playable++;
  }

  return {
    board: { w: w, h: h, cells: cells, playable: playable },
    lights: lights,
  };
}

function setBit(row: Uint32Array, bit: number): void {
  row[bit >> 5] |= 1 << (bit & 31);
}

function getBit(row: Uint32Array, bit: number): number {
  return (row[bit >> 5] >> (bit & 31)) & 1;
}

export function solveLights(state: LightsState, options?: LightsSolveOptions): LightsSolveResult {
  const startedAt = Date.now();
  const maxSolutions = options && options.maxSolutions ? options.maxSolutions : 32;
  const board = state.board;
  const w = board.w;
  const h = board.h;
  const total = w * h;

  const varOf: number[] = [];
  const vars: number[] = [];
  for (let i = 0; i < total; i++) {
    varOf.push(-1);
    if (board.cells[i]) {
      varOf[i] = vars.length;
      vars.push(i);
    }
  }

  const n = vars.length;

  function emptyResult(complete: boolean, totalSolutions: number, free: number, rank: number): LightsSolveResult {
    return {
      solutions: [],
      complete: complete,
      totalSolutions: totalSolutions,
      freeVariables: free,
      rank: rank,
      elapsedMs: Date.now() - startedAt,
    };
  }

  if (n === 0) return emptyResult(true, 0, 0, 0);

  const words = Math.ceil((n + 1) / 32);
  const matrix: Uint32Array[] = [];
  for (let i = 0; i < n; i++) matrix.push(new Uint32Array(words));

  for (let i = 0; i < n; i++) {
    const row = matrix[i];
    setBit(row, i);

    const cell = vars[i];
    const x = cell % w;
    const y = (cell - x) / w;

    const left = x > 0 ? varOf[cell - 1] : -1;
    const right = x + 1 < w ? varOf[cell + 1] : -1;
    const up = y > 0 ? varOf[cell - w] : -1;
    const down = y + 1 < h ? varOf[cell + w] : -1;
    if (left >= 0) setBit(row, left);
    if (right >= 0) setBit(row, right);
    if (up >= 0) setBit(row, up);
    if (down >= 0) setBit(row, down);

    if (state.lights[cell]) setBit(row, n);
  }

  // 高斯消元（GF(2)），化成行最简形
  let rank = 0;
  const pivotCols: number[] = [];

  for (let col = 0; col < n && rank < n; col++) {
    let pivot = -1;
    for (let r = rank; r < n; r++) {
      if (getBit(matrix[r], col)) {
        pivot = r;
        break;
      }
    }
    if (pivot < 0) continue;

    if (pivot !== rank) {
      const swap = matrix[rank];
      matrix[rank] = matrix[pivot];
      matrix[pivot] = swap;
    }

    const pivotRow = matrix[rank];
    for (let r = 0; r < n; r++) {
      if (r === rank) continue;
      if (getBit(matrix[r], col) === 0) continue;
      const row = matrix[r];
      for (let k = 0; k < words; k++) row[k] ^= pivotRow[k];
    }

    pivotCols.push(col);
    rank++;
  }

  // 检查矛盾行
  for (let r = rank; r < n; r++) {
    let hasCoefficient = false;
    for (let c = 0; c < n; c++) {
      if (getBit(matrix[r], c)) {
        hasCoefficient = true;
        break;
      }
    }
    if (!hasCoefficient && getBit(matrix[r], n)) {
      return emptyResult(true, 0, n - rank, rank);
    }
  }

  const isPivot: boolean[] = [];
  for (let i = 0; i < n; i++) isPivot.push(false);
  for (let i = 0; i < pivotCols.length; i++) isPivot[pivotCols[i]] = true;

  const freeCols: number[] = [];
  for (let c = 0; c < n; c++) {
    if (!isPivot[c]) freeCols.push(c);
  }

  const freeCount = freeCols.length;
  const totalSolutions = Math.pow(2, freeCount);
  const cap = Math.pow(2, Math.min(freeCount, 20));
  const count = Math.min(cap, maxSolutions);

  const solutions: number[][] = [];

  for (let mask = 0; mask < count; mask++) {
    const x: number[] = [];
    for (let i = 0; i < n; i++) x.push(0);

    const freeValues: number[] = [];
    for (let i = 0; i < freeCount; i++) {
      const bit = Math.floor(mask / Math.pow(2, i)) % 2;
      freeValues.push(bit);
      x[freeCols[i]] = bit;
    }

    for (let r = 0; r < pivotCols.length; r++) {
      let value = getBit(matrix[r], n);
      for (let i = 0; i < freeCount; i++) {
        if (freeValues[i] && getBit(matrix[r], freeCols[i])) value ^= 1;
      }
      x[pivotCols[r]] = value;
    }

    const presses: number[] = [];
    for (let i = 0; i < n; i++) {
      if (x[i]) presses.push(vars[i]);
    }
    solutions.push(presses);
  }

  // 按压次数少的放前面（更短的步骤）
  solutions.sort(function (a, b): number {
    return a.length - b.length;
  });

  return {
    solutions: solutions,
    complete: count >= totalSolutions,
    totalSolutions: totalSolutions,
    freeVariables: freeCount,
    rank: rank,
    elapsedMs: Date.now() - startedAt,
  };
}
