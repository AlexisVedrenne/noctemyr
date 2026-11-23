<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="export-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-map-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">{{ $t('map.exportDialog.title') }}</div>
          <div class="header-subtitle">{{ campaign.currentCampaign?.name }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" class="close-btn" :aria-label="$t('common.close')" @click="close" />
      </div>

      <div class="dialog-tabs">
        <q-tabs v-model="tab" dense @update:model-value="error = ''" align="left" active-color="primary" indicator-color="primary" no-caps>
          <q-tab name="export" icon="mdi-export" :label="$t('map.exportDialog.tabExport')" />
          <q-tab name="import" icon="mdi-import" :label="$t('map.exportDialog.tabImport')" />
        </q-tabs>
      </div>

      <div class="dialog-body">
        <q-tab-panels v-model="tab" animated>

          <!-- ── Export ── -->
          <q-tab-panel name="export">
            <div class="section-hint">
              {{ $t('map.exportDialog.exportHint') }}
            </div>

            <div class="map-list">
              <label
                v-for="m in mapStore.maps"
                :key="m.id"
                class="map-row"
                :class="{ 'map-row--selected': selectedMapIds.includes(m.id) }"
              >
                <q-checkbox
                  :model-value="selectedMapIds.includes(m.id)"
                  color="primary"
                  dark
                  dense
                  @update:model-value="toggleMap(m.id)"
                />
                <div class="map-thumb-small">
                  <q-img
                    v-if="m.stages?.[0]?.mediaFileId"
                    :src="mediaUrl(m.stages[0].mediaFileId, true)"
                    ratio="1"
                    class="thumb-img"
                  />
                  <q-icon v-else name="mdi-map" size="14px" class="thumb-icon" />
                </div>
                <div class="map-name">{{ m.name }}</div>
                <div class="map-stages">{{ $t('map.exportDialog.stageCount', m.stages?.length ?? 0) }}</div>
              </label>

              <div v-if="!mapStore.maps.length" class="empty-hint">{{ $t('map.exportDialog.noMaps') }}</div>
            </div>

            <div class="select-row">
              <button class="link-btn" @click="selectAll">{{ $t('map.exportDialog.selectAll') }}</button>
              <span class="sep">·</span>
              <button class="link-btn" @click="selectNone">{{ $t('map.exportDialog.selectNone') }}</button>
              <span class="count">{{ selectedMapIds.length }} / {{ mapStore.maps.length }}</span>
            </div>

            <div v-if="error" class="dialog-error" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="16px" />
              <span>{{ error }}</span>
            </div>

            <div class="actions">
              <button class="btn-cancel" @click="onDialogCancel">{{ $t('map.exportDialog.cancel') }}</button>
              <button
                class="btn-submit"
                :disabled="selectedMapIds.length === 0 || exportLoading"
                @click="doExport"
              >
                <q-spinner v-if="exportLoading" size="14px" />
                <q-icon v-else name="mdi-download" size="16px" />
                {{ $t('map.exportDialog.tabExport') }}
              </button>
            </div>
          </q-tab-panel>

          <!-- ── Import ── -->
          <q-tab-panel name="import">
            <div class="section-hint" v-html="$t('map.exportDialog.importHint')" />

            <div class="dropzone" :class="{ 'dropzone--over': dragOver }"
              @dragenter.prevent="dragOver = true"
              @dragleave="dragOver = false"
              @dragover.prevent
              @drop.prevent="onDrop"
              @click="fileInput?.click()"
            >
              <q-icon name="mdi-file-import-outline" size="32px" class="drop-icon" />
              <div class="drop-label">{{ $t('map.exportDialog.dropLabel') }}</div>
              <div v-if="importFile" class="drop-file">{{ importFile.name }}</div>
            </div>
            <input ref="fileInput" type="file" accept=".zip" class="hidden-input" @change="onFileChange" />

            <!-- Result -->
            <div v-if="importResult" class="import-result">
              <div class="result-row"><q-icon name="mdi-map-outline" size="14px" /> {{ $t('map.exportDialog.resultMaps', importResult.mapsImported) }}</div>
              <div class="result-row"><q-icon name="mdi-layers-outline" size="14px" /> {{ $t('map.exportDialog.resultStages', importResult.stagesImported) }}</div>
              <div class="result-row"><q-icon name="mdi-wall" size="14px" /> {{ $t('map.exportDialog.resultWalls', importResult.wallsImported) }}</div>
              <div class="result-row"><q-icon name="mdi-lightbulb-outline" size="14px" /> {{ $t('map.exportDialog.resultLights', importResult.lightsImported) }}</div>
              <div class="result-row"><q-icon name="mdi-image-outline" size="14px" /> {{ $t('map.exportDialog.resultMedia', importResult.mediaFilesImported) }}</div>
              <div v-for="w in importResult.warnings" :key="w" class="result-warning">
                <q-icon name="mdi-alert-outline" size="13px" /> {{ w }}
              </div>
            </div>

            <div v-if="error" class="dialog-error" role="alert">
              <q-icon name="mdi-alert-circle-outline" size="16px" />
              <span>{{ error }}</span>
            </div>

            <div class="actions">
              <button class="btn-cancel" @click="close">{{ importResult ? $t('map.exportDialog.close') : $t('map.exportDialog.cancel') }}</button>
              <button
                v-if="!importResult"
                class="btn-submit"
                :disabled="!importFile || importLoading"
                @click="doImport"
              >
                <q-spinner v-if="importLoading" size="14px" />
                <q-icon v-else name="mdi-upload" size="16px" />
                {{ $t('map.exportDialog.tabImport') }}
              </button>
            </div>
          </q-tab-panel>

        </q-tab-panels>
      </div>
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
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import type { MapImportResultDto } from 'src/interfaces/api/map/mapImportResultDto';
import { mediaUrl } from 'src/utils/mediaUrl';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const { t } = useI18n();
const mapStore = MapStore();
const campaign = CampaignStore();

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
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0 0;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
}

