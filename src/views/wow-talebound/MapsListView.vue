<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { resolveMapUrl } from '../../core/map';
import type { MapEntry, MapIndex } from '../../core/map';

const entries = ref<MapEntry[]>([]);
const loading = ref(true);
const error = ref('');

function previewUrl(entry: MapEntry): string {
  return resolveMapUrl(document.baseURI, entry.preview);
}

onMounted(async function () {
  try {
    const response = await fetch(resolveMapUrl(document.baseURI, 'index.json'));
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const index = (await response.json()) as MapIndex;
    entries.value = Array.isArray(index.maps) ? index.maps : [];
  } catch (err) {
    error.value = '地图列表读取失败：' + (err instanceof Error ? err.message : String(err));
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="map-list">
    <p v-if="loading" class="wwps-hint">正在读取地图列表…</p>
    <p v-else-if="error" class="wwps-status wwps-status--bad">{{ error }}</p>
    <p v-else-if="entries.length === 0" class="wwps-hint">还没有切好的地图。见 .notes/MAP_TILES_SPEC.md。</p>

    <div v-else class="map-list__grid">
      <RouterLink
        v-for="entry in entries"
        :key="entry.id"
        class="map-card"
        :to="'/wow-talebound/maps/' + entry.id"
      >
        <span class="map-card__thumb">
          <img :src="previewUrl(entry)" :alt="entry.name" loading="lazy" />
        </span>
        <span class="map-card__name">{{ entry.name }}</span>
        <span class="map-card__id">{{ entry.id }}</span>
      </RouterLink>
    </div>
  </div>
</template>
