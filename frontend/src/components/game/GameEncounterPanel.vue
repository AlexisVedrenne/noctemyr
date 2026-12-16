<template>
  <div class="ep">
    <!-- Search, new encounter -->
    <div class="ep-tools">
      <label class="ep-search">
        <q-icon name="mdi-magnify" size="18px" class="ep-search-icon" />
        <input
          v-model="search"
          type="search"
          :placeholder="t('game.encounterPanel.searchPlaceholder')"
          :aria-label="t('game.encounterPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="ep-clear" :aria-label="t('game.scenesPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </label>
      <button type="button" class="ep-create" :aria-label="t('game.encounterPanel.tooltipNew')" @click="openEditor(null)">
        <q-icon name="mdi-plus" size="18px" />{{ t('game.encounterPanel.btnNew') }}
      </button>
    </div>

    <div class="ep-list">
      <div v-if="encounterStore.loading && encounterStore.templates.length === 0" class="ep-empty">
        <q-spinner color="primary" size="28px" />
      </div>

      <div v-else-if="filtered.length === 0" class="ep-empty">
        <q-icon
          :name="encounterStore.templates.length === 0 ? 'mdi-shield-sword-outline' : 'mdi-magnify-remove-outline'"
          size="36px" class="ep-empty-icon" aria-hidden="true"
        />
        <p class="ep-empty-title">
          {{ encounterStore.templates.length === 0 ? t('game.encounterPanel.emptyTitle') : t('game.encounterPanel.noResultTitle') }}
        </p>
        <p class="ep-empty-text">
          {{ encounterStore.templates.length === 0 ? t('game.encounterPanel.emptyText') : t('game.encounterPanel.noResultSub') }}
        </p>
      </div>

      <article
        v-for="template in filtered"
        v-else
        :key="template.id"
        class="ep-card"
        :class="{ 'ep-card--spawning': spawningId === template.id }"
      >
        <div class="ep-card-head">
          <h3 class="ep-name">{{ template.name }}</h3>
          <span class="ep-total">{{ t('game.encounterPanel.tokenCount', tokenTotal(template)) }}</span>
        </div>

        <ul class="ep-faces" :aria-label="t('game.encounterPanel.charactersAria')">
          <li v-for="entry in template.entries.slice(0, MAX_FACES)" :key="entry.id" class="ep-face">
            <CombatPortrait :character="characterOf(entry.characterId)" :name="nameOf(entry)" :size="26" />
            <span class="ep-face-name">{{ nameOf(entry) }}</span>
            <span v-if="entry.count > 1" class="ep-face-count">×{{ entry.count }}</span>
            <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">
              {{ entry.count > 1 ? `${nameOf(entry)} × ${entry.count}` : nameOf(entry) }}
            </q-tooltip>
          </li>
          <li v-if="template.entries.length > MAX_FACES" class="ep-face ep-face--more">
            +{{ template.entries.length - MAX_FACES }}
            <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">
              {{ template.entries.slice(MAX_FACES).map((e) => (e.count > 1 ? `${nameOf(e)} × ${e.count}` : nameOf(e))).join(', ') }}
            </q-tooltip>
          </li>
        </ul>

        <div class="ep-card-foot">
          <!-- Spawn: the next click on the map places the tokens; again = cancel -->
          <button
            type="button"
            class="ep-spawn"
            :class="{ 'ep-spawn--on': spawningId === template.id }"
            :disabled="!stageId || encounterStore.spawning"
            :aria-pressed="spawningId === template.id"
            :aria-label="spawningId === template.id ? t('game.encounterPanel.cancelSpawnName', { name: template.name }) : t('game.encounterPanel.spawnName', { name: template.name })"
            @click="onSpawn(template.id)"
          >
            <q-spinner v-if="encounterStore.spawning && spawningId === template.id" size="16px" />
            <q-icon v-else :name="spawningId === template.id ? 'mdi-close' : 'mdi-map-marker-down'" size="16px" />
            {{ spawningId === template.id ? t('common.cancel') : t('game.encounterPanel.btnSpawn') }}
            <q-tooltip v-if="!stageId" class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">
              {{ t('game.encounterPanel.noStage') }}
            </q-tooltip>
          </button>

          <div class="ep-acts">
            <button type="button" class="ep-act" :aria-label="t('game.encounterPanel.editName', { name: template.name })" @click="openEditor(template)">
              <q-icon name="mdi-pencil-outline" size="16px" />
              <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipEdit') }}</q-tooltip>
            </button>
            <button
              type="button"
              class="ep-act"
              :disabled="duplicating === template.id"
              :aria-label="t('game.encounterPanel.duplicateName', { name: template.name })"
              @click="onDuplicate(template)"
            >
              <q-icon name="mdi-content-copy" size="16px" />
              <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.encounterPanel.duplicate') }}</q-tooltip>
            </button>
            <button type="button" class="ep-act ep-act--danger" :aria-label="t('game.encounterPanel.deleteName', { name: template.name })" @click="onDelete(template)">
              <q-icon name="mdi-delete-outline" size="16px" />
              <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
            </button>
          </div>
        </div>
      </article>
    </div>

    <EncounterTemplateDialog v-model="editorOpen" :template="editingTemplate" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { EncounterTemplateDto } from 'src/interfaces/api/encounter/encounterTemplateDto';
import type { EncounterTemplateEntryDto } from 'src/interfaces/api/encounter/encounterTemplateEntryDto';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import CombatPortrait from 'src/components/game/combat/CombatPortrait.vue';
import EncounterTemplateDialog from 'src/components/game/encounter/EncounterTemplateDialog.vue';

/** GM's encounter templates (loaded by the game page): spawn, edit, duplicate, delete. */
const props = defineProps<{
  stageId: string | null;
  /** Template waiting for its click on the map, if any. */
  spawningId: string | null;
}>();
const emit = defineEmits<{ startSpawning: [templateId: string]; cancelSpawning: [] }>();

const MAX_FACES = 5;

const { t } = useI18n();
const $q = useQuasar();
const encounterStore = EncounterStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();

// Loaded by the game page; again here when the list is empty (role changed during the game).
onMounted(() => {
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId && !encounterStore.loading && encounterStore.templates.length === 0) {
    void encounterStore.fetchByCampaign(campaignId);
  }
});

