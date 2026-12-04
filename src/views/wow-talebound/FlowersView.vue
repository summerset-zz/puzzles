<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useFlowersStore } from '../../stores/flowers';
import type { FlowersMode } from '../../stores/flowers';
import { FLOWER_PRESETS } from '../../presets';
import { FLOWER_COLORS } from '../../palette';
import { hasFlowerError, validateFlowerState } from '../../core/flowers';
import FlowerGrid from '../../components/FlowerGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';

const store = useFlowersStore();
const { state, presetId, mode, activeColor, fillAll, result, busy, totalFlowers, colorCount } = storeToRefs(store);

const showAscii = ref(false);

const issues = computed(function () {
  return validateFlowerState(state.value);
});

const invalid = computed(function () {
  return hasFlowerError(issues.value);
});

const rows = computed(function () {
  return store.toRows();
});

const resultSolution = computed(function () {
  if (!result.value || result.value.solutions.length === 0) return null;
  return result.value.solutions[0];
});

const summary = computed(function () {
  if (!result.value) return '';
  const res = result.value;
  if (res.solutions.length === 0) {
    if (res.aborted || res.timedOut) {
      return (
        '在搜索预算内没有找到解（已搜索 ' +
        res.nodes +
        ' 步 / ' +
        res.elapsedMs +
        ' ms）。可以试试：减少颜色、缩小场地，或取消「必须填满」。'
      );
    }
    return '这个局面无解。';
  }
  const text = '找到解 · 搜索 ' + res.nodes + ' 个节点 · 用时 ' + res.elapsedMs + ' ms';
  return res.aborted ? text + '（达到搜索预算，不保证最短）' : text;
});

function onPreset(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  if (value) store.applyPreset(value);
}

function onSize(event: Event, which: 'w' | 'h'): void {
  const raw = parseInt((event.target as HTMLInputElement).value, 10) || 1;
  const clamped = Math.max(1, Math.min(20, raw));
  const w = which === 'w' ? clamped : state.value.board.w;
  const h = which === 'h' ? clamped : state.value.board.h;
  store.setSize(w, h);
}

function onCell(index: number): void {
  store.toggleCell(index);
}

function setMode(next: FlowersMode): void {
  mode.value = next;
}

function loadRows(list: string[]): void {
  store.importRows(list);
}

function onFillAll(event: Event): void {
  fillAll.value = (event.target as HTMLInputElement).checked;
}
</script>

<template>
  <div class="wwps">
    <div class="wwps-col wwps-col--left">
      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">预设</span>
        <select class="wwps-select" :value="presetId" @change="onPreset">
          <option value="">自定义</option>
          <option v-for="preset in FLOWER_PRESETS" :key="preset.id" :value="preset.id">{{ preset.name }}</option>
        </select>
        <span class="wwps-toolbar-label">尺寸</span>
        <input
          class="wwps-num"
          type="number"
          min="1"
          max="20"
          :value="state.board.w"
          @change="onSize($event, 'w')"
        />
        <span class="wwps-toolbar-label">×</span>
        <input
          class="wwps-num"
          type="number"
          min="1"
          max="20"
          :value="state.board.h"
          @change="onSize($event, 'h')"
        />
      </div>

      <div class="wwps-toolbar">
        <button
          class="wwps-btn"
          :class="{ 'wwps-btn--active': mode === 'shape' }"
          type="button"
          @click="setMode('shape')"
        >
          画场地
        </button>
        <button
          class="wwps-btn"
          :class="{ 'wwps-btn--active': mode === 'flower' }"
          type="button"
          @click="setMode('flower')"
        >
          放花
        </button>
        <button class="wwps-btn" type="button" @click="store.clearFlowers()">清空花</button>
        <button class="wwps-btn" type="button" @click="store.clearBoard()">清空场地</button>
        <button class="wwps-btn" type="button" @click="store.fillBoard()">填满场地</button>
        <button class="wwps-btn" type="button" @click="showAscii = !showAscii">ASCII</button>
      </div>

      <div class="wwps-palette">
        <button
          v-for="(color, i) in FLOWER_COLORS"
          :key="i"
          class="wwps-swatch"
          :class="{ 'wwps-swatch--active': activeColor === i }"
          type="button"
          :style="{ backgroundColor: color.deep }"
          :title="'颜色 ' + (i + 1)"
          @click="activeColor = i"
        />
      </div>

      <div class="wwps-editor-host">
        <FlowerGrid :state="state" editable @cell="onCell" />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="点号或空格 = 场地外；井号 = 场地内空格；数字 1-9 = 花（也可用字母 a-i）。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="invalid ? 'wwps-status--bad' : 'wwps-status--ok'">
        场地 {{ state.board.playable }} 格 · 花 {{ totalFlowers }} 朵 / {{ colorCount }} 种颜色
      </div>
      <ul v-if="issues.length" class="wwps-issues">
        <li
          v-for="(issue, i) in issues"
          :key="i"
          :class="{ 'wwps-issue--warn': issue.level === 'warn' }"
        >
          {{ issue.message }}
        </li>
      </ul>
      <label class="wwps-check">
        <input type="checkbox" :checked="fillAll" @change="onFillAll" />
        <span>必须填满所有空格（经典 Numberlink）</span>
      </label>
      <p class="wwps-hint">
        {{ mode === 'shape' ? '画场地：点击格子把它加入 / 移出场地。' : '放花：先选颜色，再点格子放花；点已有花会移除。' }}
      </p>
      <div class="wwps-actions">
        <button
          class="wwps-btn wwps-btn--primary"
          type="button"
          :disabled="invalid || busy"
          @click="store.runSolve()"
        >
          {{ busy ? '求解中…' : '求解' }}
        </button>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
      <template v-if="resultSolution">
        <div class="wwps-hint">只显示接到通路的路径，其余格子保持原样。</div>
        <div class="wwps-result-preview">
          <FlowerGrid :state="state" :solution="resultSolution" :editable="false" />
        </div>
      </template>
    </div>
  </div>
</template>
