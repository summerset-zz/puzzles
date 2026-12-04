import type { Board } from '../core/board';
import type { Placement, SolveStats } from '../core/solver';
import { createBoardEditor } from './boardEditor';
import type { BoardEditor } from './boardEditor';
import { PIECE_COLORS } from './colors';
import { button } from './dom';

export interface ResultView {
  root: HTMLElement;
  show(solutions: Placement[][], board: Board, stats: SolveStats): void;
  clear(): void;
}

export function createResultView(): ResultView {
  const root = document.createElement('div');
  root.className = 'wwps-results';

  const summary = document.createElement('div');
  summary.className = 'wwps-result-summary';

  const nav = document.createElement('div');
  nav.className = 'wwps-nav';

  const prev = button('‹ 上一个', function (): void {
    go(-1);
  });
  const next = button('下一个 ›', function (): void {
    go(1);
  });
  const counter = document.createElement('span');
  counter.className = 'wwps-nav-counter';

  nav.appendChild(prev);
  nav.appendChild(counter);
  nav.appendChild(next);

  const previewHost = document.createElement('div');
  previewHost.className = 'wwps-result-preview';

  root.appendChild(summary);
  root.appendChild(nav);
  root.appendChild(previewHost);

  let solutions: Placement[][] = [];
  let board: Board | null = null;
  let stats: SolveStats | null = null;
  let index = 0;
  let editor: BoardEditor | null = null;

  function ensureEditor(nextBoard: Board): BoardEditor {
    if (!editor) {
      editor = createBoardEditor(nextBoard, { editable: false, cellSize: 26 });
      editor.setEditable(false);
      previewHost.appendChild(editor.root);
    } else {
      editor.setBoard(nextBoard);
    }
    return editor;
  }

  function renderCurrent(): void {
    if (!editor || !board) return;
    const solution = solutions[index];

    const total = board.w * board.h;
    const colors: Array<string | null> = [];
    for (let i = 0; i < total; i++) colors.push(null);

    for (let i = 0; i < solution.length; i++) {
      const placement = solution[i];
      const color = PIECE_COLORS[placement.kind];
      for (let k = 0; k < placement.cells.length; k++) {
        colors[placement.cells[k]] = color;
      }
    }

    editor.setCellColors(colors);

    counter.textContent = String(index + 1) + ' / ' + String(solutions.length);
    prev.disabled = index <= 0;
    next.disabled = index >= solutions.length - 1;
  }

  function go(delta: number): void {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= solutions.length) return;
    index = nextIndex;
    renderCurrent();
  }

  function clear(): void {
    solutions = [];
    stats = null;
    index = 0;
    summary.textContent = '';
    nav.style.display = 'none';
    previewHost.style.display = 'none';
    if (editor) editor.setCellColors(null);
  }

  return {
    root: root,
    show: function (nextSolutions: Placement[][], nextBoard: Board, nextStats: SolveStats): void {
      solutions = nextSolutions;
      board = nextBoard;
      stats = nextStats;
      index = 0;

      nav.style.display = 'flex';
      previewHost.style.display = '';

      if (solutions.length === 0) {
        let text = '没有找到解。';
        if (stats.aborted) text += '（搜索触到节点上限被截断，结果不一定完整。）';
        if (stats.elapsedMs > 0) text += '  用时 ' + String(stats.elapsedMs) + ' ms。';
        summary.textContent = text;
        nav.style.display = 'none';
        previewHost.style.display = 'none';
        return;
      }

      let text =
        '找到 ' +
        String(solutions.length) +
        ' 个解 · 搜索 ' +
        String(stats.nodes) +
        ' 个节点 · 用时 ' +
        String(stats.elapsedMs) +
        ' ms';
      if (stats.aborted) text += '（达到节点上限，可能还有更多解）';
      summary.textContent = text;

      ensureEditor(board);
      renderCurrent();
    },
    clear: clear,
  };
}
