# Noctemyr — Direction « Le Seuil » (design immersif + son)

> Règles issues de la maquette validée par l'utilisateur le 10 déc. 2026 : [`documents/maquettes/accueil-v3.html`](../maquettes/accueil-v3.html) (s'ouvre dans un navigateur, « Franchir le seuil » active le son).
> Base : skill de design « fantasy » (awesome-design-skills), recherches sur les tables virtuelles, les lanceurs de jeux et le sound design (sources en fin de document).
> Statut : **direction retenue pour toute l'appli hors partie** (décision du 10 déc. 2026), appliquée par étapes : plan et avancement dans [`../feature-le-seuil.md`](../feature-le-seuil.md). Étapes 1 à 5 faites (jetons, polices, rail ; son ; ambiances ; **accueil**, `pages/home/IndexPage.vue` + `components/home/` ; **écran d'entrée** et **« Animations réduites »**) ; les autres pages suivent à l'étape 6.

---

## 1. Intention

L'accueil n'est pas un tableau de bord : c'est **le seuil de la table**. On arrive dans la scène de sa dernière partie, on entend son ambiance, on y retourne en un clic. Tout le reste (autres tables, héros, univers) se lit en dessous.

Trois principes :
1. **Une scène vivante, une action évidente** : « Reprendre la partie » est le seul bouton doré de l'écran.
2. **Le mouvement et le son servent l'ambiance, jamais la lecture** : ils restent derrière le texte, coupables, et ne coûtent rien quand on ne les regarde pas.
3. **Rien n'est imposé** : son coupé tant que l'utilisateur ne l'a pas choisi, animations réduites si le système le demande.

---

## 2. Jetons de design

Thème **sombre uniquement** pour ces écrans (une nuit), dérivé du skill « fantasy ».

| Jeton | Valeur | Usage |
|---|---|---|
| `--primary` | `#0250CC` | Boutons secondaires pleins (« Jouer »), interrupteurs actifs |
| `--primary-hover` | `#1A66E0` | Survol |
| `--gold` | `#FDC800` | Action principale, élément actif, chiffres — **en fond ou en accent, jamais en texte sur fond clair** |
| `--gold-hover` | `#FFD633` | Survol doré |
| `--gold-line` | `#B38D00` | Ombre portée des boutons dorés, bordures dorées |
| `--night-0` | `#04080F` | Fond de page |
| `--night-1` | `#0A1630` | Surfaces (lignes, cartes, rail) |
| `--night-2` | `#10214A` | Surfaces relevées, élément actif du rail |
| `--line` | `rgba(253,200,0,.18)` | Filets dorés |
| `--line-soft` | `rgba(255,255,255,.08)` | Bordures neutres |
| `--ink` | `#F3F5FA` | Texte principal (17:1 sur `--night-0`) |
| `--ink-muted` | `#AEB9D3` | Texte secondaire (8,9:1) |

États (puces) : texte clair sur fond teinté, jamais de texte blanc sur vert / orange vif.
`En cours` `#4ADE80` sur vert 18 % · `Préparation` `#93B8F5` sur bleu 25 % · `En pause` `#FBBF24` sur ambre 18 % · `MJ` texte `#111827` sur or.

Espacement : grille de 8 px (`8 / 16 / 24 / 32 / 40 / 48 / 64`). Rayons : `4 px` (puces), `8 px` (tout le reste).

### Typographie

| Rôle | Police | Tailles |
|---|---|---|
| Titres, boutons, noms (personnages, tables, univers), textes courts d'ambiance | **New Rocker** | 16 / 20 / 24 / 32 / 72 (titre de scène) |
| Libellés, métadonnées, chiffres secondaires, champs | **IBM Plex Mono** | 12 / 14 |

