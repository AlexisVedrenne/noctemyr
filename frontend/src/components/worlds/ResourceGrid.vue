<template>
  <section class="resources">
    <!-- Header -->
    <div class="row items-center justify-between q-mb-md">
      <h6 class="text-accent">{{ $t('media.resourceGrid.title') }}</h6>

      <q-btn
        v-if="isOwner"
        color="secondary"
        icon="upload"
        :label="$t('media.resourceGrid.add')"
        glossy
        rounded
        no-caps
        @click="$emit('upload')"
      />
    </div>

    <!-- Si aucune ressource -->
    <div v-if="!resources?.length" class="empty column items-center q-pa-xl">
      <q-icon name="folder_open" size="4rem" color="grey-7" />
      <p class="text-grey-6 q-mt-md text-center">{{ $t('media.resourceGrid.empty') }}</p>
    </div>

    <!-- Grille de ressources -->
    <div v-else class="grid">
      <div
        v-for="r in resources"
        :key="r.id"
        class="resource-card cursor-pointer"
        @click="$emit('open', r)"
      >
        <q-img v-if="r.type === 'image'" :src="r.url" :ratio="16 / 9" class="preview" />

        <div v-else class="file-preview column items-center justify-center">
          <q-icon :name="iconFor(r.type)" size="2.5rem" color="accent" />
          <span class="text-caption q-mt-xs">{{ r.filename }}</span>
        </div>

        <q-card-section class="q-pt-sm">
          <h6 class="q-mb-none ellipsis">{{ r.name }}</h6>
          <p class="text-caption text-grey-5 ellipsis">{{ r.description }}</p>
        </q-card-section>

        <q-separator dark />

        <q-card-actions align="right" class="q-pa-sm">
          <q-btn
            flat
            dense
            color="accent"
            icon="visibility"
            no-caps
            @click.stop="$emit('preview', r)"
          />
          <q-btn
            v-if="isOwner"
            flat
            dense
            color="negative"
            icon="delete"
            no-caps
            @click.stop="$emit('delete', r.id)"
          />
        </q-card-actions>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
type Resource = {
  id: string;
  name: string;
  description?: string;
  type: 'image' | 'map' | 'document' | 'audio' | 'video' | 'other';
  filename?: string;
  url: string;
};

defineProps<{
  resources: Resource[];
  isOwner?: boolean;
}>();

defineEmits<{
  (e: 'open', r: Resource): void;
  (e: 'preview', r: Resource): void;
  (e: 'delete', id: string): void;
  (e: 'upload'): void;
}>();

function iconFor(type: Resource['type']) {
  switch (type) {
    case 'map':
      return 'map';
    case 'document':
      return 'description';
    case 'audio':
      return 'audiotrack';
    case 'video':
      return 'movie';
    default:
      return 'insert_drive_file';
  }
}
</script>

<style scoped>
.resources {
  position: relative;
  padding: 2rem;
  background: rgba(25, 25, 45, 0.45);
  border-radius: 1rem;
  border: 1px solid rgba(139, 92, 246, 0.2);
  backdrop-filter: blur(10px);
  box-shadow: 0 0 35px rgba(120, 80, 255, 0.15);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.5rem;
}

/* Carte */
.resource-card {
  background: rgba(30, 25, 50, 0.55);
  border-radius: 1rem;
  border: 1px solid rgba(139, 92, 246, 0.25);
  overflow: hidden;
  transition: all 0.3s ease;
  box-shadow: 0 0 20px rgba(120, 80, 255, 0.15);
}
.resource-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 0 30px rgba(139, 92, 246, 0.35);
}

/* Fichier non image */
.file-preview {
  height: 180px;
  background: rgba(15, 15, 25, 0.6);
  border-bottom: 1px solid rgba(139, 92, 246, 0.2);
}

.preview :deep(img) {
  object-fit: cover;
  filter: brightness(0.85);
}

.empty {
  min-height: 250px;
  justify-content: center;
}
</style>
