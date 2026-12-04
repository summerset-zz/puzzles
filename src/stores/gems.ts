import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  baseToRows,
  cloneGemState,
  gemsToRows,
  isSolved,
  parseGemRows,
  resizeGemState,
  solveGems,
  validateGems,
} from '../core/gems';
import type { GemSolveResult, GemState } from '../core/gems';
import { GEM_PRESETS, findGemPreset } from '../presets';

export type GemEditMode = 'gem' | 'base';

export const useGemsStore = defineStore('gems', () => {
  const state = ref<GemState>(parseGemRows(GEM_PRESETS[0].base, GEM_PRESETS[0].gems));
  const presetId = ref(GEM_PRESETS[0].id);
  /** 现在点格子是在画宝石还是在画底座。 */
  const editMode = ref<GemEditMode>('gem');
  const paintColor = ref(0);
  const result = ref<GemSolveResult | null>(null);
  /** 回放到第几步（0 = 初始盘面）。 */
  const step = ref(0);

  const baseRows = computed(function () {
    return baseToRows(state.value);
  });
  const gemRows = computed(function () {
    return gemsToRows(state.value);
  });
  const issues = computed(function () {
    return validateGems(state.value);
  });
  const solved = computed(function () {
    return isSolved(state.value);
  });
  const moves = computed(function () {
    return result.value && result.value.solution ? result.value.solution.moves : [];
  });
  const boards = computed(function () {
    return result.value && result.value.solution ? result.value.solution.boards : [];
  });
  const stepCount = computed(function () {
    return moves.value.length;
  });
  const boardAtStep = computed(function () {
    const list = boards.value;
    if (list.length === 0) return null;
    const index = step.value < 0 ? 0 : step.value > list.length - 1 ? list.length - 1 : step.value;
    return list[index];
  });

  function clearResult(): void {
    result.value = null;
    step.value = 0;
  }

  function paintCell(index: number): void {
    if (index < 0 || index >= state.value.gems.length) return;
    const next = cloneGemState(state.value);
    if (editMode.value === 'base') next.base[index] = paintColor.value;
    else next.gems[index] = paintColor.value;
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setEditMode(mode: GemEditMode): void {
    editMode.value = mode;
  }

  function setPaintColor(color: number): void {
    paintColor.value = color;
  }

  function setSize(w: number, h: number): void {
    state.value = resizeGemState(state.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function applyPreset(id: string): void {
    const picked = findGemPreset(id);
    if (!picked) return;
    state.value = parseGemRows(picked.base, picked.gems);
    presetId.value = id;
    clearResult();
  }

  function importBase(rows: string[]): void {
    state.value = parseGemRows(rows, gemsToRows(state.value));
    presetId.value = '';
    clearResult();
  }

  function importGems(rows: string[]): void {
    state.value = parseGemRows(baseToRows(state.value), rows);
    presetId.value = '';
    clearResult();
  }

  function runSolve(): void {
    if (issues.value.length > 0) return;
    result.value = solveGems(state.value, { maxNodes: 400000, timeLimitMs: 3000 });
    step.value = result.value.solution ? result.value.solution.moves.length : 0;
  }

  /** 回到初始盘面。 */
  function resetStep(): void {
    step.value = 0;
  }

  function gotoStep(index: number): void {
    if (moves.value.length === 0) return;
    if (index < 0) step.value = 0;
    else if (index > moves.value.length) step.value = moves.value.length;
    else step.value = index;
  }

  return {
    state,
    presetId,
    editMode,
    paintColor,
    result,
    step,
    baseRows,
    gemRows,
    issues,
    solved,
    moves,
    boards,
    stepCount,
    boardAtStep,
    paintCell,
    setEditMode,
    setPaintColor,
    setSize,
    applyPreset,
    importBase,
    importGems,
    runSolve,
    resetStep,
    gotoStep,
    clearResult,
  };
});
