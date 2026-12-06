import { describe, expect, it } from 'vitest';
import { mapExtent, resolveMapUrl, toLatLng, toLatLngs, toUv, validateMapDoc } from '../src/core/map';
import type { MapDoc, MapManifest } from '../src/core/map';

const MANIFEST: MapManifest = {
  id: 'anwang',
  name: '暗湾镇',
  tileSize: 256,
  cols: 5,
  rows: 3,
  width: 1280,
  height: 768,
  maxZoom: 3,
};

describe('map: 坐标换算', () => {
  it('范围是 [0,0]-[height,width]，不是正方形', () => {
    expect(mapExtent(MANIFEST)).toEqual([
      [0, 0],
      [768, 1280],
    ]);
  });

  it('v=0 在上边、v=1 在下边（不上下颠倒）', () => {
    expect(toLatLng(MANIFEST, 0, 0)).toEqual([768, 0]); // 左上
    expect(toLatLng(MANIFEST, 1, 1)).toEqual([0, 1280]); // 右下
    expect(toLatLng(MANIFEST, 0.5, 0.5)).toEqual([384, 640]); // 中心
  });

  it('折线逐点换算', () => {
    expect(toLatLngs(MANIFEST, [[0, 0], [1, 1]])).toEqual([[768, 0], [0, 1280]]);
  });

  it('toUv 与 toLatLng 互逆', () => {
    const cases: [number, number][] = [[0, 0], [0.25, 0.75], [1, 1], [0.5, 0.5]];
    for (let i = 0; i < cases.length; i++) {
      const latlng = toLatLng(MANIFEST, cases[i][0], cases[i][1]);
      const uv = toUv(MANIFEST, latlng[0], latlng[1]);
      expect(uv.u).toBeCloseTo(cases[i][0], 6);
      expect(uv.v).toBeCloseTo(cases[i][1], 6);
    }
  });

  it('toUv 会夹到 0…1', () => {
    expect(toUv(MANIFEST, 9999, -9999)).toEqual({ u: 0, v: 0 });
  });
});

describe('map: 资源地址', () => {
  it('拼出 public/maps 下的绝对地址', () => {
    expect(resolveMapUrl('https://x.github.io/puzzles/', 'index.json')).toBe(
      'https://x.github.io/puzzles/maps/index.json'
    );
  });

  it('保留瓦片模板的花括号（不能被 URL 编码）', () => {
    expect(resolveMapUrl('http://localhost:5180/#/wow-talebound/maps/anwang', 'anwang/{z}/{x}/{y}.webp')).toBe(
      'http://localhost:5180/maps/anwang/{z}/{x}/{y}.webp'
    );
  });

  it('顺手去掉 hash 和 query', () => {
    expect(resolveMapUrl('https://x.dev/puzzles/?v=123#/a', 'anwang/manifest.json')).toBe(
      'https://x.dev/puzzles/maps/anwang/manifest.json'
    );
  });
});

describe('map: 标注数据校验', () => {
  const OK: MapDoc = {
    mapId: 'anwang',
    pois: [
      { id: 'anwang-center', u: 0.5, v: 0.5, type: 'note', label: '中心' },
      { id: 'anwang-lights', u: 0.7, v: 0.3, type: 'puzzle', label: '关灯', puzzle: 'lights' },
    ],
    paths: [
      { id: 'road-1', name: '主路', kind: 'road', points: [[0.1, 0.2], [0.3, 0.4]] },
    ],
  };

  it('正常数据没有错误', () => {
    expect(validateMapDoc(OK)).toEqual([]);
  });

  it('坐标越界报错', () => {
    const bad: MapDoc = { ...OK, pois: [{ id: 'a', u: 1.2, v: 0.5, type: 'poi', label: 'x' }] };
    expect(validateMapDoc(bad).length).toBe(1);
  });

  it('id 重复报错', () => {
    const bad: MapDoc = {
      ...OK,
      pois: [
        { id: 'same', u: 0.1, v: 0.1, type: 'poi', label: 'a' },
        { id: 'same', u: 0.2, v: 0.2, type: 'poi', label: 'b' },
      ],
    };
    expect(validateMapDoc(bad).join(' ')).toContain('重复');
  });

  it('puzzle 字段只能出现在 type=puzzle 上，且值要合法', () => {
    const wrongType: MapDoc = {
      ...OK,
      pois: [{ id: 'a', u: 0.1, v: 0.1, type: 'poi', label: 'x', puzzle: 'lights' }],
    };
    expect(validateMapDoc(wrongType).join(' ')).toContain('type=puzzle');

    const wrongName: MapDoc = {
      ...OK,
      pois: [{ id: 'a', u: 0.1, v: 0.1, type: 'puzzle', label: 'x', puzzle: 'nope' }],
    };
    expect(validateMapDoc(wrongName).join(' ')).toContain('puzzle 只能是');
  });

  it('路径少于两个点报错', () => {
    const bad: MapDoc = { ...OK, paths: [{ id: 'p', name: 'n', kind: 'road', points: [[0.1, 0.1]] }] };
    expect(validateMapDoc(bad).join(' ')).toContain('至少要有 2 个点');
  });
});
