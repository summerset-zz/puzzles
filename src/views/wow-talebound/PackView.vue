<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { usePackStore } from '../../stores/pack';
import { PRESETS } from '../../presets';
import { PIECE_COLORS } from '../../palette';
import { PIECE_KINDS, PIECE_LABELS, getOrientations } from '../../core/geometry';
import type { PieceKind } from '../../core/geometry';
import { boardToRows } from '../../core/board';
import PackBoard from '../../components/PackBoard.vue';
import AsciiPanel from '../../components/AsciiPanel.vue';

const store = usePackStore();
const { board, counts, presetId, solutions, stats, issues, invalid, cells, pieces } = storeToRefs(store);

const showAscii = ref(false);
const resultIndex = ref(0);

watch(solutions, function () {
  resultIndex.value = 0;
});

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

const resultColors = computed(function () {
  const solution = solutions.value[resultIndex.value];
  if (!solution) return null;
  const total = board.value.w * board.value.h;
  const colors: Array<string | null> = [];
  for (let i = 0; i < total; i++) colors.push(null);
  for (let i = 0; i < solution.length; i++) {
    const placement = solution[i];
    for (let k = 0; k < placement.cells.length; k++) {
      colors[placement.cells[k]] = PIECE_COLORS[placement.kind];
    }
  }
  return colors;
});

function onPreset(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  if (value) store.applyPreset(value);
}

function onSize(event: Event, which: 'w' | 'h'): void {
  const raw = parseInt((event.target as HTMLInputElement).value, 10) || 1;
  const clamped = Math.max(1, Math.min(40, raw));
  const w = which === 'w' ? clamped : board.value.w;
  const h = which === 'h' ? clamped : board.value.h;
  store.setSize(w, h);
}

function onCount(kind: PieceKind, event: Event): void {
  store.setCount(kind, parseInt((event.target as HTMLInputElement).value, 10) || 0);
}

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
        <span class="wwps-toolbar-label">预设</span>
        <select class="wwps-select" :value="presetId" @change="onPreset">
          <option value="">自定义</option>
          <option v-for="preset in PRESETS" :key="preset.id" :value="preset.id">{{ preset.name }}</option>
        </select>
        <span class="wwps-toolbar-label">尺寸</span>
        <input class="wwps-num" type="number" min="1" max="40" :value="board.w" @change="onSize($event, 'w')" />
        <span class="wwps-toolbar-label">×</span>
        <input class="wwps-num" type="number" min="1" max="40" :value="board.h" @change="onSize($event, 'h')" />
        <button class="wwps-btn" type="button" @click="store.clearBoard()">清空</button>
        <button class="wwps-btn" type="button" @click="store.fillBoard()">全满</button>
        <button class="wwps-btn" type="button" @click="showAscii = !showAscii">ASCII</button>
      </div>

      <div class="wwps-editor-host">
        <PackBoard :board="board" editable @cell="onCell" />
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
        <label v-for="kind in PIECE_KINDS" :key="kind" class="wwps-piece-row">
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
          <input
            class="wwps-num"
            type="number"
            min="0"
            max="99"
            :value="counts[kind]"
            @change="onCount(kind, $event)"
          />
        </label>
      </div>
      <div class="wwps-status" :class="invalid ? 'wwps-status--bad' : 'wwps-status--ok'">
        场地 {{ board.playable }} 格 · 方块 {{ pieces }} 块 / {{ cells }} 格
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
    </div>

    <div class="wwps-actions">
      <button class="wwps-btn wwps-btn--primary" type="button" :disabled="invalid" @click="store.runSolve(1)">
        求解
      </button>
      <button class="wwps-btn" type="button" :disabled="invalid" @click="store.runSolve(0)">查找全部解</button>
    </div>

    <div v-if="solutions.length && stats" class="wwps-results">
      <div class="wwps-result-summary">
        找到 {{ solutions.length }} 个解 · 搜索 {{ stats.nodes }} 个节点 · 用时 {{ stats.elapsedMs }} ms
      </div>
      <div class="wwps-nav">
        <button class="wwps-btn" type="button" :disabled="resultIndex <= 0" @click="resultIndex--">
          ‹ 上一个
        </button>
        <span class="wwps-nav-counter">{{ resultIndex + 1 }} / {{ solutions.length }}</span>
        <button
          class="wwps-btn"
          type="button"
          :disabled="resultIndex >= solutions.length - 1"
          @click="resultIndex++"
        >
          下一个 ›
        </button>
      </div>
      <div class="wwps-result-preview">
        <PackBoard :board="board" :colors="resultColors" :editable="false" />
      </div>
    </div>
  </div>
</template>
