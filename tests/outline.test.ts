import { describe, expect, it } from 'vitest';
import { loopArea, loopToPath, outlineLoops } from '../src/core/outline';
import { PIECE_KINDS, getOrientations } from '../src/core/geometry';

describe('outline: 外轮廓', () => {
  it('单格是 4 个角', function () {
    const loops = outlineLoops([0], 4);
    expect(loops.length).toBe(1);
    expect(loops[0].length).toBe(4);
    expect(loopArea(loops[0])).toBe(1);
  });

  it('横向两格是 6 个角', function () {
    // 4 宽的棋盘上放 (0,0) 和 (1,0)
    const loops = outlineLoops([0, 1], 4);
    expect(loops.length).toBe(1);
    expect(loops[0].length).toBe(6);
    expect(loopArea(loops[0])).toBe(2);
  });

  it('2×2 是 8 个角', function () {
    const loops = outlineLoops([0, 1, 4, 5], 4);
    expect(loops.length).toBe(1);
    expect(loops[0].length).toBe(8);
    expect(loopArea(loops[0])).toBe(4);
  });

  it('L 形的面积仍是 4', function () {
    // (0,0) (0,1) (0,2) (1,2)
    const loops = outlineLoops([0, 4, 8, 9], 4);
    expect(loops.length).toBe(1);
    expect(loopArea(loops[0])).toBe(4);
  });

  it('每种 Tetris 方块的每种朝向都只有一个闭环、面积为 4', function () {
    let checked = 0;
    for (const kind of PIECE_KINDS) {
      for (const ori of getOrientations(kind)) {
        const w = 8;
        const cells = ori.cells.map(function (c) {
          return c.y * w + c.x;
        });
        const loops = outlineLoops(cells, w);
        expect(loops.length, kind + ' ' + ori.w + 'x' + ori.h).toBe(1);
        expect(loopArea(loops[0]), kind).toBe(4);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('不相邻的两块会分成两个闭环', function () {
    const loops = outlineLoops([0, 1, 8, 9], 4);
    expect(loops.length).toBe(2);
    expect(loopArea(loops[0]) + loopArea(loops[1])).toBe(4);
  });

  it('空集合返回空', function () {
    expect(outlineLoops([], 4)).toEqual([]);
    expect(outlineLoops([0], 0)).toEqual([]);
  });

  it('能转成 SVG path', function () {
    const loops = outlineLoops([0], 2);
    const d = loopToPath(loops[0], 10, 5);
    expect(d).toBe('M 5.00 5.00 L 15.00 5.00 L 15.00 15.00 L 5.00 15.00 Z');
  });
});
