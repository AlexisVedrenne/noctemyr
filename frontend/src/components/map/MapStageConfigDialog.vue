<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent">Configurer la carte (étage)</div>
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
          <q-tab no-caps name="lights" icon="wb_sunny" label="Lumière" />
          <q-tab no-caps name="ambiance" icon="album" label="Ambiance" />
          <q-tab no-caps name="fog" icon="cloud" label="Brouillard" />
          <q-tab no-caps name="notes" icon="notes" label="Notes MJ" />
        </q-tabs>
        <q-separator />

        <q-tab-panels v-model="tab" animated>
          <!-- ========================= -->
          <!--       GéNéRAL             -->
          <!-- ========================= -->
          <q-tab-panel name="general" class="q-pa-md column q-gutter-md">
            <!-- Niveau -->
            <div>
              <div class="text-subtitle2">Niveau de la carte</div>
              <div class="text-caption text-grey">
                Détermine l'ordre vertical de la carte (0 = sol, 1 = étage supérieur, etc.).
              </div>
              <q-input
                v-model.number="form.level"
                type="number"
                outlined
                dense
                color="accent"
                class="q-mt-sm"
              >
                <template #prepend><q-icon name="mdi-stairs-up" color="accent" /></template>
              </q-input>
            </div>

            <!-- Nom -->
            <div>
              <div class="text-subtitle2">Nom de la carte</div>
              <div class="text-caption text-grey">
                Identifie la carte dans la scène. Sert également pour les transitions et scripts.
              </div>
              <q-input v-model="form.name" outlined dense color="accent" class="q-mt-sm">
                <template #prepend
                  ><q-icon name="mdi-map-marker-radius-outline" color="accent"
                /></template>
              </q-input>
            </div>

            <!-- Taille -->
            <div>
              <div class="text-subtitle2">Dimensions de la carte</div>
              <div class="text-caption text-grey">
                Largeur et hauteur totales en pixels. Utilisé pour positionner les tokens et la
                grille.
              </div>
              <div class="row q-gutter-sm q-mt-sm">
                <q-input
                  class="col"
                  dense
                  v-model.number="form.width"
                  type="number"
                  label="Largeur"
                  outlined
                  color="accent"
                >
                  <template #prepend
                    ><q-icon name="mdi-arrow-expand-horizontal" color="accent"
                  /></template>
                </q-input>
                <q-input
                  class="col"
                  dense
                  v-model.number="form.height"
                  type="number"
                  label="Hauteur"
                  outlined
                  color="accent"
                >
                  <template #prepend
                    ><q-icon name="mdi-arrow-expand-vertical" color="accent"
                  /></template>
                </q-input>
              </div>
            </div>

            <!-- Image -->
            <div>
              <div class="text-subtitle2">Image de fond</div>
              <div class="text-caption text-grey">
                Choisissez l'image représentant la carte. Utilisée comme fond de la scène.
              </div>

              <div class="row justify-center q-mt-sm q-mb-md">
                <q-btn
                  size="md"
                  no-caps
                  color="primary"
                  icon="mdi-image-multiple"
                  label="Choisir une carte"
                  glossy
                  rounded
                  @click="openMediaExplorer = true"
                />
              </div>

              <div v-if="form.mediaFileId" class="row justify-center">
                <q-img
                  :src="`${api.defaults.baseURL}/media/file/${form.mediaFileId}?thumbnail=true`"
                  height="10rem"
                  width="10rem"
                  style="border-radius: 20px"
                  class="bg-grey-2"
                />
              </div>
            </div>
          </q-tab-panel>

          <!-- ========================= -->
          <!--        LUMIÃˆRE            -->
          <!-- ========================= -->
          <q-tab-panel name="lights" class="q-pa-md column q-gutter-md">
            <!-- Lumière globale -->
            <div>
              <div class="text-subtitle2">Lumière directionnelle</div>
              <div class="text-caption text-grey">
                Simule une source lumineuse (soleil, lune, fenêtre). Applique une teinte colorée sur toute la scène et un gradient d'ombre du côté opposé à la source.
              </div>
              <q-toggle v-model="form.globalLightEnabled" color="primary" class="q-mt-sm" />
            </div>

            <!-- Intensité -->
            <div>
              <div class="text-subtitle2">Intensité</div>
              <div class="text-caption text-grey">
                Force de la source lumineuse. À <strong>1.0</strong> : pleine lumière, teinte colorée visible sur toute la carte.
                En dessous de 1.0 : une zone d'ombre apparaît du côté opposé à la source (angle).
                À <strong>0</strong> : obscurité quasi totale.
              </div>
              <div class="row items-center q-gutter-md q-mt-sm">
                <q-slider
                  v-model.number="form.globalLightIntensity"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  color="primary"
                  class="col-8"
                />
                <q-input
                  v-model.number="form.globalLightIntensity"
                  type="number"
                  outlined
                  dense
                  label="Intensité"
                  class="col-3"
                />
              </div>
            </div>

            <!-- Couleur -->
            <div>
              <div class="text-subtitle2">Couleur de la lumière</div>
              <div class="text-caption text-grey">
                Teinte de la source. Blanc = lumière neutre (aucun effet de couleur).
                Bleu = lumière de lune. Orange/rouge = torche, coucher de soleil. Rose = magie, portail...
                La teinte est visible dès que la lumière est activée.
              </div>
              <q-input filled readonly v-model="form.globalLightColor" class="q-mt-sm">
                <template #prepend>
                  <div
                    :style="{
                      backgroundColor: form.globalLightColor,
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      border: '1px solid #ccc',
                    }"
                  />
                </template>
                <template #append>
                  <q-icon name="colorize" class="cursor-pointer">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color
                        v-model="form.globalLightColor"
                        format-model="hex"
                        default-view="palette"
                      />
                    </q-popup-proxy>
                  </q-icon>
                </template>
              </q-input>
            </div>

            <!-- Angle -->
            <div>
              <div class="text-subtitle2">Direction de la source (angle)</div>
              <div class="text-caption text-grey">
                D'où vient la lumière. Détermine de quel côté l'ombre apparaît (côté opposé).
                0° = lumière vient du haut → ombre en bas. 90° = vient de la gauche → ombre à droite.
                N'a d'effet visible que quand l'intensité est inférieure à 1.
              </div>
              <q-input
                v-model.number="form.globalLightAngle"
                type="number"
                outlined
                dense
                color="accent"
                class="q-mt-sm"
              >
                <template #prepend><q-icon name="mdi-angle-right" color="accent" /></template>
              </q-input>
            </div>
          </q-tab-panel>

          <!-- ========================= -->
          <!--        AMBIANCE           -->
          <!-- ========================= -->
          <q-tab-panel name="ambiance" class="q-pa-md column q-gutter-md">
            <!-- Couleur dominante -->
            <div>
              <div class="text-subtitle2">Couleur dominante</div>
              <div class="text-caption text-grey">
                Filtre coloré appliqué à la scène (par ex. tons froids pour la nuit ou chauds pour
                une caverne).
              </div>
              <q-input filled readonly v-model="form.ambientColor" class="q-mt-sm">
                <template #prepend>
                  <div
                    :style="{
                      backgroundColor: form.ambientColor,
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      border: '1px solid #ccc',
                    }"
                  />
                </template>
                <template #append>
                  <q-icon name="colorize" class="cursor-pointer">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color
                        v-model="form.ambientColor"
                        format-model="hex"
                        default-view="palette"
                      />
                    </q-popup-proxy>
                  </q-icon>
                </template>
              </q-input>
            </div>

            <!-- Luminosité -->
            <div>
              <div class="text-subtitle2">Luminosité globale</div>
              <div class="text-caption text-grey">
                Ajuste la luminosité moyenne de la scène indépendamment de la lumière.
              </div>
              <q-slider
                v-model.number="form.ambientBrightness"
                :min="0"
                :max="1"
                :step="0.05"
                color="primary"
                class="q-mt-sm"
              />
            </div>

            <!-- Saturation -->
            <div>
              <div class="text-subtitle2">Saturation des couleurs</div>
              <div class="text-caption text-grey">
                Accentue ou atténue les couleurs de la carte pour renforcer l'ambiance visuelle.
              </div>
              <q-slider
                v-model.number="form.ambientSaturation"
                :min="0"
                :max="2"
                :step="0.1"
                color="primary"
                class="q-mt-sm"
              />
            </div>

            <!-- Niveau sonore -->
            <div>
              <div class="text-subtitle2">Volume sonore ambiant</div>
              <div class="text-caption text-grey">
                Contrôle le niveau global des sons d'ambiance et musiques de fond liés à la carte.
              </div>
              <q-slider
                v-model.number="form.ambientVolume"
                :min="0"
                :max="1"
                :step="0.05"
                color="primary"
                class="q-mt-sm"
              />
            </div>
          </q-tab-panel>
          <!-- ========================= -->
          <!--        BROUILLARD         -->
          <!-- ========================= -->
          <q-tab-panel name="fog" class="q-pa-md column q-gutter-md">
            <!-- Activation du brouillard -->
            <div>
              <div class="text-subtitle2">Brouillard de guerre</div>
              <div class="text-caption text-grey">
                Active le brouillard de guerre. Les zones non explorées sont masquées aux joueurs.
              </div>
              <q-toggle v-model="form.fogEnabled" color="primary" class="q-mt-sm" />
            </div>

            <!-- Exploration progressive -->
            <div>
              <div class="text-subtitle2">Exploration progressive</div>
              <div class="text-caption text-grey">
                Permet de conserver les zones déjà visitées visibles, même hors du champ de vision
                actuel.
              </div>
              <q-toggle
                v-model="form.fogExplorationEnabled"
                color="primary"
                class="q-mt-sm"
                :disable="!form.fogEnabled"
              />
            </div>

            <!-- Opacités -->
            <div>
              <div class="text-subtitle2">Opacités du brouillard</div>
              <div class="text-caption text-grey">
                Ajuste la transparence du brouillard selon son état. 0 = totalement transparent, 1 =
                complètement opaque.
              </div>

              <div class="row q-col-gutter-sm q-mt-sm">
                <q-input
                  class="col"
                  dense
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  label="Zone non explorée"
                  outlined
                  color="accent"
                  v-model.number="form.fogUnexploredOpacity"
                  :disable="!form.fogEnabled"
                />
                <q-input
                  class="col"
                  dense
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  label="Zone explorée non visible"
                  outlined
                  color="accent"
                  v-model.number="form.fogExploredOpacity"
                  :disable="!form.fogEnabled"
                />
              </div>
            </div>

            <!-- Couleur -->
            <div>
              <div class="text-subtitle2">Couleur du brouillard</div>
              <div class="text-caption text-grey">
                Choisissez la teinte du brouillard masquant les zones non explorées.
              </div>

              <q-input
                filled
                readonly
                v-model="form.fogColorHex"
                class="q-mt-sm"
                :disable="!form.fogEnabled"
              >
                <template #prepend>
                  <div
                    :style="{
                      backgroundColor: form.fogColorHex,
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      border: '1px solid #ccc',
                    }"
                  />
                </template>
                <template #append>
                  <q-icon name="colorize" class="cursor-pointer">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color
                        v-model="form.fogColorHex"
                        format-model="hex"
                        default-view="palette"
                      />
                    </q-popup-proxy>
                  </q-icon>
                </template>
              </q-input>
            </div>

            <!-- Résolution -->
            <div>
              <div class="text-subtitle2">Résolution du brouillard</div>
              <div class="text-caption text-grey">
                Définit la précision de la grille de brouillard en pixels. Une résolution plus
                faible améliore les performances.
              </div>
              <q-input
                v-model.number="form.fogResolution"
                type="number"
                outlined
                dense
                color="accent"
                class="q-mt-sm"
                label="Résolution (px)"
                :disable="!form.fogEnabled"
              >
                <template #prepend><q-icon name="mdi-grid" color="accent" /></template>
              </q-input>
            </div>

            <!-- Reset exploration -->
            <div>
              <q-separator class="q-mb-md" />
              <div class="text-subtitle2">Réinitialiser l'exploration</div>
              <div class="text-caption text-grey q-mb-sm">
                Efface l'historique d'exploration de tous les personnages sur ce stage. Irréversible.
              </div>
              <q-btn
                outline
                color="negative"
                icon="restart_alt"
                label="Réinitialiser le brouillard"
                no-caps
                dense
                :disable="!form.fogEnabled || !form.id"
                @click="onResetFog"
              />
            </div>
          </q-tab-panel>

          <!-- ========================= -->
          <!--       NOTES MJ            -->
          <!-- ========================= -->
          <q-tab-panel name="notes" class="q-pa-md column q-gutter-md">
            <div class="row items-center justify-between">
              <div>
                <div class="text-subtitle2">Notes de préparation</div>
                <div class="text-caption text-grey">
                  Notes privées invisibles aux joueurs. Supporte le markdown basique.
                </div>
              </div>
              <div class="row items-center q-gutter-xs">
                <q-btn
                  flat dense no-caps size="sm"
                  :label="notePreview ? 'Éditer' : 'Aperçu'"
                  :icon="notePreview ? 'edit' : 'visibility'"
                  color="grey-5"
                  @click="notePreview = !notePreview"
                />
                <q-chip v-if="noteSaving" dense outline color="grey-5" icon="sync" label="Sauvegarde..." />
                <q-chip v-else-if="noteContent" dense outline color="positive" icon="check" label="Sauvegardé" />
              </div>
            </div>

            <!-- Éditeur -->
            <q-input
              v-if="!notePreview"
              v-model="noteContent"
              type="textarea"
              dense
              outlined
              color="accent"
              :rows="18"
              placeholder="# Titre&#10;&#10;## Rencontres&#10;- Gobelin × 3&#10;&#10;## PNJs&#10;- Korrath, forgeron borgne&#10;&#10;## Secrets&#10;- La porte secrète..."
              @update:model-value="onNoteChange"
            />

            <!-- Aperçu markdown -->
            <div
              v-else
              class="note-preview q-pa-md"
              v-html="renderedNote"
            />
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
    </q-card>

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
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { MjNoteStore } from 'src/stores/mjNote';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import { MediaStore } from 'src/stores/media';
import { api } from 'src/boot/axios';
import dialog from 'src/plugin/dialog';

