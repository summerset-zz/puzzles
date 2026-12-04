<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { SIDES, sideLabel } from '../../core/mirrors';
import type { Side } from '../../core/mirrors';
import { useMirrorsStore } from '../../stores/mirrors';
import { MIRROR_PRESETS } from '../../presets';
import MirrorsGrid from '../../components/MirrorsGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = useMirrorsStore();
const { state, presetId, result, rows, issues, mirrorCount, wallCount } = storeToRefs(store);

const showAscii = ref(false);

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
    else presetId.value = '';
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

const entrySideModel = computed({
  get: function () {
    return state.value.entrySide;
  },
  set: function (value: string) {
    store.setEntry(value as Side, state.value.entryIndex);
  },
});

const entryIndexModel = computed({
  get: function () {
    return state.value.entryIndex + 1;
  },
  set: function (value: number) {
    store.setEntry(state.value.entrySide, value - 1);
  },
});

const exitSideModel = computed({
  get: function () {
    return state.value.exitSide;
  },
  set: function (value: string) {
    store.setExit(value as Side, state.value.exitIndex);
  },
});

const exitIndexModel = computed({
  get: function () {
    return state.value.exitIndex + 1;
  },
  set: function (value: number) {
    store.setExit(state.value.exitSide, value - 1);
  },
});

/** 上下边按列数、左右边按行数。 */
const entryMax = computed(function () {
  return state.value.entrySide === 'top' || state.value.entrySide === 'bottom' ? state.value.w : state.value.h;
});
const exitMax = computed(function () {
  return state.value.exitSide === 'top' || state.value.exitSide === 'bottom' ? state.value.w : state.value.h;
});

const entryUnit = computed(function () {
  return state.value.entrySide === 'top' || state.value.entrySide === 'bottom' ? '列' : '行';
});
const exitUnit = computed(function () {
  return state.value.exitSide === 'top' || state.value.exitSide === 'bottom' ? '列' : '行';
});

const solution = computed(function () {
  return result.value ? result.value.solution : null;
});

const summary = computed(function () {
  const res = result.value;
  if (!res) return '';
  if (!res.solution) {
    return res.aborted
      ? '没找到通路。搜索预算用完了（' + res.nodes + ' 步 / ' + res.elapsedMs + ' ms），可能还有别的摆法。'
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

const positionText = computed(function () {
  return (
    '入口：' +
    sideLabel(state.value.entrySide) +
    '第 ' +
    (state.value.entryIndex + 1) +
    entryUnit.value +
    ' · 出口：' +
    sideLabel(state.value.exitSide) +
    '第 ' +
    (state.value.exitIndex + 1) +
    exitUnit.value
  );
});

function onCell(index: number): void {
  store.cycleCellAt(index);
}

function loadRows(list: string[]): void {
  store.importRows(list);
}
</script>

<template>
  <div class="wwps">
    <div class="wwps-col wwps-col--left">
      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">预设</span>
        <BaseSelect v-model="presetModel" :options="presetOptions" placeholder="自定义" />
        <span class="wwps-toolbar-label">尺寸</span>
        <BaseInput v-model="sizeW" :min="2" :max="24" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="sizeH" :min="2" :max="24" />
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">入口</span>
        <BaseSelect v-model="entrySideModel" :options="SIDES" />
        <BaseInput v-model="entryIndexModel" :min="1" :max="entryMax" />
        <span class="wwps-toolbar-label">{{ entryUnit }}</span>
        <span class="wwps-toolbar-label">出口</span>
        <BaseSelect v-model="exitSideModel" :options="SIDES" />
        <BaseInput v-model="exitIndexModel" :min="1" :max="exitMax" />
        <span class="wwps-toolbar-label">{{ exitUnit }}</span>
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">点格子：空白 → 墙 → 镜子</span>
        <BaseButton @click="store.clearBoard()">清空</BaseButton>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-editor-host">
        <MirrorsGrid :state="state" editable @cell="onCell" />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="M = 镜子，W = 墙，点号或横杠 = 空白。行首空格保留。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="issues.length > 0 ? 'wwps-status--bad' : 'wwps-status--ok'">
        场地 {{ state.w }} × {{ state.h }} · 镜子 {{ mirrorCount }} 面 · 墙 {{ wallCount }} 格
      </div>
      <div class="wwps-status">{{ positionText }}</div>
      <ul v-if="issues.length > 0" class="wwps-issues">
        <li v-for="issue in issues" :key="issue.code">{{ issue.message }}</li>
      </ul>
      <p class="wwps-hint">
        镜子能转不能动：斜着的镜子把光反射出去，横竖镜面迎着光时让光穿过、与光平行时把光挡住。
        蓝色边框是入口，绿色边框是出口。
      </p>
      <div class="wwps-actions">
        <BaseButton variant="primary" :disabled="issues.length > 0" @click="store.runSolve()">求解</BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
      <template v-if="solution">
        <div class="wwps-hint">光路画成一条亮线，没被光碰到的镜子会淡化显示。</div>
        <div class="wwps-result-preview">
          <MirrorsGrid :state="state" :solution="solution" :editable="false" />
        </div>
      </template>
    </div>
  </div>
</template>
