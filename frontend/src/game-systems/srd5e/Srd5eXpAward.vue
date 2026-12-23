<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog xpa" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="st('xpAward.title')" :subtitle="st('xpAward.subtitle')" :title-id="titleId" icon="mdi-star-four-points" @close="onDialogCancel" />
      <div class="seuil-dialog-body">
        <h3 class="xpa-h">{{ st('xpAward.creatures') }}</h3>
        <p v-if="creatures.length === 0" class="xpa-empty">{{ st('xpAward.noCreature') }}</p>
        <ul v-else class="xpa-list">
          <li v-for="(c, i) in creatures" :key="i">
            <q-checkbox v-model="pickedCreatures" :val="i" dense>
              <span class="xpa-name">{{ c.name }}</span>
              <span v-if="c.defeated" class="xpa-tag">{{ st('xpAward.defeated') }}</span>
            </q-checkbox>
            <span class="xpa-xp">{{ fmt(c.xp ?? 0) }} {{ st('xp') }}</span>
          </li>
        </ul>

        <h3 class="xpa-h">{{ st('xpAward.heroes') }}</h3>
        <p v-if="heroes.length === 0" class="xpa-empty">{{ st('xpAward.noHero') }}</p>
        <ul v-else class="xpa-list">
          <li v-for="h in heroes" :key="h.key">
            <q-checkbox v-model="pickedHeroes" :val="h.key" dense :label="h.name" />
          </li>
        </ul>

        <p class="xpa-total" aria-live="polite">
          <b>{{ st('xpAward.total', { total: fmt(total) }) }}</b>
          <span v-if="recipients.length > 0"> · {{ st('xpAward.share', { share: fmt(share) }) }}</span>
        </p>
        <p v-if="error" class="xpa-error" role="alert">{{ error }}</p>
      </div>
      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="onDialogCancel" />
        <q-btn unelevated no-caps class="seuil-dialog-ok" :label="st('xpAward.give', { share: fmt(share) })" :disable="share <= 0 || busy" :loading="busy" @click="give" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
// "Award XP" (GM, combat panel; offered when a combat with a defeated SRD creature ends): the XP of the ticked
// creatures, split evenly between the ticked characters with a class (SRD: the GM divides the total among the
// characters who took part), added to their sheets, then said in the chat.
import { computed, ref } from 'vue'
import { useDialogPluginComponent } from 'quasar'
import { useI18n } from 'vue-i18n'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto'
import { ChatStore } from 'src/stores/chat'
import { apiErrorMessage } from 'src/plugin/apiError'
import { readSheet, saveSheet } from '../core/sheetAccess'
import { useSystemI18n } from '../core/useSystemI18n'
import { parseSheet } from './types'
import { xpFighters } from './xp'

const props = defineProps<{ campaignId: string; participants: CombatParticipantDto[] }>()
defineEmits([...useDialogPluginComponent.emits])
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
const { t, locale } = useI18n()
const { st } = useSystemI18n('srd5e')
const chatStore = ChatStore()
const titleId = `xpa-${Math.random().toString(36).slice(2, 8)}`

// Read once: the sheets may change while the dialog is open (the XP given), the list must not.
const fighters = xpFighters(props.participants)
const creatures = fighters.filter((f) => f.xp != null)
const heroes = fighters.filter((f) => f.xp == null).filter((f, i, all) => all.findIndex((x) => x.key === f.key) === i)
const pickedCreatures = ref<number[]>(creatures.map((c, i) => (c.defeated ? i : -1)).filter((i) => i >= 0))
const pickedHeroes = ref<string[]>(heroes.map((h) => h.key))
const busy = ref(false)
const error = ref('')

const total = computed(() => pickedCreatures.value.reduce((sum, i) => sum + (creatures[i]?.xp ?? 0), 0))
const recipients = computed(() => heroes.filter((h) => pickedHeroes.value.includes(h.key)))
const share = computed(() => (recipients.value.length > 0 ? Math.floor(total.value / recipients.value.length) : 0))
const fmt = (n: number) => new Intl.NumberFormat(locale.value).format(n)

async function give() {
  const each = share.value
  const list = recipients.value
  if (each <= 0 || list.length === 0) return
  busy.value = true
  error.value = ''
  try {
    // One after the other, each from its sheet as it is now.
    for (const h of list) await saveSheet(h.ref, { xp: parseSheet(readSheet(h.ref)).xp + each })
    await chatStore.sendMessage(st('xpAward.chat', { total: fmt(total.value), share: fmt(each), names: list.map((h) => h.name).join(', ') }), props.campaignId)
    onDialogOK()
  } catch (e: unknown) {
    error.value = apiErrorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.xpa { width: min(520px, 96vw); }
.xpa-h { margin: 4px 0 6px; font-family: var(--font-display, inherit); font-size: 1rem; font-weight: 400; color: var(--q-primary); }
.xpa-h + .xpa-empty, .xpa-h + .xpa-list { margin-bottom: 14px; }
.xpa-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; max-height: 32vh; overflow-y: auto; }
.xpa-list li { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.xpa-list li .q-checkbox { flex: 1; min-width: 0; }
.xpa-name { margin-right: 6px; }
.xpa-tag { padding: 1px 6px; border-radius: 999px; border: 1px solid rgba(248, 113, 113, 0.5); color: #f8a5a5; font-size: 0.68rem; }
.xpa-xp { font-variant-numeric: tabular-nums; opacity: 0.8; font-size: 0.82rem; white-space: nowrap; }
.xpa-empty { margin: 0; opacity: 0.7; font-size: 0.84rem; }
.xpa-total { margin: 6px 0 0; padding-top: 10px; border-top: 1px solid rgba(255, 255, 255, 0.12); }
.xpa-error { margin: 8px 0 0; color: #e8a87c; font-size: 0.82rem; }
</style>
