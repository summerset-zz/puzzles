<script setup lang="ts">
/** 带文字的复选框。 */
defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

function onChange(event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).checked);
}
</script>

<template>
  <label class="wwps-check">
    <input type="checkbox" :checked="modelValue" @change="onChange" />
    <span><slot /></span>
  </label>
</template>
