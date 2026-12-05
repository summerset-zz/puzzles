<script setup lang="ts">
import { ref, watch } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import BaseButton from './components/ui/BaseButton.vue';
import qrImage from './assets/buymecoffee-wx.png';
import pkg from '../package.json';
import { reloadNow, updateAvailable } from './update';

const route = useRoute();

const version = pkg.version;
const authorUrl = 'https://github.com/summerset-zz';

/** 捐赠二维码的画布弹窗（原生 <dialog>，自带 Esc 关闭与焦点陷阱）。 */
const qrDialog = ref<HTMLDialogElement | null>(null);

function openQr(): void {
  const el = qrDialog.value;
  if (!el) return;
  if (typeof el.showModal === 'function') el.showModal();
  else el.setAttribute('open', '');
}

function closeQr(): void {
  const el = qrDialog.value;
  if (el) el.close();
}

/** 点遮罩层关闭；点内容不关。 */
function onDialogClick(event: MouseEvent): void {
  if (event.target === qrDialog.value) closeQr();
}

/** 路由没声明 theme 时退回 wow（目前只有这一套）。 */
function themeName(): string {
  const theme = route.meta.theme;
  return typeof theme === 'string' ? theme : 'wow';
}

// 主题类挂在 <body> 上，这样 body 自己的背景色也能取到变量
watch(
  themeName,
  function (theme, previous) {
    if (previous) document.body.classList.remove('theme-' + previous);
    document.body.classList.add('theme-' + theme);
  },
  { immediate: true }
);
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <RouterLink class="app-brand" to="/">
        <span class="app-title">谜题求解器</span>
        <span class="app-subtitle">/puzzles</span>
      </RouterLink>
      <nav class="app-nav">
        <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound">
          魔兽世界：奇闻之境
        </RouterLink>
      </nav>
    </header>

    <main class="app-main">
      <RouterView />
    </main>

    <footer class="app-footer">
      <span class="app-footer__version">v{{ version }}</span>
      <span class="app-footer__sep">·</span>
      <span>
        by
        <a class="app-footer__link" :href="authorUrl" target="_blank" rel="noreferrer">summerset-zz</a>
      </span>
      <span class="app-footer__sep">·</span>
      <span>co-author <span class="app-footer__name">deepseek in github copilot</span></span>
      <span class="app-footer__sep">·</span>
      <button class="app-footer__coffee" type="button" @click="openQr">☕ 请我喝杯咖啡</button>
    </footer>

    <dialog ref="qrDialog" class="qr-dialog" aria-label="捐赠二维码" @click="onDialogClick" @cancel="closeQr">
      <div class="qr-dialog__body">
        <h2 class="qr-dialog__title">请我喝杯咖啡</h2>
        <img class="qr-dialog__image" :src="qrImage" alt="微信捐赠二维码" width="240" height="240" />
        <p class="qr-dialog__hint">微信扫一扫</p>
        <BaseButton @click="closeQr">关闭</BaseButton>
      </div>
    </dialog>

    <div v-if="updateAvailable" class="update-banner" role="status">
      <span>站点有新版本，刷新一下就能接着用。</span>
      <BaseButton variant="primary" @click="reloadNow()">刷新</BaseButton>
    </div>
  </div>
</template>
