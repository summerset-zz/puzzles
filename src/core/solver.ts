import type { Board } from './board';
import { PIECE_KINDS, getOrientations } from './geometry';
import type { PieceCounts, PieceKind } from './geometry';

export interface Placement {
  kind: PieceKind;
  /** 在 getOrientations(kind) 中的下标。 */
  orientation: number;
  x: number;
  y: number;
  /** 占用的格子索引（y * w + x），已排序。 */
  cells: number[];
}

export interface SolveOptions {
  /** 最多返回多少个解；0 表示不限。默认 1（首解即停）。 */
  limit?: number;
  /** 搜索节点上限，防止个别输入跑太久。默认 2,000,000。 */
  maxNodes?: number;
  /** 每找到一个解回调一次；返回 false 可提前中止。 */
  onSolution?: (placements: Placement[]) => boolean;
}

export interface SolveStats {
  nodes: number;
  solutions: number;
  /** 是否因为节点上限被截断（结果可能不完整）。 */
  aborted: boolean;
  elapsedMs: number;
}

export interface SolveResult {
  solutions: Placement[][];
  stats: SolveStats;
}

interface Candidate {
  kind: PieceKind;
  orientation: number;
  x: number;
  y: number;
  cells: number[];
}

/**
 * 精确覆盖式回溯：每次挑「当前可放方式最少」的空格（MRV）再枚举覆盖它的摆放。
 *
 * 不使用 generator（ES5 下会被编译成依赖 Symbol.iterator 的辅助代码），
 * 用 onSolution 回调 + 提前 stop 实现同样的控制。
 */
export function solve(board: Board, counts: PieceCounts, options?: SolveOptions): SolveResult {
  const startedAt = Date.now();
  const limit = options && options.limit !== undefined ? options.limit : 1;
  const maxNodes = options && options.maxNodes !== undefined ? options.maxNodes : 2000000;
  const onSolution = options && options.onSolution ? options.onSolution : null;

  const w = board.w;
  const h = board.h;
  const total = w * h;

  /** 覆盖每个格子的所有候选摆放。 */
  const covers: Candidate[][] = [];
  for (let i = 0; i < total; i++) covers.push([]);

  const left: { [key: string]: number } = {};
  let totalPieces = 0;
  for (let i = 0; i < PIECE_KINDS.length; i++) {
    const kind = PIECE_KINDS[i];
    const count = counts[kind];
    const safe = count > 0 ? count : 0;
    left[kind] = safe;
    totalPieces += safe;
  }

  // 方块总格数必须与场地格数完全相等，否则一定填不满，直接短路。
  if (totalPieces * 4 !== board.playable) {
    return {
      solutions: [],
      stats: {
        nodes: 0,
        solutions: 0,
        aborted: false,
        elapsedMs: Date.now() - startedAt,
      },
    };
  }

  // 枚举所有能完整落在场地内的摆放
  for (let i = 0; i < PIECE_KINDS.length; i++) {
    const kind = PIECE_KINDS[i];
    if (left[kind] <= 0) continue;

    const orientations = getOrientations(kind);
    for (let oi = 0; oi < orientations.length; oi++) {
      const ori = orientations[oi];
      const maxX = w - ori.w;
      const maxY = h - ori.h;

      for (let y = 0; y <= maxY; y++) {
        for (let x = 0; x <= maxX; x++) {
          const cells: number[] = [];
          let ok = true;

          for (let k = 0; k < ori.cells.length; k++) {
            const idx = (y + ori.cells[k].y) * w + (x + ori.cells[k].x);
            if (!board.cells[idx]) {
              ok = false;
              break;
            }
            cells.push(idx);
          }
          if (!ok) continue;

          const candidate: Candidate = {
            kind: kind,
            orientation: oi,
            x: x,
            y: y,
            cells: cells,
          };
          for (let k = 0; k < cells.length; k++) covers[cells[k]].push(candidate);
        }
      }
    }
  }

  const occupied = new Uint8Array(total);
  const stack: Candidate[] = [];
  const solutions: Placement[][] = [];
  let placed = 0;
  let nodes = 0;
  let stop = false;

  function cellsFree(cells: number[]): boolean {
    for (let i = 0; i < cells.length; i++) {
      if (occupied[cells[i]]) return false;
    }
    return true;
  }

  function emit(): void {
    const snapshot: Placement[] = [];
    for (let i = 0; i < stack.length; i++) {
      const c = stack[i];
      snapshot.push({
        kind: c.kind,
        orientation: c.orientation,
        x: c.x,
        y: c.y,
        cells: c.cells,
      });
    }
    solutions.push(snapshot);
    if (onSolution && onSolution(snapshot) === false) stop = true;
    if (limit > 0 && solutions.length >= limit) stop = true;
  }

  function step(): void {
    if (stop) return;

    nodes++;
    if (nodes > maxNodes) {
      stop = true;
      return;
    }

    if (placed === totalPieces) {
      emit();
      return;
    }

    // MRV：挑候选最少的空格
    let best: Candidate[] | null = null;
    let bestLen = 0x7fffffff;

    for (let i = 0; i < total; i++) {
      if (!board.cells[i] || occupied[i]) continue;

      const list = covers[i];
      const candidates: Candidate[] = [];
      for (let j = 0; j < list.length; j++) {
        const c = list[j];
        if (left[c.kind] <= 0) continue;
        if (!cellsFree(c.cells)) continue;
        candidates.push(c);
      }

      if (candidates.length === 0) return; // 死路
      if (candidates.length < bestLen) {
        bestLen = candidates.length;
        best = candidates;
        if (bestLen === 1) break;
      }
    }

    if (!best) return;

    for (let i = 0; i < best.length; i++) {
      const c = best[i];

      for (let k = 0; k < c.cells.length; k++) occupied[c.cells[k]] = 1;
      left[c.kind] = left[c.kind] - 1;
      placed++;
      stack.push(c);

      step();

      stack.length -= 1;
      placed--;
      left[c.kind] = left[c.kind] + 1;
      for (let k = 0; k < c.cells.length; k++) occupied[c.cells[k]] = 0;

      if (stop) return;
    }
  }

  step();

  return {
    solutions: solutions,
    stats: {
      nodes: nodes,
      solutions: solutions.length,
      aborted: nodes > maxNodes,
      elapsedMs: Date.now() - startedAt,
    },
  };
}
