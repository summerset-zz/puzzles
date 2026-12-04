<script setup lang="ts">
import { computed } from 'vue';
import type { FlowerSolution, FlowerState } from '../core/flowers';
import { FLOWER_COLORS } from '../palette';

const props = withDefaults(
  defineProps<{
    state: FlowerState;
    solution?: FlowerSolution | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { solution: null, editable: true, cellSize: 30 }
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

const pathColor = computed(function () {
  const colors = new Int8Array(total.value);
  colors.fill(-1);
  if (props.solution) {
    for (let k = 0; k < props.solution.paths.length; k++) {
      const path = props.solution.paths[k];
      for (let i = 0; i < path.length; i++) colors[path[i]] = k;
    }
  }
  return colors;
});

function cellClass(index: number): string {
  const state = props.state;
  if (!state.board.cells[index]) return 'wwps-fcell wwps-fcell--wall';
  if (state.colors[index] >= 0) return 'wwps-fcell wwps-fcell--flower';
  if (pathColor.value[index] >= 0) return 'wwps-fcell wwps-fcell--path';
  return 'wwps-fcell wwps-fcell--empty';
}

function cellStyle(index: number): Record<string, string> {
  const state = props.state;
  const style: Record<string, string> = {
    width: size.value + 'px',
    height: size.value + 'px',
  };
  const flower = state.colors[index];
  if (flower >= 0) {
    const color = FLOWER_COLORS[flower % FLOWER_COLORS.length];
    style.backgroundColor = color.deep;
    style.borderColor = color.deep;
  } else if (pathColor.value[index] >= 0) {
    const color = FLOWER_COLORS[pathColor.value[index] % FLOWER_COLORS.length];
    style.backgroundColor = color.light;
    style.color = color.deep;
  }
  return style;
}

function cellText(index: number): string {
  const flower = props.state.colors[index];
  if (flower >= 0) return String(flower + 1);
  const path = pathColor.value[index];
  if (path >= 0) return String(path + 1);
  return '';
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <div
    class="wwps-flowergrid"
    :class="{ 'wwps-flowergrid--editable': editable }"
    :style="{ gridTemplateColumns: 'repeat(' + state.board.w + ', ' + size + 'px)' }"
  >
    <div
      v-for="i in total"
      :key="i"
      :class="cellClass(i - 1)"
      :style="cellStyle(i - 1)"
      @click="onClick(i - 1)"
    >
      {{ cellText(i - 1) }}
    </div>
  </div>
</template>
