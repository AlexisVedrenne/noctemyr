import { defineConfig, type DefaultTheme } from 'vitepress'
import { sidebar, type Lang } from './sidebar'
import { pageHead, pageSeo } from './seo'
import { APP, OLD_APP_LINKS, SITE } from './site'

const REPO = 'https://github.com/AlexisVedrenne/noctemyr'

const nav = (lang: Lang): DefaultTheme.NavItem[] => {
  const root = lang === 'fr' ? '/fr' : ''
  const t = lang === 'fr'
    ? ['Joueurs', 'MJ', 'Systèmes de jeu', 'Héberger', 'Technique']
    : ['Players', 'GMs', 'Game systems', 'Host', 'Technical']
  return ['play', 'gm', 'systems', 'host', 'dev'].map((dir, i) => ({
    text: t[i]!, link: `${root}/${dir}/`, activeMatch: `^${root}/${dir}/`,
  }))
}

const search: DefaultTheme.LocalSearchOptions = {
  locales: {
    fr: {
      translations: {
        button: { buttonText: 'Rechercher', buttonAriaLabel: 'Rechercher' },
        modal: {
          displayDetails: 'Afficher le détail', resetButtonTitle: 'Effacer la recherche', backButtonTitle: 'Fermer la recherche',
          noResultsText: 'Aucun résultat pour',
          footer: { selectText: 'ouvrir', navigateText: 'parcourir', closeText: 'fermer' },
        },
      },
    },
  },
}

// English pages live in en/ and are served at the root, French ones in fr/ (same files in both).
export default defineConfig({
  title: 'Noctemyr',
  // GitHub Pages serves a project under /<repository>/: DOCS_BASE=/noctaris/ (see .github/workflows/docs.yml).
  base: process.env.DOCS_BASE ?? '/',
  cleanUrls: true,
  lastUpdated: false,
  sitemap: { hostname: SITE },
  transformPageData: pageSeo,
  transformHead: ({ pageData, title, description }) => pageHead(pageData, title, description),
  srcExclude: ['README.md', 'demo/**'],
  rewrites: { 'en/:rest*': ':rest*' },
  appearance: 'dark',
  head: [
    ['script', {}, OLD_APP_LINKS],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${process.env.DOCS_BASE ?? '/'}logo.svg` }],
    ['meta', { name: 'theme-color', content: '#04080F' }],
  ],
  markdown: { image: { lazyLoading: true } },
  vite: { server: { fs: { allow: ['..'] } } },
  themeConfig: {
    logo: '/logo.svg',
    socialLinks: [{ icon: 'github', link: REPO }],
    search: { provider: 'local', options: search },
  },
  locales: {
    root: {
      label: 'English', lang: 'en',
      description: 'A self-hosted virtual tabletop: maps with walls, lights and fog of war, sheets, dice and combat.',
      themeConfig: {
        nav: nav('en'), sidebar: sidebar('en'), outline: { level: [2, 3], label: 'On this page' },
        footer: { message: `Free software, AGPL-3.0-or-later. Maps by <a href="https://dysonlogos.blog/">Dyson Logos</a>, portraits by several artists: see the credits.<br><a href="/roadmap">Roadmap</a> · <a href="/legal/">Legal notice</a> · <a href="/legal/privacy">Privacy</a> · <a href="${APP}">Log in</a>` },
      },
    },
    fr: {
      label: 'Français', lang: 'fr',
      description: 'Une table virtuelle à héberger soi-même : cartes avec murs, lumières et brouillard, fiches, dés et combat.',
      themeConfig: {
        nav: nav('fr'), sidebar: sidebar('fr'), outline: { level: [2, 3], label: 'Sur cette page' },
        docFooter: { prev: 'Page précédente', next: 'Page suivante' },
        darkModeSwitchLabel: 'Thème', lightModeSwitchTitle: 'Passer au thème clair', darkModeSwitchTitle: 'Passer au thème sombre',
        sidebarMenuLabel: 'Menu', returnToTopLabel: 'Haut de page', langMenuLabel: 'Changer de langue', skipToContentLabel: 'Aller au contenu',
        notFound: { title: 'Page introuvable', quote: "Cette page n'existe pas, ou plus.", linkText: "Retour à l'accueil", linkLabel: "Retour à l'accueil" },
        footer: { message: `Logiciel libre, AGPL-3.0-or-later. Cartes de <a href="https://dysonlogos.blog/">Dyson Logos</a>, portraits de plusieurs artistes : voir les crédits.<br><a href="/fr/roadmap">Roadmap</a> · <a href="/fr/legal/">Mentions légales</a> · <a href="/fr/legal/privacy">Confidentialité</a> · <a href="${APP}">Connexion</a>` },
      },
    },
  },
})
