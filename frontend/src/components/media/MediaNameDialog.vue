<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="title" :icon="icon" :title-id="titleId" @close="open = false" />
      <q-form class="seuil-dialog-form" @submit="emit('submit')">
        <div class="seuil-dialog-body">
          <q-input
            v-model="name"
            :label="label"
            outlined dense stack-label autofocus
            maxlength="100"
          />
          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('media.explorer.cancel')" :disable="loading" @click="open = false" />
          <q-btn unelevated no-caps type="submit" class="seuil-dialog-ok" :label="submitLabel" :loading="loading" :disable="!name.trim()" />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** One-field dialog of the media explorer: create a folder, rename a folder. */
defineProps<{
  title: string;
  icon: string;
  label: string;
  submitLabel: string;
  loading: boolean;
  /** Failure of the last submit, shown in the dialog (the name is kept). */
  error?: string;
}>();
const open = defineModel<boolean>('open', { required: true });
const name = defineModel<string>('name', { required: true });
const emit = defineEmits<{ submit: [] }>();

const { t } = useI18n();
const titleId = `mn-${Math.random().toString(36).slice(2, 8)}`;
</script>
