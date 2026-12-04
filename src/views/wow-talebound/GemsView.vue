<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { GEM_COLORS, colorCounts, colorLabel, describeMove } from '../../core/gems';
import { useGemsStore } from '../../stores/gems';
import { GEM_PRESETS } from '../../presets';
import GemsGrid from '../../components/GemsGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = useGemsStore();
const {
  state,
  presetId,
  editMode,
  paintColor,
  result,
  step,
  baseRows,
  gemRows,
  issues,
  solved,
  moves,
  stepCount,
  boardAtStep,
} = storeToRefs(store);

const showAscii = ref(false);

const presetOptions = computed(function () {
  return GEM_PRESETS.map(function (preset) {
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

/** 底座各颜色的数量，作为「场地长什么样」的摘要。 */
const counts = computed(function () {
  const list = colorCounts(state.value.base);
  const parts: string[] = [];
  for (let c = 0; c < list.length; c++) {
    if (list[c] > 0) parts.push(colorLabel(c) + ' ' + list[c]);
  }
  return parts.join(' · ');
});

const summary = computed(function () {
  const res = result.value;
  if (!res) return '';
  if (!res.solution) {
    return res.aborted
      ? '没算完：搜索预算用完了（' + res.nodes + ' 个状态 / ' + res.elapsedMs + ' ms），可能还有解。'
      : '无解：这些宝石无论怎么推行、推列都摆不回底座。';
  }
  return (
    '最少 ' +
    res.solution.moves.length +
    ' 步 · 搜索 ' +
    res.nodes +
    ' 个状态 · 用时 ' +
    res.elapsedMs +
    ' ms'
  );
});

function onCell(index: number): void {
  store.paintCell(index);
}

function loadBase(rows: string[]): void {
  store.importBase(rows);
}

function loadGems(rows: string[]): void {
  store.importGems(rows);
}
</script>

<template>
  <div class="wwps">
    <div class="wwps-col wwps-col--left">
      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">预设</span>
        <BaseSelect v-model="presetModel" :options="presetOptions" placeholder="自定义" />
        <span class="wwps-toolbar-label">尺寸</span>
        <BaseInput v-model="sizeW" :min="1" :max="10" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="sizeH" :min="1" :max="10" />
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">编辑</span>
        <BaseButton :variant="editMode === 'gem' ? 'active' : 'default'" @click="store.setEditMode('gem')">
          宝石
        </BaseButton>
        <BaseButton :variant="editMode === 'base' ? 'active' : 'default'" @click="store.setEditMode('base')">
          底座
        </BaseButton>
        <span class="wwps-toolbar-label">颜色</span>
        <div class="wwps-palette">
          <button
            v-for="(color, index) in GEM_COLORS"
            :key="color.key"
            class="wwps-swatch"
            :class="{ 'wwps-swatch--active': paintColor === index }"
            :style="{ background: color.css }"
            :title="color.label + '（' + color.letter + '）'"
            type="button"
            @click="store.setPaintColor(index)"
          />
        </div>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-editor-host">
        <GemsGrid :state="state" editable @cell="onCell" />
      </div>

      <template v-if="showAscii">
        <div class="wwps-section-title">底座</div>
        <AsciiPanel
          :rows="baseRows"
          hint="一行一排，字母：G 绿 / W 白 / R 红 / B 蓝 / Y 黄 / P 紫 / O 橙 / C 青。"
          @load="loadBase"
        />
        <div class="wwps-section-title">宝石</div>
        <AsciiPanel
          :rows="gemRows"
          hint="同上；改完点「从文本载入」就替换当前盘面。"
          @load="loadGems"
        />
      </template>
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="issues.length > 0 ? 'wwps-status--bad' : 'wwps-status--ok'">
        场地 {{ state.w }} × {{ state.h }} · 底座 {{ counts }}
      </div>
      <ul v-if="issues.length > 0" class="wwps-issues">
        <li v-for="issue in issues" :key="issue.code">{{ issue.message }}</li>
      </ul>
      <div v-else-if="solved" class="wwps-status wwps-status--ok">当前宝石已经全部压在自己的底座上。</div>
      <p class="wwps-hint">
        推一整行或一整列，该行 / 列循环移动一格。目标是每格宝石颜色与底座相同。
        格子外圈是底座颜色，中间圆点是宝石。
      </p>
      <div class="wwps-actions">
        <BaseButton variant="primary" :disabled="issues.length > 0" @click="store.runSolve()">求解</BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
      <template v-if="moves.length > 0 && boardAtStep">
        <div class="wwps-toolbar">
          <BaseButton :disabled="step === 0" @click="store.gotoStep(step - 1)">‹ 上一步</BaseButton>
          <span class="wwps-status">第 {{ step }} / {{ stepCount }} 步</span>
          <BaseButton :disabled="step >= stepCount" @click="store.gotoStep(step + 1)">下一步 ›</BaseButton>
          <BaseButton @click="store.resetStep()">回到初始</BaseButton>
        </div>
        <div class="wwps-result-preview">
          <GemsGrid :state="state" :cells="boardAtStep" :editable="false" />
        </div>
        <div class="wwps-steps">
          <button
            v-for="(move, index) in moves"
            :key="index"
            class="wwps-step"
            :class="{ 'wwps-step--active': step === index + 1 }"
            type="button"
            @click="store.gotoStep(index + 1)"
          >
            <span class="wwps-step-index">{{ index + 1 }}</span>{{ describeMove(move) }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
