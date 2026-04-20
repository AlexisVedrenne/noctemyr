<template>
  <section class="row justify-center">
    <!-- Etat vide -->
    <div class="col-6">
      <q-card
        v-if="!members?.length"
        flat
        bordered
        class="members-panel column items-center q-pa-xl"
      >
        <q-icon name="groups" size="4rem" color="grey-7" />
        <p class="text-grey-6 q-mt-md q-mb-none">
          Aucun membre n'est encore associé à cet univers.
        </p>
      </q-card>

      <!-- Liste compacte -->
      <div v-else flat bordered class="members-panel q-pa-md">
        <div class="row items-center justify-between q-mb-sm">
          <div class="row items-center">
            <q-icon name="groups" color="accent" size="24px" />
            <h6 class="q-mb-none q-ml-sm">Membres</h6>
          </div>
          <q-badge color="accent" outline :label="totalCount + ' au total'" />
        </div>

        <q-list bordered separator class="rounded-borders">
          <!-- Owner en tête -->
          <q-item>
            <q-item-section avatar>
              <q-avatar size="42px" color="accent" text-color="white">
                <q-icon name="stars" size="22px" />
              </q-avatar>
            </q-item-section>
            <q-item-section>
              <q-item-label class="member-name text-accent">{{
                owner?.pseudo || 'Maître du Jeu'
              }}</q-item-label>
              <q-item-label caption class="text-grey-6">Créateur de l'univers</q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-chip dense color="accent" text-color="white" icon="workspace_premium" label="MJ" />
            </q-item-section>
          </q-item>

          <q-separator inset="item" />

          <!-- Joueurs -->
          <q-item v-for="(m, index) in members" :key="index">
            <q-item-section avatar>
              <q-avatar size="38px" color="primary" text-color="white">
                {{ initials(m.pseudo || '') }}
              </q-avatar>
            </q-item-section>
            <q-item-section>
              <q-item-label class="member-name">{{ m.pseudo || 'Joueur' }}</q-item-label>
              <q-item-label caption class="text-grey-6">Joueur</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';
import type { UserDto } from 'src/interfaces/api/user/userDto';

const props = defineProps<{
  members?: UserDto[];
  owner?: OwnerDto;
}>();

const totalCount = computed(() => 1 + (props.members?.length || 0));

function initials(name: string): string {
  if (!name) return '?';
  return name.slice(0, 2).toUpperCase();
}
</script>

<style scoped>
.members-panel {
  background: rgba(35, 20, 10, 0.5);
  border: 1px solid rgba(229, 91, 19, 0.2);
  border-radius: 1rem;
  backdrop-filter: blur(10px);
  box-shadow: 0 0 18px rgba(213, 135, 63, 0.12);
}

.member-name {
  font-weight: 600;
  color: #f3e6d2;
}
</style>
