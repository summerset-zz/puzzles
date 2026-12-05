<script setup lang="ts">
import { computed, ref } from 'vue';
import { columnLabel, coordLabel } from '../core/coords';

/**
 * 棋盘外框：左 / 上两条坐标标尺 + 左上角的「当前鼠标格子」读数。
 * `pad` / `gap` 必须和棋盘自己的 padding / gap 一致，标尺才对得上格子。
 */
const props = withDefaults(
  defineProps<{
    cols: number;
    rows: number;
    cellSize?: number;
    pad?: number;
    gap?: number;
  }>(),
  { cellSize: 42, pad: 6, gap: 3 }
);

const hover = ref<{ x: number; y: number } | null>(null);
const body = ref<HTMLElement | null>(null);

const colLabels = computed(function () {
  const out: string[] = [];
  for (let i = 0; i < props.cols; i++) out.push(columnLabel(i));
  return out;
});

const rowLabels = computed(function () {
  const out: string[] = [];
  for (let i = 0; i < props.rows; i++) out.push(String(i + 1));
  return out;
});

const cornerText = computed(function () {
  if (!hover.value) return '\u00B7';
  return coordLabel(hover.value.x, hover.value.y);
});

const cellStyle = computed(function () {
  return {
    width: props.cellSize + 'px',
    marginRight: props.gap + 'px',
  };
});

const rowStyle = computed(function () {
  return {
    height: props.cellSize + 'px',
    marginBottom: props.gap + 'px',
  };
});

function onMove(event: PointerEvent): void {
  const el = body.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const localX = event.clientX - rect.left - props.pad;
  const localY = event.clientY - rect.top - props.pad;
  const pitch = props.cellSize + props.gap;
  const x = Math.floor(localX / pitch);
  const y = Math.floor(localY / pitch);
  // 落在格子之间的缝里就当作没有坐标
  if (x < 0 || y < 0 || x >= props.cols || y >= props.rows) {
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
</script>

<template>
  <div class="wwps-frame">
    <div class="wwps-frame-corner" :class="{ 'wwps-frame-corner--idle': !hover }">{{ cornerText }}</div>

    <div class="wwps-frame-cols" :style="{ paddingLeft: pad + 'px' }">
      <span v-for="(label, i) in colLabels" :key="i" class="wwps-frame-col" :style="cellStyle">{{ label }}</span>
    </div>

    <div class="wwps-frame-rows" :style="{ paddingTop: pad + 'px' }">
      <span v-for="(label, i) in rowLabels" :key="i" class="wwps-frame-row" :style="rowStyle">{{ label }}</span>
    </div>

    <div ref="body" class="wwps-frame-body" @pointermove="onMove" @pointerleave="onLeave">
      <slot />
    </div>
  </div>
</template>
