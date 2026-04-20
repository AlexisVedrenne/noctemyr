<template>
  <q-page class="text-white">
    <!-- halo dynamique -->
    <div class="energy-halo"></div>

    <!-- centre -->
    <div class="column items-center q-mt-lg">
      <LogoView imageSize="6rem" textSize="2rem" />

      <h5 class="q-mt-md text-gradient text-center">Bienvenue dans le Hall des Fractures</h5>
      <p class="text-center text-grey-5 q-mt-xs">
        Entrez dans vos univers, invoquez vos héros, reprenez le fil de vos campagnes.
      </p>
    </div>

    <!-- sections flottantes -->
    <div class="grid-sections q-mt-xl">
      <q-card
        class="portal-card cursor-pointer"
        v-for="card in portals"
        :key="card.title"
        @click="goToPage(card.link)"
      >
        <q-icon :name="card.icon" size="lg" color="accent" />
        <h6 class="q-mt-sm">{{ card.title }}</h6>
        <p class="text-grey-6">{{ card.desc }}</p>
      </q-card>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import LogoView from 'src/components/graphic/LogoView.vue';

const router = useRouter();

const portals = [
  { title: 'Campagnes', desc: 'Continuez vos aventures', icon: 'map', link: 'campaign' },
  { title: 'Univers', desc: 'Explorez vos mondes', icon: 'map', link: 'world' },
  { title: 'Personnages', desc: 'Vos avatars et créations', icon: 'groups', link: '' },
  { title: 'Archives', desc: 'Histoires et chroniques', icon: 'auto_stories', link: '' },
];

async function goToPage(name: string) {
  await router.push({ name: name });
}
</script>
