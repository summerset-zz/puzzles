<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { usePackStore } from '../../stores/pack';
import { PRESETS } from '../../presets';
import { PIECE_COLORS } from '../../palette';
import { PIECE_KINDS, PIECE_LABELS, getOrientations } from '../../core/geometry';
import { boardToRows } from '../../core/board';
import PackBoard from '../../components/PackBoard.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';

const store = usePackStore();
const {
  board,
  counts,
  presetId,
  stats,
  issues,
  invalid,
  cells,
  pieces,
  locked,
  current,
  progress,
  exact,
} = storeToRefs(store);

const showAscii = ref(false);

const previews = computed(function () {
  const out: Record<string, { w: number; h: number; dots: boolean[] }> = {};
  for (let i = 0; i < PIECE_KINDS.length; i++) {
    const kind = PIECE_KINDS[i];
    const ori = getOrientations(kind)[0];
    const dots: boolean[] = [];
    for (let y = 0; y < ori.h; y++) {
      for (let x = 0; x < ori.w; x++) {
        let filled = false;
        for (let k = 0; k < ori.cells.length; k++) {
          if (ori.cells[k].x === x && ori.cells[k].y === y) {
            filled = true;
            break;
          }
        }
        dots.push(filled);
      }
    }
    out[kind] = { w: ori.w, h: ori.h, dots: dots };
  }
  return out;
});

const rows = computed(function () {
  return boardToRows(board.value);
});

const presetOptions = computed(function () {
  return PRESETS.map(function (preset) {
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
    return board.value.w;
  },
  set: function (value: number) {
    store.setSize(value, board.value.h);
  },
});

const boardH = computed({
  get: function () {
    return board.value.h;
  },
  set: function (value: number) {
    store.setSize(board.value.w, value);
  },
});

const summary = computed(function () {
  if (!stats.value) return '';
  return (
    '找到 ' +
    (current.value ? 1 : 0) +
    ' 个解 · 搜索 ' +
    stats.value.nodes +
    ' 个节点 · 用时 ' +
    stats.value.elapsedMs +
    ' ms'
  );
});

function onCell(index: number, value: number): void {
  store.toggleCell(index, value);
}

function loadRows(list: string[]): void {
  store.importRows(list);
}
</script>

<template>
  <div class="wwps">
    <div class="wwps-col wwps-col--left">
      <div class="wwps-toolbar">
        <span class="wwps-toolbar-label">场地预设</span>
        <BaseSelect v-model="presetModel" :options="presetOptions" />
        <span class="wwps-toolbar-label">尺寸</span>
        <BaseInput v-model="boardW" :min="1" :max="40" :disabled="locked" />
        <span class="wwps-toolbar-label">×</span>
        <BaseInput v-model="boardH" :min="1" :max="40" :disabled="locked" />
        <BaseButton :disabled="locked" @click="store.clearBoard()">清空</BaseButton>
        <BaseButton :disabled="locked" @click="store.fillBoard()">全满</BaseButton>
        <BaseButton @click="showAscii = !showAscii">ASCII</BaseButton>
      </div>

      <div class="wwps-editor-host">
        <PackBoard :board="board" :placements="current" :editable="!locked" @cell="onCell" />
      </div>

      <AsciiPanel
        v-if="showAscii"
        :rows="rows"
        hint="用 # 表示场地、. 或空格表示空白。行首空格会保留 —— 十字形之类的形状靠它定位。"
        @load="loadRows"
      />
    </div>

    <div class="wwps-col wwps-col--right">
      <div class="wwps-section-title">方块</div>
      <div class="wwps-pieces">
        <div v-for="kind in PIECE_KINDS" :key="kind" class="wwps-piece-row">
          <span
            class="wwps-piece-preview"
            :style="{
              gridTemplateColumns: 'repeat(' + previews[kind].w + ', 9px)',
              gridTemplateRows: 'repeat(' + previews[kind].h + ', 9px)',
              color: PIECE_COLORS[kind],
            }"
          >
            <i
              v-for="(filled, idx) in previews[kind].dots"
              :key="idx"
              class="wwps-piece-dot"
              :class="{ 'wwps-piece-dot--on': filled }"
            />
          </span>
          <span class="wwps-piece-name">{{ PIECE_LABELS[kind] }}</span>
          <span class="wwps-stepper">
            <BaseButton :disabled="locked || counts[kind] <= 0" @click="store.bumpCount(kind, -1)">−</BaseButton>
            <span class="wwps-stepper-value">{{ counts[kind] }}</span>
            <BaseButton :disabled="locked" @click="store.bumpCount(kind, 1)">+</BaseButton>
          </span>
        </div>
      </div>
      <div class="wwps-toolbar">
        <BaseButton :disabled="locked" @click="store.resetCounts()">全部清零</BaseButton>
      </div>

      <div class="wwps-section-title">配平</div>
      <div
        class="wwps-progress"
        :class="{ 'wwps-progress--exact': exact, 'wwps-progress--over': cells > board.playable }"
      >
        <div class="wwps-progress-fill" :style="{ width: Math.round(progress * 100) + '%' }" />
      </div>
      <div class="wwps-status" :class="invalid ? 'wwps-status--bad' : 'wwps-status--ok'">
        场地 {{ board.playable }} 格 · 方块 {{ pieces }} 块 = {{ cells }} 格
      </div>
      <ul v-if="issues.length" class="wwps-issues">
        <li v-for="(issue, i) in issues" :key="i" :class="{ 'wwps-issue--warn': issue.level === 'warn' }">
          {{ issue.message }}
        </li>
      </ul>
    </div>

    <div class="wwps-actions">
      <BaseButton v-if="!locked" variant="primary" :disabled="invalid" @click="store.runSolve(1)">求解</BaseButton>
      <BaseButton v-else variant="primary" @click="store.unlock()">编辑</BaseButton>
    </div>

    <div v-if="stats" class="wwps-results">
      <div class="wwps-result-summary">{{ summary }}</div>
    </div>
  </div>
</template>
