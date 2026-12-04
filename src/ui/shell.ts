import { mount as mountPack } from './app';
import type { AppHandle, MountOptions as PackMountOptions } from './app';
import { mountLights } from './lightsApp';
import type { LightsAppHandle, LightsMountOptions } from './lightsApp';
import { mountFlowers } from './flowersApp';
import type { FlowersAppHandle, FlowersMountOptions } from './flowersApp';
import { mountPipes } from './pipesApp';
import type { PipesAppHandle, PipesMountOptions } from './pipesApp';
import { clearNode, el } from './dom';

export type TabId = 'pack' | 'lights' | 'flowers' | 'pipes';

export interface ShellOptions {
  /** 初始打开的页；不传则读 URL 参数 `?wwps=lights`。 */
  tab?: string;
  /** 切换页时是否把 `wwps` 参数写回地址栏，方便分享。默认 true。 */
  syncUrl?: boolean;
  pack?: PackMountOptions;
  lights?: LightsMountOptions;
  flowers?: FlowersMountOptions;
  pipes?: PipesMountOptions;
}

export interface ShellHandle {
  root: HTMLElement;
  setTab(tab: TabId): void;
  getTab(): TabId;
  destroy(): void;
}

const URL_PARAM = 'wwps';

function normalizeTab(value: string | null | undefined): TabId {
  if (!value) return 'pack';
  const lower = value.toLowerCase();
  if (lower === 'lights' || lower === 'light' || lower === '关灯') return 'lights';
  if (lower === 'flowers' || lower === 'flower' || lower === '花田') return 'flowers';
  if (lower === 'pipes' || lower === 'pipe' || lower === '水管' || lower === '接水管') return 'pipes';
  return 'pack';
}

function readParam(name: string): string | null {
  let search = window.location.search;
  if (!search && window.location.hash.indexOf('?') >= 0) {
    search = window.location.hash.substring(window.location.hash.indexOf('?'));
  }
  if (!search) return null;

  const source = search.charAt(0) === '?' ? search.substring(1) : search;
  if (!source) return null;

  const parts = source.split('&');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const eq = part.indexOf('=');
    const rawKey = eq < 0 ? part : part.substring(0, eq);
    let key = rawKey;
    let value = '';
    try {
      key = decodeURIComponent(rawKey);
      if (eq >= 0) value = decodeURIComponent(part.substring(eq + 1));
    } catch (err) {
      key = rawKey;
      value = eq >= 0 ? part.substring(eq + 1) : '';
    }
    if (key === name) return value;
  }
  return null;
}

function writeParam(name: string, value: string): void {
  try {
    const href = window.location.href;
    const hashIndex = href.indexOf('#');
    const withoutHash = hashIndex < 0 ? href : href.substring(0, hashIndex);
    const hash = hashIndex < 0 ? '' : href.substring(hashIndex);

    const queryIndex = withoutHash.indexOf('?');
    const base = queryIndex < 0 ? withoutHash : withoutHash.substring(0, queryIndex);
    const query = queryIndex < 0 ? '' : withoutHash.substring(queryIndex + 1);

    const parts = query ? query.split('&') : [];
    let found = false;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] === name || parts[i].indexOf(name + '=') === 0) {
        parts[i] = name + '=' + encodeURIComponent(value);
        found = true;
      }
    }
    if (!found) parts.push(name + '=' + encodeURIComponent(value));

    const next = base + '?' + parts.join('&') + hash;
    window.history.replaceState(null, '', next);
  } catch (err) {
    // file:// 或沙箱 iframe 里可能不允许改地址，忽略即可
  }
}

