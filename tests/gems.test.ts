import { describe, expect, it } from 'vitest';
import {
  applyMove,
  baseToRows,
  createGemState,
  describeMove,
  gemsToRows,
  invertMove,
  isSolved,
  parseGemRows,
  replayMoves,
  resizeGemState,
  solveGems,
  validateGems,
} from '../src/core/gems';
import type { GemMove } from '../src/core/gems';
import { GEM_PRESETS } from '../src/presets';

const intro = GEM_PRESETS[0];

describe('gems: 解析与推法', () => {
  it('解析初始谜题', function () {
    const state = parseGemRows(intro.base, intro.gems);
    expect(state.w).toBe(4);
    expect(state.h).toBe(2);
    expect(baseToRows(state)).toEqual(['GYRB', 'GYRB']);
    expect(gemsToRows(state)).toEqual(['BYGB', 'RYGR']);
  });

  it('推行是循环移位', function () {
    const state = parseGemRows(['GYRB'], ['BYGB']);
    // 右推后首格是原来的末格
    const check = new Uint8Array(state.gems);
    applyMove(check, 4, 1, { axis: 'row', index: 0, dir: 1 });
    expect(check[0]).toBe(state.gems[3]);
    expect(check[1]).toBe(state.gems[0]);
    // 再左推回来
    applyMove(check, 4, 1, { axis: 'row', index: 0, dir: -1 });
    expect(Array.from(check)).toEqual(Array.from(state.gems));
  });

  it('推列是循环移位', function () {
    const state = parseGemRows(['GG', 'YY', 'RR'], ['GY', 'YR', 'RG']);
    const gems = new Uint8Array(state.gems);
    applyMove(gems, 2, 3, { axis: 'col', index: 0, dir: 1 });
    expect(gems[0]).toBe(state.gems[4]);
    expect(gems[2]).toBe(state.gems[0]);
    applyMove(gems, 2, 3, invertMove({ axis: 'col', index: 0, dir: 1 }));
    expect(Array.from(gems)).toEqual(Array.from(state.gems));
  });

  it('步骤文字可读', function () {
    expect(describeMove({ axis: 'row', index: 1, dir: 1 })).toBe('第 2 行向右推');
    expect(describeMove({ axis: 'col', index: 2, dir: -1 })).toBe('第 3 列向上推');
  });

  it('改变尺寸保留左上角内容', function () {
    const state = parseGemRows(['GYRB', 'GYRB'], ['BYGB', 'RYGR']);
    const bigger = resizeGemState(state, 6, 3);
    expect(bigger.w).toBe(6);
    expect(bigger.h).toBe(3);
    expect(bigger.gems[0]).toBe(state.gems[0]);
    // (1,3) 在新旧坐标系里的下标
    expect(bigger.gems[6 * 1 + 3]).toBe(state.gems[4 * 1 + 3]);
    // 新增的格子是默认色
    expect(bigger.gems[5]).toBe(0);
    expect(bigger.base[2 * 6 + 5]).toBe(0);

    const smaller = resizeGemState(state, 2, 1);
    expect(baseToRows(smaller)).toEqual(['GY']);
    expect(gemsToRows(smaller)).toEqual(['BY']);
  });

  it('数量不匹配能被查出来', function () {
    const fresh = createGemState(3, 3);
    expect(validateGems(fresh)).toEqual([]);

    const bad = parseGemRows(['GYRB', 'GYRB'], ['GYGB', 'RRRR']);
    const issues = validateGems(bad);
    expect(issues[0].code).toBe('count-mismatch');
    expect(issues[0].message).toContain('红');
  });
});

describe('gems: 求解', () => {
  it('符合题面（各色数量一致）', function () {
    const state = parseGemRows(intro.base, intro.gems);
    expect(validateGems(state)).toEqual([]);
  });

  it('已经摆好时是 0 步', function () {
    const state = parseGemRows(['GYRB'], ['GYRB']);
    expect(isSolved(state)).toBe(true);
    const result = solveGems(state);
    expect(result.solution).not.toBeNull();
    expect(result.solution!.moves.length).toBe(0);
  });

  it('算出初始谜题的解法', function () {
    const state = parseGemRows(intro.base, intro.gems);
    expect(isSolved(state)).toBe(false);
    const result = solveGems(state, { maxNodes: 400000, timeLimitMs: 5000 });
    const solution = result.solution;
    if (!solution) throw new Error('没有解（aborted=' + result.aborted + '）');

    // 走完之后确实满足目标
    const last = solution.boards[solution.boards.length - 1];
    for (let i = 0; i < state.base.length; i++) {
      expect(last[i]).toBe(state.base[i]);
    }

    // 重现一遍应与求解器给出的棋盘一致
    const replay = replayMoves(state, solution.moves);
    expect(replay.length).toBe(solution.boards.length);
    for (let s = 0; s < replay.length; s++) {
      expect(Array.from(replay[s])).toEqual(Array.from(solution.boards[s]));
    }
  });

  it('每一步都是合法推法（行/列号在范围内）', function () {
    const state = parseGemRows(intro.base, intro.gems);
    const result = solveGems(state);
    if (!result.solution) throw new Error('没有解');
    for (const move of result.solution.moves) {
      if (move.axis === 'row') {
        expect(move.index).toBeGreaterThanOrEqual(0);
        expect(move.index).toBeLessThan(state.h);
      } else {
        expect(move.index).toBeGreaterThanOrEqual(0);
        expect(move.index).toBeLessThan(state.w);
      }
    }
  });

  it('数量对但摆法不可能时报告无解', function () {
    // 2×1：两格颜色互换，推列就是交换 → 其实一步可解，这里改成 1×3 的错位
    // 1 行 3 列只能整体循环 → 颜色序列为 RGB，底座为 RBG，转一次 G R B，转两次 B G R，永远对不上
    const state = parseGemRows(['RGB'], ['RBG']);
    const result = solveGems(state);
    expect(result.aborted).toBe(false);
    expect(result.solution).toBeNull();
  });
});

describe('gems: 预设', () => {
  it('预设本身都是合法的', function () {
    for (const preset of GEM_PRESETS) {
      const state = parseGemRows(preset.base, preset.gems);
      expect(validateGems(state)).toEqual([]);
    }
  });

  it('每个预设都有解', function () {
    for (const preset of GEM_PRESETS) {
      const state = parseGemRows(preset.base, preset.gems);
      const result = solveGems(state, { maxNodes: 800000, timeLimitMs: 8000 });
      expect(result.solution, preset.id).not.toBeNull();
      if (result.solution) {
        const last = result.solution.boards[result.solution.boards.length - 1];
        expect(isSolved({ w: state.w, h: state.h, base: state.base, gems: last })).toBe(true);
      }
    }
  });
});

describe('gems: 无意义推法', () => {
  it('两格的行 / 列只保留一种推法', function () {
    const col = parseGemRows(['G', 'W'], ['W', 'G']);
    const rc = solveGems(col);
    expect(rc.solution).not.toBeNull();
    expect(rc.solution!.moves).toEqual<GemMove[]>([{ axis: 'col', index: 0, dir: -1 }]);

    const row = parseGemRows(['GY'], ['YG']);
    const rr = solveGems(row);
    expect(rr.solution).not.toBeNull();
    expect(rr.solution!.moves).toEqual<GemMove[]>([{ axis: 'row', index: 0, dir: 1 }]);
  });
});
