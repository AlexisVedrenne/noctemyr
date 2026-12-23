<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog add-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('game.addWorldCharacter.title')" :title-id="titleId" icon="mdi-account-multiple-plus-outline" @close="onDialogCancel" />

      <div class="seuil-dialog-body add-body">
        <p class="intro">{{ t('game.addWorldCharacter.intro') }}</p>
        <q-input
          v-model="search"
          :label="t('game.addWorldCharacter.search')"
          outlined dense dark clearable
          color="primary"
          autofocus
        />

        <div v-if="loadingList" class="state">
          <q-spinner color="primary" size="24px" />
        </div>
        <div v-else-if="!candidates.length && !error" class="state">{{ t('game.addWorldCharacter.empty') }}</div>
        <div v-else-if="candidates.length && !filtered.length" class="state">{{ t('game.addWorldCharacter.noResult') }}</div>
        <ul v-else-if="filtered.length" class="cand-list">
          <li v-for="c in filtered" :key="c.id">
            <button
              type="button"
              class="cand"
              :class="{ 'cand--selected': selected?.id === c.id }"
              :disabled="!c.sameGameSystem"
              :aria-pressed="selected?.id === c.id"
              @click="select(c)"
            >
              <img v-if="c.mediaFileId" :src="mediaUrl(c.mediaFileId, true)" alt="" class="cand-avatar" />
              <span v-else class="cand-avatar cand-avatar--icon"><q-icon name="mdi-account" size="18px" /></span>
              <span class="cand-info">
                <span class="cand-name">{{ c.name }}</span>
                <span class="cand-meta">
                  {{ c.sameGameSystem
                    ? t('game.addWorldCharacter.inCampaigns', { campaigns: c.campaigns.map((x) => x.name).join(', ') })
                    : t('game.addWorldCharacter.otherSystem') }}
                </span>
              </span>
              <span v-if="c.owner" class="cand-owner">{{ c.owner.pseudo }}</span>
            </button>
          </li>
        </ul>

        <!-- Its player is not in this campaign: offer to add them, else they cannot play it here -->
        <div v-if="ownerAbsent" class="owner-box">
          <p>{{ t('game.addWorldCharacter.ownerAbsent', { player: selected?.owner?.pseudo }) }}</p>
          <q-checkbox
            v-model="addOwner"
            dense dark
            color="primary"
            :label="t('game.addWorldCharacter.addOwner', { player: selected?.owner?.pseudo })"
          />
        </div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :disable="saving" :label="t('common.cancel')" @click="onDialogCancel" />
        <q-btn
          no-caps unelevated
          icon="mdi-plus"
          :label="t('game.addWorldCharacter.add')"
          :loading="saving"
          :disable="!selected"
          class="seuil-dialog-ok"
          @click="submit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { CharacterStore } from 'src/stores/character';
import type { AvailableCharacterDto } from 'src/interfaces/api/world/characterDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/**
 * Adds a character of another campaign of the world to this one: the same character, never a copy.
 * Only those of campaigns this GM runs are offered (another GM's NPCs stay hidden); those of
 * another game system are shown greyed out, since the sheet is shared.
 */
const props = defineProps<{ campaignId: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const titleId = `awc-${Math.random().toString(36).slice(2, 8)}`;
const characterStore = CharacterStore();

const candidates = ref<AvailableCharacterDto[]>([]);
const loadingList = ref(true);
const search = ref<string | null>('');
const selected = ref<AvailableCharacterDto | null>(null);
const addOwner = ref(true);
const saving = ref(false);
const error = ref('');

const filtered = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase();
  return q ? candidates.value.filter((c) => c.name.toLowerCase().includes(q)) : candidates.value;
});
const ownerAbsent = computed(() => !!selected.value?.owner && !selected.value.ownerIsMember);

onMounted(async () => {
  try {
    candidates.value = await characterStore.fetchAvailable(props.campaignId);
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    loadingList.value = false;
  }
});

function select(c: AvailableCharacterDto) {
  selected.value = c;
  addOwner.value = true;
  error.value = '';
}

/** Adds it; a refusal or a failure is shown here and the choice kept. */
async function submit() {
  if (!selected.value) return;
  error.value = '';
  saving.value = true;
  try {
    await characterStore.addToCampaign(selected.value.id, props.campaignId, ownerAbsent.value && addOwner.value);
    onDialogOK();
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
/* On the .seuil-dialog base (seuil.css): night and gold, also in game. */
.add-dialog { width: 460px; max-width: 96vw; max-height: 86vh; display: flex; flex-direction: column; }
.add-body { display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.intro { margin: 0; font-size: 0.75rem; line-height: 1.5; color: var(--sd-ink-muted); }
.state { padding: 18px 8px; text-align: center; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.cand-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.cand {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: var(--sd-night-0);
  color: var(--sd-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s;
}
.cand:hover:not(:disabled) { background: var(--sd-night-2); }
.cand:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--sd-night-0), 0 0 0 4px var(--sd-gold); }
.cand--selected { border-color: var(--sd-gold); background: rgba(253, 200, 0, 0.08); }
.cand:disabled { cursor: not-allowed; opacity: 0.55; }
.cand-avatar { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; flex-shrink: 0; border: 2px solid var(--sd-line-soft); }
.cand-avatar--icon { display: grid; place-items: center; background: var(--sd-night-1); color: var(--sd-ink-muted); }
.cand-info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.cand-name { font-family: var(--sd-display); font-size: 1rem; }
.cand-meta { font-size: 0.6875rem; color: var(--sd-ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cand-owner { font-size: 0.6875rem; color: var(--sd-gold); flex-shrink: 0; }
.owner-box { padding: 10px 12px; border: 1px solid rgba(251, 191, 36, 0.4); border-radius: 6px; background: rgba(251, 191, 36, 0.08); font-size: 0.75rem; }
.owner-box p { margin: 0 0 6px; color: #FDE68A; }
</style>
