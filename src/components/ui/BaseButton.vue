<script setup lang="ts">
/**
 * 统一按钮。样式全部来自 .wwps-btn（见 styles/base.css），
 * 这里只负责 variant 语义；其它属性（disabled / @click / type…）自动透传。
 */
withDefaults(
  defineProps<{
    variant?: 'default' | 'primary' | 'active';
  }>(),
  { variant: 'default' }
);
</script>

<template>
  <button
    class="wwps-btn"
    :class="{
      'wwps-btn--primary': variant === 'primary',
      'wwps-btn--active': variant === 'active',
    }"
    type="button"
  >
    <slot />
  </button>
</template>