const characterOf = (id: string) => characterStore.getCharacters.find((c) => c.id === id) ?? null;
/** Current name of the character (it may have been renamed since the template was saved). */
const nameOf = (entry: EncounterTemplateEntryDto) => characterOf(entry.characterId)?.name ?? entry.characterName;
const tokenTotal = (template: EncounterTemplateDto) => template.entries.reduce((s, e) => s + (e.count ?? 1), 0);

const search = ref('');
const filtered = computed(() => {
  const q = search.value.toLowerCase().trim();
  const list = [...encounterStore.templates].sort((a, b) => a.name.localeCompare(b.name));
  if (!q) return list;
  return list.filter((tpl) =>
    tpl.name.toLowerCase().includes(q) || tpl.entries.some((e) => nameOf(e).toLowerCase().includes(q)),
  );
});

const editorOpen = ref(false);
const editingTemplate = ref<EncounterTemplateDto | null>(null);
function openEditor(template: EncounterTemplateDto | null) {
  editingTemplate.value = template;
  editorOpen.value = true;
}

const duplicating = ref<string | null>(null);
/** Same characters and counts, under "Name (copy)". */
async function onDuplicate(template: EncounterTemplateDto) {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId || duplicating.value) return;
  duplicating.value = template.id;
  try {
    await encounterStore.create(campaignId, {
      name: t('game.encounterPanel.copyName', { name: template.name }).slice(0, 100),
      entries: template.entries.map((e) => ({ characterId: e.characterId, count: e.count })),
    });
  } catch (e: unknown) {
    notify.errorNotify(apiErrorMessage(e));
  } finally {
    duplicating.value = null;
  }
}