export function mount(target: HTMLElement, options?: ShellOptions): ShellHandle {
  const opts = options || {};
  const syncUrl = opts.syncUrl !== false;

  const fromUrl = readParam(URL_PARAM);
  let current: TabId = opts.tab ? normalizeTab(opts.tab) : normalizeTab(fromUrl);

  clearNode(target);

  const shell = el('div', 'wwps-shell');
  const tabs = el('div', 'wwps-tabs');

  const packTab = el('button', 'wwps-tab');
  packTab.type = 'button';
  packTab.textContent = '方块拼图';

  const lightsTab = el('button', 'wwps-tab');
  lightsTab.type = 'button';
  lightsTab.textContent = '关灯';

  const flowersTab = el('button', 'wwps-tab');
  flowersTab.type = 'button';
  flowersTab.textContent = '花田';

  const pipesTab = el('button', 'wwps-tab');
  pipesTab.type = 'button';
  pipesTab.textContent = '接水管';

  tabs.appendChild(packTab);
  tabs.appendChild(lightsTab);
  tabs.appendChild(flowersTab);
  tabs.appendChild(pipesTab);

  const packView = el('div', 'wwps-view');
  const lightsView = el('div', 'wwps-view');
  const flowersView = el('div', 'wwps-view');
  const pipesView = el('div', 'wwps-view');
  lightsView.hidden = true;
  flowersView.hidden = true;
  pipesView.hidden = true;

  shell.appendChild(tabs);
  shell.appendChild(packView);
  shell.appendChild(lightsView);
  shell.appendChild(flowersView);
  shell.appendChild(pipesView);
  target.appendChild(shell);

  let packHandle: AppHandle | null = null;
  let lightsHandle: LightsAppHandle | null = null;
  let flowersHandle: FlowersAppHandle | null = null;
  let pipesHandle: PipesAppHandle | null = null;

  function ensureMounted(tab: TabId): void {
    if (tab === 'pack' && !packHandle) {
      packHandle = mountPack(packView, opts.pack);
    }
    if (tab === 'lights' && !lightsHandle) {
      lightsHandle = mountLights(lightsView, opts.lights);
    }
    if (tab === 'flowers' && !flowersHandle) {
      flowersHandle = mountFlowers(flowersView, opts.flowers);
    }
    if (tab === 'pipes' && !pipesHandle) {
      pipesHandle = mountPipes(pipesView, opts.pipes);
    }
  }

  function highlight(tab: TabId): void {
    packTab.className = 'wwps-tab' + (tab === 'pack' ? ' wwps-tab--active' : '');
    lightsTab.className = 'wwps-tab' + (tab === 'lights' ? ' wwps-tab--active' : '');
    flowersTab.className = 'wwps-tab' + (tab === 'flowers' ? ' wwps-tab--active' : '');
    pipesTab.className = 'wwps-tab' + (tab === 'pipes' ? ' wwps-tab--active' : '');

    packTab.setAttribute('aria-selected', tab === 'pack' ? 'true' : 'false');
    lightsTab.setAttribute('aria-selected', tab === 'lights' ? 'true' : 'false');
    flowersTab.setAttribute('aria-selected', tab === 'flowers' ? 'true' : 'false');
    pipesTab.setAttribute('aria-selected', tab === 'pipes' ? 'true' : 'false');

    packView.hidden = tab !== 'pack';
    lightsView.hidden = tab !== 'lights';
    flowersView.hidden = tab !== 'flowers';
    pipesView.hidden = tab !== 'pipes';
  }

  function setTab(tab: TabId): void {
    current = tab;
    ensureMounted(tab);
    highlight(tab);
    if (syncUrl) writeParam(URL_PARAM, tab);
  }

  packTab.addEventListener('click', function (): void {
    setTab('pack');
  });
  lightsTab.addEventListener('click', function (): void {
    setTab('lights');
  });
  flowersTab.addEventListener('click', function (): void {
    setTab('flowers');
  });
  pipesTab.addEventListener('click', function (): void {
    setTab('pipes');
  });

  setTab(current);

  return {
    root: target,
    setTab: setTab,
    getTab: function (): TabId {
      return current;
    },
    destroy: function (): void {
      if (packHandle) packHandle.destroy();
      if (lightsHandle) lightsHandle.destroy();
      if (flowersHandle) flowersHandle.destroy();
      if (pipesHandle) pipesHandle.destroy();
      packHandle = null;
      lightsHandle = null;
      flowersHandle = null;
      pipesHandle = null;
      clearNode(target);
    },
  };
}
