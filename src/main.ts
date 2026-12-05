import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { installUpdateGuard, stripCacheBust } from './update';

// 主题变量表（按需引入；将来加新主题就在这里多 import 一个 css）
import './styles/themes/wow.css';
// 全站基础样式 + 谜题面板组件样式
import './styles/base.css';

// 装监听要在 mount 之前：首屏路由的懒加载失败也要能捕获到
installUpdateGuard();

createApp(App).use(createPinia()).use(router).mount('#app');

// 应用起来了 → 关掉 index.html 里那次「入口加载失败」的兜底
try {
  window.sessionStorage.removeItem('puzzles:boot-guard');
} catch {
  /* 隐私模式下写不进去，无所谓 */
}

// 启动时为了绕过 HTML 缓存加的 ?v=… 可以撤掉了，地址栏保持干净
const cleanHref = stripCacheBust(window.location.href);
if (cleanHref !== null) {
  window.history.replaceState(window.history.state, '', cleanHref);
}
