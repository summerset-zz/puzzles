import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  cloneFlowerState,
  countFlowers,
  fillFlowerField,
  flowersToRows,
  parseFlowerRows,
  resizeFlowerState,
  solveFlowers,
} from '../core/flowers';
import type { FlowerSolveResult, FlowerState } from '../core/flowers';
import { FLOWER_PRESETS, findFlowerPreset } from '../presets';
import type { FlowersWorkerJob } from '../workers/flowers.worker';

export type FlowerTool = 'color' | 'erase';

const SOLVE_OPTIONS = { limit: 1, maxNodes: 20000000, timeLimitMs: 2000 };

export const useFlowersStore = defineStore('flowers', () => {
  const state = ref<FlowerState>(parseFlowerRows(FLOWER_PRESETS[0].rows));
  const presetId = ref(FLOWER_PRESETS[0].id);
  /** 当前工具：刷某种颜色，或者单点擦除。 */
  const tool = ref<FlowerTool>('color');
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
  /** 有解之后锁定编辑。 */
  const locked = computed(function () {
    return result.value !== null && result.value.solutions.length > 0;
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

  function pickColor(color: number): void {
    if (locked.value) return;
    tool.value = 'color';
    activeColor.value = color;
  }

  function pickErase(): void {
    if (locked.value) return;
    tool.value = 'erase';
  }

  /** 点格子：擦掉已有的花，或者在空位上放当前颜色的花（每种最多两朵）。 */
  function paintCell(cellIndex: number): void {
    if (locked.value) return;
    if (cellIndex < 0 || cellIndex >= state.value.colors.length) return;
    if (!state.value.board.cells[cellIndex]) return;

    const next = cloneFlowerState(state.value);
    const current = next.colors[cellIndex];

    if (tool.value === 'erase' || current >= 0) {
      if (current < 0) return;
      next.colors[cellIndex] = -1;
    } else {
      const color = activeColor.value;
      if (counts.value[color] >= 2) return;
      next.colors[cellIndex] = color;
    }

    state.value = next;
    presetId.value = '';
    clearResult();
  }

  function setSize(w: number, h: number): void {
    if (locked.value) return;
    state.value = resizeFlowerState(state.value, w, h, true);
    presetId.value = '';
    clearResult();
  }

  /** 把整块矩形都变成可摆放，已有花保留。 */
  function fillField(): void {
    if (locked.value) return;
    state.value = fillFlowerField(state.value);
    clearResult();
  }

  function clearFlowers(): void {
    if (locked.value) return;
    const next = cloneFlowerState(state.value);
    for (let i = 0; i < next.colors.length; i++) next.colors[i] = -1;
    state.value = next;
    clearResult();
  }

  function applyPreset(id: string): void {
    if (locked.value) return;
    const picked = findFlowerPreset(id);
    if (!picked) return;
    state.value = parseFlowerRows(picked.rows);
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    if (locked.value) return;
    state.value = parseFlowerRows(rows);
    presetId.value = '';
    clearResult();
  }

  /** 从解里退出来，继续编辑。 */
  function unlock(): void {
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
    tool,
    activeColor,
    fillAll,
    result,
    busy,
    counts,
    totalFlowers,
    colorCount,
    locked,
    pickColor,
    pickErase,
    paintCell,
    setSize,
    fillField,
    clearFlowers,
    applyPreset,
    importRows,
    toRows,
    runSolve,
    unlock,
    clearResult,
    dispose,
  };
});
