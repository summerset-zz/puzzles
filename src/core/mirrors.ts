/**
 * 反光镜（mirror / laser）。
 *
 * 规则：
 * - 场地是矩形，每格是：空白 / 墙 / 镜子。
 * - 入口与出口都在场地边缘，光从入口射进场地，目标是从指定出口射出去。
 * - 镜子可以旋转（45° 一档，共 4 种朝向），不能移动：
 *     ╲  ╱   —— 对角线：光被反射
 *     │  ─   —— 垂直于光线：光直接透过
 *     ─  │   —— 平行于光线：光被挡住
 *
 * 求解：沿着光走，走到反光镜时枚举「左转 / 右转 / 直穿」三条出路
 * （每种出路都唯一对应一个朝向），边走边给镜子定朝向；同一面镜子被
 * 走第二次时沿用已定的朝向。用 (格子, 入射方向) 去重防止绕圈。
 */

export const CELL_EMPTY = 0;
export const CELL_WALL = 1;
export const CELL_MIRROR = 2;

export const DIR_N = 0;
export const DIR_E = 1;
export const DIR_S = 2;
export const DIR_W = 3;

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/** 某个方向走的格子偏移，给界面画光路用。 */
export function dirDelta(dir: number): { dx: number; dy: number } {
  return { dx: DX[dir], dy: DY[dir] };
}

/** 朝下：按 45° 顺时针旋转的 4 个朝向。 */
export const ORI_BACK = 0; // ╲
export const ORI_VERT = 1; // │
export const ORI_SLASH = 2; // ╱
export const ORI_HORZ = 3; // ─

const ORI_CHARS = ['╲', '│', '╱', '─'];

export function orientChar(ori: number): string {
  return ORI_CHARS[ori] === undefined ? '╲' : ORI_CHARS[ori];
}

export function nextOrient(ori: number): number {
  return (ori + 1) % 4;
}

export type Side = 'top' | 'bottom' | 'left' | 'right';

export const SIDES: { value: Side; label: string }[] = [
  { value: 'top', label: '顶边' },
  { value: 'bottom', label: '底边' },
  { value: 'left', label: '左边' },
  { value: 'right', label: '右边' },
];

export function sideLabel(side: Side): string {
  for (let i = 0; i < SIDES.length; i++) {
    if (SIDES[i].value === side) return SIDES[i].label;
  }
  return side;
}

/** 光从这一边射入时的前进方向。 */
function inwardDir(side: Side): number {
  if (side === 'bottom') return DIR_N;
  if (side === 'top') return DIR_S;
  if (side === 'left') return DIR_E;
  return DIR_W;
}

/** 光从这一边射出时的方向。 */
function outwardDir(side: Side): number {
  if (side === 'bottom') return DIR_S;
  if (side === 'top') return DIR_N;
  if (side === 'left') return DIR_W;
  return DIR_E;
}

export interface EdgeCell {
  x: number;
  y: number;
  dir: number;
}

export function edgeCell(w: number, h: number, side: Side, index: number, outward: boolean): EdgeCell {
  const dir = outward ? outwardDir(side) : inwardDir(side);
  if (side === 'bottom') return { x: index, y: h - 1, dir: dir };
  if (side === 'top') return { x: index, y: 0, dir: dir };
  if (side === 'left') return { x: 0, y: index, dir: dir };
  return { x: w - 1, y: index, dir: dir };
}

/** 这条边上可用的格子数。 */
export function sideLength(w: number, h: number, side: Side): number {
  return side === 'top' || side === 'bottom' ? w : h;
}

export interface MirrorState {
  w: number;
  h: number;
  /** 长度 w*h，值是 CELL_* 常量。 */
  cells: Uint8Array;
  entrySide: Side;
  /** 0 开始；上下边是列号，左右边是行号。 */
  entryIndex: number;
  exitSide: Side;
  exitIndex: number;
}

export interface MirrorStep {
  /** 'pass' 直穿，'reflect' 反射，'block' 挡住。 */
  kind: 'pass' | 'reflect' | 'block';
  dir: number;
}

/** 光按 ori 朝向前进方向 dir 射到镜子上的结果。 */
export function interact(ori: number, dir: number): MirrorStep {
  if (ori === ORI_VERT) {
    // 竖镜：横着来的光垂直于镜面 → 透过；竖着来的光与之平行 → 挡住
    return dir === DIR_E || dir === DIR_W ? { kind: 'pass', dir: dir } : { kind: 'block', dir: dir };
  }
  if (ori === ORI_HORZ) {
    return dir === DIR_N || dir === DIR_S ? { kind: 'pass', dir: dir } : { kind: 'block', dir: dir };
  }
  if (ori === ORI_SLASH) return { kind: 'reflect', dir: dir ^ 1 };
  return { kind: 'reflect', dir: dir ^ 3 };
}

