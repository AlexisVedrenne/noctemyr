<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--wide system-info-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="system ? gameSystemRegistry.getLabel(system.key, system.label) : ''" :title-id="titleId" icon="mdi-book-open-page-variant-outline" @close="open = false" />
      <div class="seuil-dialog-body system-info-body">
        <div class="system-info-head">
          <img v-if="logo" :src="logo" class="system-info-logo" alt="" />
          <div class="system-info-intro">
            <p v-if="summary" class="system-info-summary">{{ summary }}</p>
            <ul v-if="genres.length" class="system-info-genres" :aria-label="$t('campaign.form.systemGenres')">
              <li v-for="g in genres" :key="g">{{ g }}</li>
            </ul>
          </div>
        </div>
        <DocReader class="system-info-rules" :markdown="markdown" :loading="loading" :error="error" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';
import { useSystemRules } from 'src/game-systems/core/useSystemRules';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import DocReader from 'src/components/docs/DocReader.vue';

/** A game system: logo, summary and full rules, shipped with its code (campaign settings, admin). */
const props = defineProps<{ system: GameSystemDto | null | undefined }>();
const open = defineModel<boolean>({ required: true });
const { t: $t } = useI18n();
const meta = useSystemMeta();
const titleId = `system-${Math.random().toString(36).slice(2, 8)}`;

const key = computed(() => props.system?.key ?? null);
const logo = computed(() => meta.logo(key.value));
const summary = computed(() => meta.summary(key.value));
const genres = computed(() => meta.genres(key.value));
const { markdown, loading, error } = useSystemRules(key, open);
</script>

<style scoped>
.system-info-dialog { height: 86vh; display: flex; flex-direction: column; }
.system-info-body { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.system-info-head { display: flex; gap: 16px; align-items: flex-start; flex-shrink: 0; }
.system-info-logo { width: 72px; height: 72px; flex-shrink: 0; }
.system-info-intro { min-width: 0; }
.system-info-summary { margin: 0; line-height: 1.6; color: var(--sd-ink); }
.system-info-genres { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 0; padding: 0; }
.system-info-genres li {
  padding: 2px 10px; border: 1px solid var(--sd-gold-line); border-radius: 999px;
  font-size: 0.75rem; color: var(--sd-gold);
}
.system-info-rules {
  flex: 1;
  border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.4);
}
</style>
