import { createPieceCounts } from './core/geometry';
import type { PieceCounts } from './core/geometry';
import type { Side } from './core/mirrors';

export interface Preset {
  id: string;
  name: string;
  /** ASCII 场地，`#` 实心、`.` 空白；行首空格保留。 */
  rows: string[];
  counts: PieceCounts;
}

export const PRESETS: Preset[] = [
  {
    id: 'cross-8x8',
    name: '十字形 · 中心 4×4 + 四臂 4×2（12 块）',
    rows: [
      '....####',
      '....####',
      '########',
      '########',
      '########',
      '########',
      '....####',
      '....####',
    ],
    counts: createPieceCounts({ I: 1, L: 2, Lr: 1, Z: 2, Zr: 2, T: 4 }),
  },
  {
    id: 'square-4x4',
    name: '4×4 正方形（4 块）',
    rows: ['####', '####', '####', '####'],
    counts: createPieceCounts({ L: 2, Lr: 2 }),
  },
  {
    id: 'rect-8x4',
    name: '8×4 矩形（8 块）',
    rows: ['########', '########', '########', '########'],
    counts: createPieceCounts({ I: 1, L: 1, Lr: 1, Z: 1, Zr: 1, O: 1, T: 2 }),
  },
];

export function findPreset(id: string): Preset | null {
  for (let i = 0; i < PRESETS.length; i++) {
    if (PRESETS[i].id === id) return PRESETS[i];
  }
  return null;
}

// ---------------------------------------------------------------------------
// 关灯谜题预设
// `.` 场地外 / `#` 场地内灯灭 / `*` 场地内灯亮
// ---------------------------------------------------------------------------

export interface LightsPreset {
  id: string;
  name: string;
  rows: string[];
}

export const LIGHTS_PRESETS: LightsPreset[] = [
  {
    id: 'classic-5x5',
    name: '经典 5×5（全亮）',
    rows: ['*****', '*****', '*****', '*****', '*****'],
  },
  {
    id: 'ring-5x5',
    name: '5×5 边框',
    rows: ['*****', '*###*', '**#**', '*###*', '*****'],
  },
  {
    id: 'cross-lights',
    name: '十字形场地（8×8）',
    rows: [
      '....####',
      '....*###',
      '###*#*##',
      '#####*##',
      '###*####',
      '#**####*',
      '....###*',
      '....#**#',
    ],
  },
];

export function findLightsPreset(id: string): LightsPreset | null {
  for (let i = 0; i < LIGHTS_PRESETS.length; i++) {
    if (LIGHTS_PRESETS[i].id === id) return LIGHTS_PRESETS[i];
  }
  return null;
}

// ---------------------------------------------------------------------------
// 花田（Numberlink）预设
// `.` 场地外 / `#` 场地内空格 / `1`-`9` 花
// ---------------------------------------------------------------------------

export interface FlowerPreset {
  id: string;
  name: string;
  rows: string[];
  /** 该预设默认是否要求填满所有空格。 */
  fillAll: boolean;
}

export const FLOWER_PRESETS: FlowerPreset[] = [
  {
    id: 'intro-5x5',
    name: '5×5 入门（3 色 · 铺满）',
    rows: ['1####', '21###', '#####', '##32#', '####3'],
    fillAll: true,
  },
  {
    id: 'packed-7x7',
    name: '7×7 铺满（4 色）',
    rows: ['1######', '#21####', '#######', '###23##', '#######', '#####34', '######4'],
    fillAll: true,
  },
  {
    id: 'free-7x7',
    name: '7×7 自由连线（4 色 · 不必填满）',
    rows: ['#######', '##3####', '###3#4#', '#2#####', '###2##4', '#######', '##1##1#'],
    fillAll: false,
  },
];

export function findFlowerPreset(id: string): FlowerPreset | null {
  for (let i = 0; i < FLOWER_PRESETS.length; i++) {
    if (FLOWER_PRESETS[i].id === id) return FLOWER_PRESETS[i];
  }
  return null;
}

