import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { cloneBoard, fillBoard as fillAll, parseBoard, resizeBoard } from '../core/board';
import type { Board } from '../core/board';
import { createPieceCounts } from '../core/geometry';
import type { PieceCounts, PieceKind } from '../core/geometry';
import { solve } from '../core/solver';
import type { Placement, SolveStats } from '../core/solver';
import { hasError, totalPieceCells, totalPieceCount, validatePuzzle } from '../core/validate';
import { PRESETS, findPreset } from '../presets';

export const usePackStore = defineStore('pack', () => {
  const board = ref<Board>(parseBoard(PRESETS[0].rows));
  /** 方块数量不做预设，一律从 0 开始。 */
  const counts = ref<PieceCounts>(createPieceCounts());
  const presetId = ref(PRESETS[0].id);
  const solutions = ref<Placement[][]>([]);
  const stats = ref<SolveStats | null>(null);

  const issues = computed(function () {
    return validatePuzzle(board.value, counts.value);
  });
  const invalid = computed(function () {
    return hasError(issues.value);
  });
  const cells = computed(function () {
    return totalPieceCells(counts.value);
  });
  const pieces = computed(function () {
    return totalPieceCount(counts.value);
  });
  /** 有解之后锁定编辑。 */
  const locked = computed(function () {
    return solutions.value.length > 0;
  });
  const current = computed(function () {
    return solutions.value.length > 0 ? solutions.value[0] : null;
  });
  /** 进度条：方块格数 / 场地格数，0..1。 */
  const progress = computed(function () {
    const total = board.value.playable;
    if (total <= 0) return 0;
    return Math.min(1, cells.value / total);
  });
  const exact = computed(function () {
    return board.value.playable > 0 && cells.value === board.value.playable;
  });

  function clearResult(): void {
    solutions.value = [];
    stats.value = null;
  }

  function toggleCell(index: number, value: number): void {
    if (locked.value) return;
    const next = cloneBoard(board.value);
    const v = value ? 1 : 0;
    if (next.cells[index] === v) {
      // 同一个值就不必重建盘面
      return;
    }
    next.cells[index] = v;
    next.playable += v ? 1 : -1;
    board.value = next;
    presetId.value = '';
    clearResult();
  }

  function setCount(kind: PieceKind, value: number): void {
    if (locked.value) return;
    const n = Math.max(0, Math.floor(value) || 0);
    if (counts.value[kind] === n) return;
    const next = createPieceCounts(counts.value);
    next[kind] = n;
    counts.value = next;
    clearResult();
  }

  function bumpCount(kind: PieceKind, delta: number): void {
    setCount(kind, counts.value[kind] + delta);
  }

  function resetCounts(): void {
    if (locked.value) return;
    counts.value = createPieceCounts();
    clearResult();
  }

  function setSize(w: number, h: number): void {
    if (locked.value) return;
    board.value = resizeBoard(board.value, w, h);
    presetId.value = '';
    clearResult();
  }

  function clearBoard(): void {
    if (locked.value) return;
    const next = cloneBoard(board.value);
    next.cells = new Uint8Array(next.w * next.h);
    next.playable = 0;
    board.value = next;
    presetId.value = '';
    clearResult();
  }

  function fillBoard(): void {
    if (locked.value) return;
    board.value = fillAll(board.value);
    presetId.value = '';
    clearResult();
  }

  function applyPreset(id: string): void {
    if (locked.value) return;
    const picked = findPreset(id);
    if (!picked) return;
    board.value = parseBoard(picked.rows);
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    if (locked.value) return;
    board.value = parseBoard(rows);
    presetId.value = '';
    clearResult();
  }

  function runSolve(limit: number): void {
    if (locked.value) return;
    const result = solve(board.value, counts.value, { limit: limit, maxNodes: 2000000 });
    solutions.value = result.solutions;
    stats.value = result.stats;
  }

  /** 退出解，回到可编辑状态。 */
  function unlock(): void {
    clearResult();
  }

  return {
    board,
    counts,
    presetId,
    solutions,
    stats,
    issues,
    invalid,
    cells,
    pieces,
    locked,
    current,
    progress,
    exact,
    toggleCell,
    setCount,
    bumpCount,
    resetCounts,
    setSize,
    clearBoard,
    fillBoard,
    applyPreset,
    importRows,
    runSolve,
    unlock,
    clearResult,
  };
});