const props = defineProps<{ stage: Partial<MapStageDto>; idMap?: string; initialTab?: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const mjNoteStore = MjNoteStore();

const tab = ref<'general' | 'lights' | 'ambiance' | 'fog' | 'notes'>(
  (props.initialTab as 'general' | 'lights' | 'ambiance' | 'fog' | 'notes') ?? 'general'
);

// Notes MJ
const noteContent = ref('');
const noteSaving = ref(false);
const notePreview = ref(false);
let noteDebounce: ReturnType<typeof setTimeout> | null = null;

function renderMarkdown(text: string): string {
  return text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[hul])(.+)$/gm, '<p>$1</p>');
}

const renderedNote = computed(() => renderMarkdown(noteContent.value));

function onNoteChange() {
  if (noteDebounce) clearTimeout(noteDebounce);
  noteDebounce = setTimeout( () => {
    const stageId = props.stage.id;
    if (!stageId) return;
    noteSaving.value = true;
    void mjNoteStore.upsert(stageId, noteContent.value);
    noteSaving.value = false;
  }, 1500);
}
const loading = ref(false);
const openMediaExplorer = ref(false);

const folders = ref([]);
const creatingFolder = ref({
  entityId: props.idMap || '',
  entityType: 'Map',
  name: null as string | null,
  parentId: null as string | null,
});

