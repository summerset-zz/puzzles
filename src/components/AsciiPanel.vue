<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{
  rows: string[];
  hint: string;
  rows_?: number;
}>();

const emit = defineEmits<{
  (e: 'load', rows: string[]): void;
}>();

const text = ref(props.rows.join('\n'));
const copied = ref(false);

watch(
  function () {
    return props.rows.join('\n');
  },
  function (next) {
    text.value = next;
  }
);

function load(): void {
  const rows = text.value.split(/\r\n|\r|\n/);
  while (rows.length > 0 && rows[rows.length - 1] === '') rows.pop();
  if (rows.length === 0) return;
  emit('load', rows);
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
</script>

<template>
  <div class="wwps-ascii">
    <textarea v-model="text" class="wwps-ascii-area" spellcheck="false" rows="9" />
    <div class="wwps-toolbar">
      <button class="wwps-btn" type="button" @click="load">从文本载入</button>
      <button class="wwps-btn" type="button" @click="exportText">导出文本</button>
      <button class="wwps-btn" type="button" @click="copy">{{ copied ? '已复制' : '复制' }}</button>
    </div>
    <p class="wwps-hint">{{ hint }}</p>
  </div>
</template>
