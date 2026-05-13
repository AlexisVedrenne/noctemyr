<template>
  <q-toolbar class="game-toolbar bg-dark text-white">
    <div class="row items-center q-gutter-sm">
      <q-btn flat round dense icon="arrow_back" color="accent" @click="emit('back')" />
      <q-separator vertical spaced dark />
      <q-badge color="accent" outline class="text-uppercase">Noctaris</q-badge>
      <q-separator vertical spaced dark />
      <div class="text-subtitle2">{{ campaignName }}</div>
      <q-separator vertical spaced dark />
      <q-btn-dropdown
        flat
        dense
        :color="statusColor"
        :label="statusLabel"
        size="sm"
        no-caps
        class="q-ml-xs"
        :disable="!isMJ"
      >
        <q-list dense>
          <q-item clickable v-close-popup @click="emit('changeStatus', 'Preparation')" :active="status === 'Preparation'">
            <q-item-section avatar><q-icon name="build" color="blue-grey" size="xs" /></q-item-section>
            <q-item-section>Préparation</q-item-section>
          </q-item>
          <q-item clickable v-close-popup @click="emit('changeStatus', 'Active')" :active="status === 'Active'">
            <q-item-section avatar><q-icon name="play_arrow" color="positive" size="xs" /></q-item-section>
            <q-item-section>En cours</q-item-section>
          </q-item>
          <q-item clickable v-close-popup @click="emit('changeStatus', 'Paused')" :active="status === 'Paused'">
            <q-item-section avatar><q-icon name="pause" color="warning" size="xs" /></q-item-section>
            <q-item-section>En pause</q-item-section>
          </q-item>
          <q-item clickable v-close-popup @click="emit('changeStatus', 'Ended')" :active="status === 'Ended'">
            <q-item-section avatar><q-icon name="stop" color="negative" size="xs" /></q-item-section>
            <q-item-section>Terminée</q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>
    </div>
    <q-space />
    <div class="row items-center q-gutter-xs">
      <q-btn
        v-if="isMJ"
        flat round dense icon="layers"
        :color="activePanel === 'scenes' ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'scenes')"
      >
        <q-tooltip>Scénes</q-tooltip>
      </q-btn>
      <q-btn
        v-if="isMJ"
        flat round dense icon="groups"
        :color="activePanel === 'actors' ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'actors')"
      >
        <q-tooltip>Acteurs</q-tooltip>
      </q-btn>
      <q-btn
        v-if="isMJ"
        flat round dense icon="push_pin"
        :color="activePanel === 'pins' ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'pins')"
      >
        <q-tooltip>Épingles</q-tooltip>
      </q-btn>
      <q-btn
        flat round dense icon="menu_book"
        :color="activePanel === 'journal' ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'journal')"
      >
        <q-tooltip>Journal</q-tooltip>
      </q-btn>
      <q-btn
        flat round dense icon="mdi-sword"
        :color="activePanel === 'combat' ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'combat')"
      >
        <q-tooltip>Combat</q-tooltip>
      </q-btn>
      <q-btn
        v-if="isMJ"
        flat round dense icon="mdi-shield-sword"
        :color="activePanel === 'encounter' ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'encounter')"
      >
        <q-tooltip>Rencontres</q-tooltip>
      </q-btn>
      <q-btn
        flat round dense icon="chat"
        :color="chatOpen ? 'accent' : 'grey-5'"
        @click="emit('openPanel', 'chat')"
      >
        <q-tooltip>Chat</q-tooltip>
      </q-btn>
      <q-btn
        v-if="isMJ"
        flat round dense icon="settings" color="accent"
        @click="emit('openSettings')"
      >
        <q-tooltip>Paramètres de la campagne</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="fullscreen" color="accent" />
    </div>
  </q-toolbar>
</template>

<script setup lang="ts">
type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'packs' | 'inspector' | 'chat' | null;

defineProps<{
  campaignName: string;
  isMJ: boolean;
  status: string;
  statusColor: string;
  statusLabel: string;
  activePanel: Panel;
  chatOpen: boolean;
}>();

const emit = defineEmits<{
  back: [];
  changeStatus: [status: string];
  openPanel: [panel: Exclude<Panel, null>];
  openSettings: [];
}>();
</script>
