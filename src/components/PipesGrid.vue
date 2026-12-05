<script setup lang="ts">
import { computed } from 'vue';
import BoardFrame from './BoardFrame.vue';
import { candidateMasks } from '../core/pipes';
import type { PipeSolution, PipeState } from '../core/pipes';

/** 与 .wwps-pipegrid 的 padding / gap 保持一致。 */
const PAD = 14;
const GAP = 3;

/** 方向：0 上 / 1 右 / 2 下 / 3 左（和 core/pipes.ts 的掩码位一致）。 */
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

const props = withDefaults(
  defineProps<{
    state: PipeState;
    solution?: PipeSolution | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { solution: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const solved = computed(function () {
  return props.solution !== null;
});

const pitch = computed(function () {
  return props.cellSize + GAP;
});

const width = computed(function () {
  return PAD * 2 + props.state.w * props.cellSize + (props.state.w - 1) * GAP;
});

const height = computed(function () {
  return PAD * 2 + props.state.h * props.cellSize + (props.state.h - 1) * GAP;
});

const viewBox = computed(function () {
  return '0 0 ' + width.value + ' ' + height.value;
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

function maskAt(index: number): number {
  if (props.solution) return props.solution.masks[index];
  return candidateMasks(props.state.types[index])[0];
}

/** 一根管子 = 从格子中心通向每个开口的折线。 */
function pipePath(index: number, mask: number): string {
  const x = index % props.state.w;
  const y = Math.floor(index / props.state.w);
  const cx = centerX(x);
  const cy = centerY(y);
  const reach = pitch.value / 2;
  const parts: string[] = [];
  for (let dir = 0; dir < 4; dir++) {
    if ((mask & (1 << dir)) === 0) continue;
    parts.push('M ' + fixed(cx) + ' ' + fixed(cy) + ' L ' + fixed(cx + DX[dir] * reach) + ' ' + fixed(cy + DY[dir] * reach));
  }
  return parts.join(' ');
}

interface PipeShape {
  index: number;
  d: string;
  water: boolean;
}

const pipes = computed(function (): PipeShape[] {
  const out: PipeShape[] = [];
  const total = props.state.w * props.state.h;
  for (let i = 0; i < total; i++) {
    const mask = maskAt(i);
    if (mask <= 0) continue;
    out.push({ index: i, d: pipePath(i, mask), water: solved.value });
  }
  return out;
});

const casingWidth = computed(function () {
  return props.cellSize * 0.46;
});

const coreWidth = computed(function () {
  return props.cellSize * 0.24;
});

/** 入口 / 出口的小三角，画在网格外侧的那圈留白里。 */
const exitMark = computed(function () {
  const x = centerX(props.state.exitCol);
  const y = PAD * 0.5;
  const s = 5;
  return fixed(x) + ',' + fixed(y - s) + ' ' + fixed(x - s) + ',' + fixed(y + s * 0.7) + ' ' + fixed(x + s) + ',' + fixed(y + s * 0.7);
});

const entryMark = computed(function () {
  const x = centerX(props.state.entryCol);
  const y = height.value - PAD * 0.5;
  const s = 5;
  return fixed(x) + ',' + fixed(y + s) + ' ' + fixed(x - s) + ',' + fixed(y - s * 0.7) + ' ' + fixed(x + s) + ',' + fixed(y - s * 0.7);
});

function cellClass(index: number): string {
  if (solved.value) return 'wwps-pcell wwps-pcell--hidden';
  if (props.state.types[index] === 4) return 'wwps-pcell wwps-pcell--empty';
  return 'wwps-pcell';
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
  <BoardFrame :cols="state.w" :rows="state.h" :cell-size="cellSize" :pad="PAD" :gap="GAP">
    <div class="wwps-pboard">
    <div
      class="wwps-pipegrid"
      :class="{ 'wwps-pipegrid--editable': editable, 'wwps-pipegrid--solved': solved }"
      :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + cellSize + 'px)' }"
    >
      <div
        v-for="i in state.w * state.h"
        :key="i"
        :class="cellClass(i - 1)"
        :style="cellStyle()"
        @click="onClick(i - 1)"
      />
    </div>

    <svg class="wwps-poverlay" :width="width" :height="height" :viewBox="viewBox" aria-hidden="true" focusable="false">
      <path
        v-for="pipe in pipes"
        :key="'c' + pipe.index"
        class="wwps-ppipe-casing"
        :d="pipe.d"
        :stroke-width="casingWidth"
      />
      <path
        v-for="pipe in pipes"
        :key="'i' + pipe.index"
        class="wwps-ppipe-core"
        :class="{ 'wwps-ppipe-core--water': pipe.water }"
        :d="pipe.d"
        :stroke-width="coreWidth"
      />
      <polygon class="wwps-ppipe-mark wwps-ppipe-mark--exit" :points="exitMark" />
      <polygon class="wwps-ppipe-mark wwps-ppipe-mark--entry" :points="entryMark" />
    </svg>
    </div>
  </BoardFrame>
</template>
