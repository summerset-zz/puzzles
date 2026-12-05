<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useLightsStore } from '../../stores/lights';
import { LIGHTS_PRESETS } from '../../presets';
import type { LightsState } from '../../core/lights';
import LightsGrid from '../../components/LightsGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = useLightsStore();
const { state, presetId, mode, result, index, currentSolution, onCount, locked } = storeToRefs(store);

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

const summary = computed(function () {
  const res = result.value;
  if (!res) return '';
  if (res.solutions.length === 0) {
    return onCount.value === 0 ? '灯已经全灭了，不用按任何格子。' : '这个局面无解。';
  }
  return (
    '共 ' +
    res.totalSolutions +
    ' 个解 · 最少按 ' +
    res.solutions[0].length +
    ' 次 · 用时 ' +
    res.elapsedMs +
    ' ms'
  );
});

function onCell(cellIndex: number): void {
  store.toggleCell(cellIndex);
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
        <BaseInput v-model="boardW" :min="1" :max="20" :disabled="locked" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="boardH" :min="1" :max="20" :disabled="locked" />
        <BaseButton :disabled="locked" @click="store.allOn()">全亮</BaseButton>
        <BaseButton :disabled="locked" @click="store.allOff()">全灭</BaseButton>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">工具</span>
        <BaseButton
          :variant="mode === 'lights' ? 'active' : 'default'"
          :disabled="locked"
          @click="store.setMode('lights')"
        >
          点灯
        </BaseButton>
        <BaseButton
          :variant="mode === 'shape' ? 'active' : 'default'"
          :disabled="locked"
          @click="store.setMode('shape')"
        >
          画场地
        </BaseButton>
        <span class="wwps-hint">点灯：切换这盏灯的亮 / 灭 · 画场地：切换这一格是场地还是空缺</span>
      </div>

      <div class="wwps-editor-host">
        <LightsGrid :state="displayState" :presses="displayPresses" :editable="!locked" @cell="onCell" />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="星号 = 灯亮，井号 = 灯灭，点或空格 = 场地外的空缺。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">状态</div>
      <div class="wwps-status" :class="onCount === 0 || locked ? 'wwps-status--ok' : 'wwps-status--bad'">
        场地 {{ state.board.w }} × {{ state.board.h }} · 可用 {{ state.board.playable }} 格 · 亮灯 {{ onCount }} 盏
        <template v-if="locked && currentSolution">· 按 {{ currentSolution.length }} 下可全灭</template>
      </div>
      <p class="wwps-hint">
        点击一格会翻转它自己和上下左右四格，空缺（场地外）的格子不参与翻转。
        同一格点两次等于没点，所以解只跟「点哪些格子」有关，顺序无所谓。
      </p>
      <div class="wwps-actions">
        <BaseButton v-if="!locked" variant="primary" @click="store.runSolve()">求解</BaseButton>
        <BaseButton v-else variant="primary" @click="store.unlock()">编辑</BaseButton>
      </div>
    </div>

    <div v-if="result" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
      <template v-if="result.solutions.length > 0">
        <div class="wwps-nav">
          <BaseButton :disabled="index <= 0" @click="store.step(-1)">‹ 上一个</BaseButton>
          <span class="wwps-nav-counter">
            {{ index + 1 }} / {{ result.solutions.length }}（{{ currentSolution ? currentSolution.length : 0 }} 步）
          </span>
          <BaseButton :disabled="index >= result.solutions.length - 1" @click="store.step(1)">下一个 ›</BaseButton>
          <BaseButton @click="startDemo">演示</BaseButton>
        </div>
        <div class="wwps-hint">
          {{ demoState ? demoText : '盘面上标的就是要按的格子，从 1 开始，顺序无所谓。' }}
        </div>
      </template>
    </div>
  </div>
</template>
