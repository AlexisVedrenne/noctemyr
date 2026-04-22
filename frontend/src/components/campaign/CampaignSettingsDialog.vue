<template>
  <q-dialog ref="dialogRef" persistent maximized-mobile>
    <q-card class="campaign-settings-dialog">
      <q-card-section class="row items-center justify-between">
        <div class="text-subtitle1">Paramètres de la campagne</div>
        <q-btn flat round dense icon="close" @click="dialogRef?.hide()" />
      </q-card-section>

      <q-separator />

      <q-tabs v-model="tab" dense align="left" class="text-grey-5 q-px-md">
        <q-tab name="general" label="Général" />
        <q-tab name="players" label="Joueurs" />
      </q-tabs>

      <q-separator />

      <q-card-section class="q-pa-md" style="min-height: 300px">
        <!-- General tab -->
        <div v-if="tab === 'general'" class="column q-gutter-md">
          <q-input
            v-model="name"
            label="Nom de la campagne"
            outlined
            dense
          />
          <q-input
            v-model="description"
            label="Description"
            outlined
            dense
            autogrow
            type="textarea"
          />
          <div>
            <q-btn
              color="primary"
              label="Enregistrer"
              no-caps
              :loading="saving"
              @click="saveGeneral"
            />
          </div>
        </div>

        <!-- Players tab -->
        <div v-if="tab === 'players'" class="column q-gutter-sm">
          <!-- Add player row -->
          <div class="row q-gutter-sm items-center">
            <q-input
              v-model="searchUserId"
              label="ID du compte joueur"
              outlined
              dense
              class="col"
              placeholder="UUID du compte"
            />
            <q-select
              v-model="newPlayerRole"
              :options="roleOptions"
              outlined
              dense
              emit-value
              map-options
              label="Rôle"
              style="min-width: 130px"
            />
            <q-btn
              color="primary"
              icon="add"
              dense
              no-caps
              label="Ajouter"
              :loading="addingPlayer"
              @click="addPlayer"
            />
          </div>

          <q-separator class="q-my-xs" />

          <!-- Player list -->
          <q-list separator>
            <q-item v-for="p in players" :key="p.id ?? ''">
              <q-item-section avatar>
                <q-avatar size="32px" color="grey-7">
                  <q-icon name="person" color="white" />
                </q-avatar>
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ p.pseudo || 'Inconnu' }}</q-item-label>
                <q-item-label caption class="text-grey-5">
                  {{ p.firstName }} {{ p.lastName }}
                </q-item-label>
              </q-item-section>
              <q-item-section side class="row items-center q-gutter-xs">
                <q-select
                  :model-value="p.campaignRole"
                  :options="roleOptions"
                  outlined
                  dense
                  emit-value
                  map-options
                  style="min-width: 130px"
                  @update:model-value="(r) => updateRole(p.id!, r)"
                />
                <q-btn
                  flat
                  round
                  dense
                  icon="delete"
                  color="negative"
                  @click="removePlayer(p.id!)"
                />
              </q-item-section>
            </q-item>
            <q-item v-if="players.length === 0">
              <q-item-section class="text-caption text-grey-6 text-center q-py-md">
                Aucun joueur ajouté.
              </q-item-section>
            </q-item>
          </q-list>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import type { CampaignPlayerDto } from 'src/interfaces/api/world/campaignPlayerDto';
import notify from 'src/plugin/notify';

const props = defineProps<{
  campaignId: string | null;
}>();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef } = useDialogPluginComponent();

const campaignStore = CampaignStore();

const tab = ref<'general' | 'players'>('general');
const name = ref('');
const description = ref('');
const saving = ref(false);
const searchUserId = ref('');
const newPlayerRole = ref('Player');
const addingPlayer = ref(false);

const players = computed<CampaignPlayerDto[]>(() => campaignStore.currentPlayers ?? []);

const roleOptions = [
  { label: 'Joueur', value: 'Player' },
  { label: 'Co-MJ', value: 'GameMaster' },
  { label: 'Observateur', value: 'Observer' },
];

onMounted(async () => {
  const c = campaignStore.currentCampaign;
  name.value = c?.name ?? '';
  description.value = c?.description ?? '';
  if (props.campaignId) {
    await campaignStore.fetchAllPlayerInCampaign();
  }
});

async function saveGeneral() {
  if (!campaignStore.currentCampaign) return;
  saving.value = true;
  try {
    await campaignStore.updateCampign({
      ...campaignStore.currentCampaign,
      name: name.value,
      description: description.value,
    });
  } finally {
    saving.value = false;
  }
}

async function addPlayer() {
  if (!props.campaignId || !searchUserId.value.trim()) return;
  addingPlayer.value = true;
  try {
    await campaignStore.addPlayer(props.campaignId, searchUserId.value.trim(), newPlayerRole.value);
    searchUserId.value = '';
  } finally {
    addingPlayer.value = false;
  }
}

async function removePlayer(playerId: string) {
  if (!props.campaignId) return;
  await campaignStore.removePlayer(props.campaignId, playerId);
}

async function updateRole(playerId: string, role: string) {
  if (!props.campaignId) return;
  await campaignStore.updatePlayerRole(props.campaignId, playerId, role);
}
</script>

<style scoped>
.campaign-settings-dialog {
  width: 560px;
  max-width: 95vw;
}
</style>
