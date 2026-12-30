import type { DefaultTheme } from 'vitepress'

export type Lang = 'en' | 'fr'
type Page = [path: string, en: string, fr: string]
type Group = [en: string, fr: string, pages: Page[]]

/** One menu for every section; a page listed here must exist in both languages (docs/check.mjs). */
export const MENU: Record<string, Group[]> = {
  play: [
    ['Discover', 'Découvrir', [
      ['play/', 'What is Noctemyr?', "Qu'est-ce que Noctemyr ?"],
      ['play/first-game', 'Your first game as a GM', 'Votre première partie de MJ'],
    ]],
    ['Player guide', 'Guide du joueur', [
      ['play/join', 'Join a game', 'Rejoindre une partie'],
      ['play/table', 'The table', 'La table'],
      ['play/token', 'Your token', 'Votre jeton'],
      ['play/dice-and-chat', 'Dice and chat', 'Dés et chat'],
      ['play/sheet', 'Sheet, inventory, notes', 'Fiche, inventaire, notes'],
      ['play/quick-bar', 'Shortcut bar', 'Barre de raccourcis'],
      ['play/combat', 'Combat', 'Combat'],
      ['play/voice-and-sound', 'Voice and sound', 'Voix et son'],
      ['play/phone', 'On a phone', 'Sur téléphone'],
      ['play/shortcuts', 'Keyboard shortcuts', 'Raccourcis clavier'],
    ]],
    ['About', 'À propos', [
      ['play/credits', 'Credits', 'Crédits'],
      ['roadmap', 'Roadmap', 'Roadmap'],
    ]],
  ],
  gm: [
    ['Prepare', 'Préparer', [
      ['gm/', 'Worlds and campaigns', 'Univers et campagnes'],
      ['gm/players', 'Invite and manage players', 'Inviter et gérer les joueurs'],
      ['gm/maps', 'Maps and levels', 'Cartes et niveaux'],
      ['gm/walls', 'Walls, doors, roofs, stairs', 'Murs, portes, toits, escaliers'],
      ['gm/lights', 'Lights', 'Lumières'],
      ['gm/vision', 'Vision and fog of war', 'Vision et brouillard'],
      ['gm/sky', 'Time and weather', 'Heure et météo'],
    ]],
    ['Bring to life', 'Animer', [
      ['gm/characters', 'Characters and tokens', 'Personnages et jetons'],
      ['gm/shared-characters', 'Characters in several campaigns', 'Personnages dans plusieurs campagnes'],
      ['gm/combat', 'Combat and encounters', 'Combat et rencontres'],
      ['gm/conditions', 'Conditions', 'États'],
      ['gm/music', 'Music and ambience', 'Musique et ambiance'],
      ['gm/journal-and-pins', 'Journal and pins', 'Journal et épingles'],
      ['gm/lore', 'Lore and timeline', 'Lore et chronologie'],
      ['gm/media', 'Images, sounds, space', 'Images, sons, espace'],
    ]],
  ],
  systems: [
    ['Game systems', 'Systèmes de jeu', [
      ['systems/', 'Choose a system', 'Choisir un système'],
      ['systems/generic', 'Generic', 'Générique'],
      ['systems/srd5e', '5E (SRD 5.2.1)', '5E (SRD 5.2.1)'],
      ['systems/d20-express', 'D20 Express', 'D20 Express'],
      ['systems/vestigia', 'Vestigia', 'Vestigia'],
      ['systems/les-cendres', 'Les Cendres', 'Les Cendres'],
    ]],
  ],
  host: [
    ['Install', 'Installer', [
      ['host/', 'Install with Docker', 'Installer avec Docker'],
      ['host/online', 'Put it online', 'Mettre en ligne'],
      ['host/settings', 'Settings', 'Réglages'],
    ]],
    ['Look after it', "S'en occuper", [
      ['host/administration', 'Administration', 'Administration'],
      ['host/update-and-backup', 'Update and back up', 'Mettre à jour et sauvegarder'],
      ['host/security', 'Security and privacy', 'Sécurité et vie privée'],
      ['host/troubleshooting', 'Troubleshooting', 'Dépannage'],
    ]],
  ],
  legal: [
    ['Legal', 'Légal', [
      ['legal/', 'Legal notice', 'Mentions légales'],
      ['legal/privacy', 'Privacy', 'Confidentialité'],
    ]],
  ],
  dev: [
    ['Start', 'Commencer', [
      ['dev/', 'Run the project', 'Lancer le projet'],
      ['dev/architecture', 'Architecture', 'Architecture'],
      ['dev/conventions', 'Conventions', 'Conventions'],
    ]],
    ['In depth', 'En détail', [
      ['dev/server', 'The server', 'Le serveur'],
      ['dev/front', 'The front end', 'Le front'],
      ['dev/map-rendering', 'Drawing the map', 'Le rendu de la carte'],
      ['dev/realtime', 'Real time', 'Le temps réel'],
      ['dev/data', 'Data and migrations', 'Données et migrations'],
      ['dev/access', 'Access rights', "Droits d'accès"],
      ['dev/api', 'REST API', 'API REST'],
    ]],
    ['Contribute', 'Contribuer', [
      ['dev/game-system', 'Add a game system', 'Ajouter un système de jeu'],
      ['dev/translation', 'Translate', 'Traduire'],
      ['dev/tests', 'Tests', 'Tests'],
      ['dev/docs-and-releases', 'Docs and releases', 'Doc et versions'],
    ]],
  ],
}

export function sidebar(lang: Lang): DefaultTheme.SidebarMulti {
  const root = lang === 'fr' ? '/fr/' : '/'
  return Object.fromEntries(Object.entries(MENU).map(([dir, groups]) => [`${root}${dir}/`, groups.map(([en, fr, pages]) => ({
    text: lang === 'fr' ? fr : en,
    items: pages.map(([path, enText, frText]) => ({ text: lang === 'fr' ? frText : enText, link: root + path })),
  }))]))
}
