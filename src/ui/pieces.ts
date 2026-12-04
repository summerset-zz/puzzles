import { PIECE_KINDS, PIECE_LABELS, createPieceCounts, getOrientations } from '../core/geometry';
import type { PieceCounts, PieceKind } from '../core/geometry';
import { PIECE_COLORS } from './colors';

export interface PiecePanel {
  root: HTMLElement;
  getCounts(): PieceCounts;
  setCounts(counts: PieceCounts): void;
}

function createPreview(kind: PieceKind): HTMLElement {
  const ori = getOrientations(kind)[0];
  const wrap = document.createElement('span');
  wrap.className = 'wwps-piece-preview';
  wrap.style.gridTemplateColumns = 'repeat(' + ori.w + ', 9px)';
  wrap.style.gridTemplateRows = 'repeat(' + ori.h + ', 9px)';
  wrap.style.color = PIECE_COLORS[kind];

  for (let y = 0; y < ori.h; y++) {
    for (let x = 0; x < ori.w; x++) {
      let filled = false;
      for (let k = 0; k < ori.cells.length; k++) {
        if (ori.cells[k].x === x && ori.cells[k].y === y) {
          filled = true;
          break;
        }
      }
      const dot = document.createElement('i');
      dot.className = filled ? 'wwps-piece-dot wwps-piece-dot--on' : 'wwps-piece-dot';
      wrap.appendChild(dot);
    }
  }

  return wrap;
}

export function createPiecePanel(initial: PieceCounts, onChange: () => void): PiecePanel {
  const counts = createPieceCounts(initial);
  const inputs: { [key: string]: HTMLInputElement } = {};

  const root = document.createElement('div');
  root.className = 'wwps-pieces';

  function commit(kind: PieceKind, input: HTMLInputElement): void {
    let value = parseInt(input.value, 10);
    if (isNaN(value) || value < 0) value = 0;
    counts[kind] = value;
    if (input.value !== String(value)) input.value = String(value);
    onChange();
  }

  for (let i = 0; i < PIECE_KINDS.length; i++) {
    const kind = PIECE_KINDS[i];

    const row = document.createElement('label');
    row.className = 'wwps-piece-row';

    const name = document.createElement('span');
    name.className = 'wwps-piece-name';
    name.textContent = PIECE_LABELS[kind];

    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'wwps-num';
    input.min = '0';
    input.max = '99';
    input.step = '1';
    input.value = String(counts[kind]);

    bindChange(kind, input);

    row.appendChild(createPreview(kind));
    row.appendChild(name);
    row.appendChild(input);
    root.appendChild(row);

    inputs[kind] = input;
  }

  function bindChange(kind: PieceKind, input: HTMLInputElement): void {
    input.addEventListener('input', function (): void {
      commit(kind, input);
    });
    input.addEventListener('change', function (): void {
      commit(kind, input);
    });
  }

  return {
    root: root,
    getCounts: function (): PieceCounts {
      return counts;
    },
    setCounts: function (next: PieceCounts): void {
      const copy = createPieceCounts(next);
      for (let i = 0; i < PIECE_KINDS.length; i++) {
        const kind = PIECE_KINDS[i];
        counts[kind] = copy[kind];
        inputs[kind].value = String(copy[kind]);
      }
    },
  };
}
