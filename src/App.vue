<script setup lang="ts">
import { watch } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';

const route = useRoute();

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
  </div>
</template>
