/**
 * 方块几何。
 *
 * 产物目标是 ES5（`lib` 只有 ES5 + DOM），所以这里只用普通对象与数组，
 * 不使用 Map / Set / Symbol / Promise，也不写 async / generator。
 */

export type PieceKind = 'I' | 'L' | 'Lr' | 'Z' | 'Zr' | 'O' | 'T';

/** 每种方块的可用数量。 */
export type PieceCounts = { [K in PieceKind]: number };

export interface Cell {
  x: number;
  y: number;
}

/** 方块的一个旋转态，已归一化到左上角（最小坐标为 0）。 */
export interface Orientation {
  key: string;
  w: number;
  h: number;
  cells: Cell[];
}

/** 展示与配色顺序。 */
export const PIECE_KINDS: PieceKind[] = ['I', 'O', 'T', 'L', 'Lr', 'Z', 'Zr'];

export const PIECE_LABELS: { [K in PieceKind]: string } = {
  I: 'I',
  O: 'O',
  T: 'T',
  L: 'L',
  Lr: 'L′',
  Z: 'Z',
  Zr: 'Z′',
};

/** 基准形态（朝向 0），其余朝向由旋转生成。 */
const BASE_SHAPES: { [K in PieceKind]: Cell[] } = {
  I: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }],
  O: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
  T: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }],
  L: [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  Lr: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }],
  Z: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
  Zr: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
};

function normalize(cells: Cell[]): Cell[] {
  let minX = cells[0].x;
  let minY = cells[0].y;
  for (let i = 1; i < cells.length; i++) {
    if (cells[i].x < minX) minX = cells[i].x;
    if (cells[i].y < minY) minY = cells[i].y;
  }
  const out: Cell[] = [];
  for (let i = 0; i < cells.length; i++) {
    out.push({ x: cells[i].x - minX, y: cells[i].y - minY });
  }
  return out;
}

function cellsKey(cells: Cell[]): string {
  const parts: string[] = [];
  for (let i = 0; i < cells.length; i++) parts.push(cells[i].x + ',' + cells[i].y);
  parts.sort();
  return parts.join(';');
}

function sizeOf(cells: Cell[]): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i].x + 1 > w) w = cells[i].x + 1;
    if (cells[i].y + 1 > h) h = cells[i].y + 1;
  }
  return { w: w, h: h };
}

/** 旋转 90°，随后归一化。 */
function rotateOnce(cells: Cell[]): Cell[] {
  const out: Cell[] = [];
  for (let i = 0; i < cells.length; i++) {
    out.push({ x: -cells[i].y, y: cells[i].x });
  }
  return normalize(out);
}

const orientationCache: { [key: string]: Orientation[] } = {};

/** 取某方块的去重旋转态（缓存）。 */
export function getOrientations(kind: PieceKind): Orientation[] {
  const cached = orientationCache[kind];
  if (cached) return cached;

  const list: Orientation[] = [];
  const seen: { [key: string]: boolean } = {};
  let current = normalize(BASE_SHAPES[kind]);

  for (let round = 0; round < 4; round++) {
    const key = cellsKey(current);
    if (!seen[key]) {
      seen[key] = true;
      const size = sizeOf(current);
      list.push({ key: key, w: size.w, h: size.h, cells: current });
    }
    current = rotateOnce(current);
  }

  orientationCache[kind] = list;
  return list;
}

export function createPieceCounts(init?: Partial<PieceCounts>): PieceCounts {
  const out: PieceCounts = { I: 0, L: 0, Lr: 0, Z: 0, Zr: 0, O: 0, T: 0 };
  if (init) {
    for (let i = 0; i < PIECE_KINDS.length; i++) {
      const kind = PIECE_KINDS[i];
      const value = init[kind];
      if (typeof value === 'number' && isFinite(value)) out[kind] = value;
    }
  }
  return out;
}

export function countPieces(counts: PieceCounts): number {
  let n = 0;
  for (let i = 0; i < PIECE_KINDS.length; i++) n += counts[PIECE_KINDS[i]];
  return n;
}

export function countCells(counts: PieceCounts): number {
  return countPieces(counts) * 4;
}
