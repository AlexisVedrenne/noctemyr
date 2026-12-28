<script setup lang="ts">
/** A stretch of the road on the roadmap page: the further from today, the less light (level 1 = here, 5 = only an idea). */
defineProps<{ level: 1 | 2 | 3 | 4 | 5 }>()

/** The cards are lit where the pointer is, like a torch on the map. */
function torch(event: PointerEvent) {
  for (const card of (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.road-card')) {
    const box = card.getBoundingClientRect()
    card.style.setProperty('--x', `${event.clientX - box.left}px`)
    card.style.setProperty('--y', `${event.clientY - box.top}px`)
  }
}
</script>

<template>
  <section class="road-stage" :class="`road-stage--${level}`" @pointermove="torch">
    <span class="road-lamp" aria-hidden="true" />
    <slot />
  </section>
</template>

<style scoped>
.road-stage {
  --lamp: var(--vp-c-brand-1);
  --road: var(--vp-c-brand-1);
  --edge: var(--vp-c-divider);
  --style: solid;
  position: relative;
  padding: 0 0 56px 56px;
}
/* The road: a line from this lamp to the next one. */
.road-stage::before { content: ''; position: absolute; top: 20px; bottom: -20px; left: 15px; border-left: 2px var(--style) var(--road); }
.road-stage:last-of-type::before { display: none; }
.road-lamp { position: absolute; top: 4px; left: 0; width: 32px; height: 32px; border: 2px var(--style) var(--lamp); border-radius: 50%; background: var(--vp-c-bg); }
.road-lamp::after { content: ''; position: absolute; inset: 7px; border-radius: 50%; background: var(--lamp); }
.road-stage--1 { --edge: var(--vp-c-brand-1); }
.road-stage--1 .road-lamp { background: var(--vp-c-brand-3); box-shadow: 0 0 0 6px rgba(253, 200, 0, 0.18), 0 0 48px 14px rgba(253, 200, 0, 0.45); }
.road-stage--1 .road-lamp::after { background: #111827; }
.road-stage--2 .road-lamp { box-shadow: 0 0 32px 8px rgba(253, 200, 0, 0.32); }
.road-stage--2 { --road: color-mix(in srgb, var(--vp-c-brand-1) 60%, var(--vp-c-divider)); }
.road-stage--3 { --road: color-mix(in srgb, var(--vp-c-brand-1) 25%, var(--vp-c-text-3)); }
.road-stage--3 .road-lamp::after { display: none; }
.road-stage--4 { --lamp: var(--vp-c-text-3); --road: var(--vp-c-text-3); --style: dashed; }
.road-stage--4 .road-lamp { border-style: solid; }
.road-stage--4 .road-lamp::after { display: none; }
.road-stage--5 { --lamp: var(--vp-c-text-3); --edge: var(--vp-c-text-3); --style: dashed; }
.road-stage--5 .road-lamp::after { display: none; }
.road-stage :deep(h2) { margin: 0 0 8px; padding: 0; border: 0; line-height: 40px; }
.road-stage :deep(h2 + p) { margin: 0 0 20px; color: var(--vp-c-text-2); }
@media (max-width: 640px) { .road-stage { padding: 0 0 40px 44px; } }
</style>
