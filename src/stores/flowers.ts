import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { createBoard } from '../core/board';
import {
  cloneFlowerState,
  countFlowers,
  flowersToRows,
  parseFlowerRows,
  resizeFlowerState,
  solveFlowers,
} from '../core/flowers';
import type { FlowerSolveResult, FlowerState } from '../core/flowers';
import { FLOWER_PRESETS, findFlowerPreset } from '../presets';
import type { FlowersWorkerJob } from '../workers/flowers.worker';

export type FlowersMode = 'shape' | 'flower';

const SOLVE_OPTIONS = { limit: 1, maxNodes: 20000000, timeLimitMs: 2000 };

export const useFlowersStore = defineStore('flowers', () => {
  const state = ref<FlowerState>(parseFlowerRows(FLOWER_PRESETS[0].rows));
  const presetId = ref(FLOWER_PRESETS[0].id);
  const mode = ref<FlowersMode>('flower');
  const activeColor = ref(0);
  /** 经典 Numberlink 要求铺满；默认关闭，由使用者自己勾。 */
  const fillAll = ref(false);
  const result = ref<FlowerSolveResult | null>(null);
  const busy = ref(false);

  const counts = computed(function () {
    return countFlowers(state.value);
  });
  const totalFlowers = computed(function () {
    let n = 0;
    for (let i = 0; i < counts.value.length; i++) n += counts.value[i];
    return n;
  });
  const colorCount = computed(function () {
    let n = 0;
    for (let i = 0; i < counts.value.length; i++) if (counts.value[i] > 0) n++;
    return n;
  });

  let worker: Worker | null = null;

  function getWorker(): Worker {
    if (!worker) {
      worker = new Worker(new URL('../workers/flowers.worker.ts', import.meta.url), { type: 'module' });
    }
    return worker;
  }

  function clearResult(): void {
    result.value = null;
  }

  function toggleCell(cellIndex: number): void {
    const next = cloneFlowerState(state.value);
    if (mode.value === 'shape') {
      if (next.board.cells[cellIndex]) {
        next.board.cells[cellIndex] = 0;
        next.board.playable -= 1;
        next.colors[cellIndex] = -1;
      } else {
        next.board.cells[cellIndex] = 1;
        next.board.playable += 1;
      }
    } else {
      if (!next.board.cells[cellIndex]) {
        next.board.cells[cellIndex] = 1;
        next.board.playable += 1;
      }
      next.colors[cellIndex] = next.colors[cellIndex] >= 0 ? -1 : activeColor.value;
    }
    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setSize(w: number, h: number): void {
    state.value = resizeFlowerState(state.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function clearFlowers(): void {
    const next = cloneFlowerState(state.value);
    for (let i = 0; i < next.colors.length; i++) next.colors[i] = -1;
    state.value = next;
    clearResult();
  }

  function clearBoard(): void {
    const w = state.value.board.w;
    const h = state.value.board.h;
    const colors = new Int8Array(w * h);
    for (let i = 0; i < colors.length; i++) colors[i] = -1;
    state.value = { board: createBoard(w, h, false), colors: colors };
    presetId.value = '';
    clearResult();
  }

  function fillBoard(): void {
    const w = state.value.board.w;
    const h = state.value.board.h;
    const colors = new Int8Array(w * h);
    for (let i = 0; i < colors.length; i++) colors[i] = -1;
    state.value = { board: createBoard(w, h, true), colors: colors };
    clearResult();
  }

  function applyPreset(id: string): void {
    const picked = findFlowerPreset(id);
    if (!picked) return;
    state.value = parseFlowerRows(picked.rows);
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    state.value = parseFlowerRows(rows);
    presetId.value = '';
    clearResult();
  }

  function toRows(): string[] {
    return flowersToRows(state.value);
  }

  async function runSolve(): Promise<void> {
    if (busy.value) return;
    busy.value = true;

    const snapshot = cloneFlowerState(state.value);
    const options = {
      limit: SOLVE_OPTIONS.limit,
      maxNodes: SOLVE_OPTIONS.maxNodes,
      timeLimitMs: SOLVE_OPTIONS.timeLimitMs,
      fillAll: fillAll.value,
    };

    const job: FlowersWorkerJob = {
      w: snapshot.board.w,
      h: snapshot.board.h,
      cells: Array.from(snapshot.board.cells),
      playable: snapshot.board.playable,
      colors: Array.from(snapshot.colors),
      options: options,
    };

    try {
      result.value = await new Promise<FlowerSolveResult>(function (resolve) {
        try {
          const w = getWorker();
          w.onmessage = function (event: MessageEvent<FlowerSolveResult>): void {
            resolve(event.data);
          };
          w.onerror = function (): void {
            resolve(solveFlowers(snapshot, options));
          };
          w.postMessage(job);
        } catch (err) {
          resolve(solveFlowers(snapshot, options));
        }
      });
    } finally {
      busy.value = false;
    }
  }

  function dispose(): void {
    if (worker) {
      worker.terminate();
      worker = null;
    }
  }

  return {
    state,
    presetId,
    mode,
    activeColor,
    fillAll,
    result,
    busy,
    counts,
    totalFlowers,
    colorCount,
    toggleCell,
    setSize,
    clearFlowers,
    clearBoard,
    fillBoard,
    applyPreset,
    importRows,
    toRows,
    runSolve,
    clearResult,
    dispose,
  };
});
