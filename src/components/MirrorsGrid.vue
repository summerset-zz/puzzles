<script setup lang="ts">
import { computed } from 'vue';
import {
  CELL_MIRROR,
  CELL_WALL,
  ORI_BACK,
  ORI_HORZ,
  ORI_SLASH,
  ORI_VERT,
  beamCellSet,
  dirDelta,
  edgeCell,
} from '../core/mirrors';
import type { MirrorState, MirrorSolution } from '../core/mirrors';

/** 与 .wwps-mgrid 的 padding / gap 保持一致，叠在上面的 SVG 才能和格子对齐。 */
const PAD = 8;
const GAP = 3;

const props = withDefaults(
  defineProps<{
    state: MirrorState;
    solution?: MirrorSolution | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { solution: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const total = computed(function () {
  return props.state.w * props.state.h;
});

/** 光路格子集合，只用来判断哪些镜子要淡化。 */
const beam = computed(function () {
  const map: Record<number, true> = {};
  if (!props.solution) return map;
  const list = beamCellSet(props.solution);
  for (let i = 0; i < list.length; i++) map[list[i]] = true;
  return map;
});

const entryIndex = computed(function () {
  const cell = edgeCell(props.state.w, props.state.h, props.state.entrySide, props.state.entryIndex, false);
  return cell.y * props.state.w + cell.x;
});

const exitIndex = computed(function () {
  const cell = edgeCell(props.state.w, props.state.h, props.state.exitSide, props.state.exitIndex, true);
  return cell.y * props.state.w + cell.x;
});

const step = computed(function () {
  return props.cellSize + GAP;
});

const boardW = computed(function () {
  return PAD * 2 + props.state.w * props.cellSize + (props.state.w - 1) * GAP;
});

const boardH = computed(function () {
  return PAD * 2 + props.state.h * props.cellSize + (props.state.h - 1) * GAP;
});

const viewBox = computed(function () {
  return '0 0 ' + boardW.value + ' ' + boardH.value;
});

function centerX(col: number): number {
  return PAD + col * step.value + props.cellSize / 2;
}

function centerY(row: number): number {
  return PAD + row * step.value + props.cellSize / 2;
}

function fixed(value: number): string {
  return value.toFixed(1);
}

interface MirrorLine {
  index: number;
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  dim: boolean;
}

/** 每面镜子画成一条线段：对角线两个方向 + 竖直 + 水平。 */
const mirrorLines = computed(function (): MirrorLine[] {
  const lines: MirrorLine[] = [];
  const cells = props.state.cells;
  const w = props.state.w;
  const half = props.cellSize * 0.32;
  const solution = props.solution;

  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== CELL_MIRROR) continue;
    const orient = solution && solution.orient[i] >= 0 ? solution.orient[i] : ORI_BACK;
    const cx = centerX(i % w);
    const cy = centerY(Math.floor(i / w));
    let x1 = cx - half;
    let y1 = cy - half;
    let x2 = cx + half;
    let y2 = cy + half;
    if (orient === ORI_VERT) {
      x1 = cx;
      y1 = cy - half;
      x2 = cx;
      y2 = cy + half;
    } else if (orient === ORI_SLASH) {
      x1 = cx - half;
      y1 = cy + half;
      x2 = cx + half;
      y2 = cy - half;
    } else if (orient === ORI_HORZ) {
      x1 = cx - half;
      y1 = cy;
      x2 = cx + half;
      y2 = cy;
    }
    lines.push({
      index: i,
      x1: fixed(x1),
      y1: fixed(y1),
      x2: fixed(x2),
      y2: fixed(y2),
      dim: solution !== null && beam.value[i] !== true,
    });
  }
  return lines;
});

/** 整条光路 = 一条折线：入口外沿 → 每个经过的格子中心 → 出口外沿。 */
const beamPath = computed(function () {
  const solution = props.solution;
  if (!solution || solution.beam.length === 0) return '';
  const w = props.state.w;
  const half = step.value / 2;

  const entryInfo = edgeCell(props.state.w, props.state.h, props.state.entrySide, props.state.entryIndex, false);
  const inDelta = dirDelta(entryInfo.dir);
  const exitInfo = edgeCell(props.state.w, props.state.h, props.state.exitSide, props.state.exitIndex, true);
  const outDelta = dirDelta(exitInfo.dir);

  const points: string[] = [];
  // 起点：入口格子靠场外的那条边
  points.push(fixed(centerX(entryInfo.x) - inDelta.dx * half) + ' ' + fixed(centerY(entryInfo.y) - inDelta.dy * half));
  for (let i = 0; i < solution.beam.length; i++) {
    const index = solution.beam[i];
    points.push(fixed(centerX(index % w)) + ' ' + fixed(centerY(Math.floor(index / w))));
  }
  // 终点：出口格子靠场外的那条边
  points.push(fixed(centerX(exitInfo.x) + outDelta.dx * half) + ' ' + fixed(centerY(exitInfo.y) + outDelta.dy * half));

  return 'M ' + points.join(' L ');
});

function cellClass(index: number): string {
  const kind = props.state.cells[index];
  const parts = ['wwps-mcell'];
  if (kind === CELL_WALL) parts.push('wwps-mcell--wall');
  else if (kind === CELL_MIRROR) {
    parts.push('wwps-mcell--mirror');
    // 光没经过的镜子淡化掉
    if (props.solution && beam.value[index] !== true) parts.push('wwps-mcell--dim');
  }
  if (index === entryIndex.value) parts.push('wwps-mcell--entry');
  if (index === exitIndex.value) parts.push('wwps-mcell--exit');
  return parts.join(' ');
}

function cellStyle(): Record<string, string> {
  return { width: props.cellSize + 'px', height: props.cellSize + 'px' };
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <div class="wwps-mboard">
    <div
      class="wwps-mgrid"
      :class="{ 'wwps-mgrid--editable': editable }"
      :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + cellSize + 'px)' }"
    >
      <div
        v-for="i in total"
        :key="i"
        :class="cellClass(i - 1)"
        :style="cellStyle()"
        :title="'第 ' + (Math.floor((i - 1) / state.w) + 1) + ' 行 第 ' + (((i - 1) % state.w) + 1) + ' 列'"
        @click="onClick(i - 1)"
      >
        <span v-if="state.cells[i - 1] === CELL_WALL" class="wwps-mwall" />
      </div>
    </div>

    <svg
      class="wwps-moverlay"
      :width="boardW"
      :height="boardH"
      :viewBox="viewBox"
      aria-hidden="true"
      focusable="false"
    >
      <template v-if="beamPath">
        <path class="wwps-mbeam-glow" :d="beamPath" />
        <path class="wwps-mbeam-core" :d="beamPath" />
      </template>
      <line
        v-for="line in mirrorLines"
        :key="line.index"
        class="wwps-mmirror"
        :class="{ 'wwps-mmirror--dim': line.dim }"
        :x1="line.x1"
        :y1="line.y1"
        :x2="line.x2"
        :y2="line.y2"
      />
    </svg>
  </div>
</template>
