import { mount } from './ui/shell';

export { mount };
export {
  PRESETS,
  findPreset,
  LIGHTS_PRESETS,
  findLightsPreset,
  FLOWER_PRESETS,
  findFlowerPreset,
  PIPE_PRESETS,
  findPipePreset,
} from './presets';
export { parseBoard, boardToRows } from './core/board';
export { parseLightsRows, lightsToRows, solveLights } from './core/lights';
export { parseFlowerRows, flowersToRows, solveFlowers } from './core/flowers';
export { parsePipeRows, pipesToRows, solvePipes } from './core/pipes';
export { solve } from './core/solver';
export { validatePuzzle } from './core/validate';

export const version = '0.4.0';

/**
 * 自动挂载：
 *   <div data-wwps></div>                         → 方块拼图，默认场地
 *   <div data-wwps="cross-8x8"></div>             → 方块拼图，指定预设
 *   <div data-wwps data-wwps-tab="lights"></div>  → 直接打开关灯页
 *
 * 页签也可以由地址参数控制：`?wwps=lights`（或 `#...&wwps=lights`）。
 */
function autoMount(): void {
  const nodes = document.querySelectorAll<HTMLElement>('[data-wwps]');
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.getAttribute('data-wwps-ready') === '1') continue;

    const presetId = node.getAttribute('data-wwps');
    const tab = node.getAttribute('data-wwps-tab');

    node.setAttribute('data-wwps-ready', '1');
    mount(node, {
      tab: tab ? tab : undefined,
      pack: presetId ? { preset: presetId } : undefined,
    });
  }
}

function ready(fn: () => void): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fn);
  } else {
    fn();
  }
}

ready(autoMount);
