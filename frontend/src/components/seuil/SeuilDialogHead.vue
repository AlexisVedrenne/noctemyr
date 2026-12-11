<template>
  <header class="seuil-dialog-head">
    <q-icon v-if="icon" :name="icon" size="22px" class="head-icon" aria-hidden="true" />
    <div class="head-text">
      <h2 :id="titleId" class="seuil-dialog-title">{{ title }}</h2>
      <p v-if="subtitle" class="seuil-dialog-sub">{{ subtitle }}</p>
    </div>
    <q-btn v-if="closable" flat round dense icon="mdi-close" class="head-close" :aria-label="t('common.close')" @click="$emit('close')" />
  </header>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

/**
 * Head of a "Le Seuil" window (`.seuil-dialog`, seuil.css): title in New Rocker,
 * an optional subtitle and icon, the close button. Give `titleId` to the window's
 * `aria-labelledby`.
 */
withDefaults(defineProps<{
  title: string;
  subtitle?: string | null;
  icon?: string | null;
  titleId?: string | undefined;
  closable?: boolean;
}>(), { subtitle: null, icon: null, titleId: undefined, closable: true });
defineEmits<{ close: [] }>();

const { t } = useI18n();
</script>
