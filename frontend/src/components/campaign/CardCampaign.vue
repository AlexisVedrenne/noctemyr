<template>
  <div class="campaign-card" @click="go">
    <!-- Cover -->
    <div class="card-cover">
      <img
        v-if="campaign.cover?.id"
        :src="`${apiBase}/media/file/${campaign.cover.id}?thumbnail=true`"
        class="cover-img"
        alt=""
      />
      <div v-else class="cover-placeholder" />
      <div class="cover-overlay" />
      <div class="status-badge">
        <span class="status-dot" :class="`status-dot--${statusKey(campaign.status)}`" />
        {{ statusLabel(campaign.status) }}
      </div>
    </div>

    <!-- Body -->
    <div class="card-body">
      <div class="card-name">{{ campaign.name }}</div>
      <div class="card-desc">{{ campaign.description || 'Aucune description.' }}</div>

      <div class="card-footer">
        <div class="players-count">
          <q-icon name="groups" size="15px" color="grey-6" class="q-mr-xs" />
          <span>{{ campaign.players?.length ?? 0 }} joueur{{ (campaign.players?.length ?? 0) > 1 ? 's' : '' }}</span>
        </div>
        <div class="card-actions" @click.stop>
          <q-btn flat dense round size="xs" icon="play_arrow" color="accent"
            :to="{ name: 'gameCampaign', params: { id: campaign.id } }">
            <q-tooltip>Rejoindre</q-tooltip>
          </q-btn>
          <q-btn v-if="isOwner" flat dense round size="xs" icon="edit" color="grey-5" @click="editCampaign">
            <q-tooltip>Modifier</q-tooltip>
          </q-btn>
          <q-btn v-if="isOwner" flat dense round size="xs" icon="delete" color="negative" @click="deleteCampaign">
            <q-tooltip>Supprimer</q-tooltip>
          </q-btn>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import dialog from 'src/plugin/dialog';
import { CampaignStore } from 'src/stores/campaign';
import CampaignForm from '../form/campaign/CampaignForm.vue';
import { api } from 'src/boot/axios';

const props = defineProps<{
  campaign: CampaignDto;
  isOwner?: boolean;
}>();

const emit = defineEmits(['refresh']);
const router = useRouter();
const campaignStore = CampaignStore();

const apiBase = api.defaults.baseURL ?? '';

function statusKey(s?: string | null): string {
  switch (s) {
    case 'Active': return 'active';
    case 'Paused': return 'paused';
    case 'Ended': return 'ended';
    default: return 'prep';
  }
}

function statusLabel(s?: string | null): string {
  switch (s) {
    case 'Active': return 'En cours';
    case 'Paused': return 'En pause';
    case 'Ended': return 'Terminée';
    default: return 'Préparation';
  }
}

function go() {
  if (props.campaign.id) {
    void router.push({ name: 'gameCampaign', params: { id: props.campaign.id } });
  }
}

function deleteCampaign() {
  dialog.showDialog(
    'Supprimer la campagne',
    `Supprimer "${props.campaign.name}" ? Cette action est irréversible.`,
    'Supprimer',
    async () => {
      await campaignStore.deleteCampaign(props.campaign.id ?? '');
      emit('refresh');
    },
    `Suppression de ${props.campaign.name}...`,
  );
}

function editCampaign() {
  dialog.showDialogComponent(
    CampaignForm,
    () => emit('refresh'),
    { campaign: props.campaign, mode: 'edit' } as unknown as Record<string, unknown>,
  );
}
</script>

<style scoped lang="scss">
.campaign-card {
  background: rgba(26, 18, 9, 0.85);
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 180ms ease, background 180ms ease, transform 180ms ease, box-shadow 180ms ease;

  &:hover {
    border-color: rgba(229, 91, 19, 0.35);
    background: rgba(33, 22, 8, 0.95);
    transform: translateY(-2px);
    box-shadow: 0 6px 24px rgba(229, 91, 19, 0.1);
  }
}

.card-cover {
  position: relative;
  height: 130px;
  overflow: hidden;
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: brightness(0.55);
  transition: filter 180ms ease;

  .campaign-card:hover & {
    filter: brightness(0.65);
  }
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #1a0f08 0%, #2d1308 40%, #1a0d14 100%);
}

.cover-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 40%, rgba(26, 18, 9, 0.95) 100%);
}

.status-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #f0e8d8;
  background: rgba(10, 7, 4, 0.75);
  backdrop-filter: blur(6px);
  border-radius: 20px;
  padding: 3px 9px 3px 7px;
  border: 1px solid rgba(229, 91, 19, 0.15);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;

  &--active { background: #7da63f; box-shadow: 0 0 6px #7da63f; }
  &--paused { background: #e2b644; }
  &--ended { background: #6b5740; }
  &--prep { background: #4a6b9a; }
}

.card-body {
  padding: 12px 14px 14px;
}

.card-name {
  font-size: 0.92rem;
  font-weight: 700;
  color: #f0e8d8;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-desc {
  font-size: 0.78rem;
  color: #a08060;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 10px;
  min-height: 2.3em;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.players-count {
  display: flex;
  align-items: center;
  font-size: 0.73rem;
  color: #6b5740;
}

.card-actions {
  display: flex;
  gap: 0;
  opacity: 0;
  transition: opacity 150ms ease;

  .campaign-card:hover & {
    opacity: 1;
  }
}
</style>
