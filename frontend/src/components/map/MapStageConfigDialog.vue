<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="stage-config-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-layers-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">Configurer la carte</div>
          <div class="header-subtitle">{{ form.name }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" @click="onDialogCancel" :disable="loading" />
      </div>

      <div class="dialog-tabs">
        <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" no-caps>
          <q-tab name="general" icon="mdi-tune-variant" label="Général" />
          <q-tab name="lights" icon="mdi-weather-sunny" label="Lumière" />
          <q-tab name="ambiance" icon="mdi-palette-outline" label="Ambiance" />
          <q-tab name="fog" icon="mdi-weather-fog" label="Brouillard" />
          <q-tab name="weather" icon="mdi-weather-lightning-rainy" label="Météo" />
        </q-tabs>
      </div>

      <div class="panels-wrapper">
        <q-tab-panels v-model="tab" animated>

          <!-- GÉNÉRAL -->
          <q-tab-panel name="general">
            <div class="panel-content">
              <div class="form-section">
                <div class="field-label">Nom de la carte</div>
                <div class="field-hint">Identifie la carte dans la scène. Sert pour les transitions et scripts.</div>
                <q-input v-model="form.name" outlined dense dark color="primary" class="dialog-input q-mt-xs">
                  <template #prepend><q-icon name="mdi-map-marker-radius-outline" color="primary" size="18px" /></template>
                </q-input>
              </div>

              <div class="form-section">
                <div class="field-label">Niveau de la carte</div>
                <div class="field-hint">Ordre vertical (0 = sol, 1 = étage supérieur, etc.).</div>
                <q-input v-model.number="form.level" type="number" outlined dense dark color="primary" class="dialog-input q-mt-xs">
                  <template #prepend><q-icon name="mdi-stairs-up" color="primary" size="18px" /></template>
                </q-input>
              </div>

              <div class="form-section">
                <div class="field-label">Dimensions (px)</div>
                <div class="field-hint">Largeur et hauteur totales. Utilisées pour positionner les tokens et la grille.</div>
                <div class="row q-gutter-sm q-mt-xs">
                  <q-input class="col dialog-input" v-model.number="form.width" type="number" label="Largeur" outlined dense dark color="primary">
                    <template #prepend><q-icon name="mdi-arrow-expand-horizontal" color="primary" size="18px" /></template>
                  </q-input>
                  <q-input class="col dialog-input" v-model.number="form.height" type="number" label="Hauteur" outlined dense dark color="primary">
                    <template #prepend><q-icon name="mdi-arrow-expand-vertical" color="primary" size="18px" /></template>
                  </q-input>
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Image de fond</div>
                <div class="field-hint">Image représentant la carte, utilisée comme fond de la scène.</div>
                <div class="image-picker-area">
                  <q-btn no-caps dense icon="mdi-image-multiple" label="Choisir une carte" class="btn-pick-media" @click="openMediaExplorer = true" />
                  <q-img
                    v-if="form.mediaFileId"
                    :src="`${api.defaults.baseURL}/media/file/${form.mediaFileId}?thumbnail=true`"
                    height="9rem" width="9rem"
                    class="media-thumb"
                  />
                  <div v-else class="media-empty">
                    <q-icon name="mdi-image-off-outline" size="28px" />
                  </div>
                </div>
              </div>
            </div>
          </q-tab-panel>

          <!-- LUMIÈRE -->
          <q-tab-panel name="lights">
            <div class="panel-content">
              <div class="form-section">
                <div class="toggle-row">
                  <div>
                    <div class="field-label">Lumière directionnelle</div>
                    <div class="field-hint">Simule soleil/lune/fenêtre. Teinte colorée + gradient d'ombre du côté opposé.</div>
                  </div>
                  <q-toggle v-model="form.globalLightEnabled" color="primary" />
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Intensité</div>
                <div class="field-hint">1.0 = pleine lumière, 0 = obscurité quasi totale. En dessous de 1.0, une zone d'ombre apparaît du côté opposé à la source.</div>
                <div class="slider-row q-mt-xs">
                  <q-slider v-model.number="form.globalLightIntensity" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
                  <q-input v-model.number="form.globalLightIntensity" type="number" outlined dense dark color="primary" class="dialog-input slider-input" />
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Couleur de la lumière</div>
                <div class="field-hint">Blanc = neutre. Bleu = lune. Orange = torche. Rose = magie. La teinte est visible dès que la lumière est activée.</div>
                <div class="color-picker-row q-mt-xs">
                  <div class="color-swatch" :style="{ background: form.globalLightColor }" />
                  <span class="color-value">{{ form.globalLightColor }}</span>
                  <q-icon name="mdi-eyedropper" size="18px" class="color-trigger cursor-pointer">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color v-model="form.globalLightColor" format-model="hex" default-view="palette" />
                    </q-popup-proxy>
                  </q-icon>
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Direction de la source (angle)</div>
                <div class="field-hint">D'où vient la lumière. 0° = haut → ombre en bas. 90° = gauche → ombre à droite. N'a d'effet que si l'intensité &lt; 1.</div>
                <q-input v-model.number="form.globalLightAngle" type="number" outlined dense dark color="primary" class="dialog-input q-mt-xs">
                  <template #prepend><q-icon name="mdi-angle-right" color="primary" size="18px" /></template>
                </q-input>
              </div>
            </div>
          </q-tab-panel>

          <!-- AMBIANCE -->
          <q-tab-panel name="ambiance">
            <div class="panel-content">

              <!-- Visuel -->
              <div class="ambiance-section-title">Visuel</div>

              <div class="form-section">
                <div class="field-label">Couleur dominante</div>
                <div class="field-hint">Filtre coloré appliqué à la scène (tons froids = nuit, chauds = caverne).</div>
                <div class="color-picker-row q-mt-xs">
                  <div class="color-swatch" :style="{ background: form.ambientColor }" />
                  <span class="color-value">{{ form.ambientColor }}</span>
                  <q-icon name="mdi-eyedropper" size="18px" class="color-trigger cursor-pointer">
                    <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                      <q-color v-model="form.ambientColor" format-model="hex" default-view="palette" />
                    </q-popup-proxy>
                  </q-icon>
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Luminosité globale</div>
                <div class="field-hint">Ajuste la luminosité moyenne de la scène.</div>
                <div class="slider-row q-mt-xs">
                  <q-slider v-model.number="form.ambientBrightness" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
                  <span class="slider-val">{{ Math.round(form.ambientBrightness * 100) }}%</span>
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Saturation des couleurs</div>
                <div class="field-hint">Accentue ou atténue les couleurs pour renforcer l'ambiance visuelle.</div>
                <div class="slider-row q-mt-xs">
                  <q-slider v-model.number="form.ambientSaturation" :min="0" :max="2" :step="0.1" color="primary" class="slider-track" />
                  <span class="slider-val">{{ form.ambientSaturation.toFixed(1) }}</span>
                </div>
              </div>

              <!-- Séparateur Son -->
              <div class="ambiance-section-divider" />
              <div class="ambiance-section-title">Son d'ambiance</div>

              <div class="form-section">
                <div class="field-label">Source audio</div>
                <div class="field-hint">Musique ou ambiance jouée automatiquement quand cette carte est active.</div>
                <div class="audio-source-pills q-mt-sm">
                  <button
                    v-for="opt in audioSourceOptions"
                    :key="opt.value"
                    class="audio-pill"
                    :class="{ 'audio-pill--active': form.audioSource === opt.value }"
                    @click="form.audioSource = opt.value"
                  >
                    <q-icon :name="opt.icon" size="14px" class="q-mr-xs" />
                    {{ opt.label }}
                  </button>
                </div>
              </div>

              <!-- Fichier audio -->
              <div v-if="form.audioSource === 'file'" class="form-section">
                <div class="field-label">Fichier audio</div>
                <div class="field-hint">Sélectionnez un fichier audio depuis la médiathèque (mp3, ogg, wav).</div>
                <div class="image-picker-area q-mt-xs">
                  <q-btn no-caps dense icon="mdi-music-box-outline" label="Choisir un fichier" class="btn-pick-media" @click="openAudioExplorer = true" />
                  <div v-if="form.ambientAudioFileId" class="audio-selected-badge">
                    <q-icon name="mdi-music-note" size="16px" color="primary" />
                    <span class="audio-selected-name">Fichier sélectionné</span>
                    <q-btn flat round dense icon="mdi-close" size="xs" color="grey-5" @click="form.ambientAudioFileId = undefined" />
                  </div>
                  <div v-else class="audio-empty">
                    <q-icon name="mdi-music-off" size="24px" />
                  </div>
                </div>
              </div>

              <!-- YouTube -->
              <div v-if="form.audioSource === 'youtube'" class="form-section">
                <div class="field-label">Lien YouTube</div>
                <div class="field-hint">URL d'une vidéo ou playlist YouTube. Audio joué en arrière-plan.</div>
                <q-input
                  v-model="form.ambientAudioYoutubeUrl"
                  outlined dense dark color="primary"
                  placeholder="https://www.youtube.com/watch?v=..."
                  class="dialog-input q-mt-xs"
                  clearable
                >
                  <template #prepend><q-icon name="mdi-youtube" color="red-4" size="18px" /></template>
                </q-input>
                <div v-if="youtubeVideoId" class="youtube-preview q-mt-sm">
                  <img
                    :src="`https://img.youtube.com/vi/${youtubeVideoId}/mqdefault.jpg`"
                    class="youtube-thumb"
                    alt="thumbnail"
                  />
                  <span class="youtube-id">ID : {{ youtubeVideoId }}</span>
                </div>
              </div>

              <!-- Options audio (visible si source sélectionnée) -->
              <template v-if="form.audioSource !== 'none'">
                <div class="form-section">
                  <div class="toggle-row">
                    <div>
                      <div class="field-label">Lecture en boucle</div>
                      <div class="field-hint">Rejoue automatiquement le son à la fin. Désactivé = lecture unique.</div>
                    </div>
                    <q-toggle v-model="form.ambientAudioLoop" color="primary" />
                  </div>
                </div>

                <div class="form-section">
                  <div class="field-label">Volume</div>
                  <div class="field-hint">Niveau sonore appliqué à la source audio de cette carte.</div>
                  <div class="slider-row q-mt-xs">
                    <q-slider v-model.number="form.ambientVolume" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
                    <span class="slider-val">{{ Math.round(form.ambientVolume * 100) }}%</span>
                  </div>
                </div>
              </template>

            </div>
          </q-tab-panel>

          <!-- BROUILLARD -->
          <q-tab-panel name="fog">
            <div class="panel-content">
              <div class="form-section">
                <div class="toggle-row">
                  <div>
                    <div class="field-label">Brouillard de guerre</div>
                    <div class="field-hint">Les zones non explorées sont masquées aux joueurs.</div>
                  </div>
                  <q-toggle v-model="form.fogEnabled" color="primary" />
                </div>
              </div>

              <div class="form-section">
                <div class="toggle-row">
                  <div>
                    <div class="field-label">Exploration progressive</div>
                    <div class="field-hint">Zones déjà visitées restent visibles hors du champ de vision actuel.</div>
                  </div>
                  <q-toggle v-model="form.fogExplorationEnabled" color="primary" :disable="!form.fogEnabled" />
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Opacités du brouillard</div>
                <div class="field-hint">0 = transparent, 1 = opaque.</div>
                <div class="row q-gutter-sm q-mt-xs">
                  <q-input class="col dialog-input" dense type="number" step="0.05" min="0" max="1" label="Non explorée" outlined dark color="primary" v-model.number="form.fogUnexploredOpacity" :disable="!form.fogEnabled" />
                  <q-input class="col dialog-input" dense type="number" step="0.05" min="0" max="1" label="Explorée non visible" outlined dark color="primary" v-model.number="form.fogExploredOpacity" :disable="!form.fogEnabled" />
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Couleur du brouillard</div>
                <div class="field-hint">Teinte masquant les zones non explorées.</div>
                <div class="color-picker-row q-mt-xs" :class="{ 'color-picker-disabled': !form.fogEnabled }">
                  <div class="color-swatch" :style="{ background: form.fogColorHex }" />
                  <span class="color-value">{{ form.fogColorHex }}</span>
                  <q-icon name="mdi-eyedropper" size="18px" class="color-trigger cursor-pointer">
                    <q-popup-proxy v-if="form.fogEnabled" cover transition-show="scale" transition-hide="scale">
                      <q-color v-model="form.fogColorHex" format-model="hex" default-view="palette" />
                    </q-popup-proxy>
                  </q-icon>
                </div>
              </div>

              <div class="form-section">
                <div class="field-label">Résolution (px)</div>
                <div class="field-hint">Précision de la grille. Valeur plus faible = meilleures performances.</div>
                <q-input v-model.number="form.fogResolution" type="number" outlined dense dark color="primary" class="dialog-input q-mt-xs" :disable="!form.fogEnabled">
                  <template #prepend><q-icon name="mdi-grid" color="primary" size="18px" /></template>
                </q-input>
              </div>

              <div class="danger-zone">
                <div class="danger-title">Réinitialiser l'exploration</div>
                <div class="field-hint">Efface l'historique d'exploration de tous les personnages. Irréversible.</div>
                <q-btn no-caps dense icon="mdi-restart" label="Réinitialiser le brouillard" class="btn-danger q-mt-xs" :disable="!form.fogEnabled || !form.id" @click="onResetFog" />
              </div>
            </div>
          </q-tab-panel>

          <!-- MÉTÉO -->
          <q-tab-panel name="weather">
            <div class="panel-content">

              <div class="form-section">
                <div class="field-label">Type de météo</div>
                <div class="field-hint">Effet visuel Pixi.js joué en temps réel sur la carte pour tous les joueurs.</div>
                <q-select
                  v-model="form.weatherType"
                  :options="weatherTypeOptions"
                  emit-value map-options outlined dense dark color="primary"
                  class="dialog-input q-mt-xs"
                >
                  <template #prepend><q-icon name="mdi-weather-partly-cloudy" color="primary" size="18px" /></template>
                </q-select>
              </div>

              <template v-if="form.weatherType !== 'none'">
                <div class="form-section">
                  <div class="field-label">Intensité</div>
                  <div class="field-hint">Contrôle la densité des particules et le volume sonore de base.</div>
                  <div class="slider-row q-mt-xs">
                    <q-slider v-model.number="form.weatherIntensity" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
                    <span class="slider-val">{{ Math.round(form.weatherIntensity * 100) }}%</span>
                  </div>
                </div>

                <div class="form-section">
                  <div class="toggle-row">
                    <div>
                      <div class="field-label">Son météo</div>
                      <div class="field-hint">Joue en boucle un son d'ambiance associé à la météo (3ème couche audio).</div>
                    </div>
                    <q-toggle v-model="form.weatherSoundEnabled" color="primary" />
                  </div>
                </div>

                <div v-if="form.weatherSoundEnabled" class="form-section">
                  <div class="field-label">Volume son météo</div>
                  <div class="field-hint">Volume de base (multiplié par le volume local du joueur).</div>
                  <div class="slider-row q-mt-xs">
                    <q-slider v-model.number="form.weatherSoundVolume" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
                    <span class="slider-val">{{ Math.round(form.weatherSoundVolume * 100) }}%</span>
                  </div>
                </div>
              </template>

              <div v-if="form.weatherType === 'none'" class="weather-empty-state">
                <q-icon name="mdi-weather-sunny" size="36px" class="q-mb-sm" />
                <div>Aucune météo active</div>
                <div class="field-hint q-mt-xs">Sélectionnez un type pour activer les effets visuels et sonores.</div>
              </div>

            </div>
          </q-tab-panel>

        </q-tab-panels>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" :disabled="loading" @click="onDialogCancel">Annuler</button>
        <q-btn label="Enregistrer" icon="mdi-content-save-outline" no-caps class="btn-submit" :loading="loading" @click="submit" />
      </div>
    </div>

    <q-dialog v-model="openMediaExplorer">
      <div style="width: 90rem; max-width: 80vw; background: rgba(14,12,28,0.98); border-radius: 12px; overflow: hidden;">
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
              @select:file="(id) => { selectFile(id); openMediaExplorer = false; }"
            />
          </q-tab-panel>
          <q-tab-panel name="resources" class="q-pa-none">
            <ResourceLibraryBrowser
              @select:file="(id) => { selectFile(id); openMediaExplorer = false; }"
            />
          </q-tab-panel>
        </q-tab-panels>
      </div>
    </q-dialog>

    <q-dialog v-model="openAudioExplorer">
      <div style="width: 90rem; max-width: 80vw; background: rgba(14,12,28,0.98); border-radius: 12px; overflow: hidden;">
        <q-tabs v-model="audioExplorerTab" dense dark align="left" class="picker-tabs">
          <q-tab name="media" icon="mdi-folder-multiple-outline" label="Médias" />
          <q-tab name="resources" icon="mdi-star-outline" label="Ressources" />
        </q-tabs>
        <q-tab-panels v-model="audioExplorerTab" animated dark>
          <q-tab-panel name="media" class="q-pa-none">
            <MediaExplorer
              :modelValue="folders"
              :baseFileUrl="`media/file`"
              :creatFolder="creatingFolder"
              accept="audio/*"
              @refresh="refresh"
              @select:file="selectAudioFile"
            />
          </q-tab-panel>
          <q-tab-panel name="resources" class="q-pa-none">
            <ResourceLibraryBrowser
              accept="audio/*"
              @select:file="selectAudioFile"
            />
          </q-tab-panel>
        </q-tab-panels>
      </div>
    </q-dialog>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import ResourceLibraryBrowser from 'src/components/media/ResourceLibraryBrowser.vue';
import { MediaStore } from 'src/stores/media';
import { api } from 'src/boot/axios';
import dialog from 'src/plugin/dialog';

const props = defineProps<{ stage: Partial<MapStageDto>; idMap?: string; initialTab?: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const tab = ref<'general' | 'lights' | 'ambiance' | 'fog' | 'weather'>(
  (props.initialTab as 'general' | 'lights' | 'ambiance' | 'fog' | 'weather') ?? 'general'
);

const weatherTypeOptions = [
  { label: 'Aucun',                value: 'none',       icon: 'mdi-weather-sunny' },
  { label: 'Pluie légère',         value: 'rain_light', icon: 'mdi-weather-rainy' },
  { label: 'Pluie forte',          value: 'rain_heavy', icon: 'mdi-weather-pouring' },
  { label: 'Orage',                value: 'storm',      icon: 'mdi-weather-lightning-rainy' },
  { label: 'Brouillard',           value: 'fog',        icon: 'mdi-weather-fog' },
  { label: 'Vent',                 value: 'wind',       icon: 'mdi-weather-windy' },
  { label: 'Neige',                value: 'snow',       icon: 'mdi-weather-snowy' },
  { label: 'Blizzard',             value: 'blizzard',   icon: 'mdi-weather-snowy-heavy' },
  { label: 'Tempête de sable',     value: 'sandstorm',  icon: 'mdi-weather-dust' },
  { label: 'Cendres',              value: 'ash',        icon: 'mdi-fire' },
];
const loading = ref(false);
const openMediaExplorer = ref(false);
const openAudioExplorer = ref(false);
const mediaExplorerTab = ref<'media' | 'resources'>('media');
const audioExplorerTab = ref<'media' | 'resources'>('media');

const folders = ref([]);
const creatingFolder = ref({
  entityId: props.idMap || '',
  entityType: 'Map',
  name: null as string | null,
  parentId: null as string | null,
});

const audioSourceOptions = [
  { value: 'none', label: 'Aucun', icon: 'mdi-volume-off' },
  { value: 'file', label: 'Fichier', icon: 'mdi-music-box-outline' },
  { value: 'youtube', label: 'YouTube', icon: 'mdi-youtube' },
] as const;

type AudioSource = 'none' | 'file' | 'youtube';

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
  // Audio
  audioSource: 'none' as AudioSource,
  ambientAudioFileId: undefined as string | undefined,
  ambientAudioYoutubeUrl: undefined as string | undefined,
  ambientAudioLoop: true,
  // Brouillard de guerre
  fogEnabled: false,
  fogExplorationEnabled: true,
  fogUnexploredOpacity: 0.95,
  fogExploredOpacity: 0.6,
  fogColorHex: '#000000',
  fogResolution: 64,
  // Météo
  weatherType: 'none',
  weatherIntensity: 0.5,
  weatherSoundEnabled: true,
  weatherSoundVolume: 0.5,
});