/** 入射方向为 dir 时，三条出路各自对应的朝向：左转、右转、直穿。 */
export function candidates(dir: number): number[] {
  const horizontal = dir === DIR_E || dir === DIR_W;
  const straight = horizontal ? ORI_VERT : ORI_HORZ;
  return [ORI_BACK, ORI_SLASH, straight];
}

export function parseMirrorRows(
  rows: string[],
  entrySide: Side,
  entryIndex: number,
  exitSide: Side,
  exitIndex: number
): MirrorState {
  let w = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }
  if (w === 0) w = 1;
  const h = rows.length > 0 ? rows.length : 1;

  const cells = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < w; x++) {
      const ch = x < row.length ? row.charAt(x).toUpperCase() : '';
      let value = CELL_EMPTY;
      if (ch === 'M' || ch === '\u25C7' || ch === '\u25C6') value = CELL_MIRROR;
      else if (ch === 'W' || ch === '#' || ch === '\u2588') value = CELL_WALL;
      cells[y * w + x] = value;
    }
  }
  return {
    w: w,
    h: h,
    cells: cells,
    entrySide: entrySide,
    entryIndex: entryIndex,
    exitSide: exitSide,
    exitIndex: exitIndex,
  };
}

export function mirrorsToRows(state: MirrorState): string[] {
  const rows: string[] = [];
  for (let y = 0; y < state.h; y++) {
    let row = '';
    for (let x = 0; x < state.w; x++) {
      const cell = state.cells[y * state.w + x];
      row += cell === CELL_WALL ? 'W' : cell === CELL_MIRROR ? 'M' : '-';
    }
    rows.push(row);
  }
  return rows;
}

export function createMirrorState(w: number, h: number): MirrorState {
  return {
    w: w,
    h: h,
    cells: new Uint8Array(w * h),
    entrySide: 'bottom',
    entryIndex: Math.min(w - 1, Math.floor(w / 2)),
    exitSide: 'top',
    exitIndex: Math.min(w - 1, Math.floor(w / 2)),
  };
}

export function cloneMirrorState(state: MirrorState): MirrorState {
  return {
    w: state.w,
    h: state.h,
    cells: new Uint8Array(state.cells),
    entrySide: state.entrySide,
    entryIndex: state.entryIndex,
    exitSide: state.exitSide,
    exitIndex: state.exitIndex,
  };
}

export function resizeMirrorState(state: MirrorState, w: number, h: number): MirrorState {
  const next = createMirrorState(w, h);
  const cw = w < state.w ? w : state.w;
  const ch = h < state.h ? h : state.h;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) next.cells[y * w + x] = state.cells[y * state.w + x];
  }
  next.entrySide = state.entrySide;
  next.exitSide = state.exitSide;
  next.entryIndex = Math.min(state.entryIndex, sideLength(w, h, next.entrySide) - 1);
  next.exitIndex = Math.min(state.exitIndex, sideLength(w, h, next.exitSide) - 1);
  return next;
}

export function cycleCell(cells: Uint8Array, index: number): void {
  cells[index] = (cells[index] + 1) % 3;
}

export interface MirrorIssue {
  code: string;
  message: string;
}

export function validateMirrors(state: MirrorState): MirrorIssue[] {
  const issues: MirrorIssue[] = [];
  const entryLen = sideLength(state.w, state.h, state.entrySide);
  const exitLen = sideLength(state.w, state.h, state.exitSide);

  if (state.entryIndex < 0 || state.entryIndex >= entryLen) {
    issues.push({ code: 'bad-entry', message: '入口位置超出这条边的范围。' });
    return issues;
  }
  if (state.exitIndex < 0 || state.exitIndex >= exitLen) {
    issues.push({ code: 'bad-exit', message: '出口位置超出这条边的范围。' });
    return issues;
  }

  const entry = edgeCell(state.w, state.h, state.entrySide, state.entryIndex, false);
  const exit = edgeCell(state.w, state.h, state.exitSide, state.exitIndex, true);

  if (state.cells[entry.y * state.w + entry.x] === CELL_WALL) {
    issues.push({ code: 'entry-wall', message: '入口那格是墙，光根本进不来。' });
  }
  if (state.cells[exit.y * state.w + exit.x] === CELL_WALL) {
    issues.push({ code: 'exit-wall', message: '出口那格是墙，光出不去。' });
  }
  if (entry.x === exit.x && entry.y === exit.y) {
    issues.push({ code: 'same-cell', message: '入口和出口是同一格。' });
  }
  return issues;
}

