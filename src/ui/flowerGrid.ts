import type { FlowerSolution, FlowerState } from '../core/flowers';

export interface FlowerColor {
  deep: string;
  light: string;
}

/** 9 种花色：deep 用于花本身，light 用于连线（暗色主题：连线用同色暗底 + 亮色文字）。 */
export const FLOWER_COLORS: FlowerColor[] = [
  { deep: '#c0392b', light: '#4a1d18' },
  { deep: '#1f6feb', light: '#16325c' },
  { deep: '#1a7f37', light: '#14361d' },
  { deep: '#b58105', light: '#40300f' },
  { deep: '#8250df', light: '#2e1d54' },
  { deep: '#0f8b8d', light: '#0f3334' },
  { deep: '#bf3989', light: '#45162f' },
  { deep: '#8b5e34', light: '#34220f' },
  { deep: '#4b6584', light: '#1e2733' },
];

export interface FlowerGridOptions {
  cellSize?: number;
  editable?: boolean;
  onCell?: (index: number) => void;
}

export interface FlowerGrid {
  root: HTMLElement;
  render(state: FlowerState, solution: FlowerSolution | null): void;
  setEditable(editable: boolean): void;
  destroy(): void;
}

export function createFlowerGrid(options?: FlowerGridOptions): FlowerGrid {
  const opts = options || {};
  const cellSize = opts.cellSize ? opts.cellSize : 30;
  const onCell = opts.onCell ? opts.onCell : null;
  let editable = opts.editable !== false;

  const root = document.createElement('div');
  root.className = 'wwps-flowergrid' + (editable ? ' wwps-flowergrid--editable' : '');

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

  function render(state: FlowerState, solution: FlowerSolution | null): void {
    while (root.firstChild) root.removeChild(root.firstChild);

    const w = state.board.w;
    const h = state.board.h;
    const total = w * h;
    root.style.gridTemplateColumns = 'repeat(' + w + ', ' + cellSize + 'px)';

    const pathColor = new Int8Array(total);
    for (let i = 0; i < total; i++) pathColor[i] = -1;

    if (solution) {
      for (let k = 0; k < solution.paths.length; k++) {
        const path = solution.paths[k];
        for (let i = 0; i < path.length; i++) pathColor[path[i]] = k;
      }
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const index = y * w + x;
        const node = document.createElement('div');
        node.setAttribute('data-i', String(index));
        node.style.width = cellSize + 'px';
        node.style.height = cellSize + 'px';

        if (!state.board.cells[index]) {
          node.className = 'wwps-fcell wwps-fcell--wall';
        } else {
          const flower = state.colors[index];
          if (flower >= 0) {
            const color = FLOWER_COLORS[flower % FLOWER_COLORS.length];
            node.className = 'wwps-fcell wwps-fcell--flower';
            node.style.backgroundColor = color.deep;
            node.style.borderColor = color.deep;
            node.textContent = String(flower + 1);
          } else if (pathColor[index] >= 0) {
            const pc = pathColor[index];
            const color = FLOWER_COLORS[pc % FLOWER_COLORS.length];
            node.className = 'wwps-fcell wwps-fcell--path';
            node.style.backgroundColor = color.light;
            node.style.color = color.deep;
            node.textContent = String(pc + 1);
          } else {
            node.className = 'wwps-fcell wwps-fcell--empty';
          }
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
      root.className = 'wwps-flowergrid' + (next ? ' wwps-flowergrid--editable' : '');
    },
    destroy: function (): void {
      root.removeEventListener('click', handleClick);
    },
  };
}
