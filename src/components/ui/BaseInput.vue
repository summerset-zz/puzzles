<script setup lang="ts">
/** 数字输入框。v-model 绑 number，越界自动夹紧。 */
const props = withDefaults(
  defineProps<{
    modelValue: number;
    min?: number;
    max?: number;
  }>(),
  { min: 1, max: 999 }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void;
}>();

function onChange(event: Event): void {
  const el = event.target as HTMLInputElement;
  let value = parseInt(el.value, 10);
  if (isNaN(value)) value = props.min;
  const clamped = Math.max(props.min, Math.min(props.max, value));
  el.value = String(clamped);
  emit('update:modelValue', clamped);
}
</script>

<template>
  <input class="wwps-num" type="number" :min="min" :max="max" :value="modelValue" @change="onChange" />
</template>
