<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog map-export" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="$t('map.exportDialog.title')"
        :subtitle="campaign.currentCampaign?.name ?? null"
        icon="mdi-swap-vertical"
        :title-id="titleId"
        @close="close"
      />

      <q-tabs v-model="tab" dense align="left" no-caps class="me-tabs" @update:model-value="error = ''">
        <q-tab name="export" icon="mdi-export" :label="$t('map.exportDialog.tabExport')" />
        <q-tab name="import" icon="mdi-import" :label="$t('map.exportDialog.tabImport')" />
      </q-tabs>

      <!-- Export: the chosen maps, with their levels, walls, lights, portals and images, in a .zip -->
      <template v-if="tab === 'export'">
        <div class="seuil-dialog-body">
          <p class="seuil-dialog-hint">{{ $t('map.exportDialog.exportHint') }}</p>
          <div class="me-select">
            <button type="button" class="me-link" @click="selectAll">{{ $t('map.exportDialog.selectAll') }}</button>
            <span aria-hidden="true">·</span>
            <button type="button" class="me-link" @click="selectNone">{{ $t('map.exportDialog.selectNone') }}</button>
            <span class="me-count">{{ selectedMapIds.length }} / {{ mapStore.maps.length }}</span>
          </div>
          <ul class="me-list">
            <li v-for="m in mapStore.maps" :key="m.id">
              <label class="me-row" :class="{ 'me-row--on': selectedMapIds.includes(m.id) }">
                <q-checkbox dense :model-value="selectedMapIds.includes(m.id)" :aria-label="m.name" @update:model-value="toggleMap(m.id)" />
                <span class="me-thumb">
                  <img v-if="m.stages?.[0]?.mediaFileId" :src="mediaUrl(m.stages[0].mediaFileId, true)" alt="" />
                  <q-icon v-else name="mdi-map-outline" size="16px" />
                </span>
                <span class="me-name">{{ m.name }}</span>
                <span class="me-meta">{{ $t('map.exportDialog.stageCount', m.stages?.length ?? 0) }}</span>
              </label>
            </li>
            <li v-if="!mapStore.maps.length" class="me-empty">{{ $t('map.exportDialog.noMaps') }}</li>
          </ul>
          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('map.exportDialog.cancel')" @click="onDialogCancel" />
          <q-btn
            unelevated no-caps class="seuil-dialog-ok" icon="mdi-download"
            :label="$t('map.exportDialog.tabExport')"
            :disable="selectedMapIds.length === 0 || exportLoading" :loading="exportLoading"
            @click="doExport"
          />
        </div>
      </template>

      <!-- Import: a .zip exported from Noctaris, recreated in this campaign -->
      <template v-else>
        <div class="seuil-dialog-body">
          <p class="seuil-dialog-hint" v-html="$t('map.exportDialog.importHint')" />
          <button
            type="button"
            class="me-drop"
            :class="{ 'me-drop--over': dragOver, 'me-drop--file': importFile }"
            @dragenter.prevent="dragOver = true"
            @dragleave="dragOver = false"
            @dragover.prevent
            @drop.prevent="onDrop"
            @click="fileInput?.click()"
          >
            <q-icon :name="importFile ? 'mdi-zip-box-outline' : 'mdi-file-import-outline'" size="32px" />
            <span class="me-drop-label">{{ importFile ? importFile.name : $t('map.exportDialog.dropLabel') }}</span>
          </button>
          <input ref="fileInput" type="file" accept=".zip" class="me-hidden" @change="onFileChange" />

          <section v-if="importResult" class="seuil-dialog-section me-result" role="status">
            <div><q-icon name="mdi-map-outline" size="16px" /> {{ $t('map.exportDialog.resultMaps', importResult.mapsImported) }}</div>
            <div><q-icon name="mdi-layers-outline" size="16px" /> {{ $t('map.exportDialog.resultStages', importResult.stagesImported) }}</div>
            <div><q-icon name="mdi-wall" size="16px" /> {{ $t('map.exportDialog.resultWalls', importResult.wallsImported) }}</div>
            <div v-if="importResult.roofsImported"><q-icon name="mdi-home-roof" size="16px" /> {{ $t('map.exportDialog.resultRoofs', importResult.roofsImported) }}</div>
            <div><q-icon name="mdi-lightbulb-outline" size="16px" /> {{ $t('map.exportDialog.resultLights', importResult.lightsImported) }}</div>
            <div><q-icon name="mdi-image-outline" size="16px" /> {{ $t('map.exportDialog.resultMedia', importResult.mediaFilesImported) }}</div>
            <div v-for="w in importResult.warnings" :key="w" class="me-warning">
              <q-icon name="mdi-alert-outline" size="16px" /> {{ w }}
            </div>
          </section>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="importResult ? $t('map.exportDialog.close') : $t('map.exportDialog.cancel')" @click="close" />
          <q-btn
            v-if="!importResult"
            unelevated no-caps class="seuil-dialog-ok" icon="mdi-upload"
            :label="$t('map.exportDialog.tabImport')"
            :disable="!importFile || importLoading" :loading="importLoading"
            @click="doImport"
          />
        </div>
      </template>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { exportMaps, importMaps, mapExportErrorMessage } from 'src/api/mapExportApi';
