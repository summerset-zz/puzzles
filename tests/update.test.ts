import { describe, expect, it } from 'vitest';
import { cacheBustedUrl, isChunkError, stripCacheBust } from '../src/update';

describe('update: url helpers', () => {
  it('加 v 参数时保留 hash 里的路由', () => {
    expect(cacheBustedUrl('https://summerset-zz.github.io/puzzles/#/wow-talebound/pipes', 123)).toBe(
      'https://summerset-zz.github.io/puzzles/?v=123#/wow-talebound/pipes'
    );
  });

  it('已有的 v 被覆盖而不是叠加', () => {
    expect(cacheBustedUrl('https://x.dev/puzzles/?v=1#/a', 2)).toBe('https://x.dev/puzzles/?v=2#/a');
  });

  it('strip 去掉 v，保留别的参数与 hash', () => {
    expect(stripCacheBust('https://x.dev/puzzles/?v=1&keep=1#/a')).toBe('https://x.dev/puzzles/?keep=1#/a');
    expect(stripCacheBust('https://x.dev/puzzles/?v=1#/a')).toBe('https://x.dev/puzzles/#/a');
  });

  it('没有 v 时返回 null（不要白白改地址）', () => {
    expect(stripCacheBust('https://x.dev/puzzles/#/a')).toBeNull();
  });
});

describe('update: chunk error', () => {
  it('认得出动态导入失败', () => {
    expect(isChunkError(new Error('Failed to fetch dynamically imported module: https://x.dev/a.js'))).toBe(true);
    expect(isChunkError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkError('Loading chunk 42 failed')).toBe(true);
  });

  it('普通错误不当成版本问题', () => {
    expect(isChunkError(new Error('求解器超时'))).toBe(false);
    expect(isChunkError(null)).toBe(false);
  });
});
