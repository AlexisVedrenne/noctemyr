<template>
  <button type="button" class="char tilt" :aria-label="label" @click="$emit('open')">
    <span class="portrait" :style="portraitUrl ? undefined : { '--c': color }">
      <img v-if="portraitUrl" :src="portraitUrl" alt="" loading="lazy" />
      <span v-else class="initial" aria-hidden="true">{{ initial }}</span>
    </span>
    <span class="veil" aria-hidden="true" />
    <span v-if="badges.length" class="badges">
      <span v-for="b in badges" :key="b.label" class="seuil-chip seuil-chip--player"><q-icon :name="b.icon" size="12px" />{{ b.label }}</span>
    </span>
    <span class="meta">
      <span v-if="type" class="type">{{ type }}</span>
      <span class="name">{{ name }}</span>
      <span v-if="caption" class="caption"><span v-if="dot" class="dot" :style="{ background: color }" />{{ caption }}</span>
    </span>
    <span class="glare" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
/**
 * A character as a 3:4 portrait (worlds' Characters tab, characters page): its
 * picture, else its initial glowing in its player's colour; type, name, a caption.
 * The tilt comes from `useTilt` on a parent (`.tilt`).
 */
withDefaults(defineProps<{
  name: string;
  label: string;
  type?: string;
  initial: string;
  color: string;
  portraitUrl?: string | null;
  caption?: string | null;
  /** A dot in the player's colour before the caption ("Played by …"). */
  dot?: boolean;
  badges?: { label: string; icon: string }[];
}>(), { type: '', portraitUrl: null, caption: null, dot: false, badges: () => [] });
defineEmits<{ open: [] }>();
</script>

<style scoped>
.char {
  position: relative; display: block; width: 100%; aspect-ratio: 3 / 4;
  padding: 0; border: 1px solid var(--line-soft); border-radius: 8px; overflow: hidden; isolation: isolate;
  background: var(--night-1); cursor: pointer; font: inherit; color: inherit; text-align: left;
  transform-style: preserve-3d; transition: border-color 0.2s, transform 0.25s var(--ease-out);
}
.char:hover { border-color: var(--gold-line); }
.char:focus-visible { border-color: var(--gold); }
/* Without a picture: the initial in the player's colour, glowing on night. */
.portrait {
  --c: var(--gold);
  position: absolute; inset: 0; z-index: -2; display: grid; place-items: center;
  background: var(--night-2);
  background:
    radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--c) 30%, transparent), transparent 62%),
    var(--night-2);
}
.portrait img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.8s var(--ease-out); }
.char:hover .portrait img { transform: scale(1.06); }
.initial { font-family: var(--font-display); font-size: 5rem; color: var(--c); line-height: 1; text-shadow: 0 0 32px rgba(0, 0, 0, 0.6); transform: translateY(-14%); }
.veil { position: absolute; inset: 0; z-index: -1; background: linear-gradient(0deg, rgba(4, 8, 15, 0.95) 0%, rgba(4, 8, 15, 0.5) 34%, rgba(4, 8, 15, 0) 60%); }
.badges { position: absolute; top: 12px; left: 12px; right: 12px; display: flex; flex-wrap: wrap; gap: 4px; }
.badges .seuil-chip { background: rgba(4, 8, 15, 0.72); }
.meta { position: absolute; left: 16px; right: 16px; bottom: 16px; display: flex; flex-direction: column; gap: 4px; }
.type { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gold); }
.name { font-family: var(--font-display); font-size: 1.5rem; line-height: 1.1; color: var(--ink); overflow-wrap: anywhere; }
.caption {
  display: inline-flex; align-items: center; gap: 6px; font-size: 0.75rem; color: #C9D3E8;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.glare {
  position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.16), transparent 60%);
}
.char:hover .glare { opacity: 1; }

@media (max-width: 760px) {
  .name { font-size: 1.2rem; }
  .meta { left: 12px; right: 12px; bottom: 12px; }
  .initial { font-size: 4rem; }
}
</style>
