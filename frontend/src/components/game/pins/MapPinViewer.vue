<template>
  <q-dialog v-model="open" transition-show="fade" transition-hide="fade">
    <div
      class="seuil-dialog pin-viewer"
      :class="{ 'seuil-dialog--wide': pin?.type === 'Image' || pin?.type === 'PDF' }"
      role="dialog"
      :aria-labelledby="titleId"
    >
      <SeuilDialogHead
        :title="pin?.title || $t('game.mapPinViewer.noTitle')"
        :subtitle="typeLabel"
        :icon="typeIcon"
        :title-id="titleId"
        @close="open = false"
      />

      <!-- Image -->
      <div v-if="pin?.type === 'Image' && pin.mediaFileId" class="pv-media">
        <img :src="mediaUrl(pin.mediaFileId)" class="pv-image" :alt="pin.title || ''" />
      </div>

      <!-- PDF -->
      <div v-else-if="pin?.type === 'PDF' && pin.mediaFileId" class="pv-media pv-media--pdf">
        <iframe :src="mediaUrl(pin.mediaFileId)" class="pv-pdf" :title="pin.title || 'PDF'" />
      </div>

      <!-- Rich text -->
      <div v-else-if="pin?.content" class="seuil-dialog-body">
        <div class="pv-text" v-html="sanitize(pin.content ?? '')" />
      </div>

      <div v-else class="seuil-dialog-body pv-empty">
        <q-icon name="mdi-text-box-remove-outline" size="28px" aria-hidden="true" />
        <span>{{ $t('game.mapPinViewer.emptyContent') }}</span>
      </div>

      <!-- Loot -->
      <div v-if="pin?.isPickupable && lootTargets.length > 0" class="seuil-dialog-foot">
        <q-btn
          unelevated no-caps
          icon="mdi-bag-personal-outline"
          :label="$t('game.mapPinViewer.lootBtn')"
          class="seuil-dialog-ok"
          :loading="looting"
          @click="onPickup"
        />
      </div>
    </div>
  </q-dialog>

  <!-- Who picks it up (several characters) -->
  <q-dialog v-model="pickCharDialogOpen">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId + '-pick'">
      <SeuilDialogHead
        :title="$t('game.mapPinViewer.pickupTitle', { name: pin?.title || $t('game.mapPinViewer.pickupTitleFallback') })"
        icon="mdi-bag-personal-outline"
        :title-id="titleId + '-pick'"
        @close="pickCharDialogOpen = false"
      />
      <div class="seuil-dialog-body">
        <q-select
          v-model="pickCharId"
          :options="lootTargets"
          :label="$t('game.mapPinViewer.characterLabel')"
          outlined dense stack-label
          option-label="name"
          option-value="id"
          emit-value map-options
          popup-content-class="sg-pop"
        />
      </div>
      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="pickCharDialogOpen = false" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          icon="mdi-bag-personal-outline"
          :label="$t('game.mapPinViewer.lootBtn')"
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
import { useSanitize } from 'src/composables/ui/useSanitize';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const { t } = useI18n();
const { sanitize } = useSanitize();

const open = defineModel<boolean>({ default: false });
const titleId = `pv-${Math.random().toString(36).slice(2, 8)}`;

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
    // Refused (someone was faster, too far, ...): the pin stays on the map, the store said why.
    const item = await inventoryStore.pickupPin(inventoryRef(character, token), props.pin.id);
    if (!item) return;
    pinStore.removePin(props.pin.mapStageId, props.pin.id);
    open.value = false;
  } finally {
    looting.value = false;
  }
}

const typeIcon = computed(() => {
  if (props.pin?.type === 'PDF') return 'mdi-file-pdf-box';
  if (props.pin?.type === 'Image') return 'mdi-image-outline';
  return 'mdi-text-box-outline';
});
const typeLabel = computed(() => {
  if (props.pin?.type === 'PDF') return 'PDF';
  if (props.pin?.type === 'Image') return t('game.mapPinEditor.typeImage');
  return t('game.mapPinViewer.typeDocument');
});
</script>

<style scoped lang="scss">
.pv-media {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  justify-content: center;
  padding: 16px;
  background: #04080F;
}
.pv-image {
  max-width: 100%;
  max-height: 64vh;
  object-fit: contain;
  border-radius: 4px;
  border: 1px solid var(--sd-line-soft);
}
.pv-media--pdf { padding: 0; }
.pv-pdf { width: 100%; height: 68vh; border: 0; }

/* Text written in the editor (v-html: :deep) */
.pv-text {
  font-family: var(--sd-mono);
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--sd-ink);

  :deep(p) { margin: 0 0 10px; }
  :deep(p:last-child) { margin-bottom: 0; }
  :deep(h1), :deep(h2), :deep(h3) { font-family: var(--sd-display); font-weight: 400; color: var(--sd-gold); margin: 16px 0 8px; line-height: 1.2; }
  :deep(h1) { font-size: 1.5em; }
  :deep(h2) { font-size: 1.25em; }
  :deep(h3) { font-size: 1.1em; }
  :deep(ul), :deep(ol) { padding-left: 20px; margin: 0 0 10px; }
  :deep(li) { margin-bottom: 4px; }
  :deep(blockquote) { margin: 10px 0; padding-left: 14px; border-left: 3px solid var(--sd-gold-line); color: var(--sd-ink-muted); font-style: italic; }
  :deep(hr) { border: 0; border-top: 1px solid var(--sd-line); margin: 16px 0; }
  :deep(strong) { font-weight: 600; }
  :deep(a) { color: var(--sd-gold); }
  :deep(img) { max-width: 100%; border-radius: 4px; }
}

.pv-empty {
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 140px;
  color: var(--sd-ink-muted);
}
</style>
