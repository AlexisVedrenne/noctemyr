<template>
  <div
    @click="goToHome"
    class="logo-wrapper column items-center justify-center text-center cursor-pointer"
  >
    <!-- Effet halo animé -->
    <div class="logo-glow" />

    <!-- Logo -->
    <q-img :width="props.imageSize" src="~assets/logos/logo-dark.png" fit="contain" class="logo-image" />

    <!-- Texte -->
    <p v-if="!props.noText" :style="{ fontSize: props.textSize }" class="logo-text q-mt-sm q-mb-none">
      Noctaris
    </p>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

const props = withDefaults(defineProps<{
  imageSize?: string;
  textSize?: string;
  noText?: boolean;
}>(), {
  imageSize: '6rem',
  textSize: '1.8rem',
  noText: false,
});

const router = useRouter();

async function goToHome() {
  await router.push({ name: 'home' });
}
</script>
