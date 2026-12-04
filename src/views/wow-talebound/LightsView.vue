<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useLightsStore } from '../../stores/lights';
import type { LightsMode } from '../../stores/lights';
import { LIGHTS_PRESETS } from '../../presets';
import type { LightsState } from '../../core/lights';
import LightsGrid from '../../components/LightsGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = useLightsStore();
const { state, presetId, mode, result, index, currentSolution, onCount } = storeToRefs(store);

const showAscii = ref(false);

const demoState = ref<LightsState | null>(null);
const demoStep = ref(0);
let demoTimer: number | null = null;

const rows = computed(function () {
  return store.toRows();
});

const displayState = computed(function () {
  return demoState.value ? demoState.value : state.value;
});

const displayPresses = computed(function () {
  return demoState.value ? null : currentSolution.value;
});

const demoText = computed(function () {
  if (!demoState.value) return '';
  const total = currentSolution.value ? currentSolution.value.length : 0;
  return '演示中 ' + demoStep.value + ' / ' + total;
});

function stopDemo(): void {
  if (demoTimer !== null) {
    clearInterval(demoTimer);
    demoTimer = null;
  }
  demoState.value = null;
  demoStep.value = 0;
}

function startDemo(): void {
  const solution = currentSolution.value;
  if (!solution || solution.length === 0) return;
  stopDemo();

  let current: LightsState = state.value;
  demoState.value = current;
  demoStep.value = 0;

  demoTimer = window.setInterval(function () {
    if (demoStep.value >= solution.length) {
      stopDemo();
      return;
    }
    current = store.pressOnCopy(current, solution[demoStep.value]);
    demoState.value = current;
    demoStep.value++;
  }, 420);
}

watch(state, function () {
  stopDemo();
});

onBeforeUnmount(stopDemo);

const presetOptions = computed(function () {
  return LIGHTS_PRESETS.map(function (preset) {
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

function setMode(next: LightsMode): void {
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
        <BaseInput v-model="boardW" :min="1" :max="40" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="boardH" :min="1" :max="40" />
      </div>

      <div class="wwps-toolbar">
        <BaseButton :variant="mode === 'shape' ? 'active' : 'default'" @click="setMode('shape')">画形状</BaseButton>
        <BaseButton :variant="mode === 'lights' ? 'active' : 'default'" @click="setMode('lights')">点灯</BaseButton>
        <BaseButton @click="store.clearBoard()">清空场地</BaseButton>
        <BaseButton @click="store.fillBoard()">填满场地</BaseButton>
        <BaseButton @click="store.allOff()">全灭</BaseButton>
        <BaseButton @click="store.allOn()">全亮</BaseButton>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-toolbar">
        <button
          class="wwps-btn"
          :class="{ 'wwps-btn--active': mode === 'shape' }"
          type="button"
          @click="setMode('shape')"
        >
          画形状
        </button>
        <button
          class="wwps-btn"
          :class="{ 'wwps-btn--active': mode === 'lights' }"
          type="button"
          @click="setMode('lights')"
        >
          点灯
        </button>
        <button class="wwps-btn" type="button" @click="store.clearBoard()">清空场地</button>
        <button class="wwps-btn" type="button" @click="store.fillBoard()">填满场地</button>
        <button class="wwps-btn" type="button" @click="store.allOff()">全灭</button>
        <button class="wwps-btn" type="button" @click="store.allOn()">全亮</button>
        <button class="wwps-btn" type="button" @click="showAscii = !showAscii">ASCII</button>
      </div>

      <div class="wwps-editor-host">
        <LightsGrid :state="displayState" :presses="displayPresses" editable @cell="onCell" />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="点号或空格 = 场地外；井号 = 场地内灯灭；星号 = 场地内灯亮。行首空格保留。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status wwps-status--ok">
        场地 {{ state.board.playable }} 格 · 亮灯 {{ onCount }} 盏
      </div>
      <div class="wwps-legend">
        <span class="wwps-legend-item"><i class="wwps-legend-dot wwps-legend-dot--on" />灯亮</span>
        <span class="wwps-legend-item"><i class="wwps-legend-dot wwps-legend-dot--off" />灯灭</span>
      </div>
      <p class="wwps-hint">
        {{ mode === 'shape' ? '画形状：点击格子把它加入 / 移出场地。' : '点灯：点击场地内的格子切换亮 / 灭。' }}
      </p>
      <div class="wwps-actions">
        <BaseButton variant="primary" :disabled="state.board.playable === 0" @click="store.runSolve()">
          求解
        </BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <template v-if="result.solutions.length === 0">
        <div class="wwps-result-summary">
          {{ onCount === 0 ? '灯已经全灭了，不用按任何格子。' : '这个局面无解。' }}
        </div>
      </template>
      <template v-else>
        <div class="wwps-result-summary">
          共 {{ result.totalSolutions }} 个解 · 最少按 {{ result.solutions[0].length }} 次 · 用时
          {{ result.elapsedMs }} ms
        </div>
        <div class="wwps-nav">
          <BaseButton :disabled="index <= 0" @click="store.step(-1)">‹ 上一个</BaseButton>
          <span class="wwps-nav-counter">
            {{ index + 1 }} / {{ result.solutions.length }}（{{ currentSolution ? currentSolution.length : 0 }} 步）
          </span>
          <BaseButton :disabled="index >= result.solutions.length - 1" @click="store.step(1)">下一个 ›</BaseButton>
          <BaseButton @click="startDemo">演示</BaseButton>
        </div>
        <div class="wwps-result-summary">
          {{ demoState ? demoText : '顺序无关：依次点击带编号的格子即可，从 1 开始。' }}
        </div>
        <div class="wwps-result-preview">
          <LightsGrid :state="displayState" :presses="displayPresses" :editable="false" />
        </div>
      </template>
    </div>
  </div>
</template>
