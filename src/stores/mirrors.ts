import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  CELL_MIRROR,
  CELL_WALL,
  cloneMirrorState,
  cycleCell,
  mirrorsToRows,
  parseMirrorRows,
  resizeMirrorState,
  sideLength,
  solveMirrors,
  validateMirrors,
} from '../core/mirrors';
import type { MirrorSolveResult, MirrorState, Side } from '../core/mirrors';
import { MIRROR_PRESETS, findMirrorPreset } from '../presets';

export const useMirrorsStore = defineStore('mirrors', () => {
  const state = ref<MirrorState>(
    parseMirrorRows(
      MIRROR_PRESETS[0].rows,
      MIRROR_PRESETS[0].entrySide,
      MIRROR_PRESETS[0].entryIndex,
      MIRROR_PRESETS[0].exitSide,
      MIRROR_PRESETS[0].exitIndex
    )
  );
  const presetId = ref(MIRROR_PRESETS[0].id);
  const result = ref<MirrorSolveResult | null>(null);

  const rows = computed(function () {
    return mirrorsToRows(state.value);
  });
  const issues = computed(function () {
    return validateMirrors(state.value);
  });
  const mirrorCount = computed(function () {
    let n = 0;
    for (let i = 0; i < state.value.cells.length; i++) {
      if (state.value.cells[i] === CELL_MIRROR) n++;
    }
    return n;
  });
  const wallCount = computed(function () {
    let n = 0;
    for (let i = 0; i < state.value.cells.length; i++) {
      if (state.value.cells[i] === CELL_WALL) n++;
    }
    return n;
  });
  const entryRange = computed(function () {
    return sideLength(state.value.w, state.value.h, state.value.entrySide);
  });
  const exitRange = computed(function () {
    return sideLength(state.value.w, state.value.h, state.value.exitSide);
  });

  function clearResult(): void {
    result.value = null;
  }

  function cycleCellAt(index: number): void {
    if (index < 0 || index >= state.value.cells.length) return;
    const next = cloneMirrorState(state.value);
    cycleCell(next.cells, index);
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setSize(w: number, h: number): void {
    state.value = resizeMirrorState(state.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function setEntry(side: Side, index: number): void {
    const limit = sideLength(state.value.w, state.value.h, side) - 1;
    state.value = {
      w: state.value.w,
      h: state.value.h,
      cells: new Uint8Array(state.value.cells),
      entrySide: side,
      entryIndex: index < 0 ? 0 : index > limit ? limit : index,
      exitSide: state.value.exitSide,
      exitIndex: state.value.exitIndex,
    };
    presetId.value = '';
    clearResult();
  }

  function setExit(side: Side, index: number): void {
    const limit = sideLength(state.value.w, state.value.h, side) - 1;
    state.value = {
      w: state.value.w,
      h: state.value.h,
      cells: new Uint8Array(state.value.cells),
      entrySide: state.value.entrySide,
      entryIndex: state.value.entryIndex,
      exitSide: side,
      exitIndex: index < 0 ? 0 : index > limit ? limit : index,
    };
    presetId.value = '';
    clearResult();
  }

  function clearBoard(): void {
    const next = cloneMirrorState(state.value);
    next.cells = new Uint8Array(next.w * next.h);
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function applyPreset(id: string): void {
    const picked = findMirrorPreset(id);
    if (!picked) return;
    state.value = parseMirrorRows(picked.rows, picked.entrySide, picked.entryIndex, picked.exitSide, picked.exitIndex);
    presetId.value = id;
    clearResult();
  }

  function importRows(list: string[]): void {
    const state0 = state.value;
    state.value = parseMirrorRows(list, state0.entrySide, state0.entryIndex, state0.exitSide, state0.exitIndex);
    presetId.value = '';
    clearResult();
  }

  function runSolve(): void {
    if (issues.value.length > 0) return;
    result.value = solveMirrors(state.value, { maxNodes: 2000000, timeLimitMs: 3000 });
  }

  return {
    state,
    presetId,
    result,
    rows,
    issues,
    mirrorCount,
    wallCount,
    entryRange,
    exitRange,
    cycleCellAt,
    setSize,
    setEntry,
    setExit,
    clearBoard,
    applyPreset,
    importRows,
    runSolve,
    clearResult,
  };
});
