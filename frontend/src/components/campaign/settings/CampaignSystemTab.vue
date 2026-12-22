<template>
  <div class="panel-content">
    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.system.sectionTitle') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.system.sectionHint') }}</div>
      </div>
      <div class="section-block-body">
        <div class="system-display">
          <img
            v-if="meta.logo(systemKey)"
            :src="meta.logo(systemKey)!"
            class="system-icon-img"
            alt=""
          />
          <q-icon v-else name="mdi-dice-d20" size="28px" class="system-icon" />
          <div class="system-info">
            <div class="system-label">{{ currentSystemLabel }}</div>
            <div class="field-hint">{{ $t('campaignSettings.system.keyLabel', { key: systemKey || '—' }) }}</div>
          </div>
          <q-btn
            v-if="currentSystem"
            flat round dense
            icon="mdi-information-outline"
            size="sm"
            :aria-label="$t('campaignSettings.system.infoName', { name: currentSystemLabel })"
            @click="systemInfoOpen = true"
          />
        </div>

        <div v-if="currentSystem?.isDeprecated" class="system-deprecated" role="note">
          <q-icon name="mdi-archive-outline" size="16px" />
          {{ $t('campaignSettings.system.deprecated') }}
        </div>

        <!-- Description courte -->
        <div v-if="meta.summary(systemKey)" class="system-description">
          {{ meta.summary(systemKey) }}
        </div>

        <GameSystemInfoDialog v-model="systemInfoOpen" :system="currentSystem" />
      </div>
    </div>

    <!-- Generic system: what the GM set up, and the editor (full screen, with the sheet's preview) -->
    <div v-if="systemKey === 'generic'" class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.generic.title') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.generic.hint') }}</div>
      </div>
      <div class="section-block-body">
        <ul class="gen-summary">
          <li><q-icon name="mdi-dice-multiple-outline" size="16px" /><span>{{ genericSummary.dice }}</span></li>
          <li v-for="g in genericSummary.groups" :key="g.id">
            <q-icon name="mdi-format-list-bulleted" size="16px" />
            <span><strong>{{ g.name }}</strong> · {{ g.stats }}</span>
          </li>
          <li v-if="genericSummary.gauges"><q-icon name="mdi-gauge" size="16px" /><span>{{ genericSummary.gauges }}</span></li>
          <li><q-icon name="mdi-shield-outline" size="16px" /><span>{{ genericSummary.combat }}</span></li>
        </ul>
        <q-btn
          unelevated no-caps icon="mdi-tune-variant" class="seuil-dialog-ok gen-open"
          :label="$t('campaignSettings.generic.openEditor')" @click="editorOpen = true"
        />
      </div>
    </div>
    <GenericSystemEditor v-if="systemKey === 'generic'" v-model="editorOpen" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { GameSystemStore } from 'src/stores/gameSystem';
import GameSystemInfoDialog from '../GameSystemInfoDialog.vue';
import GenericSystemEditor from './GenericSystemEditor.vue';
import { formulaText, parseConfig } from 'src/game-systems/generic/types';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';

/** Game system of the campaign (read only), its rules, and the generic system's settings. */
const { t: $t } = useI18n();
const campaignStore = CampaignStore();
const gameSystemStore = GameSystemStore();
const meta = useSystemMeta();

const systemKey = computed(() => campaignStore.currentCampaign?.gameSystemKey ?? '');
const currentSystemLabel = computed(() => gameSystemStore.getLabel(systemKey.value));
const currentSystem = computed(() => gameSystemStore.getByKey(systemKey.value));
const systemInfoOpen = ref(false);

// Generic system: one line per part of the settings.
const editorOpen = ref(false);
const genericSummary = computed(() => {
  const c = parseConfig(campaignStore.currentCampaign?.gameSystemConfig);
  const stats = c.groups.flatMap((g) => g.stats);
  const iniStat = stats.find((s) => s.id === c.initiative.statId);
  // HP only when its maximum follows a stat; each gauge with its formula, if any.
  const hpFormula = formulaText(c, c.hp.base, c.hp);
  const gaugeList = [
    ...(hpFormula ? [`${$t('game.genericSheet.hp')} = ${hpFormula}`] : []),
    ...c.gauges.map((g) => { const f = formulaText(c, g.max, g); return f ? `${g.name} = ${f}` : g.name; }),
  ];
  return {
    dice: c.rollMode === 'under'
      ? $t('campaignSettings.generic.exampleUnder', { die: `1d${c.dieSides}` })
      : $t('campaignSettings.generic.exampleAdd', { die: `${c.dieCount}d${c.dieSides}` }),
    groups: c.groups.map((g) => ({
      id: g.id, name: g.name,
      stats: g.stats.length ? g.stats.map((s) => s.name).join(', ') : $t('campaignSettings.generic.summaryEmpty'),
    })),
    gauges: gaugeList.length ? $t('campaignSettings.generic.summaryGauges', { list: gaugeList.join(' · ') }) : '',
    combat: [
      c.defense.enabled ? c.defense.name : $t('campaignSettings.generic.summaryNoDefense'),
      $t('campaignSettings.generic.summaryInitiative', { die: `d${c.initiative.dieSides}`, stat: iniStat ? ` + ${iniStat.name}` : '' }),
    ].join(' · '),
  };
});

onMounted(async () => {
  if (!gameSystemStore.loaded) await gameSystemStore.fetchAll();
});
</script>

<style scoped lang="scss">
@use './settings-form';
.gen-summary { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.gen-summary li { display: flex; align-items: flex-start; gap: 8px; line-height: 1.45; }
.gen-summary .q-icon { margin-top: 2px; color: var(--sd-gold); flex-shrink: 0; }
.gen-summary strong { color: var(--sd-ink); font-weight: 600; }
.gen-open { align-self: flex-start; }
/* System display */
.system-display {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 4px;
}
.system-icon {
  color: var(--sd-gold);
  flex-shrink: 0;
}
.system-icon-img {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  flex-shrink: 0;
}
.system-info {
  flex: 1;
}
.system-deprecated {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.10);
  border: 1px solid rgba(251, 191, 36, 0.35);
  color: #FDE68A;
  font-size: 13px;
}

.system-label {
  font-family: var(--sd-display);
  font-size: 1.15rem;
  color: var(--sd-ink);
}
.system-description {
  padding: 0 4px 10px;
  font-size: 0.75rem;
  color: var(--sd-ink-muted);
  line-height: 1.5;
}
</style>
