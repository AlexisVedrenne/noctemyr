<template>
  <q-page class="worlds-dashboard text-white">
    <!-- Halo d'ambiance -->
    <div class="bg-halo"></div>

    <!-- En-tête -->
    <header class="row justify-between items-center q-px-xl q-pt-lg q-pb-md">
      <div class="column">
        <h4 class="text-gradient">Mes Univers</h4>
        <p class="text-grey-6">Découvrez vos mondes et ceux que d’autres vous ont ouverts.</p>
      </div>

      <q-btn
        color="secondary"
        icon="add_circle"
        label="Créer un monde"
        glossy
        rounded
        no-caps
        @click="openFormWorld"
      />
    </header>

    <!-- Section : univers possédés -->
    <section v-if="ownedWorlds.length" class="section-scroll q-mb-xl">
      <h6 class="text-accent q-pl-xl q-mb-sm">Vos créations</h6>
      <div class="scroll-row">
        <WorldCard
          v-for="(world, index) in ownedWorlds"
          :key="index"
          :world="world"
          type="owned"
          class="scroll-item"
          @open="openWorld"
        />
      </div>
    </section>

    <!-- Section : univers partagés -->
    <section v-if="sharedWorlds.length" class="section-scroll q-mb-xl">
      <h6 class="text-cyan-4 q-pl-xl q-mb-sm">Univers partagés</h6>
      <div class="scroll-row">
        <WorldCard
          v-for="(world, index) in sharedWorlds"
          :key="index"
          :world="world"
          type="shared"
          class="scroll-item"
          @open="openWorld"
        />
      </div>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import WorldCard from 'src/components/worlds/WorldCard.vue';
import WorldForm from 'src/components/form/world/WorldForm.vue';
import { WorldStore } from 'src/stores/world';
import dialog from 'src/plugin/dialog';

const router = useRouter();
const worldStore = WorldStore();

const ownedWorlds = computed(() => worldStore.getOwnedWorlds);
const sharedWorlds = computed(() => worldStore.getSharedWorlds);

async function openWorld(id: string) {
  await router.push({ name: 'worldDetail', params: { id } });
}
function openFormWorld() {
  dialog.showDialogComponent(WorldForm, async () => {
    await worldStore.fetchAll();
  });
}
</script>
