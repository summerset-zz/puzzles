/**
 * 宝石（gem shuffle）。
 *
 * 规则：
 * - 场地是矩形，每格有一个「底座颜色」，也就是这格应该放什么颜色的宝石。
 * - 每格当前摆着一颗宝石，各色宝石数量与各色底座数量相同。
 * - 一次操作是「推一行」或「推一列」：该行 / 列整体循环移动一格
 *   （推出去的那颗从另一端回到同一行 / 列）。
 * - 目标：每格的宝石颜色与这格的底座颜色相同。
 *
 * 求解：所有可能状态是「宝石在格子上的排列」，规模不大；
 * 用 BFS 求最少步数，节点数与耗时有上限，超了就报告「没算完」。
 */

export interface GemColorInfo {
  key: string;
  /** 中文名，用于界面与步骤说明。 */
  label: string;
  /** ASCII 导入 / 导出用的字母。 */
  letter: string;
  /** CSS 颜色，优先读主题变量。 */
  css: string;
}

export const GEM_COLORS: GemColorInfo[] = [
  { key: 'green', label: '绿', letter: 'G', css: 'var(--pz-gem-green, #46a35b)' },
  { key: 'white', label: '白', letter: 'W', css: 'var(--pz-gem-white, #e6e1d3)' },
  { key: 'red', label: '红', letter: 'R', css: 'var(--pz-gem-red, #d1443a)' },
  { key: 'blue', label: '蓝', letter: 'B', css: 'var(--pz-gem-blue, #3d7fd1)' },
  { key: 'yellow', label: '黄', letter: 'Y', css: 'var(--pz-gem-yellow, #e0b03a)' },
  { key: 'purple', label: '紫', letter: 'P', css: 'var(--pz-gem-purple, #8a5bc4)' },
  { key: 'orange', label: '橙', letter: 'O', css: 'var(--pz-gem-orange, #d9772f)' },
  { key: 'cyan', label: '青', letter: 'C', css: 'var(--pz-gem-cyan, #2fa6a6)' },
];

export function colorLabel(index: number): string {
  return GEM_COLORS[index] ? GEM_COLORS[index].label : '?';
}

export function colorLetter(index: number): string {
  return GEM_COLORS[index] ? GEM_COLORS[index].letter : '.';
}

export function colorCss(index: number): string {
  return GEM_COLORS[index] ? GEM_COLORS[index].css : 'transparent';
}

/** 识别一个字符；认不出来返回 -1。 */
export function charToColor(ch: string): number {
  if (!ch) return -1;
  const upper = ch.toUpperCase();
  for (let i = 0; i < GEM_COLORS.length; i++) {
    if (GEM_COLORS[i].letter === upper) return i;
  }
  for (let i = 0; i < GEM_COLORS.length; i++) {
    if (GEM_COLORS[i].label === ch) return i;
  }
  return -1;
}

export interface GemState {
  w: number;
  h: number;
  /** 长度 w*h：每格该放的颜色。 */
  base: Uint8Array;
  /** 长度 w*h：每格当前的颜色。 */
  gems: Uint8Array;
}

export interface GemMove {
  /** 'row' 推整行，'col' 推整列。 */
  axis: 'row' | 'col';
  /** 0 开始的行号 / 列号。 */
  index: number;
  /** 行：1 = 向右，-1 = 向左；列：1 = 向下，-1 = 向上。 */
  dir: 1 | -1;
}

function rowWidth(rows: string[]): number {
  let w = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }
  return w;
}

function parseRowInto(target: Uint8Array, row: string, offset: number, w: number): void {
  for (let x = 0; x < w; x++) {
    const ch = x < row.length ? row.charAt(x) : '';
    const color = charToColor(ch);
    target[offset + x] = color < 0 ? 0 : color;
  }
}

/** 用两段 ASCII 建状态：底座一组行、宝石一组行。 */
export function parseGemRows(baseRows: string[], gemRows: string[]): GemState {
  let w = rowWidth(baseRows);
  const gw = rowWidth(gemRows);
  if (gw > w) w = gw;
  if (w === 0) w = 1;
  let h = baseRows.length > gemRows.length ? baseRows.length : gemRows.length;
  if (h === 0) h = 1;

  const base = new Uint8Array(w * h);
  const gems = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    parseRowInto(base, baseRows[y] || '', y * w, w);
    parseRowInto(gems, gemRows[y] || '', y * w, w);
  }
  return { w: w, h: h, base: base, gems: gems };
}

