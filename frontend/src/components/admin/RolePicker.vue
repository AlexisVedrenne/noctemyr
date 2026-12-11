<template>
  <div class="role-picker" role="radiogroup" :aria-labelledby="labelledby">
    <button
      v-for="r in ROLE_CHOICES"
      :key="r.name"
      type="button"
      role="radio"
      class="role-choice"
      :class="{ 'role-choice--on': modelValue === r.name }"
      :aria-checked="modelValue === r.name"
      :disabled="isDisabled(r.name)"
      @click="$emit('update:modelValue', r.name)"
    >
      <q-icon :name="r.icon" size="20px" class="role-choice-icon" />
      <span class="role-choice-text">
        <span class="role-choice-name">{{ t(`layout.roles.${r.name}`) }}</span>
        <span class="role-choice-desc">{{ t(`admin.roleDesc.${r.name}`) }}</span>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ROLE_CHOICES, type AccountRole } from 'src/components/admin/adminRoles';

/** One account role out of three, as cards (account and invitation windows). */
const props = withDefaults(defineProps<{
  modelValue: AccountRole;
  labelledby: string;
  /** Roles that cannot be picked (your own SuperAdmin role, for instance). */
  disabledRoles?: AccountRole[];
}>(), { disabledRoles: () => [] });
defineEmits<{ 'update:modelValue': [AccountRole] }>();

const { t } = useI18n();
const isDisabled = (name: AccountRole) => props.disabledRoles.includes(name);
</script>

<style scoped>
.role-picker { display: flex; flex-direction: column; gap: 8px; }
.role-choice {
  display: flex; align-items: flex-start; gap: 12px; width: 100%;
  padding: 12px 16px; border-radius: 4px; text-align: left; cursor: pointer;
  background: rgba(4, 8, 15, 0.6); border: 1px solid var(--sd-line-soft); color: var(--sd-ink-muted);
  font: inherit; transition: border-color 0.15s, background 0.15s;
}
.role-choice:hover:not(:disabled) { border-color: rgba(253, 200, 0, 0.45); }
.role-choice:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.role-choice:disabled { opacity: 0.45; cursor: not-allowed; }
.role-choice--on { border-color: var(--sd-gold); background: rgba(253, 200, 0, 0.08); }
.role-choice-icon { margin-top: 2px; color: var(--sd-ink-muted); }
.role-choice--on .role-choice-icon { color: var(--sd-gold); }
.role-choice-text { display: flex; flex-direction: column; gap: 4px; }
.role-choice-name { font-family: var(--sd-display); font-size: 1.05rem; color: var(--sd-ink); }
.role-choice-desc { font-size: 0.75rem; line-height: 1.45; }
</style>
