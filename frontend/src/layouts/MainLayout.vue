<template>
  <q-layout view="hHh lpR fFf" class="layout-noctaris">
    <!-- BACKGROUND FRACTAL -->
    <div class="bg-fracture"></div>

    <!-- HEADER PRINCIPAL -->
    <q-header class="header-main row items-center justify-between q-px-lg q-py-sm" reveal>
      <div class="row items-center q-gutter-sm">
        <LogoView imageSize="2.2rem" textSize="1.2rem" :noText="true" />
      </div>

      <nav class="nav-bar row items-center q-gutter-md">
        <q-btn
          v-for="(link, index) in links"
          :key="index"
          :icon="link.icon"
          flat
          :label="link.label"
          color="accent"
          no-caps
          @click="go(link.name)"
        />
      </nav>

      <div class="row items-center q-gutter-sm">
        <q-btn flat round dense icon="search" color="accent" />
        <q-btn flat round dense icon="notifications_none" color="accent" />
        <q-btn flat round dense icon="person" color="accent" @click="openProfile" />
      </div>
    </q-header>

    <!-- CONTENU FLUIDE -->
    <q-page-container>
      <transition name="fade-slide">
        <router-view />
      </transition>
    </q-page-container>

    <!-- FOOTER MINIMAL -->
    <footer class="footer-main row justify-between items-center q-px-lg q-py-sm">
      <p class="text-caption text-grey-5">Noctaris © {{ new Date().getFullYear() }}</p>
    </footer>
  </q-layout>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { ref } from 'vue';
import { useQuasar } from 'quasar';
import LogoView from 'src/components/graphic/LogoView.vue';
import ProfileDialog from 'src/components/form/user/ProfileDialog.vue';

const router = useRouter();
const $q = useQuasar();

async function go(path: string) {
  await router.push({ name: path });
}

function openProfile() {
  $q.dialog({ component: ProfileDialog });
}

const links = ref([
  {
    name: 'home',
    label: 'Accueil',
    icon: 'home',
  },
  {
    name: 'world',
    label: 'Univers',
    icon: 'mdi-earth',
  },
  {
    name: 'campaign',
    label: 'Campagne',
    icon: 'map',
  },
  {
    name: 'character',
    label: 'Personnage',
    icon: 'groups',
  },
]);
</script>