const youtubeVideoId = computed(() => {
  const url = form.value.ambientAudioYoutubeUrl;
  if (!url) return null;
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
});

onMounted(async () => {
  const s = props.stage || {};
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
  // Audio
  form.value.ambientAudioFileId = s.ambientAudioFileId;
  form.value.ambientAudioYoutubeUrl = s.ambientAudioYoutubeUrl;
  form.value.ambientAudioLoop = s.ambientAudioLoop ?? true;
  if (s.ambientAudioFileId) form.value.audioSource = 'file';
  else if (s.ambientAudioYoutubeUrl) form.value.audioSource = 'youtube';
  else form.value.audioSource = 'none';
  // Brouillard de guerre
  form.value.fogEnabled = s.fogEnabled ?? false;
  form.value.fogExplorationEnabled = s.fogExplorationEnabled ?? true;
  form.value.fogUnexploredOpacity = s.fogUnexploredOpacity ?? 0.95;
  form.value.fogExploredOpacity = s.fogExploredOpacity ?? 0.6;
  form.value.fogColorHex = s.fogColorHex ?? '#000000';
  form.value.fogResolution = s.fogResolution ?? 64;
  // Météo
  form.value.weatherType = s.weatherType ?? 'none';
  form.value.weatherIntensity = s.weatherIntensity ?? 0.5;
  form.value.weatherSoundEnabled = s.weatherSoundEnabled ?? true;
  form.value.weatherSoundVolume = s.weatherSoundVolume ?? 0.5;

  if (props.idMap) {
    creatingFolder.value = {
      entityId: props.idMap,
      entityType: 'Map',
      name: null,
      parentId: null,
    };
    await refresh();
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

function selectAudioFile(mediaFileId: string) {
  form.value.ambientAudioFileId = mediaFileId;
  openAudioExplorer.value = false;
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
      ambientAudioFileId: form.value.audioSource === 'file' ? form.value.ambientAudioFileId : undefined,
      ambientAudioYoutubeUrl: form.value.audioSource === 'youtube' ? form.value.ambientAudioYoutubeUrl : undefined,
      ambientAudioLoop: form.value.ambientAudioLoop,
      weatherType: form.value.weatherType,
      weatherIntensity: form.value.weatherIntensity,
      weatherSoundEnabled: form.value.weatherSoundEnabled,
      weatherSoundVolume: form.value.weatherSoundVolume,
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

<style scoped lang="scss">
.stage-config-dialog {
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
  color: #EEF2FF;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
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
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}

.header-info { flex: 1; }

.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.50);
  font-family: 'Inter', sans-serif;
  margin-top: 2px;
}

.dialog-tabs {
  padding: 0 16px;
  background: rgba(99, 102, 241, 0.04);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;

  :deep(.q-tabs__indicator) { background: #6366F1; height: 2px; }
  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.50);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    min-height: 38px;
    padding: 0 12px;
  }
  :deep(.q-tab--active) { color: #A78BFA; }
  :deep(.q-tab:not(.q-tab--active):hover) { color: rgba(165, 180, 252, 0.80); }
  :deep(.q-tab__icon) { font-size: 16px; }
}

.panels-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;

  :deep(.q-tab-panels) { background: transparent; }
  :deep(.q-tab-panel) { padding: 0; background: transparent; }
}

.panel-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

.field-hint {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.45);
  font-family: 'Inter', sans-serif;
  line-height: 1.4;
}

