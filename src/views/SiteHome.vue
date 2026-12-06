<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <section class="site-hero">
    <h1>谜题求解器</h1>
    <p>挑一个模块开始。每个模块下面会有若干种谜题。</p>
  </section>

  <div class="site-modules">
    <RouterLink class="site-card" to="/wow-talebound">
      <h2>魔兽世界：奇闻之境</h2>
      <p>方块拼图 · 关灯 · 花田 · 接水管 · 宝石 · 反光镜 · 地图</p>
      <span class="site-card__tag">wow-talebound</span>
    </RouterLink>
  </div>
</template>
