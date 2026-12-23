<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--wide encounter-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="template ? t('game.encounterPanel.dialog.titleEdit') : t('game.encounterPanel.dialog.titleCreate')"
        :subtitle="t('game.encounterPanel.dialog.subtitle')"
        icon="mdi-shield-sword-outline"
        :title-id="titleId"
        @close="requestClose"
      />

      <div class="seuil-dialog-body">
        <q-input
          v-model="form.name"
          :label="t('game.encounterPanel.dialog.nameLabel')"
          :placeholder="t('game.encounterPanel.dialog.namePlaceholder')"
          outlined dense stack-label autofocus
          maxlength="100"
        >
          <template #prepend><q-icon name="mdi-tag-outline" size="18px" /></template>
        </q-input>

        <div class="ed-cols">
          <!-- Characters of the campaign: click = add (or one more token) -->
          <section class="ed-col" :aria-label="t('game.encounterPanel.dialog.addCharacterLabel')">
            <div class="ed-col-head">{{ t('game.encounterPanel.dialog.addCharacterLabel') }}</div>
            <label class="ed-search">
              <q-icon name="mdi-magnify" size="18px" />
              <input
                v-model="search"
                type="search"
                :placeholder="t('game.encounterPanel.dialog.searchPlaceholder')"
                :aria-label="t('game.encounterPanel.dialog.searchPlaceholder')"
              />
            </label>
            <ul class="ed-list">
              <li v-for="c in pickable" :key="c.id">
                <button
                  type="button"
                  class="ed-pick"
                  :aria-label="t('game.encounterPanel.dialog.addName', { name: c.name })"
                  @click="addCharacter(c.id)"
                >
                  <CombatPortrait :character="c" :name="c.name" :size="28" />
                  <span class="ed-pick-text">
                    <span class="ed-name">{{ c.name }}</span>
                    <span v-if="c.type?.name" class="ed-type">{{ c.type.name }}</span>
                  </span>
                  <span v-if="countOf(c.id)" class="ed-badge">×{{ countOf(c.id) }}</span>
                  <q-icon v-else name="mdi-plus" size="18px" class="ed-plus" />
                </button>
              </li>
              <li v-if="pickable.length === 0" class="ed-none">
                {{ search ? t('game.encounterPanel.dialog.noMatch') : t('game.encounterPanel.dialog.noCharacters') }}
              </li>
            </ul>
          </section>

          <!-- The encounter: one line per character, with its number of tokens -->
          <section class="ed-col" :aria-label="t('game.encounterPanel.dialog.charactersLabel', { count: form.entries.length })">
            <div class="ed-col-head">
              {{ t('game.encounterPanel.dialog.charactersLabel', { count: form.entries.length }) }}
              <span v-if="total" class="ed-total">{{ t('game.encounterPanel.tokenCount', total) }}</span>
            </div>
            <ul v-if="form.entries.length" class="ed-list ed-list--entries">
              <li v-for="(entry, idx) in form.entries" :key="entry.characterId" class="ed-entry">
                <CombatPortrait :character="characterOf(entry.characterId)" :name="entry.characterName" :size="28" />
                <span class="ed-name ed-entry-name">{{ entry.characterName }}</span>
                <div class="ed-stepper" :class="{ 'ed-stepper--error': !countValid(entry.count) }">
                  <button
                    type="button"
                    :disabled="entry.count <= 1"
                    :aria-label="t('game.encounterPanel.dialog.lessName', { name: entry.characterName })"
                    @click="entry.count = Math.max(1, (Number(entry.count) || 1) - 1)"
                  >
                    <q-icon name="mdi-minus" size="16px" />
                  </button>
                  <input
                    v-model.number="entry.count"
                    type="number"
                    inputmode="numeric"
                    :min="1"
                    :max="MAX_TOKENS"
                    :aria-label="t('game.encounterPanel.dialog.countName', { name: entry.characterName })"
                  />
                  <button
                    type="button"
                    :disabled="entry.count >= MAX_TOKENS"
                    :aria-label="t('game.encounterPanel.dialog.moreName', { name: entry.characterName })"
                    @click="entry.count = Math.min(MAX_TOKENS, (Number(entry.count) || 0) + 1)"
                  >
                    <q-icon name="mdi-plus" size="16px" />
                  </button>
                </div>
                <button
                  type="button"
                  class="ed-remove"
                  :aria-label="t('game.encounterPanel.dialog.removeName', { name: entry.characterName })"
                  @click="form.entries.splice(idx, 1)"
                >
                  <q-icon name="mdi-close" size="16px" />
                </button>
              </li>
            </ul>
            <div v-else class="ed-empty">{{ t('game.encounterPanel.dialog.noEntries') }}</div>
            <div v-if="!countsValid" class="ed-hint" role="alert">
              {{ t('game.encounterPanel.dialog.countRange', { max: MAX_TOKENS }) }}
            </div>
          </section>
        </div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="saving" @click="requestClose" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          :icon="template ? 'mdi-content-save-outline' : 'mdi-plus'"
          :label="template ? t('common.save') : t('game.encounterPanel.dialog.createBtn')"
          :disable="!formValid"
          :loading="saving"
          @click="onSave"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { EncounterTemplateDto } from 'src/interfaces/api/encounter/encounterTemplateDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import CombatPortrait from 'src/components/game/combat/CombatPortrait.vue';

