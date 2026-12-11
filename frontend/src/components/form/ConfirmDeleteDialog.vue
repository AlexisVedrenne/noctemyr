<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow confirm-dialog" role="alertdialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="title" :title-id="titleId" icon="mdi-alert-outline" class="confirm-head" @close="onDialogCancel" />

      <div class="seuil-dialog-body">
        <p class="confirm-message">{{ message }}</p>

        <div v-if="consequences.length" class="confirm-consequences">
          <p class="confirm-also">{{ $t('common.deleteAlso') }}</p>
          <ul>
            <li v-for="c in consequences" :key="c">{{ c }}</li>
          </ul>
        </div>

        <!-- Typing the name: only for deletions that take a lot with them -->
        <template v-if="confirmName">
          <p class="confirm-type" aria-hidden="true">{{ $t('common.typeToConfirm', { name: confirmName }) }}</p>
          <q-input
            v-model="typed"
            :aria-label="$t('common.typeToConfirm', { name: confirmName })"
            outlined dense dark
            autofocus
            @keyup.enter="canConfirm && onDialogOK()"
          />
        </template>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="onDialogCancel" />
        <q-btn
          no-caps unelevated
          class="seuil-dialog-danger"
          :label="confirmLabel"
          :disable="!canConfirm"
          @click="onDialogOK()"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const props = withDefaults(defineProps<{
  title: string;
  message: string;
  confirmLabel: string;
  consequences?: string[];
  /** When set, the button stays disabled until this exact text is typed. */
  confirmName?: string;
}>(), { consequences: () => [], confirmName: '' });

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const titleId = `confirm-${Math.random().toString(36).slice(2, 8)}`;
const typed = ref('');
const canConfirm = computed(() => !props.confirmName || typed.value.trim() === props.confirmName.trim());
</script>

<style scoped>
/* Red only where it means something: the icon, what goes with it, the button. */
.confirm-head :deep(.head-icon) { color: #F87171; }
.confirm-message { margin: 0; line-height: 1.6; }
.confirm-consequences {
  padding: 12px 16px; border-radius: 4px;
  background: rgba(220, 38, 38, 0.1); border: 1px solid rgba(248, 113, 113, 0.4); color: #FECACA;
}
.confirm-also { margin: 0 0 4px; font-weight: 600; }
.confirm-consequences ul { margin: 0; padding-left: 18px; line-height: 1.6; }
.confirm-type { margin: 0 0 -8px; font-size: 0.75rem; color: var(--sd-ink-muted); overflow-wrap: anywhere; }
</style>
