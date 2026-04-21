<template>
  <q-card>
    <div>
      <q-img
        height="10rem"
        :src="defaultCover"
        fit="cover"
        class="bg-image"
        spinner-color="accent"
      />
      <div class="status">
        <q-badge
          :color="statusColor(campaign.status)"
          :label="statusLabel(campaign.status)"
          rounded
        />
      </div>
    </div>

    <!-- INFOS -->
    <div class="content column justify-between q-pa-md">
      <div class="row items-center q-gutter-sm">
        <q-icon color="secondary" size="xs" name="mdi-clock-time-eight" />
        <p style="font-size: 0.7rem">
          {{ new Date(campaign.updatedAt ? campaign.updatedAt : 'now').toLocaleString() }}
        </p>
      </div>
      <div>
        <h5 class="q-mb-none">{{ campaign.name }}</h5>
        <p class="text-grey-5 text-subtitle2 q-mt-xs ellipsis-2-lines">
          {{ campaign.description || 'Aucune description disponible.' }}
        </p>
      </div>

      <div class="row justify-between items-center q-mt-sm">
        <div class="row items-center text-grey-6">
          <q-icon name="groups" size="18px" class="q-mr-xs" />
          <span class="text-caption">{{ campaign?.players?.length }} joueurs</span>
        </div>
        <div class="row q-gutter-sm">
          <q-btn
            flat
            dense
            color="accent"
            icon="play_arrow"
            label="Rejoindre"
            no-caps
            :to="{ name: 'gameCampaign', params: { id: campaign.id } }"
          />
          <q-btn
            v-if="isOwner"
            flat
            dense
            color="secondary"
            icon="edit"
            no-caps
            @click="editCampaing"
          />
          <q-btn
            v-if="isOwner"
            flat
            dense
            color="negative"
            icon="delete"
            no-caps
            @click.stop="deleteCampaing"
          />
        </div>
      </div>
    </div>
  </q-card>
</template>

<script setup lang="ts">
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import dialog from 'src/plugin/dialog';
import { CampaignStore } from 'src/stores/campaign';
import CampaignForm from '../form/campaign/CampaignForm.vue';

const props = defineProps<{
  campaign: CampaignDto;
  isOwner?: boolean;
}>();

const event = defineEmits(['refresh']);

const campaignStore = CampaignStore();
const defaultCover =
  'https://images.unsplash.com/photo-1526336024174-e58f5cdd8e13?w=1200&q=80&auto=format&fit=crop';

function statusColor(s?: CampaignDto['status']) {
  switch (s) {
    case 'Active': return 'positive';
    case 'Paused': return 'warning';
    case 'Ended': return 'grey-7';
    default: return 'blue-grey';
  }
}

function statusLabel(s?: CampaignDto['status']) {
  switch (s) {
    case 'Active': return 'En cours';
    case 'Paused': return 'En pause';
    case 'Ended': return 'Terminée';
    default: return 'Préparation';
  }
}

function deleteCampaing() {
  dialog.showDialog(
    'Attention',
    `Vous êtes sur de vouloir supprimé la campagne '${props.campaign.name}' ?`,
    'Confirmer & supprimer',
    async () => {
      await campaignStore.deleteCampaign(props.campaign.id ? props.campaign.id : '');
      event('refresh');
    },
    `Suppression de ${props.campaign.name}...`,
  );
}

function editCampaing() {
  dialog.showDialogComponent(
    CampaignForm,
    () => {
      event('refresh');
    },
    {
      campaign: props.campaign,
      mode: 'edit',
    } as unknown as Record<string, unknown>,
  );
}
</script>
