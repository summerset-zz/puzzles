import { solveFlowers } from '../core/flowers';
import type { FlowerSolveOptions, FlowerSolveResult, FlowerState } from '../core/flowers';

/**
 * 在 Web Worker 里跑花田求解，避免长搜索把页面卡死。
 *
 * 为了让产物保持「单个 js 文件」，这里不用 `new Worker(new URL(...))` 或打包器的
 * `?worker` 语法，而是把 `solveFlowers` 的函数源码（`Function.prototype.toString()`）
 * 拼进 Blob。前提是 `solveFlowers` 完全自包含（只依赖 Math / Date / TypedArray），
 * 这一点由 `tests/worker.test.ts` 盯着。
 *
 * 如果环境不允许创建 blob worker（比如站点 CSP 限制 `worker-src blob:`），
 * 自动降级为主线程同步计算 —— 仍然有节点上限和时间预算兜底。
 */

export interface FlowersJob {
  w: number;
  h: number;
  cells: number[];
  playable: number;
  colors: number[];
  options: FlowerSolveOptions;
}

function toNumberArray(typed: Uint8Array | Int8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < typed.length; i++) out.push(typed[i]);
  return out;
}

export function buildFlowersWorkerSource(): string {
  const body = solveFlowers.toString();
  return (
    'self.onmessage=function(e){' +
    'var d=e.data;' +
    'try{' +
    'var solve=' +
    body +
    ';' +
    'var state={board:{w:d.w,h:d.h,cells:new Uint8Array(d.cells),playable:d.playable},colors:new Int8Array(d.colors)};' +
    'var r=solve(state,d.options);' +
    'self.postMessage({ok:true,result:r});' +
    '}catch(err){self.postMessage({ok:false,error:String((err&&err.message)||err)});}' +
    '};'
  );
}

function failedResult(): FlowerSolveResult {
  return {
    solutions: [],
    complete: true,
    aborted: true,
    timedOut: false,
    nodes: 0,
    elapsedMs: 0,
  };
}

/**
 * 异步求解。返回取消函数（切换页签 / 重新求解时调用）。
 * 无论是否用上 Worker，回调最终一定会被调用一次。
 */
export function solveFlowersAsync(
  state: FlowerState,
  options: FlowerSolveOptions,
  onDone: (result: FlowerSolveResult) => void
): () => void {
  const job: FlowersJob = {
    w: state.board.w,
    h: state.board.h,
    cells: toNumberArray(state.board.cells),
    playable: state.board.playable,
    colors: toNumberArray(state.colors),
    options: options,
  };

  let worker: Worker | null = null;
  let objectUrl: string | null = null;

  try {
    if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([buildFlowersWorkerSource()], { type: 'text/javascript' });
      objectUrl = URL.createObjectURL(blob);
      worker = new Worker(objectUrl);
    }
  } catch (err) {
    worker = null;
  }

  if (!worker) {
    // 降级：让出一帧让「求解中…」先渲染出来，再同步算
    let done = false;
    const timer = setTimeout(function (): void {
      if (done) return;
      done = true;
      onDone(solveFlowers(state, options));
    }, 30);
    return function (): void {
      done = true;
      clearTimeout(timer);
    };
  }

  const active = worker;
  let finished = false;

  function cleanup(): void {
    active.terminate();
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch (err) {
        // 忽略
      }
      objectUrl = null;
    }
  }

  function finish(result: FlowerSolveResult): void {
    if (finished) return;
    finished = true;
    cleanup();
    onDone(result);
  }

  active.onmessage = function (event: MessageEvent): void {
    const payload = event.data as { ok: boolean; result?: FlowerSolveResult; error?: string };
    if (payload && payload.ok && payload.result) finish(payload.result);
    else finish(failedResult());
  };

  active.onerror = function (): void {
    // Worker 挂了（CSP、Blob 被拦等），退回主线程再算一次
    if (finished) return;
    finished = true;
    cleanup();
    onDone(solveFlowers(state, options));
  };

  active.postMessage(job);

  return function (): void {
    if (finished) return;
    finished = true;
    cleanup();
    onDone(failedResult());
  };
}
