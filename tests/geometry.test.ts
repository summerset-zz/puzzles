import { describe, expect, it } from 'vitest';
import {
  PIECE_KINDS,
  countCells,
  countPieces,
  createPieceCounts,
  getOrientations,
} from '../src/core/geometry';

describe('geometry', () => {
  it('每种方块的每个旋转态都正好 4 格', () => {
    for (let i = 0; i < PIECE_KINDS.length; i++) {
      const orientations = getOrientations(PIECE_KINDS[i]);
      expect(orientations.length).toBeGreaterThan(0);
      for (let j = 0; j < orientations.length; j++) {
        expect(orientations[j].cells.length).toBe(4);
      }
    }
  });

  it('旋转态数量与标准 Tetris 一致', () => {
    expect(getOrientations('I').length).toBe(2);
    expect(getOrientations('O').length).toBe(1);
    expect(getOrientations('T').length).toBe(4);
    expect(getOrientations('L').length).toBe(4);
    expect(getOrientations('Lr').length).toBe(4);
    expect(getOrientations('Z').length).toBe(2);
    expect(getOrientations('Zr').length).toBe(2);
  });

  it('旋转态都已归一化（最小坐标为 0）', () => {
    for (let i = 0; i < PIECE_KINDS.length; i++) {
      const orientations = getOrientations(PIECE_KINDS[i]);
      for (let j = 0; j < orientations.length; j++) {
        const cells = orientations[j].cells;
        let minX = cells[0].x;
        let minY = cells[0].y;
        for (let k = 1; k < cells.length; k++) {
          if (cells[k].x < minX) minX = cells[k].x;
          if (cells[k].y < minY) minY = cells[k].y;
        }
        expect(minX).toBe(0);
        expect(minY).toBe(0);
      }
    }
  });

  it('L 与 L′（镜像）不是同一组旋转态', () => {
    const lKeys: string[] = [];
    const lrKeys: string[] = [];
    const l = getOrientations('L');
    const lr = getOrientations('Lr');
    for (let i = 0; i < l.length; i++) lKeys.push(l[i].key);
    for (let i = 0; i < lr.length; i++) lrKeys.push(lr[i].key);
    for (let i = 0; i < lrKeys.length; i++) {
      expect(lKeys.indexOf(lrKeys[i])).toBe(-1);
    }
  });
});

describe('piece counts', () => {
  it('AGENTS.md 里的十字谜题正好 12 块 / 48 格', () => {
    const counts = createPieceCounts({ I: 1, L: 2, Lr: 1, Z: 2, Zr: 2, T: 4 });
    expect(countPieces(counts)).toBe(12);
    expect(countCells(counts)).toBe(48);
  });

  it('未提供的种类默认为 0', () => {
    const counts = createPieceCounts({ T: 3 });
    expect(counts.T).toBe(3);
    expect(counts.I).toBe(0);
    expect(counts.O).toBe(0);
  });
});
