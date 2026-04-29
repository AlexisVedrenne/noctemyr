<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent">Configurer le personnage</div>
        <div class="text-caption text-grey-5">{{ form.name }}</div>
      </q-card-section>

      <q-card-section class="q-pt-sm">
        <q-tabs
          inline-label
          v-model="tab"
          dense
          align="left"
          active-color="accent"
          indicator-color="accent"
        >
          <q-tab no-caps name="general" icon="tune" label="Général" />
          <q-tab no-caps name="apparence" icon="image" label="Apparence" />
          <q-tab no-caps name="vision" icon="person" label="Vision" />
          <q-tab no-caps name="lumiere" icon="person" label="lumière" />
        </q-tabs>
        <q-separator />

        <q-tab-panels v-model="tab" animated>
          <q-tab-panel name="general" class="q-pa-md column q-gutter-md">
            <!-- Portrait -->
            <div>
              <div class="text-subtitle2">Portrait</div>
              <div class="text-caption text-grey">
                Sélectionnez le portrait du personnage utilisé dans les fiches et les dialogues.
              </div>

              <div class="column q-gutter-sm q-mt-sm">
                <div v-if="form.mediaFileId" class="row justify-center">
                  <q-img
                    :src="`${api.defaults.baseURL}/media/file/${form.mediaFileId}?thumbnail=true`"
                    height="8rem"
                    width="8rem"
                    style="border-radius: 20px"
                    class="bg-grey-2"
                  />
                </div>

                <div class="row justify-center">
                  <q-btn
                    size="md"
                    no-caps
                    color="primary"
                    icon="mdi-image-multiple"
                    label="Choisir une image"
                    glossy
                    rounded
                    @click="openExplorer('portrait')"
                  />
                </div>
              </div>
            </div>

            <!-- Informations principales -->
            <div>
              <div class="text-subtitle2">Informations principales</div>
              <div class="text-caption text-grey">
                Définissez le nom et le type de personnage associés ce jeton.
              </div>

              <div class="column q-gutter-sm q-mt-sm">
                <q-input
                  v-model="form.name"
                  label="Nom du personnage"
                  outlined
                  dense
                  color="accent"
                  :rules="[(val) => !!val || 'Nom requis.']"
                >
                  <template #prepend>
                    <q-icon name="person" color="accent" />
                  </template>
                </q-input>

                <q-select
                  v-model="form.typeId"
                  :options="typeOptions"
                  label="Type de personnage"
                  outlined
                  dense
                  color="accent"
                  emit-value
                  map-options
                  :rules="[(val) => !!val || 'Type requis.']"
                >
                  <template #prepend>
                    <q-icon name="category" color="accent" />
                  </template>
                </q-select>
              </div>
            </div>

            <!-- Fait partie du lore -->
            <div>
              <div class="text-subtitle2">Personnage du lore</div>
              <div class="text-caption text-grey">
                Visible dans l'onglet Personnages de l'univers. Permet d'associer des articles de lore à ce personnage.
              </div>
              <q-toggle
                v-model="form.isLore"
                color="accent"
                label="Fait partie de l'histoire"
                class="q-mt-sm"
              />
            </div>

            <!-- Nom masqué joueurs -->
            <div>
              <div class="text-subtitle2">Affichage du nom</div>
              <div class="text-caption text-grey">
                Si activé, le nom du personnage est masqué pour les joueurs. Le MJ voit toujours le nom.
              </div>
              <q-toggle
                v-model="form.hideNameForPlayers"
                color="warning"
                label="Masquer le nom aux joueurs"
                class="q-mt-sm"
              />
            </div>

            <!-- Propriétaire -->
            <div>
              <div class="text-subtitle2">Propriétaire</div>
              <div class="text-caption text-grey">
                Attribuez un joueur ou un utilisateur comme propriétaire du personnage. Le
                propriétaire peut contrôler le jeton en jeu.
              </div>

              <q-select
                v-model="form.ownerId"
                :options="ownerOptions"
                label="Propriétaire"
                outlined
                dense
                color="accent"
                emit-value
                map-options
                class="q-mt-sm"
              >
                <template #prepend>
                  <q-icon name="person" color="accent" />
                </template>
              </q-select>
            </div>
          </q-tab-panel>

          <q-tab-panel name="apparence" class="q-pa-md column q-gutter-md">
            <!-- Image du jeton -->
            <div>
              <div class="text-subtitle2">Image du jeton</div>
              <div class="text-caption text-grey">
                Sélectionnez l'image représentant le jeton sur la scône. Les miniatures sont
                générées automatiquement.
              </div>

              <div class="column q-gutter-sm q-mt-sm">
                <div v-if="form.tokenMediaFileId" class="row justify-center">
                  <q-img
                    :src="`${api.defaults.baseURL}/media/file/${form.tokenMediaFileId}?thumbnail=true`"
                    height="8rem"
                    width="8rem"
                    style="border-radius: 20px"
                    class="bg-grey-2"
                  />
                </div>

                <div class="row justify-center">
                  <q-btn
                    size="md"
                    no-caps
                    color="primary"
                    icon="mdi-image-multiple"
                    label="Choisir une image"
                    glossy
                    rounded
                    @click="openExplorer('token')"
                  />
                </div>
              </div>
            </div>

            <!-- Dimensions -->
            <div>
              <div class="text-subtitle2">Dimensions sur la grille</div>
              <div class="text-caption text-grey">
                Définit la largeur et la hauteur occupées par le jeton sur la grille (en cases).
              </div>
              <div class="row q-gutter-md q-mt-sm justify-center">
                <q-input
                  v-model.number="form.tokenWidthCells"
                  dense
                  outlined
                  type="number"
                  label="Largeur"
                />
                <q-input
                  v-model.number="form.tokenHeightCells"
                  dense
                  outlined
                  type="number"
                  label="Hauteur"
                />
              </div>
            </div>

            <!-- Ratio -->
            <div>
              <div class="text-subtitle2">Ratio</div>
              <div class="text-caption text-grey">
                Ajuste le rapport d'échelle de l'image par rapport la grille.
              </div>
              <div class="row items-center q-gutter-md q-mt-sm justify-center">
                <q-slider
                  v-model.number="form.tokenScaleRatio"
                  :min="0.1"
                  :max="2"
                  :step="0.05"
                  color="primary"
                  class="col-6"
                />
                <q-input
                  v-model.number="form.tokenScaleRatio"
                  dense
                  outlined
                  type="number"
                  label="Ratio"
                  class="col-3"
                />
              </div>
            </div>

            <!-- Opacité -->
            <div>
              <div class="text-subtitle2">Opacité du jeton</div>
              <div class="text-caption text-grey">
                Détermine la transparence du jeton sur la scône (1 = opaque, 0 = invisible).
              </div>
              <div class="row items-center q-gutter-md q-mt-sm justify-center">
                <q-slider
                  v-model.number="form.tokenOpacity"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  color="primary"
                  class="col-6"
                />
                <q-input
                  v-model.number="form.tokenOpacity"
                  dense
                  outlined
                  type="number"
                  label="Opacité"
                  class="col-3"
                />
              </div>
            </div>
          </q-tab-panel>

          <q-tab-panel name="vision" class="q-pa-md column q-gutter-md">
            <!-- Vision activée -->
            <div>
              <div class="text-subtitle2">Vision activée</div>
              <div class="text-caption text-grey">
                Permet au jeton de voir les zones éclairées dans son champ de vision.
              </div>
              <q-toggle
                v-model="form.visionEnabled"
                color="primary"
                emit-value
                map-options
                outlined
                dense
                class="q-mt-sm"
              />
            </div>

            <!-- Portée de vision -->
            <div>
              <div class="text-subtitle2">Portée de vision (ft)</div>
              <div class="text-caption text-grey">
                Distance maximale visible sans source de lumière.
              </div>
              <q-input
                v-model.number="form.visionRangeMeters"
                type="number"
                outlined
                dense
                emit-value
                map-options
                class="q-mt-sm"
              />
            </div>

            <!-- Angle de vision -->
            <div>
              <div class="text-subtitle2">Angle de vision (degrés)</div>
              <div class="text-caption text-grey">Angle du cône de vision (par défaut 360Â°).</div>
              <q-input
                v-model.number="form.visionAngleDeg"
                type="number"
                outlined
                dense
                emit-value
                map-options
                class="q-mt-sm"
              />
            </div>

            <!-- Mode de vision -->
            <div>
              <div class="text-subtitle2">Mode de vision</div>
              <div class="text-caption text-grey">
                Applique un effet visuel représentant un type de perception spécial.
              </div>
              <q-select
                v-model="form.visionMode"
                :options="[
                  { label: 'Vision de base', value: 'basic' },
                  { label: 'Vision dans le noir', value: 'darkvision' },
                  { label: 'Vision aveugle', value: 'blindsight' },
                  { label: 'Vision véritable', value: 'truesight' },
                ]"
                emit-value
                map-options
                outlined
                dense
                class="q-mt-sm"
              />
            </div>
          </q-tab-panel>
          <q-tab-panel name="lumiere" class="q-pa-md column q-gutter-md">
            <!-- lumière activée -->
            <div>
              <div class="text-subtitle2">lumière activée</div>
              <div class="text-caption text-grey">
                Permet au jeton d'émettre de la lumière visible sur la scône.
              </div>
              <q-toggle
                v-model="form.lightEnabled"
                color="primary"
                emit-value
                map-options
                outlined
                dense
                class="q-mt-sm"
              />
            </div>

            <!-- Portée de la lumière -->
            <div>
              <div class="text-subtitle2">Portée de la lumière (ft)</div>
              <div class="text-caption text-grey">
                Distance maximale d'éclairage complet autour du jeton.
              </div>
              <q-input
                v-model.number="form.lightRangeMeters"
                type="number"
                outlined
                dense
                class="q-mt-sm"
                :rules="[(v) => v >= 0 || '≥ 0']"
              />
            </div>

            <!-- Atténuation -->
            <div>
              <div class="text-subtitle2">Atténuation (ft)</div>
              <div class="text-caption text-grey">
                Distance partir de laquelle la lumière commence faiblir.
              </div>
              <q-input
                v-model.number="form.lightAttenuationMeters"
                type="number"
                outlined
                dense
                class="q-mt-sm"
                :rules="[(v) => v >= 0 || '≥ 0']"
              />
            </div>

            <!-- Angle -->
            <div>
              <div class="text-subtitle2">Angle de la lumière (degrés)</div>
              <div class="text-caption text-grey">
                Angle du cône lumineux (par défaut 360Â° pour une lumière omnidirectionnelle).
              </div>
              <q-input
                v-model.number="form.lightAngleDeg"
                type="number"
                outlined
                dense
                class="q-mt-sm"
                :rules="[(v) => (v >= 0 && v <= 360) || '0-360']"
              />
            </div>

            <!-- Couleur -->
            <div>
              <div class="text-subtitle2">Couleur de la lumière</div>
              <div class="text-caption text-grey">
                Détermine la teinte du halo lumineux projeté.
              </div>
              <q-input
                filled
                readonly
                v-model="form.lightColorHex"
                class="q-mt-sm"
                label="Couleur sélectionnée"
              >
                <template #append>
                  <q-icon name="colorize" class="cursor-pointer">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color v-model="form.lightColorHex" format-model="hex" no-header />
                    </q-popup-proxy>
                  </q-icon>
                </template>

                <template #prepend>
                  <div
                    :style="{
                      backgroundColor: form.lightColorHex,
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      border: '1px solid #ccc',
                    }"
                  />
                </template>
              </q-input>
            </div>

            <!-- Intensité -->
            <div>
              <div class="text-subtitle2">Intensité</div>
              <div class="text-caption text-grey">
                Contrôle la luminosité du faisceau entre 0 (faible) et 1 (forte).
              </div>
              <q-slider
                v-model.number="form.lightIntensity"
                :min="0"
                :max="1"
                :step="0.05"
                color="primary"
                emit-value
                map-options
                outlined
                dense
                class="q-mt-sm"
              />
            </div>

            <!-- Animation -->
            <div>
              <div class="text-subtitle2">Animation de lumière</div>
              <div class="text-caption text-grey">
                Simule un effet visuel comme une torche vacillante ou une pulsation magique.
              </div>
              <q-select
                v-model="form.lightAnimation"
                :options="[
                  { label: 'Aucune', value: 'none' },
                  { label: 'Feu', value: 'torch' },
                  { label: 'Pulsation', value: 'pulse' },
                ]"
                emit-value
                map-options
                outlined
                dense
                class="q-mt-sm"
              />
            </div>

            <!-- Visibilité par lumière -->
            <div>
              <div class="text-subtitle2">Portée de visibilité par lumière (cases)</div>
              <div class="text-caption text-grey">
                Distance (en cases) depuis laquelle ce jeton est visible grâce à sa lumière, même hors portée de vision.
                0 = désactivé.
              </div>
              <q-input
                v-model.number="form.lightVisibilityRange"
                type="number"
                outlined
                dense
                class="q-mt-sm"
                :min="0"
                :step="1"
              />
            </div>
          </q-tab-panel>
        </q-tab-panels>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn
          flat
          label="Annuler"
          color="grey-6"
          @click="onDialogCancel"
          no-caps
          :disable="loading"
        />
        <q-btn
          label="Enregistrer"
          icon="save"
          color="primary"
          no-caps
          :loading="loading"
          @click="submit"
        />
      </q-card-actions>

      <q-dialog v-model="openMediaExplorer">
        <q-card style="width: 90rem; max-width: 80vw">
          <q-card-section>
            <MediaExplorer
              :modelValue="folders"
              :baseFileUrl="`media/file`"
              :creatFolder="creatingFolder"
              @refresh="refresh"
              @select:file="selectFile"
            />
          </q-card-section>
        </q-card>
      </q-dialog>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import { api } from 'src/boot/axios';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';