// ---------------------------------------------------------------------------
// 接水管预设
// I 直线 / L 拐角 / T 三通 / X 十字 / . 空白
// entryCol / exitCol 从 0 开始
// ---------------------------------------------------------------------------

export interface PipePreset {
  id: string;
  name: string;
  rows: string[];
  entryCol: number;
  exitCol: number;
}

export const PIPE_PRESETS: PipePreset[] = [
  {
    id: 'classic-7x9',
    name: '7×9 竖长（入口/出口居中）',
    rows: [
      'LILTTIL',
      'LTLLILI',
      'TLILTTL',
      'LTITTLL',
      'TTTTILL',
      'LTLILLI',
      'LTITTIL',
      'LTLIIIT',
      'ILITITL',
    ],
    entryCol: 3,
    exitCol: 3,
  },
  {
    id: 'straight-3x5',
    name: '3×5 直线入门',
    rows: ['ILI', 'LTL', 'ILI', 'LTL', 'ILI'],
    entryCol: 1,
    exitCol: 1,
  },
];

export function findPipePreset(id: string): PipePreset | null {
  for (let i = 0; i < PIPE_PRESETS.length; i++) {
    if (PIPE_PRESETS[i].id === id) return PIPE_PRESETS[i];
  }
  return null;
}

// ---------------------------------------------------------------------------
// 宝石预设
// base = 底座颜色，gems = 当前宝石颜色
// G 绿 / W 白 / R 红 / B 蓝 / Y 黄 / P 紫 / O 橙 / C 青
// ---------------------------------------------------------------------------

export interface GemPreset {
  id: string;
  name: string;
  base: string[];
  gems: string[];
}

export const GEM_PRESETS: GemPreset[] = [
  {
    id: 'intro-2x4',
    name: '2×4 入门（绿白红蓝）',
    base: ['GWRB', 'GWRB'],
    gems: ['BWGB', 'RWGR'],
  },
  {
    id: 'tri-3x3',
    name: '3×3 三色',
    base: ['GWR', 'GWR', 'GWR'],
    gems: ['WRG', 'RGW', 'GWR'],
  },
];

export function findGemPreset(id: string): GemPreset | null {
  for (let i = 0; i < GEM_PRESETS.length; i++) {
    if (GEM_PRESETS[i].id === id) return GEM_PRESETS[i];
  }
  return null;
}

// ---------------------------------------------------------------------------
// 反光镜预设
// `M` 镜子 / `W` 墙 / `-` 空白
// entryIndex / exitIndex 从 0 开始：上下边是列号，左右边是行号
// ---------------------------------------------------------------------------

export interface MirrorPreset {
  id: string;
  name: string;
  rows: string[];
  entrySide: Side;
  entryIndex: number;
  exitSide: Side;
  exitIndex: number;
}

export const MIRROR_PRESETS: MirrorPreset[] = [
  {
    id: 'classic-7x7',
    name: '7×7 经典（底边倒数第三格 → 顶边第二格）',
    rows: ['MMW-M-M', 'M-----M', '---MM--', 'WW--W-W', '----M-M', 'MM-M---', 'M-M--MM'],
    entrySide: 'bottom',
    entryIndex: 4,
    exitSide: 'top',
    exitIndex: 1,
  },
  {
    id: 'simple-6x5',
    name: '6×5 入门（两面镜子）',
    rows: ['------', '------', 'M-M---', '------', '------'],
    entrySide: 'bottom',
    entryIndex: 0,
    exitSide: 'top',
    exitIndex: 2,
  },
];

export function findMirrorPreset(id: string): MirrorPreset | null {
  for (let i = 0; i < MIRROR_PRESETS.length; i++) {
    if (MIRROR_PRESETS[i].id === id) return MIRROR_PRESETS[i];
  }
  return null;
}
