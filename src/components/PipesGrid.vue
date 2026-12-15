<script setup lang="ts">
import { computed } from 'vue';
import BoardFrame from './BoardFrame.vue';
import { candidateMasks } from '../core/pipes';
import type { PipeSolution, PipeState } from '../core/pipes';

/** 与 .wwps-pipegrid 的 padding / gap 保持一致。 */
const PAD = 14;
const GAP = 3;
/**
 * 接口（卡箍）长度：从格子边缘往里量。
 * 相邻两格的卡箍在缝的中间正好接上，于是水面 / 接缝处看起来是 `|===|` 这样一节一节的。
 */
const COLLAR = 6;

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
  /** step = +1 左键（下一档），-1 右键（上一档）。 */
  (e: 'cell', index: number, step: number): void;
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

interface PipeShape {
  index: number;
  /** 中心 → 卡箍内侧。 */
  core: string;
  /** 卡箍内侧 → 格子边缘（相邻两格的这一段在缝里接上）。 */
  collar: string;
  water: boolean;
}

const pipes = computed(function (): PipeShape[] {
  const out: PipeShape[] = [];
  const total = props.state.w * props.state.h;
  const reach = pitch.value / 2;
  const inner = reach - COLLAR;

  for (let i = 0; i < total; i++) {
    const water = props.solution !== null && props.solution.masks[i] > 0;
    const mask = water ? props.solution!.masks[i] : candidateMasks(props.state.types[i])[0];
    if (mask <= 0) continue;

    const x = i % props.state.w;
    const y = Math.floor(i / props.state.w);
    const cx = centerX(x);
    const cy = centerY(y);
    const core: string[] = [];
    const collar: string[] = [];

    for (let dir = 0; dir < 4; dir++) {
      if ((mask & (1 << dir)) === 0) continue;
      const ix = cx + DX[dir] * inner;
      const iy = cy + DY[dir] * inner;
      const ex = cx + DX[dir] * reach;
      const ey = cy + DY[dir] * reach;
      core.push('M ' + fixed(cx) + ' ' + fixed(cy) + ' L ' + fixed(ix) + ' ' + fixed(iy));
      collar.push('M ' + fixed(ix) + ' ' + fixed(iy) + ' L ' + fixed(ex) + ' ' + fixed(ey));
    }

    out.push({ index: i, core: core.join(' '), collar: collar.join(' '), water: water });
  }
  return out;
});

/** 管身与卡箍的粗细：卡箍比管身明显粗一圈，接口就看得很清楚。 */
const casingWidth = computed(function () {
  return props.cellSize * 0.34;
});
const collarCasingWidth = computed(function () {
  return props.cellSize * 0.64;
});
const coreWidth = computed(function () {
  return props.cellSize * 0.18;
});
const collarCoreWidth = computed(function () {
  return props.cellSize * 0.34;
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
  if (solved.value && props.solution!.masks[index] > 0) return 'wwps-pcell wwps-pcell--water';
  if (props.state.types[index] === 4) return 'wwps-pcell wwps-pcell--empty';
  return 'wwps-pcell';
}

function pipeClass(pipe: PipeShape): Record<string, boolean> {
  return { 'wwps-ppipe--dim': solved.value && !pipe.water };
}

function cellStyle(): Record<string, string> {
  return { width: props.cellSize + 'px', height: props.cellSize + 'px' };
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index, 1);
}

/** 右键：反方向转一档，同时挡掉浏览器的上下文菜单。 */
function onContext(index: number): void {
  if (!props.editable) return;
  emit('cell', index, -1);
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
          @contextmenu.prevent="onContext(i - 1)"
        />
      </div>

      <svg class="wwps-poverlay" :width="width" :height="height" :viewBox="viewBox" aria-hidden="true" focusable="false">
        <path
          v-for="pipe in pipes"
          :key="'cs' + pipe.index"
          class="wwps-ppipe-casing"
          :class="pipeClass(pipe)"
          :d="pipe.core"
          :stroke-width="casingWidth"
        />
        <path
          v-for="pipe in pipes"
          :key="'cr' + pipe.index"
          class="wwps-ppipe-casing wwps-ppipe-collar"
          :class="pipeClass(pipe)"
          :d="pipe.collar"
          :stroke-width="collarCasingWidth"
        />
        <path
          v-for="pipe in pipes"
          :key="'is' + pipe.index"
          class="wwps-ppipe-core"
          :class="[pipeClass(pipe), { 'wwps-ppipe-core--water': pipe.water }]"
          :d="pipe.core"
          :stroke-width="coreWidth"
        />
        <path
          v-for="pipe in pipes"
          :key="'ir' + pipe.index"
          class="wwps-ppipe-core wwps-ppipe-collar"
          :class="[pipeClass(pipe), { 'wwps-ppipe-core--water': pipe.water }]"
          :d="pipe.collar"
          :stroke-width="collarCoreWidth"
        />
        <polygon class="wwps-ppipe-mark wwps-ppipe-mark--exit" :points="exitMark" />
        <polygon class="wwps-ppipe-mark wwps-ppipe-mark--entry" :points="entryMark" />
      </svg>
    </div>
  </BoardFrame>
</template>
