<template>
  <div class="pwd-rules" :class="{ 'pwd-rules--dark': dark }" aria-live="polite">
    <p class="pwd-rules-title">{{ $t('auth.password.rulesTitle') }}</p>
    <ul>
      <li v-for="rule in rules" :key="rule.key" :class="{ ok: rule.ok }">
        <q-icon :name="rule.ok ? 'mdi-check-circle' : 'mdi-circle-outline'" size="14px" />
        <span>{{ $t(`auth.password.${rule.key}`) }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { PASSWORD_RULES } from 'src/utils/passwordPolicy';

const props = withDefaults(defineProps<{ password: string; dark?: boolean }>(), { dark: false });
const rules = computed(() => PASSWORD_RULES.map((r) => ({ key: r.key, ok: r.test(props.password ?? '') })));
</script>

<style scoped>
.pwd-rules {
  margin: 2px 0 6px;
  font-family: 'Inter', sans-serif;
  font-size: 12.5px;
  color: #4B5563;
}

.pwd-rules-title {
  margin: 0 0 4px;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px 12px;
}

li {
  display: flex;
  align-items: center;
  gap: 6px;
}

li.ok {
  color: #15803D;
}

.pwd-rules--dark {
  color: var(--ink-muted, #AEB9D3);
  font-family: var(--font-mono, 'IBM Plex Mono', monospace);
  font-size: 0.75rem;
}

.pwd-rules--dark li.ok {
  color: #4ADE80;
}

@media (max-width: 599px) {
  ul {
    grid-template-columns: 1fr;
  }
}
</style>
