<template>
  <div class="lang-switch" :class="{ 'lang-switch--dark': dark }" role="group" :aria-label="$t('login.language')">
    <button
      v-for="l in locales"
      :key="l"
      type="button"
      class="lang-btn"
      :class="{ 'lang-btn--active': l === locale }"
      :aria-pressed="l === locale"
      @click="setLocale(l)"
    >{{ l.toUpperCase() }}</button>
  </div>
</template>

<script setup lang="ts">
import { useLocale } from 'src/composables/ui/useLocale';

withDefaults(defineProps<{ dark?: boolean }>(), { dark: false });
const { locale, locales, setLocale } = useLocale();
</script>

<style scoped>
.lang-switch {
  display: flex;
  justify-content: center;
  gap: 4px;
  margin-top: 12px;
}

.lang-btn {
  border: 1px solid rgba(67, 56, 202, 0.25);
  background: transparent;
  color: #4338CA;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
}

.lang-btn--active {
  background: #4338CA;
  border-color: #4338CA;
  color: #fff;
}

.lang-switch--dark .lang-btn {
  border-color: rgba(199, 210, 254, 0.35);
  color: #C7D2FE;
}

.lang-switch--dark .lang-btn--active {
  background: #6366F1;
  border-color: #6366F1;
  color: #fff;
}

.lang-btn:focus-visible {
  outline: 2px solid #4338CA;
  outline-offset: 2px;
}
</style>
