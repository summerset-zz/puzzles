<script setup lang="ts">
import { computed } from 'vue';
import BoardFrame from './BoardFrame.vue';
import { colorCss } from '../core/gems';
import type { GemState } from '../core/gems';

const props = withDefaults(
  defineProps<{
    state: GemState;
    /** 要显示的宝石排列；不给就用 state.gems（回放时传某一步的棋盘）。 */
    cells?: Uint8Array | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { cells: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const shown = computed(function () {
  return props.cells === null ? props.state.gems : props.cells;
});

const total = computed(function () {
  return props.state.w * props.state.h;
});

function cellClass(index: number): string {
  const matched = props.state.base[index] === shown.value[index];
  return matched ? 'wwps-gcell wwps-gcell--ok' : 'wwps-gcell';
}

function cellStyle(index: number): Record<string, string> {
  return {
    '--gem-base': colorCss(props.state.base[index]),
    '--gem-fill': colorCss(shown.value[index]),
    width: props.cellSize + 'px',
    height: props.cellSize + 'px',
  };
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <BoardFrame :cols="state.w" :rows="state.h" :cell-size="cellSize" :pad="8" :gap="4">
    <div
      class="wwps-gemgrid"
      :class="{ 'wwps-gemgrid--editable': editable }"
      :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + cellSize + 'px)' }"
    >
      <div v-for="i in total" :key="i" :class="cellClass(i - 1)" :style="cellStyle(i - 1)" @click="onClick(i - 1)">
        <span class="wwps-gem" />
      </div>
    </div>
  </BoardFrame>
</template>
