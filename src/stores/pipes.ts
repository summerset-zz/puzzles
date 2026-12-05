import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  PIPE_EMPTY,
  createEmptyPipeState,
  parsePipeRows,
  pipesToRows,
  resizePipeState,
  solvePipes,
} from '../core/pipes';
import type { PipeSolveResult, PipeState } from '../core/pipes';
import { PIPE_PRESETS, findPipePreset } from '../presets';

export const usePipesStore = defineStore('pipes', () => {
  const state = ref<PipeState>(parsePipeRows(PIPE_PRESETS[0].rows, PIPE_PRESETS[0].entryCol, PIPE_PRESETS[0].exitCol));
  const presetId = ref(PIPE_PRESETS[0].id);
  const result = ref<PipeSolveResult | null>(null);

  const pipeCount = computed(function () {
    let n = 0;
    for (let i = 0; i < state.value.types.length; i++) {
      if (state.value.types[i] !== PIPE_EMPTY) n++;
    }
    return n;
  });
  /** 有解之后锁定编辑。 */
  const locked = computed(function () {
    return result.value !== null && result.value.solutions.length > 0;
  });

  function clearResult(): void {
    result.value = null;
  }

  function cycleCell(cellIndex: number): void {
    if (locked.value) return;
    const next = {
      w: state.value.w,
      h: state.value.h,
      types: new Uint8Array(state.value.types),
      entryCol: state.value.entryCol,
      exitCol: state.value.exitCol,
    };
    next.types[cellIndex] = (next.types[cellIndex] + 1) % 5;
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setSize(w: number, h: number): void {
    if (locked.value) return;
    state.value = resizePipeState(state.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function setEntry(entryCol: number, exitCol: number): void {
    if (locked.value) return;
    state.value = {
      w: state.value.w,
      h: state.value.h,
      types: new Uint8Array(state.value.types),
      entryCol: entryCol,
      exitCol: exitCol,
    };
    presetId.value = '';
    clearResult();
  }

  function clearBoard(): void {
    if (locked.value) return;
    const next = createEmptyPipeState(state.value.w, state.value.h);
    next.entryCol = state.value.entryCol;
    next.exitCol = state.value.exitCol;
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function applyPreset(id: string): void {
    if (locked.value) return;
    const picked = findPipePreset(id);
    if (!picked) return;
    state.value = parsePipeRows(picked.rows, picked.entryCol, picked.exitCol);
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    if (locked.value) return;
    state.value = parsePipeRows(rows, state.value.entryCol, state.value.exitCol);
    presetId.value = '';
    clearResult();
  }

  function toRows(): string[] {
    return pipesToRows(state.value);
  }

  function runSolve(): void {
    if (locked.value) return;
    result.value = solvePipes(state.value, { maxNodes: 2000000, timeLimitMs: 2000 });
  }

  /** 从解里退出来，继续编辑。 */
  function unlock(): void {
    clearResult();
  }

  return {
    state,
    presetId,
    result,
    pipeCount,
    locked,
    cycleCell,
    setSize,
    setEntry,
    clearBoard,
    applyPreset,
    importRows,
    toRows,
    runSolve,
    unlock,
    clearResult,
  };
});
