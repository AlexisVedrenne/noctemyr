<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="seuil-dialog campaign-dialog" role="dialog" :aria-labelledby="titleId">
    <!-- Inside the div: Quasar only gives pointer events to a div child of the dialog -->
    <q-form class="seuil-dialog-form" @submit="submitForm">

      <SeuilDialogHead
        :title="isEdit ? $t('campaign.form.titleEdit') : $t('campaign.form.titleCreate')"
        :title-id="titleId"
        icon="mdi-map-marker-multiple-outline"
        @close="onDialogCancel"
      />

      <div class="seuil-dialog-body">

        <!-- Cover -->
        <div class="cover-group">
          <div class="field-label">{{ $t('world.form.coverLabel') }}</div>
          <div class="cover-wrapper">
            <MediaUploader
              ref="mediaUploaderRef"
              entityType="Campaign"
              :mediaId="form.cover?.id ?? undefined"
            />
          </div>
        </div>

        <!-- World: asked when the form is not opened from a world page -->
        <q-select
          v-if="!isEdit && needsWorld"
          v-model="pickedWorldId"
          :options="worldOptions"
          :label="$t('campaign.form.worldLabel')"
          outlined dense dark
          color="primary"
          emit-value map-options
          class="dialog-input"
          :error="!!errors.world"
          :error-message="errors.world"
          @update:model-value="errors.world = ''"
        >
          <template #prepend>
            <q-icon name="mdi-earth" color="primary" size="18px" />
          </template>
        </q-select>

        <!-- Nom -->
        <q-input
          v-model="form.name"
          :label="$t('campaign.form.nameLabel')"
          outlined dense dark
          color="primary"
          class="dialog-input"
          :error="!!errors.name"
          :error-message="errors.name"
          autofocus
          @update:model-value="errors.name = ''"
        >
          <template #prepend>
            <q-icon name="mdi-flag-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <!-- Description -->
        <q-input
          v-model="form.description"
          :label="$t('world.form.descriptionLabel')"
          type="textarea"
          outlined dark
          color="primary"
          autogrow
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-text-box-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <!-- Système de jeu (création uniquement) -->
        <div v-if="!isEdit" class="system-select-wrapper">
          <q-select
            v-model="form.gameSystemKey"
            :options="gameSystemOptions"
            :label="$t('campaign.form.gameSystemLabel')"
            outlined dense dark
            color="primary"
            emit-value map-options
            class="dialog-input"
            :hint="$t('campaign.form.gameSystemHint')"
          >
            <template #prepend>
              <img
                v-if="meta.logo(selectedSystem?.key)"
                :src="meta.logo(selectedSystem?.key)!"
                class="system-option-icon"
                alt=""
              />
              <q-icon v-else name="mdi-dice-multiple-outline" color="primary" size="18px" />
            </template>
            <template #option="scope">
              <q-item v-bind="scope.itemProps" class="system-option-item">
                <q-item-section avatar>
                  <img
                    v-if="scope.opt.logo"
                    :src="scope.opt.logo"
                    class="system-option-icon"
                    alt=""
                  />
                  <q-icon v-else name="mdi-dice-multiple-outline" color="primary" size="20px" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="system-option-label">{{ scope.opt.label }}</q-item-label>
                  <q-item-label caption class="system-option-desc" v-if="scope.opt.description">
                    {{ scope.opt.description }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-btn
                    flat round dense
                    icon="mdi-information-outline"
                    size="sm"
                    :aria-label="$t('campaign.form.systemInfoOf', { name: scope.opt.label })"
                    @click.stop="openSystemInfo(gameSystemStore.getByKey(scope.opt.value))"
                  />
                </q-item-section>
              </q-item>
            </template>
            <template #append>
              <q-btn
                v-if="selectedSystem"
                flat round dense
                icon="mdi-information-outline"
                size="sm"
                :aria-label="$t('campaign.form.systemInfoOf', { name: selectedSystem.label })"
                @click.stop="openSystemInfo(selectedSystem)"
              />
            </template>
          </q-select>
        </div>

        <!-- Ambiance (création uniquement ; ensuite dans les paramètres) -->
        <div v-if="!isEdit" class="ambiance-group">
          <div class="field-label">{{ $t('ambiances.picker.label') }}</div>
          <div class="ambiance-hint">{{ $t('ambiances.picker.hint') }}</div>
          <AmbiancePicker v-model="ambiance" :preselected="defaultAmbianceFor(form.gameSystemKey)" />
        </div>
        <!-- Popup info système -->
        <GameSystemInfoDialog v-model="systemInfoOpen" :system="systemInfoTarget" />

        <div v-if="submitError" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ submitError }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="onDialogCancel" />
        <q-btn
          no-caps unelevated
          :label="isEdit ? $t('campaign.form.submitEdit') : $t('campaign.form.submitCreate')"
          :loading="loading"
          :disable="loading"
          class="seuil-dialog-ok"
          type="submit"
        />
      </div>

    </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { useRoute } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import { WorldStore } from 'src/stores/world';
