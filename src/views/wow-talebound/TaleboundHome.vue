<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <div class="site-modules">
    <RouterLink class="site-card" to="/wow-talebound/bloodcreate">
      <h2>方块拼图</h2>
      <p>用标准 Tetris 方块铺满不规则场地。</p>
    </RouterLink>
    <RouterLink class="site-card" to="/wow-talebound/lights">
      <h2>关灯</h2>
      <p>给定场地与初始灯态，给出要点击的格子及顺序。</p>
    </RouterLink>
    <RouterLink class="site-card" to="/wow-talebound/flowers">
      <h2>花田</h2>
      <p>每种颜色两朵花，用不相交的路径连起来。</p>
    </RouterLink>
    <RouterLink class="site-card" to="/wow-talebound/pipes">
      <h2>接水管</h2>
      <p>旋转管道把水引到出口，且不能让水漏出来。</p>
    </RouterLink>
    <RouterLink class="site-card" to="/wow-talebound/gems">
      <h2>宝石</h2>
      <p>推行推列把宝石挪到同色底座上，给出最短步骤。</p>
    </RouterLink>
    <RouterLink class="site-card" to="/wow-talebound/mirrors">
      <h2>反光镜</h2>
      <p>旋转镜子，把光从入口引到出口。</p>
    </RouterLink>
    <RouterLink class="site-card" to="/wow-talebound/maps">
      <h2>地图</h2>
      <p>各场景的俯视图，标出城镇、谜题点与路线。</p>
    </RouterLink>
  </div>
</template>
