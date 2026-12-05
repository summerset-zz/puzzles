/**
 * 反光镜（mirror / laser）。
 *
 * 场地：矩形，**最外一圈永远是墙**，只有入口和出口可以开在这一圈上
 *（且不能开在四个角）。所以描述一个场景时只需要给出：出入口位置、
 * 场景内部的墙、以及镜子的坐标。
 *
 * 镜子可以转（45° 一档，4 种朝向），不能移动：
 *   ╲  ╱   对角线：光被反射
 *   │  ─   垂直于光线：光透过；平行于光线：光被挡住
 *
 * 求解：沿光走，遇到镜子时枚举「左转 / 右转 / 直穿」三条出路（每条出路
 * 唯一确定朝向），边走边定朝向；(格子, 入射方向) 去重防绕圈。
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

export function dirDelta(dir: number): { dx: number; dy: number } {
  return { dx: DX[dir], dy: DY[dir] };
}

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

export function interact(ori: number, dir: number): { kind: 'pass' | 'reflect' | 'block'; dir: number } {
  if (ori === ORI_VERT) {
    return dir === DIR_E || dir === DIR_W ? { kind: 'pass', dir: dir } : { kind: 'block', dir: dir };
  }
  if (ori === ORI_HORZ) {
    return dir === DIR_N || dir === DIR_S ? { kind: 'pass', dir: dir } : { kind: 'block', dir: dir };
  }
  if (ori === ORI_SLASH) return { kind: 'reflect', dir: dir ^ 1 };
  return { kind: 'reflect', dir: dir ^ 3 };
}

/** 入射方向为 dir 时三条出路各自的朝向：右转、左转、直穿。 */
export function candidates(dir: number): number[] {
  const horizontal = dir === DIR_E || dir === DIR_W;
  const straight = horizontal ? ORI_VERT : ORI_HORZ;
  return [ORI_BACK, ORI_SLASH, straight];
}

export type MirrorTool = 'empty' | 'mirror' | 'wall' | 'entry' | 'exit';

export const MIRROR_TOOLS: { value: MirrorTool; label: string }[] = [
  { value: 'empty', label: '空白' },
  { value: 'mirror', label: '镜子' },
  { value: 'wall', label: '墙' },
  { value: 'entry', label: '入口' },
  { value: 'exit', label: '出口' },
];

export interface MirrorState {
  w: number;
  h: number;
  /** 长度 w*h，值是 CELL_* 常量（外圈固定为墙）。 */
  cells: Uint8Array;
  entryX: number;
  entryY: number;
  exitX: number;
  exitY: number;
}

export const MIN_SIZE = 3;

export function isRing(w: number, h: number, x: number, y: number): boolean {
  return x === 0 || y === 0 || x === w - 1 || y === h - 1;
}

