<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="char-config-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-account-cog" size="16px" />
        </div>
        <div class="header-title">Configurer le personnage</div>
        <q-btn
          flat round dense
          icon="mdi-book-open-page-variant-outline"
          color="primary"
          size="sm"
          @click="openSheet"
        >
          <q-tooltip>Ouvrir la fiche de personnage</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="mdi-close" color="grey-5" size="sm" @click="onDialogCancel" />
      </div>

      <div class="dialog-body">
        <q-tabs
          v-model="tab"
          inline-label
          dense
          align="left"
          active-color="primary"
          indicator-color="primary"
          class="char-tabs"
        >
          <q-tab no-caps name="general" icon="mdi-tune" label="Général" />
          <q-tab no-caps name="apparence" icon="mdi-image-outline" label="Apparence" />
          <q-tab no-caps name="vision" icon="mdi-eye-outline" label="Vision" />
          <q-tab no-caps name="lumiere" icon="mdi-lightbulb-outline" label="Lumière" />
        </q-tabs>
        <div class="tabs-separator" />

        <q-tab-panels v-model="tab" animated class="char-panels">
          <!-- GÉNÉRAL -->
          <q-tab-panel name="general" class="panel-content">
            <div class="field-group">
              <div class="field-label">Portrait</div>
              <div class="field-desc">Portrait utilisé dans les fiches et les dialogues.</div>
              <div class="image-picker">
                <q-img
                  v-if="form.mediaFileId"
                  :src="mediaUrl(form.mediaFileId, true)"
                  class="image-thumb"
                />
                <div v-else class="image-thumb image-thumb--empty">
                  <q-icon name="mdi-account-outline" size="32px" color="grey-6" />
                </div>
                <q-btn
                  no-caps unelevated
                  color="primary"
                  icon="mdi-image-multiple"
                  label="Choisir une image"
                  size="sm"
                  class="q-mt-xs"
                  @click="openExplorer('portrait')"
                />
              </div>
            </div>

            <div class="field-group">
              <div class="field-label">Informations principales</div>
              <div class="field-desc">Nom et type de personnage associés à ce jeton.</div>
              <div class="fields-col">
                <q-input
                  v-model="form.name"
                  label="Nom du personnage *"
                  outlined dense dark color="primary"
                  class="dialog-input"
                  :rules="[(val) => !!val || 'Nom requis.']"
                >
                  <template #prepend>
                    <q-icon name="mdi-account-outline" color="primary" size="18px" />
                  </template>
                </q-input>
                <q-select
                  v-model="form.typeId"
                  :options="typeOptions"
                  label="Type de personnage *"
                  outlined dense dark color="primary"
                  emit-value map-options
                  class="dialog-input"
                  :rules="[(val) => !!val || 'Type requis.']"
                >
                  <template #prepend>
                    <q-icon name="mdi-shape-outline" color="primary" size="18px" />
                  </template>
                </q-select>
              </div>
            </div>

            <div class="field-group">
              <div class="field-label">Dossier</div>
              <div class="field-desc">Regroupe ce personnage dans un dossier de la liste des acteurs. Optionnel.</div>
              <q-select
                v-model="form.folderId"
                :options="characterFolderOptions"
                label="Dossier"
                outlined dense dark color="primary"
                emit-value map-options
                clearable
                class="dialog-input q-mt-sm"
              >
                <template #prepend>
                  <q-icon name="mdi-folder-outline" color="primary" size="18px" />
                </template>
                <template #no-option>
                  <q-item>
                    <q-item-section class="text-grey-5 text-caption">Aucun dossier — créez-en un depuis le panneau Acteurs</q-item-section>
                  </q-item>
                </template>
              </q-select>
            </div>

            <div class="field-group">
              <div class="field-label">Personnage du lore</div>
              <div class="field-desc">Visible dans l'onglet Personnages de l'univers. Permet d'associer des articles de lore.</div>
              <q-toggle v-model="form.isLore" dark color="primary" label="Fait partie de l'histoire" class="q-mt-sm" />
            </div>

            <div class="field-group">
              <div class="field-label">Affichage du nom</div>
              <div class="field-desc">Si activé, le nom du personnage est masqué pour les joueurs.</div>
              <q-toggle v-model="form.hideNameForPlayers" dark color="warning" label="Masquer le nom aux joueurs" class="q-mt-sm" />
            </div>

            <div class="field-group">
              <div class="field-label">Propriétaire</div>
              <div class="field-desc">Joueur pouvant contrôler ce jeton en jeu.</div>
              <q-select
                v-model="form.ownerId"
                :options="ownerOptions"
                label="Propriétaire"
                outlined dense dark color="primary"
                emit-value map-options
                class="dialog-input q-mt-sm"
              >
                <template #prepend>
                  <q-icon name="mdi-account-key-outline" color="primary" size="18px" />
                </template>
              </q-select>
            </div>
          </q-tab-panel>

          <!-- APPARENCE -->
          <q-tab-panel name="apparence" class="panel-content">
            <div class="field-group">
              <div class="field-label">Image du jeton</div>
              <div class="field-desc">Image représentant le jeton sur la scène.</div>
              <div class="image-picker">
                <q-img
                  v-if="form.tokenMediaFileId"
                  :src="mediaUrl(form.tokenMediaFileId, true)"
                  class="image-thumb"
                />
                <div v-else class="image-thumb image-thumb--empty">
                  <q-icon name="mdi-chess-pawn" size="32px" color="grey-6" />
                </div>
                <q-btn
                  no-caps unelevated
                  color="primary"
                  icon="mdi-image-multiple"
                  label="Choisir une image"
                  size="sm"
                  class="q-mt-xs"
                  @click="openExplorer('token')"
                />
              </div>
            </div>

            <div class="field-group">
              <div class="field-label">Dimensions sur la grille</div>
              <div class="field-desc">Largeur et hauteur occupées par le jeton (en cases).</div>
              <div class="fields-row q-mt-sm">
                <q-input
                  v-model.number="form.tokenWidthCells"
                  dense outlined dark color="primary"
                  type="number" label="Largeur"
                  class="dialog-input"
                />
                <q-input
                  v-model.number="form.tokenHeightCells"
                  dense outlined dark color="primary"
                  type="number" label="Hauteur"
                  class="dialog-input"
                />
              </div>
            </div>

            <div class="field-group">
              <div class="field-label">Ratio d'échelle</div>
              <div class="field-desc">Rapport d'échelle de l'image par rapport à la grille.</div>
              <div class="slider-row q-mt-sm">
                <q-slider
                  v-model.number="form.tokenScaleRatio"
                  :min="0.1" :max="2" :step="0.05"
                  color="primary" dark
                  class="slider-track"
                />
                <q-input
                  v-model.number="form.tokenScaleRatio"
                  dense outlined dark color="primary"
                  type="number"
                  class="dialog-input slider-input"
                />
              </div>
            </div>

            <div class="field-group">
              <div class="field-label">Opacité du jeton</div>
              <div class="field-desc">Transparence du jeton sur la scène (1 = opaque, 0 = invisible).</div>
              <div class="slider-row q-mt-sm">
                <q-slider
                  v-model.number="form.tokenOpacity"
                  :min="0" :max="1" :step="0.05"
                  color="primary" dark
                  class="slider-track"
                />
                <q-input
                  v-model.number="form.tokenOpacity"
                  dense outlined dark color="primary"
                  type="number"
                  class="dialog-input slider-input"
                />
              </div>
            </div>

            <div class="field-group">
              <div class="field-label">Garde-robe</div>
              <div class="field-desc">Dossier média contenant les variantes de skin pour ce jeton.</div>
              <q-select
                v-model="form.wardrobeFolderId"
                :options="folderOptions"
                label="Dossier garde-robe"
                outlined dense dark color="primary"
                emit-value map-options
                clearable
                class="dialog-input q-mt-sm"
              >
                <template #prepend>
                  <q-icon name="mdi-tshirt-crew" color="primary" size="18px" />
                </template>
                <template #no-option>
                  <q-item>
                    <q-item-section class="text-grey-5 text-caption">Aucun dossier média créé pour ce personnage</q-item-section>
                  </q-item>
                </template>
              </q-select>
            </div>
          </q-tab-panel>

          <!-- VISION -->
          <q-tab-panel name="vision" class="panel-content">
            <div class="field-group">
              <div class="field-label">Vision activée</div>
              <div class="field-desc">Permet au jeton de voir les zones éclairées dans son champ de vision.</div>
              <q-toggle v-model="form.visionEnabled" dark color="primary" class="q-mt-sm" />
            </div>

            <div class="field-group">
              <div class="field-label">Portée de vision (cases)</div>
              <div class="field-desc">Distance maximale visible sans source de lumière.</div>
              <q-input
                v-model.number="form.visionRangeMeters"
                type="number" outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Angle de vision (degrés)</div>
              <div class="field-desc">Angle du cône de vision (par défaut 360°).</div>
              <q-input
                v-model.number="form.visionAngleDeg"
                type="number" outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Mode de vision</div>
              <div class="field-desc">Effet visuel représentant un type de perception spécial.</div>
              <q-select
                v-model="form.visionMode"
                :options="[
                  { label: 'Vision de base', value: 'basic' },
                  { label: 'Vision dans le noir', value: 'darkvision' },
                  { label: 'Vision aveugle', value: 'blindsight' },
                  { label: 'Vision véritable', value: 'truesight' },
                ]"
                emit-value map-options
                outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
              />
            </div>
          </q-tab-panel>

          <!-- LUMIÈRE -->
          <q-tab-panel name="lumiere" class="panel-content">
            <div class="field-group">
              <div class="field-label">Lumière activée</div>
              <div class="field-desc">Permet au jeton d'émettre de la lumière visible sur la scène.</div>
              <q-toggle v-model="form.lightEnabled" dark color="primary" class="q-mt-sm" />
            </div>

            <div class="field-group">
              <div class="field-label">Portée de la lumière (cases)</div>
              <div class="field-desc">Distance maximale d'éclairage complet autour du jeton.</div>
              <q-input
                v-model.number="form.lightRangeMeters"
                type="number" outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
                :rules="[(v) => v >= 0 || '≥ 0']"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Atténuation (cases)</div>
              <div class="field-desc">Distance à partir de laquelle la lumière commence à faiblir.</div>
              <q-input
                v-model.number="form.lightAttenuationMeters"
                type="number" outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
                :rules="[(v) => v >= 0 || '≥ 0']"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Angle de la lumière (degrés)</div>
              <div class="field-desc">Angle du cône lumineux (360° = omnidirectionnel).</div>
              <q-input
                v-model.number="form.lightAngleDeg"
                type="number" outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
                :rules="[(v) => (v >= 0 && v <= 360) || '0–360']"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Couleur de la lumière</div>
              <div class="field-desc">Teinte du halo lumineux projeté.</div>
              <q-input
                filled readonly
                v-model="form.lightColorHex"
                dark color="primary"
                label="Couleur sélectionnée"
                class="dialog-input q-mt-sm"
              >
                <template #prepend>
                  <div class="color-swatch" :style="{ backgroundColor: form.lightColorHex }" />
                </template>
                <template #append>
                  <q-icon name="mdi-eyedropper" class="cursor-pointer" color="primary">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color v-model="form.lightColorHex" format-model="hex" no-header />
                    </q-popup-proxy>
                  </q-icon>
                </template>
              </q-input>
            </div>

            <div class="field-group">
              <div class="field-label">Intensité</div>
              <div class="field-desc">Luminosité du faisceau entre 0 (faible) et 1 (forte).</div>
              <q-slider
                v-model.number="form.lightIntensity"
                :min="0" :max="1" :step="0.05"
                color="primary" dark
                class="q-mt-sm"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Animation de lumière</div>
              <div class="field-desc">Simule une torche vacillante, feu, ou effet magique.</div>
              <q-select
                v-model="form.lightAnimation"
                :options="[
                  { label: 'Aucune',  value: 'none'      },
                  { label: 'Torche',  value: 'torch'     },
                  { label: 'Feu',     value: 'fire'      },
                  { label: 'Bougie',  value: 'flicker'   },
                  { label: 'Pulse',   value: 'pulse'     },
                  { label: 'Souffle', value: 'breathe'   },
                  { label: 'Magie',   value: 'magic'     },
                  { label: 'Éclair',  value: 'strobe'    },
                  { label: 'Alarme',  value: 'emergency' },
                ]"
                emit-value map-options
                outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
              />
            </div>

            <div class="field-group">
              <div class="field-label">Portée de visibilité par lumière (cases)</div>
              <div class="field-desc">Distance depuis laquelle ce jeton est visible grâce à sa lumière, même hors portée de vision. 0 = désactivé.</div>
              <q-input
                v-model.number="form.lightVisibilityRange"
                type="number" outlined dense dark color="primary"
                class="dialog-input q-mt-sm"
                :min="0" :step="1"
              />
            </div>
          </q-tab-panel>
        </q-tab-panels>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" :disabled="loading" @click="onDialogCancel">Annuler</button>
        <q-btn
          unelevated no-caps
          icon="mdi-content-save-outline"
          label="Enregistrer"
          :loading="loading"
          class="btn-submit"
          @click="submit"
        />
      </div>
    </div>
  </q-dialog>

  <CharacterSheetDialog
    v-if="sheetOpen"
    v-model="sheetOpen"
    position="standard"
    :character="props.character"
    :is-m-j="isMJ"
    :current-user-id="currentUserId"
    :campaign-characters="characterStore.getCharacters"
    :game-system-key="campaignStore.currentCampaign?.gameSystemKey ?? null"
    :campaign-id="campaignStore.currentCampaignId ?? null"
  />

  <q-dialog v-model="openMediaExplorer">
    <div class="media-explorer-wrapper">
      <q-tabs v-model="mediaExplorerTab" dense dark align="left" class="picker-tabs">
        <q-tab name="media" icon="mdi-folder-multiple-outline" label="Médias" />
        <q-tab name="resources" icon="mdi-star-outline" label="Ressources" />
      </q-tabs>
      <q-tab-panels v-model="mediaExplorerTab" animated dark>
        <q-tab-panel name="media" class="q-pa-none">
          <MediaExplorer
            :modelValue="folders"
            :baseFileUrl="`media/file`"
            :creatFolder="creatingFolder"
            @refresh="refresh"
            @select:file="selectFile"
          />
        </q-tab-panel>
        <q-tab-panel name="resources" class="q-pa-none">
          <ResourceLibraryBrowser @select:file="selectFile" />
        </q-tab-panel>
      </q-tab-panels>
    </div>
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
import ResourceLibraryBrowser from 'src/components/media/ResourceLibraryBrowser.vue';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import session from 'src/plugin/localStorage';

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
const mediaExplorerTab = ref<'media' | 'resources'>('media');
const selectTarget = ref<'portrait' | 'token' | null>(null);

