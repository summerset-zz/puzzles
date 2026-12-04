import type { LightsState } from '../core/lights';

export interface LightsGridOptions {
  cellSize?: number;
  editable?: boolean;
  onCell?: (index: number) => void;
}

export interface LightsGrid {
  root: HTMLElement;
  render(state: LightsState, presses: number[] | null): void;
  setEditable(editable: boolean): void;
  destroy(): void;
}

export function createLightsGrid(options?: LightsGridOptions): LightsGrid {
  const opts = options || {};
  const cellSize = opts.cellSize ? opts.cellSize : 28;
  const onCell = opts.onCell ? opts.onCell : null;
  let editable = opts.editable !== false;

  const root = document.createElement('div');
  root.className = 'wwps-lightgrid' + (editable ? ' wwps-lightgrid--editable' : '');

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

  function render(state: LightsState, presses: number[] | null): void {
    while (root.firstChild) root.removeChild(root.firstChild);

    const w = state.board.w;
    const h = state.board.h;
    root.style.gridTemplateColumns = 'repeat(' + w + ', ' + cellSize + 'px)';

    const order: { [key: string]: number } = {};
    if (presses) {
      for (let i = 0; i < presses.length; i++) order[String(presses[i])] = i + 1;
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const index = y * w + x;
        const node = document.createElement('div');
        node.setAttribute('data-i', String(index));
        node.style.width = cellSize + 'px';
        node.style.height = cellSize + 'px';

        if (!state.board.cells[index]) {
          node.className = 'wwps-light wwps-light--wall';
        } else if (state.lights[index]) {
          node.className = 'wwps-light wwps-light--on';
        } else {
          node.className = 'wwps-light wwps-light--off';
        }

        const mark = order[String(index)];
        if (mark !== undefined) {
          node.className += ' wwps-light--pressed';
          const label = document.createElement('span');
          label.className = 'wwps-press-mark';
          label.textContent = String(mark);
          node.appendChild(label);
        }

        root.appendChild(node);
      }
    }
  }

  return {
    root: root,
    render: render,
    setEditable: function (next: boolean): void {
      editable = next;
      root.className = 'wwps-lightgrid' + (next ? ' wwps-lightgrid--editable' : '');
    },
    destroy: function (): void {
      root.removeEventListener('click', handleClick);
    },
  };
}