export function isCorner(w: number, h: number, x: number, y: number): boolean {
  return (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
}

/** 光从这一格射入的方向；不在外圈或位于拐角时返回 -1。 */
export function inwardDirAt(w: number, h: number, x: number, y: number): number {
  if (!isRing(w, h, x, y) || isCorner(w, h, x, y)) return -1;
  if (y === h - 1) return DIR_N;
  if (y === 0) return DIR_S;
  if (x === 0) return DIR_E;
  return DIR_W;
}

/** 光从这一格射出的方向（和射入相反）。 */
export function outwardDirAt(w: number, h: number, x: number, y: number): number {
  const inward = inwardDirAt(w, h, x, y);
  return inward < 0 ? -1 : inward ^ 2;
}

function defaultEntry(w: number, h: number): { x: number; y: number } {
  return { x: Math.floor((w - 1) / 2), y: h - 1 };
}

function defaultExit(w: number): { x: number; y: number } {
  return { x: Math.floor((w - 1) / 2), y: 0 };
}

export function createMirrorState(w: number, h: number): MirrorState {
  const width = Math.max(MIN_SIZE, Math.round(w) || MIN_SIZE);
  const height = Math.max(MIN_SIZE, Math.round(h) || MIN_SIZE);
  const state: MirrorState = {
    w: width,
    h: height,
    cells: new Uint8Array(width * height),
    entryX: 0,
    entryY: 0,
    exitX: 0,
    exitY: 0,
  };
  const entry = defaultEntry(width, height);
  const exit = defaultExit(width);
  state.entryX = entry.x;
  state.entryY = entry.y;
  state.exitX = exit.x;
  state.exitY = exit.y;
  return normalize(state);
}

export function cloneMirrorState(state: MirrorState): MirrorState {
  return {
    w: state.w,
    h: state.h,
    cells: new Uint8Array(state.cells),
    entryX: state.entryX,
    entryY: state.entryY,
    exitX: state.exitX,
    exitY: state.exitY,
  };
}

/** 把不合法的地方修回来：出入口落在外圈非拐角、外圈除出入口外全是墙。 */
export function normalize(state: MirrorState): MirrorState {
  const next = cloneMirrorState(state);
  const w = next.w;
  const h = next.h;

  if (inwardDirAt(w, h, next.entryX, next.entryY) < 0) {
    const entry = defaultEntry(w, h);
    next.entryX = entry.x;
    next.entryY = entry.y;
  }
  if (inwardDirAt(w, h, next.exitX, next.exitY) < 0) {
    const exit = defaultExit(w);
    next.exitX = exit.x;
    next.exitY = exit.y;
  }
  if (next.entryX === next.exitX && next.entryY === next.exitY) {
    const exit = defaultExit(w);
    if (exit.x !== next.entryX || exit.y !== next.entryY) {
      next.exitX = exit.x;
      next.exitY = exit.y;
    } else {
      const entry = defaultEntry(w, h);
      next.entryX = entry.x;
      next.entryY = entry.y;
    }
  }

  // 外圈一律是墙；入口 / 出口只是这一圈上的开口，格子本身仍是墙
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isRing(w, h, x, y)) continue;
      next.cells[y * w + x] = CELL_WALL;
    }
  }
  return next;
}

export function resizeMirrorState(state: MirrorState, w: number, h: number): MirrorState {
  const width = Math.max(MIN_SIZE, Math.round(w) || MIN_SIZE);
  const height = Math.max(MIN_SIZE, Math.round(h) || MIN_SIZE);
  const next: MirrorState = {
    w: width,
    h: height,
    cells: new Uint8Array(width * height),
    entryX: state.entryX,
    entryY: state.entryY,
    exitX: state.exitX,
    exitY: state.exitY,
  };
  const cw = width < state.w ? width : state.w;
  const ch = height < state.h ? height : state.h;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) next.cells[y * width + x] = state.cells[y * state.w + x];
  }
  return normalize(next);
}

/** 按工具改一格；不合法的操作原样返回。 */
export function applyTool(state: MirrorState, x: number, y: number, tool: MirrorTool): MirrorState {
  if (x < 0 || y < 0 || x >= state.w || y >= state.h) return state;
  const next = cloneMirrorState(state);

  if (isRing(next.w, next.h, x, y)) {
    if (isCorner(next.w, next.h, x, y)) return state;
    if (tool === 'entry') {
      next.entryX = x;
      next.entryY = y;
    } else if (tool === 'exit') {
      next.exitX = x;
      next.exitY = y;
    } else {
      return state;
    }
  } else {
    const index = y * next.w + x;
    if (tool === 'empty') next.cells[index] = CELL_EMPTY;
    else if (tool === 'mirror') next.cells[index] = CELL_MIRROR;
    else if (tool === 'wall') next.cells[index] = CELL_WALL;
    else return state;
  }
  return normalize(next);
}

/** 清空场内（保留外圈与出入口）。 */
export function clearField(state: MirrorState): MirrorState {
  const next = cloneMirrorState(state);
  for (let y = 1; y < next.h - 1; y++) {
    for (let x = 1; x < next.w - 1; x++) next.cells[y * next.w + x] = CELL_EMPTY;
  }
  return normalize(next);
}

