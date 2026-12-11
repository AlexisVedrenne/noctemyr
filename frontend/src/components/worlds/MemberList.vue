<template>
  <section class="members" :aria-label="t('world.memberList.title')">
    <ul class="member-list">
      <!-- The world's creator first. -->
      <li v-if="owner" class="member member--owner">
        <span class="face" :style="{ background: ownerColor }" aria-hidden="true">{{ initialOf(owner.pseudo) }}</span>
        <div class="who">
          <span class="name">{{ owner.pseudo || t('world.memberList.ownerFallback') }}</span>
          <span class="sub">{{ t('world.memberList.ownerSub') }}</span>
        </div>
        <span class="seuil-chip seuil-chip--gm"><q-icon name="mdi-crown" size="12px" />{{ t('world.memberList.roleMj') }}</span>
      </li>
      <li v-for="m in members" :key="m.id" class="member">
        <span class="face" :style="{ background: m.color }" aria-hidden="true">{{ m.initial }}</span>
        <div class="who">
          <span class="name">{{ m.pseudo }}</span>
          <span class="sub">
            <template v-for="(c, i) in m.campaigns" :key="c.id">
              <span class="camp">{{ c.name }}<template v-if="c.gm"> ({{ t('world.memberList.gmShort') }})</template></span><template v-if="i < m.campaigns.length - 1"> · </template>
            </template>
          </span>
        </div>
        <span class="seuil-chip" :class="m.gm ? 'seuil-chip--gm' : 'seuil-chip--player'">
          {{ m.gm ? t('world.memberList.roleGm') : t('world.memberList.rolePlayer') }}
        </span>
      </li>
    </ul>
    <p v-if="!members.length" class="none">{{ t('world.memberList.emptySub') }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';
import type { WorldMember } from './worldMembers';
import { colorFor, initialOf } from 'src/components/home/homeModel';

/** The world's members: its creator, then everyone who plays or runs one of its campaigns. */
const props = defineProps<{ members: WorldMember[]; owner: OwnerDto | null }>();

const { t } = useI18n();
const ownerColor = computed(() => colorFor(props.owner?.id ?? '', null));
</script>

<style scoped>
.member-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-width: 880px; }
.member {
  display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; align-items: center; gap: 16px;
  padding: 12px 16px; border-radius: 8px;
  background: var(--night-1); border: 1px solid var(--line-soft);
}
.member--owner { border-color: var(--line); }
.face {
  width: 44px; height: 44px; border-radius: 50%;
  display: grid; place-items: center;
  font-family: var(--font-display); font-size: 1.25rem; color: #111827;
}
.who { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.name { font-family: var(--font-display); font-size: 1.2rem; color: var(--ink); line-height: 1.2; }
.sub { font-size: 0.75rem; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; }
.camp { white-space: nowrap; }
.none { margin: 16px 0 0; color: var(--ink-muted); }
</style>
