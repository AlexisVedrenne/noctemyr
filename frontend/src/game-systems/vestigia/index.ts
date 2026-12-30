import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { vestigiaAdapter } from './adapter'
import logo from './logo.svg'
import messages from './i18n'

gameSystemRegistry.register({
  key: 'vestigia',
  label: 'Vestigia',
  sheetComponent: defineAsyncComponent(() => import('./VestigiaCharacterSheet.vue')),
  actions: () => import('./actions'),
  adapter: vestigiaAdapter,
  logo,
  summary: {
    fr: 'Narratif et libre : pas de liste de sorts, le joueur décrit son intention. 6 attributs, pool de d10, une affinité (feu, gravité, temps…) pour le surnaturel.',
    en: 'Narrative and free-form: no spell list, the player describes their intent. 6 attributes, a d10 pool, an affinity (fire, gravity, time…) for the supernatural.',
  },
  genres: { fr: ['Narratif', 'Pouvoirs', 'Shōnen'], en: ['Narrative', 'Powers', 'Shōnen'] },
  messages,
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
