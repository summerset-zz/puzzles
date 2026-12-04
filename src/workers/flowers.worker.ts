import { solveFlowers } from '../core/flowers';
import type { FlowerSolveOptions, FlowerSolveResult, FlowerState } from '../core/flowers';

export interface FlowersWorkerJob {
  w: number;
  h: number;
  cells: number[];
  playable: number;
  colors: number[];
  options: FlowerSolveOptions;
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<FlowersWorkerJob>) => void) | null;
  postMessage: (value: FlowerSolveResult) => void;
};

ctx.onmessage = function (event: MessageEvent<FlowersWorkerJob>): void {
  const job = event.data;
  const state: FlowerState = {
    board: {
      w: job.w,
      h: job.h,
      cells: new Uint8Array(job.cells),
      playable: job.playable,
    },
    colors: new Int8Array(job.colors),
  };
  ctx.postMessage(solveFlowers(state, job.options));
};
