import type { Board } from './board';
import { PIECE_KINDS, PIECE_LABELS } from './geometry';
import type { PieceCounts } from './geometry';

export interface PuzzleIssue {
  level: 'error' | 'warn';
  code: string;
  message: string;
}

export function totalPieceCells(counts: PieceCounts): number {
  let n = 0;
  for (let i = 0; i < PIECE_KINDS.length; i++) n += counts[PIECE_KINDS[i]] * 4;
  return n;
}

export function totalPieceCount(counts: PieceCounts): number {
  let n = 0;
  for (let i = 0; i < PIECE_KINDS.length; i++) n += counts[PIECE_KINDS[i]];
  return n;
}

/** 4-连通分量数量。 */
export function countComponents(board: Board): number {
  const total = board.w * board.h;
  const seen = new Uint8Array(total);
  const stack: number[] = [];
  let components = 0;

  function push(idx: number): void {
    if (board.cells[idx] && !seen[idx]) {
      seen[idx] = 1;
      stack.push(idx);
    }
  }

  for (let start = 0; start < total; start++) {
    if (!board.cells[start] || seen[start]) continue;
    components++;
    seen[start] = 1;
    stack.push(start);

    while (stack.length > 0) {
      const idx = stack[stack.length - 1];
      stack.length -= 1;

      const x = idx % board.w;
      const y = (idx - x) / board.w;

      if (x > 0) push(idx - 1);
      if (x + 1 < board.w) push(idx + 1);
      if (y > 0) push(idx - board.w);
      if (y + 1 < board.h) push(idx + board.w);
    }
  }

  return components;
}

/**
 * 检查整套输入是否自洽。error 会阻止求解，warn 只是提醒。
 */
export function validatePuzzle(board: Board, counts: PieceCounts): PuzzleIssue[] {
  const issues: PuzzleIssue[] = [];
  let badCount = false;

  for (let i = 0; i < PIECE_KINDS.length; i++) {
    const kind = PIECE_KINDS[i];
    const value = counts[kind];
    if (typeof value !== 'number' || !isFinite(value) || value < 0 || value !== Math.floor(value)) {
      issues.push({
        level: 'error',
        code: 'bad-count',
        message: '「' + PIECE_LABELS[kind] + '」的数量必须是非负整数。',
      });
      badCount = true;
    }
  }

  if (board.playable === 0) {
    issues.push({
      level: 'error',
      code: 'empty-board',
      message: '场地还是空的，先在网格里画出场地形状。',
    });
    return issues;
  }

  if (board.playable % 4 !== 0) {
    issues.push({
      level: 'warn',
      code: 'not-multiple-of-4',
      message: '场地有 ' + board.playable + ' 格，不是 4 的倍数，不可能被完整填满。',
    });
  }

  const components = countComponents(board);
  if (components > 1) {
    issues.push({
      level: 'warn',
      code: 'disconnected',
      message: '场地被分成 ' + components + ' 块互不相连的区域。',
    });
  }

  if (!badCount) {
    const cells = totalPieceCells(counts);
    if (cells !== board.playable) {
      issues.push({
        level: 'error',
        code: 'cell-mismatch',
        message:
          '场地 ' + board.playable + ' 格，方块共 ' + totalPieceCount(counts) + ' 块 / ' + cells + ' 格，对不上。',
      });
    }
  }

  return issues;
}

export function hasError(issues: PuzzleIssue[]): boolean {
  for (let i = 0; i < issues.length; i++) {
    if (issues[i].level === 'error') return true;
  }
  return false;
}
