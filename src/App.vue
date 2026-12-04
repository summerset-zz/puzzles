<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <h1 class="app-title">谜题求解器</h1>
      <nav class="app-nav">
        <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/pack">方块拼图</RouterLink>
        <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/lights">关灯</RouterLink>
        <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/flowers">花田</RouterLink>
        <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/pipes">接水管</RouterLink>
      </nav>
    </header>
    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>
