# Noctaris — Roadmap & Vision produit

> Document vivant. Dernière mise à jour : 16 nov. 2026 (revue sécurité, dépendances, découpage GamePage, i18n en pause, Chrome & Gène en conception)

---

## Vision globale

Noctaris est un **outil de JDR complet** combinant deux axes :

1. **Table virtuelle** (VTT) — carte interactive, tokens, brouillard de guerre, temps réel multi-joueurs, murs/lumières dynamiques (à la Foundry VTT)
2. **Plateforme narrative** — gestion d'univers, timelines, lore public/privé, campagnes comme arcs narratifs dans un univers

Chaque utilisateur peut créer ses propres univers et inviter ses amis. Le système est **multi-tenant** : plusieurs groupes de JDR coexistent sur la même instance.

---

## Modèle de données cible (vision)

```
User (role: SuperAdmin | Admin | Player)
└── invitation system (token d'invitation, pas d'inscription libre)

IGameSystem (interface backend — pattern Strategy)
├── SimpleJdrGameSystem  ✅
├── VestigiaGameSystem   ✅
├── LesCendresGameSystem ✅
├── Chrome & Gène        (en conception — documents/game-systeme/chrome-gene-systeme.md)
├── DndGameSystem        (futur)
└── ...
Chaque système définit : characterSheetSchema, diceFormulas, combatRules

World
├── Timeline → TimelineEvent
├── Lore → LoreArticle
├── Members → CampaignUserRole
└── Campaigns
    ├── gameSystemKey → IGameSystem
    ├── Maps → MapStages → Tokens
    ├── Characters (SheetData JSONB)
    ├── ChatMessages
    └── JournalEntries
```

---

## Terminé — Phases complètes

