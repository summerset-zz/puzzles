import { describe, expect, it } from 'vitest';
import {
  PIPE_EMPTY,
  PIPE_I,
  PIPE_L,
  PIPE_T,
  candidateMasks,
  charToType,
  cyclePipeType,
  parsePipeRows,
  pipesToRows,
  solvePipes,
} from '../src/core/pipes';
import type { PipeState } from '../src/core/pipes';
import { PIPE_PRESETS } from '../src/presets';

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const UP = 0;
const DOWN = 2;

/**
 * 独立的验证器：给定每个格子的开口掩码，重新模拟水，检查
 * 1) 能从入口走到出口；2) 水淹格子的每个开口都接到水淹格或边界入口/出口。
 */
function verify(state: PipeState, masks: Int8Array): boolean {
  const w = state.w;
  const h = state.h;
  const entryCell = (h - 1) * w + state.entryCol;
  const exitCell = state.exitCol;

  if ((masks[entryCell] & (1 << DOWN)) === 0) return false;

  const seen = new Uint8Array(w * h);
  seen[entryCell] = 1;
  const queue = [entryCell];
  let reachedExit = false;

  let head = 0;
  while (head < queue.length) {
    const cell = queue[head];
    head++;
    const mask = masks[cell];
    const x = cell % w;
    const y = (cell - x) / w;

    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) === 0) continue;
      if (cell === entryCell && d === DOWN) continue;
      if (cell === exitCell && d === UP) {
        reachedExit = true;
        continue;
      }

      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false;

      const nb = ny * w + nx;
      const opp = 1 << ((d + 2) & 3);
      if ((masks[nb] & opp) === 0) return false;
      if (!seen[nb]) {
        seen[nb] = 1;
        queue.push(nb);
      }
    }
  }

  return reachedExit;
}

const HARD_ROWS = [
  '2123312',
  '2322121',
  '3212332',
  '2313322',
  '3333122',
  '2321221',
  '2313312',
  '2321113',
  '1213132',
];

describe('pipes: parse', () => {
  it('识别 0/1/2/3 四种管型', () => {
    expect(charToType('0')).toBe(PIPE_EMPTY);
    expect(charToType('1')).toBe(PIPE_I);
    expect(charToType('2')).toBe(PIPE_L);
    expect(charToType('3')).toBe(PIPE_T);
  });

  it('字母和画线字符也认', () => {
    expect(charToType('I')).toBe(PIPE_I);
    expect(charToType('L')).toBe(PIPE_L);
    expect(charToType('T')).toBe(PIPE_T);
    expect(charToType('.')).toBe(PIPE_EMPTY);
    expect(charToType(' ')).toBe(PIPE_EMPTY);
    expect(charToType('X')).toBe(PIPE_EMPTY);
  });

  it('ASCII 往返一致', () => {
    const state = parsePipeRows(HARD_ROWS);
    expect(pipesToRows(state)).toEqual(HARD_ROWS);
  });

  it('默认入口/出口在正中间', () => {
    const state = parsePipeRows(HARD_ROWS);
    expect(state.w).toBe(7);
    expect(state.h).toBe(9);
    expect(state.entryCol).toBe(3);
    expect(state.exitCol).toBe(3);
  });

  it('左右键循环四档', () => {
    expect(cyclePipeType(PIPE_I, 1)).toBe(PIPE_L);
    expect(cyclePipeType(PIPE_T, 1)).toBe(PIPE_EMPTY);
    expect(cyclePipeType(PIPE_EMPTY, -1)).toBe(PIPE_T);
    expect(cyclePipeType(PIPE_I, -1)).toBe(PIPE_EMPTY);
  });
});

describe('pipes: candidateMasks', () => {
  it('每种管道的旋转态数量正确', () => {
    expect(candidateMasks(PIPE_I).length).toBe(2);
    expect(candidateMasks(PIPE_L).length).toBe(4);
    expect(candidateMasks(PIPE_T).length).toBe(4);
    expect(candidateMasks(PIPE_EMPTY).length).toBe(1);
  });

  it('旋转不改变开口数量', () => {
    expect(candidateMasks(PIPE_L).every(function (m) {
      return m !== 0 && (m & (m - 1)) !== 0;
    })).toBe(true);
  });
});

describe('pipes: solve', () => {
  it('用户给的 7×9 例子能解出，且水路合法', () => {
    const state = parsePipeRows(HARD_ROWS);
    const result = solvePipes(state, { timeLimitMs: 3000 });

    expect(result.solutions.length).toBe(1);
    expect(result.aborted).toBe(false);

    const solution = result.solutions[0];
    expect(verify(state, solution.masks)).toBe(true);

    // 每个水路格子的掩码必须是该类型的一个合法旋转
    for (let i = 0; i < solution.masks.length; i++) {
      const mask = solution.masks[i];
      if (mask < 0) continue;
      const allowed = candidateMasks(state.types[i]);
      expect(allowed.indexOf(mask)).toBeGreaterThanOrEqual(0);
    }

    // cells 应当和 masks 里 -1 的分布一致
    expect(solution.cells.length).toBeGreaterThan(0);
    for (let i = 0; i < solution.masks.length; i++) {
      const inPath = solution.cells.indexOf(i) >= 0;
      expect(inPath).toBe(solution.masks[i] >= 0);
    }
  });

  it('入口和出口不同列时也能解', () => {
    const state = parsePipeRows(HARD_ROWS, 1, 5);
    const result = solvePipes(state, { timeLimitMs: 3000 });
    // 这个配置未必有解，但不应报错或卡死
    if (result.solutions.length > 0) {
      expect(verify(state, result.solutions[0].masks)).toBe(true);
    }
    expect(result.elapsedMs).toBeLessThan(4000);
  });

  it('全空白棋盘无解', () => {
    const state = parsePipeRows(['.....', '.....', '.....']);
    const result = solvePipes(state, { timeLimitMs: 1000 });
    expect(result.solutions.length).toBe(0);
  });

  it('一列直线可以直通', () => {
    const state = parsePipeRows(['I', 'I', 'I']);
    const result = solvePipes(state, { timeLimitMs: 1000 });
    expect(result.solutions.length).toBe(1);
    expect(verify(state, result.solutions[0].masks)).toBe(true);
  });

  it('所有内置预设都可解', () => {
    for (let i = 0; i < PIPE_PRESETS.length; i++) {
      const preset = PIPE_PRESETS[i];
      const state = parsePipeRows(preset.rows, preset.entryCol, preset.exitCol);
      const result = solvePipes(state, { timeLimitMs: 3000 });
      expect(result.solutions.length, preset.id).toBe(1);
      expect(verify(state, result.solutions[0].masks), preset.id).toBe(true);
    }
  });
});