export function stateToRows(cells: Uint8Array, w: number, h: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) row += colorLetter(cells[y * w + x]);
    rows.push(row);
  }
  return rows;
}

export function baseToRows(state: GemState): string[] {
  return stateToRows(state.base, state.w, state.h);
}

export function gemsToRows(state: GemState): string[] {
  return stateToRows(state.gems, state.w, state.h);
}

export function createGemState(w: number, h: number): GemState {
  return { w: w, h: h, base: new Uint8Array(w * h), gems: new Uint8Array(w * h) };
}

export function cloneGemState(state: GemState): GemState {
  return {
    w: state.w,
    h: state.h,
    base: new Uint8Array(state.base),
    gems: new Uint8Array(state.gems),
  };
}

export function resizeGemState(state: GemState, w: number, h: number): GemState {
  const next = createGemState(w, h);
  const cw = w < state.w ? w : state.w;
  const ch = h < state.h ? h : state.h;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      next.base[y * w + x] = state.base[y * state.w + x];
      next.gems[y * w + x] = state.gems[y * state.w + x];
    }
  }
  return next;
}

/** 在 gems 上原地推一次。 */
export function applyMove(gems: Uint8Array, w: number, h: number, move: GemMove): void {
  if (move.axis === 'row') {
    const base = move.index * w;
    if (move.dir === 1) {
      const last = gems[base + w - 1];
      for (let c = w - 1; c > 0; c--) gems[base + c] = gems[base + c - 1];
      gems[base] = last;
    } else {
      const first = gems[base];
      for (let c = 0; c < w - 1; c++) gems[base + c] = gems[base + c + 1];
      gems[base + w - 1] = first;
    }
    return;
  }

  if (move.dir === 1) {
    const last = gems[(h - 1) * w + move.index];
    for (let r = h - 1; r > 0; r--) gems[r * w + move.index] = gems[(r - 1) * w + move.index];
    gems[move.index] = last;
  } else {
    const first = gems[move.index];
    for (let r = 0; r < h - 1; r++) gems[r * w + move.index] = gems[(r + 1) * w + move.index];
    gems[(h - 1) * w + move.index] = first;
  }
}

export function invertMove(move: GemMove): GemMove {
  return { axis: move.axis, index: move.index, dir: move.dir === 1 ? -1 : 1 };
}

export function describeMove(move: GemMove): string {
  if (move.axis === 'row') {
    return '第 ' + (move.index + 1) + ' 行' + (move.dir === 1 ? '向右推' : '向左推');
  }
  return '第 ' + (move.index + 1) + ' 列' + (move.dir === 1 ? '向下推' : '向上推');
}

export function isSolved(state: GemState): boolean {
  return isSolvedCells(state.base, state.gems);
}

export function isSolvedCells(base: Uint8Array, gems: Uint8Array): boolean {
  for (let i = 0; i < base.length; i++) {
    if (base[i] !== gems[i]) return false;
  }
  return true;
}

/** 各颜色出现次数，下标是颜色。 */
export function colorCounts(cells: Uint8Array): number[] {
  const counts: number[] = [];
  for (let i = 0; i < GEM_COLORS.length; i++) counts.push(0);
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c < counts.length) counts[c]++;
  }
  return counts;
}

export interface GemIssue {
  code: string;
  message: string;
}

export function validateGems(state: GemState): GemIssue[] {
  const issues: GemIssue[] = [];
  if (state.w * state.h === 0) return issues;

  const baseCounts = colorCounts(state.base);
  const gemCounts = colorCounts(state.gems);
  let mismatch = false;
  for (let c = 0; c < GEM_COLORS.length; c++) {
    if (baseCounts[c] !== gemCounts[c]) mismatch = true;
  }
  if (mismatch) {
    const parts: string[] = [];
    for (let c = 0; c < GEM_COLORS.length; c++) {
      if (baseCounts[c] !== gemCounts[c]) {
        parts.push(GEM_COLORS[c].label + '：底座 ' + baseCounts[c] + ' / 宝石 ' + gemCounts[c]);
      }
    }
    issues.push({
      code: 'count-mismatch',
      message: '各色宝石数量必须与底座数量一致 —— ' + parts.join('，'),
    });
  }
  return issues;
}