const form = ref({
  id: '',
  name: '',
  typeId: '' as string | null,
  ownerId: '' as string | null,
  mediaFileId: '' as string | null,
  tokenMediaFileId: '' as string | null,
  tokenWidthCells: 1 as number,
  tokenHeightCells: 1 as number,
  tokenScaleRatio: 1 as number,
  tokenOpacity: 1 as number,
  visionEnabled: false as boolean,
  visionRangeMeters: 0 as number,
  visionAngleDeg: 360 as number,
  visionMode: 'basic' as 'basic' | 'darkvision' | 'blindsight' | 'truesight',
  lightEnabled: false as boolean,
  lightRangeMeters: 0 as number,
  lightAttenuationMeters: 0 as number,
  lightAngleDeg: 360 as number,
  lightColorHex: '#ffffff' as string,
  lightIntensity: 1 as number,
  lightAnimation: 'none' as 'none' | 'torch' | 'fire' | 'flicker' | 'pulse' | 'breathe' | 'magic' | 'strobe' | 'emergency',
  lightVisibilityRange: 0 as number,
  isLore: false as boolean,
  hideNameForPlayers: false as boolean,
  wardrobeFolderId: null as string | null,
  folderId: null as string | null,
});

// Options dossiers en cascade ("Parent / Enfant")
const characterFolderOptions = computed(() => {
  const byParent = new Map<string | null, CharacterFolderDto[]>();
  for (const f of characterStore.getFolders) {
    const key = f.parentFolderId ?? null;
    const arr = byParent.get(key) ?? [];
    arr.push(f);
    byParent.set(key, arr);
  }
  const options: { label: string; value: string }[] = [];
  function walk(parentId: string | null, prefix: string) {
    for (const f of (byParent.get(parentId) ?? []).sort((a, b) => a.name.localeCompare(b.name))) {
      const label = prefix ? `${prefix} / ${f.name}` : f.name;
      options.push({ label, value: f.id });
      walk(f.id, label);
    }
  }
  walk(null, '');
  return options;
});

