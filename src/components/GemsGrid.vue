<script setup lang="ts">
import { computed, ref } from 'vue';
import { colorCss } from '../core/gems';
import { columnLabel, coordLabel } from '../core/coords';
import type { GemMove, GemState } from '../core/gems';

/** 与 .wwps-gemgrid 的 padding / gap 保持一致。 */
const PAD = 8;
const GAP = 4;
/** 左右两侧箭头列 / 下方箭头行的尺寸。 */
const ARROW = 26;
/** 左侧行标列宽。 */
const ROW_LABEL = 22;

const props = withDefaults(
  defineProps<{
    state: GemState;
    /** 要显示的宝石排列；不给就用 state.gems（回放时传某一步的棋盘）。 */
    cells?: Uint8Array | null;
    /** 当前正在执行的一步，用来高亮箭头与整行 / 整列。 */
    activeMove?: GemMove | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { cells: null, activeMove: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const hover = ref<{ x: number; y: number } | null>(null);
const body = ref<HTMLElement | null>(null);

const shown = computed(function () {
  return props.cells === null ? props.state.gems : props.cells;
});

const total = computed(function () {
  return props.state.w * props.state.h;
});

const colLabels = computed(function () {
  const out: string[] = [];
  for (let i = 0; i < props.state.w; i++) out.push(columnLabel(i));
  return out;
});

const rowLabels = computed(function () {
  const out: string[] = [];
  for (let i = 0; i < props.state.h; i++) out.push(String(i + 1));
  return out;
});

const cornerText = computed(function () {
  if (!hover.value) return '\u00B7';
  return coordLabel(hover.value.x, hover.value.y);
});

const colStyle = computed(function () {
  return { width: props.cellSize + 'px', marginRight: GAP + 'px' };
});

const rowStyle = computed(function () {
  return { height: props.cellSize + 'px', marginBottom: GAP + 'px' };
});

const arrowRowStyle = computed(function () {
  return { height: props.cellSize + 'px', marginBottom: GAP + 'px', width: ARROW + 'px' };
});

const arrowColStyle = computed(function () {
  return { width: props.cellSize + 'px', marginRight: GAP + 'px', height: ARROW + 'px' };
});

const activeRow = computed(function () {
  const move = props.activeMove;
  return move && move.axis === 'row' ? move.index : -1;
});

const activeCol = computed(function () {
  const move = props.activeMove;
  return move && move.axis === 'col' ? move.index : -1;
});

function cellClass(index: number): string {
  const parts = ['wwps-gcell'];
  const x = index % props.state.w;
  const y = Math.floor(index / props.state.w);
  if (y === activeRow.value || x === activeCol.value) parts.push('wwps-gcell--active');
  if (props.state.base[index] === shown.value[index]) parts.push('wwps-gcell--ok');
  return parts.join(' ');
}

function cellStyle(index: number): Record<string, string> {
  return {
    '--gem-base': colorCss(props.state.base[index]),
    '--gem-fill': colorCss(shown.value[index]),
    width: props.cellSize + 'px',
    height: props.cellSize + 'px',
  };
}

function onMove(event: PointerEvent): void {
  const el = body.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const localX = event.clientX - rect.left - PAD;
  const localY = event.clientY - rect.top - PAD;
  const pitch = props.cellSize + GAP;
  const x = Math.floor(localX / pitch);
  const y = Math.floor(localY / pitch);
  if (x < 0 || y < 0 || x >= props.state.w || y >= props.state.h) {
    hover.value = null;
    return;
  }
  if (localX - x * pitch > props.cellSize || localY - y * pitch > props.cellSize) {
    hover.value = null;
    return;
  }
  hover.value = { x: x, y: y };
}

function onLeave(): void {
  hover.value = null;
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <div class="wwps-gem-board">
    <div class="wwps-gem-head">
      <span class="wwps-frame-corner" :style="{ width: ROW_LABEL + 'px' }">{{ cornerText }}</span>
      <span :style="{ width: ARROW + 'px' }" />
      <span class="wwps-gem-cols" :style="{ paddingLeft: PAD + 'px' }">
        <span v-for="(label, i) in colLabels" :key="i" class="wwps-frame-col" :style="colStyle">{{ label }}</span>
      </span>
      <span :style="{ width: ARROW + 'px' }" />
    </div>

    <div class="wwps-gem-body">
      <span class="wwps-gem-rows" :style="{ paddingTop: PAD + 'px' }">
        <span v-for="(label, i) in rowLabels" :key="i" class="wwps-frame-row" :style="rowStyle">{{ label }}</span>
      </span>

      <span class="wwps-gem-arrows" :style="{ paddingTop: PAD + 'px' }">
        <button
          v-for="i in state.h"
          :key="'r' + i"
          class="wwps-gem-arrow"
          :class="{ 'wwps-gem-arrow--active': activeRow === i - 1 && activeMove && activeMove.dir === 1 }"
          :style="arrowRowStyle"
          type="button"
          tabindex="-1"
          title="这一行向右推"
        >
          →
        </button>
      </span>

      <span ref="body" class="wwps-gem-center" @pointermove="onMove" @pointerleave="onLeave">
        <span
          class="wwps-gemgrid"
          :class="{ 'wwps-gemgrid--editable': editable }"
          :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + cellSize + 'px)' }"
        >
          <span
            v-for="i in total"
            :key="i"
            :class="cellClass(i - 1)"
            :style="cellStyle(i - 1)"
            @click="onClick(i - 1)"
          >
            <span class="wwps-gem" />
          </span>
        </span>
      </span>

      <span class="wwps-gem-arrows" :style="{ paddingTop: PAD + 'px' }">
        <button
          v-for="i in state.h"
          :key="'l' + i"
          class="wwps-gem-arrow"
          :class="{ 'wwps-gem-arrow--active': activeRow === i - 1 && activeMove && activeMove.dir === -1 }"
          :style="arrowRowStyle"
          type="button"
          tabindex="-1"
          title="这一行向左推"
        >
          ←
        </button>
      </span>
    </div>

    <div class="wwps-gem-foot">
      <span :style="{ width: ROW_LABEL + 'px' }" />
      <span :style="{ width: ARROW + 'px' }" />
      <span class="wwps-gem-ups" :style="{ paddingLeft: PAD + 'px' }">
        <button
          v-for="i in state.w"
          :key="'u' + i"
          class="wwps-gem-arrow"
          :class="{ 'wwps-gem-arrow--active': activeCol === i - 1 }"
          :style="arrowColStyle"
          type="button"
          tabindex="-1"
          title="这一列向上推"
        >
          ↑
        </button>
      </span>
    </div>
  </div>
</template>