/** Create an encounter template, or edit `template` when given. */
const props = defineProps<{ template: EncounterTemplateDto | null }>();
const open = defineModel<boolean>({ required: true });

/** Same limit as the server (EncounterService.MaxTokensPerEntry). */
const MAX_TOKENS = 20;

const { t } = useI18n();
const titleId = `ed-${Math.random().toString(36).slice(2, 8)}`;
const { confirm, open: confirming } = useSeuilConfirm();
const encounterStore = EncounterStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();

interface FormEntry { characterId: string; characterName: string; count: number }

const form = ref<{ name: string; entries: FormEntry[] }>({ name: '', entries: [] });
const search = ref('');
const saving = ref(false);
const error = ref('');

const countValid = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_TOKENS;
const countsValid = computed(() => form.value.entries.every((e) => countValid(e.count)));
const formValid = computed(() =>
  form.value.name.trim().length > 0 && form.value.entries.length > 0 && countsValid.value,
);
const total = computed(() => form.value.entries.reduce((s, e) => s + (countValid(e.count) ? e.count : 0), 0));

const characterOf = (id: string) => characterStore.getCharacters.find((c) => c.id === id) ?? null;
const countOf = (id: string) => form.value.entries.find((e) => e.characterId === id)?.count ?? 0;

/** Campaign characters, by name, filtered on name and type. */
const pickable = computed(() => {
  const q = search.value.toLowerCase().trim();
  return [...characterStore.getCharacters]
    .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.type?.name ?? '').toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
});

function addCharacter(id: string) {
  const existing = form.value.entries.find((e) => e.characterId === id);
  if (existing) {
    existing.count = Math.min(MAX_TOKENS, (Number(existing.count) || 0) + 1);
    return;
  }
  const c = characterOf(id);
  if (c) form.value.entries.push({ characterId: c.id, characterName: c.name, count: 1 });
}

// What the dialog opened with: closing after a change asks before dropping it.
let initial = '';
const snapshot = () => JSON.stringify(form.value);

watch(open, (isOpen) => {
  if (!isOpen) return;
  const tpl = props.template;
  form.value = {
    name: tpl?.name ?? '',
    // Current name of the character (it may have been renamed since).
    entries: (tpl?.entries ?? []).map((e) => ({
      characterId: e.characterId,
      characterName: characterOf(e.characterId)?.name ?? e.characterName,
      count: e.count ?? 1,
    })),
  };
  search.value = '';
  error.value = '';
  initial = snapshot();
});