export interface GemSolution {
  moves: GemMove[];
  /** 每一步之后的棋盘（含初始），长度 = moves.length + 1。 */
  boards: Uint8Array[];
}

export interface GemSolveResult {
  solution: GemSolution | null;
  /** 搜索过的状态数。 */
  nodes: number;
  /** 搜索是否自然跑完（跑完且没解 = 真的无解）。 */
  complete: boolean;
  aborted: boolean;
  elapsedMs: number;
}

export interface GemSolveOptions {
  maxNodes?: number;
  timeLimitMs?: number;
  maxDepth?: number;
}

function encodeCells(cells: Uint8Array): string {
  let out = '';
  for (let i = 0; i < cells.length; i++) out += String.fromCharCode(cells[i]);
  return out;
}

/** 生成该棋盘的合法推法（跳过无意义的：1 宽的行只有一种转法）。 */
export function gemMoves(w: number, h: number): GemMove[] {
  const moves: GemMove[] = [];
  if (w > 1) {
    for (let r = 0; r < h; r++) {
      moves.push({ axis: 'row', index: r, dir: 1 });
      if (w > 2) moves.push({ axis: 'row', index: r, dir: -1 });
    }
  }
  if (h > 1) {
    for (let c = 0; c < w; c++) {
      moves.push({ axis: 'col', index: c, dir: 1 });
      if (h > 2) moves.push({ axis: 'col', index: c, dir: -1 });
    }
  }
  return moves;
}

export function replayMoves(state: GemState, moves: GemMove[]): Uint8Array[] {
  const boards: Uint8Array[] = [new Uint8Array(state.gems)];
  let current = new Uint8Array(state.gems);
  for (let i = 0; i < moves.length; i++) {
    current = new Uint8Array(current);
    applyMove(current, state.w, state.h, moves[i]);
    boards.push(current);
  }
  return boards;
}

export function solveGems(state: GemState, options?: GemSolveOptions): GemSolveResult {
  const started = Date.now();
  const maxNodes = options && options.maxNodes !== undefined ? options.maxNodes : 400000;
  const timeLimitMs = options && options.timeLimitMs !== undefined ? options.timeLimitMs : 3000;
  const maxDepth = options && options.maxDepth !== undefined ? options.maxDepth : 40;

  const w = state.w;
  const h = state.h;
  const start = new Uint8Array(state.gems);
  const moveList = gemMoves(w, h);

  const seen: { [key: string]: number } = {};
  const queue: Uint8Array[] = [start];
  const parents: number[] = [-1];
  const stepMove: (GemMove | null)[] = [null];
  const depths: number[] = [0];
  seen[encodeCells(start)] = 0;

  let head = 0;
  let nodes = 0;
  let aborted = false;
  let complete = false;
  let found = -1;

  while (head < queue.length) {
    if (isSolvedCells(state.base, queue[head])) {
      found = head;
      break;
    }
    if (nodes >= maxNodes) {
      aborted = true;
      break;
    }
    if ((nodes & 511) === 0 && Date.now() - started > timeLimitMs) {
      aborted = true;
      break;
    }
    nodes++;
    head++;

    const depth = depths[head - 1];
    if (depth >= maxDepth) continue;

    const cur = queue[head - 1];
    for (let i = 0; i < moveList.length; i++) {
      const next = new Uint8Array(cur);
      applyMove(next, w, h, moveList[i]);
      const key = encodeCells(next);
      if (seen[key] !== undefined) continue;
      seen[key] = queue.length;
      queue.push(next);
      parents.push(head - 1);
      stepMove.push(moveList[i]);
      depths.push(depth + 1);
    }
  }

  const elapsedMs = Date.now() - started;

  if (found < 0) {
    if (!aborted) complete = true;
    return { solution: null, nodes: nodes, complete: complete, aborted: aborted, elapsedMs: elapsedMs };
  }

  const moves: GemMove[] = [];
  let cursor = found;
  while (cursor > 0) {
    const move = stepMove[cursor];
    if (move) moves.push(move);
    cursor = parents[cursor];
  }
  moves.reverse();

  return {
    solution: { moves: moves, boards: replayMoves(state, moves) },
    nodes: nodes,
    complete: true,
    aborted: false,
    elapsedMs: elapsedMs,
  };
}
