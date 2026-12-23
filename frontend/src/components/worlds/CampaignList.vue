<template>
  <section class="world-campaigns" :aria-label="t('world.campaignList.title')">
    <div v-if="isOwner" class="bar">
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" class="seuil-gleam create" :label="t('home.createCampaign')" @click="create" />
    </div>

    <div v-if="tables.length" class="rows">
      <TableRow
        v-for="tb in tables"
        :key="tb.id"
        :table="tb"
        manage
        @settings="openSettings(tb.id)"
        @delete="removeCampaign(tb.id, tb.name)"
      />
    </div>
    <div v-else class="seuil-list-empty">
      <p>{{ t('world.campaignList.emptyText') }}</p>
      <p v-if="isOwner" class="hint">{{ t('world.campaignList.emptySubOwner') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import TableRow from 'src/components/campaign/TableRow.vue';
import CampaignForm from 'src/components/form/campaign/CampaignForm.vue';
import { CampaignStore } from 'src/stores/campaign';
import { useCampaignActions } from 'src/composables/campaigns/useCampaignActions';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import type { HomeTable } from 'src/components/home/homeModel';

/** A world's campaigns as table banners; its owner creates, sets up and deletes them here. */
const props = defineProps<{ worldId: string; tables: HomeTable[]; isOwner: boolean }>();
/** The campaigns changed (created, renamed, deleted): the page reads the world again. */
const emit = defineEmits<{ changed: [] }>();

const { t } = useI18n();
const $q = useQuasar();
const campaignStore = CampaignStore();
const { openSettings, removeCampaign } = useCampaignActions();
const { play } = useAmbianceSound();

// The table list comes from the campaign store: any change there (settings closed,
// deletion) shows here at once; the world's members and numbers follow.
watch(() => props.tables.map((tb) => `${tb.id}:${tb.name}:${tb.players.length}`).join('|'), () => emit('changed'));

function create() {
  play('tick');
  $q.dialog({ component: CampaignForm, componentProps: { worldId: props.worldId } })
    .onOk(() => { void campaignStore.fetchAll(); });
}
</script>

<style scoped>
.bar { display: flex; justify-content: flex-end; margin-bottom: 24px; }
.create { min-height: 44px; }
.rows { display: flex; flex-direction: column; gap: 16px; }
</style>
