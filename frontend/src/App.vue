<template>
  <router-view />
  <DemoBar v-if="demoTable && route.meta.login" />
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import { demoTable } from 'src/plugin/demoSession';

/** Only on a demo instance: not loaded elsewhere. */
const DemoBar = defineAsyncComponent(() => import('src/components/demo/DemoBar.vue'));
const route = useRoute();
</script>
