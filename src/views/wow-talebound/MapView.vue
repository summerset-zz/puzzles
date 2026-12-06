<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  POI_TYPE_LABELS,
  mapExtent,
  resolveMapUrl,
  toLatLng,
  toLatLngs,
  validateMapDoc,
} from '../../core/map';
import type { MapDoc, MapEntry, MapIndex, MapManifest, MapPoi } from '../../core/map';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

/** 不同 kind 的路径用不同颜色（后面要加就加一行）。 */
const PATH_COLORS: Record<string, string> = {
  road: '#d9a35f',
  river: '#38a9ff',
  route: '#f7b10a',
  boundary: '#b06a3a',
};

/** 标注数据直接打进包里（`data/maps/<id>.json`），dev 保存后 HMR 就能看到。 */
const ANNOTATIONS = import.meta.glob('/data/maps/*.json', { eager: true }) as Record<
  string,
  { default: MapDoc }
>;

const route = useRoute();
const router = useRouter();

const mapId = computed(function () {
  return String(route.params.mapId || '');
});

const entries = ref<MapEntry[]>([]);
const manifest = shallowRef<MapManifest | null>(null);
const annotations = shallowRef<MapDoc | null>(null);
const problems = ref<string[]>([]);
const error = ref('');
const hostEl = ref<HTMLDivElement | null>(null);

let leaflet: typeof Leaflet | null = null;
let map: Leaflet.Map | null = null;

const mapOptions = computed(function () {
  return entries.value.map(function (entry) {
    return { value: entry.id, label: entry.name };
  });
});

const pickerModel = computed({
  get: function () {
    return mapId.value;
  },
  set: function (id: string) {
    if (id && id !== mapId.value) void router.push('/wow-talebound/maps/' + id);
  },
});

const sizeLabel = computed(function () {
  const info = manifest.value;
  if (!info) return '';
  return info.cols + ' × ' + info.rows + ' 格 · ' + info.width + '×' + info.height + ' px · 最大缩放 ' + info.maxZoom;
});

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadAnnotations(id: string): MapDoc | null {
  const hit = ANNOTATIONS['/data/maps/' + id + '.json'];
  return hit && hit.default ? hit.default : null;
}

async function ensureLeaflet(): Promise<typeof Leaflet> {
  if (leaflet) return leaflet;
  const mod = await import('leaflet');
  leaflet = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as unknown as typeof Leaflet);
  return leaflet;
}

function destroyMap(): void {
  if (map) {
    map.remove();
    map = null;
  }
}

function poiClick(poi: MapPoi): void {
  if (poi.type === 'puzzle' && poi.puzzle) {
    void router.push('/wow-talebound/' + poi.puzzle);
    return;
  }
  if (!map || !manifest.value) return;
  const latlng = toLatLng(manifest.value, poi.u, poi.v);
  map.flyTo(latlng, 0, { duration: 0.4 });
  const text = poi.label + (poi.note ? '\n' + poi.note : '');
  leaflet?.popup({ closeButton: false }).setLatLng(latlng).setContent(escapeHtml(text).replace(/\n/g, '<br />')).openOn(map);
}

function focusPoi(poi: MapPoi): void {
  if (poi.type === 'puzzle' && poi.puzzle) {
    void router.push('/wow-talebound/' + poi.puzzle);
    return;
  }
  if (!map || !manifest.value) return;
  const latlng = toLatLng(manifest.value, poi.u, poi.v);
  map.flyTo(latlng, 0, { duration: 0.4 });
}

function fitAll(): void {
  if (map && manifest.value) map.fitBounds(mapExtent(manifest.value));
}

