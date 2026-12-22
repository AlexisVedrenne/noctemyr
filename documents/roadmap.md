# Noctaris — Roadmap & Vision produit

> Document vivant. Dernière mise à jour : 18 déc. 2026 (pings plus vifs + curseurs en direct, détection de la voix refaite + appuyer pour parler ; retours de la première session : bugs A1-A3, torche, Boss, compagnon mobile joueur + MJ, météo plus belle avec fondus, toits, nuages, jour / nuit plus beau, animations des lumières, notes des joueurs, couleurs collables et animation des lumières par lot ; avant : audit UX de la partie F1–F14, synchro météo des niveaux, générateur de jeton, personnages partagés, types de personnage par compte)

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
| **5.1 — Systèmes additionnels** | Vestigia (v0.6), Les Cendres (v0.1), `GameSystemDefinition` (depuis le 18 déc. 2026 : doc, logo et résumé livrés avec le code, l'admin règle proposé / obsolète / ordre ; depuis le 19 déc. : fenêtre « Choisir le système » avec la doc, son sommaire et une recherche), dé d'initiative configurable. |
| **Sécurité** | Audits API + front (`documents/audit/`) : tous findings corrigés. **Revue nov. 2026** : hub SignalR (appartenance, groupes `:gm`/`:players`, journal privé et épingles cachées jamais envoyés aux joueurs), contrôle d'accès sur tous les contrôleurs de contenu via `ICampaignAccessService`, endpoint debug anonyme supprimé, refus en 403 (plus de déconnexion sur refus) |
| **Dépendances (nov. 2026)** | NuGet patchés dans les majeures (.NET 10.0.15, EF, AutoMapper 16.3, ImageSharp 3.2…), npm audit fix (quasar 2.35, dompurify, vue, axios), deps parasites retirées, un seul lockfile (npm), Docker node 22. **0 vulnérabilité en prod** ; 23 restantes côté outils de build (majeures) |
| **Refactor GamePage (nov. 2026)** | 2 339 → ~1 040 lignes en 14 étapes : 6 composants + 9 composables extraits (voir `documents/refactor-gamepage.md`). 4 bugs trouvés au passage corrigés |
| **Tests** | 5 suites d'intégration API + SignalR (`tests/integration/`, base vide requise) : access-control 148, token-sheet 42, snapshot-cache 10, services 321, shared-characters 55 vérifications. Tests navigateur Playwright **dans le dépôt** (`tests/e2e/`, `@playwright/test`, déc. 2026) : socle, personnages, accueil, porte, campagnes, univers, page Personnages, administration, page 404 (44 tests), lancés par la CI (job `e2e`, front compilé) ; carte et partie à porter (lots 2 et 3, en pause). CI de nouveau verte (déc. 2026) : elle envoyait de vrais mails Mailgun, le SMTP y est désormais injoignable ; identifiants de dev passés en `dotnet user-secrets` |
| **Audit UX de la partie (déc. 2026)** | F1 → F14 analysés (MJ + joueur en parallèle, Playwright) puis corrigés : `documents/audit/audit-ux-game.md`. Rejeu complet F4–F14 : 268 / 268 |
| **Après l'audit (déc. 2026)** | Météo / jour-nuit communs aux niveaux d'une carte (migration 51 `AddMapLevelSync`), générateur d'image de jeton (`TokenStampDialog`), droits d'écriture des médias (faille fermée), jetons qui ne restent plus coincés contre un mur + marge de collision (0,45), personnages partagés entre les campagnes d'un univers (migration 52, synchro par campagne), types de personnage par compte (migration 53) |
| **Infra** | Docker + Traefik, Redis snapshot cache (optionnel), PWA + update SW |
| **Joueurs / campagne** | Invitation joueur par lien, dossiers de personnages, panneau joueurs connectés, détection micro, camera follow, mesure/dessin/ping (jauge, alerte, « Regardez ici », flèche hors écran), curseurs en direct |
| **Features** | Templates rencontres + spawn crosshair, chat (dés/secret/chuchotements), combat tracker, journal TipTap, statuts visuels tokens + radial menu, paramètres campagne, drag & drop médias, fiche déplaçable (localStorage), bug portails (ReturnPortalId), son météo panel rapide, double-clic actor panel |

**Migrations (51) :** Init → … → AddMapLevelSync *(liste complète dans CLAUDE.md)*

---

## À faire

---

### Priorités validées (9 déc. 2026, après l'audit UX de la partie)

Ordre : 1. météo et jour / nuit communs aux niveaux → 2. générateur d'image de jeton → 3. personnages partagés entre les campagnes d'un univers. Chacun : analyse, accord, correction, tests, commit. **1, 2 et 3 faits** (le bug des jetons coincés contre un mur est passé avant le 3, voir « Cartes, murs et jetons »).

- **1. Synchro niveaux** (fait déc. 2026, `90720c8`) — quand la synchro est cochée, le modèle est le niveau que le MJ regarde s'il est sur cette carte, sinon le niveau 0.
- **2. Générateur de jeton** (fait déc. 2026, `95938cc` ; faille d'écriture des médias corrigée au passage, `68821a8`) — toujours un **cercle** (choix de l'utilisateur, l'ovale a été refusé) : sur un jeton non carré, l'image garde le format du jeton (800 × 400 pour 2 × 1) avec un cercle centré et des côtés transparents, la carte l'étire sans la déformer ; PNG rangé dans le dossier de la garde-robe s'il est réglé, sinon dans un dossier « Jetons » des médias du personnage ; posé dans le formulaire, gardé avec « Enregistrer ».
- **3. Personnages partagés** (fait le 10 déc. 2026 ; remplace « réimporter / copier ») — **pas de copie** : un seul personnage (fiche, inventaire, images, lore, propriétaire) présent dans plusieurs campagnes du même univers, pour que le lore et ce qu'écrit un joueur ne soient jamais en double. Modèle : `Character.Campaign` = campagne d'origine + table de participation `CampaignCharacter` (campagne, personnage, dossier du panneau Acteurs) ; une seule migration, données existantes inchangées. Même système de jeu obligatoire (fiche partagée). Ajout par le MJ de la campagne cible, parmi les campagnes de l'univers qu'il gère aussi. Propre à chaque campagne : jetons, dossier, combat, exploration, chat. Temps réel diffusé à toutes ses campagnes (snapshots invalidés partout). « Retirer de cette campagne » ≠ « Supprimer partout » ; supprimer la campagne d'origine fait passer le personnage dans une autre de ses campagnes. Gros chantier (~75 usages de `Character.Campaign`, 24 fichiers) : analyse complète avant de coder, étapes commitées une à une.

### Refonte « Le Seuil » + ambiances de campagne (hors partie : terminée, déc. 2026)

Maquette validée : `documents/maquettes/accueil-v3.html` (accueil immersif : scène animée de la dernière table, pellicule des tables, onglets Je mène / Je joue, musique générative, sons). Règles : `documents/design/direction-le-seuil.md`. Plan et avancement : `documents/feature-le-seuil.md`. Décisions de l'utilisateur : « Le Seuil » sur toute l'appli hors partie (thème sombre uniquement) ; **catalogue d'ambiances** (décor animé + musique + sons) choisi à la création de la campagne, présélection par le système de jeu, image de couverture par-dessus ; 8 ambiances de départ.

- [x] **1. Socle visuel** — `css/seuil.css` sous `body.seuil`, polices locales New Rocker + IBM Plex Mono, rail de navigation de 80 px (`07101d1`).
- [x] **2. Moteur de son** (Web Audio de la maquette, branché sur `useLocalAudioMix`) + bouton son dans le rail ; l'accueil joue l'ambiance de la dernière table (`d6599c1`)
- [x] **3. Ambiances** — `Campaign.AmbianceKey` (migration 54 `AddCampaignAmbiance`), catalogue de 8 ambiances (décors animés + modes musicaux), choix à la création et dans les paramètres (`78bd406`, `0d941d5`)
- [x] **4. Nouvel accueil** — la maquette elle-même : scène, pellicule, compagnie, Je mène / Je joue, héros, « Rejoindre une table », univers (nombres de lore / d'événements), recherche (`ba64a9a`, `f5e54be`) ; 60 images/s
- [x] **5. Le Seuil** (écran d'entrée, une fois par session), réglage « Animations réduites » dans le profil, tests e2e de l'accueil (`0e71b38`, `5c148d5`) ; 60 images/s sur la carte graphique
- [x] **6. Pages une par une** — ordre : porte ✅ (connexion `5e76b91`, inscription / mot de passe / rejoindre avec le décor de la campagne `637e66b`), campagnes ✅ `223fdc8`, univers ✅ (liste `176937a`, page d'un univers `188ba64` : scène avec la musique de sa dernière campagne, chronologie alternée), personnages ✅ (`bd5ae76`, `d34239a` : galerie de portraits, fiche en scène avec la musique de sa campagne), fenêtres communes + profil ✅ (`121df27`, `28ff684`, `9eb1c2e` : socle `.seuil-dialog` global, même look en partie), administration ✅ (`d263aed` : une page à onglets, invitations avec les comptes)
- [x] **7. Nettoyage** — ancienne identité (« Arcane Studio ») retirée hors partie, `design-system.md` archivé (`2d4fcf1` → `5570d6f` : CSS morts, clés i18n mortes, 404, Inter local)

### « Le Seuil » en partie (en cours, déc. 2026)

La partie (`GamePage`) passe à son tour en « Le Seuil ». Plan, choix de l'utilisateur et liste « rien d'oublié » de chaque lot : `documents/feature-seuil-partie.md`. Maquette validée : `documents/maquettes/partie-v2.html`. Méthode par lot : liste « rien d'oublié », proposition courte (recommandation en premier), code, captures, docs, commits. Économie : tests e2e de la partie à la fin du chantier.

- [x] **1. Mise en page** (15 déc.) — barre du haut, rail d'onglets + panneau (le chat devient un onglet), outils à gauche + mode Jouer / Préparer local au MJ, groupe / barre du jeton / vue de la carte en bas, ordre du tour, bandeaux, raccourcis (`d56f469` → `2147dc9`, serveur `01417b0` : un joueur termine son tour) ; passe de relecture (`68efcb3`) ; mouvement du HUD, 60 images/s (`4bb09de`)
- [x] **2. Chat** — cartes de jet, filtres (+ Secrets), « En tant que » (serveur : un joueur ne parle qu'au nom de ses personnages), bouton Dés, regroupement, « n nouveaux messages » (`c88d406`, `661f60d`)
- [x] **3. Acteurs** — dossiers ouverts / fermés mémorisés sur l'appareil, « Tout replier / déplier », actions au survol / clavier ; panneaux Acteurs et Épingles réservés au MJ (`95f92b9`, `9ad7237`)
- [x] **4. Personnage et jeton** — configuration réorganisée (aperçu du jeton), confirmation « Le Seuil », création avec dossier + « Créer et configurer », menu radial = barre du jeton + Configurer (`8dafe68`, `ad1c669`)
- [x] **5. Fiche et inventaire** — fiche opaque dans ses 3 modes, thème de fiche `--sh-*` surchargeable par système, « Modifier » un objet, image d'objet gardée au changement de quantité (`9e980ce`)
- [ ] **5 bis. Traduction des fiches** (textes en dur des 3 fiches et des données des systèmes)
- [x] **6. Combat** — panneau réorganisé (round, au tour de, tour suivant), lignes avec PV et « À terre », clic = centrer la carte, fenêtres sur le socle, marques de carte sans flou animé ; Échap rendu à la page, notifications du chat hors du panneau (`a7a76aa`)
- [x] **7. Cartes** — panneau réorganisé (cartes en blocs, niveaux en étages, « Montrer aux joueurs »), création de carte avec l'image du premier niveau, fenêtres de carte / niveau / export sur le socle, fenêtres larges à 720 px (`749564d`) ; dimensions d'un niveau toujours modifiables (`f556e7e`)
- [x] **8. Épingles et éléments de carte** — boutons de carte lisibles sur toute image, panneau Épingles (clic = centrer, dossiers mémorisés), fenêtres épingle / lecteur / lumière / portail / son de porte sur le socle, « Écouter » un son de porte ; ramassage refusé : l'épingle reste (`6f2d0d4`)
- [x] **9. Journal** — recherche + filtre MJ, page de lecture dans le panneau, « Nouveau » pour les joueurs (appareil), fenêtre d'entrée sur le socle (`cc47021`)
- [x] **10. Rencontres** — blocs avec portraits, Invoquer visible, Dupliquer, fenêtre sur le socle (liste cherchable, − / +), case visée en or pendant l'invocation, bandeaux d'invocation / de don centrés sur la carte visible (`c1b826c`)
- [x] **11. Musique et son** — carte lecteur (précédente / stop / suivante, boucles), fin de piste sans boucle = arrêt pour tous, « Mes volumes » repliable, listes en blocs, pistes réordonnables et modifiables, fenêtres sur le socle (`8675487`)
- [x] **12. Médias** — sélecteur sur le socle large (même fenêtre en partie et hors partie), zone de dépôt, « Actuel », Écouter, ressources retirables sur place, images par défaut dans les ressources (`704d8f3`)
- [x] **13. Nettoyage final** — `plugin/dialog` supprimé (confirmation « Le Seuil » partout), `Dialog.create` → `$q.dialog`, `animations.css` et règles mortes retirés, `<p>` plus forcés en gris, 13 clés mortes (`3e5b866`)
- [x] **Page mobile de la partie** (`GameMobilePage`, décision du 16 déc. 2026 : lot à part, après les tests e2e ; **vues joueur et MJ et finitions faites le 17 déc. 2026**) — **compagnon sans carte** (joueur : fiche, dés, chat, combat, journal, musique ; MJ : tableau de bord), refonte « Le Seuil » + traduction ; plan : `documents/plan-session-1-et-mobile.md` partie C
- [x] **0. Filet de sécurité — version courte** (16 déc. 2026, choix de l'utilisateur : pas la suite complète) — `tests/e2e/game.spec.ts`, 6 tests MJ + joueur (ouverture, niveau d'un joueur, déplacement, chat + dés, combat + torche limitée, pas de gel) ; fonctions communes de la partie mises à jour
- [ ] **Réécrire les anciens tests e2e qui ouvrent la partie** (16 ignorés par `test.fixme` le 16 déc. 2026, choix de l'utilisateur : plus tard) — `characters/` (acteurs, partagés, fiche / inventaire, générateur de jeton, types) et `smoke.spec.ts` visent l'interface d'avant la refonte « Le Seuil » de la partie

---

### Retours de la première session de campagne (notés le 16 déc. 2026)

Première vraie session menée par l'utilisateur (semaine du 7 déc. 2026). **Plan : `documents/plan-session-1-et-mobile.md`** (choix du 16 déc. 2026 : bugs d'abord, puis 5 bis + e2e, puis page mobile, puis améliorations et nouveautés). Les « pistes » sont des hypothèses à vérifier avant de corriger (méthode : analyse complète avant de toucher au code). Mauvaise carte : cause presque sûre trouvée (`FindPlayerTokenStageAsync` prend le premier jeton venu du joueur, sans préférer le niveau actif).

**Bugs**
- [x] **Freezes du MJ en manipulant les jetons** (corrigé le 16 déc. 2026, mesuré sur la carte de session : désélection 3–4 s → 0, sélection d'un PJ 1 s → 50–80 ms ; cause = recuit du masque d'exploration du brouillard avec raycasting par cercle, voir `plan-session-1-et-mobile.md` A3) — quasiment à chaque fois : passer d'un jeton de PNJ sélectionné à un autre, sélectionner un jeton pour le faire parler ou le déplacer, cliquer dans le vide pour désélectionner. Piste : ce que la sélection recalcule (vision / brouillard du jeton sélectionné, polygones de vision, `visibleTokenIds`, anneau de parole) ; à mesurer sur la carte graphique avec le profileur, sur une carte de session réelle (murs, lumières, jetons).
- [x] **Joueur sur une autre carte que la carte active des joueurs** (corrigé le 16 déc. 2026 : `my-stage` prenait le premier jeton venu ; règle « niveau des joueurs, sauf jeton déplacé depuis » + migration `AddActiveStageChangedAt`, test dans `services.mjs`) — vu deux fois ; réglé en déplaçant tout le monde sur une autre carte puis en revenant ; la carte active était pourtant bien celle des autres joueurs. Piste : le retour automatique d'un joueur sur le niveau de son jeton à la reconnexion (`GET token/campaign/{id}/my-stage`) ou le niveau mémorisé sur l'appareil, qui peuvent l'emporter sur `StageActivated` ; une reconnexion SignalR pendant un changement de niveau.
- [x] **Distance de visibilité de la lumière d'un jeton sans effet** (corrigé le 16 déc. 2026 : la distance est maintenant une limite, halo caché avec le jeton ; un joueur sans sélection ne voit plus tous les jetons) — un personnage qui tient une torche, réglé pour n'être visible des autres joueurs qu'à 1 case, reste visible sur toute la carte (`Character.LightVisibilityRange`, migration `AddLightVisibilityRange`).

**Performances et latence**
- [x] **Latence de la détection vocale** (corrigé le 16 déc. 2026 : détection sur `AudioWorklet`, plus `requestAnimationFrame` arrêté fenêtre réduite / cachée ; côté MJ, conséquence des gels) — l'anneau de parole autour du jeton arrive en retard, surtout côté MJ (`useMicDetection`, remplacé par `useVoiceInput` le 18 déc. 2026, `SendSpeaking` / `PlayerSpeaking`, `useSpeakingIndicators`). Ajouté aux freezes, la partie paraît peu fluide.

**Améliorations de l'existant**
- [x] **Bouton rapide « Allumer / éteindre la torche » pour les joueurs** (fait le 16 déc. 2026 : barre du jeton, menu radial, touche L ; joueur sur ses personnages même si les fiches sont verrouillées) — une lumière déjà configurée sur le jeton s'allume ou s'éteint d'un clic (barre du jeton ou menu radial), sans passer par la configuration du personnage.
- [x] **Effets météo plus beaux** (fait le 17 déc. 2026, D3 du plan `plan-session-1-et-mobile.md`) — profondeur, rafales, rideaux et ronds de pluie, éclairs ramifiés, brouillard en nappes de bruit fractal, neige qui se balance, blizzard et sable en voiles étirés, feuilles au vent, cendre et braises ; fondu enchaîné de 1,5 s entre deux météos ; éclair toujours dessiné, avec traînée d'une demi-seconde.
- [x] Secondaire : meilleur rendu lumineux du cycle jour / nuit (`DayNightLayer`) — fait le 17 déc. 2026 : le temps défile (3 s par les heures intermédiaires), nuit bleu lune lisible, heure dorée, aube rose, crépuscule violet.

**Nouvelles fonctionnalités**
- [x] **Jetons « Boss »** (fait le 16 déc. 2026, migrations 56-57 : case « Boss » dans la configuration du personnage, onglet Général ; barre en haut au centre seulement quand un de ses jetons est dans le combat, une par jeton ; proportion lue dans la fiche, nom masqué = « ??? ») — un personnage ou un jeton marqué Boss affiche une grande barre de vie en haut de l'écran, comme dans un jeu vidéo ; visible des joueurs **même quand les PV sont masqués**, mais sans le nombre exact de PV (barre seule). Attention : aujourd'hui le serveur envoie aux joueurs des PV à 0/0 quand ils sont masqués (`CombatService.PlayersView`) ; il faudra envoyer une proportion seulement.
- [x] **Nuages dynamiques liés au jour / nuit** (fait le 17 déc. 2026, migration 59 `AddStageClouds`, ombres au-dessus des jetons, réglées dans le volet Météo, absentes la nuit et sous les toits) — nuages qui traversent la carte et l'assombrissent en passant devant le soleil ; densité et vitesse réglables ; synchronisés avec le cycle jour / nuit (et la synchro des niveaux d'une carte).
- [x] **Toits / zones couvertes** (fait le 17 déc. 2026, migration 58 `AddRoofs`) — outil « Toits » du MJ (mode Préparer) : rectangle ou polygone, aimanté aux murs et à la grille ; sous un toit, pas de pluie, neige, sable, feuilles, cendre (ni sa fumée, 18 déc.) ni brouillard ; invisibles pour les joueurs.
- [x] **Coins ajoutés / retirés** sur un toit (18 déc. 2026) : double-clic sur un bord = nouveau coin, sur un coin = le retirer.
- [x] Bug (18 déc. 2026) : météo et nuages invisibles sur un niveau sans toit après un niveau avec toits (masque Pixi jamais retiré) — corrigé.
- [ ] Option plus tard : « Créer un toit depuis cette pièce » (détection des pièces fermées par les murs).

### Feature i18n ⏸ EN PAUSE (depuis nov. 2026)

- [x] Infra vue-i18n FR/EN, détection locale, toggle langue (`guide-i18n.md`)
- [x] Recompté le 11 déc. 2026 : 149 `.vue`, tous passent par `t()` sauf ceux sans texte et les fiches game-systems, `WallSoundDialog`, `GameMobilePage` (pages, layouts, univers / lore, administration, panneaux de jeu, fenêtres carte / niveau / export, médiathèque)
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
- [x] `GameMobilePage` : compagnon sans carte, voir `documents/plan-session-1-et-mobile.md` partie C — joueur et MJ faits (17 déc. 2026 : bascule tactile ≤ 1366 px + bouton dans les deux sens, fiche au choix, dés flottants ; MJ : groupe, combat, niveaux, chat, journal, musique, statut ; retours iPhone corrigés : onglets coupés, fiche Vestigia trop large, groupe = jetons du niveau des joueurs par type) ; finitions C4 faites (écran allumé page visible, retour = fermer fiche / dés, −/+ de 40 px, animations réduites)

---

### Phase 7 — Expérience de jeu avancée (suite)

- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)

---

### Cartes, murs et jetons (demandes déc. 2026)

- [x] **Météo et jour / nuit communs aux niveaux d'une carte** (fait déc. 2026, migration `AddMapLevelSync`) — dans la configuration de la carte (pas celle d'un niveau), deux options activables : « Synchroniser la météo entre les niveaux » et « Synchroniser le cycle jour / nuit entre les niveaux ». Activées, changer la météo ou l'heure d'un niveau l'applique à tous les niveaux de la carte (et diffuse à chacun). Champs à ajouter sur `Map` (migration).
- [x] **Bug : jeton coincé dans un mur** (corrigé déc. 2026 en 5 temps, vérifié sur l'instance de l'utilisateur : `aaf27e8` un mur déjà à travers le jeton n'empêche que de s'enfoncer ou de passer ; `1504338` contrôles clavier depuis la vraie position, pas la case de grille ; `71ee756` longer un mur tracé à la main ; `369c692` distance au vrai segment du mur + marge de collision de 15 % pour les déplacements — `COLLISION_INSET_RATIO` ; `ee1abe7` marge portée à **45 %** (presque centre seul) : à 15 % des jetons restaient coincés, 0,45 choisi par l'utilisateur après essai) — un jeton peut se retrouver dans / contre un mur et ne plus pouvoir en sortir (glisser et clavier bloqués). À reproduire puis corriger dans `wallCollision.ts` (`clampMovementToWall`, `wallsInteriorIntersectAABB`, `tokenMovementBlocked`) : autoriser au moins un déplacement qui éloigne le jeton du mur.
- [x] **Mur invisible = bloque seulement les déplacements** (fait déc. 2026, avec F5) — aujourd'hui un mur invisible bloque aussi la vision et la lumière (`blocksVision()` dans `visionRaycasting.ts`). Le changer pour qu'il n'arrête que les jetons : laissé passer par le calcul de vision, de brouillard et des halos de lumière, toujours bloquant dans `wallCollision.ts`. Mettre à jour les règles murs de `CLAUDE.md`.

---

### Personnages (demandes déc. 2026, après les correctifs F7)

- [x] **Générateur d'image de jeton (façon « Token Stamp »)** (fait déc. 2026, `TokenStampDialog.vue`) — dans la configuration du personnage (onglet Apparence, image du jeton), un bouton « Créer un jeton » : partir d'une image (portrait du personnage, média, fichier importé), la cadrer dans un cercle (déplacer, zoomer, tourner), choisir un cadre / anneau (plusieurs styles, couleur, épaisseur) et éventuellement une couleur de fond, puis générer un PNG détouré (fond transparent hors du cercle). Le PNG est enregistré dans les médias du personnage et devient son image de jeton (`TokenMediaFileId`), utilisable aussi dans la garde-robe. Génération côté navigateur (canvas), taille fixe (ex. 400 × 400), aperçu en direct. À trancher : styles de cadres fournis, prise en charge des jetons non carrés (2 × 1 cases).

- [x] **Personnages partagés entre les campagnes d'un univers** (ex-« réimporter un personnage ») — tranché le 9 déc. 2026 : **personnage partagé, jamais de copie**. Détail et décisions : « Priorités validées », point 3. **Fait le 10 déc. 2026** (`45b97b2` → `723d858`, voir `documents/feature-personnages-partages.md`) : ajout par le MJ, synchro par campagne (« tout séparé sauf le lore » quand elle est coupée), retrait, rattachement, supprimer partout réservé au MJ d'origine.

- [x] **Refonte du module des types de personnage** (fait le 10 déc. 2026, autrement que prévu : **pas de liste de base**, chaque compte a ses types, une campagne utilise ceux du propriétaire de l'univers ; `821808f` → `9744192`, voir `documents/feature-types-personnage.md`) — aujourd'hui les types sont communs à toute l'instance et seul le super-admin les gère (un MJ sans type ne peut créer aucun personnage, cf. F7-3 de `documents/audit/audit-ux-game.md`). Cible : une **liste de types de base** (toujours présente, commune) + des **types propres à chaque compte**, que chaque utilisateur peut créer, modifier et supprimer. Le sélecteur de type d'un personnage propose la base + les types du MJ de la campagne. Implique : propriétaire sur `CharacterType` (migration), contrôle d'accès, écran de gestion côté compte, filtres du panneau Acteurs. Points à trancher avant de coder : qui gère la liste de base (super-admin ?), types d'un MJ visibles par ses co-MJ, sort des personnages quand un type personnel est supprimé.

---

### Futur

- [x] **Animations des lumières améliorées** (fait le 17 déc. 2026, migration 60 `AddLightAnimationSettings`, 4 recommandations retenues) — 8 animations refaites (bruit doux, temps réel, flammes qui changent de chaleur, gyrophare qui tourne), 3 nouvelles (ondes, arc-en-ciel, lueur spectrale ; « bougie » existait déjà), vitesse et force par lumière, aperçu animé dans les fenêtres
- [x] **Notes des joueurs** (fait le 17 déc. 2026, migration 61 `AddCharacterNotes`) — onglet « Notes » de la fiche, à côté d'Inventaire (choix de l'utilisateur : fiche seulement) ; notes par personnage et par campagne, titre + texte mis en forme, privée (joueur + MJ) ou partagée (tout le groupe), épinglables, recherche ; seul l'auteur modifie. Plus tard si besoin : un onglet Notes dans le rail
- [x] **Couleurs collables, préréglages et animation des lumières par lot** (fait le 17 déc. 2026, demande de l'utilisateur, 4 recommandations retenues) — un seul champ de couleur partout (code tapé ou collé + pipette) ; choisir une animation règle aussi couleur, vitesse et force (« Couleur d'avant » pour revenir) ; « Animer les lumières… » dans le volet Lumières : lumières du niveau ou de la carte regroupées par couleur, animation devinée par groupe, une seule requête
- [x] **Pings plus vifs et curseurs en direct** (fait le 18 déc. 2026, demande de l'utilisateur, façon Foundry) — ping en 0,45 s avec une jauge sous le curseur, net et à taille fixe, à la couleur du joueur ; Alt = alerte, Maj (MJ) = « Regardez ici » qui centre la carte de tous, flèche au bord pour un ping hors de la vue, petit son ; curseurs de tous les membres (MJ compris) visibles en direct, lissés, estompés après 5 s immobiles ; bouton de la barre + touche P pour les masquer chez soi. Sans migration
- [x] **Voix : qui parle, refait** (fait le 18 déc. 2026, demande de l'utilisateur : « se concentrer sur tout le module ») — 4 bugs corrigés (anneau bloqué si le joueur se déconnecte en parlant, « parle » bloqué en changeant de niveau, anneau resté sur un jeton caché, animation plus rapide à 144 Hz) ; détection sur la bande de la voix, seuil qui suit le bruit de la pièce, clics et chocs ignorés ; vumètre + sensibilité auto / manuelle ; nouveau sélecteur de micro ; **appuyer pour parler** (touche ou bouton de souris au choix) ; voix rallumée à l'ouverture ; touche U ; anneau plus fin qui suit le volume et la sélection. Sans migration. Écarté pour l'instant : détecteur par IA (Silero, ~2 Mo)
- [x] **Fenêtre « Choisir le système »** (fait le 19 déc. 2026, lots 2 + 3 de `feature-systemes-de-jeu-v2.md`) — à la création d'une campagne, carte du système choisi + « Changer » : liste des systèmes (recherche, puces de genre, clavier) et aperçu avec la doc complète ; lecteur de doc commun (sommaire collant, recherche dans la page surlignée), réutilisé par la fenêtre Documentation. Sans migration
- [x] **Onglet « Règles » en partie** (fait le 19 déc. 2026, lot 4 de `feature-systemes-de-jeu-v2.md`) — rail du MJ et des joueurs (touche G) et compagnon : règles du système de la campagne avec sommaire et recherche, bouton « Élargir », place de lecture retrouvée. Sans migration
- [x] **Système générique** (fait le 22 déc. 2026, lot 5 de `feature-systemes-de-jeu-v2.md`, migration 63) — le MJ décrit son jeu dans les paramètres de la campagne (groupes de lignes nommées, jauges, défense, dés « dé + valeur » ou « sous la valeur », initiative) ; fiche qui suit en direct, lignes du personnage, capacités avec jet ; réussite / échec au chat
- [x] **Bug connexion « erreur inconnue »** (22 déc. 2026, prod) — `RoleDto.Description` devenu nullable avec Mapperly, refusé par le front ; corrigé (`995847a`)
- [ ] **Lancement open source** (en cours depuis le 18 déc. 2026, rien de publié : AGPL, DCO, fichiers du dépôt faits ; AutoMapper remplacé par Mapperly, premier compte protégé par un jeton, sons libres (CC0 / CC-BY / générés) ; reste historique) — plan par phases : nettoyage (secrets de l'historique, droits des sons), dépôt public (AGPL, README anglais, `CONTRIBUTING`, `SECURITY`), documentation, système générique / D&D 5e SRD, lancement auto-hébergé, plateforme web à stockage payant, client lourd en dernier. Voir `documents/open-source.md`
- [ ] Systèmes de jeu additionnels (D&D 5e, Call of Cthulhu, …)
- [x] Drag réordonner participants combat + UI appliquer dégâts/soins (fait, audit UX F9)
- [x] Statut de campagne appliqué avant les actions joueurs (côté serveur REST, nov. 2026, `PlayerActionScope` ; les messages éphémères du hub — ping, règle, dessin, parole — restent libres, voulu)
- [x] ~~**À vérifier** : `CampaignForm` en mode édition envoie un DTO sans `tags` ni `isPublic`~~ — clos (11 déc. 2026) : « Modifier » remplacé par les paramètres, plus aucun appel au mode édition
- [x] Paramètres de campagne : « Le système de jeu d'une campagne ne peut pas être changé » à chaque enregistrement d'une campagne Vestigia / Les Cendres (`CampaignDto.GameSystemKey` valait `"simple-jdr"` par défaut) — corrigé le 11 déc. 2026 (`17ef345`, test dans `services.mjs`)
- [ ] Réduction des 159 warnings nullable C#
- [x] Intégration continue GitHub (`.github/workflows/ci.yml` : build, lint, tsc, 5 suites d'intégration, job `e2e` Playwright sur le front compilé ; le job `e2e` était rouge depuis sa création — adresse de l'API non injectée dans le front de la CI — corrigé le 11 déc. 2026, `13804fd`)
- [ ] Tests navigateur : porter les lots 2 (carte : `f4v`, `f5v`, murs, `f6v`, `syncv`) et 3 (partie : `f9v` → `f14v`) — `documents/feature-tests-e2e.md` ; socle et personnages faits, en pause pendant « Le Seuil »
- [ ] **Régénérer le mot de passe SMTP Mailgun** (resté dans l'historique git), puis `dotnet user-secrets set Smtp:Password <nouveau>` — à faire par l'utilisateur
- [x] Dépendance signalée au build (11 déc. 2026) : `Microsoft.Bcl.Cryptography` 10.0.2 (transitive via IdentityModel), faille élevée (NU1903, GHSA-jhxf-6qff-p2jg) — épinglée en 10.0.16 dans `Noctaris.csproj`
- [ ] Nettoyage backend : `catch` qui remplacent l'exception d'origine (perte de la cause), `Guid == null` toujours faux
- [ ] Dépendances de build en retard de majeure (Vite, `@quasar/app-vite`, `@intlify/unplugin-vue-i18n`) ; `typescript-eslint` figé en 8.46.1 (faux positifs en 8.72)
