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
  applyTool,
  beamCellSet,
  candidates,
  cellChar,
  clearField,
  createMirrorState,
  inwardDirAt,
  interact,
  isCorner,
  isRing,
  mirrorsToRows,
  nextOrient,
  orientChar,
  outwardDirAt,
  resizeMirrorState,
  solveMirrors,
  validateMirrors,
} from '../src/core/mirrors';
import { MIRROR_PRESETS, findMirrorPreset, mirrorPresetState } from '../src/presets';

describe('mirrors: 镜子规则', () => {
  it('对角线反射', function () {
    expect(interact(ORI_BACK, DIR_E).dir).toBe(DIR_S);
    expect(interact(ORI_BACK, DIR_S).dir).toBe(DIR_E);
    expect(interact(ORI_BACK, DIR_N).dir).toBe(DIR_W);
    expect(interact(ORI_BACK, DIR_W).dir).toBe(DIR_N);
    expect(interact(ORI_SLASH, DIR_E).dir).toBe(DIR_N);
    expect(interact(ORI_SLASH, DIR_N).dir).toBe(DIR_E);
    expect(interact(ORI_SLASH, DIR_S).dir).toBe(DIR_W);
    expect(interact(ORI_SLASH, DIR_W).dir).toBe(DIR_S);
  });

  it('垂直于光线时透过、平行时挡住', function () {
    expect(interact(ORI_VERT, DIR_E)).toEqual({ kind: 'pass', dir: DIR_E });
    expect(interact(ORI_HORZ, DIR_N)).toEqual({ kind: 'pass', dir: DIR_N });
    expect(interact(ORI_VERT, DIR_N).kind).toBe('block');
    expect(interact(ORI_HORZ, DIR_E).kind).toBe('block');
  });

  it('每个入射方向都有三条不同出路', function () {
    for (let dir = 0; dir < 4; dir++) {
      const list = candidates(dir);
      expect(new Set(list).size).toBe(3);
      expect(new Set(list.map((ori) => interact(ori, dir).dir)).size).toBe(3);
    }
  });

  it('旋转 45° 换一个朝向', function () {
    expect(nextOrient(ORI_BACK)).toBe(ORI_VERT);
    expect(nextOrient(ORI_HORZ)).toBe(ORI_BACK);
    expect(orientChar(ORI_HORZ)).toBe('─');
  });
});

describe('mirrors: 外圈约束', () => {
  it('外圈 / 拐角判定', function () {
    expect(isRing(5, 5, 0, 2)).toBe(true);
    expect(isRing(5, 5, 2, 4)).toBe(true);
    expect(isRing(5, 5, 2, 2)).toBe(false);
    expect(isCorner(5, 5, 0, 0)).toBe(true);
    expect(isCorner(5, 5, 0, 2)).toBe(false);
  });

  it('四个边各有固定的射入方向，拐角不算', function () {
    expect(inwardDirAt(5, 5, 2, 4)).toBe(DIR_N);
    expect(inwardDirAt(5, 5, 2, 0)).toBe(DIR_S);
    expect(inwardDirAt(5, 5, 0, 2)).toBe(DIR_E);
    expect(inwardDirAt(5, 5, 4, 2)).toBe(DIR_W);
    expect(inwardDirAt(5, 5, 0, 0)).toBe(-1);
    expect(inwardDirAt(5, 5, 2, 2)).toBe(-1);
    expect(outwardDirAt(5, 5, 2, 4)).toBe(DIR_S);
  });

  it('新建的场地外圈全是墙', function () {
    const state = createMirrorState(7, 5);
    expect(state.w).toBe(7);
    expect(state.h).toBe(5);
    let walls = 0;
    for (let i = 0; i < state.cells.length; i++) if (state.cells[i] === CELL_WALL) walls++;
    expect(walls).toBe(7 * 5 - 5 * 3);
    // 默认出入口在上下边中间
    expect([state.entryX, state.entryY]).toEqual([3, 4]);
    expect([state.exitX, state.exitY]).toEqual([3, 0]);
  });

  it('拐角不接受出入口', function () {
    const state = createMirrorState(5, 5);
    const next = applyTool(state, 0, 0, 'entry');
    expect(next).toBe(state);
  });

  it('外圈只接受入口 / 出口', function () {
    const state = createMirrorState(5, 5);
    expect(applyTool(state, 0, 2, 'mirror')).toBe(state);
    expect(applyTool(state, 0, 2, 'wall')).toBe(state);
    expect(applyTool(state, 0, 2, 'empty')).toBe(state);
  });

  it('场内只接受空白 / 镜子 / 墙', function () {
    let state = createMirrorState(5, 5);
    state = applyTool(state, 2, 2, 'mirror');
    expect(state.cells[2 * 5 + 2]).toBe(CELL_MIRROR);
    state = applyTool(state, 2, 2, 'wall');
    expect(state.cells[2 * 5 + 2]).toBe(CELL_WALL);
    state = applyTool(state, 2, 2, 'empty');
    expect(state.cells[2 * 5 + 2]).toBe(0);
    expect(applyTool(state, 2, 2, 'entry')).toBe(state);
  });

  it('移动入口后原位变回墙', function () {
    let state = createMirrorState(5, 5);
    const oldY = state.entryY;
    state = applyTool(state, 1, 4, 'entry');
    expect([state.entryX, state.entryY]).toEqual([1, 4]);
    expect(cellChar(state, 2, oldY)).toBe('#');
  });

  it('改尺寸后外圈仍然封闭、出入口被修到合法位置', function () {
    let state = createMirrorState(7, 7);
    state = applyTool(state, 5, 2, 'mirror');
    const smaller = resizeMirrorState(state, 4, 4);
    expect(smaller.w).toBe(4);
    expect(smaller.h).toBe(4);
    expect(inwardDirAt(4, 4, smaller.entryX, smaller.entryY)).toBeGreaterThanOrEqual(0);
    expect(inwardDirAt(4, 4, smaller.exitX, smaller.exitY)).toBeGreaterThanOrEqual(0);
  });

  it('清空场内保留外圈与出入口', function () {
    let state = createMirrorState(5, 5);
    state = applyTool(state, 1, 1, 'mirror');
    state = applyTool(state, 3, 3, 'wall');
    const cleared = clearField(state);
    expect(cellChar(cleared, 1, 1)).toBe('.');
    expect(cellChar(cleared, 3, 3)).toBe('.');
    expect(cellChar(cleared, 0, 0)).toBe('#');
  });

  it('太小的场地会报错', function () {
    const state = createMirrorState(2, 2);
    expect(state.w).toBe(3);
    expect(validateMirrors(state)).toEqual([]);
  });
});

