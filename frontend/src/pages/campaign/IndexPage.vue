<template>
  <q-page class="worlds-dashboard text-white">
    <!-- Halo d'ambiance -->
    <div class="energy-halo"></div>

    <!-- En-tête -->
    <header class="row justify-between items-center q-px-xl q-pt-lg q-pb-md">
      <div class="column">
        <h4 class="text-gradient">Mes Campagnes</h4>
        <p class="text-grey-6">Reprenez vos aventures ou rejoignez celles des autres.</p>
      </div>
    </header>

    <!-- Section : campagnes possédées -->
    <section v-if="ownedCampaigns.length" class="section-scroll q-mb-xl">
      <h6 class="text-accent q-pl-xl q-mb-sm">Vos créations</h6>
      <div class="scroll-row">
        <CardCampaign
          v-for="(campaign, index) in ownedCampaigns"
          :key="index"
          :campaign="campaign"
          :isOwner="true"
          class="scroll-item"
          @open="openWorld"
        />
      </div>
    </section>

    <!-- Section : campagnes partagées -->
    <section v-if="sharedCampaigns.length" class="section-scroll q-mb-xl">
      <h6 class="text-cyan-4 q-pl-xl q-mb-sm">Campagne où vous participez</h6>
      <div class="scroll-row">
        <CardCampaign
          v-for="(campaign, index) in sharedCampaigns"
          :key="index"
          :campaign="campaign"
          type="shared"
          class="scroll-item"
          @open="openWorld"
        />
      </div>
    </section>

    <!-- État vide -->
    <section
      v-if="!ownedCampaigns.length && !sharedCampaigns.length"
      class="column items-center justify-center q-mt-xl q-px-md"
    >
      <q-icon name="hourglass_empty" size="4rem" color="grey-7" class="q-mb-md" />
      <p class="text-grey-5 text-center">
        Aucune campagne trouvée pour le moment.<br />
        Créez votre première aventure ou rejoignez-en une.
      </p>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import CardCampaign from 'src/components/campaign/CardCampaign.vue';
import { CampaignStore } from 'src/stores/campaign';

const router = useRouter();
const campaignStore = CampaignStore();

const ownedCampaigns = computed(() => campaignStore.getOwnedCampaigns);
const sharedCampaigns = computed(() => campaignStore.getSharedCampaigns);

async function openWorld(id: string) {
  await router.push({ name: 'worldDetail', params: { id } });
}
</script>

<style scoped>
.bg-halo {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(0, 255, 255, 0.08), transparent 70%);
  pointer-events: none;
}
</style>
