import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  cloneLightsState,
  countOn,
  createLightsState,
  lightsToRows,
  parseLightsRows,
  pressAt,
  resizeLightsState,
  solveLights,
} from '../core/lights';
import type { LightsSolveResult, LightsState } from '../core/lights';
import { LIGHTS_PRESETS, findLightsPreset } from '../presets';

/** 场地现在永远是填满的矩形，没有「场地内空格」这回事。 */
function fillField(state: LightsState): LightsState {
  for (let i = 0; i < state.board.cells.length; i++) state.board.cells[i] = 1;
  state.board.playable = state.board.cells.length;
  return state;
}

export const useLightsStore = defineStore('lights', () => {
  const state = ref<LightsState>(fillField(parseLightsRows(LIGHTS_PRESETS[0].rows)));
  const presetId = ref(LIGHTS_PRESETS[0].id);
  const result = ref<LightsSolveResult | null>(null);
  const index = ref(0);

  const onCount = computed(function () {
    return countOn(state.value);
  });
  const currentSolution = computed(function () {
    if (!result.value) return null;
    const list = result.value.solutions;
    if (index.value < 0 || index.value >= list.length) return null;
    return list[index.value];
  });
  /** 有解之后锁定编辑。 */
  const locked = computed(function () {
    return result.value !== null && result.value.solutions.length > 0;
  });

  function clearResult(): void {
    result.value = null;
    index.value = 0;
  }

  function toggleCell(cellIndex: number): void {
    if (locked.value) return;
    if (cellIndex < 0 || cellIndex >= state.value.lights.length) return;
    const next = cloneLightsState(state.value);
    next.lights[cellIndex] = next.lights[cellIndex] ? 0 : 1;
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setSize(w: number, h: number): void {
    if (locked.value) return;
    state.value = fillField(resizeLightsState(state.value, w, h));
    presetId.value = '';
    clearResult();
  }

  function allOff(): void {
    if (locked.value) return;
    state.value = createLightsState(state.value.board, false);
    clearResult();
  }

  function allOn(): void {
    if (locked.value) return;
    state.value = createLightsState(state.value.board, true);
    clearResult();
  }

  function applyPreset(id: string): void {
    if (locked.value) return;
    const picked = findLightsPreset(id);
    if (!picked) return;
    state.value = fillField(parseLightsRows(picked.rows));
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    if (locked.value) return;
    state.value = fillField(parseLightsRows(rows));
    presetId.value = '';
    clearResult();
  }

  function toRows(): string[] {
    return lightsToRows(state.value);
  }

  function runSolve(): void {
    if (locked.value) return;
    result.value = solveLights(state.value, { maxSolutions: 64 });
    index.value = 0;
  }

  function step(delta: number): void {
    if (!result.value) return;
    const next = index.value + delta;
    if (next < 0 || next >= result.value.solutions.length) return;
    index.value = next;
  }

  /** 从解里退出来，继续编辑。 */
  function unlock(): void {
    clearResult();
  }

  /** 直接在一个副本上按一次，供演示使用。 */
  function pressOnCopy(copy: LightsState, cellIndex: number): LightsState {
    const next = cloneLightsState(copy);
    pressAt(next, cellIndex);
    return next;
  }

  return {
    state,
    presetId,
    result,
    index,
    onCount,
    currentSolution,
    locked,
    toggleCell,
    setSize,
    allOff,
    allOn,
    applyPreset,
    importRows,
    toRows,
    runSolve,
    step,
    unlock,
    clearResult,
    pressOnCopy,
  };
});
