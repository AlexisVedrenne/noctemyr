import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { simpleJdrAdapter } from './adapter'
import logo from './logo.svg'
import messages from './i18n'

gameSystemRegistry.register({
  key: 'simple-jdr', // its first name; saved in campaigns, so it stays
  label: 'D20 Express',
  sheetComponent: defineAsyncComponent(() => import('./SimpleJdrCharacterSheet.vue')),
  actions: () => import('./actions'),
  adapter: simpleJdrAdapter,
  logo,
  summary: {
    fr: 'Règles courtes : 4 caractéristiques, un dé à 20 faces (d20), armes, talents, techniques et sorts simples. Idéal pour un one-shot ou une première partie.',
    en: 'Short rules: 4 attributes, a 20-sided die (d20), weapons, talents, techniques and simple spells. Ideal for a one-shot or a first game.',
  },
  genres: { fr: ['Générique', 'Fantasy', 'Débutants'], en: ['Generic', 'Fantasy', 'Beginners'] },
  messages,
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
