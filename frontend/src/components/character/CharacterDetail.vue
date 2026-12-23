<template>
  <q-dialog :model-value="!!character" maximized transition-show="fade" transition-hide="fade" @hide="$emit('close')">
    <div v-if="character" class="char-page" :class="{ 'char-page--still': reduced }">
      <div class="char-scroll">
        <!-- The stage: its campaign's scenery, the portrait, who it is and where it plays -->
        <section class="char-stage" :aria-labelledby="titleId">
          <AmbianceScene class="char-scene" :ambiance="ambiance" :cover-url="coverUrl" parallax />
          <div class="veil" aria-hidden="true" />
          <!-- In a box: the text-button cartouche (seuil.css) makes flat buttons position: relative. -->
          <div class="back">
            <q-btn flat no-caps icon="mdi-arrow-left" :label="t('common.back')" @click="$emit('close')" />
          </div>

          <div class="char-stage-body">
            <div class="hero-portrait" :style="portraitUrl ? undefined : { '--c': color }">
              <img v-if="portraitUrl" :src="portraitUrl" alt="" />
              <span v-else class="initial" aria-hidden="true">{{ initialOf(character.name) }}</span>
            </div>
            <div class="hero-meta">
              <div class="kicker">
                <span v-if="character.type?.name" class="type">{{ character.type.name }}</span>
                <span v-if="character.isLore" class="seuil-chip seuil-chip--player"><q-icon name="mdi-book-open-variant" size="12px" />{{ t('character.page.loreBadge') }}</span>
                <span v-if="campaigns.length > 1" class="seuil-chip seuil-chip--player"><q-icon name="mdi-link-variant" size="12px" />{{ t('character.page.sharedBadge') }}</span>
              </div>
              <h1 :id="titleId" class="name">{{ character.name }}</h1>
              <div class="where">
                <span v-if="worldName"><q-icon name="mdi-earth" size="16px" />{{ worldName }}</span>
                <span v-if="systemLabel"><q-icon name="mdi-dice-multiple" size="16px" />{{ systemLabel }}</span>
              </div>
              <!-- Each campaign it plays in opens that game. -->
              <ul class="games" :aria-label="t('character.page.campaignsLabel')">
                <li v-for="c in campaigns" :key="c.id">
                  <q-btn
                    unelevated
                    no-caps
                    :color="c.id === campaigns[0]?.id ? 'primary' : undefined"
                    :outline="c.id !== campaigns[0]?.id"
                    icon="mdi-play"
                    class="game"
                    :label="c.name"
                    :aria-label="t('character.page.playIn', { name: c.name })"
                    :to="{ name: 'gameCampaign', params: { id: c.id } }"
                    @click="play('tick')"
                  />
                </li>
              </ul>
            </div>
          </div>
        </section>

        <!-- Sheet, inventory, story: one at a time -->
        <div class="char-tabs-bar">
          <q-tabs
            :model-value="tab"
            no-caps
            inline-label
            align="left"
            class="char-tabs"
            active-class="char-tab--active"
            indicator-color="primary"
            :aria-label="t('character.page.tabsLabel')"
            @update:model-value="pickTab"
          >
            <q-tab name="sheet" icon="mdi-dice-d20" :label="t('character.page.tabs.sheet')" class="char-tab" />
            <q-tab name="inventory" icon="mdi-bag-personal" :label="t('character.page.tabs.inventory')" class="char-tab" />
            <q-tab name="story" icon="mdi-feather" :label="t('character.page.tabs.story')" class="char-tab" />
          </q-tabs>
        </div>

        <div class="char-panel">
          <template v-if="tab !== 'story'">
            <p class="read-only"><q-icon name="mdi-lock-outline" size="16px" />{{ t('character.page.sheetReadOnly') }}</p>
            <!-- Read only: editing happens in the game, where the campaign rules apply. -->
            <div class="sheet-card" :class="{ 'sheet-card--inventory': tab === 'inventory' }">
              <SheetBody
                :character="character"
                :token="null"
                :game-system-key="character.campaign?.gameSystemKey ?? null"
                :campaign-id="null"
                :in-combat="false"
                :target="null"
                :can-edit="false"
                :can-edit-inventory="false"
                :sheet-locked="false"
                :can-give="false"
                :fixed-tab="tab"
                scroll-class="char-sheet-scroll"
              />
            </div>
          </template>
          <template v-else>
            <LoreSection
              v-if="worldId"
              :world-id="worldId"
              :is-owner="true"
              :allow-private="ownsWorld"
              :character-id="character.id"
            />
            <p v-else class="read-only"><q-icon name="mdi-alert-outline" size="16px" />{{ t('character.page.noWorldWarn') }}</p>
          </template>
        </div>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import SheetBody from 'src/components/game/sheet/SheetBody.vue';
import LoreSection from 'src/components/worlds/LoreSection.vue';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { initialOf } from 'src/components/home/homeModel';

type CharacterTab = 'sheet' | 'inventory' | 'story';

/**
 * A character's page (full-screen window over the characters page): its campaign's
 * animated scenery and music, its portrait, its campaigns (each opens the game),
 * then its sheet, inventory (read only) and story.
 */
const props = defineProps<{
  character: CharacterDto | null;
  ambiance: AmbianceKey;
  coverUrl: string | null;
  portraitUrl: string | null;
  color: string;
  worldId: string | null;
  worldName: string;
  /** The user owns its world: their lore may stay private. */
  ownsWorld: boolean;
}>();
defineEmits<{ close: [] }>();