| Phase | Contenu |
|-------|---------|
| **1 — Stabilisation** | Auth JWT, CRUD complet, reset mdp (Mailgun), invitations, rôles (SuperAdmin/Admin/Player), bootstrap, déploiement Debian |
| **3 — World/Lore** | World detail page, LoreArticle, TimelineEvent, WorldCharacters (IsLore), articles liés aux personnages |
| **4 — Migration Pixi** | Canvas unifié Pixi.js 8 : BackgroundLayer, TokenLayer, LightLayer, FogLayer, WallLayer, DayNightLayer, PinLayer, VFXLayer |
| **4.5** | MapPin pickable, portails, spawn system, give mode |
| **4.6** | Toggle lumières MJ, ratio token realtime, guard 403 suppression tokens, pin invisible joueur, journal privé joueur, couleurs chat, overlay pause transparent, Fullscreen |
| **5 — Game Systems** | `IGameSystem` + `GameSystemRegistry`, Simple JDR complet (4 stats, dérivées, armes, armures, sorts, techniques, formules dés, fiche Vue) |
| **6 — Audio** | Ambiance par stage (fichier + YouTube, boucle), Playlist MJ (CRUD + broadcast SignalR), mix volume local |
| **7 (partiel)** | Météo (pluie/neige/brouillard/vent + compass direction), mesure de distance partagée SignalR, dessin éphémère freehand SignalR, bouton main (reset outils) |
| **Grille CSS** | Toggle `ShowGrid` sur `Map` (migration `AddShowGrid`). Grille rendue via overlay CSS dans `PixiStage.vue` (linear-gradient, z-index 20, clippée aux dimensions carte, réactive pan/zoom) — remplace le rendu Pixi invisible. |
| **WeatherChanged SignalR** | `WeatherChanged` broadcast côté serveur mais jamais capté côté clients. Fix : `windAngle` ajouté au broadcast backend (4 fichiers C#), `onWeatherChanged` ajouté dans `Handlers` + `realtime.ts`, handler dans `useGameRealtimeHandlers` patche le store (`weatherType/intensity/windAngle/soundEnabled/soundVolume`). Audio et Pixi réactifs via watchers existants sur `currentStage`. |
| **Walls** | Pose fluide click-drag, anchor indicator, clic droit cancel, snap grille, magnétisme, fenêtres dynamiques, fix earcut vision, collision sub-grid flush |
| **Garde-robe** | `Character.WardrobeFolderId: Guid?` (migration `AddWardrobeFolder`). `GET /api/character/{id}/wardrobe` retourne images du dossier. `PUT /api/character/{id}/wardrobe/skin` met à jour `TokenMediaFileId` + broadcast `CharacterUpdated`. `WardrobePanel.vue` — grille vignettes, skin actif surligné. Radial menu : item `mdi-tshirt-crew` visible si `wardrobeFolderId` non null. `CharacterConfigDialog` onglet Apparence : sélecteur dossier (arbre aplati). Cross-fade Pixi 280ms ease-in-out quad sur changement de texture. |
| **5.1 — Systèmes additionnels** | Vestigia (v0.6), Les Cendres (v0.1), `GameSystemDefinition` éditable admin, dé d'initiative configurable. Chrome & Gène (Cyberpunk RED + pouvoirs) : règles en conception, non implémenté |
| **Sécurité** | Audits API + front (`documents/audit/`) : tous findings corrigés. **Revue nov. 2026** : hub SignalR (appartenance, groupes `:gm`/`:players`, journal privé et épingles cachées jamais envoyés aux joueurs), contrôle d'accès sur tous les contrôleurs de contenu via `ICampaignAccessService`, endpoint debug anonyme supprimé, refus en 403 (plus de déconnexion sur refus) |
| **Dépendances (nov. 2026)** | NuGet patchés dans les majeures (.NET 10.0.15, EF, AutoMapper 16.3, ImageSharp 3.2…), npm audit fix (quasar 2.35, dompurify, vue, axios), deps parasites retirées, un seul lockfile (npm), Docker node 22. **0 vulnérabilité en prod** ; 23 restantes côté outils de build (majeures) |
| **Refactor GamePage (nov. 2026)** | 2 339 → ~1 040 lignes en 14 étapes : 6 composants + 9 composables extraits (voir `documents/refactor-gamepage.md`). 4 bugs trouvés au passage corrigés |
| **Tests** | `tests/integration/access-control.mjs` : test d'intégration API + SignalR (98 vérifications, base vide requise). Test navigateur Playwright (80 vérifications) hors dépôt pour l'instant |
| **Infra** | Docker + Traefik, Redis snapshot cache (optionnel), PWA + update SW |
| **Joueurs / campagne** | Invitation joueur par lien, dossiers de personnages, panneau joueurs connectés, détection micro, camera follow, mesure/dessin/ping |
| **Features** | Templates rencontres + spawn crosshair, chat (dés/secret/chuchotements), combat tracker, journal TipTap, statuts visuels tokens + radial menu, paramètres campagne, drag & drop médias, fiche déplaçable (localStorage), bug portails (ReturnPortalId), son météo panel rapide, double-clic actor panel |

**Migrations (47) :** Init → … → AddLesCendresGameSystem *(liste complète dans CLAUDE.md)*

---

## À faire

---

### Priorités validées (9 déc. 2026, après l'audit UX de la partie)

Ordre : 1. météo et jour / nuit communs aux niveaux → 2. générateur d'image de jeton → 3. personnages partagés entre les campagnes d'un univers. Chacun : analyse, accord, correction, tests, commit.

- **1. Synchro niveaux** — quand la synchro est cochée, le modèle est le niveau que le MJ regarde s'il est sur cette carte, sinon le niveau 0.
- **2. Générateur de jeton** (fait déc. 2026) — toujours un **cercle** (choix de l'utilisateur, l'ovale a été refusé) : sur un jeton non carré, l'image garde le format du jeton (800 × 400 pour 2 × 1) avec un cercle centré et des côtés transparents, la carte l'étire sans la déformer ; PNG rangé dans le dossier de la garde-robe s'il est réglé, sinon dans un dossier « Jetons » des médias du personnage ; posé dans le formulaire, gardé avec « Enregistrer ».
- **3. Personnages partagés** (remplace « réimporter / copier ») — **pas de copie** : un seul personnage (fiche, inventaire, images, lore, propriétaire) présent dans plusieurs campagnes du même univers, pour que le lore et ce qu'écrit un joueur ne soient jamais en double. Modèle : `Character.Campaign` = campagne d'origine + table de participation `CampaignCharacter` (campagne, personnage, dossier du panneau Acteurs) ; une seule migration, données existantes inchangées. Même système de jeu obligatoire (fiche partagée). Ajout par le MJ de la campagne cible, parmi les campagnes de l'univers qu'il gère aussi. Propre à chaque campagne : jetons, dossier, combat, exploration, chat. Temps réel diffusé à toutes ses campagnes (snapshots invalidés partout). « Retirer de cette campagne » ≠ « Supprimer partout » ; supprimer la campagne d'origine fait passer le personnage dans une autre de ses campagnes. Gros chantier (~75 usages de `Character.Campaign`, 24 fichiers) : analyse complète avant de coder, étapes commitées une à une.

### Feature i18n ⏸ EN PAUSE (depuis nov. 2026)

- [x] Infra vue-i18n FR/EN, détection locale, toggle langue (`guide-i18n.md`)
- [x] 65/92 `.vue` migrés (pages, layouts, world/lore, panneaux de jeu, dialogs carte/scène/export, médiathèque)
- [ ] Restes dans fichiers déjà migrés (`GamePage`, `CampaignSettingsDialog`, `LoreArticleEditor`, `MediaUploader`, `GameWeatherPanel`)
- [x] `MapStageConfigDialog`, `MapConfigDialog`, `MapExportDialog`
- [x] `MediaExplorer`, `ResourceLibraryBrowser`, `ResourceGrid`
- [ ] Fiches game-systems (Simple JDR, Vestigia, Les Cendres) + `GameDayNightPanel`, `TokenRadialMenu`, `WallSoundDialog`, `WardrobePanel`
- [x] Notifications stores/composables/boot migrées (`src/plugin/i18n.ts` → `t()` hors composant ; clés `errors.*` + `notify.*`). Restent : messages serveur (`response.message`, texte backend FR) non traduits.
- [ ] Pages admin (`pages/admin/*`, `AdminUserDialog`), `JoinCampaignPage`, `GameMobilePage`, `SWUpdateDialog`
- [ ] Vérifier les composants extraits de GamePage sans texte visible (`GameRulerOverlay`, `GameCombatOverlays`, `GameLightMarkers` : rien à traduire a priori)

---

### Mobile

- [x] Responsive sur toutes les pages (`GamePage` exclue)
- [ ] `GameMobilePage` : Joueur = fiche perso (HP temps réel + actions) ; MJ = dashboard (initiative, HP tokens, switch scène, ambiance/playlist)

---

### Phase 7 — Expérience de jeu avancée (suite)

- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)

