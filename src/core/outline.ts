/**
 * 格子集合的外轮廓。
 *
 * 给定若干格子（`index = y * w + x`），算出把它们并起来之后的外轮廓折线：
 * 相邻格子之间的公共边会互相抵消，剩下的边首尾相接成闭环。
 * 用在方块拼图的解法上 —— 这样才能把一个 Tetris 方块画成一整块连续形状，
 * 而不是四个各自独立的方块。
 *
 * 坐标单位是「格」：格子 (x, y) 的四个角就是 (x, y)…(x+1, y+1)。
 */

export interface Point {
  x: number;
  y: number;
}

function key(x: number, y: number): string {
  return x + ',' + y;
}

/**
 * 返回若干闭环，每个闭环是按顺序排列的顶点（首尾自动闭合，不重复首点）。
 * 四格骨牌不会有洞，所以通常只有一个闭环；有洞的形状会返回多个。
 */
export function outlineLoops(cells: number[], w: number): Point[][] {
  if (cells.length === 0 || w <= 0) return [];

  const filled: { [k: string]: true } = {};
  for (let i = 0; i < cells.length; i++) {
    filled[key(cells[i] % w, Math.floor(cells[i] / w))] = true;
  }

  // 每条边带方向，统一顺时针（y 向下为正），这样闭环首尾能接上
  const out: { [k: string]: Point[] } = {};
  function addEdge(x1: number, y1: number, x2: number, y2: number): void {
    const k = key(x1, y1);
    if (!out[k]) out[k] = [];
    out[k].push({ x: x2, y: y2 });
  }

  for (let i = 0; i < cells.length; i++) {
    const x = cells[i] % w;
    const y = Math.floor(cells[i] / w);
    if (!filled[key(x, y - 1)]) addEdge(x, y, x + 1, y);
    if (!filled[key(x + 1, y)]) addEdge(x + 1, y, x + 1, y + 1);
    if (!filled[key(x, y + 1)]) addEdge(x + 1, y + 1, x, y + 1);
    if (!filled[key(x - 1, y)]) addEdge(x, y + 1, x, y);
  }

  const loops: Point[][] = [];
  const starts = Object.keys(out);
  for (let s = 0; s < starts.length; s++) {
    if (!out[starts[s]] || out[starts[s]].length === 0) continue;

    const [sx, sy] = starts[s].split(',');
    const loop: Point[] = [{ x: Number(sx), y: Number(sy) }];
    let cursor = starts[s];
    let guard = 0;

    while (guard++ < 10000) {
      const list = out[cursor];
      if (!list || list.length === 0) break;
      const next = list.pop() as Point;
      if (next.x === Number(sx) && next.y === Number(sy)) break;
      loop.push(next);
      cursor = key(next.x, next.y);
    }

    if (loop.length >= 4) loops.push(loop);
  }
  return loops;
}

/** 闭环的面积（鞋带公式，单位是格）。用来断言轮廓没算歪。 */
export function loopArea(loop: Point[]): number {
  let sum = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** 折线转 SVG path 的 `d`，坐标乘以 pitch 并加上 padding。 */
export function loopToPath(loop: Point[], pitch: number, pad: number): string {
  if (loop.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < loop.length; i++) {
    const px = pad + loop[i].x * pitch;
    const py = pad + loop[i].y * pitch;
    parts.push((i === 0 ? 'M ' : 'L ') + px.toFixed(2) + ' ' + py.toFixed(2));
  }
  return parts.join(' ') + ' Z';
}
