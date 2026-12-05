<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import BoardFrame from './BoardFrame.vue';
import { PIECE_LABELS } from '../core/geometry';
import { loopToPath, outlineLoops } from '../core/outline';
import { PIECE_COLORS } from '../palette';
import type { Board } from '../core/board';
import type { Placement } from '../core/solver';

/** 与 .wwps-grid 的 padding / gap 保持一致。 */
const PAD = 6;
const GAP = 2;

const props = withDefaults(
  defineProps<{
    board: Board;
    /** 有解时直接把方块形状画在盘面上。 */
    placements?: Placement[] | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { placements: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number, value: number): void;
}>();

const total = computed(function () {
  return props.board.w * props.board.h;
});

const solved = computed(function () {
  return !!props.placements && props.placements.length > 0;
});

const pitch = computed(function () {
  return props.cellSize + GAP;
});

const boardW = computed(function () {
  return PAD * 2 + props.board.w * props.cellSize + (props.board.w - 1) * GAP;
});

const boardH = computed(function () {
  return PAD * 2 + props.board.h * props.cellSize + (props.board.h - 1) * GAP;
});

const viewBox = computed(function () {
  return '0 0 ' + boardW.value + ' ' + boardH.value;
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
  const list = props.placements;
  if (!list || list.length === 0) return [];
  const out: PieceShape[] = [];
  const w = props.board.w;

  for (let i = 0; i < list.length; i++) {
    const placement = list[i];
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
  return props.cellSize >= 24;
});

const labelSize = computed(function () {
  return (props.cellSize * 0.42).toFixed(2);
});

function cellClass(index: number): string {
  return props.board.cells[index] ? 'wwps-cell wwps-cell--on' : 'wwps-cell wwps-cell--off';
}

function cellStyle(): Record<string, string> {
  return { width: props.cellSize + 'px', height: props.cellSize + 'px' };
}

/* ---- 按住拖动连续绘制：用按下时的格子决定这一笔是画还是擦 ---- */
const painting = ref(false);
const paintValue = ref(1);

function onDown(index: number, event: PointerEvent): void {
  if (!props.editable) return;
  if (event.cancelable) event.preventDefault();
  painting.value = true;
  paintValue.value = props.board.cells[index] ? 0 : 1;
  emit('cell', index, paintValue.value);
}

function onEnter(index: number): void {
  if (!painting.value || !props.editable) return;
  emit('cell', index, paintValue.value);
}

function stopPaint(): void {
  painting.value = false;
}

onMounted(function () {
  document.addEventListener('pointerup', stopPaint);
  document.addEventListener('pointercancel', stopPaint);
});
onBeforeUnmount(function () {
  document.removeEventListener('pointerup', stopPaint);
  document.removeEventListener('pointercancel', stopPaint);
});
</script>

<template>
  <BoardFrame :cols="board.w" :rows="board.h" :cell-size="cellSize" :pad="PAD" :gap="GAP">
    <div class="wwps-pkboard">
      <div
        class="wwps-grid"
        :class="{ 'wwps-pkboard--solved': solved, 'wwps-grid--readonly': !editable }"
        :style="{ gridTemplateColumns: 'repeat(' + board.w + ', ' + cellSize + 'px)' }"
      >
        <div
          v-for="i in total"
          :key="i"
          :class="cellClass(i - 1)"
          :style="cellStyle()"
          @pointerdown="onDown(i - 1, $event)"
          @pointerover="onEnter(i - 1)"
        />
      </div>

      <svg
        v-if="solved"
        class="wwps-pkoverlay"
        :width="boardW"
        :height="boardH"
        :viewBox="viewBox"
        aria-hidden="true"
        focusable="false"
      >
        <path v-for="piece in pieces" :key="piece.key" class="wwps-pkpiece" :d="piece.d" :fill="piece.color" />
        <template v-if="showLabels">
          <text
            v-for="piece in pieces"
            :key="'t' + piece.key"
            class="wwps-pklabel"
            :x="piece.labelX"
            :y="piece.labelY"
            :font-size="labelSize"
            text-anchor="middle"
            dominant-baseline="central"
          >
            {{ piece.label }}
          </text>
        </template>
      </svg>
    </div>
  </BoardFrame>
</template>
