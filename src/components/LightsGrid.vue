<script setup lang="ts">
import { computed } from 'vue';
import BoardFrame from './BoardFrame.vue';
import type { LightsState } from '../core/lights';

const props = withDefaults(
  defineProps<{
    state: LightsState;
    presses?: number[] | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { presses: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const size = computed(function () {
  return props.cellSize;
});
const total = computed(function () {
  return props.state.board.w * props.state.board.h;
});

const order = computed(function () {
  const map: Record<number, number> = {};
  if (props.presses) {
    for (let i = 0; i < props.presses.length; i++) map[props.presses[i]] = i + 1;
  }
  return map;
});

function cellClass(index: number): string {
  const state = props.state;
  if (!state.board.cells[index]) return 'wwps-light wwps-light--wall';
  const base = state.lights[index] ? 'wwps-light wwps-light--on' : 'wwps-light wwps-light--off';
  return order.value[index] ? base + ' wwps-light--pressed' : base;
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <BoardFrame :cols="state.board.w" :rows="state.board.h" :cell-size="size" :pad="6" :gap="3">
    <div
      class="wwps-lightgrid"
      :class="{ 'wwps-lightgrid--editable': editable }"
      :style="{ gridTemplateColumns: 'repeat(' + state.board.w + ', ' + size + 'px)' }"
    >
      <div
        v-for="i in total"
        :key="i"
        :class="cellClass(i - 1)"
        :style="{ width: size + 'px', height: size + 'px' }"
        @click="onClick(i - 1)"
      >
        <span v-if="order[i - 1]" class="wwps-press-mark">{{ order[i - 1] }}</span>
      </div>
    </div>
  </BoardFrame>
</template>
