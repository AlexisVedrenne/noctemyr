<template>
  <section class="join" :aria-labelledby="`${uid}-title`">
    <h2 :id="`${uid}-title`">{{ t('home.join.title') }}</h2>
    <p>{{ t('home.join.text') }}</p>
    <form class="field" novalidate @submit.prevent="join">
      <q-input
        v-model="link"
        dense
        outlined
        dark
        type="url"
        class="join-input"
        :label="t('home.join.label')"
        placeholder="https://…/#/campaign/join/…"
        :error="!!error"
        :error-message="error"
        no-error-icon
        @update:model-value="error = ''"
      />
      <q-btn type="submit" unelevated no-caps color="primary" class="join-btn" :label="t('home.join.button')" />
    </form>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { inviteToken } from './homeModel';

const { t } = useI18n();
const router = useRouter();
const { play } = useAmbianceSound();
const uid = `join-${Math.random().toString(36).slice(2, 8)}`;
const link = ref('');
const error = ref('');

/** The pasted link opens the invitation page (it shows the campaign and asks to join). */
function join() {
  const token = inviteToken(link.value);
  if (!token) {
    error.value = t('home.join.invalid');
    return;
  }
  play('tick');
  void router.push({ name: 'joinCampaign', params: { token } });
}
</script>

<style scoped>
.join {
  position: relative; overflow: hidden; padding: 24px; border-radius: 8px;
  background: linear-gradient(135deg, rgba(2, 80, 204, 0.35), rgba(10, 22, 48, 0.9) 70%);
  border: 1px solid rgba(147, 184, 245, 0.3);
}
.join::before {
  content: ''; position: absolute; width: 220px; height: 220px; right: -80px; top: -80px; border-radius: 50%;
  border: 1px solid rgba(253, 200, 0, 0.25); box-shadow: 0 0 0 24px rgba(253, 200, 0, 0.04), 0 0 0 48px rgba(253, 200, 0, 0.03);
  pointer-events: none;
}
.join h2 { font-size: 1.5rem; margin: 0 0 4px; color: var(--ink); }
.join p { margin: 0 0 16px; color: #C9D3E8; }
.field { display: flex; gap: 8px; align-items: flex-start; position: relative; }
.join-input { flex: 1; min-width: 0; }
.join-input :deep(.q-field__control) { background: var(--night-0); }
.join-btn { min-height: 40px; }
</style>
