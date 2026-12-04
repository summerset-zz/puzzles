import { describe, expect, it } from 'vitest';
import { parseFlowerRows } from '../src/core/flowers';
import { buildFlowersWorkerSource } from '../src/ui/solveWorker';

/**
 * 这些测试盯着一个很脆弱的约定：
 * worker 脚本是靠 `solveFlowers.toString()` 拼出来的，所以 `solveFlowers`
 * 必须完全自包含（不能引用模块级常量，也不能依赖 TS 生成的 helper）。
 */

interface FakeWorkerScope {
  onmessage: ((event: { data: unknown }) => void) | null;
  postMessage: (message: unknown) => void;
}

function makeJob(rows: string[], options: Record<string, unknown>): Record<string, unknown> {
  const state = parseFlowerRows(rows);
  const cells: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < state.board.cells.length; i++) {
    cells.push(state.board.cells[i]);
    colors.push(state.colors[i]);
  }
  return {
    w: state.board.w,
    h: state.board.h,
    cells: cells,
    playable: state.board.playable,
    colors: colors,
    options: options,
  };
}

describe('worker source', () => {
  it('拼出来的脚本能独立跑通一个谜题', () => {
    const source = buildFlowersWorkerSource();
    const messages: Array<Record<string, unknown>> = [];

    const scope: FakeWorkerScope = {
      onmessage: null,
      postMessage: function (message: unknown): void {
        messages.push(message as Record<string, unknown>);
      },
    };

    const factory = new Function('self', source);
    factory(scope);

    expect(typeof scope.onmessage).toBe('function');
    if (!scope.onmessage) return;

    scope.onmessage({ data: makeJob(['1####', '21###', '#####', '##32#', '####3'], { limit: 1, fillAll: true }) });

    expect(messages.length).toBe(1);
    expect(messages[0].ok).toBe(true);

    const result = messages[0].result as { solutions: unknown[] };
    expect(result.solutions.length).toBe(1);
  });

  it('worker 脚本里的 solveFlowers 不依赖模块作用域', () => {
    const source = buildFlowersWorkerSource();
    // eslint-disable-next-line no-new-func
    const factory = new Function('self', source);

    // 故意给一个空对象当 self，除了 onmessage/postMessage 什么都不提供
    const scope: FakeWorkerScope = {
      onmessage: null,
      postMessage: function (): void {
        // 不关心
      },
    };
    expect(function (): void {
      factory(scope);
    }).not.toThrow();
  });
});
