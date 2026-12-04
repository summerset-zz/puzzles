import { cloneBoard } from '../core/board';
import type { Board } from '../core/board';

export interface BoardEditorOptions {
  cellSize?: number;
  editable?: boolean;
  onChange?: () => void;
}

export interface BoardEditor {
  root: HTMLElement;
  getBoard(): Board;
  setBoard(board: Board): void;
  setEditable(editable: boolean): void;
  /** colors 长度应为 w*h；null 表示清除该格颜色。传 null 整体清除。 */
  setCellColors(colors: Array<string | null> | null): void;
  destroy(): void;
}

export function createBoardEditor(initial: Board, options?: BoardEditorOptions): BoardEditor {
  const opts = options || {};
  const cellSize = opts.cellSize ? opts.cellSize : 26;
  const onChange = opts.onChange ? opts.onChange : null;

  let board = cloneBoard(initial);
  let editable = opts.editable !== false;
  let cellColors: Array<string | null> | null = null;

  const root = document.createElement('div');
  root.className = 'wwps-grid';

  let cellNodes: HTMLElement[] = [];
  let painting = false;
  let paintValue = 1;

  function renderCell(index: number): void {
    const node = cellNodes[index];
    if (!node) return;
    const on = board.cells[index] === 1;
    node.className = on ? 'wwps-cell wwps-cell--on' : 'wwps-cell wwps-cell--off';

    const color = cellColors ? cellColors[index] : null;
    if (on && color) {
      node.style.backgroundColor = color;
      node.style.borderColor = color;
    } else {
      node.style.backgroundColor = '';
      node.style.borderColor = '';
    }
  }

  function renderAll(): void {
    for (let i = 0; i < cellNodes.length; i++) renderCell(i);
  }

  function build(): void {
    while (root.firstChild) root.removeChild(root.firstChild);
    cellNodes = [];
    root.style.gridTemplateColumns = 'repeat(' + board.w + ', ' + cellSize + 'px)';

    const total = board.w * board.h;
    for (let i = 0; i < total; i++) {
      const node = document.createElement('div');
      node.className = 'wwps-cell';
      node.setAttribute('data-i', String(i));
      node.style.width = cellSize + 'px';
      node.style.height = cellSize + 'px';
      cellNodes.push(node);
      root.appendChild(node);
    }
    renderAll();
  }

  function readIndex(target: EventTarget | null): number {
    const node = target as HTMLElement | null;
    if (!node || !node.getAttribute) return -1;
    const raw = node.getAttribute('data-i');
    if (raw === null) return -1;
    const index = parseInt(raw, 10);
    return isNaN(index) ? -1 : index;
  }

  function setCell(index: number, value: number): boolean {
    const next = value ? 1 : 0;
    if (board.cells[index] === next) return false;
    board.cells[index] = next;
    board.playable += next ? 1 : -1;
    renderCell(index);
    return true;
  }

  function notify(): void {
    if (onChange) onChange();
  }

  function clearColors(): void {
    cellColors = null;
    renderAll();
  }

  function handleDown(event: Event): void {
    if (!editable) return;
    const index = readIndex(event.target);
    if (index < 0) return;
    painting = true;
    paintValue = board.cells[index] ? 0 : 1;
    clearColors();
    if (setCell(index, paintValue)) notify();
    if (event.cancelable) event.preventDefault();
  }

  function handleMove(event: Event): void {
    if (!painting || !editable) return;
    const index = readIndex(event.target);
    if (index < 0) return;
    if (setCell(index, paintValue)) notify();
  }

  function handleUp(): void {
    painting = false;
  }

  root.addEventListener('pointerdown', handleDown);
  root.addEventListener('pointerover', handleMove);
  root.addEventListener('pointermove', handleMove);
  document.addEventListener('pointerup', handleUp);
  document.addEventListener('pointercancel', handleUp);

  build();

  return {
    root: root,
    getBoard: function (): Board {
      return board;
    },
    setBoard: function (next: Board): void {
      board = cloneBoard(next);
      clearColors();
      build();
    },
    setEditable: function (next: boolean): void {
      editable = next;
      if (editable) {
        root.className = 'wwps-grid';
      } else {
        root.className = 'wwps-grid wwps-grid--readonly';
      }
    },
    setCellColors: function (colors: Array<string | null> | null): void {
      cellColors = colors;
      renderAll();
    },
    destroy: function (): void {
      root.removeEventListener('pointerdown', handleDown);
      root.removeEventListener('pointerover', handleMove);
      root.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerup', handleUp);
      document.removeEventListener('pointercancel', handleUp);
    },
  };
}
