<template>
  <section class="campaigns-section">
    <!-- Header -->
    <div class="section-header">
      <div class="row items-center q-gutter-sm">
        <q-icon name="map" color="accent" size="22px" />
        <h3 class="section-title">Campagnes</h3>
      </div>
      <q-btn
        v-if="isOwner"
        no-caps unelevated
        icon="add" label="Créer une campagne"
        class="btn-add"
        @click="openCreate"
      />
    </div>

    <!-- Empty -->
    <div v-if="!campaigns?.length" class="empty-state column items-center">
      <q-icon name="map" size="4rem" color="grey-8" />
      <p class="empty-text q-mt-md">
        Aucune campagne pour cet univers.<br />
        <span v-if="isOwner" style="color: #6b5740">Créez la première aventure.</span>
      </p>
    </div>

    <!-- Grille -->
    <div v-else class="campaigns-grid">
      <CardCampaign
        v-for="campaign in sorted"
        :key="campaign.id ?? ''"
        :campaign="campaign"
        :isOwner="isOwner ?? false"
        @refresh="refresh"
      />
      <div
        v-if="isOwner"
        class="add-card column items-center justify-center cursor-pointer"
        @click="openCreate"
      >
        <q-icon name="add_circle_outline" size="2.5rem" color="accent" />
        <span class="add-label q-mt-sm">Nouvelle campagne</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import CardCampaign from '../campaign/CardCampaign.vue';
import dialog from 'src/plugin/dialog';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';

const props = defineProps<{
  campaigns: CampaignDto[];
  isOwner?: boolean;
}>();

const emit = defineEmits(['refresh']);

const STATUS_ORDER: Record<string, number> = {
  Active: 0,
  Paused: 1,
  Preparation: 2,
  Ended: 3,
};

const sorted = computed(() =>
  [...props.campaigns].sort((a, b) => {
    const oa = STATUS_ORDER[a.status ?? ''] ?? 99;
    const ob = STATUS_ORDER[b.status ?? ''] ?? 99;
    return oa - ob;
  }),
);

function refresh() {
  emit('refresh');
}

function openCreate() {
  dialog.showDialogComponent(CampaignForm, () => refresh());
}
</script>

<style scoped lang="scss">
.campaigns-section {
  color: #f0e8d8;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.4rem;
  font-weight: 400;
  color: #f0e8d8;
  margin: 0;
}

.btn-add {
  background: rgba(229, 91, 19, 0.12);
  border: 1px solid rgba(229, 91, 19, 0.3);
  color: #e55b13;
  font-size: 0.8rem;
  padding: 6px 14px;
  border-radius: 6px;

  &:hover {
    background: rgba(229, 91, 19, 0.2);
    border-color: rgba(229, 91, 19, 0.5);
  }
}

.empty-state {
  padding: 60px 0;
  text-align: center;
}

.empty-text {
  color: #a08060;
  font-size: 0.9rem;
  line-height: 1.6;
}

.campaigns-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.add-card {
  background: rgba(26, 18, 9, 0.6);
  border: 2px dashed rgba(229, 91, 19, 0.2);
  border-radius: 10px;
  min-height: 200px;
  transition: border-color 150ms ease, background 150ms ease;

  &:hover {
    border-color: rgba(229, 91, 19, 0.45);
    background: rgba(229, 91, 19, 0.05);
  }
}

.add-label {
  font-size: 0.82rem;
  color: #e55b13;
  font-weight: 600;
}
</style>