import GameSystemInfoDialog from 'src/components/campaign/GameSystemInfoDialog.vue';
import { GameSystemStore } from 'src/stores/gameSystem';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';
import MediaUploader from 'src/components/media/MediaUploader.vue';
import { apiErrorMessage } from 'src/plugin/apiError';
import AmbiancePicker from 'src/components/ambiance/AmbiancePicker.vue';
import { defaultAmbianceFor, type AmbianceKey } from 'src/ambiances/catalog';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const props = defineProps<{
  onSubmit?: (data: CampaignDto) => Promise<void> | void;
  campaign?: CampaignDto | null;
  mode?: 'create' | 'edit';
  /** World to create the campaign in; otherwise the world page's id, otherwise a picker. */
  worldId?: string;
}>();

const { t } = useI18n();
const titleId = `campaign-form-${Math.random().toString(36).slice(2, 8)}`;
const route = useRoute();
const campaignStore = CampaignStore();
const gameSystemStore = GameSystemStore();
const meta = useSystemMeta();
const loading = ref(false);
const isEdit = computed(() => props.mode === 'edit' || !!props.campaign?.id);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

const errors = ref({ name: '', world: '' });
const worldStore = WorldStore();
const routeWorldId = route.name === 'worldDetail' ? String(route.params.id || '') : '';
const needsWorld = !props.worldId && !routeWorldId;
const pickedWorldId = ref<string | null>(worldStore.ownedWorlds.length === 1 ? (worldStore.ownedWorlds[0]?.id ?? null) : null);
const worldOptions = computed(() => worldStore.ownedWorlds.map((w) => ({ value: w.id, label: w.name })));
const submitError = ref('');

const gameSystemOptions = computed(() =>
  gameSystemStore.visibleSystems.map(s => ({
    value: s.key,
    label: s.label,
    logo: meta.logo(s.key),
    description: meta.summary(s.key),
  }))
);

const selectedSystem = computed(() =>
  gameSystemStore.getByKey(form.value.gameSystemKey ?? 'simple-jdr')
);

const systemInfoOpen = ref(false);
const systemInfoTarget = ref<GameSystemDto | null>(null);

function openSystemInfo(sys: GameSystemDto | undefined | null) {
  if (!sys) return;
  systemInfoTarget.value = sys;
  systemInfoOpen.value = true;
}

const form = ref<CampaignDto>({
  name: '',
  description: '',
  gameSystemKey: 'simple-jdr',
  world: { id: props.worldId || routeWorldId },
  worldId: props.worldId || routeWorldId,
});

// Ambiance: the system's one first; it follows the system as long as it was not changed by hand.
const ambiance = ref<AmbianceKey>(defaultAmbianceFor(form.value.gameSystemKey));
watch(() => form.value.gameSystemKey, (key, old) => {
  if (ambiance.value === defaultAmbianceFor(old)) ambiance.value = defaultAmbianceFor(key);
});
onMounted(async () => {
  if (!gameSystemStore.loaded) await gameSystemStore.fetchAll();
  // The default may be hidden or obsolete: start on the first system actually offered.
  const offered = gameSystemStore.visibleSystems;
  if (!props.campaign && offered.length && !offered.some((s) => s.key === form.value.gameSystemKey)) {
    form.value.gameSystemKey = offered[0]?.key ?? form.value.gameSystemKey;
  }
  if (props.campaign) {
    form.value = {
      id: props.campaign.id,
      name: props.campaign.name || '',
      description: props.campaign.description || '',
      cover: props.campaign.cover,
      world: props.campaign.world,
      worldId: props.campaign.worldId,
      updatedAt: props.campaign.updatedAt,
      createdAt: props.campaign.createdAt,
    } as CampaignDto;
  }
});

function validate() {
  errors.value = { name: '', world: '' };
  if (!form.value.name?.trim()) errors.value.name = t('campaign.form.errorName');
  if (!isEdit.value && needsWorld) {
    if (!pickedWorldId.value) errors.value.world = t('campaign.form.worldRequired');
    else form.value = { ...form.value, world: { id: pickedWorldId.value }, worldId: pickedWorldId.value };
  }
  return !errors.value.name && !errors.value.world;
}

async function submitForm() {
  if (!validate()) return;
  submitError.value = '';
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      const campaignId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(campaignId);
      await campaignStore.updateCampign(form.value);
    } else {
      const id = await campaignStore.createCampaign({ ...form.value, ambianceKey: ambiance.value });
      // The cover needs the campaign's id: sent right after the creation (it was dropped before).
      if (id && mediaUploaderRef.value) {
        await mediaUploaderRef.value.upload(id);
        await campaignStore.fetchAll();
      }
    }
    onDialogOK();
  } catch (e: unknown) {
    // The dialog stays open with what was typed.
    submitError.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.campaign-dialog { width: 560px; }
.field-label { margin-bottom: 8px; font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.ambiance-hint { margin: -4px 0 8px; font-size: 0.75rem; color: var(--sd-ink-muted); line-height: 1.5; }
.system-option-icon { width: 20px; height: 20px; object-fit: contain; border-radius: 4px; }
</style>
