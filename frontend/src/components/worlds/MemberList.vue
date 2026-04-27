<template>
  <section class="members-section">
    <!-- Header -->
    <div class="section-header">
      <div class="row items-center q-gutter-sm">
        <q-icon name="group" color="accent" size="22px" />
        <h3 class="section-title">Membres</h3>
        <q-badge outline color="accent" :label="`${totalCount} au total`" class="q-ml-sm" />
      </div>
    </div>

    <!-- Empty -->
    <div v-if="!owner && !members?.length" class="empty-state column items-center">
      <q-icon name="groups" size="4rem" color="grey-8" />
      <p class="empty-text q-mt-md">Aucun membre associé à cet univers.</p>
    </div>

    <!-- Liste -->
    <div v-else class="members-list">
      <!-- Owner -->
      <div v-if="owner" class="member-row member-row--owner">
        <div class="member-avatar" :style="{ background: avatarColor(owner.pseudo ?? 'M') }">
          {{ initials(owner.pseudo ?? '') }}
        </div>
        <div class="member-info">
          <div class="member-name">{{ owner.pseudo || 'Maître du Jeu' }}</div>
          <div class="member-sub">Créateur de l'univers</div>
        </div>
        <div class="member-role member-role--mj">
          <q-icon name="workspace_premium" size="12px" class="q-mr-xs" />
          MJ
        </div>
      </div>

      <div v-if="owner && members?.length" class="member-separator" />

      <!-- Joueurs -->
      <div
        v-for="m in members"
        :key="m.id ?? ''"
        class="member-row"
      >
        <div class="member-avatar" :style="{ background: avatarColor(m.pseudo ?? '?') }">
          {{ initials(m.pseudo ?? '') }}
        </div>
        <div class="member-info">
          <div class="member-name">{{ m.pseudo || 'Joueur' }}</div>
          <div class="member-sub">Joueur</div>
        </div>
        <div class="member-role member-role--player">
          Joueur
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';
import type { UserDto } from 'src/interfaces/api/user/userDto';

const props = defineProps<{
  members?: UserDto[];
  owner?: OwnerDto | null;
}>();

const totalCount = computed(() => (props.owner ? 1 : 0) + (props.members?.length ?? 0));

function initials(name: string): string {
  if (!name) return '?';
  return name.slice(0, 2).toUpperCase();
}

const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
];

function avatarColor(name: string): string {
  const idx = (name.charCodeAt(0) ?? 0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx] ?? '#e55b13';
}
</script>

<style scoped lang="scss">
.members-section {
  color: #f0e8d8;
  max-width: 560px;
  margin: 0 auto;
}

.section-header {
  margin-bottom: 20px;
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.4rem;
  font-weight: 400;
  color: #f0e8d8;
  margin: 0;
}

.empty-state {
  padding: 60px 0;
  text-align: center;
}

.empty-text {
  color: #a08060;
  font-size: 0.9rem;
}

.members-list {
  background: rgba(26, 18, 9, 0.7);
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 10px;
  overflow: hidden;
  backdrop-filter: blur(10px);
}

.member-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  transition: background 120ms ease;

  &:hover {
    background: rgba(229, 91, 19, 0.04);
  }

  &--owner {
    background: rgba(201, 162, 39, 0.05);

    &:hover {
      background: rgba(201, 162, 39, 0.08);
    }
  }
}

.member-separator {
  height: 1px;
  background: rgba(229, 91, 19, 0.08);
  margin: 0 16px;
}

.member-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.9);
  letter-spacing: 0.03em;
}

.member-info {
  flex: 1;
  min-width: 0;
}

.member-name {
  font-size: 0.88rem;
  font-weight: 600;
  color: #f0e8d8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-sub {
  font-size: 0.72rem;
  color: #6b5740;
  margin-top: 1px;
}

.member-role {
  display: flex;
  align-items: center;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: 3px 9px;
  border-radius: 20px;
  flex-shrink: 0;

  &--mj {
    background: rgba(201, 162, 39, 0.15);
    border: 1px solid rgba(201, 162, 39, 0.35);
    color: #c9a227;
  }

  &--player {
    background: rgba(229, 91, 19, 0.1);
    border: 1px solid rgba(229, 91, 19, 0.25);
    color: #e55b13;
  }
}
</style>
