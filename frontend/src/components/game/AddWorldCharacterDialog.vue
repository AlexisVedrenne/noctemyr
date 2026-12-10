<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="add-dialog" role="dialog" :aria-label="t('game.addWorldCharacter.title')">
      <div class="header-bar" />
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-account-multiple-plus-outline" size="14px" />
        </div>
        <div class="header-title">{{ t('game.addWorldCharacter.title') }}</div>
        <button type="button" class="header-close" :aria-label="t('common.close')" @click="onDialogCancel">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>

      <div class="dialog-body">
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

      <div class="dialog-footer">
        <button type="button" class="btn-cancel" :disabled="saving" @click="onDialogCancel">{{ t('common.cancel') }}</button>
        <q-btn
          no-caps unelevated
          icon="mdi-plus"
          :label="t('game.addWorldCharacter.add')"
          :loading="saving"
          :disable="!selected"
          class="btn-submit"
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

/**
 * Adds a character of another campaign of the world to this one: the same character, never a copy.
 * Only those of campaigns this GM runs are offered (another GM's NPCs stay hidden); those of
 * another game system are shown greyed out, since the sheet is shared.
 */
const props = defineProps<{ campaignId: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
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
.add-dialog {
  width: 460px;
  max-width: 96vw;
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.92);
  backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}
.header-bar { height: 3px; background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%); flex-shrink: 0; }
.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.header-icon {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}
.header-title { flex: 1; font-family: 'Gloock', serif; font-size: 0.95rem; }
.header-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(199, 210, 254, 0.7);
  cursor: pointer;
}
.header-close:hover { background: rgba(99, 102, 241, 0.15); color: #EEF2FF; }
.dialog-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.intro { margin: 0; font-size: 12.5px; color: rgba(199, 210, 254, 0.85); line-height: 1.45; }
.state { padding: 18px 8px; text-align: center; font-size: 13px; color: rgba(199, 210, 254, 0.8); }
.cand-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.cand {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.03);
  color: #EEF2FF;
  text-align: left;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
}
.cand:hover:not(:disabled) { background: rgba(99, 102, 241, 0.12); }
.cand:focus-visible { outline: 2px solid #A78BFA; outline-offset: 1px; }
.cand--selected { border-color: rgba(167, 139, 250, 0.6); background: rgba(99, 102, 241, 0.18); }
.cand:disabled { cursor: not-allowed; opacity: 0.6; }
.cand-avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
.cand-avatar--icon { display: flex; align-items: center; justify-content: center; background: rgba(99, 102, 241, 0.15); color: #A78BFA; }
.cand-info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.cand-name { font-size: 13px; font-weight: 600; }
.cand-meta { font-size: 11.5px; color: rgba(199, 210, 254, 0.8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cand-owner { font-size: 11px; color: #FDE68A; flex-shrink: 0; }
.owner-box {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(245, 158, 11, 0.35);
  background: rgba(245, 158, 11, 0.08);
  font-size: 12.5px;
}
.owner-box p { margin: 0 0 6px; color: #FDE68A; }
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
}
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
}
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  color: rgba(199, 210, 254, 0.8);
  padding: 6px 12px;
  border-radius: 6px;
}
.btn-cancel:hover { color: #EEF2FF; background: rgba(99, 102, 241, 0.12); }
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 5px 18px !important;
  border-radius: 8px !important;
}
</style>
