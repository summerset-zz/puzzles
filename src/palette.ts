import type { PieceKind } from './core/geometry';

/** 方块拼图的结果配色。 */
export const PIECE_COLORS: { [K in PieceKind]: string } = {
  I: '#3aa8c1',
  O: '#d9a521',
  T: '#8e5ac4',
  L: '#d1743a',
  Lr: '#c0477c',
  Z: '#4f9e43',
  Zr: '#3d6dd0',
};

export interface FlowerColor {
  /** 颜色标识，A–L。 */
  letter: string;
  css: string;
}

/** 花田的 12 种配色。 */
export const FLOWER_COLORS: FlowerColor[] = [
  { letter: 'A', css: '#e05252' },
  { letter: 'B', css: '#fbbf24' },
  { letter: 'C', css: '#52b788' },
  { letter: 'D', css: '#38bdf8' },
  { letter: 'E', css: '#a78bfa' },
  { letter: 'F', css: '#fb923c' },
  { letter: 'G', css: '#f472b6' },
  { letter: 'H', css: '#a3e635' },
  { letter: 'I', css: '#2dd4bf' },
  { letter: 'J', css: '#eab308' },
  { letter: 'K', css: '#818cf8' },
  { letter: 'L', css: '#e7e0d2' },
];

export function flowerColor(index: number): FlowerColor {
  return FLOWER_COLORS[index] === undefined ? { letter: '?', css: 'transparent' } : FLOWER_COLORS[index];
}