const sheetOpen = ref(false);
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster');
const currentUserId = computed(() => session.getUser()?.id ?? null);

function openSheet() {
  sheetOpen.value = true;
}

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

interface FolderNode { id: string; name: string; subFolders?: FolderNode[] }
function flattenFolders(nodes: FolderNode[], prefix = ''): { label: string; value: string }[] {
  const result: { label: string; value: string }[] = [];
  for (const f of nodes) {
    const label = prefix ? `${prefix} / ${f.name}` : f.name;
    result.push({ label, value: f.id });
    if (f.subFolders?.length) result.push(...flattenFolders(f.subFolders, label));
  }
  return result;
}
const folderOptions = computed(() => flattenFolders(folders.value as unknown as FolderNode[]));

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
  form.value.tokenWidthCells = c.tokenWidthCells ?? 1;
  form.value.tokenHeightCells = c.tokenHeightCells ?? 1;
  form.value.tokenScaleRatio = c.tokenScaleRatio ?? 1;
  form.value.tokenOpacity = c.tokenOpacity ?? 1;
  form.value.visionEnabled = c.visionEnabled ?? false;
  form.value.visionRangeMeters = c.visionRangeMeters ?? 0;
  form.value.visionAngleDeg = c.visionAngleDeg ?? 360;
  form.value.visionMode = c.visionMode ?? 'basic';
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
  form.value.wardrobeFolderId = c.wardrobeFolderId || null;
  form.value.folderId = c.folderId || null;
  creatingFolder.value = { entityId: c.id, entityType: 'Character', name: null, parentId: null };
  if (characterStore.getFolders.length === 0 && campaignStore.currentCampaignId) {
    await characterStore.fetchFolders(campaignStore.currentCampaignId);
  }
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
      tokenWidthCells: form.value.tokenWidthCells,
      tokenHeightCells: form.value.tokenHeightCells,
      tokenScaleRatio: form.value.tokenScaleRatio,
      tokenOpacity: form.value.tokenOpacity,
      visionEnabled: form.value.visionEnabled,
      visionRangeMeters: form.value.visionRangeMeters,
      visionAngleDeg: form.value.visionAngleDeg,
      visionMode: form.value.visionMode,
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
      wardrobeFolderId: form.value.wardrobeFolderId || undefined,
      folderId: form.value.folderId || null,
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

