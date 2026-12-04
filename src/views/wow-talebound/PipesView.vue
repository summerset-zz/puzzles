<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { usePipesStore } from '../../stores/pipes';
import { PIPE_PRESETS } from '../../presets';
import PipesGrid from '../../components/PipesGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';

const store = usePipesStore();
const { state, presetId, result, pipeCount } = storeToRefs(store);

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

function onPreset(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  if (value) store.applyPreset(value);
}

function onSize(event: Event, which: 'w' | 'h'): void {
  const raw = parseInt((event.target as HTMLInputElement).value, 10) || 1;
  const clamped = Math.max(1, Math.min(30, raw));
  const w = which === 'w' ? clamped : state.value.w;
  const h = which === 'h' ? clamped : state.value.h;
  store.setSize(w, h);
}

function onEntry(event: Event, which: 'entry' | 'exit'): void {
  const raw = (parseInt((event.target as HTMLInputElement).value, 10) || 1) - 1;
  const clamped = Math.max(0, Math.min(state.value.w - 1, raw));
  const entry = which === 'entry' ? clamped : state.value.entryCol;
  const exit = which === 'exit' ? clamped : state.value.exitCol;
  store.setEntry(entry, exit);
}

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
        <select class="wwps-select" :value="presetId" @change="onPreset">
          <option value="">自定义</option>
          <option v-for="preset in PIPE_PRESETS" :key="preset.id" :value="preset.id">{{ preset.name }}</option>
        </select>
        <span class="wwps-toolbar-label">尺寸</span>
        <input class="wwps-num" type="number" min="1" max="30" :value="state.w" @change="onSize($event, 'w')" />
        <span class="wwps-toolbar-label">×</span>
        <input class="wwps-num" type="number" min="1" max="30" :value="state.h" @change="onSize($event, 'h')" />
        <span class="wwps-toolbar-label">入口列</span>
        <input
          class="wwps-num"
          type="number"
          min="1"
          :max="state.w"
          :value="state.entryCol + 1"
          @change="onEntry($event, 'entry')"
        />
        <span class="wwps-toolbar-label">出口列</span>
        <input
          class="wwps-num"
          type="number"
          min="1"
          :max="state.w"
          :value="state.exitCol + 1"
          @change="onEntry($event, 'exit')"
        />
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">点格子：直线 → 拐角 → T → 十字 → 空白</span>
        <button class="wwps-btn" type="button" @click="store.clearBoard()">清空</button>
        <button class="wwps-btn" type="button" @click="showAscii = !showAscii">ASCII</button>
      </div>

      <div class="wwps-editor-host">
        <PipesGrid :state="state" editable @cell="onCell" />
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
        <button
          class="wwps-btn wwps-btn--primary"
          type="button"
          :disabled="pipeCount === 0"
          @click="store.runSolve()"
        >
          求解
        </button>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
      <template v-if="solution">
        <div class="wwps-hint">只显示接到通路的管道，其余格子隐藏。</div>
        <div class="wwps-result-preview">
          <PipesGrid :state="state" :solution="solution" :editable="false" />
        </div>
      </template>
    </div>
  </div>
</template>
