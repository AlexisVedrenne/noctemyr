import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import BarLinks from './BarLinks.vue'
import Compare from './Compare.vue'
import HeroNote from './HeroNote.vue'
import MenuLogin from './MenuLogin.vue'
import TryDemo from './TryDemo.vue'
import Film from './Film.vue'
import LegalLinks from './LegalLinks.vue'
import RoadCard from './RoadCard.vue'
import RoadStage from './RoadStage.vue'
import Shot from './Shot.vue'
import SystemCards from './SystemCards.vue'
import './seuil.css'
import './roadmap.css'
import './ways.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'nav-bar-content-after': () => h(BarLinks),
    'nav-screen-content-after': () => h(MenuLogin),
    'home-hero-actions-after': () => h(HeroNote),
    'doc-after': () => h(LegalLinks),
  }),
  enhanceApp({ app }) {
    for (const [name, component] of Object.entries({ Compare, Film, RoadCard, RoadStage, Shot, SystemCards, TryDemo })) app.component(name, component)
  },
} satisfies Theme
