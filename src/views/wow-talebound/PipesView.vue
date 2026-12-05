<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { usePipesStore } from '../../stores/pipes';
import { PIPE_PRESETS } from '../../presets';
import PipesGrid from '../../components/PipesGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = usePipesStore();
const { state, presetId, result, pipeCount, locked } = storeToRefs(store);

const showAscii = ref(false);

const rows = computed(function () {
  return store.toRows();
});

const solution = computed(function () {
  if (!result.value || result.value.solutions.length === 0) return null;
  return result.value.solutions[0];
});

const summary = computed(function () {
  if (!result.value) return '';
  const res = result.value;
  if (res.solutions.length === 0) {
    return res.aborted
      ? '没找到通路。搜索预算用完了（' + res.nodes + ' 步 / ' + res.elapsedMs + ' ms），可能还有别的摆法。'
      : '没有找到通路：在水不泄漏的前提下接不通出口。';
  }
  return (
    '找到通路 · 水路 ' +
    res.solutions[0].cells.length +
    ' 格 · 搜索 ' +
    res.nodes +
    ' 个节点 · 用时 ' +
    res.elapsedMs +
    ' ms'
  );
});

const presetOptions = computed(function () {
  return PIPE_PRESETS.map(function (preset) {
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

const entryModel = computed({
  get: function () {
    return state.value.entryCol + 1;
  },
  set: function (value: number) {
    store.setEntry(value - 1, state.value.exitCol);
  },
});

const exitModel = computed({
  get: function () {
    return state.value.exitCol + 1;
  },
  set: function (value: number) {
    store.setEntry(state.value.entryCol, value - 1);
  },
});

function onCell(index: number): void {
  store.cycleCell(index);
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
        <BaseInput v-model="sizeW" :min="1" :max="30" :disabled="locked" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="sizeH" :min="1" :max="30" :disabled="locked" />
        <span class="wwps-toolbar-label">入口列</span>
        <BaseInput v-model="entryModel" :min="1" :max="state.w" :disabled="locked" />
        <span class="wwps-toolbar-label">出口列</span>
        <BaseInput v-model="exitModel" :min="1" :max="state.w" :disabled="locked" />
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">点格子：直线 → 拐角 → T → 十字 → 空白</span>
        <BaseButton :disabled="locked" @click="store.clearBoard()">清空</BaseButton>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-editor-host">
        <PipesGrid :state="state" :solution="solution" :editable="!locked" @cell="onCell" />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="I = 直线，L = 拐角，T = T 型，X 或 + = 十字，点号或空格 = 空白。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="pipeCount > 0 ? 'wwps-status--ok' : 'wwps-status--bad'">
        棋盘 {{ state.w }} × {{ state.h }} · 管道 {{ pipeCount }} 格 · 入口第 {{ state.entryCol + 1 }} 列 / 出口第
        {{ state.exitCol + 1 }} 列
      </div>
      <p class="wwps-hint">
        水从底边入口进入、从顶边出口离开；被水淹到的管道，所有开口都必须封住，不能漏水。
      </p>
      <div class="wwps-actions">
        <BaseButton v-if="!locked" variant="primary" :disabled="pipeCount === 0" @click="store.runSolve()">
          求解
        </BaseButton>
        <BaseButton v-else variant="primary" @click="store.unlock()">编辑</BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
      <div v-if="solution" class="wwps-hint">
        通水的管道已高亮，其余管道变淡；从底边第 {{ state.entryCol + 1 }} 列进、顶边第 {{ state.exitCol + 1 }} 列出。
      </div>
    </div>
  </div>
</template>
