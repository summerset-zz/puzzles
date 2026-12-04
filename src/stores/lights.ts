import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { createBoard } from '../core/board';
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

export type LightsMode = 'shape' | 'lights';

export const useLightsStore = defineStore('lights', () => {
  const state = ref<LightsState>(parseLightsRows(LIGHTS_PRESETS[0].rows));
  const presetId = ref(LIGHTS_PRESETS[0].id);
  const mode = ref<LightsMode>('lights');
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

  function clearResult(): void {
    result.value = null;
    index.value = 0;
  }

  function touch(mutator: (next: LightsState) => void): void {
    const next = cloneLightsState(state.value);
    mutator(next);
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function toggleCell(cellIndex: number): void {
    touch(function (next) {
      if (mode.value === 'shape') {
        if (next.board.cells[cellIndex]) {
          next.board.cells[cellIndex] = 0;
          next.board.playable -= 1;
          next.lights[cellIndex] = 0;
        } else {
          next.board.cells[cellIndex] = 1;
          next.board.playable += 1;
        }
      } else if (next.board.cells[cellIndex]) {
        next.lights[cellIndex] = next.lights[cellIndex] ? 0 : 1;
      }
    });
  }

  function setSize(w: number, h: number): void {
    state.value = resizeLightsState(state.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function clearBoard(): void {
    state.value = createLightsState(createBoard(state.value.board.w, state.value.board.h, false), false);
    presetId.value = '';
    clearResult();
  }

  function fillBoard(): void {
    state.value = createLightsState(createBoard(state.value.board.w, state.value.board.h, true), false);
    presetId.value = '';
    clearResult();
  }

  function allOff(): void {
    state.value = createLightsState(state.value.board, false);
    clearResult();
  }

  function allOn(): void {
    state.value = createLightsState(state.value.board, true);
    clearResult();
  }

  function applyPreset(id: string): void {
    const picked = findLightsPreset(id);
    if (!picked) return;
    state.value = parseLightsRows(picked.rows);
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    state.value = parseLightsRows(rows);
    presetId.value = '';
    clearResult();
  }

  function toRows(): string[] {
    return lightsToRows(state.value);
  }

  function runSolve(): void {
    result.value = solveLights(state.value, { maxSolutions: 64 });
    index.value = 0;
  }

  function step(delta: number): void {
    if (!result.value) return;
    const next = index.value + delta;
    if (next < 0 || next >= result.value.solutions.length) return;
    index.value = next;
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
    mode,
    result,
    index,
    onCount,
    currentSolution,
    toggleCell,
    setSize,
    clearBoard,
    fillBoard,
    allOff,
    allOn,
    applyPreset,
    importRows,
    toRows,
    runSolve,
    step,
    clearResult,
    pressOnCopy,
  };
});
