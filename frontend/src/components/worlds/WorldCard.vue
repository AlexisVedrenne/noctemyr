<template>
  <div
    class="world-card"
    role="link"
    tabindex="0"
    :aria-label="$t('world.card.open', { name: world.name })"
    @click="goToDetail"
    @keydown.enter.self="goToDetail"
  >

    <!-- Cover -->
    <div class="card-cover">
      <div
        class="cover-bg"
        :style="world.cover?.id ? { backgroundImage: `url(${mediaUrl(world.cover.id)})` } : placeholderStyle"
        :class="{ 'cover-placeholder': !world.cover?.id }"
      />
      <div class="cover-overlay" />
      <div class="type-badge" :class="`type-badge--${type}`">
        <q-icon :name="type === 'owned' ? 'mdi-crown-outline' : 'mdi-account-arrow-right-outline'" size="12px" />
        {{ type === 'owned' ? $t('world.card.typeBadgeOwned') : $t('world.card.typeBadgeShared') }}
      </div>
    </div>

    <!-- Body -->
    <div class="card-body">
      <div class="card-title-row">
        <q-icon name="mdi-earth" size="16px" class="card-type-icon" />
        <div class="card-name">{{ world.name }}</div>
      </div>

      <div class="card-desc">{{ world.description || $t('common.noDescription') }}</div>

      <div class="card-footer">
        <div class="card-spacer" />
        <div v-if="type === 'owned'" class="card-actions card-actions--visible" @click.stop @keydown.stop>
          <q-btn flat dense round size="sm" icon="mdi-pencil-outline" class="btn-edit" :aria-label="$t('common.tooltipEdit')" @click="editWorld">
            <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
          </q-btn>
          <q-btn flat dense round size="sm" icon="mdi-delete-outline" class="btn-delete" :aria-label="$t('common.tooltipDelete')" @click="deleteWorld">
            <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
          </q-btn>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import dialog from 'src/plugin/dialog';
import loading from 'src/plugin/loading';
import WorldForm from '../form/world/WorldForm.vue';
import ConfirmDeleteDialog from '../form/ConfirmDeleteDialog.vue';
import { mediaUrl } from 'src/utils/mediaUrl';

const props = defineProps<{
  world: Partial<WorldDto>;
  type: 'owned' | 'shared';
}>();

const { t } = useI18n();
const $q = useQuasar();
const campaignStore = CampaignStore();

/** Without a cover, a hue derived from the id: the cards stay distinguishable. */
const placeholderStyle = computed(() => {
  const id = props.world.id ?? '';
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return { background: `linear-gradient(135deg, hsl(${h} 45% 30%) 0%, hsl(${(h + 40) % 360} 50% 16%) 100%)` };
});
const router = useRouter();
const worldStore = WorldStore();

async function goToDetail() {
  await router.push({ name: 'worldDetail', params: { id: props.world.id } });
}

/** Deleting a world takes its campaigns and lore with it (cascade): say so, and make the user type the name when campaigns go too. */
function deleteWorld() {
  const name = props.world.name ?? '';
  const campaigns = campaignStore.ownedCampaigns.filter((c) => (c.worldId ?? c.world?.id) === props.world.id).length;
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('world.card.deleteTitle'),
      message: t('world.card.deleteMsg', { name }),
      confirmLabel: t('world.card.deleteBtn'),
      consequences: [
        ...(campaigns ? [t('world.card.deleteCampaigns', campaigns)] : []),
        t('world.card.deleteLore'),
      ],
      confirmName: campaigns ? name : '',
    },
  }).onOk(() => {
    loading.showLoading(t('world.card.deletingMsg', { name }));
    void worldStore.deleteWorld(props.world.id!).finally(() => {
      loading.hideLoading();
      void campaignStore.fetchAll();
    });
  });
}

function editWorld() {
  dialog.showDialogComponent(
    WorldForm,
    async () => {},
    { world: props.world, mode: 'edit' } as unknown as Record<string, unknown>,
  );
}
</script>

<style scoped lang="scss">
.world-card {
  background: var(--color-bg-card);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow:
    0 2px 8px rgba(99, 102, 241, 0.06),
    0 0 0 1px rgba(99, 102, 241, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);

  &:hover {
    border-color: var(--color-border-hover);
    transform: translateY(-3px);
    box-shadow:
      0 8px 24px rgba(99, 102, 241, 0.12),
      0 0 0 1px rgba(99, 102, 241, 0.16),
      inset 0 1px 0 rgba(255, 255, 255, 0.90);
  }
}

/* ── Cover ── */
.card-cover {
  position: relative;
  height: 140px;
  overflow: hidden;
}

.cover-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  transition: transform 300ms ease;

  .world-card:hover & {
    transform: scale(1.04);
  }
}

.cover-placeholder {
  background: linear-gradient(135deg, #2D1B69 0%, #1E1B4B 50%, #1A1542 100%);
}

.cover-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 35%, rgba(0, 0, 0, 0.18) 100%);
}

/* ── Type badge ── */
.type-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  border-radius: 99px;
  padding: 3px 10px 3px 7px;
  background: rgba(255, 255, 255, 0.90);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.10);

  &--owned {
    color: #6366F1;
  }

  &--shared {
    color: #7C3AED;
  }
}

/* ── Body ── */
.card-body {
  padding: 14px 16px 14px;
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 5px;
}

.card-type-icon {
  color: var(--color-primary);
  opacity: 0.55;
  flex-shrink: 0;
}

.card-name {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-desc {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: var(--color-text-muted);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 12px;
  min-height: 2.25em;
  padding-left: 24px;
}

/* ── Footer ── */
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 28px;
}

.card-spacer { flex: 1; }

.card-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 150ms ease;

  .world-card:hover &,
  &.card-actions--visible {
    opacity: 1;
  }
}

.btn-edit {
  color: var(--color-text-muted) !important;
  &:hover { color: var(--color-primary) !important; }
}

.btn-delete {
  color: var(--color-text-muted) !important;
  &:hover { color: var(--color-danger) !important; }
}

@media (max-width: 1023px) {
  .card-actions :deep(.q-btn) {
    min-width: 40px;
    min-height: 40px;
  }
}
</style>
