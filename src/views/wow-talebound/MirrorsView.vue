<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { MIRROR_TOOLS } from '../../core/mirrors';
import { coordLabel } from '../../core/coords';
import { useMirrorsStore } from '../../stores/mirrors';
import { MIRROR_PRESETS } from '../../presets';
import MirrorsGrid from '../../components/MirrorsGrid.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = useMirrorsStore();
const { state, presetId, tool, result, issues, solution, locked, mirrorCount, wallCount } = storeToRefs(store);

const presetOptions = computed(function () {
  return MIRROR_PRESETS.map(function (preset) {
    return { value: preset.id, label: preset.name };
  });
});

const presetModel = computed({
  get: function () {
    return presetId.value;
  },
  set: function (id: string) {
    if (id) store.applyPreset(id);
  },
});

const sizeW = computed({
  get: function () {
    return state.value.w;
  },
  set: function (value: number) {
    store.setSize(value, state.value.h);
  },
});

const sizeH = computed({
  get: function () {
    return state.value.h;
  },
  set: function (value: number) {
    store.setSize(state.value.w, value);
  },
});

const entryLabel = computed(function () {
  return coordLabel(state.value.entryX, state.value.entryY);
});
const exitLabel = computed(function () {
  return coordLabel(state.value.exitX, state.value.exitY);
});

const summary = computed(function () {
  const res = result.value;
  if (!res) return '';
  if (!res.solution) {
    return res.aborted
      ? '没找到通路。搜索预算用完了（' + res.nodes + ' 步 / ' + res.elapsedMs + ' ms），可能还有别的走法。'
      : '没有通路：这面镜子摆法下，光到不了出口。';
  }
  return (
    '找到通路 · 光走 ' +
    res.solution.length +
    ' 格 · 用上 ' +
    res.solution.usedMirrors +
    ' 面镜子 · 搜索 ' +
    res.nodes +
    ' 步 · 用时 ' +
    res.elapsedMs +
    ' ms'
  );
});

function onCell(x: number, y: number): void {
  store.paint(x, y);
}
</script>

<template>
  <div class="wwps">
    <div class="wwps-col wwps-col--left">
      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">预设</span>
        <BaseSelect v-model="presetModel" :options="presetOptions" />
        <span class="wwps-toolbar-label">尺寸</span>
        <BaseInput v-model="sizeW" :min="3" :max="24" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="sizeH" :min="3" :max="24" />
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">工具</span>
        <BaseButton
          v-for="item in MIRROR_TOOLS"
          :key="item.value"
          :variant="tool === item.value ? 'active' : 'default'"
          :disabled="locked"
          @click="store.setTool(item.value)"
        >
          {{ item.label }}
        </BaseButton>
        <BaseButton :disabled="locked" @click="store.clearField()">清空场内</BaseButton>
      </div>

      <div class="wwps-editor-host">
        <MirrorsGrid :state="state" :solution="solution" :editable="!locked" @cell="onCell" />
      </div>
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="issues.length > 0 ? 'wwps-status--bad' : 'wwps-status--ok'">
        场地 {{ state.w }} × {{ state.h }} · 镜子 {{ mirrorCount }} 面 · 墙 {{ wallCount }} 格
      </div>
      <div class="wwps-status">入口：{{ entryLabel }} · 出口：{{ exitLabel }}</div>
      <ul v-if="issues.length > 0" class="wwps-issues">
        <li v-for="issue in issues" :key="issue.code">{{ issue.message }}</li>
      </ul>
      <p class="wwps-hint">
        最外一圈永远是墙，只能放入口或出口（且不能放在四个角上）。镜子能转不能动：斜着的镜子把光反射出去，
        横竖镜面迎着光时让光穿过、与光平行时把光挡住。
      </p>
      <div class="wwps-actions">
        <BaseButton v-if="!locked" variant="primary" :disabled="issues.length > 0" @click="store.runSolve()">
          求解
        </BaseButton>
        <BaseButton v-else variant="primary" @click="store.unlock()">编辑</BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
    </div>
  </div>
</template>