.export-dialog {
  position: relative;
  width: 520px;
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
  width: 30px; height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex; align-items: center; justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}
.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  flex: 1;
}
.close-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
}
.header-subtitle { font-size: 11px; color: rgba(165, 180, 252, 0.55); margin-top: 1px; }

.dialog-tabs {
  border-bottom: 1px solid rgba(99, 102, 241, 0.18);
  padding: 0 16px;
  flex-shrink: 0;
  background: rgba(99, 102, 241, 0.04);

  :deep(.q-tab) { color: rgba(165, 180, 252, 0.55); font-size: 13px; min-height: 40px; }
  :deep(.q-tab--active) { color: #A78BFA; }
  :deep(.q-tabs__content) { gap: 4px; }
}

.dialog-body {
  flex: 1;
  overflow-y: auto;
  max-height: 480px;
}

:deep(.q-tab-panel) {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.section-hint {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.55);
  line-height: 1.5;
}

/* Map list */
.map-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.map-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms;
  border: 1px solid transparent;
}
.map-row:hover { background: rgba(255,255,255,0.04); }
.map-row--selected { border-color: rgba(99,102,241,0.35); background: rgba(99,102,241,0.07); }

.map-thumb-small {
  width: 24px; height: 24px;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
  background: rgba(255,255,255,0.06);
  display: flex; align-items: center; justify-content: center;
}
.thumb-img { width: 100%; height: 100%; object-fit: cover; }
.thumb-icon { color: rgba(165, 180, 252, 0.4); }

.map-name { flex: 1; font-size: 13px; color: #EEF2FF; }
.map-stages { font-size: 11px; color: rgba(165,180,252,0.45); flex-shrink: 0; }

.empty-hint { font-size: 12px; color: rgba(165,180,252,0.4); text-align: center; padding: 12px 0; }

.select-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.link-btn {
  background: none; border: none; cursor: pointer;
  color: rgba(139, 92, 246, 0.75); font-size: 12px;
  padding: 0; transition: color 120ms;
}
.link-btn:hover { color: #A78BFA; }
.sep { color: rgba(165,180,252,0.3); }
.count { margin-left: auto; color: rgba(165,180,252,0.45); }

/* Dropzone */
.dropzone {
  border: 2px dashed rgba(99,102,241,0.3);
  border-radius: 10px;
  padding: 28px 20px;
  text-align: center;
  cursor: pointer;
  transition: border-color 150ms, background 150ms;
}
.dropzone:hover, .dropzone--over {
  border-color: rgba(99,102,241,0.65);
  background: rgba(99,102,241,0.06);
}
.drop-icon { color: rgba(139,92,246,0.5); margin-bottom: 8px; }
.drop-label { font-size: 13px; color: rgba(165,180,252,0.6); }
.drop-file { font-size: 12px; color: #A78BFA; margin-top: 6px; font-weight: 500; }
.hidden-input { display: none; }

/* Import result */
.import-result {
  background: rgba(16,185,129,0.07);
  border: 1px solid rgba(16,185,129,0.2);
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.result-row {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px; color: rgba(165,180,252,0.75);
}
.result-warning {
  display: flex; align-items: flex-start; gap: 6px;
  font-size: 11px; color: #fbbf24; margin-top: 4px;
}

/* Actions */
.actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 6px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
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
}
.btn-cancel:hover { color: rgba(165, 180, 252, 0.90); background: rgba(255,255,255,0.05); }
.btn-submit {
  display: flex; align-items: center; gap: 6px;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  border: none;
  border-radius: 8px !important;
  padding: 6px 20px !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  transition: box-shadow 150ms, transform 150ms;
}
.btn-submit:not(:disabled):hover {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}
.btn-submit:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
