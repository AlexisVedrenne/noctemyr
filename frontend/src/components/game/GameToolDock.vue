<template>
  <div class="tool-dock column">
    <q-btn round dense flat icon="pan_tool" color="accent" />
    <q-btn round dense flat icon="mdi-ruler" color="accent" />
    <q-btn round dense flat icon="brush" color="accent" />
    <q-btn round dense flat icon="place" color="accent" />
    <q-separator spaced dark />
    <q-fab
      v-if="isMJ"
      padding="0.5rem"
      round dense flat
      icon="mdi-home-city"
      color="accent"
      direction="right"
    >
      <q-fab-action color="secondary" icon="mdi-wall">
        <q-tooltip>Mur (bloque la lumière)</q-tooltip>
      </q-fab-action>
      <q-fab-action color="secondary" icon="mdi-square-outline">
        <q-tooltip>Mur invisible</q-tooltip>
      </q-fab-action>
      <q-fab-action color="secondary" icon="mdi-door">
        <q-tooltip>Porte</q-tooltip>
      </q-fab-action>
      <q-fab-action color="secondary" icon="mdi-window-closed-variant">
        <q-tooltip>Fenêtre (laisse passer la lumère)</q-tooltip>
      </q-fab-action>
    </q-fab>

    <q-fab
      v-if="isMJ"
      padding="0.5rem"
      round dense flat
      icon="mdi-post-lamp"
      color="accent"
      direction="down"
    >
      <q-fab-action color="secondary" icon="mdi-globe-light">
        <q-tooltip>Lumière</q-tooltip>
      </q-fab-action>
      <q-fab-action icon="dark_mode" color="secondary" @click="emit('applyPreset', 'night')">
        <q-tooltip>Mode nuit</q-tooltip>
      </q-fab-action>
      <q-fab-action icon="light_mode" color="secondary" @click="emit('applyPreset', 'sunrise')">
        <q-tooltip>Lever du soleil</q-tooltip>
      </q-fab-action>
      <q-fab-action icon="wb_sunny" color="secondary" @click="emit('applyPreset', 'day')">
        <q-tooltip>Plein jour</q-tooltip>
      </q-fab-action>
      <q-fab-action icon="tonality" color="secondary" @click="emit('applyPreset', 'sunset')">
        <q-tooltip>Couché du soleil</q-tooltip>
      </q-fab-action>
      <q-fab-action icon="delete" color="negative">
        <q-tooltip>Supprime toute les lumières</q-tooltip>
      </q-fab-action>
    </q-fab>

    <q-btn
      v-if="isMJ && isPreparation"
      round dense flat
      icon="mdi-door-open"
      :color="addingPortal ? 'cyan-4' : 'accent'"
      @click="emit('togglePortal')"
    >
      <q-tooltip>{{ addingPortal ? 'Annuler placement' : 'Placer un portail' }}</q-tooltip>
    </q-btn>
  </div>
</template>

<script setup lang="ts">
type Preset = 'night' | 'sunrise' | 'day' | 'sunset';

defineProps<{
  isMJ: boolean;
  isPreparation: boolean;
  addingPortal: boolean;
}>();

const emit = defineEmits<{
  applyPreset: [preset: Preset];
  togglePortal: [];
}>();
</script>
