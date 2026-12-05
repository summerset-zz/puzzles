import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  CELL_MIRROR,
  CELL_WALL,
  applyTool as applyToolToState,
  clearField as clearFieldState,
  resizeMirrorState,
  solveMirrors,
  validateMirrors,
} from '../core/mirrors';
import type { MirrorSolveResult, MirrorState, MirrorTool } from '../core/mirrors';
import { MIRROR_PRESETS, findMirrorPreset, mirrorPresetState } from '../presets';

export const useMirrorsStore = defineStore('mirrors', () => {
  const presetId = ref(MIRROR_PRESETS[0].id);
  const state = ref<MirrorState>(mirrorPresetState(MIRROR_PRESETS[0]));
  const tool = ref<MirrorTool>('mirror');
  const result = ref<MirrorSolveResult | null>(null);

  const issues = computed(function () {
    return validateMirrors(state.value);
  });
  const solution = computed(function () {
    return result.value ? result.value.solution : null;
  });
  /** 有解之后锁定场景编辑。 */
  const locked = computed(function () {
    return solution.value !== null;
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

  const rows = computed(function () {
    return state.value.h;
  });
  const cols = computed(function () {
    return state.value.w;
  });

  function clearResult(): void {
    result.value = null;
  }

  function setTool(next: MirrorTool): void {
    tool.value = next;
  }

  function paint(x: number, y: number): void {
    if (locked.value) return;
    const next = applyToolToState(state.value, x, y, tool.value);
    if (next === state.value) return;
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setSize(w: number, h: number): void {
    if (locked.value) return;
    state.value = resizeMirrorState(state.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function clearField(): void {
    if (locked.value) return;
    state.value = clearFieldState(state.value);
    presetId.value = '';
    clearResult();
  }

  function runSolve(): void {
    if (issues.value.length > 0) return;
    result.value = solveMirrors(state.value, { maxNodes: 2000000, timeLimitMs: 3000 });
  }

  function applyPreset(id: string): void {
    const picked = findMirrorPreset(id);
    if (!picked) return;
    state.value = mirrorPresetState(picked);
    presetId.value = id;
    clearResult();
    if (picked.autoSolve) runSolve();
  }

  /** 从解里退出来，继续编辑。 */
  function unlock(): void {
    clearResult();
  }

  return {
    presetId,
    state,
    tool,
    result,
    issues,
    solution,
    locked,
    mirrorCount,
    wallCount,
    rows,
    cols,
    setTool,
    paint,
    setSize,
    clearField,
    runSolve,
    applyPreset,
    unlock,
    clearResult,
  };
});
