<template>
  <div>
    <q-card-section class="q-pa-none">
      <q-scroll-area class="chat-messages">
        <div class="q-pa-sm">
          <div class="text-grey-5">[12:01] MJ: Bienvenue sur la table !</div>
          <div class="text-grey-3">[12:02] Althea: Je lance un sort.</div>
          <q-card flat bordered class="q-mt-sm chat-roll">
            <div class="q-pa-sm">Jet de D20: 17 + 3 = 20</div>
          </q-card>
        </div>
      </q-scroll-area>
    </q-card-section>
    <q-separator />
    <q-card-actions class="q-pa-sm">
      <q-input
        v-model="message"
        dense
        class="col"
        standout="bg-secondary"
        placeholder="Envoyer un message"
      />
      <q-btn color="accent" label="Envoyer" no-caps />
    </q-card-actions>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
const message = ref<string>();
</script>
