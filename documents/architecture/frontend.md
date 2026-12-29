# Frontend

> Organisation du front et règles transversales. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Pile technique

**Frontend** : `frontend/src/`
- Vue 3 Composition API + TypeScript
- Quasar 2.x (Material Design)
- Pinia (stores)
- Pixi.js 8 (canvas unifié — toutes les couches carte : background, tokens, lumières, épingles, brouillard)
- SignalR client (@microsoft/signalr)
- Axios
- vue-i18n (Composition API, `legacy: false`) — FR (défaut) + EN, voir `documents/guide-i18n.md`
- Compilation : Quasar app-vite 3. Alias gardés à la main (`src/`, `app/`) ; `API_BASE_URL` = seule valeur de `.env` donnée aux pages (`build.env`), `.env.local.prod` passe avant à la compilation. Dans Git Bash, `API_BASE_URL=/api` devant une commande devient un chemin Windows : passer par le fichier. Verrous npm à générer avec npm 10 (`npx npm@10 install --package-lock-only`), sinon l'image Docker (Node 22) les refuse.
- PWA (Quasar PWA, `src-pwa/` avec son propre `package.json`, `boot/pwa-update.ts` + `SWUpdateDialog.vue`)

## Dossiers

```
pages/           → AboutPage (publique : licence, code source, crédits ; adresses dans `config/project.ts`, lues dans `package.json`), login, home, world (index+detail), campaign (index+GamePage)
components/game/ → **plus rien à la racine** (lot 8 bis, 23 déc. 2026) : `hud/` (GameToolbar, GameSidebar, GameToolDock, GameTokenBar, GameInitiativeStrip, groupe, voix, raccourcis, Boss, bandeau de connexion, états de chargement), `map/` (PixiStage, GameMapStage et tout ce qui se pose sur la carte : règle, statuts, combat, portes, lumières, curseurs, pings, toits, portails, menu radial, son de porte), un dossier par panneau (`actors/`, `chat/`, `combat/` — panneau + ligne participant + dialogs, règles dans `composables/game/useCombatRules.ts` —, `journal/`, `pins/`, `lights/`, `weather/`, `scenes/`, `rules/`, `playlist/`, `encounter/`), `sheet/` (fiche, inventaire, notes, garde-robe), `dice/`
pages/campaign/GamePage.vue → orchestrateur (~1 000 lignes, découpé nov 2026, voir documents/refactor-gamepage.md). L'ORDRE des appels de composables y est significatif (watchers enregistrés à l'appel). `realtime.setHandlers` = bus multi-abonnés (nov. 2026) : chaque handler s'ajoute aux autres, retour = désabonnement, auto-désabonné au démontage si appelé pendant le `setup` ; **après un `await`, garder le retour et l'appeler à l'unmount**.
pixi/            → BackgroundLayer, PixiTokenLayer, TokenSprite, LightLayer, PinLayer, FogLayer, WallLayer, DayNightLayer, VFXLayer, WeatherLayer, RulerLayer, visionRaycasting, wallCollision, PixiTextureCache, shaders/
stores/          → 25 stores Pinia (token, campaign, character, map, media, encounterTemplate, wall, lightSource, inventory, playlist, combat, condition, journal, lore, timeline, mapPin, chat, game, gameSystem, admin, auth, world, explorationHistory, characterType...)
composables/     → par domaine (lot 8 bis) : `map/` (usePanZoom, useVision, useFogExploration, useWallEditor, useRoofEditor, useRuler, usePingSystem, useLiveCursors, useTokenInteraction…), `realtime/` (useRealtime*, useGameRealtimeHandlers), `audio/` (useAmbientAudio, usePlaylistAudio, useLocalAudioMix, useVoiceInput + useSpeakingIndicators…), `game/` (useGameKeyboard, useHudShortcuts, useGameView, useCampaignStatus, usePlayerStage, useCombatRules…), `ui/` (useEscapeToCancel, useReducedMotion, useSeuilConfirm, useLocale…), `campaigns/`, `worlds/`. Nouveau fichier = dossier de son domaine ; carte des dossiers dans CONTRIBUTING
game-systems/    → core/ (registry + adapter interface), simple-jdr/, vestigia/, les-cendres/ (adapter + fiche Vue + types), vfxBus
i18n/            → fr/ (défaut), en/, un fichier par sujet, la partie dans game/ — `SupportedLocale = 'fr' | 'en'`
boot/            → realtime.ts (SignalR, reconnexion auto + rejoin groupes), i18n.ts, pwa-update.ts, axios.ts, data.ts, interaction-guard.ts
interfaces/      → DTOs TypeScript miroir du backend
```

## GamePage

- **Refactor `GamePage.vue`** — 2 339 → ~1 040 lignes, 6 composants + 9 composables extraits sans changement de comportement. Plan, pièges et structure : `documents/refactor-gamepage.md`. **L'ordre des appels de composables dans GamePage est significatif.**

## Panneaux de la partie (découpés le 23 déc. 2026)

