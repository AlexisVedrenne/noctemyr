import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import PlayLink from './PlayLink.vue'
import Shot from './Shot.vue'
import './seuil.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, { 'nav-bar-content-after': () => h(PlayLink) }),
  enhanceApp({ app }) { app.component('Shot', Shot) },
} satisfies Theme
