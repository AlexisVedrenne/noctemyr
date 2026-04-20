<template>
  <div
    @click="goToHome"
    class="logo-wrapper column items-center justify-center text-center cursor-pointer"
  >
    <!-- Effet halo animé -->
    <div class="logo-glow" />

    <!-- Logo -->
    <q-img :width="imageSize" src="~assets/logos/logo-dark.png" fit="contain" class="logo-image" />

    <!-- Texte -->
    <p v-if="!noText" :style="{ fontSize: textSize }" class="logo-text q-mt-sm q-mb-none">
      Noctaris
    </p>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

const props = defineProps<{
  imageSize?: string;
  textSize?: string;
  noText?: boolean;
}>();

const router = useRouter();

// Valeurs par défaut
const imageSize = props.imageSize ?? '6rem';
const textSize = props.textSize ?? '1.8rem';
const noText = props.noText ?? false;

async function goToHome() {
  await router.push({ name: 'home' });
}
</script>
