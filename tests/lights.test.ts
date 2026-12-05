import { describe, expect, it } from 'vitest';
import {
  cloneLightsState,
  countOn,
  isAllOff,
  lightsToRows,
  parseLightsRows,
  pressAt,
  resizeLightsState,
  solveLights,
} from '../src/core/lights';
import { LIGHTS_PRESETS, findLightsPreset } from '../src/presets';

function applySolution(state: ReturnType<typeof parseLightsRows>, presses: number[]): void {
  const next = cloneLightsState(state);
  for (let i = 0; i < presses.length; i++) pressAt(next, presses[i]);
  expect(isAllOff(next)).toBe(true);
  expect(countOn(next)).toBe(0);
}

describe('lights: parse', () => {
  it('解析灯态与墙', () => {
    const state = parseLightsRows(['*#.', '..#']);
    expect(state.board.w).toBe(3);
    expect(state.board.playable).toBe(3);
    expect(countOn(state)).toBe(1);
  });

  it('ASCII 往返一致', () => {
    const preset = findLightsPreset('rect-5x5');
    if (!preset) throw new Error('missing preset');
    const state = parseLightsRows(preset.rows);
    expect(lightsToRows(state)).toEqual(preset.rows);
  });

  it('Unicode 灯字符也识别为亮', () => {
    const state = parseLightsRows(['●○']);
    expect(countOn(state)).toBe(2);
  });
});

describe('lights: pressAt', () => {
  it('点击翻转自身与四邻，墙不受影响', () => {
    const state = parseLightsRows(['###', '###', '###']);
    pressAt(state, 4); // 中心
    const rows = lightsToRows(state);
    expect(rows).toEqual(['#*#', '***', '#*#']);

    pressAt(state, 4); // 再点一次复原
    expect(lightsToRows(state)).toEqual(['###', '###', '###']);
  });

  it('边缘格子不会越界', () => {
    const state = parseLightsRows(['##', '##']);
    pressAt(state, 0);
    expect(lightsToRows(state)).toEqual(['**', '*#']);
  });

  it('按到空缺格子上什么也不发生', () => {
    const state = parseLightsRows(['#.#', '***']);
    pressAt(state, 1); // 中间是空缺
    expect(lightsToRows(state)).toEqual(['#.#', '***']);
  });

  it('空缺格子不会被邻格翻转', () => {
    const state = parseLightsRows(['#.#', '***']);
    pressAt(state, 0);
    expect(lightsToRows(state)).toEqual(['*.#', '#**']);
  });
});

describe('lights: solve', () => {
  it('经典 5×5 全亮：有解，最少 15 步', () => {
    const preset = findLightsPreset('rect-5x5');
    if (!preset) throw new Error('missing preset');
    const state = parseLightsRows(preset.rows);

    const result = solveLights(state, { maxSolutions: 64 });
    expect(result.solutions.length).toBeGreaterThan(0);
    // 经典结论：5×5 全亮一共 4 个解，最短 15 步
    expect(result.totalSolutions).toBe(4);
    expect(result.complete).toBe(true);
    expect(result.solutions[0].length).toBe(15);

    for (let i = 0; i < result.solutions.length; i++) {
      applySolution(state, result.solutions[i]);
    }
  });

  it('解里没有重复格子，且都落在场地内', () => {
    const preset = findLightsPreset('rect-5x5');
    if (!preset) throw new Error('missing preset');
    const state = parseLightsRows(preset.rows);
    const result = solveLights(state, { maxSolutions: 8 });

    for (let i = 0; i < result.solutions.length; i++) {
      const presses = result.solutions[i];
      const seen: number[] = [];
      for (let k = 0; k < presses.length; k++) {
        expect(state.board.cells[presses[k]]).toBe(1);
        expect(seen.indexOf(presses[k])).toBe(-1);
        seen.push(presses[k]);
      }
    }
  });

  it('全灭场地不需要按任何格子', () => {
    const state = parseLightsRows(['###', '###', '###']);
    const result = solveLights(state);
    expect(result.solutions.length).toBeGreaterThan(0);
    expect(result.solutions[0].length).toBe(0);
  });

  it('所有内置预设都可解', () => {
    for (let i = 0; i < LIGHTS_PRESETS.length; i++) {
      const state = parseLightsRows(LIGHTS_PRESETS[i].rows);
      const result = solveLights(state, { maxSolutions: 8 });
      expect(result.solutions.length, LIGHTS_PRESETS[i].id).toBeGreaterThan(0);
      applySolution(state, result.solutions[0]);
    }
  });

  it('带空缺的场地：解里不会出现空缺格子', () => {
    const preset = findLightsPreset('notch-3x5');
    if (!preset) throw new Error('missing preset');
    const state = parseLightsRows(preset.rows);
    expect(state.board.playable).toBe(11);

    const result = solveLights(state, { maxSolutions: 8 });
    expect(result.solutions.length).toBeGreaterThan(0);
    for (let i = 0; i < result.solutions.length; i++) {
      const presses = result.solutions[i];
      for (let k = 0; k < presses.length; k++) {
        expect(state.board.cells[presses[k]]).toBe(1);
      }
    }
  });

  it('改尺寸时新格子默认算场地内', () => {
    const state = parseLightsRows(['#.#']);
    const bigger = resizeLightsState(state, 3, 2, true);
    expect(lightsToRows(bigger)).toEqual(['#.#', '###']);
    expect(bigger.board.playable).toBe(5);

    const smaller = resizeLightsState(state, 2, 1);
    expect(smaller.board.playable).toBe(1);
  });
});