const form = ref({
  id: '',
  name: '',
  width: 0,
  height: 0,
  level: 0,
  mediaFileId: '' as string | undefined,
  // Lumière globale
  globalLightEnabled: false,
  globalLightIntensity: 1,
  globalLightColor: '#ffffff',
  globalLightAngle: 360,
  // Ambiance
  ambientColor: '#ffffff',
  ambientBrightness: 1,
  ambientSaturation: 1,
  ambientVolume: 1,
  // Brouillard de guerre
  fogEnabled: false,
  fogExplorationEnabled: true,
  fogUnexploredOpacity: 0.95,
  fogExploredOpacity: 0.6,
  fogColorHex: '#000000',
  fogResolution: 64,
});

onMounted(async () => {
  const s = props.stage || {};
  console.log(s);
  form.value.id = (s.id as string) || '';
  form.value.name = s.name || '';
  form.value.width = (s.width as number) || 0;
  form.value.height = (s.height as number) || 0;
  form.value.level = (s.level as number) || 0;
  form.value.mediaFileId = s.mediaFileId;
  // Lumière globale
  form.value.globalLightEnabled = s.globalLightEnabled ?? false;
  form.value.globalLightIntensity = s.globalLightIntensity ?? 1;
  form.value.globalLightColor = s.globalLightColor ?? '#ffffff';
  form.value.globalLightAngle = s.globalLightAngle ?? 360;
  // Ambiance
  form.value.ambientColor = s.ambientColor ?? '#ffffff';
  form.value.ambientBrightness = s.ambientBrightness ?? 1;
  form.value.ambientSaturation = s.ambientSaturation ?? 1;
  form.value.ambientVolume = s.ambientVolume ?? 1;
  // Brouillard de guerre
  form.value.fogEnabled = s.fogEnabled ?? false;
  form.value.fogExplorationEnabled = s.fogExplorationEnabled ?? true;
  form.value.fogUnexploredOpacity = s.fogUnexploredOpacity ?? 0.95;
  form.value.fogExploredOpacity = s.fogExploredOpacity ?? 0.6;
  form.value.fogColorHex = s.fogColorHex ?? '#000000';
  form.value.fogResolution = s.fogResolution ?? 64;

  if (props.idMap) {
    creatingFolder.value = {
      entityId: props.idMap,
      entityType: 'Map',
      name: null,
      parentId: null,
    };
    await refresh();
  }

  // Charger les notes MJ
  const stageId = props.stage.id;
  if (stageId) {
    await mjNoteStore.fetch(stageId);
    noteContent.value = mjNoteStore.getNote(stageId);
  }
});

