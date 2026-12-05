import { describe, expect, it } from 'vitest';
import { parseBoard } from '../src/core/board';
import { createPieceCounts } from '../src/core/geometry';
import { solve } from '../src/core/solver';
import { findPreset } from '../src/presets';

/** 十字谜题用的那副方块。 */
const CROSS_COUNTS = createPieceCounts({ I: 1, L: 2, Lr: 1, Z: 2, Zr: 2, T: 4 });

/**
 * 校验一个解：每格恰好覆盖一次，且每块形状合法。
 */
function checkSolution(board: ReturnType<typeof parseBoard>, solution: { kind: string; cells: number[] }[]): void {
  const used = new Uint8Array(board.w * board.h);
  for (let i = 0; i < solution.length; i++) {
    expect(solution[i].cells.length).toBe(4);
    for (let k = 0; k < solution[i].cells.length; k++) {
      used[solution[i].cells[k]] += 1;
    }
  }
  for (let i = 0; i < used.length; i++) {
    if (board.cells[i]) {
      expect(used[i]).toBe(1);
    } else {
      expect(used[i]).toBe(0);
    }
  }
}

describe('solver', () => {
  it('十字谜题（12 块 / 48 格）能求出解', () => {
    const preset = findPreset('cross-8x8');
    if (!preset) throw new Error('missing preset');
    const board = parseBoard(preset.rows);

    const result = solve(board, CROSS_COUNTS, { limit: 1 });

    expect(result.solutions.length).toBe(1);
    expect(result.stats.aborted).toBe(false);
    expect(result.stats.elapsedMs).toBeLessThan(3000);

    checkSolution(board, result.solutions[0]);

    const kinds: { [key: string]: number } = {};
    for (let i = 0; i < result.solutions[0].length; i++) {
      const kind = result.solutions[0][i].kind;
      kinds[kind] = (kinds[kind] || 0) + 1;
    }
    expect(kinds).toEqual({ I: 1, T: 4, L: 2, Lr: 1, Z: 2, Zr: 2 });
  });

  it('能连续给出多个不同的解', () => {
    const preset = findPreset('cross-8x8');
    if (!preset) throw new Error('missing preset');
    const board = parseBoard(preset.rows);

    const result = solve(board, CROSS_COUNTS, { limit: 5 });
    expect(result.solutions.length).toBe(5);

    const keys: string[] = [];
    for (let i = 0; i < result.solutions.length; i++) {
      checkSolution(board, result.solutions[i]);
      let key = '';
      for (let k = 0; k < result.solutions[i].length; k++) {
        key += result.solutions[i][k].kind + '@' + result.solutions[i][k].x + ',' + result.solutions[i][k].y + ';';
      }
      keys.push(key);
    }
    const unique: string[] = [];
    for (let i = 0; i < keys.length; i++) {
      if (unique.indexOf(keys[i]) < 0) unique.push(keys[i]);
    }
    expect(unique.length).toBe(keys.length);
  });

  it('格子数对不上时无解', () => {
    const board = parseBoard(['####', '####']);
    const result = solve(board, createPieceCounts({ O: 1 }), { limit: 1 });
    expect(result.solutions.length).toBe(0);
  });

  it('4×4 正方形可解', () => {
    const board = parseBoard(['####', '####', '####', '####']);
    const result = solve(board, createPieceCounts({ L: 2, Lr: 2 }), { limit: 1 });
    expect(result.solutions.length).toBe(1);
    checkSolution(board, result.solutions[0]);
  });

  it('onSolution 返回 false 可提前中止', () => {
    const preset = findPreset('cross-8x8');
    if (!preset) throw new Error('missing preset');
    const board = parseBoard(preset.rows);

    let calls = 0;
    const result = solve(board, CROSS_COUNTS, {
      limit: 0,
      onSolution: function (): boolean {
        calls++;
        return false;
      },
    });
    expect(calls).toBe(1);
    expect(result.solutions.length).toBe(1);
  });
});