export interface MirrorSolution {
  /** 每格的镜子朝向；0..3 表示解里定下的朝向，-1 表示用不到的镜子。 */
  orient: Int8Array;
  /** 光经过的格子（按顺序，可能重复）。 */
  beam: number[];
  /** 与 beam 一一对应的出射方向。 */
  beamDirs: number[];
  /** 光路上用到的镜子数量。 */
  usedMirrors: number;
  /** 光走的格数。 */
  length: number;
}

export interface MirrorSolveResult {
  solution: MirrorSolution | null;
  nodes: number;
  /** 搜索是否自然跑完（跑完且没解 = 真的无解）。 */
  complete: boolean;
  aborted: boolean;
  elapsedMs: number;
}

export interface MirrorSolveOptions {
  maxNodes?: number;
  timeLimitMs?: number;
}

export function solveMirrors(state: MirrorState, options?: MirrorSolveOptions): MirrorSolveResult {
  const started = Date.now();
  const maxNodes = options && options.maxNodes !== undefined ? options.maxNodes : 2000000;
  const timeLimitMs = options && options.timeLimitMs !== undefined ? options.timeLimitMs : 3000;

  const w = state.w;
  const h = state.h;

  if (validateMirrors(state).length > 0) {
    return { solution: null, nodes: 0, complete: true, aborted: false, elapsedMs: 0 };
  }

  const entry = edgeCell(w, h, state.entrySide, state.entryIndex, false);
  const exit = edgeCell(w, h, state.exitSide, state.exitIndex, true);

  const orient = new Int8Array(w * h);
  orient.fill(-1);

  const visited: { [key: number]: true } = {};
  const beam: number[] = [];
  const beamDirs: number[] = [];

  let nodes = 0;
  let aborted = false;
  let solved = false;

  function enter(x: number, y: number, dir: number): boolean {
    if (nodes >= maxNodes) {
      aborted = true;
      return false;
    }
    if ((nodes & 1023) === 0 && Date.now() - started > timeLimitMs) {
      aborted = true;
      return false;
    }
    nodes++;

    const index = y * w + x;
    const key = index * 4 + dir;
    if (visited[key]) return false;
    visited[key] = true;
    beam.push(index);
    beamDirs.push(dir);

    const cell = state.cells[index];
    if (cell === CELL_WALL) return fail(key);

    let outDir = dir;
    if (cell === CELL_MIRROR) {
      const fixed = orient[index];
      if (fixed >= 0) {
        const step = interact(fixed, dir);
        if (step.kind === 'block') return fail(key);
        outDir = step.dir;
      } else {
        const options = candidates(dir);
        for (let i = 0; i < options.length; i++) {
          orient[index] = options[i];
          const step = interact(options[i], dir);
          if (step.kind !== 'block') {
            beamDirs[beam.length - 1] = step.dir;
            if (advance(x, y, step.dir)) return true;
          }
          orient[index] = -1;
        }
        return fail(key);
      }
    }

    beamDirs[beam.length - 1] = outDir;
    if (advance(x, y, outDir)) return true;
    return fail(key);
  }

  function advance(x: number, y: number, dir: number): boolean {
    const nx = x + DX[dir];
    const ny = y + DY[dir];
    if (nx < 0 || nx >= w || ny < 0 || ny >= h) {
      // 射出棋盘：必须正好从出口出去
      return x === exit.x && y === exit.y && dir === exit.dir;
    }
    return enter(nx, ny, dir);
  }

  function fail(key: number): boolean {
    delete visited[key];
    beam.pop();
    beamDirs.pop();
    return false;
  }

  solved = enter(entry.x, entry.y, entry.dir);

  const elapsedMs = Date.now() - started;

  if (!solved) {
    return {
      solution: null,
      nodes: nodes,
      complete: !aborted,
      aborted: aborted,
      elapsedMs: elapsedMs,
    };
  }

  let usedMirrors = 0;
  for (let i = 0; i < w * h; i++) {
    if (state.cells[i] === CELL_MIRROR && orient[i] >= 0) usedMirrors++;
  }

  return {
    solution: {
      orient: orient,
      beam: beam.slice(),
      beamDirs: beamDirs.slice(),
      usedMirrors: usedMirrors,
      length: beam.length,
    },
    nodes: nodes,
    complete: true,
    aborted: false,
    elapsedMs: elapsedMs,
  };
}

/** 光路格子集合，供界面高亮用。 */
export function beamCellSet(solution: MirrorSolution): number[] {
  const flags: number[] = [];
  const seen: { [index: number]: true } = {};
  for (let i = 0; i < solution.beam.length; i++) {
    const index = solution.beam[i];
    if (seen[index]) continue;
    seen[index] = true;
    flags.push(index);
  }
  return flags;
}
