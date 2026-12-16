<template>
  <span class="cb-portrait" :style="{ '--c': color, width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <img v-if="src" :src="src" alt="" />
    <span v-else>{{ initials }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { mediaUrl } from 'src/utils/mediaUrl';

/**
 * Round portrait of a fighter, ringed with its player's colour (same rule as the
 * initiative strip: player colour, else blue for a player character, red for the GM's).
 */
const props = withDefaults(defineProps<{
  character?: { mediaFileId?: string | null | undefined; owner?: { id?: string | null | undefined } | null | undefined } | null;
  name: string;
  size?: number;
}>(), { character: null, size: 36 });

const campaign = CampaignStore();

const src = computed(() => (props.character?.mediaFileId ? mediaUrl(props.character.mediaFileId, true) : null));
const color = computed(() => {
  const ownerId = props.character?.owner?.id;
  return campaign.currentPlayers.find((pl) => pl.id === ownerId)?.color ?? (ownerId ? '#93B8F5' : '#FCA5A5');
});
const initials = computed(() => props.name.slice(0, 2).toUpperCase());
</script>

<style scoped>
.cb-portrait {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid var(--c);
  background: #04080F;
  color: var(--c);
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.6875rem;
}
.cb-portrait img { width: 100%; height: 100%; object-fit: cover; }
</style>
