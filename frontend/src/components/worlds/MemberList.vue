<template>
  <section class="members-section">
    <!-- Header -->
    <div class="section-header">
      <div class="header-left">
        <h3 class="section-title">{{ $t('world.memberList.title') }}</h3>
      </div>
      <span class="count-pill">{{ totalCount }}</span>
    </div>

    <!-- Empty -->
    <div v-if="!owner && !members?.length" class="empty-state">
      <div class="empty-icon-wrap">
        <q-icon name="mdi-account-multiple-outline" size="2rem" class="empty-icon" />
      </div>
      <div class="empty-title">{{ $t('world.memberList.emptyTitle') }}</div>
      <div class="empty-sub">{{ $t('world.memberList.emptySub') }}</div>
    </div>

    <!-- Liste -->
    <div v-else class="members-list">
      <!-- Owner -->
      <div v-if="owner" class="member-row member-row--owner">
        <div class="member-avatar" :style="{ background: avatarColor(owner.pseudo ?? 'M') }">
          {{ initials(owner.pseudo ?? '') }}
        </div>
        <div class="member-info">
          <div class="member-name">{{ owner.pseudo || $t('world.memberList.ownerFallback') }}</div>
          <div class="member-sub">{{ $t('world.memberList.ownerSub') }}</div>
        </div>
        <div class="member-role member-role--mj">
          <q-icon name="mdi-crown-outline" size="12px" class="role-icon" />
          {{ $t('world.memberList.roleMj') }}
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
          <div class="member-name">{{ m.pseudo || $t('world.memberList.rolePlayer') }}</div>
          <div class="member-sub">{{ $t('world.memberList.rolePlayer') }}</div>
        </div>
        <div class="member-role member-role--player">
          {{ $t('world.memberList.rolePlayer') }}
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
  '#6366F1', '#7C3AED', '#EC4899', '#F59E0B', '#10B981',
  '#0EA5E9', '#8B5CF6', '#F43F5E', '#14B8A6',
];

function avatarColor(name: string): string {
  const idx = (name.charCodeAt(0) ?? 0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx] ?? AVATAR_COLORS[0]!;
}
</script>

<style scoped lang="scss">
.members-section {
  color: var(--color-text-primary);
  max-width: 560px;
  margin: 0 auto;
}

/* ── Header ── */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-icon {
  color: var(--color-primary);
  opacity: 0.75;
  flex-shrink: 0;
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.4rem;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 0;
  line-height: 1.2;
}

.count-pill {
  font-family: 'Inter', sans-serif;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-primary);
  background: var(--color-primary-dim);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: var(--radius-full);
  padding: 2px 10px;
  line-height: 1.6;
}

/* ── Empty ── */
.empty-state {
  padding: 60px 0;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.empty-icon-wrap {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.empty-icon {
  color: var(--color-text-muted);
}

.empty-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: var(--color-text-secondary);
}

.empty-sub {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

/* ── Liste ── */
.members-list {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  box-shadow: 0 2px 12px rgba(99, 102, 241, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04);
  border-radius: var(--radius-md);
  overflow: hidden;
}

/* ── Row ── */
.member-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
  transition: background 120ms ease;

  &:hover {
    background: var(--color-primary-soft);
  }

  &--owner {
    background: var(--color-primary-dim);

    &:hover {
      background: rgba(99, 102, 241, 0.14);
    }
  }
}

.member-separator {
  height: 1px;
  background: var(--color-border);
  margin: 0;
}

/* ── Avatar ── */
.member-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', sans-serif;
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.03em;
}

/* ── Info ── */
.member-info {
  flex: 1;
  min-width: 0;
}

.member-name {
  font-family: 'Inter', sans-serif;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.3;
}

.member-sub {
  font-family: 'Inter', sans-serif;
  font-size: 0.72rem;
  color: var(--color-text-muted);
  margin-top: 2px;
}

/* ── Role badge ── */
.member-role {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: 'Inter', sans-serif;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 3px 10px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
  line-height: 1.4;

  &--mj {
    background: var(--color-primary-dim);
    border: 1px solid rgba(99, 102, 241, 0.25);
    color: var(--color-primary);
  }

  &--player {
    background: var(--color-bg-subtle);
    border: 1px solid var(--color-border-strong);
    color: var(--color-text-secondary);
  }
}

.role-icon {
  flex-shrink: 0;
}
</style>
