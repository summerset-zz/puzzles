import {
  PIPE_EMPTY,
  createEmptyPipeState,
  parsePipeRows,
  pipesToRows,
  resizePipeState,
  solvePipes,
} from '../core/pipes';
import type { PipeState } from '../core/pipes';
import { PIPE_PRESETS, findPipePreset } from '../presets';
import { button, clearNode, el, numberInput } from './dom';
import { createPipesGrid } from './pipesGrid';

export interface PipesMountOptions {
  preset?: string;
  rows?: string[];
  cellSize?: number;
  showAscii?: boolean;
  entryCol?: number;
  exitCol?: number;
}

export interface PipesAppHandle {
  root: HTMLElement;
  getState(): PipeState;
  destroy(): void;
}

const DEFAULT_ROWS = [
  'LILTTIL',
  'LTLLILI',
  'TLILTTL',
  'LTITTLL',
  'TTTTILL',
  'LTLILLI',
  'LTITTIL',
  'LTLIIIT',
  'ILITITL',
];

export function mountPipes(target: HTMLElement, options?: PipesMountOptions): PipesAppHandle {
  const opts = options || {};
  const preset = opts.preset ? findPipePreset(opts.preset) : null;

  let initialRows: string[];
  if (opts.rows && opts.rows.length > 0) {
    initialRows = opts.rows;
  } else if (preset) {
    initialRows = preset.rows;
  } else {
    initialRows = DEFAULT_ROWS;
  }

  const cellSize = opts.cellSize ? opts.cellSize : 32;

  let state: PipeState = parsePipeRows(
    initialRows,
    opts.entryCol !== undefined ? opts.entryCol : preset ? preset.entryCol : undefined,
    opts.exitCol !== undefined ? opts.exitCol : preset ? preset.exitCol : undefined
  );

  // ---- 容器 ----
  target.className = (target.className ? target.className + ' ' : '') + 'wwps';
  clearNode(target);

  const leftCol = el('div', 'wwps-col wwps-col--left');
  const rightCol = el('div', 'wwps-col wwps-col--right');

  // ---- 工具栏 1 ----
  const toolbar = el('div', 'wwps-toolbar');
  const presetSelect = el('select', 'wwps-select');

  const customOption = el('option');
  customOption.value = '';
  customOption.textContent = '自定义';
  presetSelect.appendChild(customOption);

  for (let i = 0; i < PIPE_PRESETS.length; i++) {
    const option = el('option');
    option.value = PIPE_PRESETS[i].id;
    option.textContent = PIPE_PRESETS[i].name;
    presetSelect.appendChild(option);
  }
  presetSelect.value = preset ? preset.id : '';

  const sizeW = numberInput(state.w, 1, 30, 'wwps-num');
  const sizeH = numberInput(state.h, 1, 30, 'wwps-num');
  const entryInput = numberInput(state.entryCol + 1, 1, state.w, 'wwps-num');
  const exitInput = numberInput(state.exitCol + 1, 1, state.w, 'wwps-num');

  toolbar.appendChild(el('span', 'wwps-toolbar-label', '预设'));
  toolbar.appendChild(presetSelect);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '尺寸'));
  toolbar.appendChild(sizeW);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '×'));
  toolbar.appendChild(sizeH);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '入口列'));
  toolbar.appendChild(entryInput);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '出口列'));
  toolbar.appendChild(exitInput);

  // ---- 工具栏 2 ----
  const toolbar2 = el('div', 'wwps-toolbar');

  const clearBtn = button('清空', function (): void {
    state = createEmptyPipeState(state.w, state.h);
    state.entryCol = clamp(state.entryCol, 0, state.w - 1);
    state.exitCol = clamp(state.exitCol, 0, state.w - 1);
    presetSelect.value = '';
    refresh();
  });

  const asciiBtn = button('ASCII', function (): void {
    asciiPanel.hidden = !asciiPanel.hidden;
    if (!asciiPanel.hidden) syncAsciiFromState();
  });

  toolbar2.appendChild(el('span', 'wwps-toolbar-label', '点格子：直线 → 拐角 → T → 十字 → 空白'));
  toolbar2.appendChild(clearBtn);
  toolbar2.appendChild(asciiBtn);

  // ---- 网格 ----
  const gridHost = el('div', 'wwps-editor-host');
  const grid = createPipesGrid({ cellSize: cellSize, editable: true, onCell: handleCell });
  gridHost.appendChild(grid.root);

  // ---- ASCII ----
  const asciiPanel = el('div', 'wwps-ascii');
  asciiPanel.hidden = opts.showAscii !== true;

  const asciiArea = el('textarea', 'wwps-ascii-area');
  asciiArea.spellcheck = false;
  asciiArea.setAttribute('rows', '10');

  const asciiActions = el('div', 'wwps-toolbar');

  const asciiLoad = button('从文本载入', function (): void {
    const rows = asciiArea.value.split(/\r\n|\r|\n/);
    while (rows.length > 0 && rows[rows.length - 1] === '') rows.pop();
    if (rows.length === 0) return;
    state = parsePipeRows(rows, state.entryCol, state.exitCol);
    presetSelect.value = '';
    syncInputs();
    refresh();
  });

  const asciiExport = button('导出文本', function (): void {
    syncAsciiFromState();
  });

  const asciiCopy = button('复制', function (): void {
    syncAsciiFromState();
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
    'I = 直线，L = 拐角，T = T 型，X 或 + = 十字，点号或空格 = 空白。'
  );

  asciiPanel.appendChild(asciiArea);
  asciiPanel.appendChild(asciiActions);
  asciiPanel.appendChild(asciiHint);

  leftCol.appendChild(toolbar);
  leftCol.appendChild(toolbar2);
  leftCol.appendChild(gridHost);
  leftCol.appendChild(asciiPanel);

  // ---- 右列 ----
  const status = el('div', 'wwps-status');
  const hint = el(
    'p',
    'wwps-hint',
    '水从底边入口进入、从顶边出口离开；被水淹到的管道，所有开口都必须封住，不能漏水。'
  );

  const actions = el('div', 'wwps-actions');
  const solveBtn = button(
    '求解',
    function (): void {
      runSolve();
    },
    'wwps-btn--primary'
  );
  actions.appendChild(solveBtn);

  rightCol.appendChild(el('div', 'wwps-section-title', '状态'));
  rightCol.appendChild(status);
  rightCol.appendChild(hint);
  rightCol.appendChild(actions);

  // ---- 结果 ----
  const resultHost = el('div', 'wwps-results');
  const resultSummary = el('div', 'wwps-result-summary');
  const legend = el('div', 'wwps-hint');
  legend.textContent = '只显示接到通路的管道，其余格子隐藏。';
  const resultGridHost = el('div', 'wwps-result-preview');
  const resultGrid = createPipesGrid({ cellSize: cellSize, editable: false });
  resultGridHost.appendChild(resultGrid.root);

  resultHost.appendChild(resultSummary);
  resultHost.appendChild(legend);
  resultHost.appendChild(resultGridHost);

  target.appendChild(leftCol);
  target.appendChild(rightCol);
  target.appendChild(resultHost);

  // ---- 行为 ----
  function clamp(value: number, min: number, max: number): number {
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function handleCell(index: number): void {
    state.types[index] = (state.types[index] + 1) % 5;
    presetSelect.value = '';
    refresh();
  }

  function syncInputs(): void {
    sizeW.value = String(state.w);
    sizeH.value = String(state.h);
    entryInput.value = String(state.entryCol + 1);
    exitInput.value = String(state.exitCol + 1);
    entryInput.max = String(state.w);
    exitInput.max = String(state.w);
  }

  function syncAsciiFromState(): void {
    asciiArea.value = pipesToRows(state).join('\n');
  }

  function refresh(): void {
    grid.render(state, null);

    let kinds = 0;
    for (let i = 0; i < state.types.length; i++) {
      if (state.types[i] !== PIPE_EMPTY) kinds++;
    }

    status.textContent =
      '棋盘 ' +
      String(state.w) +
      ' × ' +
      String(state.h) +
      ' · 管道 ' +
      String(kinds) +
      ' 格 · 入口第 ' +
      String(state.entryCol + 1) +
      ' 列 / 出口第 ' +
      String(state.exitCol + 1) +
      ' 列';
    status.className = 'wwps-status ' + (kinds > 0 ? 'wwps-status--ok' : 'wwps-status--bad');

    solveBtn.disabled = kinds === 0;

    if (!asciiPanel.hidden) syncAsciiFromState();

    resultSummary.textContent = '';
    resultGridHost.style.display = 'none';
    legend.style.display = 'none';
  }

  function runSolve(): void {
    const result = solvePipes(state, { maxNodes: 2000000, timeLimitMs: 2000 });

    resultGridHost.style.display = '';
    legend.style.display = '';

    if (result.solutions.length === 0) {
      let text = '没有找到通路。';
      if (result.aborted) {
        text += '搜索预算用完了（' + String(result.nodes) + ' 步 / ' + String(result.elapsedMs) + ' ms），可能还有别的摆法。';
      } else {
        text += '这个局面在水不泄漏的前提下接不通出口。';
      }
      resultSummary.textContent = text;
      resultGridHost.style.display = 'none';
      legend.style.display = 'none';
      return;
    }

    const solution = result.solutions[0];
    resultSummary.textContent =
      '找到通路 · 水路 ' +
      String(solution.cells.length) +
      ' 格 · 搜索 ' +
      String(result.nodes) +
      ' 个节点 · 用时 ' +
      String(result.elapsedMs) +
      ' ms';
    resultGrid.render(state, solution);
  }

  presetSelect.addEventListener('change', function (): void {
    const picked = findPipePreset(presetSelect.value);
    if (!picked) return;
    state = parsePipeRows(picked.rows, picked.entryCol, picked.exitCol);
    syncInputs();
    refresh();
  });

  function applySize(): void {
    const w = Math.max(1, Math.min(30, parseInt(sizeW.value, 10) || 1));
    const h = Math.max(1, Math.min(30, parseInt(sizeH.value, 10) || 1));
    state = resizePipeState(state, w, h);
    presetSelect.value = '';
    syncInputs();
    refresh();
  }

  function applyEntryExit(): void {
    state.entryCol = clamp((parseInt(entryInput.value, 10) || 1) - 1, 0, state.w - 1);
    state.exitCol = clamp((parseInt(exitInput.value, 10) || 1) - 1, 0, state.w - 1);
    presetSelect.value = '';
    syncInputs();
    refresh();
  }

  sizeW.addEventListener('change', applySize);
  sizeH.addEventListener('change', applySize);
  entryInput.addEventListener('change', applyEntryExit);
  exitInput.addEventListener('change', applyEntryExit);

  syncInputs();
  refresh();
  if (!asciiPanel.hidden) syncAsciiFromState();

  return {
    root: target,
    getState: function (): PipeState {
      return state;
    },
    destroy: function (): void {
      grid.destroy();
      resultGrid.destroy();
      clearNode(target);
    },
  };
}
