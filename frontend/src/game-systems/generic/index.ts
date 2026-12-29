import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { genericAdapter } from './adapter'
import logo from './logo.svg'

gameSystemRegistry.register({
  key: 'generic',
  label: { fr: 'Générique', en: 'Generic' },
  sheetComponent: defineAsyncComponent(() => import('./GenericCharacterSheet.vue')),
  actions: () => import('./actions'),
  adapter: genericAdapter,
  logo,
  summary: {
    fr: "Pour jouer à n'importe quel jeu : le MJ nomme ses caractéristiques et compétences, ses jauges et sa défense, et choisit ses dés (dé + valeur, ou sous la valeur).",
    en: 'To play any game: the GM names their stats and skills, gauges and defense, and picks the dice (die + value, or roll under the value).',
  },
  genres: { fr: ['Générique', 'Sur mesure'], en: ['Generic', 'Custom'] },
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