---

### Cartes, murs et jetons (demandes déc. 2026)

- [x] **Météo et jour / nuit communs aux niveaux d'une carte** (fait déc. 2026, migration `AddMapLevelSync`) — dans la configuration de la carte (pas celle d'un niveau), deux options activables : « Synchroniser la météo entre les niveaux » et « Synchroniser le cycle jour / nuit entre les niveaux ». Activées, changer la météo ou l'heure d'un niveau l'applique à tous les niveaux de la carte (et diffuse à chacun). Champs à ajouter sur `Map` (migration).
- [x] **Bug : jeton coincé dans un mur** (corrigé déc. 2026 : un mur déjà à travers le jeton — porte refermée sur lui, mur hors grille, mur tracé par-dessus — n'empêche que de s'enfoncer ou de passer ; longer ou s'éloigner est libre, pile à cheval il sort des deux côtés) — un jeton peut se retrouver dans / contre un mur et ne plus pouvoir en sortir (glisser et clavier bloqués). À reproduire puis corriger dans `wallCollision.ts` (`clampMovementToWall`, `wallsInteriorIntersectAABB`, `tokenMovementBlocked`) : autoriser au moins un déplacement qui éloigne le jeton du mur.
- [x] **Mur invisible = bloque seulement les déplacements** (fait déc. 2026, avec F5) — aujourd'hui un mur invisible bloque aussi la vision et la lumière (`blocksVision()` dans `visionRaycasting.ts`). Le changer pour qu'il n'arrête que les jetons : laissé passer par le calcul de vision, de brouillard et des halos de lumière, toujours bloquant dans `wallCollision.ts`. Mettre à jour les règles murs de `CLAUDE.md`.

---

### Personnages (demandes déc. 2026, après les correctifs F7)

- [x] **Générateur d'image de jeton (façon « Token Stamp »)** (fait déc. 2026, `TokenStampDialog.vue`) — dans la configuration du personnage (onglet Apparence, image du jeton), un bouton « Créer un jeton » : partir d'une image (portrait du personnage, média, fichier importé), la cadrer dans un cercle (déplacer, zoomer, tourner), choisir un cadre / anneau (plusieurs styles, couleur, épaisseur) et éventuellement une couleur de fond, puis générer un PNG détouré (fond transparent hors du cercle). Le PNG est enregistré dans les médias du personnage et devient son image de jeton (`TokenMediaFileId`), utilisable aussi dans la garde-robe. Génération côté navigateur (canvas), taille fixe (ex. 400 × 400), aperçu en direct. À trancher : styles de cadres fournis, prise en charge des jetons non carrés (2 × 1 cases).

- [ ] **Réimporter un personnage d'une autre campagne du même univers** — tout personnage créé dans une campagne d'un univers peut être ajouté aux autres campagnes de cet univers (panneau Acteurs : « Importer depuis l'univers », liste des personnages des autres campagnes, filtrable). À trancher : copie indépendante (fiche, inventaire, images copiés) ou personnage partagé entre campagnes ; propriétaire gardé si le joueur est membre de la campagne cible ; dossier d'arrivée.

- [ ] **Refonte du module des types de personnage** — aujourd'hui les types sont communs à toute l'instance et seul le super-admin les gère (un MJ sans type ne peut créer aucun personnage, cf. F7-3 de `documents/audit/audit-ux-game.md`). Cible : une **liste de types de base** (toujours présente, commune) + des **types propres à chaque compte**, que chaque utilisateur peut créer, modifier et supprimer. Le sélecteur de type d'un personnage propose la base + les types du MJ de la campagne. Implique : propriétaire sur `CharacterType` (migration), contrôle d'accès, écran de gestion côté compte, filtres du panneau Acteurs. Points à trancher avant de coder : qui gère la liste de base (super-admin ?), types d'un MJ visibles par ses co-MJ, sort des personnages quand un type personnel est supprimé.

---

### Futur

- [ ] Chrome & Gène : valider les règles puis implémenter (backend `IGameSystem`, dé critique `1d10!` dans `DiceService`, fiche Vue)
- [ ] Systèmes de jeu additionnels (D&D 5e, Call of Cthulhu, …)
- [ ] Drag réordonner participants combat + UI appliquer dégâts/soins
- [ ] Vérification statut Campaign dans le Hub SignalR avant d'accepter les actions joueurs
- [ ] Réduction des 159 warnings nullable C#
- [ ] Intégration continue GitHub (build, lint, tsc, test d'intégration API, test navigateur)
- [ ] Ajouter le test navigateur Playwright au dépôt
- [ ] Nettoyage backend : `catch` qui remplacent l'exception d'origine (perte de la cause), `Guid == null` toujours faux
- [ ] Dépendances de build en retard de majeure (Vite, `@quasar/app-vite`, `@intlify/unplugin-vue-i18n`) ; `typescript-eslint` figé en 8.46.1 (faux positifs en 8.72)
