import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { simpleJdrAdapter } from './adapter'
import logo from './logo.svg'
import messages from './i18n'

gameSystemRegistry.register({
  key: 'simple-jdr',
  label: 'Simple JDR',
  sheetComponent: defineAsyncComponent(() => import('./SimpleJdrCharacterSheet.vue')),
  adapter: simpleJdrAdapter,
  logo,
  summary: {
    fr: 'Très léger : 4 caractéristiques, un d20, armes, talents, techniques et sorts simples. Idéal pour un one-shot ou une première partie.',
    en: 'Very light: 4 attributes, one d20, weapons, talents, techniques and simple spells. Ideal for a one-shot or a first game.',
  },
  genres: { fr: ['Générique', 'Fantasy', 'Débutants'], en: ['Generic', 'Fantasy', 'Beginners'] },
  messages,
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