- **Chat** (`game/chat/`) : `GameChatPanel` (filtres, liste, suppression, chargement), une carte par sorte de message (`ChatTextMessage`, `ChatRollCard`, `ChatSystemLine`), `ChatComposer` (destinataire, voix, saisie, dés). `useChatFeed` = filtre, regroupement, défilement ; `useChatSpeaker` = « en tant que » ; `useChatMembers` = noms et couleurs.
- **Journal** (`game/journal/`) : `JournalList` et `JournalPage`, échangés par la transition ; recherche, filtre et entrée ouverte vivent dans `GameJournalPanel` (`useJournalList`, `useJournalReading`), car la liste est démontée pendant la lecture.
- **Cartes** (`game/scenes/`) : `SceneMapCard`, `SceneLevelRow`, actions dans `useScenes`.
- **Épingles** (`game/pins/`) : `PinLevel` (un niveau et ses dossiers), `PinRow`, `usePinGroups`, `usePinFolding`.

## Échecs et suppressions

- **Vocabulaire** : une **carte** contient des **niveaux** (`MapStage`) ; panneau « Cartes ». `map.fetchAll(campaignId, { followActive })` garde la vue du MJ. Niveau sans image = 30 × 20 cases. Supprimer le niveau / la carte des joueurs active un autre niveau (serveur).
- **Échecs** : jamais de bascule optimiste sans retour arrière — stores `wall`, `token` (`updateTokenNow` recharge les jetons), météo / heure (`fetchAll`) affichent `apiErrorMessage` puis reviennent à l'état serveur.
- **Suppressions** : `ConfirmDeleteDialog` partout en partie (jeton, lumière, portail, épingle, carte avec nom à retaper) ; mur = toast « Annuler ». Seul le MJ retire un jeton de la carte (403 serveur).

## Traductions

- **i18n** — vue-i18n FR/EN. Recompté le 11 déc. 2026 : 149 `.vue`, tous passent par `t()` sauf ceux sans texte (du texte en dur peut rester dans des fichiers qui utilisent `t()`) ; les fiches des systèmes sont traduites depuis le lot 5 bis (22 déc. 2026, textes dans `game-systems/<clé>/i18n.ts`, voir Phase 5.1). Tout nouveau composant utilise `t()` dès le départ. Suivre `documents/guide-i18n.md` (clés `common.*` d'abord, `fr` = source, `en` miroir).

- **Textes qui viennent du serveur (29 déc. 2026)** :
  - **États de départ** : stockés en français (`SeedData.cs`), traduits à l'affichage par `conditionLabel()` (`utils/conditionDisplay.ts`, textes `conditionNames.<clé>`), seulement tant que l'admin n'a pas changé leur nom. Toujours passer par cette fonction, jamais `definition.label`. Changer un nom dans `SeedData.cs` = changer aussi `i18n/fr/conditions.ts`.
  - **Types de personnage de départ** : créés dans la langue de la personne qui crée le compte (`CharacterType.DefaultsFor`), jamais traduits ensuite : ils lui appartiennent.
  - **Lignes de combat du chat** (dégâts, initiative) : dans la langue de la personne qui agit, la même pour tous.

## Champs de couleur

- **Champs de couleur (17 déc. 2026)** — **toujours `components/form/ColorField.vue`** (jamais `<input type="color">` seul ni un code en lecture seule) : code hex tapé ou collé (`#ffaa00`, `ffaa00`, `#fa0` ; `utils/color.ts` `normalizeHex`), pastille, pipette `q-color` ; le modèle ne reçoit qu'un `#rrggbb` valide en minuscules ; `@change` = choix terminé (Entrée, sortie du champ, fermeture de la pipette) pour qui enregistre à chaque choix (couleur d'un joueur). Utilisé par la lumière posée, la lumière du personnage, `StageColorField` (ambiance, brouillard, lumière globale), la couleur des joueurs, le générateur de jeton et les conditions.

## Nom de l'appli

Affiché depuis deux endroits seulement (23 déc. 2026) : `productName` dans `frontend/package.json` (écran d'accueil, onglet, textes, appli installée) et `AppInfo.Name` dans `backend/Noctaris/Helpers/AppInfo.cs` (mails ; `{{app}}` dans les modèles). Les changer ensemble, puis `node scripts/mail-header.mjs` pour le bandeau des mails. Les tests navigateur lisent `productName`.

Gardent l'ancien nom exprès : émetteur du JWT (sinon tout le monde est déconnecté), clés `localStorage` (réglages des joueurs), `id` du manifeste (appli déjà installée), base et réglages Docker, espaces de noms du code.

**Icônes** : toutes tirées de l'emblème de la lune (`SeuilMark.vue`) par `node scripts/make-icons.mjs`.

**Noctaris est devenu Noctemyr le 24 déc. 2026** : appli, mails, documentation et captures. L'installation suit : images `noctemyr-api` / `noctemyr-web`, réglages `NOCTEMYR_…` (les `NOCTARIS_…` marchent encore), base et volumes inchangés. Reste, si on le veut, le code (`backend/Noctaris`, espaces de noms).

## PWA et chargement

- **Overlay chargement scène ✅** — `StageLoadingOverlay.vue` au changement de scène.
- **PWA ✅** — service worker, `pwa-update.ts` attend `controllerchange` avant reload.