async function refresh() {
  if (props.idMap) {
    folders.value = await mediaStore.fetchAllFolder('Map', props.idMap);
  }
}

function selectFile(mediaFileId: string) {
  form.value.mediaFileId = mediaFileId;
  const img = new Image();
  img.onload = () => {
    form.value.width = img.naturalWidth;
    form.value.height = img.naturalHeight;
  };
  img.src = `${api.defaults.baseURL}/media/file/${mediaFileId}`;
}

function onResetFog() {
  dialog.showDialog(
    'Réinitialiser le brouillard',
    `Effacer tout l'historique d'exploration du stage '${form.value.name}' pour tous les personnages ? Action irréversible.`,
    'Réinitialiser',
    async () => {
      await mapStore.resetExploration(form.value.id);
    },
    'Réinitialisation...',
  );
}

async function submit() {
  try {
    loading.value = true;
    const payload: Partial<MapStageDto> = {
      id: form.value.id,
      name: form.value.name,
      width: Number(form.value.width) || 0,
      height: Number(form.value.height) || 0,
      level: Number(form.value.level) || 0,
      mediaFileId: form.value.mediaFileId,
      globalLightEnabled: form.value.globalLightEnabled,
      globalLightIntensity: form.value.globalLightIntensity,
      globalLightColor: form.value.globalLightColor,
      globalLightAngle: form.value.globalLightAngle,
      ambientColor: form.value.ambientColor,
      ambientBrightness: form.value.ambientBrightness,
      ambientSaturation: form.value.ambientSaturation,
      ambientVolume: form.value.ambientVolume,
      fogEnabled: form.value.fogEnabled,
      fogExplorationEnabled: form.value.fogExplorationEnabled,
      fogUnexploredOpacity: form.value.fogUnexploredOpacity,
      fogExploredOpacity: form.value.fogExploredOpacity,
      fogColorHex: form.value.fogColorHex,
      fogResolution: form.value.fogResolution,
    };
    await mapStore.saveStageConfig(payload, campaignStore.currentCampaignId as string);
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
.note-preview {
  min-height: 300px;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 4px;
  background: rgba(0,0,0,0.2);
  color: #e0e0e0;
  font-size: 0.9rem;
  line-height: 1.6;
  overflow-y: auto;
}
.note-preview :deep(h1),
.note-preview :deep(h2),
.note-preview :deep(h3) {
  color: #b39ddb;
  margin: 0.5em 0 0.25em;
}
.note-preview :deep(ul) {
  padding-left: 1.2em;
}
.note-preview :deep(p) {
  margin: 0.25em 0;
}
</style>
