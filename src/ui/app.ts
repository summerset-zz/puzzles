import { boardToRows, cloneBoard, createBoard, fillBoard, parseBoard, resizeBoard } from '../core/board';
import type { Board } from '../core/board';
import { createPieceCounts } from '../core/geometry';
import type { PieceCounts } from '../core/geometry';
import { hasError, totalPieceCells, totalPieceCount, validatePuzzle } from '../core/validate';
import type { PuzzleIssue } from '../core/validate';
import { solve } from '../core/solver';
import { PRESETS, findPreset } from '../presets';
import { createBoardEditor } from './boardEditor';
import type { BoardEditor } from './boardEditor';
import { button, clearNode, el, numberInput } from './dom';
import { createPiecePanel } from './pieces';
import type { PiecePanel } from './pieces';
import { createResultView } from './result';

export interface MountOptions {
  preset?: string;
  rows?: string[];
  counts?: Partial<PieceCounts>;
  cellSize?: number;
  showAscii?: boolean;
}

export interface AppHandle {
  root: HTMLElement;
  getBoard(): Board;
  getCounts(): PieceCounts;
  destroy(): void;
}

const DEFAULT_ROWS = ['########', '########', '########', '########'];

export function mount(target: HTMLElement, options?: MountOptions): AppHandle {
  const opts = options || {};
  const preset = opts.preset ? findPreset(opts.preset) : null;

  let initialRows: string[];
  if (opts.rows && opts.rows.length > 0) {
    initialRows = opts.rows;
  } else if (preset) {
    initialRows = preset.rows;
  } else {
    initialRows = DEFAULT_ROWS;
  }

  const initialCounts = createPieceCounts(opts.counts ? opts.counts : preset ? preset.counts : undefined);

  // ---- 容器 ----
  target.className = (target.className ? target.className + ' ' : '') + 'wwps';
  clearNode(target);

  const leftCol = el('div', 'wwps-col wwps-col--left');
  const rightCol = el('div', 'wwps-col wwps-col--right');

  const toolbar = el('div', 'wwps-toolbar');
  const presetSelect = el('select', 'wwps-select');

  const customOption = el('option');
  customOption.value = '';
  customOption.textContent = '自定义';
  presetSelect.appendChild(customOption);

  for (let i = 0; i < PRESETS.length; i++) {
    const option = el('option');
    option.value = PRESETS[i].id;
    option.textContent = PRESETS[i].name;
    presetSelect.appendChild(option);
  }
  presetSelect.value = preset ? preset.id : '';

  const sizeW = numberInput(initialRows.length > 0 ? Math.max(1, longest(initialRows)) : 8, 1, 40, 'wwps-num');
  const sizeH = numberInput(initialRows.length > 0 ? initialRows.length : 8, 1, 40, 'wwps-num');

  const clearButton = button('清空', function (): void {
    const current = editor.getBoard();
    editor.setBoard(createBoard(current.w, current.h, false));
    refresh();
  });

  const fillButton = button('全满', function (): void {
    const current = editor.getBoard();
    editor.setBoard(fillBoard(current));
    refresh();
  });

  const asciiButton = button('ASCII', function (): void {
    asciiPanel.hidden = !asciiPanel.hidden;
    if (!asciiPanel.hidden) syncAsciiFromBoard();
  });

  toolbar.appendChild(el('span', 'wwps-toolbar-label', '预设'));
  toolbar.appendChild(presetSelect);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '尺寸'));
  toolbar.appendChild(sizeW);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '×'));
  toolbar.appendChild(sizeH);
  toolbar.appendChild(clearButton);
  toolbar.appendChild(fillButton);
  toolbar.appendChild(asciiButton);

  const editorHost = el('div', 'wwps-editor-host');

  const asciiPanel = el('div', 'wwps-ascii');
  asciiPanel.hidden = opts.showAscii !== true;

  const asciiArea = el('textarea', 'wwps-ascii-area');
  asciiArea.spellcheck = false;
  asciiArea.setAttribute('rows', '9');

  const asciiActions = el('div', 'wwps-toolbar');

  const asciiLoad = button('从文本载入', function (): void {
    const rows = asciiArea.value.split(/\r\n|\r|\n/);
    while (rows.length > 0 && rows[rows.length - 1] === '') rows.pop();
    if (rows.length === 0) return;
    editor.setBoard(parseBoard(rows));
    presetSelect.value = '';
    syncSizeInputs();
    refresh();
  });

  const asciiExport = button('导出文本', function (): void {
    syncAsciiFromBoard();
  });

  const asciiCopy = button('复制', function (): void {
    syncAsciiFromBoard();
    asciiArea.select();
    let copied = false;
    try {
      if (document.execCommand) copied = document.execCommand('copy');
    } catch (err) {
      copied = false;
    }
    if (!copied) {
      asciiCopy.textContent = '请手动复制';
      setTimeout(function (): void {
        asciiCopy.textContent = '复制';
      }, 1500);
    }
  });

  asciiActions.appendChild(asciiLoad);
  asciiActions.appendChild(asciiExport);
  asciiActions.appendChild(asciiCopy);

  const asciiHint = el(
    'p',
    'wwps-hint',
    '用 # 表示场地、. 或空格表示空白。行首空格会保留 —— 十字形之类的形状靠它定位。'
  );

  asciiPanel.appendChild(asciiArea);
  asciiPanel.appendChild(asciiActions);
  asciiPanel.appendChild(asciiHint);

  leftCol.appendChild(toolbar);
  leftCol.appendChild(editorHost);
  leftCol.appendChild(asciiPanel);

  // ---- 方块面板 ----
  const piecesHost = el('div', 'wwps-pieces-host');
  const status = el('div', 'wwps-status');
  const issueList = el('ul', 'wwps-issues');

  const rightTitle = el('div', 'wwps-section-title', '方块');
  rightCol.appendChild(rightTitle);
  rightCol.appendChild(piecesHost);
  rightCol.appendChild(status);
  rightCol.appendChild(issueList);

  // ---- 操作区 ----
  const actions = el('div', 'wwps-actions');

  const solveButton = button(
    '求解',
    function (): void {
      runSolve(1);
    },
    'wwps-btn--primary'
  );

  const solveAllButton = button('查找全部解', function (): void {
    runSolve(0);
  });

  actions.appendChild(solveButton);
  actions.appendChild(solveAllButton);

  const resultHost = el('div', 'wwps-results-host');
  const resultView = createResultView();
  resultHost.appendChild(resultView.root);

  target.appendChild(leftCol);
  target.appendChild(rightCol);
  target.appendChild(actions);
  target.appendChild(resultHost);

  // ---- 组件 ----
  const editor: BoardEditor = createBoardEditor(parseBoard(initialRows), {
    cellSize: opts.cellSize ? opts.cellSize : 26,
    editable: true,
    onChange: function (): void {
      presetSelect.value = '';
      syncSizeInputs();
      refresh();
    },
  });
  editorHost.appendChild(editor.root);

  const panel: PiecePanel = createPiecePanel(initialCounts, function (): void {
    refresh();
  });
  piecesHost.appendChild(panel.root);

  // ---- 行为 ----
  function longest(rows: string[]): number {
    let max = 0;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].length > max) max = rows[i].length;
    }
    return max;
  }

  function syncSizeInputs(): void {
    const board = editor.getBoard();
    sizeW.value = String(board.w);
    sizeH.value = String(board.h);
  }

  function syncAsciiFromBoard(): void {
    asciiArea.value = boardToRows(editor.getBoard()).join('\n');
  }

  function refresh(): void {
    const board = editor.getBoard();
    const counts = panel.getCounts();
    const issues = validatePuzzle(board, counts);

    const cells = totalPieceCells(counts);
    const pieces = totalPieceCount(counts);
    status.textContent =
      '场地 ' + String(board.playable) + ' 格 · 方块 ' + String(pieces) + ' 块 / ' + String(cells) + ' 格';

    const bad = hasError(issues);
    status.className = 'wwps-status ' + (bad ? 'wwps-status--bad' : 'wwps-status--ok');

    clearNode(issueList);
    for (let i = 0; i < issues.length; i++) {
      const issue: PuzzleIssue = issues[i];
      const item = el('li', issue.level === 'warn' ? 'wwps-issue--warn' : '', issue.message);
      issueList.appendChild(item);
    }

    solveButton.disabled = bad;
    solveAllButton.disabled = bad;

    if (!asciiPanel.hidden) syncAsciiFromBoard();
    resultView.clear();
  }

  function runSolve(limit: number): void {
    const board = cloneBoard(editor.getBoard());
    const counts = panel.getCounts();
    const issues = validatePuzzle(board, counts);
    if (hasError(issues)) return;

    const result = solve(board, counts, {
      limit: limit,
      maxNodes: limit === 0 ? 3000000 : 2000000,
    });
    resultView.show(result.solutions, board, result.stats);
  }

  presetSelect.addEventListener('change', function (): void {
    const picked = findPreset(presetSelect.value);
    if (!picked) return;
    editor.setBoard(parseBoard(picked.rows));
    panel.setCounts(picked.counts);
    syncSizeInputs();
    refresh();
  });

  function applySize(): void {
    const w = Math.max(1, Math.min(40, parseInt(sizeW.value, 10) || 1));
    const h = Math.max(1, Math.min(40, parseInt(sizeH.value, 10) || 1));
    editor.setBoard(resizeBoard(editor.getBoard(), w, h));
    presetSelect.value = '';
    syncSizeInputs();
    refresh();
  }

  sizeW.addEventListener('change', applySize);
  sizeH.addEventListener('change', applySize);

  syncSizeInputs();
  refresh();
  if (!asciiPanel.hidden) syncAsciiFromBoard();

  return {
    root: target,
    getBoard: function (): Board {
      return editor.getBoard();
    },
    getCounts: function (): PieceCounts {
      return panel.getCounts();
    },
    destroy: function (): void {
      editor.destroy();
      clearNode(target);
    },
  };
}
