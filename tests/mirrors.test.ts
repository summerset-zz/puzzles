import { describe, expect, it } from 'vitest';
import {
  CELL_MIRROR,
  CELL_WALL,
  DIR_E,
  DIR_N,
  DIR_S,
  DIR_W,
  ORI_BACK,
  ORI_HORZ,
  ORI_SLASH,
  ORI_VERT,
  beamCellSet,
  candidates,
  createMirrorState,
  cycleCell,
  edgeCell,
  interact,
  mirrorsToRows,
  nextOrient,
  orientChar,
  parseMirrorRows,
  resizeMirrorState,
  solveMirrors,
  validateMirrors,
} from '../src/core/mirrors';
import { MIRROR_PRESETS } from '../src/presets';

const intro = MIRROR_PRESETS[0];

function preset(): ReturnType<typeof parseMirrorRows> {
  return parseMirrorRows(intro.rows, intro.entrySide, intro.entryIndex, intro.exitSide, intro.exitIndex);
}

describe('mirrors: 镜子规则', () => {
  it('对角线反射', function () {
    // ╲：上↔左，右↔下
    expect(interact(ORI_BACK, DIR_E).dir).toBe(DIR_S);
    expect(interact(ORI_BACK, DIR_S).dir).toBe(DIR_E);
    expect(interact(ORI_BACK, DIR_N).dir).toBe(DIR_W);
    expect(interact(ORI_BACK, DIR_W).dir).toBe(DIR_N);
    // ╱：右↔上，下↔左
    expect(interact(ORI_SLASH, DIR_E).dir).toBe(DIR_N);
    expect(interact(ORI_SLASH, DIR_N).dir).toBe(DIR_E);
    expect(interact(ORI_SLASH, DIR_S).dir).toBe(DIR_W);
    expect(interact(ORI_SLASH, DIR_W).dir).toBe(DIR_S);
  });

  it('垂直于光线时透过', function () {
    expect(interact(ORI_VERT, DIR_E)).toEqual({ kind: 'pass', dir: DIR_E });
    expect(interact(ORI_VERT, DIR_W)).toEqual({ kind: 'pass', dir: DIR_W });
    expect(interact(ORI_HORZ, DIR_N)).toEqual({ kind: 'pass', dir: DIR_N });
    expect(interact(ORI_HORZ, DIR_S)).toEqual({ kind: 'pass', dir: DIR_S });
  });

  it('平行于光线时挡住', function () {
    expect(interact(ORI_VERT, DIR_N).kind).toBe('block');
    expect(interact(ORI_VERT, DIR_S).kind).toBe('block');
    expect(interact(ORI_HORZ, DIR_E).kind).toBe('block');
    expect(interact(ORI_HORZ, DIR_W).kind).toBe('block');
  });

  it('每种入射方向都有三条不同的出路，且朝向互不相同', function () {
    for (let dir = 0; dir < 4; dir++) {
      const list = candidates(dir);
      expect(new Set(list).size).toBe(3);
      for (const ori of list) {
        expect(interact(ori, dir).kind).not.toBe('block');
      }
      const outs = new Set(list.map((ori) => interact(ori, dir).dir));
      expect(outs.size).toBe(3);
    }
  });

  it('旋转 45° 会换一种朝向', function () {
    expect(nextOrient(ORI_BACK)).toBe(ORI_VERT);
    expect(nextOrient(ORI_VERT)).toBe(ORI_SLASH);
    expect(nextOrient(ORI_SLASH)).toBe(ORI_HORZ);
    expect(nextOrient(ORI_HORZ)).toBe(ORI_BACK);
    expect(orientChar(ORI_BACK)).toBe('╲');
    expect(orientChar(ORI_HORZ)).toBe('─');
  });
});