const { t } = useI18n();
const { setAmbiance, play } = useAmbianceSound();
const { reduced } = useReducedMotion();
const titleId = `char-title-${Math.random().toString(36).slice(2, 8)}`;

const tab = ref<CharacterTab>('sheet');
function pickTab(value: string | number) {
  const next = String(value) as CharacterTab;
  if (next === tab.value) return;
  play('page');
  tab.value = next;
}

/** Its campaigns, its home campaign first. */
const campaigns = computed(() => {
  const c = props.character;
  if (!c) return [];
  const list = c.campaigns?.length ? [...c.campaigns] : (c.campaign?.id ? [{ id: c.campaign.id, name: c.campaign.name ?? '', isOrigin: true }] : []);
  return list.sort((a, b) => Number(b.isOrigin) - Number(a.isOrigin));
});
const systemLabel = computed(() => {
  const key = props.character?.campaign?.gameSystemKey;
  return key ? gameSystemRegistry.getLabel(key) : '';
});

// Opened: its campaign's music; closed or left: silence (the list has none).
watch(() => (props.character ? props.ambiance : null), (key) => {
  setAmbiance(key);
  if (key) tab.value = 'sheet';
}, { immediate: true });
onBeforeUnmount(() => setAmbiance(null));
</script>

<style scoped>
.char-page { height: 100vh; background: var(--night-0); color: var(--ink); }
.char-scroll { height: 100%; overflow-y: auto; }

/* --- The stage --- */
.char-stage { position: relative; min-height: max(52vh, 440px); overflow: hidden; isolation: isolate; background: #000; display: flex; align-items: flex-end; }
.char-scene { position: absolute; inset: 0; }
.veil {
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background:
    linear-gradient(90deg, rgba(4, 8, 15, 0.9) 0%, rgba(4, 8, 15, 0.55) 40%, rgba(4, 8, 15, 0) 75%),
    linear-gradient(0deg, var(--night-0) 0%, rgba(4, 8, 15, 0.6) 24%, rgba(4, 8, 15, 0) 55%);
}
.back { position: absolute; z-index: 6; top: 16px; left: 24px; }
.back .q-btn { color: var(--ink); min-height: 44px; }
.char-stage-body {
  position: relative; z-index: 5; width: 100%;
  display: flex; align-items: flex-end; gap: 32px; padding: 96px 48px 40px;
  animation: char-up 0.8s var(--ease-out) both;
}
@keyframes char-up { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
.hero-portrait {
  --c: var(--gold);
  flex: none; width: 220px; aspect-ratio: 3 / 4; border-radius: 8px; overflow: hidden;
  border: 1px solid var(--gold-line); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
  display: grid; place-items: center;
  background: var(--night-2);
  background:
    radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--c) 30%, transparent), transparent 62%),
    var(--night-2);
}
.hero-portrait img { width: 100%; height: 100%; object-fit: cover; }
.initial { font-family: var(--font-display); font-size: 6rem; line-height: 1; color: var(--c); text-shadow: 0 0 32px rgba(0, 0, 0, 0.6); }
.hero-meta { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.kicker { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.type { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold); }
.name {
  margin: 0; font-family: var(--font-display); font-weight: 400;
  font-size: clamp(2.6rem, 5vw, 4.5rem); line-height: 1.05; color: var(--ink);
  text-shadow: 0 4px 32px rgba(0, 0, 0, 0.6); overflow-wrap: anywhere;
}
.where { display: flex; flex-wrap: wrap; gap: 8px 24px; color: var(--ink-muted); }
.where span { display: inline-flex; align-items: center; gap: 6px; }
.where .q-icon { color: var(--gold); }
.games { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 12px; }
.game { min-height: 44px; }
.game.q-btn--outline { color: var(--ink); background: rgba(4, 8, 15, 0.6); }

/* --- Tabs, stuck under the top once scrolled --- */
.char-tabs-bar { position: sticky; top: 0; z-index: 10; background: rgba(4, 8, 15, 0.96); border-bottom: 1px solid var(--line-soft); padding: 0 40px; }
.char-tab { min-height: 56px; padding: 0 16px; color: var(--ink-muted); font-family: var(--font-display); }
.char-tab :deep(.q-tab__label) { font-size: 1.05rem; font-weight: 400; }
.char-tab :deep(.q-tab__icon) { font-size: 18px; }
.char-tab :deep(.q-tab__indicator) { height: 2px; }
.char-tab--active { color: var(--gold); }

.char-panel { padding: 32px 48px 64px; max-width: 1120px; }
.read-only { display: flex; align-items: center; gap: 8px; margin: 0 0 16px; color: var(--ink-muted); font-size: 0.875rem; }
.sheet-card { border: 1px solid var(--line-soft); border-radius: 8px; background: var(--night-1); overflow: hidden; }
.sheet-card :deep(.char-sheet-scroll) { height: min(640px, 64vh); }
.sheet-card--inventory :deep(.char-sheet-scroll) { height: min(420px, 50vh); }

/* Less motion: no entrance. */
.char-page--still .char-stage-body { animation: none; }

@media (max-width: 760px) {
  .char-stage-body { flex-direction: column; align-items: flex-start; gap: 16px; padding: 72px 16px 24px; }
  .hero-portrait { width: 132px; }
  .initial { font-size: 4rem; }
  .back { left: 8px; top: 8px; }
  .char-tabs-bar { padding: 0; }
  .char-panel { padding: 24px 16px 96px; }
}
</style>
