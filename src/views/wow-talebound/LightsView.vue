<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useLightsStore } from '../../stores/lights';
import type { LightsMode } from '../../stores/lights';
import { LIGHTS_PRESETS } from '../../presets';
import type { LightsState } from '../../core/lights';
import LightsGrid from '../../components/LightsGrid.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';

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

function onPreset(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  if (value) store.applyPreset(value);
}

function onSize(event: Event, which: 'w' | 'h'): void {
  const raw = parseInt((event.target as HTMLInputElement).value, 10) || 1;
  const clamped = Math.max(1, Math.min(40, raw));
  const w = which === 'w' ? clamped : state.value.board.w;
  const h = which === 'h' ? clamped : state.value.board.h;
  store.setSize(w, h);
}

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
        <select class="wwps-select" :value="presetId" @change="onPreset">
          <option value="">自定义</option>
          <option v-for="preset in LIGHTS_PRESETS" :key="preset.id" :value="preset.id">{{ preset.name }}</option>
        </select>
        <span class="wwps-toolbar-label">尺寸</span>
        <input
          class="wwps-num"
          type="number"
          min="1"
          max="40"
          :value="state.board.w"
          @change="onSize($event, 'w')"
        />
        <span class="wwps-toolbar-label">×</span>
        <input
          class="wwps-num"
          type="number"
          min="1"
          max="40"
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
        <button
          class="wwps-btn wwps-btn--primary"
          type="button"
          :disabled="state.board.playable === 0"
          @click="store.runSolve()"
        >
          求解
        </button>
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
          <button class="wwps-btn" type="button" :disabled="index <= 0" @click="store.step(-1)">
            ‹ 上一个
          </button>
          <span class="wwps-nav-counter">
            {{ index + 1 }} / {{ result.solutions.length }}（{{ currentSolution ? currentSolution.length : 0 }} 步）
          </span>
          <button
            class="wwps-btn"
            type="button"
            :disabled="index >= result.solutions.length - 1"
            @click="store.step(1)"
          >
            下一个 ›
          </button>
          <button class="wwps-btn" type="button" @click="startDemo">演示</button>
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
