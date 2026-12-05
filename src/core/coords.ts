/**
 * 棋盘坐标：列用字母、行用数字（A1 是左上角）。
 * 界面上的标尺、鼠标位置提示、以及按坐标描述的预设都用它。
 */

/** 列号 → 字母：0 → A，25 → Z，26 → AA。 */
export function columnLabel(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function coordLabel(x: number, y: number): string {
  return columnLabel(x) + (y + 1);
}

export interface Coord {
  x: number;
  y: number;
}

/** `'A1'` / `'b12'` → `{ x, y }`；认不出来返回 null。 */
export function parseCoord(text: string): Coord | null {
  const match = /^\s*([A-Za-z]+)\s*(\d+)\s*$/.exec(text);
  if (!match) return null;
  const letters = match[1].toUpperCase();
  let x = 0;
  for (let i = 0; i < letters.length; i++) {
    x = x * 26 + (letters.charCodeAt(i) - 64);
  }
  const y = parseInt(match[2], 10) - 1;
  if (x <= 0 || !isFinite(y) || y < 0) return null;
  return { x: x - 1, y: y };
}

/** `'B2,C3'` / `'B2 C3'` → 坐标数组；认不出的项直接跳过。 */
export function parseCoordList(text: string): Coord[] {
  const parts = text.split(/[,;\s]+/);
  const out: Coord[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    const coord = parseCoord(parts[i]);
    if (coord) out.push(coord);
  }
  return out;
}
