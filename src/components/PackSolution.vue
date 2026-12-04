<script setup lang="ts">
import { computed } from 'vue';
import { PIECE_LABELS } from '../core/geometry';
import { loopToPath, outlineLoops } from '../core/outline';
import { PIECE_COLORS } from '../palette';
import type { Board } from '../core/board';
import type { Placement } from '../core/solver';

/**
 * 方块拼图的解法：每个方块画成一整块连续形状（公共边被抵消掉），
 * 相邻方块之间用细缝分开，所以同色的两块也能一眼看出边界。
 */
const props = withDefaults(
  defineProps<{
    board: Board;
    placements: Placement[];
    cellSize?: number;
  }>(),
  { cellSize: 26 }
);

const PAD = 4;

const pitch = computed(function () {
  return props.cellSize;
});

const width = computed(function () {
  return props.board.w * pitch.value + PAD * 2;
});

const height = computed(function () {
  return props.board.h * pitch.value + PAD * 2;
});

/** 场地本身的轮廓（垫在最底下）。 */
const fieldPath = computed(function () {
  const cells: number[] = [];
  for (let i = 0; i < props.board.cells.length; i++) {
    if (props.board.cells[i]) cells.push(i);
  }
  const loops = outlineLoops(cells, props.board.w);
  const parts: string[] = [];
  for (let i = 0; i < loops.length; i++) parts.push(loopToPath(loops[i], pitch.value, PAD));
  return parts.join(' ');
});

interface PieceShape {
  key: number;
  d: string;
  color: string;
  label: string;
  labelX: string;
  labelY: string;
}

const pieces = computed(function (): PieceShape[] {
  const out: PieceShape[] = [];
  const w = props.board.w;

  for (let i = 0; i < props.placements.length; i++) {
    const placement = props.placements[i];
    const loops = outlineLoops(placement.cells, w);
    const parts: string[] = [];
    for (let k = 0; k < loops.length; k++) parts.push(loopToPath(loops[k], pitch.value, PAD));

    let sx = 0;
    let sy = 0;
    for (let k = 0; k < placement.cells.length; k++) {
      sx += (placement.cells[k] % w) + 0.5;
      sy += Math.floor(placement.cells[k] / w) + 0.5;
    }
    const n = placement.cells.length || 1;

    out.push({
      key: i,
      d: parts.join(' '),
      color: PIECE_COLORS[placement.kind],
      label: PIECE_LABELS[placement.kind],
      labelX: (PAD + (sx / n) * pitch.value).toFixed(2),
      labelY: (PAD + (sy / n) * pitch.value).toFixed(2),
    });
  }
  return out;
});

const showLabels = computed(function () {
  return props.cellSize >= 22;
});

const labelSize = computed(function () {
  return (props.cellSize * 0.42).toFixed(2);
});

const viewBox = computed(function () {
  return '0 0 ' + width.value + ' ' + height.value;
});
</script>

<template>
  <svg
    class="wwps-packsol"
    :width="width"
    :height="height"
    :viewBox="viewBox"
    :style="{ fontSize: labelSize + 'px' }"
    role="img"
    aria-label="方块拼图的解法"
  >
    <path class="wwps-packsol-field" :d="fieldPath" />
    <path
      v-for="piece in pieces"
      :key="piece.key"
      class="wwps-packsol-piece"
      :d="piece.d"
      :fill="piece.color"
    />
    <template v-if="showLabels">
      <text
        v-for="piece in pieces"
        :key="'t' + piece.key"
        class="wwps-packsol-label"
        :x="piece.labelX"
        :y="piece.labelY"
        text-anchor="middle"
        dominant-baseline="central"
      >
        {{ piece.label }}
      </text>
    </template>
  </svg>
</template>
