<template>
  <div class="tool-dock column">
    <q-btn round dense flat icon="pan_tool" color="accent" />
    <q-btn round dense flat icon="mdi-ruler" color="accent" />
    <q-btn round dense flat icon="brush" color="accent" />
    <q-btn round dense flat icon="place" color="accent" />
    <q-separator spaced dark />
    <q-fab
      v-if="isMJ && isPreparation"
      padding="0.5rem"
      round
      dense
      flat
      icon="mdi-home-city"
      color="accent"
      direction="right"
    >
      <q-fab-action
        :color="wallMode === 'select' ? 'cyan-4' : 'secondary'"
        icon="mdi-cursor-default"
        @click="emit('setWallMode', 'select')"
      >
        <q-tooltip>Sélectionner / déplacer des murs</q-tooltip>
      </q-fab-action>
      <q-fab-action
        :color="wallMode === 'solid' ? 'red-6' : 'secondary'"
        icon="mdi-wall"
        @click="emit('setWallMode', 'solid')"
      >
        <q-tooltip>Mur plein (bloque vision + lumière)</q-tooltip>
      </q-fab-action>
      <q-fab-action
        :color="wallMode === 'invisible' ? 'grey-5' : 'secondary'"
        icon="mdi-square-outline"
        @click="emit('setWallMode', 'invisible')"
      >
        <q-tooltip>Mur invisible</q-tooltip>
      </q-fab-action>
      <q-fab-action
        :color="wallMode === 'door' ? 'yellow-6' : 'secondary'"
        icon="mdi-door"
        @click="emit('setWallMode', 'door')"
      >
        <q-tooltip>Porte</q-tooltip>
      </q-fab-action>
      <q-fab-action
        :color="wallMode === 'window' ? 'light-blue-4' : 'secondary'"
        icon="mdi-window-closed-variant"
        @click="emit('setWallMode', 'window')"
      >
        <q-tooltip>Fenêtre (laisse passer la lumière)</q-tooltip>
      </q-fab-action>
      <q-fab-action
        v-if="isMJ && isPreparation"
        icon="mdi-door-open"
        :color="addingPortal ? 'cyan-4' : 'secondary'"
        @click="emit('togglePortal')"
      >
         <q-tooltip>{{ addingPortal ? 'Annuler placement' : 'Placer un portail' }}</q-tooltip>
      </q-fab-action>
    </q-fab>

    <q-fab
      v-if="isMJ"
      padding="0.5rem"
      round
      dense
      flat
      icon="mdi-post-lamp"
      color="accent"
      direction="down"
    >
      <q-fab-action
        :color="placingLight ? 'yellow-6' : 'secondary'"
        icon="mdi-lightbulb-on"
        @click="emit('toggleLightPlacement')"
      >
        <q-tooltip>{{ placingLight ? 'Annuler placement' : 'Placer la lumière' }}</q-tooltip>
      </q-fab-action>
    </q-fab>
  </div>
</template>

<script setup lang="ts">
import type { WallEditorMode } from 'src/interfaces/api/map/wallDto';

defineProps<{
  isMJ: boolean;
  isPreparation: boolean;
  addingPortal: boolean;
  wallMode?: WallEditorMode | null;
  placingLight?: boolean;
}>();

const emit = defineEmits<{
  togglePortal: [];
  setWallMode: [type: WallEditorMode];
  toggleLightPlacement: [];
}>();
</script>