describe('mirrors: 盘面', () => {
  it('解析初始谜题', function () {
    const state = preset();
    expect(state.w).toBe(7);
    expect(state.h).toBe(7);
    expect(mirrorsToRows(state)[0]).toBe('MMW-M-M');
    expect(mirrorsToRows(state)[6]).toBe('M-M--MM');
    expect(state.entryIndex).toBe(4);
    expect(state.exitIndex).toBe(1);
    expect(state.cells.filter((v) => v === CELL_MIRROR).length).toBe(17);
    expect(state.cells.filter((v) => v === CELL_WALL).length).toBe(5);
  });

  it('入口/出口落在正确的格子上', function () {
    const state = preset();
    const entry = edgeCell(state.w, state.h, state.entrySide, state.entryIndex, false);
    expect([entry.x, entry.y, entry.dir]).toEqual([4, 6, DIR_N]);
    const exit = edgeCell(state.w, state.h, state.exitSide, state.exitIndex, true);
    expect([exit.x, exit.y, exit.dir]).toEqual([1, 0, DIR_N]);
  });

  it('点格子循环：空 → 墙 → 镜 → 空', function () {
    const cells = new Uint8Array(1);
    expect(cells[0]).toBe(0);
    cycleCell(cells, 0);
    expect(cells[0]).toBe(CELL_WALL);
    cycleCell(cells, 0);
    expect(cells[0]).toBe(CELL_MIRROR);
    cycleCell(cells, 0);
    expect(cells[0]).toBe(0);
  });

  it('改尺寸保留左上角内容并夹住入口列', function () {
    const state = preset();
    const smaller = resizeMirrorState(state, 3, 3);
    expect(smaller.w).toBe(3);
    expect(mirrorsToRows(smaller)[0]).toBe('MMW');
    expect(smaller.entryIndex).toBe(2);
    expect(smaller.exitIndex).toBe(1);

    const blank = createMirrorState(4, 4);
    expect(blank.entryIndex).toBe(2);
    expect(blank.exitIndex).toBe(2);
  });

  it('入口 / 出口是墙时给出提示', function () {
    const state = parseMirrorRows(['----', '----', '----', '--W-'], 'bottom', 2, 'top', 0);
    const codes = validateMirrors(state).map((i) => i.code);
    expect(codes).toContain('entry-wall');

    const state2 = parseMirrorRows(['-W--', '----'], 'bottom', 0, 'top', 1);
    expect(validateMirrors(state2).map((i) => i.code)).toContain('exit-wall');
  });
});

describe('mirrors: 求解', () => {
  it('一面镜子就够的小例子', function () {
    // 光从底边中间往上，用一面 ╱ 把它拐向右边，从右边中间射出
    const state = parseMirrorRows(['----', '-M--', '----'], 'bottom', 1, 'right', 1);
    const result = solveMirrors(state);
    expect(result.solution).not.toBeNull();
    expect(result.solution!.usedMirrors).toBe(1);
    expect(result.solution!.orient[1 * 4 + 1]).toBe(ORI_SLASH);
    // (1,2) → (2,1) → (3,1) → 射出
    expect(beamCellSet(result.solution!).length).toBe(4);
  });

  it('光路上直穿的镜子也算用到', function () {
    // 出口那格摆一面 ─（垂直于竖直光线就透过）
    const state = parseMirrorRows(['-M-', '---', '---'], 'bottom', 1, 'top', 1);
    const result = solveMirrors(state);
    expect(result.solution).not.toBeNull();
    expect(result.solution!.orient[0 * 3 + 1]).toBe(ORI_HORZ);
    expect(result.solution!.usedMirrors).toBe(1);
  });

  it('挡路的墙让谜题无解', function () {
    const state = parseMirrorRows(['--W--', '-----', '-----'], 'bottom', 2, 'top', 2);
    const result = solveMirrors(state);
    expect(result.aborted).toBe(false);
    expect(result.solution).toBeNull();
  });

  it('入口与出口不在一条直线上时能绕过去', function () {
    // 6×5：两面镜子把光从底边第 1 格兜到顶边第 4 格
    const rows = ['------', '-W----', 'M--M--', '-W----', '------'];
    const state = parseMirrorRows(rows, 'bottom', 0, 'top', 3);
    const result = solveMirrors(state);
    expect(result.solution).not.toBeNull();
    if (!result.solution) return;
    expect(result.solution.usedMirrors).toBe(2);
    const last = result.solution.beam[result.solution.beam.length - 1];
    expect(last).toBe(0 * 6 + 3);
  });

  it('初始 7×7 谜题有解', function () {
    const state = preset();
    const result = solveMirrors(state, { maxNodes: 2000000, timeLimitMs: 5000 });
    const solution = result.solution;
    expect(solution, 'aborted=' + result.aborted).not.toBeNull();
    if (!solution) return;

    // 光路最后落在出口格上
    const exit = edgeCell(7, 7, 'top', 1, true);
    const last = solution.beam[solution.beam.length - 1];
    expect(Math.floor(last / 7)).toBe(exit.y);
    expect(last % 7).toBe(exit.x);

    // 路过的反光镜都定了朝向
    for (const index of solution.beam) {
      if (state.cells[index] === CELL_MIRROR) {
        expect(solution.orient[index]).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('mirrors: 预设', function () {
  it('每个预设都有解', function () {
    for (const item of MIRROR_PRESETS) {
      const state = parseMirrorRows(item.rows, item.entrySide, item.entryIndex, item.exitSide, item.exitIndex);
      expect(validateMirrors(state), item.id).toEqual([]);
      const result = solveMirrors(state, { maxNodes: 3000000, timeLimitMs: 8000 });
      expect(result.solution, item.id + ' aborted=' + result.aborted).not.toBeNull();
    }
  });
});
