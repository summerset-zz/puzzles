import { describe, expect, it } from 'vitest';
import {
  cloneFlowerState,
  countFlowers,
  fillFlowerField,
  flowersToRows,
  hasFlowerError,
  parseFlowerRows,
  resizeFlowerState,
  solveFlowers,
  validateFlowerState,
} from '../src/core/flowers';
import type { FlowerSolution, FlowerState } from '../src/core/flowers';

/** 7×7，三条路径刚好铺满：1 占上三行蛇形，2 是中间一行，3 占下三行蛇形。 */
const SNAKE_ROWS = [
  '1######',
  '#######',
  '######1',
  '2#####2',
  '######3',
  '#######',
  '3######',
];

/** 用户实测会把旧实现卡死的 11×11 谜题（7 种颜色，缺 8 号）。 */
const HARD_ROWS = [
  '###########',
  '#41########',
  '2##########',
  '#######74##',
  '###########',
  '##2######5#',
  '########69#',
  '#####9#####',
  '###5#####6#',
  '###########',
  '7#########1',
];

/** 用户实战的 11×11（7 种颜色），旧求解器 2000 万节点都搜不出解。 */
const HARD_11_ROWS = [
  '##########L',
  '#DG########',
  '###########',
  '##K#####E##',
  '###########',
  '#B###A#####',
  '#A#########',
  '#B#########',
  '###########',
  'LDE########',
  'K#########G',
];

function endpointsOf(state: FlowerState): number[][] {
  const total = state.board.w * state.board.h;
  const ends: number[][] = [];
  for (let i = 0; i < total; i++) {
    if (!state.board.cells[i]) continue;
    const color = state.colors[i];
    if (color < 0) continue;
    while (ends.length <= color) ends.push([]);
    ends[color].push(i);
  }
  return ends;
}

function checkSolution(state: FlowerState, solution: FlowerSolution): void {
  const w = state.board.w;
  const total = state.board.w * state.board.h;
  const ends = endpointsOf(state);
  const used = new Int8Array(total);
  for (let i = 0; i < total; i++) used[i] = -1;

  expect(solution.paths.length).toBe(ends.length);

  for (let k = 0; k < solution.paths.length; k++) {
    const path = solution.paths[k];
    const start = path[0];
    const end = path[path.length - 1];
    const a = ends[k][0];
    const b = ends[k][1];
    const forwards = start === a && end === b;
    const backwards = start === b && end === a;
    expect(forwards || backwards, 'path ' + k + ' must join its own endpoints').toBe(true);

    for (let i = 0; i < path.length; i++) {
      const cell = path[i];
      expect(state.board.cells[cell], 'path must stay on the board').toBe(1);
      expect(used[cell], 'paths must not share cells').toBe(-1);
      used[cell] = k;

      if (i > 0) {
        const prev = path[i - 1];
        const dx = Math.abs((prev % w) - (cell % w));
        const dy = Math.abs(Math.floor(prev / w) - Math.floor(cell / w));
        expect(dx + dy, 'path must be 4-connected').toBe(1);
      }
    }
  }
}

describe('flowers: parse', () => {
  it('解析颜色与场地', () => {
    const state = parseFlowerRows(['1#2', '##1']);
    expect(state.board.playable).toBe(6);
    expect(countFlowers(state).slice(0, 2)).toEqual([2, 1]);
    expect(countFlowers(state).length).toBe(12);
  });

  it('ASCII 导出统一用字母', () => {
    const state = parseFlowerRows(SNAKE_ROWS);
    const exported = flowersToRows(state);
    expect(exported[0]).toBe('A######');
    expect(exported[3]).toBe('B#####B');
    // 再解析一轮结果不变
    expect(flowersToRows(parseFlowerRows(exported))).toEqual(exported);
  });

  it('字母也能当颜色', () => {
    const state = parseFlowerRows(['a#b', '#ab']);
    expect(countFlowers(state).slice(0, 2)).toEqual([2, 2]);
  });

  it('支持到 L（第 12 种颜色）', () => {
    const state = parseFlowerRows(['L##L', '####']);
    expect(countFlowers(state)[11]).toBe(2);
  });

  it('改尺寸时新格子默认可摆放', () => {
    const state = parseFlowerRows(['1#1', '###']);
    const bigger = resizeFlowerState(state, 5, 4, true);
    expect(bigger.board.playable).toBe(20);
    expect(countFlowers(bigger).slice(0, 1)).toEqual([2]);

    // 不带 fillNew 时新格子仍是场地外
    expect(resizeFlowerState(state, 5, 4).board.playable).toBe(6);
  });

  it('填满场地会把空缺改成可摆放，花不丢', () => {
    const state = parseFlowerRows(['1.1', '..#']);
    expect(state.board.playable).toBe(3);
    const filled = fillFlowerField(state);
    expect(filled.board.playable).toBe(6);
    expect(countFlowers(filled).slice(0, 1)).toEqual([2]);
  });
});

