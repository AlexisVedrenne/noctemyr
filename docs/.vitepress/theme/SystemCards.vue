<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'

/** The game systems, with the logo each one has in the app. What for: the texts of systems/index.md, shorter. */
const LOGOS = import.meta.glob<string>('../../../frontend/src/game-systems/*/logo.svg', { eager: true, import: 'default', query: '?url' })
const logo = (key: string) => LOGOS[`../../../frontend/src/game-systems/${key}/logo.svg`]

const SYSTEMS = [
  { key: 'srd5e', page: 'srd5e', name: '5E (SRD 5.2.1)', fr: 'La cinquième édition : création guidée, sorts et créatures.', en: 'Fifth edition: guided creation, spells and creatures.' },
  { key: 'simple-jdr', page: 'd20-express', name: 'D20 Express', fr: 'Des règles courtes, pour débuter ou jouer un soir.', en: 'Short rules, for a first game or a single evening.' },
  { key: 'vestigia', page: 'vestigia', name: 'Vestigia', fr: 'Du narratif : vous décrivez votre intention, sans liste de pouvoirs.', en: 'Narrative play: you describe what you want, no list of powers.' },
  { key: 'les-cendres', page: 'les-cendres', name: 'Les Cendres', fr: 'Survivre après la fin du monde.', en: 'Surviving after the end of the world.' },
  { key: 'generic', page: 'generic', name: { fr: 'Générique', en: 'Generic' }, fr: 'Votre propre jeu : vous nommez les caractéristiques, les jauges et les dés.', en: 'Your own game: you name the abilities, the gauges and the dice.' },
]

const { lang } = useData()
const at = computed(() => (lang.value === 'fr' ? 'fr' : 'en') as 'fr' | 'en')
const cards = computed(() => SYSTEMS.map((s) => ({
  key: s.key, name: typeof s.name === 'string' ? s.name : s.name[at.value], text: s[at.value],
  link: withBase(`${at.value === 'fr' ? '/fr' : ''}/systems/${s.page}`),
})))
</script>

<template>
  <ul class="systems">
    <li v-for="c in cards" :key="c.key" :class="{ own: c.key === 'generic' }">
      <a :href="c.link">
        <img :src="logo(c.key)" alt="" width="56" height="56">
        <span><strong>{{ c.name }}</strong>{{ c.text }}</span>
      </a>
    </li>
  </ul>
</template>

<style scoped>
.systems { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 12px; margin: 20px 0 !important; padding: 0 !important; list-style: none; }
.systems li { margin: 0; }
.systems a { display: flex; align-items: center; gap: 16px; height: 100%; padding: 16px 20px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); font-weight: 400; text-decoration: none; }
.systems a:hover { border-color: var(--vp-c-brand-1); }
.systems a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
.systems img { flex: none; width: 56px; height: 56px; }
.systems span { font-size: 15px; line-height: 1.5; }
.systems strong { display: block; color: var(--vp-c-text-1); font-size: 17px; }
/* The last one is for every other game: the whole row. */
@media (min-width: 720px) { .systems { grid-template-columns: 1fr 1fr; } .own { grid-column: 1 / -1; } }
</style>