.dialog-input {
  :deep(.q-field__control) { background: rgba(255, 255, 255, 0.05); border-radius: 8px; }
  :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167, 139, 250, 0.20); border-radius: 8px; }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}

/* Toggle row */
.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 10px;

  :deep(.q-toggle__track) { opacity: 0.7; }
}

/* Slider row */
.slider-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.slider-track { flex: 1; }

.slider-input { width: 80px; flex-shrink: 0; }

.slider-val {
  width: 44px;
  flex-shrink: 0;
  text-align: right;
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.70);
  font-variant-numeric: tabular-nums;
}

/* Color picker row */
.color-picker-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 8px;
  transition: border-color 150ms;

  &:hover { border-color: rgba(167, 139, 250, 0.35); }
}

.color-picker-disabled {
  opacity: 0.45;
  pointer-events: none;
}

.color-swatch {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.20);
  flex-shrink: 0;
}

.color-value {
  flex: 1;
  font-size: 13px;
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  color: rgba(165, 180, 252, 0.75);
  text-transform: uppercase;
}

.color-trigger {
  color: rgba(165, 180, 252, 0.50);
  flex-shrink: 0;
  transition: color 150ms;
  &:hover { color: #A78BFA; }
}

/* Image picker */
.image-picker-area {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 8px;
}

.btn-pick-media {
  background: rgba(99, 102, 241, 0.15) !important;
  border: 1px solid rgba(167, 139, 250, 0.25) !important;
  color: #A78BFA !important;
  border-radius: 8px !important;
  &:hover { background: rgba(99, 102, 241, 0.25) !important; border-color: rgba(167, 139, 250, 0.45) !important; }
}

.media-thumb {
  border-radius: 12px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  flex-shrink: 0;
}

.media-empty {
  width: 9rem;
  height: 9rem;
  border-radius: 12px;
  border: 1px dashed rgba(167, 139, 250, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(165, 180, 252, 0.25);
}

/* Danger zone */
.danger-zone {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  background: rgba(239, 68, 68, 0.06);
  border: 1px solid rgba(239, 68, 68, 0.18);
  border-radius: 10px;
}

.danger-title {
  font-size: 13px;
  font-weight: 500;
  color: #F87171;
  font-family: 'Inter', sans-serif;
}

.btn-danger {
  background: rgba(239, 68, 68, 0.12) !important;
  border: 1px solid rgba(239, 68, 68, 0.30) !important;
  color: #F87171 !important;
  border-radius: 8px !important;
  &:hover:not([disabled]) { background: rgba(239, 68, 68, 0.22) !important; border-color: rgba(239, 68, 68, 0.50) !important; }
}

/* Ambiance section separators */
.ambiance-section-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.40);
  font-family: 'Inter', sans-serif;
}

