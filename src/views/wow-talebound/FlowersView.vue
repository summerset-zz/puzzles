<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { MAX_FLOWER_COLORS } from '../../core/flowers';
import { FLOWER_COLORS } from '../../palette';
import { useFlowersStore } from '../../stores/flowers';
import { FLOWER_PRESETS } from '../../presets';
import FlowerGrid from '../../components/FlowerGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseCheckbox from '../../components/ui/BaseCheckbox.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = useFlowersStore();
const { state, presetId, tool, activeColor, fillAll, result, busy, counts, totalFlowers, colorCount, locked } =
  storeToRefs(store);

const showAscii = ref(false);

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
  },
});

const sizeW = computed({
  get: function () {
    return state.value.board.w;
  },
  set: function (value: number) {
    store.setSize(value, state.value.board.h);
  },
});

const sizeH = computed({
  get: function () {
    return state.value.board.h;
  },
  set: function (value: number) {
    store.setSize(state.value.board.w, value);
  },
});

/** 工具按钮：12 种颜色，每个带自己的已摆放数量。 */
const swatches = computed(function () {
  const out: { value: number; letter: string; css: string; count: number }[] = [];
  for (let i = 0; i < MAX_FLOWER_COLORS; i++) {
    out.push({
      value: i,
      letter: FLOWER_COLORS[i].letter,
      css: FLOWER_COLORS[i].css,
      count: counts.value[i] || 0,
    });
  }
  return out;
});

const rows = computed(function () {
  return store.toRows();
});

const solution = computed(function () {
  if (!result.value) return null;
  return result.value.solutions.length > 0 ? result.value.solutions[0] : null;
});

const summary = computed(function () {
  const res = result.value;
  if (!res) return '';
  if (res.solutions.length === 0) {
    return res.aborted
      ? '没找到解。搜索预算用完了（' + res.nodes + ' 步 / ' + res.elapsedMs + ' ms），可能还有别的连法。'
      : '无解：这个摆法下没法让每对花各连一条互不交叉的路径。';
  }
  return '找到解 · 搜索 ' + res.nodes + ' 步 · 用时 ' + res.elapsedMs + ' ms';
});

function onCell(index: number): void {
  store.paintCell(index);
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
        <BaseSelect v-model="presetModel" :options="presetOptions" />
        <span class="wwps-toolbar-label">尺寸</span>
        <BaseInput v-model="sizeW" :min="1" :max="20" :disabled="locked" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="sizeH" :min="1" :max="20" :disabled="locked" />
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-editor-host">
        <FlowerGrid
          :state="state"
          :solution="solution"
          :active-color="tool === 'color' ? activeColor : -1"
          :editable="!locked"
          @cell="onCell"
        />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="A–L 表示 12 种花，`#` 是场地内空格，`.` 或空格是场地外。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">绘制工具</div>
      <div class="wwps-flower-tools">
        <button
          v-for="item in swatches"
          :key="item.value"
          class="wwps-flower-tool"
          :class="{
            'wwps-flower-tool--active': tool === 'color' && activeColor === item.value,
            'wwps-flower-tool--full': item.count >= 2,
          }"
          :disabled="locked"
          type="button"
          @click="store.pickColor(item.value)"
        >
          <span class="wwps-flower-tool-dot" :style="{ background: item.css }" />
          <span class="wwps-flower-tool-letter">{{ item.letter }}</span>
          <span class="wwps-flower-tool-count">{{ item.count }}/2</span>
        </button>
      </div>
      <div class="wwps-toolbar">
        <BaseButton :variant="tool === 'erase' ? 'active' : 'default'" :disabled="locked" @click="store.pickErase()">
          单点清空
        </BaseButton>
        <BaseButton :disabled="locked" @click="store.clearFlowers()">全部清空</BaseButton>
        <BaseButton :disabled="locked" @click="store.fillField()">填满场地</BaseButton>
      </div>

      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="totalFlowers % 2 === 0 ? 'wwps-status--ok' : 'wwps-status--bad'">
        场地 {{ state.board.w }} × {{ state.board.h }} · 花 {{ totalFlowers }} 朵 / {{ colorCount }} 种颜色
      </div>
      <BaseCheckbox v-model="fillAll" :disabled="locked">必须填满所有空格（经典 Numberlink）</BaseCheckbox>
      <p class="wwps-hint">
        选一种颜色再点格子放花，每种颜色最多两朵；点已有的花可以把它摘掉。
        求解后每条路径画成一条同色粗线，画板和工具会锁定，点「编辑」继续改。
      </p>
      <div class="wwps-actions">
        <BaseButton v-if="!locked" variant="primary" :disabled="busy || totalFlowers === 0" @click="store.runSolve()">
          {{ busy ? '搜索中…' : '求解' }}
        </BaseButton>
        <BaseButton v-else variant="primary" @click="store.unlock()">编辑</BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
    </div>
  </div>
</template>
