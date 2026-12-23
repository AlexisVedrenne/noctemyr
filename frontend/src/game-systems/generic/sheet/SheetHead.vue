<script setup lang="ts">
import { VALUE_MAX } from '../types'
import { injectSheet } from './sheetContext'
import { useGauges } from './useGauges'

/** HP and the GM's gauges, the defense in a shield. */
const { t, config, sheet, canEdit, patch } = injectSheet()
const { resources, maxTitle, ratio, adjust, setMax, setBonus } = useGauges()
</script>

<template>
  <section class="g-head" :aria-label="t('game.genericSheet.gauges')">
    <div class="g-res">
      <div v-for="res in resources" :key="res.key" class="g-res-row" :style="{ '--res': res.color }">
        <span class="g-res-label">{{ res.name }}</span>
        <q-btn
          v-if="canEdit" flat round dense size="xs" icon="remove" class="g-adj"
          :aria-label="t('game.characterSheet.resLess', { res: res.name })"
          :disable="res.current <= 0"
          @click="adjust(res.key, -1)"
        />
        <div class="g-track" role="meter" :aria-label="res.name" :aria-valuenow="res.current" :aria-valuemin="0" :aria-valuemax="res.max">
          <div class="g-fill" :style="{ transform: `scaleX(${ratio(res)})` }" />
        </div>
        <q-btn
          v-if="canEdit" flat round dense size="xs" icon="add" class="g-adj"
          :aria-label="t('game.characterSheet.resMore', { res: res.name })"
          :disable="res.current >= res.max"
          @click="adjust(res.key, +1)"
        />
        <span class="g-nums">
          <span class="g-cur">{{ res.current }}</span><span class="g-sep">/</span>
          <span class="g-max" :class="{ 'g-editable': canEdit }" :tabindex="canEdit ? 0 : undefined" :title="maxTitle(res)">{{ res.max }}
            <!-- A maximum from the GM's formula: the character's adjustment; otherwise the maximum itself -->
            <q-popup-edit
              v-if="canEdit && res.formula" v-slot="scope" :model-value="res.bonus"
              @save="(v: unknown) => setBonus(res.key, Number(v))"
            >
              <div class="g-pop-formula">{{ res.formula }}</div>
              <q-input v-model.number="scope.value" type="number" dense autofocus outlined :label="t('game.genericSheet.adjust', { res: res.name })" @keyup.enter="scope.set" />
            </q-popup-edit>
            <q-popup-edit
              v-else-if="canEdit" v-slot="scope" :model-value="res.max"
              @save="(v: unknown) => setMax(res.key, Number(v))"
            >
              <q-input v-model.number="scope.value" type="number" min="1" :max="VALUE_MAX" dense autofocus outlined :label="t('game.genericSheet.max', { res: res.name })" @keyup.enter="scope.set" />
            </q-popup-edit>
          </span>
        </span>
      </div>
    </div>
    <div v-if="config.defense.enabled" class="g-defense" :title="config.defense.name">
      <span class="g-defense-val" :class="{ 'g-editable': canEdit }" :tabindex="canEdit ? 0 : undefined" :aria-label="`${config.defense.name} ${sheet.defense}`">{{ sheet.defense }}
        <q-popup-edit v-if="canEdit" v-slot="scope" :model-value="sheet.defense" @save="(v: unknown) => patch({ defense: Number(v) })">
          <q-input v-model.number="scope.value" type="number" dense autofocus outlined :label="config.defense.name" @keyup.enter="scope.set" />
        </q-popup-edit>
      </span>
      <span class="g-defense-name">{{ config.defense.name }}</span>
    </div>
  </section>
</template>

<style scoped>
.g-editable { cursor: pointer; border-bottom: 1px dotted var(--sh-ink-faint); }
.g-editable:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }
/* ── Head: gauges + defense shield ── */
.g-head { display: flex; align-items: stretch; gap: 12px; }
.g-res { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.g-res-row { display: flex; align-items: center; gap: 4px; }
.g-res-label {
  width: 72px; flex-shrink: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 0.6875rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--res);
}
.g-track {
  position: relative; flex: 1; height: 10px; border-radius: 5px; overflow: hidden;
  background: color-mix(in srgb, var(--res) 14%, var(--sh-line));
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
}
.gsheet--compact .g-track { height: 6px; }
.g-fill {
  position: absolute; inset: 0; transform-origin: left center; border-radius: 5px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--res) 80%, white), var(--res) 55%, color-mix(in srgb, var(--res) 75%, black));
  transition: transform 300ms var(--sg-ease, ease);
}
.g-nums { min-width: 52px; text-align: right; white-space: nowrap; font-size: 0.8125rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.g-sep { color: var(--sh-ink-faint); margin: 0 1px; }
.g-max { color: var(--sh-ink-muted); font-weight: 400; font-size: 0.75rem; }
.g-pop-formula { margin-bottom: 6px; font-size: 0.75rem; color: var(--sh-ink-muted, #aeb9d3); }
.g-adj { color: var(--sh-ink-faint) !important; }
.g-adj:hover { color: var(--sh-accent) !important; }
.g-defense {
  flex-shrink: 0; width: 64px; padding: 8px 4px 14px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--sh-accent) 22%, var(--sh-surface)), var(--sh-surface));
  /* Shield: flat top, point at the bottom. */
  clip-path: polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%);
}
.g-defense-val { font-family: var(--sh-title-font); font-size: 1.5rem; line-height: 1; color: var(--sh-accent); }
.g-defense-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.5625rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--sh-ink-muted); }
.gsheet--compact .g-defense { display: none; }
@media (prefers-reduced-motion: reduce) {
  .g-fill { transition: none; }
}
</style>