/** Cancel, the cross or Escape: asks first when something was changed. */
async function requestClose() {
  if (saving.value || confirming.value) return;
  if (snapshot() === initial) { open.value = false; return; }
  const ok = await confirm({
    title: t('common.discardTitle'),
    message: t('common.discardMsg'),
    confirmLabel: t('common.discardBtn'),
    cancelLabel: t('common.cancel'),
    danger: true,
  });
  if (ok) open.value = false;
}

// Escape (the dialog is persistent): not while the discard question is open.
useEscapeToCancel(() => { if (open.value) void requestClose(); }, () => !open.value || confirming.value || !!document.querySelector('.q-menu'));

/** Saves; a refusal or a failure stays in the dialog, with what was entered. */
async function onSave() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId || !formValid.value || saving.value) return;
  error.value = '';
  saving.value = true;
  try {
    const dto = {
      name: form.value.name.trim(),
      entries: form.value.entries.map((e) => ({ characterId: e.characterId, count: e.count })),
    };
    if (props.template) await encounterStore.update(campaignId, props.template.id, dto);
    else await encounterStore.create(campaignId, dto);
    open.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
.ed-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; }
@media (max-width: 620px) { .ed-cols { grid-template-columns: 1fr; } }
.ed-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 8px;
  background: rgba(4, 8, 15, 0.35);
}
.ed-col-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 0.875rem; color: var(--sd-ink); }
.ed-total { font-size: 0.75rem; color: var(--sd-gold); }

.ed-search {
  height: 34px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  color: var(--sd-ink-muted);
  transition: border-color 0.12s;

  &:focus-within { border-color: var(--sd-gold); }
  input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--sd-ink); font: inherit; font-size: 0.8125rem; }
  input::placeholder { color: var(--sd-ink-muted); }
  input::-webkit-search-cancel-button { display: none; }
}

.ed-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; height: 260px; overflow-y: auto; }
.ed-pick {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 4px 8px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--sd-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover { background: rgba(255, 255, 255, 0.05); }
  &:hover .ed-plus { color: var(--sd-gold); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: -2px; }
}
.ed-pick-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.ed-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8125rem; }
.ed-type { font-size: 0.6875rem; color: var(--sd-ink-muted); }
.ed-plus { color: var(--sd-ink-muted); flex-shrink: 0; }
.ed-badge { flex-shrink: 0; padding: 0 7px; border-radius: 10px; background: rgba(253, 200, 0, 0.14); color: var(--sd-gold); font-size: 0.75rem; line-height: 20px; }
.ed-none, .ed-empty { padding: 14px 8px; color: var(--sd-ink-muted); font-size: 0.75rem; text-align: center; }
.ed-empty { flex: 1; display: grid; place-items: center; border: 1px dashed var(--sd-line-soft); border-radius: 6px; min-height: 120px; }

.ed-entry { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 4px 4px 8px; border-radius: 4px; }
.ed-entry:hover { background: rgba(255, 255, 255, 0.03); }
.ed-entry-name { flex: 1; min-width: 0; }

.ed-stepper {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  height: 30px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  overflow: hidden;

  &:focus-within { border-color: var(--sd-gold); }
  &--error { border-color: var(--sd-danger, #F87171); }
  button {
    width: 26px;
    height: 100%;
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    background: none;
    color: var(--sd-ink-muted);
    cursor: pointer;

    &:hover:not(:disabled) { color: var(--sd-gold); background: rgba(255, 255, 255, 0.05); }
    &:disabled { opacity: 0.35; cursor: default; }
    &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: -2px; }
  }
  input {
    width: 34px;
    height: 100%;
    border: 0;
    outline: none;
    background: none;
    color: var(--sd-ink);
    font: inherit;
    font-size: 0.8125rem;
    text-align: center;
    font-variant-numeric: tabular-nums;
    -moz-appearance: textfield;
    appearance: textfield;
  }
  input::-webkit-inner-spin-button, input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
}
.ed-remove {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--sd-ink-muted);
  cursor: pointer;

  &:hover { color: var(--sd-danger, #F87171); background: rgba(255, 255, 255, 0.05); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: -2px; }
}
.ed-hint { font-size: 0.75rem; color: #FECACA; }
</style>