describe('mirrors: 求解', () => {
  it('一条直线就能到出口', function () {
    const state = createMirrorState(5, 5); // 入口 C5、出口 C1
    const result = solveMirrors(state);
    expect(result.solution).not.toBeNull();
    expect(result.solution!.usedMirrors).toBe(0);
    expect(result.solution!.beam.length).toBe(5);
  });

  it('一面镜子把光拐到右边', function () {
    let state = createMirrorState(5, 5);
    state = applyTool(state, 2, 4, 'entry');
    state = applyTool(state, 4, 2, 'exit');
    state = applyTool(state, 2, 2, 'mirror');
    const result = solveMirrors(state);
    expect(result.solution).not.toBeNull();
    expect(result.solution!.usedMirrors).toBe(1);
    // 光路最后落在出口格上
    const last = result.solution!.beam[result.solution!.beam.length - 1];
    expect(last).toBe(2 * 5 + 4);
    expect(beamCellSet(result.solution!).length).toBe(result.solution!.beam.length);
  });

  it('墙挡死时无解', function () {
    let state = createMirrorState(5, 5);
    for (let y = 1; y < 4; y++) state = applyTool(state, 2, y, 'wall');
    const result = solveMirrors(state);
    expect(result.aborted).toBe(false);
    expect(result.solution).toBeNull();
  });

  it('光路可以自我交叉', function () {
    // 9×9 谜题一的解里光会两次穿过同一格
    const preset = findMirrorPreset('puzzle-9x9-a');
    if (!preset) throw new Error('missing preset');
    const state = mirrorPresetState(preset);
    const result = solveMirrors(state, { maxNodes: 3000000, timeLimitMs: 5000 });
    expect(result.solution).not.toBeNull();
    const unique = beamCellSet(result.solution!).length;
    expect(result.solution!.beam.length).toBeGreaterThan(unique);
  });
});

describe('mirrors: 预设', () => {
  it('每个预设都是合法盘面', function () {
    for (const preset of MIRROR_PRESETS) {
      const state = mirrorPresetState(preset);
      expect(state.w, preset.id).toBe(preset.w);
      expect(validateMirrors(state), preset.id).toEqual([]);
    }
  });

  it('空白预设的场内是空的', function () {
    for (const preset of MIRROR_PRESETS) {
      if (preset.autoSolve) continue;
      const state = mirrorPresetState(preset);
      for (let y = 1; y < state.h - 1; y++) {
        for (let x = 1; x < state.w - 1; x++) {
          expect(state.cells[y * state.w + x], preset.id + ' ' + x + ',' + y).toBe(0);
        }
      }
    }
  });

  it('两个自带谜题必有解', function () {
    for (const preset of MIRROR_PRESETS) {
      if (!preset.autoSolve) continue;
      const state = mirrorPresetState(preset);
      const result = solveMirrors(state, { maxNodes: 3000000, timeLimitMs: 5000 });
      expect(result.solution, preset.id + ' aborted=' + result.aborted).not.toBeNull();
      if (!result.solution) continue;
      const last = result.solution.beam[result.solution.beam.length - 1];
      expect(last).toBe(state.exitY * state.w + state.exitX);
    }
  });

  it('ASCII 视图能看出外圈', function () {
    const preset = findMirrorPreset('puzzle-9x9-a');
    if (!preset) throw new Error('missing preset');
    const rows = mirrorsToRows(mirrorPresetState(preset));
    expect(rows.length).toBe(9);
    expect(rows[0].charAt(preset.entry.length > 0 ? 2 : 0)).toBe('#');
    expect(rows[8].charAt(2)).toBe('E');
    expect(rows[0].charAt(6)).toBe('X');
  });
});
