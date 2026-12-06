<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <div class="module-head">
    <h1>魔兽世界：奇闻之境</h1>
    <p>把谜题摆成图上的样子，剩下的交给求解器。</p>
    <nav class="module-tabs">
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/bloodcreate">方块拼图</RouterLink>
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/lights">关灯</RouterLink>
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/flowers">花田</RouterLink>
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/pipes">接水管</RouterLink>
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/gems">宝石</RouterLink>
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/mirrors">反光镜</RouterLink>
      <RouterLink class="wwps-tab" active-class="wwps-tab--active" to="/wow-talebound/maps">地图</RouterLink>
    </nav>
  </div>

  <RouterView />
</template>