.ambiance-section-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
  margin: 4px 0;
}

/* Audio source pills */
.audio-source-pills {
  display: flex;
  gap: 8px;
}

.audio-pill {
  display: flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 20px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(165, 180, 252, 0.55);
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  transition: all 150ms;

  &:hover { border-color: rgba(167, 139, 250, 0.40); color: rgba(165, 180, 252, 0.85); }

  &--active {
    border-color: rgba(99, 102, 241, 0.60);
    background: rgba(99, 102, 241, 0.15);
    color: #A78BFA;
  }
}

.audio-selected-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(99, 102, 241, 0.25);
  border-radius: 8px;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.80);
  font-family: 'Inter', sans-serif;
}

.audio-selected-name {
  flex: 1;
  font-size: 12px;
}

.audio-empty {
  width: 80px;
  height: 44px;
  border-radius: 8px;
  border: 1px dashed rgba(167, 139, 250, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(165, 180, 252, 0.25);
}

.youtube-preview {
  display: flex;
  align-items: center;
  gap: 12px;
}

.youtube-thumb {
  width: 120px;
  height: 68px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  flex-shrink: 0;
}

.youtube-id {
  font-size: 12px;
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  color: rgba(165, 180, 252, 0.55);
}

/* Weather empty state */
.weather-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  color: rgba(165, 180, 252, 0.30);
  font-size: 14px;
  font-family: 'Inter', sans-serif;
  text-align: center;
}

/* Footer */
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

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
  &:hover { color: rgba(165, 180, 252, 0.90); background: rgba(255, 255, 255, 0.05); }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  &:hover:not([disabled]) { box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important; transform: translateY(-1px); }
}
</style>
