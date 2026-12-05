/**
 * 版本更新守卫。
 *
 * 问题：GitHub Pages 每次部署都是**整站替换**，带哈希的 chunk 文件名随之改变。
 * 已经打开旧页面的用户再切路由时，旧 chunk 已经 404 —— 控制台里就是
 * "Failed to fetch dynamically imported module"。而且 GitHub Pages 不能自定义
 * Cache-Control，`index.html` 默认还有 10 分钟缓存，所以入口文档本身也可能是旧的。
 *
 * 对策（三层，见 AGENTS.md 「版本更新与缓存」）：
 * 1. `index.html` 内联脚本：入口 chunk 404 导致白屏时，带 `?v=<时间戳>` 重载一次。
 * 2. 这里：捕获预加载 / 动态 import 失败，同样带 `?v=` 重载；短时间内再失败就只显示横幅，
 *    绝不进死循环。
 * 3. 定时 / 回到前台时比对 `version.json` 的 `buildId`，主动提示「有新版本」。
 *
 * `?v=` 只能绕开**入口文档**的缓存（换 URL = 换缓存键），不能让已经不存在的 chunk 重新出现。
 */
import { ref } from 'vue';

/** 发现站点已更新时置真，界面据此显示横幅。 */
export const updateAvailable = ref(false);

const RELOAD_KEY = 'puzzles:reload-at';
/** 同一次会话里两次自动重载之间至少间隔这么久，避免刷不动时疯狂刷新。 */
const RELOAD_GUARD_MS = 20000;
/** 这些报错基本都是「旧 chunk 已经不存在」。 */
const CHUNK_ERROR = /dynamically imported module|module script failed|loading chunk|error loading/i;

/** 给地址加一个新的 `v` 查询参数：URL 变了，HTML 就不会命中旧缓存。 */
export function cacheBustedUrl(href: string, stamp: number): string {
  const url = new URL(href);
  url.searchParams.set('v', String(stamp));
  return url.toString();
}

/** 去掉启动时加的 `v` 参数；本来没有就返回 null。 */
export function stripCacheBust(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has('v')) return null;
  url.searchParams.delete('v');
  return url.toString();
}

export function isChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return CHUNK_ERROR.test(message);
}

/** 手动刷新（横幅按钮）：用户点了就刷，不做节流。 */
export function reloadNow(): void {
  window.location.replace(cacheBustedUrl(window.location.href, Date.now()));
}

/** 只在发现版本对不上时调用：清掉 `?v` 之后再刷，保证拿到最新 HTML。 */
function reportStale(): void {
  const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || '0');
  if (Date.now() - last < RELOAD_GUARD_MS) {
    updateAvailable.value = true;
    return;
  }
  try {
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    /* 隐私模式下写不进去也没关系，顶多失去节流 */
  }
  reloadNow();
}

/** 路由懒加载失败时由 router.onError 调用。 */
export function reportChunkError(error: unknown): void {
  if (isChunkError(error)) reportStale();
}

async function fetchLatestBuildId(): Promise<string | null> {
  try {
    const url = new URL('version.json', document.baseURI);
    url.searchParams.set('t', String(Date.now()));
    const response = await fetch(url.toString(), { cache: 'no-store' });
    if (!response.ok) return null;
    const data = (await response.json()) as { buildId?: string };
    return typeof data.buildId === 'string' ? data.buildId : null;
  } catch {
    return null;
  }
}

let checking = false;

/** 和线上比一次版本号；离线 / 取不到就当作没事。 */
export async function checkForUpdate(): Promise<void> {
  if (checking) return;
  checking = true;
  try {
    const latest = await fetchLatestBuildId();
    if (latest && latest !== __BUILD_ID__) updateAvailable.value = true;
  } finally {
    checking = false;
  }
}

/** 只在生产构建里装监听：dev 有 HMR，不需要这套。 */
export function installUpdateGuard(): void {
  if (!import.meta.env.PROD) return;

  // Vite 5+：预加载 / 动态 import 失败时抛出
  window.addEventListener('vite:preloadError', function (event) {
    event.preventDefault();
    reportStale();
  });

  window.addEventListener('unhandledrejection', function (event) {
    if (isChunkError(event.reason)) reportStale();
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) void checkForUpdate();
  });
  window.addEventListener('focus', function () {
    void checkForUpdate();
  });
  window.setInterval(function () {
    void checkForUpdate();
  }, 5 * 60 * 1000);
}