<style scoped lang="scss">
.char-config-dialog {
  width: 600px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #eef2ff;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366f1 0%, #a78bfa 55%, #f59e0b 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #a78bfa;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #eef2ff;
}

.dialog-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.1);
  flex-shrink: 0;
}

// Tabs
.char-tabs {
  background: transparent;
  flex-shrink: 0;
  padding: 0 8px;

  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.5);
    font-size: 13px;
  }
  :deep(.q-tab--active) {
    color: #818cf8;
  }
  :deep(.q-tab__indicator) {
    height: 2px;
  }
}

.tabs-separator {
  height: 1px;
  background: rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.char-panels {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  background: transparent;

  :deep(.q-tab-panel) {
    background: transparent;
  }
}

// Panel layout
.panel-content {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: rgba(165, 180, 252, 0.85);
  font-family: 'Inter', sans-serif;
}

.field-desc {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.4);
  font-family: 'Inter', sans-serif;
  line-height: 1.4;
}

// Image picker
.image-picker {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px;
  margin-top: 8px;
  background: rgba(99, 102, 241, 0.06);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 12px;
}

.image-thumb {
  width: 96px;
  height: 96px;
  border-radius: 16px;
}

.image-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(99, 102, 241, 0.08);
  border: 1px dashed rgba(167, 139, 250, 0.25);
}

