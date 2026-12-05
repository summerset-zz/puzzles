import { CELL_MIRROR, CELL_WALL, createMirrorState, normalize } from './core/mirrors';
import type { MirrorState } from './core/mirrors';
import { parseCoord } from './core/coords';

export interface Preset {
  id: string;
  name: string;
  /** ASCII 场地，`#` 实心、`.` 空白；行首空格保留。 */
  rows: string[];
}

/** 方块的数量由使用者自己填，所以预设只描述场地形状。 */
export const PRESETS: Preset[] = [
  {
    id: 'rect-8x4',
    name: '8×4 横向矩形',
    rows: ['########', '########', '########', '########'],
  },
  {
    id: 'cross-8x8',
    name: '8×8 十字',
    rows: [
      '..####..',
      '..####..',
      '########',
      '########',
      '########',
      '########',
      '..####..',
      '..####..',
    ],
  },
  {
    id: 'blank-8x8',
    name: '自定义（8×8）',
    rows: [
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
      '########',
    ],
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
    id: 'rect-6x6',
    name: '6×6 全亮',
    rows: ['******', '******', '******', '******', '******', '******'],
  },
  {
    id: 'rect-5x5',
    name: '5×5 全亮',
    rows: ['*****', '*****', '*****', '*****', '*****'],
  },
  {
    id: 'rect-7x7',
    name: '7×7 全亮',
    rows: ['*******', '*******', '*******', '*******', '*******', '*******', '*******'],
  },
  {
    id: 'ring-5x5',
    name: '5×5 镶边',
    rows: ['*****', '*###*', '**#**', '*###*', '*****'],
  },
  {
    id: 'notch-3x5',
    name: '3×5 带空缺',
    rows: ['.***.', '**##*', '.##*.'],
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
}

export const FLOWER_PRESETS: FlowerPreset[] = [
  {
    id: 'intro-5x5',
    name: '5×5 入门（3 色）',
    rows: ['1####', '21###', '#####', '##32#', '####3'],
  },
  {
    id: 'packed-7x7',
    name: '7×7（4 色）',
    rows: ['1######', '#21####', '#######', '###23##', '#######', '#####34', '######4'],
  },
  {
    id: 'free-7x7',
    name: '7×7 散开（4 色）',
    rows: ['#######', '##3####', '###3#4#', '#2#####', '###2##4', '#######', '##1##1#'],
  },
  {
    id: 'hard-11x11',
    name: '11×11 实战（7 色）',
    rows: [
      '##########L',
      '#DG########',
      '###########',
      '##K#####E##',
      '###########',
      '#B###A#####',
      '#A#########',
      '#B#########',
      '###########',
      'LDE########',
      'K#########G',
    ],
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
    rows: ['LIL', 'TIL', 'LIL', 'TIL', 'LIL'],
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
    name: '2×4 入门（红黄绿蓝）',
    base: ['GYRB', 'GYRB'],
    gems: ['BYGB', 'RYGR'],
  },
  {
    id: 'tri-3x3',
    name: '3×3 三色',
    base: ['GYR', 'GYR', 'GYR'],
    gems: ['YRG', 'RGY', 'GYR'],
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
  w: number;
  h: number;
  /** 入口 / 出口坐标，如 `'C9'`。最外圈其余格子自动是墙。 */
  entry: string;
  exit: string;
  mirrors: string[];
  walls: string[];
  /** 选中后直接求解。 */
  autoSolve: boolean;
}

export const MIRROR_PRESETS: MirrorPreset[] = [
  {
    id: 'blank-5x5',
    name: '5×5 空白',
    w: 5,
    h: 5,
    entry: 'C5',
    exit: 'C1',
    mirrors: [],
    walls: [],
    autoSolve: false,
  },
  {
    id: 'blank-7x7',
    name: '7×7 空白',
    w: 7,
    h: 7,
    entry: 'D7',
    exit: 'D1',
    mirrors: [],
    walls: [],
    autoSolve: false,
  },
  {
    id: 'blank-9x9',
    name: '9×9 空白',
    w: 9,
    h: 9,
    entry: 'E9',
    exit: 'E1',
    mirrors: [],
    walls: [],
    autoSolve: false,
  },
  {
    id: 'puzzle-9x9-a',
    name: '9×9 谜题一（必有解）',
    w: 9,
    h: 9,
    entry: 'C9',
    exit: 'G1',
    mirrors: ['B2', 'B3', 'B5', 'B6', 'B8', 'C8', 'D2', 'D4', 'D7', 'E5', 'F7', 'F8', 'G2', 'G7', 'H2', 'H3', 'H5', 'H8'],
    walls: ['B4', 'E2', 'E4', 'G4', 'G6', 'H4'],
    autoSolve: true,
  },
  {
    id: 'puzzle-9x9-b',
    name: '9×9 谜题二（必有解）',
    w: 9,
    h: 9,
    entry: 'B9',
    exit: 'H1',
    mirrors: ['B2', 'B6', 'B8', 'C2', 'C4', 'C8', 'D2', 'D6', 'E3', 'E8', 'F2', 'F7', 'G4', 'H2', 'H3', 'H6', 'H7'],
    walls: ['C6', 'E2', 'E5', 'H5'],
    autoSolve: true,
  },
];

export function findMirrorPreset(id: string): MirrorPreset | null {
  for (let i = 0; i < MIRROR_PRESETS.length; i++) {
    if (MIRROR_PRESETS[i].id === id) return MIRROR_PRESETS[i];
  }
  return null;
}

/** 把按坐标描述的预设展开成棋盘状态。 */
export function mirrorPresetState(preset: MirrorPreset): MirrorState {
  const state = createMirrorState(preset.w, preset.h);
  const entry = parseCoord(preset.entry);
  const exit = parseCoord(preset.exit);
  if (entry) {
    state.entryX = entry.x;
    state.entryY = entry.y;
  }
  if (exit) {
    state.exitX = exit.x;
    state.exitY = exit.y;
  }
  const marks: { list: string[]; value: number }[] = [
    { list: preset.mirrors, value: CELL_MIRROR },
    { list: preset.walls, value: CELL_WALL },
  ];
  for (let m = 0; m < marks.length; m++) {
    for (let i = 0; i < marks[m].list.length; i++) {
      const coord = parseCoord(marks[m].list[i]);
      if (!coord) continue;
      if (coord.x <= 0 || coord.y <= 0 || coord.x >= state.w - 1 || coord.y >= state.h - 1) continue;
      state.cells[coord.y * state.w + coord.x] = marks[m].value;
    }
  }
  return normalize(state);
}
