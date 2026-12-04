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
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseCheckbox from '../../components/ui/BaseCheckbox.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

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

const presetOptions = computed(function () {
  return FLOWER_PRESETS.map(function (preset) {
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

const boardW = computed({
  get: function () {
    return state.value.board.w;
  },
  set: function (value: number) {
    store.setSize(value, state.value.board.h);
  },
});

const boardH = computed({
  get: function () {
    return state.value.board.h;
  },
  set: function (value: number) {
    store.setSize(state.value.board.w, value);
  },
});

function onCell(index: number): void {
  store.toggleCell(index);
}

function setMode(next: FlowersMode): void {
  mode.value = next;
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
        <BaseInput v-model="boardW" :min="1" :max="20" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="boardH" :min="1" :max="20" />
      </div>

      <div class="wwps-toolbar">
        <BaseButton :variant="mode === 'shape' ? 'active' : 'default'" @click="setMode('shape')">画场地</BaseButton>
        <BaseButton :variant="mode === 'flower' ? 'active' : 'default'" @click="setMode('flower')">放花</BaseButton>
        <BaseButton @click="store.clearFlowers()">清空花</BaseButton>
        <BaseButton @click="store.clearBoard()">清空场地</BaseButton>
        <BaseButton @click="store.fillBoard()">填满场地</BaseButton>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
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
      <BaseCheckbox v-model="fillAll">必须填满所有空格（经典 Numberlink）</BaseCheckbox>
      <p class="wwps-hint">
        {{ mode === 'shape' ? '画场地：点击格子把它加入 / 移出场地。' : '放花：先选颜色，再点格子放花；点已有花会移除。' }}
      </p>
      <div class="wwps-actions">
        <BaseButton variant="primary" :disabled="invalid || busy" @click="store.runSolve()">
          {{ busy ? '求解中…' : '求解' }}
        </BaseButton>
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