export function cellChar(state: MirrorState, x: number, y: number): string {
  if (x === state.entryX && y === state.entryY) return 'E';
  if (x === state.exitX && y === state.exitY) return 'X';
  const cell = state.cells[y * state.w + x];
  return cell === CELL_WALL ? '#' : cell === CELL_MIRROR ? 'M' : '.';
}

export function mirrorsToRows(state: MirrorState): string[] {
  const rows: string[] = [];
  for (let y = 0; y < state.h; y++) {
    let row = '';
    for (let x = 0; x < state.w; x++) row += cellChar(state, x, y);
    rows.push(row);
  }
  return rows;
}

export interface MirrorIssue {
  code: string;
  message: string;
}

export function validateMirrors(state: MirrorState): MirrorIssue[] {
  const issues: MirrorIssue[] = [];
  if (state.w < MIN_SIZE || state.h < MIN_SIZE) {
    issues.push({ code: 'too-small', message: '场地至少要是 3×3（外圈是墙）。' });
    return issues;
  }
  if (inwardDirAt(state.w, state.h, state.entryX, state.entryY) < 0) {
    issues.push({ code: 'bad-entry', message: '入口必须在最外圈，且不能放在四个角上。' });
  }
  if (inwardDirAt(state.w, state.h, state.exitX, state.exitY) < 0) {
    issues.push({ code: 'bad-exit', message: '出口必须在最外圈，且不能放在四个角上。' });
  }
  if (state.entryX === state.exitX && state.entryY === state.exitY) {
    issues.push({ code: 'same-cell', message: '入口和出口是同一格。' });
  }
  return issues;
}

export interface MirrorSolution {
  /** 每格的镜子朝向；0..3 是解里定下的朝向，-1 表示用不到的镜子。 */
  orient: Int8Array;
  /** 光经过的格子（按顺序，可能重复）。 */
  beam: number[];
  beamDirs: number[];
  usedMirrors: number;
  length: number;
}

export interface MirrorSolveResult {
  solution: MirrorSolution | null;
  nodes: number;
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

  const entryDir = inwardDirAt(w, h, state.entryX, state.entryY);
  const exitDir = outwardDirAt(w, h, state.exitX, state.exitY);
  if (entryDir < 0 || exitDir < 0 || validateMirrors(state).length > 0) {
    return { solution: null, nodes: 0, complete: true, aborted: false, elapsedMs: 0 };
  }

  const entryIndex = state.entryY * w + state.entryX;
  const exitIndex = state.exitY * w + state.exitX;

  const orient = new Int8Array(w * h);
  orient.fill(-1);

  const visited: { [key: number]: true } = {};
  const beam: number[] = [];
  const beamDirs: number[] = [];

  let nodes = 0;
  let aborted = false;

  function fail(key: number): boolean {
    delete visited[key];
    beam.pop();
    beamDirs.pop();
    return false;
  }

  function advance(x: number, y: number, dir: number): boolean {
    const nx = x + DX[dir];
    const ny = y + DY[dir];
    if (nx < 0 || nx >= w || ny < 0 || ny >= h) {
      return x === state.exitX && y === state.exitY && dir === exitDir;
    }
    return enter(nx, ny, dir);
  }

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

    const opening = index === entryIndex || index === exitIndex;
    const cell = opening ? CELL_EMPTY : state.cells[index];
    if (cell === CELL_WALL) return fail(key);

    if (cell === CELL_MIRROR) {
      const fixed = orient[index];
      if (fixed >= 0) {
        const step = interact(fixed, dir);
        if (step.kind === 'block') return fail(key);
        beamDirs[beam.length - 1] = step.dir;
        if (advance(x, y, step.dir)) return true;
        return fail(key);
      }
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

    if (advance(x, y, dir)) return true;
    return fail(key);
  }

  const solved = enter(state.entryX, state.entryY, entryDir);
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

/** 光路格子集合（去重），供界面判断哪些镜子要淡化。 */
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
