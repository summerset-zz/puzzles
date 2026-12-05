<script setup lang="ts">
import { computed } from 'vue';
import BoardFrame from './BoardFrame.vue';
import {
  CELL_MIRROR,
  CELL_WALL,
  DIR_N,
  ORI_BACK,
  ORI_HORZ,
  ORI_SLASH,
  ORI_VERT,
  beamCellSet,
  dirDelta,
  inwardDirAt,
  isRing,
} from '../core/mirrors';
import type { MirrorSolution, MirrorState } from '../core/mirrors';

/** 与 .wwps-mgrid 的 padding / gap 保持一致。 */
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
  (e: 'cell', x: number, y: number): void;
}>();

const total = computed(function () {
  return props.state.w * props.state.h;
});

const pitch = computed(function () {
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

const beam = computed(function () {
  const map: Record<number, true> = {};
  if (!props.solution) return map;
  const list = beamCellSet(props.solution);
  for (let i = 0; i < list.length; i++) map[list[i]] = true;
  return map;
});

function centerX(col: number): number {
  return PAD + col * pitch.value + props.cellSize / 2;
}

function centerY(row: number): number {
  return PAD + row * pitch.value + props.cellSize / 2;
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

const mirrorLines = computed(function (): MirrorLine[] {
  const out: MirrorLine[] = [];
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
    out.push({
      index: i,
      x1: fixed(x1),
      y1: fixed(y1),
      x2: fixed(x2),
      y2: fixed(y2),
      dim: solution !== null && beam.value[i] !== true,
    });
  }
  return out;
});

/** 光路：入口格外沿 → 每格中心 → 出口格外沿。 */
const beamPath = computed(function () {
  const solution = props.solution;
  if (!solution || solution.beam.length === 0) return '';
  const w = props.state.w;
  const half = props.cellSize / 2;
  const entryIn = inwardDirAt(props.state.w, props.state.h, props.state.entryX, props.state.entryY);
  const exitIn = inwardDirAt(props.state.w, props.state.h, props.state.exitX, props.state.exitY);
  const inDelta = dirDelta(entryIn < 0 ? DIR_N : entryIn);
  const outDelta = dirDelta(exitIn < 0 ? DIR_N : exitIn ^ 2);

  const points: string[] = [];
  points.push(
    fixed(centerX(props.state.entryX) - inDelta.dx * half) + ' ' + fixed(centerY(props.state.entryY) - inDelta.dy * half)
  );
  for (let i = 0; i < solution.beam.length; i++) {
    const index = solution.beam[i];
    points.push(fixed(centerX(index % w)) + ' ' + fixed(centerY(Math.floor(index / w))));
  }
  points.push(
    fixed(centerX(props.state.exitX) + outDelta.dx * half) + ' ' + fixed(centerY(props.state.exitY) + outDelta.dy * half)
  );
  return 'M ' + points.join(' L ');
});

/** 入口 / 出口的三角标记：入口指向场内，出口指向场外。 */
function markPoints(x: number, y: number, dir: number): string {
  const cx = centerX(x);
  const cy = centerY(y);
  const d = dirDelta(dir);
  const px = -d.dy;
  const py = d.dx;
  const size = props.cellSize * 0.26;
  const tipX = cx + d.dx * size;
  const tipY = cy + d.dy * size;
  const baseX = cx - d.dx * size * 0.4;
  const baseY = cy - d.dy * size * 0.4;
  return (
    fixed(tipX) +
    ',' +
    fixed(tipY) +
    ' ' +
    fixed(baseX + px * size * 0.8) +
    ',' +
    fixed(baseY + py * size * 0.8) +
    ' ' +
    fixed(baseX - px * size * 0.8) +
    ',' +
    fixed(baseY - py * size * 0.8)
  );
}

const entryMark = computed(function () {
  const dir = inwardDirAt(props.state.w, props.state.h, props.state.entryX, props.state.entryY);
  return dir < 0 ? '' : markPoints(props.state.entryX, props.state.entryY, dir);
});

const exitMark = computed(function () {
  const dir = inwardDirAt(props.state.w, props.state.h, props.state.exitX, props.state.exitY);
  return dir < 0 ? '' : markPoints(props.state.exitX, props.state.exitY, dir ^ 2);
});

function cellClass(index: number): string {
  const x = index % props.state.w;
  const y = Math.floor(index / props.state.w);
  if (props.state.cells[index] === CELL_WALL) {
    return isRing(props.state.w, props.state.h, x, y) ? 'wwps-mcell wwps-mcell--wall wwps-mcell--ring' : 'wwps-mcell wwps-mcell--wall';
  }
  return 'wwps-mcell';
}

function cellStyle(): Record<string, string> {
  return { width: props.cellSize + 'px', height: props.cellSize + 'px' };
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index % props.state.w, Math.floor(index / props.state.w));
}
</script>

<template>
  <BoardFrame :cols="state.w" :rows="state.h" :cell-size="cellSize" :pad="PAD" :gap="GAP">
    <div class="wwps-mboard">
      <div
        class="wwps-mgrid"
        :class="{ 'wwps-mgrid--editable': editable }"
        :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + cellSize + 'px)' }"
      >
        <div v-for="i in total" :key="i" :class="cellClass(i - 1)" :style="cellStyle()" @click="onClick(i - 1)" />
      </div>

      <svg class="wwps-moverlay" :width="boardW" :height="boardH" :viewBox="viewBox" aria-hidden="true" focusable="false">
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
        <polygon v-if="entryMark" class="wwps-mcell-mark wwps-mcell-mark--entry" :points="entryMark" />
        <polygon v-if="exitMark" class="wwps-mcell-mark wwps-mcell-mark--exit" :points="exitMark" />
      </svg>
    </div>
  </BoardFrame>
</template>