import { archiveFits } from 'src/api/storageApi';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import type { MapImportResultDto } from 'src/interfaces/api/map/mapImportResultDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const { t } = useI18n();
const mapStore = MapStore();
const campaign = CampaignStore();

const titleId = `map-export-${Math.random().toString(36).slice(2, 8)}`;
const tab = ref<'export' | 'import'>('export');
const error = ref('');

/** After an import the maps changed: OK so the caller refreshes; otherwise a plain cancel. */
function close() {
  if (importResult.value) onDialogOK();
  else onDialogCancel();
}
useEscapeToCancel(() => { if (!exportLoading.value && !importLoading.value) close(); });

// Export
const selectedMapIds = ref<string[]>(mapStore.maps.map((m) => m.id));
const exportLoading = ref(false);

function toggleMap(id: string) {
  const idx = selectedMapIds.value.indexOf(id);
  if (idx === -1) selectedMapIds.value.push(id);
  else selectedMapIds.value.splice(idx, 1);
}
function selectAll() { selectedMapIds.value = mapStore.maps.map((m) => m.id); }
function selectNone() { selectedMapIds.value = []; }

async function doExport() {
  if (!campaign.currentCampaignId) return;
  exportLoading.value = true;
  error.value = '';
  try {
    await exportMaps(campaign.currentCampaignId, selectedMapIds.value);
  } catch (e) {
    error.value = await mapExportErrorMessage(e);
  } finally {
    exportLoading.value = false;
  }
}

// Import
const fileInput = ref<HTMLInputElement | null>(null);
const importFile = ref<File | null>(null);
const importLoading = ref(false);
const importResult = ref<MapImportResultDto | null>(null);
const dragOver = ref(false);

function pickFile(file: File | undefined) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.zip')) {
    error.value = t('map.exportDialog.notZip');
    return;
  }
  error.value = '';
  importResult.value = null;
  importFile.value = file;
}
function onFileChange(e: Event) {
  pickFile((e.target as HTMLInputElement).files?.[0]);
}
function onDrop(e: DragEvent) {
  dragOver.value = false;
  pickFile(e.dataTransfer?.files?.[0]);
}

async function doImport() {
  if (!campaign.currentCampaignId || !importFile.value) return;
  importLoading.value = true;
  error.value = '';
  try {
    if (!(await archiveFits(importFile.value))) {
      error.value = t('storage.archiveTooBig');
      return;
    }
    // The result (counts, warnings such as skipped portals) stays on screen until "Close".
    importResult.value = await importMaps(campaign.currentCampaignId, importFile.value);
    await mapStore.fetchAll(campaign.currentCampaignId);
  } catch (e) {
    error.value = await mapExportErrorMessage(e);
  } finally {
    importLoading.value = false;
  }
}
</script>

<style scoped>
.map-export { width: 520px; }
.me-tabs { padding: 0 12px; flex-shrink: 0; }
.me-select { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--sd-ink-muted); }
.me-link { padding: 0; border: 0; background: none; color: var(--sd-gold); font: inherit; cursor: pointer; }
.me-link:hover { text-decoration: underline; }
.me-count { margin-left: auto; font-variant-numeric: tabular-nums; }
.me-list { display: flex; flex-direction: column; gap: 2px; max-height: 320px; overflow-y: auto; margin: 0; padding: 6px 0 0; list-style: none; border-top: 1px solid var(--sd-line-soft); }
.me-row { display: flex; align-items: center; gap: 10px; padding: 6px 8px; border-radius: 4px; cursor: pointer; transition: background 0.12s; }
.me-row:hover { background: rgba(16, 33, 74, 0.7); }
.me-row--on { background: rgba(253, 200, 0, 0.06); }
.me-thumb { width: 48px; height: 30px; flex-shrink: 0; display: grid; place-items: center; overflow: hidden; border: 1px solid var(--sd-line-soft); border-radius: 4px; background: #04080F; color: var(--sd-ink-muted); }
.me-thumb img { width: 100%; height: 100%; object-fit: cover; }
.me-name { flex: 1; min-width: 0; color: var(--sd-ink); font-size: 0.875rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.me-meta { flex-shrink: 0; font-size: 0.75rem; color: var(--sd-ink-muted); }
.me-empty { padding: 16px 8px; text-align: center; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.me-drop {
  width: 100%;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  border: 1px dashed var(--sd-gold-line);
  border-radius: 8px;
  background: rgba(4, 8, 15, 0.45);
  color: var(--sd-gold);
  font: inherit;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s;
}
.me-drop:hover, .me-drop--over { background: rgba(253, 200, 0, 0.06); border-color: var(--sd-gold); }
.me-drop:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.me-drop-label { font-size: 0.875rem; color: var(--sd-ink); overflow-wrap: anywhere; }
.me-drop--file .me-drop-label { font-family: var(--sd-display); font-size: 1.05rem; }
.me-hidden { display: none; }
.me-result { display: flex; flex-direction: column; gap: 6px; font-size: 0.8125rem; color: var(--sd-ink); }
.me-result .q-icon { color: var(--sd-gold); }
.me-warning { color: #FBBF24; }
.me-warning .q-icon { color: #FBBF24; }
:deep(code) { padding: 0 4px; border-radius: 3px; background: rgba(4, 8, 15, 0.6); color: var(--sd-gold); }
</style>