describe('flowers: validate', () => {
  it('三种颜色各两朵通过校验', () => {
    const state = parseFlowerRows(SNAKE_ROWS);
    expect(hasFlowerError(validateFlowerState(state))).toBe(false);
  });

  it('数量不对报错', () => {
    const state = parseFlowerRows(['1#1', '1##']);
    const issues = validateFlowerState(state);
    expect(hasFlowerError(issues)).toBe(true);
    expect(issues[0].code).toBe('flower-count');
  });

  it('没有花报错', () => {
    const state = parseFlowerRows(['###', '###']);
    const issues = validateFlowerState(state);
    expect(hasFlowerError(issues)).toBe(true);
    expect(issues[0].code).toBe('no-flowers');
  });
});

describe('flowers: solve', () => {
  it('蛇形 7×7 有解且路径合法', () => {
    const state = parseFlowerRows(SNAKE_ROWS);
    const result = solveFlowers(state, { limit: 1 });

    expect(result.solutions.length).toBe(1);
    expect(result.aborted).toBe(false);
    expect(result.elapsedMs).toBeLessThan(5000);
    checkSolution(state, result.solutions[0]);
  });

  it('要求填满时，解会覆盖所有空格', () => {
    const state = parseFlowerRows(SNAKE_ROWS);
    const result = solveFlowers(state, { limit: 1, fillAll: true });

    expect(result.solutions.length).toBe(1);
    checkSolution(state, result.solutions[0]);

    const solution = result.solutions[0];
    const covered = new Int8Array(state.board.w * state.board.h);
    for (let k = 0; k < solution.paths.length; k++) {
      for (let i = 0; i < solution.paths[k].length; i++) covered[solution.paths[k][i]] = 1;
    }
    for (let i = 0; i < covered.length; i++) {
      if (state.board.cells[i]) expect(covered[i]).toBe(1);
    }
  });

  it('clone 不影响原状态', () => {
    const state = parseFlowerRows(SNAKE_ROWS);
    const copy = cloneFlowerState(state);
    copy.colors[0] = -1;
    expect(state.colors[0]).toBe(0);
  });

  it('颜色编号可以不连续（只用 3 号色）', () => {
    const state = parseFlowerRows(['3##3', '####']);
    expect(hasFlowerError(validateFlowerState(state))).toBe(false);

    const result = solveFlowers(state, { limit: 1 });
    expect(result.solutions.length).toBe(1);

    const paths = result.solutions[0].paths;
    expect(paths.length).toBe(3);
    expect(paths[0].length).toBe(0);
    expect(paths[1].length).toBe(0);
    expect(paths[2].length).toBeGreaterThan(0);
    expect(paths[2][0]).toBe(0);
    expect(paths[2][paths[2].length - 1]).toBe(3);
  });

  it('确认无解时返回 complete，而不是「没算完」', () => {
    // 1 与 2 的两条路径必须交叉，否则连不上
    const state = parseFlowerRows(['1#2', '###', '2#1']);
    const result = solveFlowers(state, { limit: 1, timeLimitMs: 1000 });

    expect(result.solutions.length).toBe(0);
    expect(result.aborted).toBe(false);
    expect(result.complete).toBe(true);
  });

  it('11×11 实战谜题（7 色）必须解得出', () => {
    const state = parseFlowerRows(HARD_11_ROWS);
    expect(hasFlowerError(validateFlowerState(state))).toBe(false);

    const result = solveFlowers(state, { limit: 1, timeLimitMs: 2000 });
    expect(result.aborted).toBe(false);
    expect(result.solutions.length).toBe(1);
    expect(result.elapsedMs).toBeLessThan(1000);
    checkSolution(state, result.solutions[0]);
  });

  it('11×11 复杂谜题必须在时间预算内返回，不能卡死', () => {
    const state = parseFlowerRows(HARD_ROWS);
    expect(hasFlowerError(validateFlowerState(state))).toBe(false);

    const started = Date.now();
    const result = solveFlowers(state, { limit: 1, timeLimitMs: 1200 });
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3000);
    expect(result.nodes).toBeGreaterThan(0);
    expect(result.aborted || result.solutions.length > 0).toBe(true);
  });
});
