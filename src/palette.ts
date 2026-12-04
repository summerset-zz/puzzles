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
  /** 花本身。 */
  deep: string;
  /** 连线底色。 */
  light: string;
}

/** 花田的 9 种配色（暗色主题：连线用同色暗底 + 亮色文字）。 */
export const FLOWER_COLORS: FlowerColor[] = [
  { deep: '#c0392b', light: '#4a1d18' },
  { deep: '#1f6feb', light: '#16325c' },
  { deep: '#1a7f37', light: '#14361d' },
  { deep: '#b58105', light: '#40300f' },
  { deep: '#8250df', light: '#2e1d54' },
  { deep: '#0f8b8d', light: '#0f3334' },
  { deep: '#bf3989', light: '#45162f' },
  { deep: '#8b5e34', light: '#34220f' },
  { deep: '#4b6584', light: '#1e2733' },
];