function onDelete(template: EncounterTemplateDto) {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.encounterPanel.deleteDialog.title'),
      message: t('game.encounterPanel.deleteDialog.msg', { name: template.name }),
      confirmLabel: t('common.tooltipDelete'),
    },
  }).onOk(() => {
    if (props.spawningId === template.id) emit('cancelSpawning');
    void encounterStore.delete(campaignId, template.id)
      .catch((e: unknown) => notify.errorNotify(apiErrorMessage(e)));
  });
}

function onSpawn(templateId: string) {
  if (props.spawningId === templateId) { emit('cancelSpawning'); return; }
  if (!props.stageId) return;
  emit('startSpawning', templateId);
}
</script>

<style scoped>
.ep {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}

/* Toolbar (same look as the Pins and Actors panels) */
.ep-tools { display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.ep-search {
  flex: 1;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  transition: border-color 0.12s;
}
.ep-search:focus-within { border-color: var(--gold); }
.ep-search-icon { color: var(--ink-muted); flex-shrink: 0; }
.ep-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--ink); font: inherit; }
.ep-search input::placeholder { color: var(--ink-muted); }
.ep-search input::-webkit-search-cancel-button { display: none; }
.ep-clear { display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--ink-muted); cursor: pointer; }
.ep-clear:hover { color: var(--ink); }
.ep-create {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.ep-create:hover { background: var(--gold-hover); }
.ep-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.ep-create:focus-visible { outline: none; box-shadow: var(--sg-focus); }

/* List */
.ep-list { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.ep-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 40px 20px; text-align: center; }
.ep-empty-icon { color: var(--gold-line); opacity: 0.7; }
.ep-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
.ep-empty-text { margin: 0; font-size: 0.75rem; color: var(--ink-muted); }

.ep-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 10px 8px 12px;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.45);
  transition: border-color var(--sg-quick) var(--sg-ease);
}
.ep-card:hover, .ep-card:focus-within { border-color: rgba(255, 255, 255, 0.16); }
.ep-card--spawning, .ep-card--spawning:hover { border-color: var(--gold); }
.ep-card-head { display: flex; align-items: baseline; gap: 8px; }
.ep-name {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 400;
  line-height: 1.3;
  color: var(--ink);
}
.ep-total { flex-shrink: 0; color: var(--gold); font-size: 0.75rem; }

.ep-faces { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 10px; }
.ep-face { display: inline-flex; align-items: center; gap: 5px; min-width: 0; max-width: 100%; }
.ep-face-name { max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-muted); font-size: 0.75rem; }
.ep-face-count { color: var(--ink); font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.ep-face--more {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--line-soft);
  border-radius: 13px;
  color: var(--ink-muted);
  font-size: 0.75rem;
}

.ep-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ep-spawn {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px 0 9px;
  border: 1px solid var(--gold-line);
  border-radius: 4px;
  background: rgba(253, 200, 0, 0.08);
  color: var(--gold);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.ep-spawn:hover:not(:disabled) { background: rgba(253, 200, 0, 0.16); }
.ep-spawn:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.ep-spawn:disabled { opacity: 0.45; cursor: default; }
.ep-spawn--on { background: var(--gold); color: #111827; border-color: var(--gold); }
.ep-spawn--on:hover:not(:disabled) { background: var(--gold-hover); }

/* Card actions: on hover / keyboard focus */
.ep-acts { display: flex; gap: 2px; opacity: 0; pointer-events: none; transition: opacity var(--sg-quick) var(--sg-ease); }
.ep-card:hover .ep-acts, .ep-card:focus-within .ep-acts { opacity: 1; pointer-events: auto; }
.ep-act {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.ep-act:hover:not(:disabled) { color: var(--ink); background: var(--night-2); }
.ep-act:disabled { opacity: 0.45; cursor: default; }
.ep-act--danger:hover { color: var(--danger); }
.ep-act:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
</style>
