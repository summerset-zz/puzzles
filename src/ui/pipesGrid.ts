import { candidateMasks, maskChar } from '../core/pipes';
import type { PipeSolution, PipeState } from '../core/pipes';

export interface PipesGridOptions {
  cellSize?: number;
  editable?: boolean;
  onCell?: (index: number) => void;
}

export interface PipesGrid {
  root: HTMLElement;
  render(state: PipeState, solution: PipeSolution | null): void;
  setEditable(editable: boolean): void;
  destroy(): void;
}

export function createPipesGrid(options?: PipesGridOptions): PipesGrid {
  const opts = options || {};
  const cellSize = opts.cellSize ? opts.cellSize : 32;
  const onCell = opts.onCell ? opts.onCell : null;
  let editable = opts.editable !== false;

  const root = document.createElement('div');
  root.className = 'wwps-pipegrid' + (editable ? ' wwps-pipegrid--editable' : '');

  function findIndex(target: EventTarget | null): number {
    let node = target as HTMLElement | null;
    while (node && node !== root) {
      const raw = node.getAttribute ? node.getAttribute('data-i') : null;
      if (raw !== null && raw !== undefined) {
        const index = parseInt(raw, 10);
        return isNaN(index) ? -1 : index;
      }
      node = node.parentNode as HTMLElement | null;
    }
    return -1;
  }

  function handleClick(event: Event): void {
    if (!editable || !onCell) return;
    const index = findIndex(event.target);
    if (index < 0) return;
    if (event.cancelable) event.preventDefault();
    onCell(index);
  }

  root.addEventListener('click', handleClick);

  function render(state: PipeState, solution: PipeSolution | null): void {
    while (root.firstChild) root.removeChild(root.firstChild);

    const w = state.w;
    const h = state.h;
    root.style.gridTemplateColumns = 'repeat(' + w + ', ' + cellSize + 'px)';

    // 顶行：出口标记
    for (let x = 0; x < w; x++) {
      const node = document.createElement('div');
      node.className = 'wwps-pmarkrow';
      if (x === state.exitCol) {
        node.className += ' wwps-pmark wwps-pmark--exit';
        node.textContent = '\u25B3';
        node.setAttribute('title', '出口（水从这里流出）');
      }
      root.appendChild(node);
    }

    const solved = solution !== null;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const index = y * w + x;
        const node = document.createElement('div');
        node.setAttribute('data-i', String(index));
        node.style.width = cellSize + 'px';
        node.style.height = cellSize + 'px';
        node.className = 'wwps-pcell';

        let mask: number;
        if (solved && solution) {
          mask = solution.masks[index];
        } else {
          mask = candidateMasks(state.types[index])[0];
        }

        if (mask > 0) {
          node.textContent = maskChar(mask);
          if (solved) node.className += ' wwps-pcell--water';
        } else if (solved) {
          node.className += ' wwps-pcell--hidden';
        } else {
          node.className += ' wwps-pcell--empty';
        }

        root.appendChild(node);
      }
    }

    // 底行：入口标记
    for (let x = 0; x < w; x++) {
      const node = document.createElement('div');
      node.className = 'wwps-pmarkrow';
      if (x === state.entryCol) {
        node.className += ' wwps-pmark wwps-pmark--entry';
        node.textContent = '\u25B2';
        node.setAttribute('title', '入口（水从这里进入）');
      }
      root.appendChild(node);
    }
  }

  return {
    root: root,
    render: render,
    setEditable: function (next: boolean): void {
      editable = next;
      root.className = 'wwps-pipegrid' + (next ? ' wwps-pipegrid--editable' : '');
    },
    destroy: function (): void {
      root.removeEventListener('click', handleClick);
    },
  };
}
