# Noctaris — CLAUDE.md

Logiciel de JDR (jeu de rôle) homemade. Interface de table virtuelle avec gestion de campagnes, cartes, tokens, personnages et temps réel.

---

## Stack technique

**Backend** : `backend/Noctaris/`
- .NET 10, C#, ASP.NET Core
- Entity Framework Core 10 + PostgreSQL (Npgsql)
- SignalR pour le temps réel
- JWT Bearer authentication
- AutoMapper 16.x (API v13+ : `AddAutoMapper(cfg => cfg.AddMaps(...))`)
- Swashbuckle 10.x / OpenAPI 2.x (types dans `Microsoft.OpenApi`, plus de sous-namespace `Models`)

**Frontend** : `frontend/src/`
- Vue 3 Composition API + TypeScript
- Quasar 2.x (Material Design)
- Pinia (stores)
- Pixi.js 8 (canvas unifié — toutes les couches carte : background, tokens, lumières, épingles, brouillard)
- SignalR client (@microsoft/signalr)
- Axios

---

## Architecture backend

```
Controllers/     → 10 contrôleurs REST
Services/        → Auth, Campaign, Character, CharacterType, Encounter, Map, Media, Realtime, Token, World
Repositories/    → Couche data access (pattern Repository)
Entities/        → 19 entités EF Core
DTOs/            → DTOs + AutoMapper profiles dans Mappers/
Hubs/GameHub.cs  → Hub SignalR
Data/NoctarisContext.cs → DbContext EF Core
Exceptions/AppException.cs → Exception métier avec StatusCode
Migrations/      → 15 migrations nommées (dernière : AddSpawnPoint)
```

## Architecture frontend

```
pages/           → login, home, world (index+detail), campaign (index+GamePage)
components/game/ → GameMapStage (wrapper events+global light), PixiStage (canvas Pixi unifié), panneaux...
pixi/            → BackgroundLayer, PixiTokenLayer, TokenSprite, LightLayer, PinLayer, FogLayer, WallLayer, DayNightLayer, VFXLayer, visionRaycasting, wallCollision, PixiTextureCache
stores/          → 13 stores Pinia (token, campaign, character, map, media, encounterTemplate...)
composables/     → useGridSnap, useKeyRepeat, usePanZoom, useRealtime...
boot/realtime.ts → Client SignalR (reconnexion auto + rejoin groupes)
interfaces/      → DTOs TypeScript miroir du backend
```

---

## Modèle de données clé

```
User → World → Campaign → Map → MapStage → Token
                       → Character → Token
Campaign → ChatMessage
MediaFolder → MediaFile → MediaFileLink
CampaignUserRole (jointure joueurs/rôles par campagne)
```

**Entités importantes :**
- `Character` : vision (range, angle, mode), lighting (range, color, intensity), token dimensions/scale/opacity
- `MapStage` : dimensions, gridSize, lighting global, ambiance (color/brightness/saturation/volume), fog (enabled, explorationEnabled, opacités, couleur, résolution), spawnPointX/Y
- `Token` : positionX, positionY, rotation — lié à Character + MapStage

---

## SignalR — GameHub

Endpoint : `/api/hubs/game?access_token=...`
Groupes : `stage:{id}` et `campaign:{id}`

Méthodes client→serveur : `JoinStage`, `LeaveStage`, `JoinCampaign`, `LeaveCampaign`, `RequestStageSnapshot`

Événements serveur→clients :
- `TokenCreated/Updated/Deleted(stageId, TokenDto, originClientId)`
- `CharacterCreated/Updated/Deleted(campaignId, CharacterDto, originClientId)`
- `MapCreated/Updated/Deleted(campaignId, MapDto, originClientId)`
- `StageCreated/Updated/Deleted(..., MapStageDto, originClientId)`
- `StageTokensSnapshot(stageId, IEnumerable<TokenDto>)`
- `StageActivated(campaignId, MapStageDto, originClientId)`

`originClientId` = header `X-Client-Id` pour éviter l'écho.

---

## État actuel (avril 2026)

