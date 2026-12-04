import { createBoard } from '../core/board';
import {
  cloneFlowerState,
  countFlowers,
  flowersToRows,
  hasFlowerError,
  parseFlowerRows,
  resizeFlowerState,
  validateFlowerState,
} from '../core/flowers';
import type { FlowerIssue, FlowerSolveResult, FlowerState } from '../core/flowers';
import { FLOWER_PRESETS, findFlowerPreset } from '../presets';
import { button, clearNode, el, numberInput } from './dom';
import { FLOWER_COLORS, createFlowerGrid } from './flowerGrid';
import { solveFlowersAsync } from './solveWorker';

export interface FlowersMountOptions {
  preset?: string;
  rows?: string[];
  cellSize?: number;
  showAscii?: boolean;
}

export interface FlowersAppHandle {
  root: HTMLElement;
  getState(): FlowerState;
  destroy(): void;
}

type EditMode = 'shape' | 'flower';

const DEFAULT_ROWS = ['1####2', '######', '######', '######', '######', '2####1'];

export function mountFlowers(target: HTMLElement, options?: FlowersMountOptions): FlowersAppHandle {
  const opts = options || {};
  const preset = opts.preset ? findFlowerPreset(opts.preset) : null;

  let initialRows: string[];
  if (opts.rows && opts.rows.length > 0) {
    initialRows = opts.rows;
  } else if (preset) {
    initialRows = preset.rows;
  } else {
    initialRows = DEFAULT_ROWS;
  }

  const cellSize = opts.cellSize ? opts.cellSize : 30;

  let state: FlowerState = parseFlowerRows(initialRows);
  let mode: EditMode = 'flower';
  let activeColor = 0;
  let busy = false;
  let cancelJob: (() => void) | null = null;
  let jobToken = 0;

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

  for (let i = 0; i < FLOWER_PRESETS.length; i++) {
    const option = el('option');
    option.value = FLOWER_PRESETS[i].id;
    option.textContent = FLOWER_PRESETS[i].name;
    presetSelect.appendChild(option);
  }
  presetSelect.value = preset ? preset.id : '';

  const sizeW = numberInput(state.board.w, 1, 20, 'wwps-num');
  const sizeH = numberInput(state.board.h, 1, 20, 'wwps-num');

  toolbar.appendChild(el('span', 'wwps-toolbar-label', '预设'));
  toolbar.appendChild(presetSelect);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '尺寸'));
  toolbar.appendChild(sizeW);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '×'));
  toolbar.appendChild(sizeH);

  // ---- 工具栏 2 ----
  const toolbar2 = el('div', 'wwps-toolbar');

  const modeShapeBtn = button('画场地', function (): void {
    setMode('shape');
  });
  const modeFlowerBtn = button('放花', function (): void {
    setMode('flower');
  });

  const clearFlowersBtn = button('清空花', function (): void {
    for (let i = 0; i < state.colors.length; i++) state.colors[i] = -1;
    refresh();
  });

  const clearBoardBtn = button('清空场地', function (): void {
    const w = state.board.w;
    const h = state.board.h;
    const colors = new Int8Array(w * h);
    for (let i = 0; i < colors.length; i++) colors[i] = -1;
    state = { board: createBoard(w, h, false), colors: colors };
    presetSelect.value = '';
    refresh();
  });

  const fillBoardBtn = button('填满场地', function (): void {
    const w = state.board.w;
    const h = state.board.h;
    if (!state.colors || state.colors.length !== w * h) {
      const colors = new Int8Array(w * h);
      for (let i = 0; i < colors.length; i++) colors[i] = -1;
      state = { board: createBoard(w, h, true), colors: colors };
    } else {
      state = { board: createBoard(w, h, true), colors: state.colors };
    }
    refresh();
  });

  const asciiBtn = button('ASCII', function (): void {
    asciiPanel.hidden = !asciiPanel.hidden;
    if (!asciiPanel.hidden) syncAsciiFromState();
  });

  toolbar2.appendChild(modeShapeBtn);
  toolbar2.appendChild(modeFlowerBtn);
  toolbar2.appendChild(clearFlowersBtn);
  toolbar2.appendChild(clearBoardBtn);
  toolbar2.appendChild(fillBoardBtn);
  toolbar2.appendChild(asciiBtn);

  // ---- 调色板 ----
  const palette = el('div', 'wwps-palette');
  const swatches: HTMLButtonElement[] = [];

  function selectColor(index: number): void {
    activeColor = index;
    for (let i = 0; i < swatches.length; i++) {
      swatches[i].className = 'wwps-swatch' + (i === index ? ' wwps-swatch--active' : '');
    }
  }

  for (let i = 0; i < FLOWER_COLORS.length; i++) {
    const swatch = el('button', 'wwps-swatch');
    swatch.type = 'button';
    swatch.style.backgroundColor = FLOWER_COLORS[i].deep;
    swatch.setAttribute('title', '颜色 ' + String(i + 1));
    swatch.addEventListener('click', makeSwatchHandler(i));
    palette.appendChild(swatch);
    swatches.push(swatch);
  }

  function makeSwatchHandler(index: number): () => void {
    return function (): void {
      selectColor(index);
    };
  }

  // ---- 网格 ----
  const gridHost = el('div', 'wwps-editor-host');
  const grid = createFlowerGrid({ cellSize: cellSize, editable: true, onCell: handleCell });
  gridHost.appendChild(grid.root);

  // ---- ASCII ----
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
    state = parseFlowerRows(rows);
    presetSelect.value = '';
    syncSizeInputs();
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
    '点号或空格 = 场地外；井号 = 场地内空格；数字 1-9 = 花（也可用字母 a-i）。'
  );

  asciiPanel.appendChild(asciiArea);
  asciiPanel.appendChild(asciiActions);
  asciiPanel.appendChild(asciiHint);

  leftCol.appendChild(toolbar);
  leftCol.appendChild(toolbar2);
  leftCol.appendChild(palette);
  leftCol.appendChild(gridHost);
  leftCol.appendChild(asciiPanel);

  // ---- 右列 ----
  const status = el('div', 'wwps-status');
  const issueList = el('ul', 'wwps-issues');
  const hint = el('p', 'wwps-hint');

  const fillRow = el('label', 'wwps-check');
  const fillToggle = el('input');
  fillToggle.type = 'checkbox';
  fillRow.appendChild(fillToggle);
  fillRow.appendChild(el('span', '', '必须填满所有空格（经典 Numberlink）'));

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
  rightCol.appendChild(issueList);
  rightCol.appendChild(fillRow);
  rightCol.appendChild(hint);
  rightCol.appendChild(actions);

  // ---- 结果 ----
  const resultHost = el('div', 'wwps-results');
  const resultSummary = el('div', 'wwps-result-summary');
  const resultGridHost = el('div', 'wwps-result-preview');
  const resultGrid = createFlowerGrid({ cellSize: cellSize, editable: false });
  resultGridHost.appendChild(resultGrid.root);

  resultHost.appendChild(resultSummary);
  resultHost.appendChild(resultGridHost);

  target.appendChild(leftCol);
  target.appendChild(rightCol);
  target.appendChild(resultHost);

  // ---- 行为 ----
  function setMode(next: EditMode): void {
    mode = next;
    modeShapeBtn.className = 'wwps-btn' + (next === 'shape' ? ' wwps-btn--active' : '');
    modeFlowerBtn.className = 'wwps-btn' + (next === 'flower' ? ' wwps-btn--active' : '');
    hint.textContent =
      next === 'shape'
        ? '画场地：点击格子把它加入 / 移出场地。'
        : '放花：先选颜色，再点格子放花；点已有花会移除。';
  }

  function handleCell(index: number): void {
    if (mode === 'shape') {
      if (state.board.cells[index]) {
        state.board.cells[index] = 0;
        state.board.playable -= 1;
        state.colors[index] = -1;
      } else {
        state.board.cells[index] = 1;
        state.board.playable += 1;
      }
    } else {
      if (!state.board.cells[index]) {
        state.board.cells[index] = 1;
        state.board.playable += 1;
      }
      state.colors[index] = state.colors[index] >= 0 ? -1 : activeColor;
    }

    presetSelect.value = '';
    syncSizeInputs();
    refresh();
  }

  function syncSizeInputs(): void {
    sizeW.value = String(state.board.w);
    sizeH.value = String(state.board.h);
  }

  function syncAsciiFromState(): void {
    const lines: string[] = flowersToRows(state);
    asciiArea.value = lines.join('\n');
  }

  function refresh(): void {
    if (cancelJob) {
      jobToken++;
      const cancel = cancelJob;
      cancelJob = null;
      cancel();
      busy = false;
      solveBtn.textContent = '求解';
    }

    grid.render(state, null);

    const counts = countFlowers(state);
    let total = 0;
    let kinds = 0;
    for (let i = 0; i < counts.length; i++) {
      total += counts[i];
      if (counts[i] > 0) kinds++;
    }

    status.textContent =
      '场地 ' + String(state.board.playable) + ' 格 · 花 ' + String(total) + ' 朵 / ' + String(kinds) + ' 种颜色';
    status.className = 'wwps-status ' + (state.board.playable > 0 ? 'wwps-status--ok' : 'wwps-status--bad');

    const issues: FlowerIssue[] = validateFlowerState(state);
    clearNode(issueList);
    for (let i = 0; i < issues.length; i++) {
      issueList.appendChild(el('li', issues[i].level === 'warn' ? 'wwps-issue--warn' : '', issues[i].message));
    }

    solveBtn.disabled = busy || hasFlowerError(issues);

    if (!asciiPanel.hidden) syncAsciiFromState();

    resultSummary.textContent = '';
    resultGridHost.style.display = 'none';
  }

  function runSolve(): void {
    const issues = validateFlowerState(state);
    if (hasFlowerError(issues)) return;

    if (cancelJob) {
      const cancel = cancelJob;
      cancelJob = null;
      cancel();
    }

    const snapshot = cloneFlowerState(state);
    const token = jobToken + 1;
    jobToken = token;

    busy = true;
    solveBtn.disabled = true;
    solveBtn.textContent = '求解中…';
    resultSummary.textContent = '正在求解…';
    resultGridHost.style.display = 'none';

    const handle = solveFlowersAsync(
      snapshot,
      { limit: 1, fillAll: fillToggle.checked, maxNodes: 20000000, timeLimitMs: 2000 },
      function (result): void {
        if (token !== jobToken) return;
        cancelJob = null;
        busy = false;
        solveBtn.disabled = false;
        solveBtn.textContent = '求解';
        renderResult(result, snapshot);
      }
    );

    if (token === jobToken) cancelJob = handle;
  }

  function renderResult(result: FlowerSolveResult, source: FlowerState): void {
    resultGridHost.style.display = '';

    if (result.solutions.length === 0) {
      let text: string;
      if (result.aborted || result.timedOut) {
        text =
          '在搜索预算内没有找到解（已搜索 ' +
          String(result.nodes) +
          ' 步 / ' +
          String(result.elapsedMs) +
          ' ms）。这个谜题可能规模偏大，或者本来就无解。可以试试：减少颜色、缩小场地，或取消「必须填满」。';
      } else {
        text = '这个局面无解。';
        if (fillToggle.checked) text += '可以试试取消「必须填满所有空格」。';
      }
      resultSummary.textContent = text;
      resultGridHost.style.display = 'none';
      return;
    }

    let text = '找到解 · 搜索 ' + String(result.nodes) + ' 个节点 · 用时 ' + String(result.elapsedMs) + ' ms';
    if (result.aborted) text += '（达到搜索预算，不保证是最短的解）';
    resultSummary.textContent = text;
    resultGrid.render(source, result.solutions[0]);
  }

  presetSelect.addEventListener('change', function (): void {
    const picked = findFlowerPreset(presetSelect.value);
    if (!picked) return;
    state = parseFlowerRows(picked.rows);
    fillToggle.checked = picked.fillAll;
    syncSizeInputs();
    refresh();
  });

  function applySize(): void {
    const w = Math.max(1, Math.min(20, parseInt(sizeW.value, 10) || 1));
    const h = Math.max(1, Math.min(20, parseInt(sizeH.value, 10) || 1));
    state = resizeFlowerState(state, w, h);
    presetSelect.value = '';
    syncSizeInputs();
    refresh();
  }

  sizeW.addEventListener('change', applySize);
  sizeH.addEventListener('change', applySize);

  fillToggle.checked = preset ? preset.fillAll : false;

  selectColor(activeColor);
  setMode(mode);
  syncSizeInputs();
  refresh();
  if (!asciiPanel.hidden) syncAsciiFromState();

  return {
    root: target,
    getState: function (): FlowerState {
      return state;
    },
    destroy: function (): void {
      jobToken++;
      if (cancelJob) {
        const cancel = cancelJob;
        cancelJob = null;
        cancel();
      }
      grid.destroy();
      resultGrid.destroy();
      clearNode(target);
    },
  };
}
