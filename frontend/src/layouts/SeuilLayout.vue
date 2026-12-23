<template>
  <q-layout view="hHh lpR fFf">
    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
// The doors of the app (sign-in…): "Le Seuil" styles, no navigation rail.
import { useSeuilBody } from 'src/composables/ui/useSeuilBody';

useSeuilBody();
</script>
