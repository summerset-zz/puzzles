import { describe, expect, it } from 'vitest';
import { boardToRows, parseBoard, resizeBoard } from '../src/core/board';
import { PRESETS, findPreset } from '../src/presets';

describe('board', () => {
  it('十字形场地有 48 格', () => {
    const preset = findPreset('cross-8x8');
    expect(preset).not.toBeNull();
    if (!preset) return;

    const board = parseBoard(preset.rows);
    expect(board.w).toBe(8);
    expect(board.h).toBe(8);
    expect(board.playable).toBe(48);
  });

  it('十字形四臂位置正确', () => {
    const preset = findPreset('cross-8x8');
    if (!preset) return;
    const board = parseBoard(preset.rows);

    // 中心 4×4 在场地内
    expect(board.cells[4 * 8 + 4]).toBe(1);
    // 上臂 / 左臂 / 右臂 各占一格
    expect(board.cells[0 * 8 + 4]).toBe(1);
    expect(board.cells[4 * 8 + 1]).toBe(1);
    expect(board.cells[4 * 8 + 6]).toBe(1);
    // 四个腋下的角不在场地内
    expect(board.cells[1 * 8 + 1]).toBe(0);
    expect(board.cells[1 * 8 + 6]).toBe(0);
    expect(board.cells[6 * 8 + 1]).toBe(0);
    expect(board.cells[6 * 8 + 6]).toBe(0);
  });

  it('ASCII 往返保持一致', () => {
    const preset = PRESETS[0];
    const board = parseBoard(preset.rows);
    expect(boardToRows(board)).toEqual(preset.rows);
  });

  it('空格、点、下划线都算空白', () => {
    const board = parseBoard(['## .', '  #_']);
    expect(board.playable).toBe(3);
  });

  it('Unicode 方块字符也算实心', () => {
    const board = parseBoard(['☐☐', '  ']);
    expect(board.playable).toBe(2);
    expect(board.w).toBe(2);
  });

  it('行长度不齐时按最长行补齐', () => {
    const board = parseBoard(['####', '##']);
    expect(board.w).toBe(4);
    expect(board.playable).toBe(6);
  });

  it('resize 保留左上角内容', () => {
    const board = parseBoard(['##', '##']);
    const bigger = resizeBoard(board, 4, 4);
    expect(bigger.playable).toBe(4);
    expect(bigger.cells[0]).toBe(1);
    expect(bigger.cells[3]).toBe(0);

    const smaller = resizeBoard(board, 1, 1);
    expect(smaller.playable).toBe(1);
    expect(smaller.w).toBe(1);
  });
});
