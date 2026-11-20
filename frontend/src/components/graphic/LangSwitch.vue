<template>
  <div class="lang-switch" role="group" :aria-label="$t('login.language')">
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
import { useLocale } from 'src/composables/useLocale';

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

.lang-btn:focus-visible {
  outline: 2px solid #4338CA;
  outline-offset: 2px;
}
</style>
