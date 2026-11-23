<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated> </q-header>
    <q-page-container>
      <!-- Keyed by path: opening another game (/game/A → /game/B) mounts a fresh page that loads it. -->
      <router-view :key="$route.path" />
    </q-page-container>
  </q-layout>
</template>
