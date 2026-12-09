<template>
  <q-dialog v-model="open" transition-show="fade" transition-hide="fade">
    <div class="pin-viewer-card">
      <div class="header-bar" />

      <!-- Header -->
      <div class="viewer-header">
        <div class="viewer-header-left">
          <div class="viewer-type-badge" :class="typeBadgeClass">
            <q-icon :name="typeIcon" size="11px" />
            {{ typeLabel }}
          </div>
          <h2 class="viewer-title">{{ pin?.title || $t('game.mapPinViewer.noTitle') }}</h2>
        </div>
        <q-btn flat round dense icon="close" class="viewer-close-btn" v-close-popup />
      </div>

      <!-- Image -->
      <template v-if="pin?.type === 'Image' && pin.mediaFileId">
        <div class="viewer-image-wrap">
          <img
            :src="mediaUrl(pin.mediaFileId)"
            class="viewer-image"
            alt=""
          />
        </div>
      </template>

      <!-- PDF -->
      <template v-else-if="pin?.type === 'PDF' && pin.mediaFileId">
        <div class="viewer-pdf-wrap">
          <iframe
            :src="mediaUrl(pin.mediaFileId)"
            class="viewer-pdf"
            title="PDF"
          />
        </div>
      </template>

      <!-- Texte riche HTML -->
      <template v-else-if="pin?.content">
        <div class="viewer-content">
          <div class="tiptap-render" v-html="sanitize(pin.content ?? '')" />
        </div>
      </template>

      <template v-else>
        <div class="viewer-empty">
          <q-icon name="article" size="28px" style="color: rgba(165,180,252,0.25)" />
          <span>{{ $t('game.mapPinViewer.emptyContent') }}</span>
        </div>
      </template>

      <!-- Loot footer -->
      <div v-if="pin?.isPickupable && lootTargets.length > 0" class="viewer-loot-footer">
        <q-btn
          no-caps
          icon="mdi-bag-personal-outline"
          :label="$t('game.mapPinViewer.lootBtn')"
          size="sm"
          class="btn-loot"
          :loading="looting"
          @click="onPickup"
        />
      </div>
    </div>
  </q-dialog>

  <!-- Character select dialog -->
  <q-dialog v-model="pickCharDialogOpen">
    <div class="sub-dialog">
      <div class="header-bar" />
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-bag-personal-outline" size="16px" color="primary" />
        </div>
        <div class="header-title">{{ $t('game.mapPinViewer.pickupTitle', { name: pin?.title || $t('game.mapPinViewer.pickupTitleFallback') }) }}</div>
        <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="pickCharDialogOpen = false" />
      </div>
      <div class="dialog-body">
        <q-select
          v-model="pickCharId"
          :options="lootTargets"
          :label="$t('game.mapPinViewer.characterLabel')"
          outlined dense dark color="primary"
          option-label="name"
          option-value="id"
          emit-value map-options
          class="dialog-input"
        />
      </div>
      <div class="dialog-footer">
        <button class="btn-cancel" @click="pickCharDialogOpen = false">{{ $t('common.cancel') }}</button>
        <q-btn
          class="btn-submit" no-caps :label="$t('game.mapPinViewer.lootBtn')"
          :disable="!pickCharId"
          :loading="looting"
          @click="submitPickup"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { InventoryStore, inventoryRef } from 'src/stores/inventory';
import { TokenStore } from 'src/stores/token';
import { MapPinStore } from 'src/stores/mapPin';
import { useSanitize } from 'src/composables/useSanitize';

const { t } = useI18n();
const { sanitize } = useSanitize();

const open = defineModel<boolean>({ default: false });

const props = defineProps<{
  pin: MapPinDto | null;
  isMJ?: boolean;
  currentUserId?: string | null;
  campaignCharacters?: CharacterDto[];
  selectedCharacterId?: string | null;
}>();

const inventoryStore = InventoryStore();
const pinStore = MapPinStore();
const tokenStore = TokenStore();

const lootTargets = computed<CharacterDto[]>(() => {
  if (!props.campaignCharacters?.length) return [];
  if (props.isMJ) return props.campaignCharacters;
  return props.campaignCharacters.filter((c) => c.owner?.id === props.currentUserId);
});

const looting = ref(false);
const pickCharDialogOpen = ref(false);
const pickCharId = ref<string>('');

function onPickup() {
  if (!props.pin) return;
  const selId = props.selectedCharacterId;
  if (selId && lootTargets.value.some((c) => c.id === selId)) {
    void doPickup(selId);
    return;
  }
  if (lootTargets.value.length === 1) {
    void doPickup(lootTargets.value[0]!.id);
  } else {
    pickCharId.value = lootTargets.value[0]?.id ?? '';
    pickCharDialogOpen.value = true;
  }
}

async function submitPickup() {
  if (!pickCharId.value) return;
  await doPickup(pickCharId.value);
  pickCharDialogOpen.value = false;
}

async function doPickup(characterId: string) {
  if (!props.pin || looting.value) return;
  looting.value = true;
  try {
    // Into the picker's token (the selected one, else one on this level) when tokens keep their own bag.
    const stageTokens = tokenStore.getTokensByStage(props.pin.mapStageId).filter((tk) => tk.character?.id === characterId);
    const token = stageTokens.find((tk) => tk.id === tokenStore.selected.tokenId) ?? stageTokens[0] ?? null;
    const character = token?.character ?? props.campaignCharacters?.find((c) => c.id === characterId) ?? { id: characterId };
    await inventoryStore.pickupPin(inventoryRef(character, token), props.pin.id);
    pinStore.removePin(props.pin.mapStageId, props.pin.id);
    open.value = false;
  } finally {
    looting.value = false;
  }
}

