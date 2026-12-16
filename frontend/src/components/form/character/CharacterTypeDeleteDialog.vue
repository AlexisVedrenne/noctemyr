<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow" role="alertdialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('characterTypes.deleteTitle')" icon="mdi-alert-outline" :title-id="titleId" @close="onDialogCancel" />
      <div class="seuil-dialog-body">
        <p class="ctd-message">{{ t('characterTypes.replaceMsg', { name: type.name, n: type.characterCount ?? 0 }, type.characterCount ?? 0) }}</p>
        <q-select
          v-if="others.length"
          v-model="replacementId"
          :options="options"
          :label="t('characterTypes.replaceLabel')"
          outlined dense stack-label
          emit-value map-options
          autofocus
        />
        <div v-else class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ t('characterTypes.replaceNone') }}</span>
        </div>
      </div>
      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="onDialogCancel" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-danger"
          :label="t('characterTypes.replaceBtn')"
          :disable="!replacementId"
          @click="onDialogOK(replacementId)"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import type { CharacterTypeDto } from 'src/interfaces/api/world/characterTypeDto';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** Deleting a used type: its characters move to the type picked here (nothing is lost). */
const props = defineProps<{ type: CharacterTypeDto; others: CharacterTypeDto[] }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const titleId = `ctd-${Math.random().toString(36).slice(2, 8)}`;

const options = computed(() => props.others.map((o) => ({ label: o.name ?? '', value: o.id })));
const replacementId = ref<string | null>(props.others[0]?.id ?? null);
</script>

<style scoped>
.ctd-message { margin: 0; font-size: 0.875rem; line-height: 1.5; color: var(--sd-ink); }
</style>
