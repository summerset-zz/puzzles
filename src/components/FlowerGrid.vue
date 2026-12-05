<script setup lang="ts">
import { computed } from 'vue';
import BoardFrame from './BoardFrame.vue';
import type { FlowerSolution, FlowerState } from '../core/flowers';
import { FLOWER_COLORS } from '../palette';
/** 与 .wwps-flowergrid 的 padding / gap 保持一致。 */
const PAD = 6;
const GAP = 3;

const props = withDefaults(
  defineProps<{
    state: FlowerState;
    solution?: FlowerSolution | null;
    /** 当前选中的颜色；对应的花会高亮。 */
    activeColor?: number;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { solution: null, activeColor: -1, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const total = computed(function () {
  return props.state.board.w * props.state.board.h;
});

const pitch = computed(function () {
  return props.cellSize + GAP;
});

const width = computed(function () {
  return PAD * 2 + props.state.board.w * props.cellSize + (props.state.board.w - 1) * GAP;
});

const height = computed(function () {
  return PAD * 2 + props.state.board.h * props.cellSize + (props.state.board.h - 1) * GAP;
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

interface FlowerDot {
  index: number;
  cx: string;
  cy: string;
  r: number;
  color: string;
  label: string;
  fontSize: string;
  active: boolean;
}

/** 花：每朵画成实心圆，中间标颜色编号。 */
const flowers = computed(function (): FlowerDot[] {
  const out: FlowerDot[] = [];
  const w = props.state.board.w;
  const radius = props.cellSize * 0.36;
  for (let i = 0; i < props.state.colors.length; i++) {
    const color = props.state.colors[i];
    if (color < 0) continue;
    const palette = FLOWER_COLORS[color % FLOWER_COLORS.length];
    out.push({
      index: i,
      cx: fixed(centerX(i % w)),
      cy: fixed(centerY(Math.floor(i / w))),
      r: radius,
      color: palette.css,
      label: palette.letter,
      fontSize: (props.cellSize * 0.46).toFixed(1),
      active: color === props.activeColor,
    });
  }
  return out;
});

interface FlowerLine {
  key: number;
  d: string;
  color: string;
  width: number;
}

/** 连线：每种颜色一条折线，穿过路径上每格的中心。 */
const lines = computed(function (): FlowerLine[] {
  const solution = props.solution;
  if (!solution) return [];
  const w = props.state.board.w;
  const out: FlowerLine[] = [];

  for (let k = 0; k < solution.paths.length; k++) {
    const path = solution.paths[k];
    if (!path || path.length < 2) continue;
    const parts: string[] = [];
    for (let i = 0; i < path.length; i++) {
      const index = path[i];
      const px = fixed(centerX(index % w));
      const py = fixed(centerY(Math.floor(index / w)));
      parts.push((i === 0 ? 'M ' : 'L ') + px + ' ' + py);
    }
    out.push({
      key: k,
      d: parts.join(' '),
      color: FLOWER_COLORS[k % FLOWER_COLORS.length].css,
      width: props.cellSize * 0.26,
    });
  }
  return out;
});

function cellClass(index: number): string {
  if (!props.state.board.cells[index]) return 'wwps-fcell wwps-fcell--wall';
  return 'wwps-fcell wwps-fcell--empty';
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
  <BoardFrame :cols="state.board.w" :rows="state.board.h" :cell-size="cellSize" :pad="PAD" :gap="GAP">
    <div class="wwps-fboard">
    <div
      class="wwps-flowergrid"
      :class="{ 'wwps-flowergrid--editable': editable }"
      :style="{ gridTemplateColumns: 'repeat(' + state.board.w + ', ' + cellSize + 'px)' }"
    >
      <div
        v-for="i in total"
        :key="i"
        :class="cellClass(i - 1)"
        :style="cellStyle()"
        @click="onClick(i - 1)"
      />
    </div>

    <svg class="wwps-foverlay" :width="width" :height="height" :viewBox="viewBox" aria-hidden="true" focusable="false">
      <path
        v-for="line in lines"
        :key="'p' + line.key"
        class="wwps-fpath"
        :d="line.d"
        fill="none"
        :stroke="line.color"
        :stroke-width="line.width"
      />
      <g v-for="flower in flowers" :key="'f' + flower.index">
        <circle
          :cx="flower.cx"
          :cy="flower.cy"
          :r="flower.r"
          :fill="flower.color"
          class="wwps-flower-dot"
          :class="{ 'wwps-flower-dot--active': flower.active }"
        />
        <text
          :x="flower.cx"
          :y="flower.cy"
          class="wwps-flower-label"
          :font-size="flower.fontSize"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ flower.label }}
        </text>
      </g>
    </svg>
    </div>
  </BoardFrame>
</template>