const typeIcon = computed(() => {
  if (props.pin?.type === 'PDF') return 'picture_as_pdf';
  if (props.pin?.type === 'Image') return 'image';
  return 'article';
});
const typeLabel = computed(() => {
  if (props.pin?.type === 'PDF') return 'PDF';
  if (props.pin?.type === 'Image') return 'Image';
  return t('game.mapPinViewer.typeDocument');
});
const typeBadgeClass = computed(() => {
  if (props.pin?.type === 'PDF') return 'badge--pdf';
  if (props.pin?.type === 'Image') return 'badge--image';
  return 'badge--text';
});
</script>

<style scoped>
/* ═══ Conteneur principal — DA dark glass ═══ */
.pin-viewer-card {
  width: 600px;
  max-width: 96vw;
  max-height: 88vh;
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

/* ═══ Gradient bar signature ═══ */
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

/* ═══ Header ═══ */
.viewer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px 14px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.viewer-header-left {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.viewer-type-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 2px 8px;
  border-radius: 4px;
  width: fit-content;
}

.badge--image {
  background: rgba(245, 158, 11, 0.12);
  color: #FBBF24;
  border: 1px solid rgba(245, 158, 11, 0.28);
}

.badge--text {
  background: rgba(99, 102, 241, 0.14);
  color: #A78BFA;
  border: 1px solid rgba(167, 139, 250, 0.28);
}

.badge--pdf {
  background: rgba(239, 68, 68, 0.10);
  color: #F87171;
  border: 1px solid rgba(239, 68, 68, 0.25);
}

.viewer-title {
  font-family: 'Gloock', serif;
  font-size: 18px;
  font-weight: 400;
  color: #EEF2FF;
  margin: 0;
  line-height: 1.3;
}

.viewer-close-btn {
  flex-shrink: 0;
  margin-top: 2px;
  color: rgba(165, 180, 252, 0.45) !important;
}
.viewer-close-btn:hover {
  color: rgba(165, 180, 252, 0.90) !important;
}

/* ═══ Image ═══ */
.viewer-image-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  justify-content: center;
  background: rgba(0, 0, 0, 0.18);
}

.viewer-image {
  max-width: 100%;
  max-height: 56vh;
  object-fit: contain;
  border-radius: 8px;
  border: 1px solid rgba(99, 102, 241, 0.18);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.50);
}

/* ═══ Texte riche ═══ */
.viewer-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px 24px;
}

.tiptap-render {
  color: #C7D2FE;
  font-size: 14px;
  line-height: 1.7;
  font-family: 'Inter', sans-serif;
}
.tiptap-render p { margin: 0 0 10px 0; }
.tiptap-render h1 {
  font-family: 'Gloock', serif;
  font-size: 1.4em;
  font-weight: 400;
  color: #EEF2FF;
  margin: 16px 0 8px;
}
.tiptap-render h2 {
  font-family: 'Gloock', serif;
  font-size: 1.15em;
  font-weight: 400;
  color: #E0E7FF;
  margin: 14px 0 6px;
}
.tiptap-render ul,
.tiptap-render ol { padding-left: 20px; margin: 0 0 10px; }
.tiptap-render li { margin-bottom: 4px; }
.tiptap-render blockquote {
  border-left: 3px solid rgba(99, 102, 241, 0.45);
  padding-left: 14px;
  color: rgba(165, 180, 252, 0.65);
  margin: 10px 0;
  font-style: italic;
}
.tiptap-render hr {
  border: none;
  border-top: 1px solid rgba(167, 139, 250, 0.15);
  margin: 16px 0;
}
.tiptap-render strong { color: #EEF2FF; font-weight: 600; }
.tiptap-render em { color: rgba(165, 180, 252, 0.65); }

/* ═══ PDF ═══ */
.viewer-pdf-wrap {
  flex: 1;
  background: rgba(0, 0, 0, 0.18);
  display: flex;
}

.viewer-pdf {
  width: 100%;
  height: 62vh;
  border: none;
}

/* ═══ Vide ═══ */
.viewer-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 20px;
  color: rgba(165, 180, 252, 0.35);
  font-size: 13px;
}

/* ═══ Loot footer ═══ */
.viewer-loot-footer {
  display: flex;
  justify-content: flex-end;
  padding: 10px 16px 14px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.btn-loot {
  background: rgba(245, 158, 11, 0.14) !important;
  color: #FBBF24 !important;
  border: 1px solid rgba(245, 158, 11, 0.30) !important;
  border-radius: 8px !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  transition: background 150ms, box-shadow 150ms !important;
}
.btn-loot:hover {
  background: rgba(245, 158, 11, 0.22) !important;
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.12) !important;
}

/* ═══ Sub-dialog (character picker) ═══ */
.sub-dialog {
  width: 380px;
  max-width: 95vw;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.90);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 16px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06);
  overflow: hidden;
  color: #EEF2FF;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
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
  flex-shrink: 0;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 0.95rem;
  color: #EEF2FF;
  line-height: 1.3;
}

.dialog-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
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
}
.btn-cancel:hover {
  color: rgba(165, 180, 252, 0.90);
  background: rgba(255, 255, 255, 0.05);
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}

/* ═══ q-select dark override ═══ */
.dialog-input :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
}
.dialog-input :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(167, 139, 250, 0.20);
  border-radius: 8px;
}
.dialog-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: rgba(99, 102, 241, 0.55);
  border-radius: 8px;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}
.dialog-input :deep(.q-field__label) {
  color: rgba(165, 180, 252, 0.55);
  font-family: 'Inter', sans-serif;
}
.dialog-input :deep(.q-field__native),
.dialog-input :deep(.q-field__input) {
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
}
.dialog-input :deep(.q-select__dropdown-icon) {
  color: rgba(165, 180, 252, 0.45);
}
</style>
