<template>
  <section class="campaigns-section">
    <!-- Header -->
    <div class="section-header">
      <div class="row items-center q-gutter-sm">
        <h3 class="section-title">{{ $t('world.campaignList.title') }}</h3>
      </div>
      <q-btn
        v-if="isOwner"
        no-caps unelevated
        icon="add" :label="$t('home.createCampaign')"
        class="btn-add"
        @click="openCreate"
      />
    </div>

    <!-- Empty -->
    <div v-if="!campaigns?.length" class="empty-state column items-center">
      <q-icon name="map" size="4rem" color="grey-8" />
      <p class="empty-text q-mt-md">
        {{ $t('world.campaignList.emptyText') }}<br />
        <span v-if="isOwner" class="empty-sub-owner">{{ $t('world.campaignList.emptySubOwner') }}</span>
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
        role="button"
        tabindex="0"
        @click="openCreate"
        @keydown.enter="openCreate"
      >
        <q-icon name="add_circle_outline" size="2.5rem" color="accent" />
        <span class="add-label q-mt-sm">{{ $t('world.campaignList.newCampaignCard') }}</span>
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
  color: var(--color-text-primary);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;

  @media (max-width: 599px) {
    flex-wrap: wrap;
    gap: 10px;
  }
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.4rem;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 0;
}

.btn-add {
  background: var(--color-primary-dim);
  border: 1px solid rgba(99, 102, 241, 0.25);
  color: var(--color-primary);
  font-size: 0.8rem;
  padding: 6px 14px;
  border-radius: var(--radius-sm);
  transition: background 150ms, border-color 150ms;

  &:hover {
    background: rgba(99, 102, 241, 0.18);
    border-color: rgba(99, 102, 241, 0.45);
  }
}

.empty-state {
  padding: 60px 0;
  text-align: center;
}

.empty-text {
  color: var(--color-text-secondary);
  font-size: 0.9rem;
  line-height: 1.6;
}

.campaigns-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;

  @media (max-width: 599px) {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

.add-card {
  background: var(--color-bg-subtle);
  border: 2px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  min-height: 200px;
  transition: all 150ms ease;

  &:hover {
    border-color: var(--color-primary);
    background: var(--color-primary-dim);
  }
}

.add-label {
  font-size: 0.82rem;
  color: var(--color-primary);
  font-weight: 600;
}

.empty-sub-owner {
  color: var(--color-text-muted);
}
</style>
