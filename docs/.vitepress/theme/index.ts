import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import BarLinks from './BarLinks.vue'
import HeroNote from './HeroNote.vue'
import MenuLogin from './MenuLogin.vue'
import TryDemo from './TryDemo.vue'
import Film from './Film.vue'
import LegalLinks from './LegalLinks.vue'
import Shot from './Shot.vue'
import './seuil.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'nav-bar-content-after': () => h(BarLinks),
    'nav-screen-content-after': () => h(MenuLogin),
    'home-hero-actions-after': () => h(HeroNote),
    'doc-after': () => h(LegalLinks),
  }),
  enhanceApp({ app }) { app.component('Shot', Shot); app.component('Film', Film); app.component('TryDemo', TryDemo) },
} satisfies Theme