// Field layouts
.fields-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}

.fields-row {
  display: flex;
  gap: 12px;

  .dialog-input {
    flex: 1;
  }
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 14px;

  .slider-track {
    flex: 1;
  }

  .slider-input {
    width: 80px;
    flex-shrink: 0;
  }
}

.color-swatch {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid rgba(167, 139, 250, 0.25);
}

// Input overrides (dark glass theme)
.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.2);
    border-radius: 8px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) {
    color: rgba(165, 180, 252, 0.55);
    font-family: 'Inter', sans-serif;
  }
  :deep(.q-field__native),
  :deep(.q-field__input) {
    color: #eef2ff;
    font-family: 'Inter', sans-serif;
    font-size: 14px;
  }
  :deep(.q-field__native::placeholder) {
    color: rgba(165, 180, 252, 0.28);
  }
  :deep(.q-select__dropdown-icon) {
    color: rgba(165, 180, 252, 0.45);
  }
  :deep(.q-field--error .q-field__bottom) {
    color: #f87171;
    font-family: 'Inter', sans-serif;
    font-size: 11px;
  }
}

// Media explorer wrapper
.media-explorer-wrapper {
  width: 90rem;
  max-width: 80vw;
  background: rgba(20, 17, 56, 0.95);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 16px;
  overflow: hidden;
}

// Footer buttons
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover {
    color: rgba(165, 180, 252, 0.9);
    background: rgba(255, 255, 255, 0.05);
  }
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}
</style>
