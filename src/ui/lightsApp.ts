import { createBoard } from '../core/board';
import {
  cloneLightsState,
  countOn,
  createLightsState,
  isAllOff,
  lightsToRows,
  parseLightsRows,
  pressAt,
  resizeLightsState,
  solveLights,
} from '../core/lights';
import type { LightsSolveResult, LightsState } from '../core/lights';
import { LIGHTS_PRESETS, findLightsPreset } from '../presets';
import { button, clearNode, el, numberInput } from './dom';
import { createLightsGrid } from './lightsGrid';

export interface LightsMountOptions {
  preset?: string;
  rows?: string[];
  cellSize?: number;
  showAscii?: boolean;
}

export interface LightsAppHandle {
  root: HTMLElement;
  getState(): LightsState;
  destroy(): void;
}

type EditMode = 'shape' | 'lights';

const DEFAULT_ROWS = ['*****', '*****', '*****', '*****', '*****'];

export function mountLights(target: HTMLElement, options?: LightsMountOptions): LightsAppHandle {
  const opts = options || {};
  const preset = opts.preset ? findLightsPreset(opts.preset) : null;

  let initialRows: string[];
  if (opts.rows && opts.rows.length > 0) {
    initialRows = opts.rows;
  } else if (preset) {
    initialRows = preset.rows;
  } else {
    initialRows = DEFAULT_ROWS;
  }

  const cellSize = opts.cellSize ? opts.cellSize : 28;

  let state: LightsState = parseLightsRows(initialRows);
  let mode: EditMode = 'lights';

  let result: LightsSolveResult | null = null;
  let solutionIndex = 0;
  let demoTimer: number | null = null;
  let demoState: LightsState | null = null;
  let demoIndex = 0;

  // ---- 容器 ----
  target.className = (target.className ? target.className + ' ' : '') + 'wwps';
  clearNode(target);

  const leftCol = el('div', 'wwps-col wwps-col--left');
  const rightCol = el('div', 'wwps-col wwps-col--right');

  // ---- 工具栏 1：预设 / 尺寸 ----
  const toolbar = el('div', 'wwps-toolbar');
  const presetSelect = el('select', 'wwps-select');

  const customOption = el('option');
  customOption.value = '';
  customOption.textContent = '自定义';
  presetSelect.appendChild(customOption);

  for (let i = 0; i < LIGHTS_PRESETS.length; i++) {
    const option = el('option');
    option.value = LIGHTS_PRESETS[i].id;
    option.textContent = LIGHTS_PRESETS[i].name;
    presetSelect.appendChild(option);
  }
  presetSelect.value = preset ? preset.id : '';

  const sizeW = numberInput(state.board.w, 1, 40, 'wwps-num');
  const sizeH = numberInput(state.board.h, 1, 40, 'wwps-num');

  toolbar.appendChild(el('span', 'wwps-toolbar-label', '预设'));
  toolbar.appendChild(presetSelect);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '尺寸'));
  toolbar.appendChild(sizeW);
  toolbar.appendChild(el('span', 'wwps-toolbar-label', '×'));
  toolbar.appendChild(sizeH);

  // ---- 工具栏 2：编辑模式 / 快捷操作 ----
  const toolbar2 = el('div', 'wwps-toolbar');

  const modeShapeBtn = button('画形状', function (): void {
    setMode('shape');
  });
  const modeLightsBtn = button('点灯', function (): void {
    setMode('lights');
  });

  const clearBtn = button('清空场地', function (): void {
    state = createLightsState(createBoard(state.board.w, state.board.h, false), false);
    presetSelect.value = '';
    refresh();
  });
  const fillBtn = button('填满场地', function (): void {
    const lights = new Uint8Array(state.board.w * state.board.h);
    state = { board: createBoard(state.board.w, state.board.h, true), lights: lights };
    presetSelect.value = '';
    refresh();
  });
  const allOffBtn = button('全灭', function (): void {
    state = createLightsState(state.board, false);
    refresh();
  });
  const allOnBtn = button('全亮', function (): void {
    state = createLightsState(state.board, true);
    refresh();
  });

  const asciiBtn = button('ASCII', function (): void {
    asciiPanel.hidden = !asciiPanel.hidden;
    if (!asciiPanel.hidden) syncAsciiFromState();
  });

  toolbar2.appendChild(modeShapeBtn);
  toolbar2.appendChild(modeLightsBtn);
  toolbar2.appendChild(clearBtn);
  toolbar2.appendChild(fillBtn);
  toolbar2.appendChild(allOffBtn);
  toolbar2.appendChild(allOnBtn);
  toolbar2.appendChild(asciiBtn);

  // ---- 网格 ----
  const gridHost = el('div', 'wwps-editor-host');
  const grid = createLightsGrid({ cellSize: cellSize, editable: true, onCell: handleCell });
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
    state = parseLightsRows(rows);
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
    '点号或空格 = 场地外；井号 = 场地内灯灭；星号 = 场地内灯亮。行首空格保留。'
  );

  asciiPanel.appendChild(asciiArea);
  asciiPanel.appendChild(asciiActions);
  asciiPanel.appendChild(asciiHint);

  leftCol.appendChild(toolbar);
  leftCol.appendChild(toolbar2);
  leftCol.appendChild(gridHost);
  leftCol.appendChild(asciiPanel);

  // ---- 右列：状态 / 说明 / 求解 ----
  const status = el('div', 'wwps-status');
  const hint = el('p', 'wwps-hint');
  const legend = el('div', 'wwps-legend');
  const legendOn = el('span', 'wwps-legend-item');
  legendOn.appendChild(el('i', 'wwps-legend-dot wwps-legend-dot--on'));
  legendOn.appendChild(el('span', '', '灯亮'));
  const legendOff = el('span', 'wwps-legend-item');
  legendOff.appendChild(el('i', 'wwps-legend-dot wwps-legend-dot--off'));
  legendOff.appendChild(el('span', '', '灯灭'));
  legend.appendChild(legendOn);
  legend.appendChild(legendOff);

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
  rightCol.appendChild(legend);
  rightCol.appendChild(hint);
  rightCol.appendChild(actions);

  // ---- 结果 ----
  const resultHost = el('div', 'wwps-results');
  const resultSummary = el('div', 'wwps-result-summary');

  const resultNav = el('div', 'wwps-nav');
  const prevBtn = button('‹ 上一个', function (): void {
    stepSolution(-1);
  });
  const nextBtn = button('下一个 ›', function (): void {
    stepSolution(1);
  });
  const counter = el('span', 'wwps-nav-counter');
  const demoBtn = button('演示', function (): void {
    startDemo();
  });
  resultNav.appendChild(prevBtn);
  resultNav.appendChild(counter);
  resultNav.appendChild(nextBtn);
  resultNav.appendChild(demoBtn);

  const demoText = el('div', 'wwps-result-summary');

  const resultGridHost = el('div', 'wwps-result-preview');
  const resultGrid = createLightsGrid({ cellSize: cellSize, editable: false });
  resultGridHost.appendChild(resultGrid.root);

  resultHost.appendChild(resultSummary);
  resultHost.appendChild(resultNav);
  resultHost.appendChild(demoText);
  resultHost.appendChild(resultGridHost);

  target.appendChild(leftCol);
  target.appendChild(rightCol);
  target.appendChild(resultHost);

  // ---- 行为 ----
  function setMode(next: EditMode): void {
    mode = next;
    modeShapeBtn.className = 'wwps-btn' + (next === 'shape' ? ' wwps-btn--active' : '');
    modeLightsBtn.className = 'wwps-btn' + (next === 'lights' ? ' wwps-btn--active' : '');
    hint.textContent =
      next === 'shape'
        ? '画形状：点击格子把它加入 / 移出场地。'
        : '点灯：点击场地内的格子切换亮 / 灭。';
  }

  function handleCell(index: number): void {
    if (mode === 'shape') {
      if (state.board.cells[index]) {
        state.board.cells[index] = 0;
        state.board.playable -= 1;
        state.lights[index] = 0;
      } else {
        state.board.cells[index] = 1;
        state.board.playable += 1;
      }
    } else {
      if (!state.board.cells[index]) return;
      state.lights[index] = state.lights[index] ? 0 : 1;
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
    asciiArea.value = lightsToRows(state).join('\n');
  }

  function stopDemo(): void {
    if (demoTimer !== null) {
      clearInterval(demoTimer);
      demoTimer = null;
    }
  }

  function refresh(): void {
    stopDemo();
    demoState = null;
    demoIndex = 0;
    result = null;
    solutionIndex = 0;

    grid.render(state, null);

    const on = countOn(state);
    status.textContent =
      '场地 ' + String(state.board.playable) + ' 格 · 亮灯 ' + String(on) + ' 盏';
    status.className = 'wwps-status ' + (state.board.playable > 0 ? 'wwps-status--ok' : 'wwps-status--bad');

    solveBtn.disabled = state.board.playable === 0;

    if (!asciiPanel.hidden) syncAsciiFromState();

    clearResult();
  }

  function clearResult(): void {
    resultSummary.textContent = '';
    demoText.textContent = '';
    resultNav.style.display = 'none';
    resultGridHost.style.display = 'none';
  }

  function currentSolution(): number[] | null {
    if (!result) return null;
    if (solutionIndex < 0 || solutionIndex >= result.solutions.length) return null;
    return result.solutions[solutionIndex];
  }

  function renderResult(): void {
    if (!result) return;

    if (result.solutions.length === 0) {
      resultSummary.textContent = isAllOff(state)
        ? '灯已经全灭了，不用按任何格子。'
        : '这个局面无解 —— 换一批初始灯态试试。';
      demoText.textContent = '';
      resultNav.style.display = 'none';
      resultGridHost.style.display = 'none';
      return;
    }

    const solution = currentSolution();
    if (!solution) return;

    let text =
      '共 ' +
      String(result.totalSolutions) +
      ' 个解' +
      (result.complete ? '' : '（只枚举了前 ' + String(result.solutions.length) + ' 个）') +
      ' · 最少按 ' +
      String(result.solutions[0].length) +
      ' 次 · 用时 ' +
      String(result.elapsedMs) +
      ' ms';
    resultSummary.textContent = text;

    counter.textContent =
      String(solutionIndex + 1) + ' / ' + String(result.solutions.length) + '（' + String(solution.length) + ' 步）';
    prevBtn.disabled = solutionIndex <= 0;
    nextBtn.disabled = solutionIndex >= result.solutions.length - 1;

    resultNav.style.display = 'flex';
    resultGridHost.style.display = '';
    demoText.textContent = '顺序无关：依次点击带编号的格子即可，从 1 开始。';
    resultGrid.render(state, solution);
  }

  function runSolve(): void {
    stopDemo();
    demoState = null;
    demoIndex = 0;
    solutionIndex = 0;
    result = solveLights(state, { maxSolutions: 64 });
    renderResult();
  }

  function stepSolution(delta: number): void {
    if (!result) return;
    const next = solutionIndex + delta;
    if (next < 0 || next >= result.solutions.length) return;
    stopDemo();
    demoState = null;
    demoIndex = 0;
    solutionIndex = next;
    renderResult();
  }

  function updateDemoText(solution: number[]): void {
    if (!demoState) return;
    demoText.textContent =
      '演示中 ' +
      String(demoIndex) +
      ' / ' +
      String(solution.length) +
      ' · 还剩 ' +
      String(countOn(demoState)) +
      ' 盏亮';
  }

  function startDemo(): void {
    const solution = currentSolution();
    if (!solution || solution.length === 0) {
      if (solution) demoText.textContent = '这个解不需要按任何格子。';
      return;
    }

    stopDemo();
    demoState = cloneLightsState(state);
    demoIndex = 0;
    updateDemoText(solution);
    resultGrid.render(demoState, null);

    demoTimer = setInterval(function (): void {
      if (!demoState || !solution) return;

      if (demoIndex >= solution.length) {
        stopDemo();
        resultGrid.render(demoState, null);
        demoText.textContent = isAllOff(demoState)
          ? '演示结束：所有灯已熄灭。'
          : '演示结束：仍有灯亮着（理论上不该发生，请反馈）。';
        return;
      }

      pressAt(demoState, solution[demoIndex]);
      demoIndex++;
      resultGrid.render(demoState, null);
      updateDemoText(solution);
    }, 420);
  }

  presetSelect.addEventListener('change', function (): void {
    const picked = findLightsPreset(presetSelect.value);
    if (!picked) return;
    state = parseLightsRows(picked.rows);
    syncSizeInputs();
    refresh();
  });

  function applySize(): void {
    const w = Math.max(1, Math.min(40, parseInt(sizeW.value, 10) || 1));
    const h = Math.max(1, Math.min(40, parseInt(sizeH.value, 10) || 1));
    state = resizeLightsState(state, w, h);
    presetSelect.value = '';
    syncSizeInputs();
    refresh();
  }

  sizeW.addEventListener('change', applySize);
  sizeH.addEventListener('change', applySize);

  setMode(mode);
  syncSizeInputs();
  refresh();
  if (!asciiPanel.hidden) syncAsciiFromState();

  return {
    root: target,
    getState: function (): LightsState {
      return state;
    },
    destroy: function (): void {
      stopDemo();
      grid.destroy();
      resultGrid.destroy();
      clearNode(target);
    },
  };
}
