import { describe, expect, it } from 'vitest';
import { parseBoard } from '../src/core/board';
import { createPieceCounts } from '../src/core/geometry';
import { countComponents, hasError, validatePuzzle } from '../src/core/validate';
import { findPreset } from '../src/presets';

describe('validate', () => {
  it('十字谜题通过校验', () => {
    const preset = findPreset('cross-8x8');
    if (!preset) throw new Error('missing preset');
    const issues = validatePuzzle(parseBoard(preset.rows), createPieceCounts({ I: 1, L: 2, Lr: 1, Z: 2, Zr: 2, T: 4 }));
    expect(hasError(issues)).toBe(false);
    expect(issues.length).toBe(0);
  });

  it('格子数对不上时给出 cell-mismatch', () => {
    const board = parseBoard(['####', '####']);
    const counts = createPieceCounts({ O: 1 });
    const issues = validatePuzzle(board, counts);
    const codes = issues.map(function (issue) {
      return issue.code;
    });
    expect(codes.indexOf('cell-mismatch')).toBeGreaterThanOrEqual(0);
    expect(hasError(issues)).toBe(true);
  });

  it('空场地直接报错', () => {
    const issues = validatePuzzle(parseBoard(['  ', '  ']), createPieceCounts());
    expect(issues.length).toBe(1);
    expect(issues[0].code).toBe('empty-board');
  });

  it('负数数量判为错误', () => {
    const issues = validatePuzzle(parseBoard(['####', '####']), createPieceCounts({ O: -1 }));
    expect(hasError(issues)).toBe(true);
  });

  it('不连通场地给出 warn', () => {
    const board = parseBoard(['##.##']);
    expect(countComponents(board)).toBe(2);
    const issues = validatePuzzle(board, createPieceCounts({ O: 1 }));
    let warned = false;
    for (let i = 0; i < issues.length; i++) {
      if (issues[i].code === 'disconnected') warned = true;
    }
    expect(warned).toBe(true);
  });
});
