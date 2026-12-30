import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { srd5eAdapter } from './adapter'
import logo from './logo.svg'
import messages from './i18n'
import { hasXpToAward } from './xp'

// Fifth edition rules of the System Reference Document 5.2.1 (CC-BY-4.0); the attribution is in rules.*.md and NOTICE.md.
gameSystemRegistry.register({
  key: 'srd5e',
  label: '5E (SRD 5.2.1)',
  sheetComponent: defineAsyncComponent(() => import('./Srd5eCharacterSheet.vue')),
  actions: () => import('./actions'),
  adapter: srd5eAdapter,
  logo,
  theme: { accent: '#E8B04A' },
  summary: {
    fr: "Compatible avec la cinquième édition : les règles du SRD 5.2.1. Six caractéristiques, un d20, Avantage et Désavantage, 12 classes, 9 espèces ; la fiche calcule maîtrise, compétences, sauvegardes, CA, PV et emplacements de sorts.",
    en: 'Compatible with fifth edition: the rules of the SRD 5.2.1. Six abilities, a d20, Advantage and Disadvantage, 12 classes, 9 species; the sheet computes proficiency, skills, saves, AC, HP and spell slots.',
  },
  genres: { fr: ['Fantasy', 'Héroïque', '5E'], en: ['Fantasy', 'Heroic', '5E'] },
  messages,
  actorCatalog: {
    label: { fr: 'Créature du SRD', en: 'SRD creature' },
    icon: 'mdi-paw',
    dialog: defineAsyncComponent(() => import('./Srd5eCreaturePicker.vue')),
  },
  combatReward: {
    label: { fr: 'Donner les PX', en: 'Award XP' },
    icon: 'mdi-star-four-points',
    dialog: defineAsyncComponent(() => import('./Srd5eXpAward.vue')),
    offerAtEnd: hasXpToAward,
  },
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
