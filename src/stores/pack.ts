import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { cloneBoard, createBoard, fillBoard as fillAll, parseBoard, resizeBoard } from '../core/board';
import type { Board } from '../core/board';
import { createPieceCounts } from '../core/geometry';
import type { PieceCounts, PieceKind } from '../core/geometry';
import { solve } from '../core/solver';
import type { Placement, SolveStats } from '../core/solver';
import { hasError, totalPieceCells, totalPieceCount, validatePuzzle } from '../core/validate';
import { PRESETS, findPreset } from '../presets';

export const usePackStore = defineStore('pack', () => {
  const board = ref<Board>(parseBoard(PRESETS[0].rows));
  const counts = ref<PieceCounts>(createPieceCounts(PRESETS[0].counts));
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

  function clearResult(): void {
    solutions.value = [];
    stats.value = null;
  }

  function setBoard(next: Board): void {
    board.value = cloneBoard(next);
    clearResult();
  }

  function toggleCell(index: number, value: number): void {
    const next = cloneBoard(board.value);
    const v = value ? 1 : 0;
    if (next.cells[index] === v) return;
    next.cells[index] = v;
    next.playable += v ? 1 : -1;
    board.value = next;
    presetId.value = '';
    clearResult();
  }

  function setCount(kind: PieceKind, value: number): void {
    const n = Math.max(0, Math.floor(value) || 0);
    if (counts.value[kind] === n) return;
    const next = createPieceCounts(counts.value);
    next[kind] = n;
    counts.value = next;
    clearResult();
  }

  function setSize(w: number, h: number): void {
    setBoard(resizeBoard(board.value, w, h));
    presetId.value = '';
  }

  function clearBoard(): void {
    setBoard(createBoard(board.value.w, board.value.h, false));
    presetId.value = '';
  }

  function fillBoard(): void {
    setBoard(fillAll(board.value));
    presetId.value = '';
  }

  function applyPreset(id: string): void {
    const picked = findPreset(id);
    if (!picked) return;
    board.value = parseBoard(picked.rows);
    counts.value = createPieceCounts(picked.counts);
    presetId.value = id;
    clearResult();
  }

  function importRows(rows: string[]): void {
    board.value = parseBoard(rows);
    presetId.value = '';
    clearResult();
  }

  function runSolve(limit: number): void {
    if (invalid.value) return;
    const result = solve(board.value, counts.value, { limit: limit });
    solutions.value = result.solutions;
    stats.value = result.stats;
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
    toggleCell,
    setCount,
    setSize,
    clearBoard,
    fillBoard,
    applyPreset,
    importRows,
    runSolve,
    clearResult,
  };
});