New Rocker est une gothique décorative : **jamais de paragraphe de plus de deux lignes** dans cette police. Écart volontaire au skill (qui la met partout), pour la lisibilité.
Un titre animé lettre par lettre garde ses **mots insécables** (sinon il se coupe au milieu d'un mot).

---

## 3. Disposition

```
┌──┬──────────────────────────────────────────────────────────┐
│  │ Bonsoir, Eldrin            [Rechercher… /] [♫] [+ Créer] │
│R │ ───────────────── SCÈNE (100 vh) ──────────────────────  │
│A │  Votre dernière table · En cours · MJ       ┌─────────┐  │
│I │  La Couronne de Cendres                     │Compagnie│  │
│L │  ─◇─  univers · système · modifiée          │ 4 persos│  │
│  │  pitch (2 lignes)                           └─────────┘  │
│  │  [▶ Reprendre la partie] [Journal] [⚙]                   │
│  │  ┃ [vignette] [vignette] [vignette] [+ Nouvelle]  Défiler │
│  ├──────────────────────────────────────────────────────────┤
│  │ Vos tables [Je mène | Je joue] ──────  │ Vos héros       │
│  │ ▭ bannière horizontale                 │ ◯ ◯ [+]         │
│  │ ▭ bannière horizontale                 │ Rejoindre (lien)│
│  ├──────────────────────────────────────────────────────────┤
│  │ Vos univers : 3 grandes tuiles illustrées                │
└──┴──────────────────────────────────────────────────────────┘
```

- **Rail** de 80 px (icônes 24 px, cible 56 px, nom en infobulle au survol et au focus, élément actif = barre dorée à gauche). En bas sous 760 px.
- **Scène** : 100 vh (720 px minimum). Texte à gauche sur un voile dégradé, compagnie à droite (masquée sous 1200 px), pellicule en bas.
- **Pellicule** : les tables en vignettes 224 × 128 ; un clic change la scène (pas de navigation). La table active est relevée de 10 px avec un contour doré.
- **Vos tables** : onglets **Je mène / Je joue** (rôle dans la campagne), bannières horizontales (décor à gauche, titre, puces, joueurs, bouton). Pour une table où l'on joue : « MJ : <pseudo> ».
- **Vos héros** : portraits des personnages du joueur. **Rejoindre une table** : champ où coller un lien d'invitation.
- **Vos univers** : tuiles de 300 px de haut, badge « Le vôtre » / « Partagé avec vous », nombre de campagnes, d'articles de lore, d'événements.

---

## 4. Mouvement

| Élément | Effet | Durée |
|---|---|---|
| Seuil (entrée) | emblème qui se dessine, lettres qui apparaissent, puis la scène « s'approche » (zoom 1,18 → 1) | 3 s, **une fois par session** |
| Scène | décor en couches qui suit la souris (profondeur), halo de lanterne qui suit le curseur | lissé, continu |
| Changement de table | le nouveau décor s'ouvre en cercle depuis la vignette cliquée, l'ancien recule | 1,1 s |
| Titre | lettres qui montent du flou, 28 ms d'écart | ~0,8 s |
| Compagnie | personnages un par un, 80 ms d'écart | 0,6 s |
| Cartes | inclinaison 3D + reflet sous le curseur | immédiat |
| Sections | apparition au défilement | 0,9 s |

Courbe par défaut : `cubic-bezier(.2,.8,.2,1)`.

### Règles de performance (mesurées : 3 → 60 images/s)

La première version ramait ; ces règles sont **obligatoires** :

1. **N'animer que `transform` et `opacity`** d'un élément entier. Jamais d'animation à l'intérieur d'un grand SVG (un `<path>` qui tourne redessine tout le SVG à chaque image) : mettre l'élément animé dans son propre calque.
2. **Pas de `backdrop-filter`** au-dessus d'un décor animé (le flou est recalculé à chaque image) : fonds opaques à 80-90 %.
3. **Pas de `filter` / `drop-shadow` / `shadowBlur` animés.** Lueurs = sprite dessiné une fois puis recopié (`drawImage`).
4. **Particules** : canvas à la résolution de l'écran 1:1 (pas ×2 sur Retina), 40 à 120 particules, en pause quand la scène sort de l'écran ou que l'onglet est caché.
5. **Pas de calque plein écran animé** (grain de film) : grain statique, limité à la scène.
6. **Décors en vignette immobiles.**
7. **Pas de mesure de page (`getBoundingClientRect`) dans une boucle d'animation**, ni d'écriture quand rien ne bouge.
8. **Pas de mode de fusion** (`mix-blend-mode`) sur un calque qui bouge.
9. Vérifier : 60 images/s en bougeant la souris sur la scène (script de mesure : `requestAnimationFrame` + métriques CDP, voir l'historique de la maquette). **Mesurer sur la vraie carte graphique** : Chromium sans écran compose sinon en logiciel (SwiftShader) et sous-estime tout ce qui est fondu ou agrandissement plein écran ; lancer Chromium avec `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-gpu-rasterization` (sous Windows) et vérifier le rendu (`WEBGL_debug_renderer_info`).

### Accessibilité du mouvement
`prefers-reduced-motion` **ou** le réglage **« Animations réduites »** du profil (fait à l'étape 5, mémorisé sur l'appareil) : plus de particules, de profondeur, de grain ni d'entrée animée ; transitions instantanées. Une seule source : `composables/ui/useReducedMotion.ts` (`reduced`), reflétée par `html.reduce-motion` pour le CSS (règle globale sous `body.seuil` dans `seuil.css`).

---

## 5. Son

### 5.1 Principes (issus des recherches)
- **Couches** : un fond continu **discret et musical** + des sons ponctuels **clairsemés**, à intervalles aléatoires réglés. **Jamais de bruit large bande continu** (vent, souffle, mer en continu) : c'est fatigant, refusé par l'utilisateur.
- **Musique de menu** : réentendue des centaines de fois → elle ne boucle jamais à l'identique, évite les aigus agressifs, pose une **identité dès les 3 premières secondes** (motif d'ouverture) et **s'adapte** à ce que l'on regarde (chaque table a son ambiance).
- **Interface** : **pas de son au survol** ni au défilement ; son seulement sur les actions importantes ; clics très courts.

### 5.2 Musique générative (par ambiance)
Harpe à cordes pincées (synthèse Karplus-Strong, une note calculée une fois puis rejouée) + nappe de trois voix feutrées (filtre passe-bas ~650 Hz, accord qui change toutes les 9-14 s par glissé).

| Ambiance | Mode | Fondamentale | Pas | Couleur |
|---|---|---|---|---|
| Cendres | ré phrygien dominant `0 1 4 5 7 8 10` | 146,8 Hz | 0,62 s | sombre |
| Marées | la dorien `0 2 3 5 7 9 10` | 220 Hz | 0,70 s | mélancolique |
| Néant | gamme par tons `0 2 4 6 8 10` | 261,6 Hz | 0,95 s | étrange |
| Sanctuaire | sol pentatonique majeur `0 2 4 7 9` | 196 Hz | 0,50 s | lumineux |

- **Motif d'ouverture commun** (identité Noctemyr) : degrés `0 2 4 3 4`, joué à chaque entrée dans une ambiance, puis improvisation.
- **Improvisation** : phrases de 4 à 9 notes, marche par degrés voisins (±1 surtout, ±2 parfois), 22 % de silences, basse en début de phrase, respiration de 2 à 5,5 s entre les phrases, léger décalage humain (±15 ms), panoramique aléatoire.
- **Sons de scène** (clairsemés) : braises (crépitements courts, 0,25-1,4 s), vague (montée 1,4 s, retrait 3 s, toutes les 6-12 s), carillons (6-11 s), oiseaux (4-9 s).
- **Fondu enchaîné** de 2 à 2,5 s entre deux ambiances.

### 5.3 Effets d'interface

| Moment | Son |
|---|---|
| Entrée (Seuil, avec le son) | gong + deux cloches |
| Changement de table | souffle filtré + grave qui descend |
| « Reprendre la partie » | jet de dé (clics qui ralentissent) puis cloche |
| Onglet | froissement de page très court |
| Bouton secondaire | tic court |
| Survol, défilement | **rien** |

### 5.4 Règles techniques
- **Jamais de son sans geste** : le navigateur l'interdit. Le choix « Franchir le seuil » (avec son) / « Entrer en silence » débloque l'audio ; un son mémorisé reprend au **premier clic ou première touche** de la page.
- **Réglages** : couper / volume musique-ambiance / volume effets, mémorisés. Dans l'appli : brancher sur `useLocalAudioMix` (`ambientVolume`, `sfxVolume`) plutôt que des réglages à part.
- Volumes par défaut bas : musique 50 %, effets 55 %.
- Onglet caché → son coupé en fondu, repris au retour.
- Réverbération unique (convolution, 3,4 s) partagée par tous les sons.
- **Sons enregistrés** (si on en ajoute) : licences compatibles seulement — CC0 (Freesound, OpenGameArt), packs payants libres de droits, ou commande. **Tabletop Audio est exclu** (CC BY-NC-ND : pas d'usage commercial ni de modification).

---

### Boutons texte (décision du 11 déc. 2026)
Ni fond pâle ni soulignement au survol (jugés datés par l'utilisateur), ni flèche qui glisse (« fait trop IA »). Au survol ou au focus clavier, une **cartouche** se déplie depuis le centre derrière le texte : plaque nuit (`--night-2`) aux bouts en biseau, cerclée d'un filet or (`--gold-line`), 220 ms, `transform` + `opacity` seulement. S'applique à tous les boutons Quasar `flat` (sauf les ronds à icône) et aux liens texte marqués `.seuil-text-btn` (`--cartouche-inset` règle le débord d'un lien sans marge intérieure). Règles dans `seuil.css`.

## 6. Composants clés de la maquette

| Composant | Rôle |
|---|---|
| Seuil (`threshold`) | écran d'entrée, une fois par session, focus piégé, Échap = entrer en silence |
| Scène (`stage`) | décor en couches + particules + voile + grain statique |
| Pellicule (`reel`) | boutons `aria-pressed`, nom accessible « Titre — rôle · statut » |
| Compagnie (`party`) | personnages de la campagne : nom + « Joué par … » / « Votre personnage » |
| Onglets Je mène / Je joue | vrai `tablist`, flèches gauche / droite, barre qui glisse |
| Réglages du son | bouton égaliseur (`aria-pressed`, `aria-expanded`), panneau, Échap ferme |
| Message « Ouverture de … » | `role="status"`, en haut, sous la barre |

---

## 7. Accessibilité (critères vérifiables)
- Contrastes ≥ 4,5:1 pour le texte (les valeurs du § 2 les respectent).
- Tout est atteignable au clavier, focus visible (double anneau nuit + or).
- Cibles ≥ 44 px (rail : 56 px).
- Le décor est `aria-hidden` ; les titres animés ont un `aria-label` avec le texte entier.
- Son jamais imposé, coupable en un clic ; aucune information transmise par le son seul.

---

## 8. Données nécessaires (existantes ou non)

| Élément affiché | Source |
|---|---|
| Statut, rôle, univers, système, description, date de modification | existant (`Campaign`, `CampaignUserRole`) |
| Compagnie (personnages + joueurs) | existant (personnages de la campagne, `OwnerDto`) |
| « MJ : pseudo » d'une table où l'on joue | membre `GameMaster`, sinon propriétaire de l'univers (`world.owner`, `OwnerDto`, inclus dans les campagnes partagées depuis l'étape 4) |
| Nombre d'articles de lore / d'événements d'un univers | `WorldDto.loreCount` / `eventCount` dans `GET world/all` (étape 4, tels que le lecteur les voit) |
| Recherche | filtre côté front (`HomeSearch`, accents ignorés) |
| Champ « coller un lien d'invitation » | `HomeJoin` : jeton extrait du lien → page `joinCampaign` |
| Décor + musique d'une campagne | **nouveau : ambiance de la campagne** (§ 9) |

---

## 9. Ambiances de campagne (décidé le 10 déc. 2026)
Le décor, les particules, la musique et les sons de scène forment une **ambiance**. Une campagne en choisit une dans un **catalogue** à sa création (aperçu animé et sonore), et peut en changer dans ses paramètres. Le **système de jeu présélectionne** une ambiance. Si la campagne a une **image de couverture**, elle remplace le décor dessiné ; particules, lanterne, musique et sons restent. Catalogue de départ : Cendres, Marées, Néant (présélection Vestigia), Sanctuaire (Simple JDR), Ruines (Les Cendres, post-apocalyptique), Taverne, Crypte, Cité nocturne. Modèle et étapes : `../feature-le-seuil.md`.

« Le Seuil » **remplace « Arcane Studio »** (ancien `design-system.md`, archivé dans `documents/archives/design-system-arcane-studio.md`) sur toutes les pages sous `MainLayout`, en thème sombre uniquement ; la partie (`GamePage`) garde ses styles (variables `--color-*`, Inter, Gloock).

## 10. Mise en œuvre dans l'appli
- **Accueil** (étape 4) : `pages/home/IndexPage.vue` (données, son, actions) + `components/home/` (`HomeStage`, `HomeTables`, `HomeHeroes`, `HomeJoin`, `HomeWorlds`, `HomeSearch`, `homeModel.ts`). Inclinaison des cartes = `composables/ui/useTilt.ts` (classe `.tilt`, reflet via `--gx` / `--gy`, `data-lift` pour l'élément relevé) ; moins d'animations = `composables/ui/useReducedMotion.ts`. Puces d'état = `.seuil-chip` (`--active`, `--prep`, `--paused`, `--ended`, `--gm`, `--player`) ; reflet d'un bouton doré = `.seuil-gleam`.
- `frontend/src/css/seuil.css` : tous les styles « Le Seuil » globaux, **toujours sous `body.seuil`**. `MainLayout` pose la classe sur `<body>` et la retire en le quittant : la partie (`EmptyLayout`) n'est pas touchée, les fenêtres et menus Quasar (rattachés à `<body>`) en profitent.
- Jetons : `--gold`, `--royal`, `--night-0/1/2`, `--line`, `--line-soft`, `--ink`, `--ink-muted`, `--font-display`, `--font-mono`, `--ease-out`, `--focus-ring`. Les anciennes variables `--color-*` y sont remappées vers la nuit.
- Quasar : `--q-primary` = or ; le texte des éléments `bg-primary` est forcé en sombre (`#111827`). Boutons en New Rocker, graisse 400 forcée (une seule graisse : pas de faux gras).
- Polices **locales** (woff2, latin + latin étendu, licences OFL fournies dans `css/fonts`) : pas d'appel à Google, la PWA marche hors ligne.
- Ancien gabarit de page (`hero-section`, orbes) retiré à l'étape 7 ; restent en global `content-area`, `section-title`, `empty-state` (explorateur de médias, onglets de configuration, panneaux).
- Inter (partie) servie en local aussi depuis l'étape 7 (`css/fonts/Inter-*.woff2`, OFL) : plus aucun appel à Google Fonts.
- **Pages de liste** (campagnes, univers, personnages) : classes communes de `seuil.css` — `.seuil-list-page`, `.seuil-head` (+ `.seuil-head-title`, `.seuil-kicker`, `.seuil-head-btn`), `.seuil-search`, `.seuil-filters`, `.seuil-pills` / `.seuil-pill` (`aria-pressed`) / `.seuil-count`, `.seuil-list-empty`.
- **Fenêtres** : **exception à la règle `body.seuil`** — le socle `.seuil-dialog` est global, car les fenêtres communes (paramètres de campagne, confirmation de suppression…) s'ouvrent aussi en partie et y gardent la même apparence (choix de l'utilisateur, 11 déc. 2026). Il porte ses propres jetons (`--sd-gold`, `--sd-night-1`, `--sd-ink`, `--sd-display`…), fixe `--q-primary` à l'or dedans et y remappe les anciennes variables `--color-*` (que `base.css` impose avec `!important`). Structure : `.seuil-dialog` (`--wide`, `--narrow`) > `SeuilDialogHead` (`components/seuil/`) + `.seuil-dialog-body` + `.seuil-dialog-foot` ; bouton principal `.seuil-dialog-ok` (or), destructif `.seuil-dialog-danger`, « Annuler » `.seuil-dialog-cancel` ; formulaire `.seuil-dialog-form`. Pas de flou d'arrière-plan, fond opaque. Toute nouvelle fenêtre hors partie part de ce socle. **Question oui / non** : `useSeuilConfirm()` (`SeuilConfirmDialog`, bouton or ou rouge `danger`), jamais l'ancien `plugin/dialog`. Quasar plafonne une fenêtre à 560 px (`q-dialog__inner--minimized > div`) : `.seuil-dialog--wide` le lève (720 px, `seuil.css`) ; une autre largeur doit le lever elle-même.
- **En partie** (chantier en cours, `documents/feature-seuil-partie.md`) : `css/seuil-game.css` importé par `GamePage`, jetons sous `.seuil-game` et sur les volets rattachés à `<body>` (`q-menu` / `q-tooltip` / volets maison avec la classe `sg-pop`) ; surfaces **opaques** au-dessus de la carte (jamais de flou), transitions partagées `sg-*`, animations réduites = règle propre au HUD. **Fiches de personnage** : variables `--sh-*` posées par `SheetBody` (`game-systems/core/sheetTheme.ts`), surchargeables par un système (`theme`).

---

## 11. Composants Quasar d'abord (repris de l'ancien `design-system.md`)

> **Règle absolue — toujours la lire avant de coder un composant UI.** Toujours utiliser les composants Quasar existants ; ne jamais recréer à la main ce que Quasar fournit.

| Besoin | Composant Quasar |
|--------|------------------|
| Accordéon / repli | `q-expansion-item` + slot `#header` |
| Champ texte / zone de texte | `q-input` |
| Liste déroulante | `q-select` |
| Case à cocher / interrupteur | `q-checkbox` / `q-toggle` |
| Bouton | `q-btn` |
| Liste | `q-list` + `q-item` |
| Séparateur, badge, infobulle, menu | `q-separator`, `q-badge`, `q-tooltip`, `q-menu` |
| Fenêtre | `q-dialog` (socle `.seuil-dialog`) |
| Onglets | `q-tabs` + `q-tab-panels` |
| Notification | plugin `Notify` (`plugin/notify`) |

Sans composant Quasar pour le besoin : composant maison **bâti sur des primitives Quasar** (`q-btn`, `q-icon`, `q-item`, `q-scroll-area`…), styles Quasar repris par `:deep()`, jamais d'accordéon, de liste cliquable, de champ ou de liste déroulante en HTML pur. **Pourquoi** : accessibilité, clavier, mode sombre, tactile sont gérés par Quasar.

---

## Sources
- Tables virtuelles et lanceurs : [Foundry VTT — Game Worlds](https://foundryvtt.com/article/game-worlds/), [LegendKeeper](https://legendkeeper.com), [Kanka](https://kanka.io), [Alchemy RPG](https://alchemyrpg.com), [Roll20 Jumpgate](https://pages.roll20.net/jumpgate), [D&D Beyond Maps](https://www.dndbeyond.com/games), [NEXUS (Contra)](https://contra.com/p/6LbXZNqE-nexus-gaming-platform-hero-experience), [ONYX (Contra)](https://contra.com/p/EsEMg7FF-onyx-game-launcher)
- Ambiance de jeu : [Splice — soundscape for video games](https://splice.com/blog/audio-soundscape-for-video-games), [Audiokinetic — ambience systems in Wwise](https://blog.audiokinetic.com/en/designing-ambience-systems-in-wwise/), [Game Developer — L.A. Noire / The Banner Saga](https://gamedeveloper.com/audio/creating-ambient-audio-for-la-noire-the-banner-saga), [A Sound Effect — game audio immersion](https://www.asoundeffect.com/game-audio-immersion/), [Roblox — Beyond the Dark](https://create.roblox.com/docs/en-us/resources/beyond-the-dark/sound-design), [Syrinscape](https://www.syrinscape.com/)
- Musique de menu : [Game Developer — memorable main menu sound design](https://gamedeveloper.com/audio/memorable-main-menu-sound-design), [Game Developer — adaptive audio in menus](https://www.gamedeveloper.com/game-platforms/adaptive-audio-in-menus-game-development-s-untapped-opportunity), [GameDev.net — title screen music](https://comic.gamedev.net/forums/topic/713923-what-goes-into-a-good-music-track-for-the-title-screen/)
- Son d'interface : [Material Design — sound](https://m2.material.io/design/sound/applying-sound-to-ui.html), [Microsoft — sound UX](https://learn.microsoft.com/en-us/windows/win32/uxguide/vis-sound), [Toptal — UX sounds](https://www.toptal.com/designers/ux/ux-sounds-guide)
- Synthèse : [Teropa — JavaScript Systems Music](https://teropa.info/blog/2016/07/28/javascript-systems-music), [MDN — Web Audio advanced techniques](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Advanced_techniques)
- Licences : [Tabletop Audio — à propos](https://tabletopaudio.com/about.html), [OpenGameArt — dungeon ambience (CC0)](https://opengameart.org/content/loopable-dungeon-ambience)
