<template>
  <div
    class="campaign-card"
    role="link"
    tabindex="0"
    :aria-label="$t('campaign.card.open', { name: campaign.name })"
    @click="go"
    @keydown.enter.self="go"
  >

    <!-- Cover -->
    <div class="card-cover">
      <img
        v-if="campaign.cover?.id"
        :src="mediaUrl(campaign.cover.id, true)"
        class="cover-img"
        alt=""
      />
      <div v-else class="cover-placeholder" :style="placeholderStyle" />
      <div class="cover-overlay" />
      <div class="status-badge" :class="`status-badge--${statusKey(campaign.status)}`">
        <span class="status-dot" />
        {{ statusLabel(campaign.status) }}
      </div>
    </div>

    <!-- Body -->
    <div class="card-body">
      <div class="card-title-row">
        <q-icon name="mdi-map" size="16px" class="card-type-icon" />
        <div class="card-name">{{ campaign.name }}</div>
      </div>

      <div v-if="campaign.world?.name" class="card-world">
        <q-icon name="mdi-earth" size="13px" />
        {{ $t('campaign.card.world', { name: campaign.world.name }) }}
      </div>
      <div class="card-desc">{{ campaign.description || $t('common.noDescription') }}</div>

      <div v-if="parsedTags.length" class="card-tags">
        <span v-for="tag in parsedTags" :key="tag" class="card-tag">{{ tag }}</span>
      </div>

      <div class="card-footer">
        <div class="players-count">
          <q-icon name="mdi-account-group" size="15px" />
          <span>{{ campaign.players?.length ?? 0 }} {{ $t('campaign.card.players', campaign.players?.length ?? 0) }}</span>
        </div>
        <div class="card-actions card-actions--visible" @click.stop @keydown.stop>
          <q-btn flat dense round size="sm" icon="mdi-play-circle-outline" class="btn-play"
            :aria-label="$t('campaign.card.tooltipJoin')"
            :to="{ name: 'gameCampaign', params: { id: campaign.id } }">
            <q-tooltip>{{ $t('campaign.card.tooltipJoin') }}</q-tooltip>
          </q-btn>
          <q-btn v-if="isOwner" flat dense round size="sm" icon="mdi-cog" class="btn-edit"
            :aria-label="$t('home.stage.settings')" @click="openSettings(campaign.id ?? '')">
            <q-tooltip>{{ $t('home.stage.settings') }}</q-tooltip>
          </q-btn>
          <q-btn v-if="isOwner" flat dense round size="sm" icon="mdi-delete-outline" class="btn-delete"
            :aria-label="$t('common.tooltipDelete')" @click="deleteCampaign">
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
import loading from 'src/plugin/loading';
import ConfirmDeleteDialog from '../form/ConfirmDeleteDialog.vue';
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import { CampaignStore } from 'src/stores/campaign';
import { useCampaignActions } from 'src/composables/useCampaignActions';
import { mediaUrl } from 'src/utils/mediaUrl';

const { t } = useI18n();
const $q = useQuasar();
const props = defineProps<{
  campaign: CampaignDto;
  isOwner?: boolean;
}>();

const emit = defineEmits(['refresh']);
const router = useRouter();
const campaignStore = CampaignStore();


const parsedTags = computed(() =>
  props.campaign.tags
    ? props.campaign.tags.split(',').map((t) => t.trim()).filter(Boolean)
    : []
);

function statusKey(s?: string | null): string {
  switch (s) {
    case 'Active': return 'active';
    case 'Paused': return 'paused';
    case 'Ended': return 'ended';
    default: return 'prep';
  }
}

function statusLabel(s?: string | null): string {
  switch (s) {
    case 'Active': return t('campaign.card.statusActive');
    case 'Paused': return t('campaign.card.statusPaused');
    case 'Ended': return t('campaign.card.statusEnded');
    default: return t('campaign.card.statusPrep');
  }
}

function go() {
  if (props.campaign.id) {
    void router.push({ name: 'gameCampaign', params: { id: props.campaign.id } });
  }
}

/** Without a cover, a hue derived from the id: the cards stay distinguishable. */
const placeholderStyle = computed(() => {
  let h = 0;
  for (const ch of props.campaign.id ?? '') h = (h * 31 + ch.charCodeAt(0)) % 360;
  return { background: `linear-gradient(135deg, hsl(${h} 45% 30%) 0%, hsl(${(h + 40) % 360} 50% 16%) 100%)` };
});

/** A campaign takes its maps, characters, journal, chat and fights with it: say so, type the name. */
function deleteCampaign() {
  const name = props.campaign.name ?? '';
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('campaign.card.deleteTitle'),
      message: t('campaign.card.deleteMsg', { name }),
      confirmLabel: t('campaign.card.deleteBtn'),
      consequences: [t('campaign.card.deleteContent')],
      confirmName: name,
    },
  }).onOk(() => {
    loading.showLoading(t('campaign.card.deletingMsg', { name }));
    void campaignStore.deleteCampaign(props.campaign.id ?? '').finally(() => {
      loading.hideLoading();
      emit('refresh');
    });
  });
}

// No separate "edit" form: the settings hold name, description, cover, tags and ambiance
// (the edit form sent the campaign without its tags and visibility, which were then lost).
const { openSettings } = useCampaignActions();
</script>

<style scoped lang="scss">
.campaign-card {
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

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 300ms ease;

  .campaign-card:hover & {
    transform: scale(1.04);
  }
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #1E1B4B 0%, #2D1B69 55%, #1A1542 100%);
}

.cover-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 35%, rgba(0, 0, 0, 0.18) 100%);
}

/* ── Status badge ── */
.status-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  gap: 5px;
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
  color: var(--color-text-secondary);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;

  .status-badge--active & {
    background: #10B981;
    box-shadow: 0 0 5px rgba(16, 185, 129, 0.65);
  }
  .status-badge--paused & { background: #F59E0B; }
  .status-badge--ended  & { background: #9CA3AF; }
  .status-badge--prep   & { background: #6366F1; }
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

/* ── Visibility badge ── */
.visibility-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.10);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-secondary);
}

/* ── Tags ── */
.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 10px;
  padding-left: 24px;
}

.card-tag {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.03em;
  color: var(--color-primary);
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(99, 102, 241, 0.18);
  border-radius: 4px;
  padding: 1px 6px;
}

/* ── Footer ── */
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.players-count {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: var(--color-text-muted);
}

.card-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 150ms ease;

  .campaign-card:hover &,
  &.card-actions--visible {
    opacity: 1;
  }
}

.btn-play {
  color: var(--color-primary) !important;
}

.btn-edit {
  color: var(--color-text-muted) !important;
  &:hover { color: var(--color-primary) !important; }
}

.btn-delete {
  color: var(--color-text-muted) !important;
  &:hover { color: var(--color-danger) !important; }
}

/* ── Responsive — touch targets ── */
@media (max-width: 1023px) {
  .card-actions :deep(.q-btn) {
    min-width: 40px;
    min-height: 40px;
  }
}

@media (hover: none) {
  .campaign-card:hover { transform: none; }
}

.card-world {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-muted);
  margin: -2px 0 4px;
}

.campaign-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
