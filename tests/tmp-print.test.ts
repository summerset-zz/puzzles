import { it } from 'vitest';
import { beamCellSet, parseMirrorRows, solveMirrors } from '../src/core/mirrors';
import { MIRROR_PRESETS } from '../src/presets';

const ORI_ASCII = ['\\', '|', '/', '-'];

it('打印反光镜解 (ascii)', function () {
  for (const item of MIRROR_PRESETS) {
    const state = parseMirrorRows(item.rows, item.entrySide, item.entryIndex, item.exitSide, item.exitIndex);
    const result = solveMirrors(state, { maxNodes: 3000000, timeLimitMs: 8000 });
    if (!result.solution) {
      console.log('PRINT[' + item.id + '] no solution');
      continue;
    }
    const s = result.solution;
    const onBeam = beamCellSet(s);
    const lines: string[] = [];
    for (let y = 0; y < state.h; y++) {
      let row = '';
      for (let x = 0; x < state.w; x++) {
        const i = y * state.w + x;
        if (state.cells[i] === 1) row += '#';
        else if (state.cells[i] === 2) row += s.orient[i] >= 0 ? ORI_ASCII[s.orient[i]] : '?';
        else row += onBeam.indexOf(i) >= 0 ? '*' : '.';
      }
      lines.push(row);
    }
    console.log('PRINT ' + item.id + ' mirrors=' + s.usedMirrors + ' beam=' + s.length + ' nodes=' + result.nodes);
    console.log(lines.join('\n'));
    // 光路顺序
    const seq: string[] = [];
    for (let k = 0; k < s.beam.length; k++) {
      const i = s.beam[k];
      seq.push('(' + (i % state.w) + ',' + Math.floor(i / state.w) + ')');
    }
    console.log('PATH ' + seq.join(' '));
  }
});
