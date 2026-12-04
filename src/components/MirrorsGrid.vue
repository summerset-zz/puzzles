<script setup lang="ts">
import { computed } from 'vue';
import { CELL_MIRROR, CELL_WALL, beamCellSet, edgeCell, orientChar } from '../core/mirrors';
import type { MirrorState, MirrorSolution } from '../core/mirrors';

const props = withDefaults(
  defineProps<{
    state: MirrorState;
    solution?: MirrorSolution | null;
    editable?: boolean;
    cellSize?: number;
  }>(),
  { solution: null, editable: true, cellSize: 42 }
);

const emit = defineEmits<{
  (e: 'cell', index: number): void;
}>();

const total = computed(function () {
  return props.state.w * props.state.h;
});

/** 光路格子集合。 */
const beam = computed(function () {
  if (!props.solution) return {} as Record<number, true>;
  const map: Record<number, true> = {};
  const list = beamCellSet(props.solution);
  for (let i = 0; i < list.length; i++) map[list[i]] = true;
  return map;
});

const entryIndex = computed(function () {
  const cell = edgeCell(props.state.w, props.state.h, props.state.entrySide, props.state.entryIndex, false);
  return cell.y * props.state.w + cell.x;
});

const exitIndex = computed(function () {
  const cell = edgeCell(props.state.w, props.state.h, props.state.exitSide, props.state.exitIndex, true);
  return cell.y * props.state.w + cell.x;
});

function cellClass(index: number): string {
  const kind = props.state.cells[index];
  const onBeam = beam.value[index] === true;
  const parts = ['wwps-mcell'];
  if (kind === CELL_WALL) parts.push('wwps-mcell--wall');
  else if (kind === CELL_MIRROR) parts.push('wwps-mcell--mirror');
  if (kind !== CELL_WALL && onBeam) parts.push('wwps-mcell--beam');
  if (kind === CELL_MIRROR && !onBeam) parts.push('wwps-mcell--dim');
  if (index === entryIndex.value) parts.push('wwps-mcell--entry');
  if (index === exitIndex.value) parts.push('wwps-mcell--exit');
  return parts.join(' ');
}

/** 解里定下的朝向；没定就画一个默认的 ╲。 */
function glyph(index: number): string {
  const orient = props.solution ? props.solution.orient[index] : -1;
  return orientChar(orient >= 0 ? orient : 0);
}

function cellStyle(): Record<string, string> {
  return { width: props.cellSize + 'px', height: props.cellSize + 'px', fontSize: Math.round(props.cellSize * 0.82) + 'px' };
}

function onClick(index: number): void {
  if (!props.editable) return;
  emit('cell', index);
}
</script>

<template>
  <div
    class="wwps-mgrid"
    :class="{ 'wwps-mgrid--editable': editable }"
    :style="{ gridTemplateColumns: 'repeat(' + state.w + ', ' + cellSize + 'px)' }"
  >
    <div
      v-for="i in total"
      :key="i"
      :class="cellClass(i - 1)"
      :style="cellStyle()"
      :title="'第 ' + (Math.floor((i - 1) / state.w) + 1) + ' 行 第 ' + (((i - 1) % state.w) + 1) + ' 列'"
      @click="onClick(i - 1)"
    >
      <span v-if="state.cells[i - 1] === CELL_MIRROR" class="wwps-mglyph">{{ glyph(i - 1) }}</span>
      <span v-else-if="state.cells[i - 1] === CELL_WALL" class="wwps-mwall" />
    </div>
  </div>
</template>
