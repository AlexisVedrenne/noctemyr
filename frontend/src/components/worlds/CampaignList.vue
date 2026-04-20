<template>
  <section class="campaigns q-pa-md">
    <div v-if="!campaigns?.length" class="empty column items-center q-pa-xl">
      <q-icon name="map" size="4rem" color="grey-7" />
      <p class="text-grey-6 q-mt-md">Aucune campagne pour cet univers.</p>
      <q-btn
        v-if="isOwner"
        class="q-mt-sm"
        color="secondary"
        icon="add_circle"
        label="Créer une campagne"
        rounded
        no-caps
        @click="openCreate"
      />
    </div>

    <div v-else>
      <TransitionGroup name="fade-up">
        <div class="row items-stretch items-center q-gutter-md">
          <CardCampaign
            class="col-2"
            v-for="(campaign, index) in campaigns"
            :key="index"
            @refresh="refresh"
            :campaign="campaign"
            :isOwner="isOwner!"
          />
          <div
            v-if="isOwner"
            class="col-2 campaign-card add-card row no-wrap items-center justify-center cursor-pointer"
            @click="openCreate"
          >
            <q-icon name="add_circle_outline" size="3rem" color="accent" />
            <p class="text-accent text-subtitle1 q-ml-sm q-mb-none">Créer une nouvelle campagne</p>
          </div>
          <!-- IMAGE -->
        </div>
      </TransitionGroup>

      <!-- AJOUTER UNE NOUVELLE -->
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import CardCampaign from '../campaign/CardCampaign.vue';
import dialog from 'src/plugin/dialog';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';

defineProps<{
  campaigns: CampaignDto[];
  isOwner?: boolean;
}>();

const event = defineEmits(['refresh']);

function refresh() {
  event('refresh');
}

function openCreate() {
  dialog.showDialogComponent(CampaignForm, () => {
    refresh();
  });
}
</script>
