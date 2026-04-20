<template>
  <section class="lore-section">
    <div class="lore-header">
      <h4 class="text-gradient text-center q-mb-md">Chroniques de {{ world.name }}</h4>
      <p class="text-grey-5 text-center q-mb-lg">
        Découvrez les origines, les terres et les mystères de ce monde.
      </p>
    </div>

    <!-- Contenu narratif -->
    <!-- <div v-if="world.lore && world.lore.length" class="lore-content">
      <div v-for="(section, index) in world.lore" :key="index" class="lore-entry">
        <h6 class="lore-title text-accent">{{ section.title }}</h6>
        <p class="lore-text text-grey-4">{{ section.text }}</p>

        <q-separator v-if="index < world.lore.length - 1" spaced color="grey-9" />
      </div>
    </div> -->

    <!-- Placeholder si vide -->
    <div class="empty-lore column items-center q-mt-xl">
      <q-icon name="menu_book" size="4rem" color="grey-7" />
      <p class="text-grey-6 q-mt-md text-center">
        Aucun texte de lore n’a encore été ajouté à cet univers.<br />
        <span v-if="isOwner">Utilisez l’éditeur pour commencer à écrire son histoire.</span>
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { WorldDto } from 'src/interfaces/api/world/worldDto';

defineProps<{
  world: Partial<WorldDto>;
  isOwner?: boolean;
}>();
</script>