### Phase 1 — Stabilisation & déploiement ✅ COMPLÈTE

**Bugs UI corrigés :**
- Bouton retour GamePage → navigation vers `/campaign`
- `openWorld()` → vraie navigation vers `worldDetail/:id`
- Callback création monde → `fetchAll()` après dialog

**Nettoyage technique :**
- `IRealtimeNotifier` dé-dupliqué dans `Program.cs` (reste Scoped uniquement)
- `DeleteFile()` dans `MediaService` → `Task` synchrone propre
- URL API externalisée via `.env` / `process.env.API_BASE_URL`

**Gestion des comptes :**
- `GET /api/user/profile` — profil connecté
- `PUT /api/user/profile` — modifier pseudo/prénom/nom
- `PUT /api/user/password` — changer mot de passe (vérifie l'ancien)
- `ProfileDialog.vue` — dialog 2 onglets accessible depuis le header

**Reset mot de passe (Mailgun SMTP) :**
- `POST /api/auth/forgot-password` — envoie un email avec lien
- `POST /api/auth/reset-password` — consomme le token, met à jour le mdp
- Token stocké en DB (`PasswordResetToken`), TTL 1h, usage unique
- `ForgotPasswordDialog.vue` + `ResetPasswordPage.vue` + route `/reset-password`
- Config SMTP dans `appsettings.json` (host/port/user/password/fromName)

**Système d'invitation :**
- `POST /api/auth/invitation` (SuperAdmin only) — génère un lien d'invitation
- `POST /api/auth/register/invitation` — inscription via token
- Email envoyé automatiquement si une adresse est fournie
- `RegisterPage.vue` + route `/register?token=...`

**Rôles :**
- Remplacés par 3 rôles : `SuperAdmin`, `Admin`, `Player`
- Migration `ReplaceRoles` appliquée
- Tous les `[Authorize]` mis à jour dans les contrôleurs

**Bootstrap :**
- `POST /api/auth/bootstrap` — crée le premier SuperAdmin si aucun user n'existe, retourne 403 ensuite

**Déploiement :**
- Guide complet dans `documents/deploiement-debian.md`
- systemd service + Nginx reverse proxy + Let's Encrypt + bootstrap

### Fonctionnel (socle existant)
- Auth JWT (login/register/token)
- CRUD World, Campaign, Map, MapStage, Character, Token, Media
- SignalR temps réel (tokens, characters, maps, stages)
- Rendu jeu : carte image + grille CSS + tokens HTML/CSS + lighting CSS
- Brouillard de guerre Pixi.js + persistance ExplorationHistory (JSONB)
- Gestionnaire de médias (upload, dossiers, thumbnails)
- Chat temps réel (texte + dés + chuchotements + filtres)
- États de campagne (Preparation/Active/Paused/Ended) — `PUT /api/campaign/{id}/status`, broadcast SignalR, dropdown MJ + badge card + overlay pause joueurs
- Vision MJ/Joueur — restriction POV, présence minimale, multi-token, fog POV
- Lumières tokens (glow CSS + fog clearing + animations)
- Tintes vision mode (darkvision/blindsight/truesight)
- Gestion joueurs campagne (ajout/retrait/rôle depuis settings MJ)
- MapPins — épingles carte (texte + image MediaFile), UI thème chaud, remplace MjNote
- GameActorsPanel — complet
- GameScenesPanel — complet
- Templates de rencontres — ✅ complet : CRUD + spawn avec count, formation auto (taille perso), SignalR realtime, overlay crosshair
- Chat — ✅ complet : texte + dés `/r` + jet secret `/sr` (SignalR `user:{id}`) + chuchotements + delete MJ + filtres
- Pings carte — ✅ complet : hold 1s → cercle animé + nom expéditeur, SignalR éphémère
- Nom token masquable — ✅ complet : `Character.HideNameForPlayers`, toggle CharacterConfigDialog, masqué côté joueurs dans TokenLayer
- Paramètres campagne — ✅ complet : `Campaign.Tags/IsPublic/CoverId`, `CampaignSettingsDialog` câblé (cover picker, tags chips, toggle public). Tags/isPublic persistés uniquement — pas d'effet gameplay pour l'instant.
- Build .NET 10 → 0 erreur

### Partiel / placeholder
- `GameCombatPanel.vue` — ✅ complet : tracker initiative, start/end session, participants, HP bar MJ, join dialog joueur (d20), SignalR realtime. Manque : drag réordonner + UI appliquer dégâts/soins.
- `GameJournalPanel.vue` — ✅ complet : TipTap editor, QDate popup, toggle isPublic inline, groupé par mois, SignalR realtime via `useRealtimeJournal`.
- Statuts visuels tokens — ✅ complet : backend (entités, migration `AddTokenConditions`, CRUD `/api/admin/conditions`, endpoints token, SignalR), frontend (GameToken aura/ring/badges, TokenRadialMenu.vue, conditionStore, GamePage câblé, realtime), UI admin (onglet "Conditions" dans `/admin`, tableau CRUD, color picker natif, preview icône live, aura size conditionnelle).

### Phase 3 — ✅ COMPLÈTE (avril 2026)

**World/DetailPage refonte :**
- Header immersif (cover blur + gradient overlay, titre Gloock, bouton Gérer)
- Onglets via `q-tabs`/`q-tab-panels` : Lore / Chronologie / Personnages / Campagnes / Membres

**Lore :**
- Entité `LoreArticle` (worldId, characterId?, title, content, isPublic, tags CSV, order)
- CRUD complet `GET|POST|PUT|DELETE /api/world/{worldId}/lore`
- `GET /api/world/{worldId}/lore/character/{characterId}` — articles liés à un personnage
- `LoreSection.vue` — card grid (gradient déterministe), viewer full-screen, éditeur style livre (TipTap)
- `LoreArticleViewer.vue` + `LoreArticleEditor.vue`
- Filtre isPublic : non-owners voient uniquement les articles publics

**Chronologie :**
- Entité `TimelineEvent` (worldId, fictiveDate string, sortOrder, title, description, isPublic)
- CRUD complet `GET|POST|PUT|DELETE /api/world/{worldId}/timeline`
- `TimelineSection.vue` — ligne verticale gauche, `q-expansion-item` par event, badge date gold
- `TimelineEventEditor.vue` — dialog full-screen TipTap

**Personnages du lore :**
- `Character.IsLore: bool` — toggle "Fait partie de l'histoire" dans `CharacterConfigDialog`
- `GET /api/world/{worldId}/characters/lore` — retourne les personnages IsLore=true de l'univers
- `WorldCharactersSection.vue` — grille portraits, clic → dialog hero + `LoreSection` filtré
- `LoreArticle.CharacterId?` — articles associables à un personnage

**Migrations :**
- `AddLoreAndTimeline` — LoreArticle + TimelineEvent
- `AddIsLoreCharacter` — Character.IsLore + LoreArticle.CharacterId

---

## Règles absolues — Migrations EF Core

**Ne jamais créer de fichiers de migration manuellement.**
EF Core gère le snapshot et les Designer files — toute migration écrite à la main crée des incohérences.

Quand un changement d'entité nécessite une migration, donner la commande à exécuter :
```bash
cd backend/Noctaris
dotnet ef migrations add <NomDeLaMigration>
dotnet ef database update
```

> **⚠️ IMPORTANT — Ne jamais éviter les changements DB par peur de "toucher la base".**
> Si une feature nécessite un nouveau champ, une nouvelle entité, une FK ou une relation,
> **il faut le faire sans hésiter** : modifier les entités C#, ajouter la config EF dans `NoctarisContext.cs`,
> créer la migration avec la commande ci-dessus. Ne pas contourner avec des champs JSON, des champs
> réutilisés à tort, ou des hacks client-side pour éviter la migration. Le schéma doit refléter le domaine.

---

## Migrations EF Core (ordre chronologique)

1. `Init`
2. `MigrateCampaignPlayersToRoles`
3. `MapPinAndRemoveMjNote`
4. `AddJournalIsPublic`
5. `AddCombatSystem`
6. `AddCombatSystemToken`
7. `AddCombatParticipantTokenUniqueIndex`
8. `AddLoreAndTimeline`
9. `AddIsLoreCharacter`
10. `AddEncounterTemplates`
11. `AddEncounterTemplateEntryCount`
12. `AddTokenConditions`
13. `AddHideNameForPlayers`
14. `AddCampaignTagsAndVisibility`
15. `AddSpawnPoint`
16. `AddInventory`
17. `AddMapPinIsPickable`
18. `AddMapPinPickedUpAndItemSourceType`
19. `AddMapPinPickedUpBy`

---

## Principe architectural — Vision ≠ Fog of War

Ces deux systèmes sont **indépendants** et doivent le rester dans le code :

- **Vision** : ce qu'un token peut voir (portée, angle, mode, ownership joueur/MJ). Système de permission/filtrage. Fonctionne **avec ou sans fog activé**.
- **Fog of War** : l'overlay noir Pixi.js qui cache les zones non-explorées. Consomme les données de vision pour savoir quoi effacer. Optionnel par scène (`fogEnabled`).
- **Lumières tokens** : halos Pixi.js (`LightLayer.ts` — blend mode `add`, gradient radial canvas 2D, LOS-clippé). Indépendants du fog. Fonctionnent même si `fogEnabled = false`. `TokenLightLayer.vue` désactivé (remplacé Pixi Phase 4).
- **Cycle jour/nuit** : `DayNightLayer.ts` — overlay de ténèbres `blend:multiply` en RenderTexture, percé par gradient doux par source lumineuse (`blend:erase`). Doit être instancié **avant** `LightLayer` — les halos `add` doivent être au-dessus des ténèbres pour que le rendu soit intégré.

**Ordre z Viewport Pixi (critique) :** `BackgroundLayer → WallLayer → PixiTokenLayer → PinLayer → DayNightLayer → LightLayer → FogLayer`

Ne jamais coupler la logique de vision à `FogOfWar.vue`. Si fog désactivé, la vision (POV joueur, restriction ownership) doit continuer à fonctionner.

Voir `documents/feature-vision-lighting.md` et `documents/feature-lighting-daynnight.md` pour le détail d'implémentation.

---

## Points d'attention pour la prochaine session

- **Phase 4 — Migration Pixi.js ✅ COMPLÈTE** (étapes 0-7). Canvas unifié, voir `documents/plan-migration-pixi.md`.
- **Phase 4.5 — 12/14 items.** Reste : transfert objet interactif sur carte (MapPin pickable).
- 130 warnings nullable C# — non bloquants, à traiter progressivement
- Hub SignalR ne vérifie pas encore le statut Campaign avant d'accepter les actions joueurs

**Animation glissement tokens (mai 2026) :**
- `TokenSprite.ts` — `animateTo(x, y)` : tween 220ms ease-out via Ticker Pixi sur chaque sprite
- Premier positionnement : instantané. Moves suivants (local drop + SignalR `TokenUpdated`) : animés.
- `stepTween()` tick séparé du tick animation conditions (deux `tickFn` indépendants)

**Système de murs — état actuel (mai 2026) :**
- ✅ Pose/édition : solid, invisible, door, window — CRUD complet + SignalR realtime
- ✅ Sélection/déplacement : mode select, drag corps ou endpoint, Delete key
- ✅ Collision tokens : les murs solid/invisible/door-fermée bloquent le déplacement
- ✅ **Vision bloquée par murs** : raycasting complet — `visionRaycasting.ts` calcule un polygone de visibilité depuis chaque token contre tous les murs bloquants. `FogLayer.ts` dessine ce polygone au lieu du cercle. `visibleTokenIds` vérifie l'occlusion murale.
- ✅ **Forme de vision polygone** : 72 rayons réguliers (5°) + rayons précis aux endpoints de murs = arc lisse en zone ouverte, ombre nette contre les murs. STEP = π/36 (était π/90) pour rester sous le seuil earcut (~196 vertices).
- ✅ **Exploration fog clippée par murs** : `_updateExplorationMask` appelle `computeVisionPolygon` per cercle d'exploration. Quand les murs changent, `invalidateExplorationMask()` force un re-bake complet. Les cercles chargés depuis DB sont aussi re-clippés contre les murs actuels.

**Règles vision murs :** solid / invisible / door-fermée → bloquent vision. door-ouverte / window → laissent passer.
**Fichier clé :** `src/pixi/visionRaycasting.ts` — `blocksVision()`, `computeVisionPolygon()`, `isVisionOccluded()`
**Piège earcut PixiJS 8 :** earcut échoue silencieusement au-delà de ~196 vertices → polygone de vision invisible. Fix : STEP = π/36 garde le total < 150 vertices pour tout nombre de murs réaliste.
**Templates de rencontres — architecture clé :**
- `EncounterTemplate` (campaignId, name) + `EncounterTemplateEntry` (characterId, offsetX, offsetY, count)
- Spawn : formation principale step = `max(tokenWidthCells, tokenHeightCells) * CELL` par entrée ; sub-formation = `tokenWidthCells/HeightCells * gridSize` pour count > 1
- Tokens spawned ajoutés directement au tokenStore côté MJ (SignalR filtre les événements propres)
- `GameEncounterPanel.vue` émet `startSpawning(templateId)` → overlay crosshair dans GamePage
- Coordonnées spawn : `(clientX - rect.left - pan.x) / zoom` (pan exposé depuis usePanZoom)

---

## Statuts visuels tokens — architecture

**Deux entités :**

```
ConditionDefinition
- Id, Key (string unique — stable pour IGameSystem Phase 5), Label
- IconMdi (string), Color (hex)
- AnimationType : none | pulse | glow | shake | flash | rotate
- AnimationSpeed : slow | normal | fast
- ShowAura (bool), AuraSize : small | medium | large

TokenCondition (jointure Token ↔ ConditionDefinition)
- Id, TokenId FK, ConditionDefinitionId FK
- Source? string, Duration? int (null = permanent), AppliedAt
```

**Backend :**
- Migration `AddTokenConditions`
- Admin CRUD : `GET|POST|PUT|DELETE /api/admin/conditions`
- Token : `POST /api/token/{id}/conditions`, `DELETE /api/token/{id}/conditions/{conditionId}`
- `TokenDto` embarque `ICollection<TokenConditionDto>` (avec `ConditionDefinition` incluse)
- SignalR : `ConditionAdded(stageId, tokenId, dto)` + `ConditionRemoved(stageId, tokenId, conditionId)`
- `conditionKey` = string opaque, pas de validation liste → compatible IGameSystem Phase 5

**Frontend :**
- Visuels pure CSS/HTML sur `GameToken.vue` (zéro Pixi.js)
  - Aura : pseudo-element `::before` derrière token, `border-radius: 50%`, blur coloré
  - Ring : `box-shadow` animé couleur condition
  - Badge icône : coin bas-gauche, max 4 empilés
  - Animations `@keyframes` mappées sur `AnimationType` + `AnimationSpeed`
- `conditionStore` Pinia — charge définitions au boot
- Settings admin : tableau CRUD ConditionDefinition, color picker, icon picker mdi, vitesse animation

**Radial menu token (Foundry-style) :**
- Clic droit sur token → menu radial autour du token (HTML/CSS positionné absolument, centré sur token)
- MJ : tous les tokens ; Joueur : uniquement ses tokens owned (`token.character.owner.id === currentUserId`)
- Items disposés en arc/cercle autour du token via `transform: rotate + translate`
- Fermeture : clic dehors ou Escape
- Item "Conditions" (icône mdi-shield-star) → ouvre un sub-panel (liste des conditions disponibles)
  - Conditions actives sur le token = surlignées/cochées
  - Clic = toggle (POST si absente, DELETE si présente)
  - Position sub-panel : ancré à côté du radial menu
- Autres items futurs : supprimer token, configurer, etc.
- Composant dédié `TokenRadialMenu.vue` — reçoit `token`, `isMJ`, `currentUserId`, `conditions`, `tokenConditions`