const props = defineProps<{ character: CharacterDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const characterTypeStore = CharacterTypeStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();

const tab = ref<'general' | 'apparence' | 'vision' | 'lumiere'>('general');
const loading = ref(false);
const openMediaExplorer = ref(false);
const selectTarget = ref<'portrait' | 'token' | null>(null);

const form = ref({
  id: '',
  name: '',
  typeId: '' as string | null,
  ownerId: '' as string | null,
  mediaFileId: '' as string | null, // portrait
  tokenMediaFileId: '' as string | null, // image du jeton

  // Apparence
  tokenWidthCells: 1 as number,
  tokenHeightCells: 1 as number,
  tokenScaleRatio: 1 as number,
  tokenOpacity: 1 as number,

  // Vision
  visionEnabled: false as boolean,
  visionRangeMeters: 0 as number,
  visionAngleDeg: 360 as number,
  visionMode: 'basic' as 'basic' | 'darkvision' | 'blindsight' | 'truesight',

  // lumière
  lightEnabled: false as boolean,
  lightRangeMeters: 0 as number,
  lightAttenuationMeters: 0 as number,
  lightAngleDeg: 360 as number,
  lightColorHex: '#ffffff' as string,
  lightIntensity: 1 as number,
  lightAnimation: 'none' as 'none' | 'torch' | 'pulse',
  lightVisibilityRange: 0 as number,
  isLore: false as boolean,
  hideNameForPlayers: false as boolean,
});

const typeOptions = computed(() =>
  characterTypeStore.getCharacterTypes.map((t) => ({ label: t.name, value: t.id })),
);

const ownerOptions = computed(() => {
  const arr = (campaignStore.currentPlayers as OwnerDto[]) || [];
  return Array.isArray(arr)
    ? arr.map((o: OwnerDto) => ({
        label: o.pseudo || `${o.firstName || ''} ${o.lastName || ''}`.trim(),
        value: o.id,
      }))
    : [];
});

const folders = ref([]);
const creatingFolder = ref({
  entityId: '',
  entityType: 'Character',
  name: null as string | null,
  parentId: null as string | null,
});

onMounted(async () => {
  const c = props.character;
  form.value.id = c.id;
  form.value.name = c.name;
  form.value.typeId = c.type?.id || null;
  form.value.ownerId = c.owner?.id || null;
  form.value.mediaFileId = c.mediaFileId || null;
  form.value.tokenMediaFileId = c.tokenMediaFileId || null;

  // Apparence
  form.value.tokenWidthCells = c.tokenWidthCells ?? 1;
  form.value.tokenHeightCells = c.tokenHeightCells ?? 1;
  form.value.tokenScaleRatio = c.tokenScaleRatio ?? 1;
  form.value.tokenOpacity = c.tokenOpacity ?? 1;

  // Vision
  form.value.visionEnabled = c.visionEnabled ?? false;
  form.value.visionRangeMeters = c.visionRangeMeters ?? 0;
  form.value.visionAngleDeg = c.visionAngleDeg ?? 360;
  form.value.visionMode = c.visionMode ?? 'basic';

  // lumière
  form.value.lightEnabled = c.lightEnabled ?? false;
  form.value.lightRangeMeters = c.lightRangeMeters ?? 0;
  form.value.lightAttenuationMeters = c.lightAttenuationMeters ?? 0;
  form.value.lightAngleDeg = c.lightAngleDeg ?? 360;
  form.value.lightColorHex = c.lightColorHex ?? '#ffffff';
  form.value.lightIntensity = c.lightIntensity ?? 1;
  form.value.lightAnimation = c.lightAnimation ?? 'none';
  form.value.lightVisibilityRange = c.lightVisibilityRange ?? 0;
  form.value.isLore = c.isLore ?? false;
  form.value.hideNameForPlayers = c.hideNameForPlayers ?? false;

  creatingFolder.value = {
    entityId: c.id,
    entityType: 'Character',
    name: null,
    parentId: null,
  };
  await refresh();
});

async function refresh() {
  folders.value = await mediaStore.fetchAllFolder('Character', form.value.id);
}

function openExplorer(target: 'portrait' | 'token') {
  selectTarget.value = target;
  openMediaExplorer.value = true;
}

function selectFile(mediaFileId: string) {
  if (selectTarget.value === 'token') {
    form.value.tokenMediaFileId = mediaFileId;
  } else {
    form.value.mediaFileId = mediaFileId;
  }
  openMediaExplorer.value = false;
  selectTarget.value = null;
}

async function submit() {
  try {
    loading.value = true;
    const payload = {
      id: form.value.id,
      name: form.value.name,
      type: { id: form.value.typeId },
      owner: form.value.ownerId ? { id: form.value.ownerId } : undefined,
      mediaFileId: form.value.mediaFileId as string,
      tokenMediaFileId: form.value.tokenMediaFileId || undefined,
      // Apparence
      tokenWidthCells: form.value.tokenWidthCells,
      tokenHeightCells: form.value.tokenHeightCells,
      tokenScaleRatio: form.value.tokenScaleRatio,
      tokenOpacity: form.value.tokenOpacity,
      // Vision
      visionEnabled: form.value.visionEnabled,
      visionRangeMeters: form.value.visionRangeMeters,
      visionAngleDeg: form.value.visionAngleDeg,
      visionMode: form.value.visionMode,
      // lumière
      lightEnabled: form.value.lightEnabled,
      lightRangeMeters: form.value.lightRangeMeters,
      lightAttenuationMeters: form.value.lightAttenuationMeters,
      lightAngleDeg: form.value.lightAngleDeg,
      lightColorHex: form.value.lightColorHex,
      lightIntensity: form.value.lightIntensity,
      lightAnimation: form.value.lightAnimation,
      lightVisibilityRange: form.value.lightVisibilityRange,
      isLore: form.value.isLore,
      hideNameForPlayers: form.value.hideNameForPlayers,
      campaign: { id: campaignStore.currentCampaignId as string },
      inventory: props.character.inventory,
      tokens: props.character.tokens,
    } as unknown as CharacterDto;
    await characterStore.updateCharacter(payload, campaignStore.currentCampaignId as string);
    onDialogOK();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.dialog-card {
  width: 600px;
  max-width: 95vw;
}
</style>
