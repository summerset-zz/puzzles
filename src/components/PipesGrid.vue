<script setup lang="ts">
import { computed } from 'vue';
import { candidateMasks, maskChar } from '../core/pipes';
import type { PipeSolution, PipeState } from '../core/pipes';

const props = withDefaults(
  defineProps<{
    state: PipeState;
    solution?: PipeSolution | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { solution: null, editable: true, cellSize: 32 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const size = computed(function () {
  return props.cellSize;
});
const solved = computed(function () {
  return props.solution !== null;
});

function maskAt(index: number): number {
  if (props.solution) return props.solution.masks[index];
  return candidateMasks(props.state.types[index])[0];
}

function cellClass(index: number): string {
  const mask = maskAt(index);
  if (mask > 0) return solved.value ? 'wwps-pcell wwps-pcell--water' : 'wwps-pcell';
  return solved.value ? 'wwps-pcell wwps-pcell--hidden' : 'wwps-pcell wwps-pcell--empty';
}

function cellText(index: number): string {
  return maskChar(maskAt(index));
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <div
    class="wwps-pipegrid"
    :class="{ 'wwps-pipegrid--editable': editable }"
    :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + size + 'px)' }"
  >
    <!-- 顶行：出口 -->
    <div v-for="x in state.w" :key="'top' + x" class="wwps-pmarkrow">
      <span v-if="x - 1 === state.exitCol" class="wwps-pmark wwps-pmark--exit" title="出口（水从这里流出）"
        >&#x25B3;</span
      >
    </div>

    <!-- 棋盘 -->
    <template v-for="y in state.h" :key="'row' + y">
      <div
        v-for="x in state.w"
        :key="'c' + (y - 1) + '-' + (x - 1)"
        :class="cellClass((y - 1) * state.w + (x - 1))"
        :style="{ width: size + 'px', height: size + 'px' }"
        @click="onClick((y - 1) * state.w + (x - 1))"
      >
        {{ cellText((y - 1) * state.w + (x - 1)) }}
      </div>
    </template>

    <!-- 底行：入口 -->
    <div v-for="x in state.w" :key="'bot' + x" class="wwps-pmarkrow">
      <span v-if="x - 1 === state.entryCol" class="wwps-pmark wwps-pmark--entry" title="入口（水从这里进入）"
        >&#x25B2;</span
      >
    </div>
  </div>
</template>
