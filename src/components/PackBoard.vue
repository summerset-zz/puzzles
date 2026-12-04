<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { Board } from '../core/board';

const props = withDefaults(
  defineProps<{
    board: Board;
    colors?: Array<string | null> | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { colors: null, editable: true, cellSize: 26 }
);

const emit = defineEmits<{
  (e: 'cell', index: number, value: number): void;
}>();

const size = computed(function () {
  return props.cellSize;
});
const total = computed(function () {
  return props.board.w * props.board.h;
});

const painting = ref(false);
const paintValue = ref(1);

function cellClass(index: number): string {
  return props.board.cells[index] ? 'wwps-cell wwps-cell--on' : 'wwps-cell wwps-cell--off';
}

function cellStyle(index: number): Record<string, string> {
  const style: Record<string, string> = {
    width: size.value + 'px',
    height: size.value + 'px',
  };
  const color = props.colors ? props.colors[index] : null;
  if (color && props.board.cells[index]) {
    style.backgroundColor = color;
    style.borderColor = color;
  }
  return style;
}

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
  <div class="wwps-grid" :style="{ gridTemplateColumns: 'repeat(' + board.w + ', ' + size + 'px)' }">
    <div
      v-for="i in total"
      :key="i"
      :class="cellClass(i - 1)"
      :style="cellStyle(i - 1)"
      @pointerdown="onDown(i - 1, $event)"
      @pointerover="onEnter(i - 1)"
    />
  </div>
</template>
