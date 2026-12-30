import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { lesCendresAdapter } from './adapter'
import logo from './logo.svg'
import messages from './i18n'

gameSystemRegistry.register({
  key: 'les-cendres',
  label: 'Les Cendres',
  sheetComponent: defineAsyncComponent(() => import('./LesCendresCharacterSheet.vue')),
  actions: () => import('./actions'),
  adapter: lesCendresAdapter,
  logo,
  summary: {
    fr: 'Survie post-apocalyptique : 2d6 + modificateur, succès / succès avec un coût / complication. Eau, nourriture, munitions, fatigue, radiation et mutations.',
    en: 'Post-apocalyptic survival: 2d6 + modifier, success / success at a cost / complication. Water, food, ammo, fatigue, radiation and mutations.',
  },
  genres: { fr: ['Post-apo', 'Survie'], en: ['Post-apocalyptic', 'Survival'] },
  messages,
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
