/**
 * 场地（board）。用一维 Uint8Array 表示：1 = 该格在场地内。
 */

export interface Board {
  w: number;
  h: number;
  /** 长度 w * h；1 表示该格在场地内。 */
  cells: Uint8Array;
  /** 场地内格子数（cells 中 1 的数量）。 */
  playable: number;
}

/**
 * 视为「空白」的字符；其余任意字符都当作实心。
 * 这样 `#`、`X`、`☐`、`■`、`1` 甚至中文都能用，方便粘贴。
 */
const EMPTY_CHARS = ' ._-\u00B7\u00A0\u3000';

export function isSolidChar(ch: string): boolean {
  return ch.length > 0 && EMPTY_CHARS.indexOf(ch) < 0;
}

/**
 * 从 ASCII 行解析场地。行首空格会被保留（十字形这类形状依赖列偏移）。
 * 各行长度不齐时按最长行补齐。
 */
export function parseBoard(rows: string[]): Board {
  let w = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }
  if (w === 0) w = 1;
  const h = rows.length > 0 ? rows.length : 1;

  const cells = new Uint8Array(w * h);
  let playable = 0;

  for (let y = 0; y < h; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < w; x++) {
      if (x < row.length && isSolidChar(row.charAt(x))) {
        cells[y * w + x] = 1;
        playable++;
      }
    }
  }

  return { w: w, h: h, cells: cells, playable: playable };
}

export function boardToRows(board: Board, solid?: string, empty?: string): string[] {
  const s = solid === undefined ? '#' : solid;
  const e = empty === undefined ? '.' : empty;
  const rows: string[] = [];
  for (let y = 0; y < board.h; y++) {
    let row = '';
    for (let x = 0; x < board.w; x++) {
      row += board.cells[y * board.w + x] ? s : e;
    }
    rows.push(row);
  }
  return rows;
}

export function createBoard(w: number, h: number, filled: boolean): Board {
  const cells = new Uint8Array(w * h);
  if (filled) {
    for (let i = 0; i < cells.length; i++) cells[i] = 1;
  }
  return { w: w, h: h, cells: cells, playable: filled ? w * h : 0 };
}

export function cloneBoard(board: Board): Board {
  const cells = new Uint8Array(board.cells.length);
  for (let i = 0; i < board.cells.length; i++) cells[i] = board.cells[i];
  return { w: board.w, h: board.h, cells: cells, playable: board.playable };
}

/** 改变尺寸，内容按左上角对齐，超出部分裁掉。 */
export function resizeBoard(board: Board, w: number, h: number): Board {
  const next = new Uint8Array(w * h);
  const cols = Math.min(w, board.w);
  const rows = Math.min(h, board.h);
  let playable = 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const value = board.cells[y * board.w + x];
      next[y * w + x] = value;
      if (value) playable++;
    }
  }

  return { w: w, h: h, cells: next, playable: playable };
}

export function clearBoard(board: Board): Board {
  const cells = new Uint8Array(board.w * board.h);
  return { w: board.w, h: board.h, cells: cells, playable: 0 };
}

export function fillBoard(board: Board): Board {
  return createBoard(board.w, board.h, true);
}