function buildMap(L: typeof Leaflet, info: MapManifest, doc: MapDoc | null): void {
  const host = hostEl.value;
  if (!host) return;

  const extent = mapExtent(info);
  const bounds = L.latLngBounds(extent);

  /**
   * CRS.Simple 默认把 y 翻到负半轴（lat=0 在底部），瓦片 y 会变成负数。
   * 这里换成 `y = height - lat`：底边仍是 lat=0，但像素坐标从图像顶部往下数，
   * 正好对上 XYZ 瓦片「y=0 是最上面一行」。
   *
   * 另外瓦片层级和 Leaflet 的缩放对不上：我们的 z0 是「整张图缩成 256」，
   * 而 CRS 的 z0 是 1:1。所以地图缩放取 `-maxZoom … 0`（0 = 原尺寸），
   * 再让图层用 `zoomOffset` 把请求的层级补回来。
   */
  const crs = L.extend({}, L.CRS.Simple, {
    transformation: new L.Transformation(1, 0, -1, info.height),
  });

  const instance = L.map(host, {
    crs: crs,
    minZoom: -info.maxZoom,
    maxZoom: 0,
    zoomControl: true,
    attributionControl: false,
    zoomSnap: 0.25,
    maxBounds: bounds.pad(0.2),
    maxBoundsViscosity: 0.7,
  });

  L.tileLayer(resolveMapUrl(document.baseURI, info.id + '/{z}/{x}/{y}.webp'), {
    tileSize: info.tileSize,
    minZoom: -info.maxZoom,
    maxZoom: 0,
    zoomOffset: info.maxZoom,
    noWrap: true,
    tms: false,
    bounds: bounds,
  }).addTo(instance);

  instance.fitBounds(bounds);
  const group = L.layerGroup().addTo(instance);

  if (doc) {
    for (let i = 0; i < doc.paths.length; i++) {
      const path = doc.paths[i];
      const latlngs = toLatLngs(info, path.points);
      const style = {
        color: PATH_COLORS[path.kind] || '#d9a35f',
        weight: 3,
        opacity: 0.85,
        interactive: false,
      };
      if (path.closed) L.polygon(latlngs, style).addTo(group);
      else L.polyline(latlngs, style).addTo(group);
    }

    for (let i = 0; i < doc.pois.length; i++) {
      const poi = doc.pois[i];
      const icon = L.divIcon({
        className: 'map-poi map-poi--' + poi.type,
        html:
          '<span class="map-poi__dot map-poi__dot--' +
          poi.type +
          '"></span><span class="map-poi__label">' +
          escapeHtml(poi.label) +
          '</span>',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const marker = L.marker(toLatLng(info, poi.u, poi.v), { icon: icon, title: poi.label, riseOnHover: true });
      marker.on('click', function () {
        poiClick(poi);
      });
      marker.addTo(group);
    }
  }

  map = instance;
  window.setTimeout(function () {
    instance.invalidateSize();
  }, 60);
}

async function openMap(id: string): Promise<void> {
  error.value = '';
  problems.value = [];
  destroyMap();
  manifest.value = null;
  annotations.value = null;

  if (!id) return;

  try {
    const [response, L] = await Promise.all([
      fetch(resolveMapUrl(document.baseURI, id + '/manifest.json')),
      ensureLeaflet(),
    ]);
    if (!response.ok) throw new Error('manifest 读取失败（HTTP ' + response.status + '）');

    const info = (await response.json()) as MapManifest;
    const doc = loadAnnotations(id);
    if (doc) problems.value = validateMapDoc(doc);

    manifest.value = info;
    annotations.value = doc;

    await nextTick();
    buildMap(L, info, doc);
  } catch (err) {
    error.value = '地图打开失败：' + (err instanceof Error ? err.message : String(err));
  }
}

async function loadIndex(): Promise<void> {
  try {
    const response = await fetch(resolveMapUrl(document.baseURI, 'index.json'));
    if (!response.ok) return;
    const index = (await response.json()) as MapIndex;
    entries.value = Array.isArray(index.maps) ? index.maps : [];
  } catch {
    entries.value = [];
  }
}

let started = false;

watch(
  mapId,
  function (id) {
    if (!started) return;
    void openMap(id);
  },
  { immediate: false }
);

// 首次进入：读列表 → 打开当前地图（没有 id 就跳到第一张）
void (async function () {
  await loadIndex();
  started = true;
  if (!mapId.value) {
    if (entries.value.length > 0) await router.replace('/wow-talebound/maps/' + entries.value[0].id);
    return;
  }
  await openMap(mapId.value);
})();

onBeforeUnmount(function () {
  started = false;
  destroyMap();
});
</script>

<template>
  <div class="map-page">
    <div class="wwps-toolbar">
      <span class="wwps-toolbar-label">地图</span>
      <BaseSelect v-model="pickerModel" :options="mapOptions" />
      <BaseButton @click="fitAll()">全图</BaseButton>
      <span class="wwps-hint">{{ sizeLabel }}</span>
    </div>

    <p v-if="error" class="wwps-status wwps-status--bad">{{ error }}</p>

    <div class="map-stage">
      <div ref="hostEl" class="map-canvas"></div>

      <aside v-if="annotations && annotations.pois.length > 0" class="map-panel">
        <div class="map-panel__title">标注 · {{ annotations.pois.length }}</div>
        <button
          v-for="poi in annotations.pois"
          :key="poi.id"
          class="map-panel__item"
          type="button"
          @click="focusPoi(poi)"
        >
          <span class="map-poi__dot" :class="'map-poi__dot--' + poi.type" />
          <span class="map-panel__label">{{ poi.label }}</span>
          <span class="map-panel__type">{{ poi.type === 'puzzle' ? '去谜题 ›' : POI_TYPE_LABELS[poi.type] }}</span>
        </button>
      </aside>
    </div>

    <div class="map-foot">
      <span>{{ manifest?.credit || '底图由客户端资源离线渲染' }}</span>
      <template v-if="problems.length > 0">
        <span class="wwps-status wwps-status--bad">标注数据有 {{ problems.length }} 处问题：{{ problems[0] }}</span>
      </template>
    </div>
  </div>
</template>
