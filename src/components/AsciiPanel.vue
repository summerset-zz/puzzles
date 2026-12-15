<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    rows: string[];
    hint: string;
    /** 边输入边生效（不靠点按钮），用于快速录入。 */
    live?: boolean;
    disabled?: boolean;
  }>(),
  { live: false, disabled: false }
);

const emit = defineEmits<{
  (e: 'load', rows: string[]): void;
}>();

const text = ref(props.rows.join('\n'));
const copied = ref(false);
const focused = ref(false);

let timer: number | null = null;

function textRows(): string[] {
  const rows = text.value.split(/\r\n|\r|\n/);
  while (rows.length > 0 && rows[rows.length - 1] === '') rows.pop();
  return rows;
}

function load(): void {
  if (props.disabled) return;
  const rows = textRows();
  if (rows.length === 0) return;
  emit('load', rows);
}

function scheduleLoad(): void {
  if (!props.live) return;
  if (timer !== null) clearTimeout(timer);
  timer = window.setTimeout(function () {
    timer = null;
    load();
  }, 140);
}

watch(
  function () {
    return props.rows.join('\n');
  },
  function (next) {
    // 正在输入时不要把光标顶乱；失焦 / 点盘面时再对齐
    if (focused.value) return;
    if (text.value === next) return;
    text.value = next;
  }
);

function onFocus(): void {
  focused.value = true;
}

function onBlur(): void {
  focused.value = false;
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
    load();
  }
  // 等盘面跟着文本更新完，再把文本对齐成标准写法
  void nextTick(function () {
    if (!focused.value) text.value = props.rows.join('\n');
  });
}

function exportText(): void {
  text.value = props.rows.join('\n');
}

async function copy(): Promise<void> {
  text.value = props.rows.join('\n');
  try {
    await navigator.clipboard.writeText(text.value);
    copied.value = true;
    setTimeout(function () {
      copied.value = false;
    }, 1200);
  } catch (err) {
    copied.value = false;
  }
}

onBeforeUnmount(function () {
  if (timer !== null) clearTimeout(timer);
});
</script>

<template>
  <div class="wwps-ascii">
    <textarea
      v-model="text"
      class="wwps-ascii-area"
      spellcheck="false"
      rows="9"
      :disabled="disabled"
      @input="scheduleLoad"
      @focus="onFocus"
      @blur="onBlur"
    />
    <div class="wwps-toolbar">
      <button class="wwps-btn" type="button" :disabled="disabled" @click="load">从文本载入</button>
      <button class="wwps-btn" type="button" @click="exportText">导出文本</button>
      <button class="wwps-btn" type="button" @click="copy">{{ copied ? '已复制' : '复制' }}</button>
    </div>
    <p class="wwps-hint">{{ hint }}</p>
  </div>
</template>
