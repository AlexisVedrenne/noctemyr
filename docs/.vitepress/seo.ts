// Search engines and link previews: title, description, official address and other language of every page.
import type { HeadConfig, PageData } from 'vitepress'
import { DESCRIPTIONS } from './descriptions'

/** Official address of the site, also in public/robots.txt. */
export const SITE = 'https://docs.noctemyr.com'

const HOME = ['Noctemyr: free, self-hosted virtual tabletop (VTT)', 'Noctemyr : table virtuelle de jeu de rôle, libre et gratuite'] as const
const GUIDES: Record<string, readonly [string, string]> = {
  play: ['player guide', 'guide du joueur'],
  gm: ['GM guide', 'guide du MJ'],
  systems: ['game systems', 'systèmes de jeu'],
  host: ['self-hosting', 'hébergement'],
  dev: ['technical docs', 'doc technique'],
}

/** "fr/gm/index.md" → its language and its key in DESCRIPTIONS ("gm/index"); nothing for the 404 page. */
function pageOf(relativePath: string) {
  const path = relativePath.replace(/\.md$/, '')
  const fr = path.startsWith('fr/')
  const key = fr ? path.slice(3) : path
  return key in DESCRIPTIONS ? { key, lang: fr ? 1 as const : 0 as const } : null
}

const address = (key: string, lang: 0 | 1) => `${SITE}/${lang ? 'fr/' : ''}${key.replace(/(^|\/)index$/, '$1')}`

export function pageSeo(data: PageData): Partial<PageData> | void {
  const page = pageOf(data.relativePath)
  if (!page) return
  const guide = GUIDES[page.key.split('/')[0]!]
  return {
    description: DESCRIPTIONS[page.key]![page.lang],
    // "Combat" exists for the players and for the GM: the guide tells them apart.
    ...(guide ? { titleTemplate: `:title | Noctemyr, ${guide[page.lang]}` } : { title: HOME[page.lang], titleTemplate: false }),
  }
}

export function pageHead(data: PageData, title: string, description: string): HeadConfig[] {
  const page = pageOf(data.relativePath)
  if (!page) return [['meta', { name: 'robots', content: 'noindex' }]]
  const url = address(page.key, page.lang)
  const image = `${SITE}/shots/${page.lang ? 'fr' : 'en'}/table-gm.webp`
  const meta = (property: string, content: string): HeadConfig => ['meta', { property, content }]
  return [
    ['link', { rel: 'canonical', href: url }],
    ['link', { rel: 'alternate', hreflang: 'en', href: address(page.key, 0) }],
    ['link', { rel: 'alternate', hreflang: 'fr', href: address(page.key, 1) }],
    ['link', { rel: 'alternate', hreflang: 'x-default', href: address(page.key, 0) }],
    meta('og:type', 'website'),
    meta('og:site_name', 'Noctemyr'),
    meta('og:locale', page.lang ? 'fr_FR' : 'en_US'),
    meta('og:url', url),
    meta('og:title', title),
    meta('og:description', description),
    meta('og:image', image),
    meta('og:image:width', '1600'),
    meta('og:image:height', '900'),
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ]
}
