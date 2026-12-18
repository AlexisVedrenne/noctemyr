# Noctaris — CLAUDE.md

Logiciel de JDR (jeu de rôle) homemade. Interface de table virtuelle avec gestion de campagnes, cartes, tokens, personnages et temps réel.

---

## Stack technique

**Backend** : `backend/Noctaris/`
- .NET 10, C#, ASP.NET Core
- Entity Framework Core 10 + PostgreSQL (Npgsql)
- SignalR pour le temps réel
- JWT Bearer authentication
- **Mapperly 4.x** (Apache-2.0, généré à la compilation) : entité → DTO dans `Mappers/DtoMapper.cs`, méthodes d'extension `x.ToXxxDto()` / `liste.ToXxxDtos()` (déc. 2026, remplace AutoMapper, dont la licence depuis la v15 — RPL-1.5 ou commerciale — n'est pas compatible avec l'AGPL : **ne jamais le réintroduire**). Règles gardées d'AutoMapper : chaque méthode accepte `null` et rend `null` (navigation non chargée), une liste nulle donne une liste vide, gestion des références (cycles chargés par EF). Les collections des entités sont toujours initialisées (`= new List<T>()`) : non chargées, elles sont vides, jamais nulles. Nouveau DTO : déclarer sa méthode dans `DtoMapper` ; une propriété de même nom que l'entité est copiée d'office, un calcul passe par `[MapProperty]` / `[MapPropertyFromSource]`
- Swashbuckle 10.x / OpenAPI 2.x (types dans `Microsoft.OpenApi`, plus de sous-namespace `Models`)
- SkiaSharp 3.119 (MIT) pour les images : ré-encodage upload (supprime EXIF/GPS, GIF gardés tels quels) + vignettes 400 px, via `Helpers/ImageProcessing.cs`. **Ne pas réintroduire SixLabors.ImageSharp ≥ 3.2** : licence exigée au build Release (Docker), les 3.1.x ont des failles High.

**Frontend** : `frontend/src/`
- Vue 3 Composition API + TypeScript
- Quasar 2.x (Material Design)
- Pinia (stores)
- Pixi.js 8 (canvas unifié — toutes les couches carte : background, tokens, lumières, épingles, brouillard)
- SignalR client (@microsoft/signalr)
- Axios
- vue-i18n (Composition API, `legacy: false`) — FR (défaut) + EN, voir `documents/guide-i18n.md`
- PWA (Quasar PWA, `src-pwa/`, `boot/pwa-update.ts` + `SWUpdateDialog.vue`)

**Infra** : Docker + Traefik (Let's Encrypt) + PostgreSQL + Redis optionnel (cache snapshots de scène). Voir `documents/docker/`, `docker-compose.yml`, `docker-compose.local.yml`.

**Tests** : `tests/integration/access-control.mjs` — test d'intégration API + SignalR (contrôle d'accès + statut de campagne + combat + règle partagée + retrait / rôle d'un membre en partie + météo synchronisée + droits d'écriture des médias + PV masqués en combat sur SignalR + notes privées jamais envoyées aux autres joueurs + type des pings (focus réservé au MJ, 1 / 250 ms) + curseurs en direct (aux autres seulement, limités, effacés à la sortie du niveau et à la déconnexion) + voix (niveau transmis et borné, limite de fréquence, « se tait » envoyé par le serveur au départ du niveau et à la déconnexion) + premier lancement (jeton exigé, statut avant / après), 181 vérifications). Nécessite un backend sur une **base vide** (il crée lui-même le SuperAdmin) ; mode d'emploi en tête du fichier. `tests/integration/token-sheet.mjs` — fiches et inventaires par token + initiative serveur + spawn de rencontre + export/import (44 vérifications, nuages des niveaux et animations des lumières compris), même backend, peut tourner juste après. `tests/integration/snapshot-cache.mjs` — snapshot de scène à jour après déplacement / édition perso / fiche sans `X-Client-Id` (utile avec Redis, à lancer après token-sheet). `tests/integration/services.mjs` — admin (users, invitations), auth (invitation, reset mdp via token écrit en base par `psql`/`docker exec`), chat (dés, jet secret, réglage dés), templates de rencontre (placement sur la grille), lien d'invitation de campagne, membres (pseudo, rôles, couleurs), synchro météo des niveaux, définitions de systèmes de jeu, nombres de lore / d'événements de la liste des univers, ambiance dans l'aperçu d'invitation, membres d'un univers sans email, système de jeu gardé quand une modification ne l'envoie pas ; PV masqués en combat absents des réponses aux joueurs ; tourne après les autres (383 vérifications, dont le niveau d'un joueur à l'ouverture de la partie, la torche, le marquage Boss, les toits, les nuages, la vitesse / force des animations de lumière, l'animation des lumières par lot et les notes des personnages). `tests/integration/shared-characters.mjs` — personnages partagés entre campagnes (ajout, refus, fiche commune, synchro coupée / rétablie, médias, retrait, rattachement, supprimer partout, retrait d'un joueur, création dans un dossier, 57 vérifications). Résultats attendus (déc. 2026) : 181 / 44 / snapshot 10 PASS / 383 / 57 (`services.mjs` vérifie aussi les types de personnage par compte). **Tests navigateur** : `tests/e2e/` (`@playwright/test`, mode d'emploi dans son `README.md`, plan `documents/feature-tests-e2e.md`) — fixtures `gm` / `player` (deux contextes déjà connectés, sessions écrites par `auth.setup.ts`), `data` (chaque fichier crée son univers / sa campagne par l'API), échec si une page lève une erreur JS. Lots 0 (`smoke.spec.ts`) et 1 (`characters/` : acteurs, types, partagés, générateur de jeton, fiche / inventaire) faits, plus `home.spec.ts` (accueil), `door.spec.ts` (connexion, inscription, page 404, rejoindre), `campaigns.spec.ts`, `worlds.spec.ts` (liste et page d'un univers) et `characters-page.spec.ts` (page Personnages), `admin.spec.ts` (administration), `companion.spec.ts` (compagnon : téléphone → page sans carte, choix du personnage, dés au chat, Boss, « Voir la carte » mémorisé ; ordinateur → bouton « Vue compagnon » ; MJ sur téléphone : jetons du niveau par type et PV, « Pas sur ce niveau », fiche Vestigia pas plus large que l'écran, −/+ de 40 px, retour qui ferme la fiche et les dés, envoi des joueurs, dés secrets, pause ; écran allumé seulement page visible), `game.spec.ts` (**la partie, version courte, 16 déc. 2026** : ouverture MJ + joueur, niveau d'un joueur, jeton déplacé vu par le MJ, chat + dés, combat + torche limitée à 1 case via l'anneau du tour `.cbo-ring`, bouton torche + touche L + barre Boss seulement quand son jeton entre en combat, pas de gel à la sélection — désélection < 200 ms, vérifié qu'il échoue sur l'ancien brouillard ; toits : rectangle glissé en mode Préparer, reçu par le joueur, Suppr ; nuages : densité au clavier dans le volet Météo, reçue par le joueur ; jour / nuit : heure du MJ reçue par le joueur, carte et horloge de la barre ; lumières : animation « Ondes » + vitesse choisies dans la fenêtre, reçues par le joueur ; code couleur collé, préréglage « Torche » puis « Couleur d'avant », « Animer les lumières » par couleur ; notes : note privée écrite dans l'onglet Notes de la fiche, puis partagée ; pings : jauge pendant l'appui, ping reçu avec le nom du joueur, clic bref sans ping, Alt = alerte, Maj du MJ = carte du joueur centrée ; curseurs en direct : curseur du joueur vu par le MJ au bon endroit, disparu sur l'interface, P les masque ; appuyer pour parler : choisi dans le volet de la voix, T maintenu = le joueur voit le MJ parler, U coupe) ; 48 passent, **16 ignorés (`test.fixme`) : les anciens tests qui ouvrent la partie (acteurs, partagés, fiche / inventaire, générateur, types, smoke) visent l'interface d'avant la refonte, à réécrire**. Repères de la partie dans `fixtures/helpers.ts` : `openGame` (`.sg-topbar` + `.map-stage`), `openPanel` (onglet du rail `.sg-sidebar [role=tab][aria-label]`), `actorRow` (`.ar` / `.ar-name`) ; les fixtures marquent l'écran d'entrée de l'accueil comme vu ; les anciens scripts (hors dépôt, scratchpad des sessions : `f4v` → `f14v`, `syncv`, `stampv`, `wallv`, `tavernv`, `sliderepro`, `sharedv`, `typesv`) y sont portés par lots. Les scripts qui interceptent une route de personnage (`page.route`) la reconnaissent au chemin (`u.pathname.endsWith(...)`) : ces routes portent maintenant `?campaignId=`. **CI** : `.github/workflows/ci.yml` (build .NET, vue-tsc, lint, les 5 tests sur Postgres + Redis de service, job `e2e` : front compilé en SPA servi sur 9100 — adresse de l'API écrite dans `frontend/.env` par le job, Quasar ignore la variable du shell seule — + Playwright, rapport et traces en artefact à l'échec). SMTP injoignable en CI (`Smtp__Host` 127.0.0.1:1). Pas encore de tests unitaires.

---

## Architecture backend

```
Controllers/     → 25 contrôleurs REST (Admin, Auth, Campaign, Character, CharacterNote, CharacterType, Chat, Combat, Condition, Encounter, ExplorationHistory, GameSystem, Inventory, Journal, Lore, Map, MapExport, MapPin, Media, Playlist, Timeline, Token, User, WorldCharacter, World)
Services/        → Admin, Auth, Campaign, Character (+ CharacterViewResolver, CharacterSharingService), CharacterType, Chat, Combat, Condition, Dice, Email, Encounter, ExplorationHistory, GameSystemDefinitions, Inventory, Journal, Lore, Map (cartes, scènes, jour/nuit, météo) + Map/WallService, LightService, PortalService (découpés nov. 2026), MapExport, MapPin, Media, Playlist, Realtime, StageSnapshot, Timeline, Token, World
GameSystems/     → IGameSystem, GameSystemRegistry, SimpleJdr / Vestigia / LesCendres GameSystem
Repositories/    → Couche data access (pattern Repository) — les services n'utilisent pas `NoctarisContext` directement. Exceptions assumées : `MapExportService` (transaction unique sur tout l'import), `CampaignAccessService`, `RealtimeNotifier`
Entities/        → 44 entités EF Core
DTOs/            → DTOs ; correspondances entité → DTO dans Mappers/DtoMapper.cs (Mapperly)
Hubs/GameHub.cs  → Hub SignalR
Data/NoctarisContext.cs → DbContext EF Core
Exceptions/AppException.cs → Exception métier avec StatusCode
Exceptions/GlobalExceptionHandler.cs → seul point exception → HTTP : AppException = son code + message ; le reste = loggé, 500 générique `{ message }`. **Pas de try/catch dans les contrôleurs, pas de wrap `throw new Exception(..., ex)` dans services/repos** : lever `AppException(msg, code)` (404 introuvable, 403 refus, 400 invalide). Messages écrits en français ; **tout nouveau message (erreur ou `{ message }` de succès) doit avoir sa traduction dans `Localization/MessageTranslator.cs`** (renvoyée quand le front envoie `Accept-Language: en`, depuis `<html lang>`).
Migrations/      → 61 migrations nommées (dernière : AddCharacterNotes)
```

**Cache snapshots de scène (juin 2026)** : `IStageSnapshotCache` — `RedisStageSnapshotCache` si `ConnectionStrings:Redis` défini, sinon `NullStageSnapshotCache` (no-op). Accélère `RequestStageSnapshot` au switch de scène. **Règle : tout événement qui modifie le contenu du snapshot (tokens + leur perso + conditions, murs, lumières) doit invalider le snapshot de la scène** — fait dans `RealtimeNotifier` (perso = toutes les scènes de la campagne). Sérialisation en `IgnoreCycles` (avant nov. 2026 chaque SET échouait en silence sur `Owner.Characters`, le cache ne servait jamais).

## Architecture frontend

```
pages/           → login, home, world (index+detail), campaign (index+GamePage)
components/game/ → combat/ (panneau combat découpé : ligne participant + dialogs ajout groupé / rejoindre / PV, règles dans `composables/useCombatRules.ts`), GameMapStage (wrapper events+global light), PixiStage (canvas Pixi unifié), panneaux, overlays extraits de GamePage (GameRulerOverlay, GameStatusOverlays, GameCombatOverlays, GameDoorButtons, GameLightMarkers ; `GameFloatingChat` supprimé au lot 2 du Seuil : le chat est un onglet), HUD « Le Seuil » (GameToolbar, GameSidebar, GameToolDock, GameTokenBar, GameInitiativeStrip, `dice/GameDiceTray`)...
pages/campaign/GamePage.vue → orchestrateur (~1 000 lignes, découpé nov 2026, voir documents/refactor-gamepage.md). L'ORDRE des appels de composables y est significatif (watchers enregistrés à l'appel). `realtime.setHandlers` = bus multi-abonnés (nov. 2026) : chaque handler s'ajoute aux autres, retour = désabonnement, auto-désabonné au démontage si appelé pendant le `setup` ; **après un `await`, garder le retour et l'appeler à l'unmount**.
pixi/            → BackgroundLayer, PixiTokenLayer, TokenSprite, LightLayer, PinLayer, FogLayer, WallLayer, DayNightLayer, VFXLayer, WeatherLayer, RulerLayer, visionRaycasting, wallCollision, PixiTextureCache, shaders/
stores/          → 25 stores Pinia (token, campaign, character, map, media, encounterTemplate, wall, lightSource, inventory, playlist, combat, condition, journal, lore, timeline, mapPin, chat, game, gameSystem, admin, auth, world, explorationHistory, characterType...)
composables/     → useGridSnap, useKeyRepeat, usePanZoom, useVision, useWallEditor, useAmbientAudio, usePlaylistAudio, useLocalAudioMix, usePortalManagement, useSpawnSystem, useGiveMode, usePingSystem, useLiveCursors, useVoiceInput (+ useSpeakingIndicators), useLocale, useGameRealtimeHandlers, useRealtime*...
game-systems/    → core/ (registry + adapter interface), simple-jdr/, vestigia/, les-cendres/ (adapter + fiche Vue + types), vfxBus
i18n/            → fr/ (défaut), en/ — `SupportedLocale = 'fr' | 'en'`
boot/            → realtime.ts (SignalR, reconnexion auto + rejoin groupes), i18n.ts, pwa-update.ts, axios.ts, data.ts, interaction-guard.ts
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
- `Token` : positionX, positionY, rotation, sheetData? — lié à Character + MapStage

**Fiche par token (nov. 2026)** : `Character.TokensShareSheet` (défaut `true`, toggle dans `CharacterConfigDialog`). `true` = tous les tokens lisent/écrivent `Character.SheetData` (PJ). `false` = chaque token créé (pose ou rencontre) reçoit une copie dans `Token.SheetData` (5 gobelins = 5 fiches). Bascule lié→non lié : copie dans les tokens existants ; non lié→lié : fiches tokens effacées (confirmation). `PUT /api/character/{id}/sheet?tokenId=` — le serveur écrit dans le token seulement si le perso est non lié ; renvoie `SheetUpdateResultDto { characterId, tokenId?, sheetData }`. SignalR `TokenSheetUpdated(stageId, tokenId, sheetData?)`. **Front : toujours passer par `game-systems/core/sheetAccess.ts`** (`tokenSheet(token)`, `readSheet`, `saveSheet`) — ne jamais lire `token.character.sheetData` directement. Combat : les PV d'un participant avec token viennent de la fiche (adapter `getHp`/`getHpPatch`) ; `CombatParticipant.CurrentHp/MaxHp` = miroir + participants sans token.

**Personnages partagés entre campagnes (déc. 2026)** — un seul personnage dans plusieurs campagnes du même univers, **jamais de copie** (détail : `documents/feature-personnages-partages.md`). `Character.Campaign` = campagne d'**origine** (porte la version de référence) ; `CampaignCharacter` = participation à une autre campagne (dossier Acteurs propre, `IsSynced`, copie des champs séparables). Règles à respecter :
- **« Personnages de la campagne X »** = origine X ∪ participations X : passer par `CharacterRepository` (`InCampaign`, `ExistsInCampaignAsync`, `AllInCampaignAsync`), jamais `c.Campaign.Id == X`.
- **Campagne de l'action** : les contrôles d'accès d'un personnage prennent la campagne où l'action a lieu (`EnsureCanControlCharacterAsync` / `EnsureCharacterMemberAsync(..., campaignId)`) : celle du niveau, du jeton, de l'épingle, du combat, sinon `?campaignId=` (absent = origine). Ses MJ, réglages et statut s'appliquent. Front : `campaignParams(characterId)` (`utils/campaignContext.ts`) sur fiche, inventaire, garde-robe, jetons d'un perso.
- **Synchro coupée** (`PUT character/{id}/sync?campaignId=`, MJ, jamais sur l'origine) : **tout séparé sauf le lore** — fiche, inventaire (`InventoryItem.CampaignCharacterId`), image / taille / opacité du jeton, garde-robe, vision, lumière, nom masqué, modes « par jeton ». Nom, type, portrait, joueur, lore restent communs. **Seul `CharacterViewResolver` choisit la version** (lecture : liste, jetons, snapshot, combat, pose, rencontres, portail ; écriture : config, fiche, garde-robe, objets) ; la liste des champs séparables est `ICharacterSplitFields` / `CharacterSplitFields.Copy` (un nouveau champ séparable va là).
- **Diffusion** : toute modification part à chaque campagne qui utilise la version modifiée (identité : toutes), chacune avec sa version et son dossier (`BroadcastUpdatedAsync`) ; suppression diffusée à toutes ses campagnes.
- **Ajouter / retirer** : `GET character/campaign/{id}/available`, `POST character/{id}/campaign/{campaignId}` (même univers, même système, 409 si présent, 404 si le MJ ne mène aucune de ses campagnes, option « ajouter aussi son joueur »), `DELETE character/{id}/campaign/{campaignId}` (ses jetons et entrées de rencontre de cette campagne partent ; refusé pour sa seule campagne). **Supprimer partout** = `DELETE character/{id}`, MJ de l'origine seulement.
- **Rattachement** (retrait de l'origine, suppression de la campagne d'origine) : plus ancienne participation synchronisée, sinon la plus ancienne dont la copie devient la référence ; une seule écriture (`RehomeAsync`).
- **Joueur retiré** d'une campagne : il garde un personnage partagé tant qu'il est membre d'une autre de ses campagnes.
- `CharacterDto.campaigns` (origine en premier, `isOrigin`) et `isSynced` : badge « Partagé », menus « Retirer de cette campagne » / « Supprimer partout », bandeau + interrupteur dans `CharacterConfigDialog`, fenêtre `AddWorldCharacterDialog`.

**Types de personnage par compte (déc. 2026)** — plus de liste globale ni de gestion par le super-admin (détail : `documents/feature-types-personnage.md`). `CharacterType.OwnerId` : chaque compte crée, renomme, supprime **ses** types (tout rôle), **depuis la liste « Type de personnage » des fenêtres du personnage** (pas dans le profil : refusé par l'utilisateur). **Une campagne utilise les types du propriétaire de son univers** (`GET characterType/campaign/{id}`, chargé par `game.init` dans `campaignTypes`) ; le serveur refuse un autre type pour un personnage, sauf son type actuel (toujours gardé : personnage partagé, données converties). Nom unique **par compte**. Supprimer un type utilisé exige `?replacementId=` (ses personnages y passent ; la base supprimerait sinon les personnages en cascade). Compte neuf : « Personnage joueur », « PNJ », « Créature » (`CharacterType.DefaultsFor`, dans les dépôts qui créent un compte). Types d'avant (sans propriétaire) : convertis **une fois au démarrage** (`GiveOwnerlessTypesToOwnersAsync`) ; le code n'écrit jamais de type sans propriétaire. Front : `CharacterTypeSelect.vue` (types de la campagne + type actuel ; pour le propriétaire de l'univers : nom + Entrée = nouveau type, crayon / corbeille sur chaque type → `CharacterTypeRenameDialog`, `CharacterTypeDeleteDialog` avec remplacement), filtres du panneau Acteurs = types des personnages listés.

**Inventaire par token (déc. 2026)** : même principe, interrupteur à part `Character.TokensShareInventory` (défaut `true`). `false` = `InventoryItem.TokenId` renseigné : chaque token a son sac, copié à la pose (main ou rencontre) depuis l'inventaire du perso (TokenId null = modèle). Bascule partagé→séparé : copie dans les tokens sans objet ; séparé→partagé : objets fusionnés dans celui du perso (même nom/description/image = quantités additionnées). Routes `api/character/{id}/inventory?tokenId=` (le serveur résout l'inventaire réellement utilisé), don `{ targetCharacterId, targetTokenId?, quantity? }`. **Front : `inventoryRef(character, token)` / `inventoryKey` (`stores/inventory.ts`)** ; le joueur gère l'inventaire de son perso même si la modification des fiches est coupée.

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
- `PingReceived(stageId, x, y, senderName, senderId, kind)` — `kind` = `ping` | `alert` | `focus` (focus = MJ seulement, sinon ramené à `ping` ; 1 ping / 250 ms par connexion) ; client→serveur `SendPing(stageId, x, y, kind)` (déc. 2026)
- `PlayerSpeaking(stageId, userId, tokenId, level)` / `PlayerStoppedSpeaking(stageId, userId)` — voix (niveau 1..3) ; client→serveur `SendSpeaking(stageId, tokenId, level)` (≤ 1 / 100 ms) / `SendStoppedSpeaking` ; « se tait » envoyé aussi par le serveur au `LeaveStage` et à la déconnexion (déc. 2026)
- `CursorMoved(stageId, userId, x?, y?)` — curseur en direct, aux **autres** connexions du niveau (`OthersInGroup`), ≤ 33 Hz par connexion ; `null` = sorti de la carte, toujours transmis et non compté ; envoyé aussi par le serveur à `LeaveStage` et à la déconnexion ; client→serveur `SendCursor(stageId, x?, y?)` (déc. 2026)
- `StageActivated(campaignId, MapStageDto, originClientId)`
- `CampaignPlayersChanged(campaignId)` — membres, rôles, couleurs ou pronoms changés : chaque page recharge la liste des joueurs (déc. 2026)
- `CampaignAccessRevoked(campaignId)` / `CampaignRoleChanged(campaignId)` — au sous-groupe `user:{id}` juste avant que le hub ferme ses connexions à la campagne (`GameHub.AbortCampaignConnections`) : retiré = la page quitte la partie ; nouveau rôle = reconnexion immédiate, il rejoint avec ce rôle (déc. 2026)
- `ConditionDefinitionSaved(ConditionDefinitionDto)` / `ConditionDefinitionDeleted(definitionId)` — à **toutes** les connexions (définitions communes à l'instance), déc. 2026

`originClientId` = header `X-Client-Id` pour éviter l'écho. Header absent → `string.Empty` dans les contrôleurs : **toujours diffuser** (la diffusion invalide aussi le cache snapshot).

**Contrôle d'accès (nov 2026)** : `ICampaignAccessService` (`Services/Access/`) = source unique « membre / MJ » (rôle `CampaignUserRole` ou propriétaire du monde). Le hub refuse `JoinStage`/`JoinCampaign`/`RequestStageSnapshot` aux non-membres et ignore les `Send*` hors scène autorisée ; l'expéditeur des pings/règles vient de l'identité JWT, jamais du client.
Groupes (`HubGroups`) : `stage:{id}` / `campaign:{id}` + sous-groupes `:gm` et `:players`. **Toute donnée réservée au MJ doit être envoyée au sous-groupe `:gm`, jamais au groupe commun** (filtrer côté client ne protège rien). Appliqué : journal privé, épingles cachées non interactives (les cachées cliquables/à l'approche restent envoyées aux joueurs, révélées côté client), **PV du combat masqués** (réglage `combat.showHpToPlayers` coupé ou `HpVisible` d'un participant : `:gm` reçoit tout, `:players` les participants à 0/0 ; réponses REST à un joueur = ses personnages seulement ; `CombatService.PlayersView` / `ForViewerAsync`, `RealtimeNotifier.ToCampaignSplit`). Les fiches des jetons (`sheetData`) restent envoyées à tous (le joueur n'ouvre que les siennes à l'écran).
**REST** : chaque contrôleur de contenu vérifie via `ICampaignAccessService` avant d'appeler le service. Règles : membre = lecture ; MJ = écriture (cartes, scènes, murs, lumières, portails, perso, dossiers, playlist, journal, épingles, export) ; joueur = ses propres persos/tokens (déplacer, conditions, garde-robe, inventaire, exploration, traverser un portail) + ouvrir/fermer portes et fenêtres non verrouillées (`SetDoorOpenAsPlayer`, seul `IsDoorOpen` change). Les références croisées (portail, token, don d'objet, ramassage) doivent rester dans la même campagne. Médias : seul le créateur renomme/supprime. Propriétaire d'un monde = toujours l'utilisateur du JWT. Test : `tests/integration/access-control.mjs` (base vide obligatoire).

---

## État actuel (juin 2026)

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

**Bootstrap / premier lancement (revu déc. 2026) :**
- `POST /api/auth/bootstrap` — crée le premier SuperAdmin si aucun compte n'existe **et** avec le bon jeton de premier lancement (`IBootstrapToken`, singleton) : `Bootstrap:Token` de la config (`BOOTSTRAP_TOKEN` en Docker) sinon jeton aléatoire tiré au démarrage et écrit dans les journaux avec le lien `{FrontendUrl}/setup?token=…`, comparé en temps constant, oublié une fois le compte créé (mémoire seulement : un redémarrage en tire un autre). 403 sinon. `GET /api/auth/bootstrap/status` → `{ needed }`. Page « Premier lancement » `pages/auth/SetupPage.vue` (route publique `setup`) ; la connexion y renvoie tant que `needed`. Tests / CI : `Bootstrap__Token=bootstrap` (avant : champ `token` jamais vérifié, le premier visiteur d'une instance neuve pouvait la prendre)

**Déploiement :**
- Guide Debian historique supprimé du dépôt ; déploiement actuel : `documents/docker/deploiement-docker.md`
- systemd service + Nginx reverse proxy + Let's Encrypt + bootstrap

### Fonctionnel (socle existant)
- Auth JWT (login/register/token)
- CRUD World, Campaign, Map, MapStage, Character, Token, Media
- SignalR temps réel (tokens, characters, maps, stages)
- Rendu jeu : canvas Pixi unifié (carte, tokens, lumières, brouillard…) + grille en overlay CSS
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
- Templates de rencontres — ✅ complet : CRUD + spawn avec count (1 à 20), jetons placés par le serveur sur la grille, SignalR realtime, bandeau d'invocation
- Chat — ✅ complet : texte + dés `/r` + jet secret `/sr` (SignalR `user:{id}`) + chuchotements + delete MJ + filtres
- Pings carte — ✅ complet : hold 1s → cercle animé + nom expéditeur, SignalR éphémère
- Nom token masquable — ✅ complet : `Character.HideNameForPlayers`, toggle CharacterConfigDialog, masqué côté joueurs dans TokenLayer
- Paramètres campagne — ✅ complet : `Campaign.Tags/IsPublic/CoverId`, `CampaignSettingsDialog` câblé (cover picker, tags chips, toggle public). Tags/isPublic persistés uniquement — pas d'effet gameplay pour l'instant.
- Build .NET 10 → 0 erreur

### Partiel / placeholder
- `GameCombatPanel.vue` — ✅ complet : tracker initiative, start/end session, participants, HP bar MJ, join dialog joueur (d20), SignalR realtime, ordre du tour par glisser-déposer MJ (`PUT .../participants/order`, change `Order` pas l'initiative, le tour courant suit son participant). Dégâts / soins : `POST .../combat/{sessionId}/hp` (`participantIds`, `amount`, `kind` damage|heal) — MJ sur tous, joueur sur ses persos même si `playersCanEditCharacters` est faux ; PV bornés 0..max, écrits dans la fiche (via `IGameSystem.GetHp/GetHpPatch`, `pvCurrent`/`pvMax` par défaut) + miroir participant ; trace chat type 4 (publique) ou 5 (MJ + auteur si PV masqués). UI : sélection par cases à cocher + `CombatHpDialog` (montant, Dégâts/Soin ; fixer directement = MJ, une cible).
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

### Phase 4.6 — ✅ COMPLÈTE (mai 2026)

Correctifs stabilisation : toggle lumières MJ, ratio token temps réel, guard 403 suppression tokens joueur, pin invisible joueur, journal privé joueur, couleurs joueurs chat, mise à jour campagne dynamique, overlay pause transparent, bouton Fullscreen.

### Phase 6 — Audio & ambiance ✅ COMPLÈTE (mai 2026)

- Audio d'ambiance par stage : `AmbientAudioFileId` + `AmbientAudioYoutubeUrl` sur `MapStage`
- `useAmbientAudio.ts` — HTML5 Audio (fichiers) + YouTube IFrame API (lazy singleton), `playStage/stopAll/setVolume`
- Toggle boucle : `AmbientAudioLoop: bool`, migration `AddAmbientAudioLoop`
- Section "Son d'ambiance" fusionnée dans onglet Ambiance de `MapStageConfigDialog`
- `GamePage.vue` — watch `currentStage` → play/stop auto

**Migration :** `AddAmbientAudio`, `AddAmbientAudioLoop`

### Phase 6.1 — Playlist MJ ✅ COMPLÈTE (mai 2026)

- Entités `Playlist` (campaignId, name) + `PlaylistTrack` (playlistId, order, title, sourceType, mediaFileId?, youtubeUrl?)
- CRUD `GET|POST|PUT|DELETE /api/playlist/campaign/{id}` + `/api/playlist/{id}/tracks` + `POST /tracks/reorder`
- `POST /api/playlist/campaign/{id}/play|stop` — broadcast SignalR `PlaylistPlay/Stop` (commande + URL, pas bytes)
- `usePlaylistAudio.ts` — HTML5 Audio + YouTube IFrame API (instance séparée de `useAmbientAudio`)
- `useLocalAudioMix.ts` — `musicVolume` + `ambientVolume` persistés localStorage
- `playlistStore.ts` — CRUD + état lecture (`currentTrack`, `isPlaying`, `loopTrack`, `loopPlaylist`)
- `GamePlaylistPanel.vue` — MJ : CRUD + play par piste ; Joueurs : "En lecture" en lecture seule
- `GamePage.vue` — SignalR handlers + auto-advance MJ si loopPlaylist

**Migration :** `AddPlaylist`

### Phase 5 — Systèmes de jeu ✅ COMPLÈTE (juin 2026)

- `IGameSystem` interface : `Key`, `Label`, `ComputeSheet(currentJson, patchJson)`, `GetDefense(sheetData)`
- `GameSystemRegistry` — découverte via DI
- `Campaign.GameSystemKey` (string, défaut `"simple-jdr"`) + `Character.SheetData` (JSONB)
- `GET /api/gamesystems` + `PUT /api/character/{id}/sheet` (validation + calcul dérivés)
- `SimpleJdrGameSystem` : 4 stats (Force/Agilité/Esprit/Social, pool 12pts), PV max, Défense, Mana max, 4 armes, 3 armures, 4 talents, 9 sorts, 8 techniques
- `SimpleJdrCharacterSheet.vue` : mode compact (barres HP/Mana) + mode full (stats cliquables → `/r`, équipements, sorts, techniques)
- `diceFormulas.ts` : initiative, attaque mêlée/distance/magique, dégâts
- VFX bus (`vfxBus.ts`) pour effets combat
- Extension : créer `XxxGameSystem.cs` + enregistrer + `frontend/src/game-systems/xxx/` — zéro modification code existant

**Migration :** `AddGameSystem`

### Phase 5.1 — Systèmes Vestigia & Les Cendres ✅ (juin 2026)

- `GameSystemDefinition` (entité, migration `AddGameSystemDefinition`) — définition éditable côté admin, page `/admin` onglet Game Systems (`GameSystemsPage.vue`, règles rendues en HTML).
- `VestigiaGameSystem` (v0.6, migration `AddVestigiaGameSystem`) et `LesCendresGameSystem` (v0.1 post-apo, migration `AddLesCendresGameSystem`, fiche en 4 onglets, action médecine, charge max). Specs : `documents/game-systeme/`.
- Architecture : `documents/game-systeme/game-systems-architecture.md`.
- Frontend : `game-systems/core/` (`GameSystemRegistry.ts`, `IGameSystemAdapter.ts`, `ISheetComponentProps.ts`) + un dossier par système (`adapter.ts`, `types.ts`, `index.ts`, fiche Vue).
- Dé d'initiative configurable par système (combat).

### Autres ajouts juin 2026 (hors phases)

- **i18n ⏸ en pause depuis nov. 2026** — vue-i18n FR/EN. Recompté le 11 déc. 2026 : 149 `.vue`, tous passent par `t()` sauf ceux sans texte et les fiches game-systems (du texte en dur peut rester dans des fichiers qui utilisent `t()`). Tout nouveau composant utilise `t()` dès le départ. Suivre `documents/guide-i18n.md` (clés `common.*` d'abord, `fr` = source, `en` miroir).
- **Sécurité ✅** — audits `documents/audit/` (API : 20/20 corrigés + revue nov. 2026, front : findings fermés). Revue nov. 2026 : contrôle d'accès hub + REST via `ICampaignAccessService` (voir section SignalR), endpoint `DebugRealtime` anonyme supprimé, refus de permission en **403 jamais 401** (le front déconnecte sur 401), dépendances patchées (0 vulnérabilité prod ; `Microsoft.Bcl.Cryptography` transitif épinglé en 10.0.16, déc. 2026). Politique mdp renforcée, CORS restreint (headers SignalR autorisés), rate-limit auth, IDOR fermés (worlds, media, campaign players), Mailgun et `JwtKey` de dev hors du dépôt (`dotnet user-secrets`, déc. 2026 ; CI : `Smtp__Host` injoignable, aucun mail envoyé), MIME/taille upload limités, JWT en query pour média.
- **Invitation joueur campagne ✅** — `CampaignInvitation` (migration `AddCampaignInvitation`), lien d'invitation, `JoinCampaignPage.vue`. Admin : édition identité user, invitations étendues.
- **Dossiers de personnages ✅** — `CharacterFolder` (migration `AddCharacterFolders`), `ActorFolderTree.vue`, accès fiche depuis config.
- **`AddExplorationHistoryUniqueIndex`** — unicité exploration par (token/scène).
- **Overlay chargement scène ✅** — `StageLoadingOverlay.vue` au changement de scène.
- **PWA ✅** — service worker, `pwa-update.ts` attend `controllerchange` avant reload.
- **Redis snapshot cache ✅** — voir section backend.
- **Fix fog ✅** — reconstruction exploration depuis mémoire à la sélection d'un token.
- **Perf brouillard d'exploration (16 déc. 2026, gels du MJ en session)** — `FogLayer` : polygone de chaque cercle en cache (`polygonCache`, vidé par `invalidateExplorationMask`), calculé en tâche de fond après chargement (`warmPolygons`) ; `buildBaseFog` ne recuit rien quand le brouillard est caché (MJ sans sélection) et recuit tout quand la liste affichée change (identité du tableau). `useFogExploration` : listes non réactives, doublons par clé, un cercle tous les quarts de rayon, autosauvegarde des seuls personnages modifiés. **Ne jamais raycaster toute l'exploration dans un geste** ; mesurer avec `pw/freezeprobe.mjs` (export de la carte de session de l'utilisateur, `documents/maps-export-2026-12-16.zip`, non versionné).
- **Perf Pixi ✅** — réduction VRAM/draw calls/redraws ; hash murs par lumière (fix freeze après toggle porte).
- **Présence ✅** — MJ inclus dans la liste joueurs, sync au join.
- **Docker/Traefik** — `documents/docker/`, `docker-compose*.yml`, `traefik/`.

---

### Novembre 2026

- **Sécurité** — revue complète : hub SignalR (appartenance, groupes `:gm`/`:players`), contrôle d'accès sur tous les contrôleurs de contenu, endpoint debug supprimé, 403 au lieu de 401. Détail : section SignalR ci-dessus + `documents/audit/security-audit-api.md` (revue nov. 2026).
- **Dépendances** — NuGet et npm patchés (0 vulnérabilité prod), `yarn.lock` et deps parasites (`npm`, `i`) retirés, Docker `node:22`. `typescript-eslint` figé en 8.46.1 via `overrides` (la 8.72 signale à tort des assertions nécessaires, son autofix casse les types).
- **Refactor `GamePage.vue`** — 2 339 → ~1 040 lignes, 6 composants + 9 composables extraits sans changement de comportement. Plan, pièges et structure : `documents/refactor-gamepage.md`. **L'ordre des appels de composables dans GamePage est significatif.**
- **Bugs corrigés** — handlers journal en triple (seul `useRealtimeJournal` reste), portes invisibles pour le MJ en préparation, templates de rencontre chargés pour les joueurs, refus en 401 qui déconnectaient l'utilisateur.
- **i18n** — mis en pause (65/92).

### Décembre 2026 — audit UX de la partie (`documents/audit/audit-ux-game.md`)

Fonctionnalité par fonctionnalité (F1 → F14), MJ + joueur testés en parallèle (Playwright). **Faits : F1 à F14, audit terminé** (commits `cc728f2` → `c1d73d4`). Règles et briques nées de l'audit, à réutiliser :
- **Temps réel** : `realtime.status` (connected / reconnecting / disconnected), reconnexion sans fin, `realtime.resyncs` → `game.resync()` recharge tout après une coupure. `GameConnectionBanner`, `GameLoadState` (erreur / refus / carte vide).
- **Vocabulaire** : une **carte** contient des **niveaux** (`MapStage`) ; panneau « Cartes ». `map.fetchAll(campaignId, { followActive })` garde la vue du MJ. Niveau sans image = 30 × 20 cases. Supprimer le niveau / la carte des joueurs active un autre niveau (serveur).
- **Échecs** : jamais de bascule optimiste sans retour arrière — stores `wall`, `token` (`updateTokenNow` recharge les jetons), météo / heure (`fetchAll`) affichent `apiErrorMessage` puis reviennent à l'état serveur.
- **Suppressions** : `ConfirmDeleteDialog` partout en partie (jeton, lumière, portail, épingle, carte avec nom à retaper) ; mur = toast « Annuler ». Seul le MJ retire un jeton de la carte (403 serveur).
- **Vision** : `isPointSeenBy(x, y, viewerTokens, walls, gridSize)` (`visionRaycasting.ts`) = règle unique pour les boutons de porte, le son des portes entendu par un joueur et le clic sur une épingle (pas de vision réglée = tout est vu). Mur invisible = bloque les jetons seulement.
- **Jetons** : numérotés par personnage (`utils/tokenLabel.ts`, « Gobelin 2 ») ; menu radial nommé (Fiche, Conditions, Garde-robe, Retirer). Fenêtres verrouillables comme les portes.
- **Fenêtres `persistent`** : Échap géré à la main (`useEscapeToCancel` ou écouteur `keydown` en capture) ; erreur affichée dans la fenêtre, saisie gardée.
- **Initiative** : toujours tirée par le serveur (`IGameSystem.InitiativeDie` / `GetInitiativeBonus`, miroir des adapters front) ; jamais une valeur envoyée par un client. Réglage `combat.initiativeMode` : `auto` = les jetons des joueurs du niveau entrent au démarrage, `manual` = bouton « Lancer l'initiative ». Jet au chat : public pour un PJ, MJ seul pour un PNJ. Participant nommé comme sur la carte (« Gobelin 2 »).
- **Musique en cours** : retenue en mémoire du serveur (`IPlaybackStateStore`, singleton, perdue au redémarrage) ; une page ouverte en cours de session reprend via `GET playlist/campaign/{id}/now` (`resumePlaylist` dans `useGameAudio`) ; boucles changées en lecture via `PUT .../loops` → `PlaylistLoopsChanged`.
- **Jets secrets (`/sr`)** : résultat (type 2) pour l'auteur et les MJ ; notification « résultat masqué » (type 3, enregistrée) pour les autres joueurs seulement (sous-groupe `:players`).
- **Rencontres** : le serveur place les jetons invoqués (`EncounterFormation` : case cliquée, bloc compact de cases entières, sans chevauchement, dans le niveau) ; 1 à 20 jetons par entrée (`EncounterService.MaxTokensPerEntry`, même limite dans la fenêtre). Colonnes `OffsetX/OffsetY` de `EncounterTemplateEntry` inutilisées (retirées des DTO).
- **Météo / jour-nuit communs aux niveaux (déc. 2026, après l'audit)** : `Map.SyncWeather` / `SyncDayNight` (config de carte, onglet Général ; `MapDto` en `bool?` : absent = valeur gardée). Cocher aligne les autres niveaux sur `MapDto.SyncFromStageId` (niveau affiché par le MJ s'il est sur la carte) sinon le plus bas. Synchro active : toute modif météo (type, intensité, vent, son) ou jour-nuit (activé, heure, vitesse, vision) d'un niveau — config du niveau, `PUT stage/{id}/weather`, `PUT stage/{id}/time` — est recopiée (`MapService.SyncLevelsAsync`, seuls les niveaux changés) et diffusée par `BroadcastLevelSynced` : `StageUpdated` au groupe du niveau **et** au sous-groupe `:gm` de la campagne. Côté client, `onStageUpdated` patche n'importe quel niveau de la liste (plus seulement l'affiché). Panneaux Météo / Jour-nuit : icône « Commun(e) à toute la carte ».
- **Membres d'une campagne** : retirer un membre ou changer son rôle ferme ses connexions à la campagne (sinon il garde les groupes, `:gm` compris, jusqu'à reconnexion). Le propriétaire du monde est listé `Owner`, jamais retiré ni rétrogradé (400) ; sa ligne de membre est créée à sa première couleur / ses premiers pronoms. Ajout par pseudo (`AddPlayerDto.Pseudo`), déjà membre = 409. Couleur `#RRGGBB`, pronoms ≤ 40, rôle connu, mode d'initiative `auto` / `manual`. Réglage « effets de statut » supprimé.
- **Droits d'écriture des médias (déc. 2026)** : créer un dossier, envoyer un fichier (`media/upload`) ou une image liée (`media/upload/file`) exige le droit de **modifier** l'élément du dossier racine (`IMediaRepository.CanEditEntityAsync` / `CanEditFolderAsync`) : campagne / carte / épingle = MJ (ou propriétaire de l'univers), univers = propriétaire, personnage = MJ ou joueur propriétaire, dossier sans élément = son créateur, type inconnu = refusé (403). Avant, aucun contrôle (faille). Nom de dossier obligatoire. L'image liée est ré-encodée comme les autres (EXIF / GPS retirés). La lecture passe toujours par `CanAccessFileAsync`. Personnage partagé : MJ / membre de **n'importe laquelle** de ses campagnes (fait déc. 2026).
- **Générateur de jeton (déc. 2026)** : `TokenStampDialog.vue` (onglet Apparence, « Créer un jeton »). Tout dans le navigateur : images chargées en blob via l'API (pas de canvas « tainted »), cercle centré dans une image au format du jeton (hauteur 400 px, largeur au ratio, max 1200), cadres aucun / simple / double / doré / pointillé, fond facultatif ; PNG dans le dossier de la garde-robe sinon « Jetons » (créé une fois, réutilisé si l'envoi échoue), posé dans le formulaire.
- **Médias** : `MediaNameDialog` garde le nom et affiche l'erreur (`createFolder` / `renameFolder` du store lèvent) ; suppressions par `ConfirmDeleteDialog` ; actions visibles (fichier : supprimer ; dossier : bouton « … ») en plus du clic droit ; `MediaPickerDialog` titré selon `accept`.
- **Outils** : Échap quitte règle / dessin (`useRuler.exitTool`, aussi appelé par la main). Règle aimantée au centre des cases (Maj = libre), « 4,5 cases ». Diffusion règle : client ≤ 1 envoi / 90 ms + envoi différé de la dernière position ; le hub jette les envois à moins de 80 ms **sauf l'effacement** (coordonnées nulles). Un événement éphémère renvoyé à l'expéditeur (ping) est ignoré s'il vient de soi. Micro : `useSpeakingIndicators` (appel pendant le setup) relit le niveau à chaque prise de parole, anneau = jeton sélectionné du niveau sinon premier jeton du joueur, micro libéré au démontage, refus = message (voir « Voix — qui parle »).
- **Fiche jamais enregistrée** : `SheetData` null = valeurs par défaut du système (`IGameSystem.DefaultSheet()` côté serveur, `parseSheet('')` côté front), jamais 0/0.
- **Identité d'un joueur diffusée** : toujours `OwnerDto` (id, pseudo, prénom, nom, image), jamais `UserDto` (email, rôles) dans un DTO envoyé aux membres (`CharacterDto.Owner`, `CharacterTokenDto.Owner`).
- **SignalR omet les `null`** (`WhenWritingNull`) : une mise à jour fusionnée côté client doit remettre à `null` les champs absents qui peuvent être vidés (`mergeCharacter` dans `useRealtimeCampaign`).
- **Direction « Le Seuil » (déc. 2026)** — nouvelle page d'accueil immersive validée sur maquette (`documents/maquettes/accueil-v3.html`) : scène animée plein écran de la dernière table, pellicule des tables, onglets Je mène / Je joue, musique générative et sons. Règles de design, de mouvement, de **performance (obligatoires)** et de son : `documents/design/direction-le-seuil.md`. Plan : `documents/feature-le-seuil.md` (étapes 1 à 7 ; ambiances de campagne au catalogue, choisies à la création, présélection par système). **Étape 1 faite** : `css/seuil.css` (jetons, polices locales New Rocker + IBM Plex Mono, licences OFL dans `css/fonts`, styles Quasar et gabarit commun des pages) s'applique **sous `body.seuil`**, classe posée par `MainLayout` et retirée en le quittant : la partie (`EmptyLayout`) garde ses styles. Tout nouveau style « Le Seuil » global passe par `body.seuil …` (les fenêtres Quasar sont rattachées à `<body>`). Anciennes variables `--color-*` remappées sous `body.seuil` ; Quasar `primary` = or (texte sombre forcé sur `bg-primary`). `MainLayout` = rail de 80 px (barre du bas sur mobile), profil = `.rail-profile`. **Étape 2 faite — son** : `src/ambiances/` (`soundEngine.ts` tout synthétisé, `moods.ts`, `useAmbianceSound.ts` instance unique) ; sons d'interface et ambiances **toujours par `useAmbianceSound()`** (`play('dice'|'gong'|'whoosh'|'page'|'tick')`, `setAmbiance(clé | null)`, à remettre à `null` en quittant la page) ; coupé par défaut, jamais démarré hors d'un geste, volumes = `useLocalAudioMix` (musique / ambiance / effets) ; pas de son au survol ni de bruit continu (règles : `direction-le-seuil.md` § 5). Bouton son = `SoundButton.vue` dans le rail. **Étape 3 faite — ambiances de campagne** (migration 54) : catalogue de 8 clés, **même liste côté front (`ambiances/catalog.ts`) et serveur (`AmbianceCatalog`)** — une nouvelle ambiance s'ajoute aux deux, avec son décor (`ambiances/scenes.ts`) et son mode (`ambiances/moods.ts`) ; `ambianceOf(campagne)` = sa clé, sinon `defaultAmbianceFor(système)` (Simple JDR → Sanctuaire, Vestigia → Néant, Les Cendres → Ruines). Choisie à la création (`CampaignForm`), changée par **sa propre route** `PUT campaign/{id}/ambiance` (jamais par `PUT campaign`, que les formulaires envoient incomplet), non diffusée (visible hors partie seulement). Décor = `AmbianceScene.vue` (couches + particules + profondeur ; couverture de la campagne à la place du dessin si elle existe), choix = `AmbiancePicker.vue` (aperçu animé + « Écouter » + vignettes immobiles). Particules : mesurer la taille de mise en page (`clientWidth`), jamais `getBoundingClientRect` (fenêtre Quasar ouverte avec `scale` = canvas 1 × 1, aperçu blanc). **Étape 4 faite — accueil** : `pages/home/IndexPage.vue` (données, son, actions) + `components/home/` (`HomeStage` scène / compagnie / pellicule, `HomeTables`, `HomeHeroes`, `HomeJoin`, `HomeWorlds`, `HomeSearch`, `homeModel.ts`). Rôle à une table = propriétaire de l'univers ou membre `GameMaster` → « Je mène », sinon « Je joue » (`toHomeTable`) ; compagnie = personnages des membres `Player`, lus par `characterStore.listByCampaign` (**hors partie, ne jamais appeler `fetchAllByCampaign`**, qui remplace la liste de la partie). Inclinaison des cartes = `composables/useTilt.ts` (classe `.tilt`) ; moins d'animations = `composables/useReducedMotion.ts` (à utiliser pour tout nouveau mouvement ; le réglage du profil s'y branchera à l'étape 5). Puces d'état = `.seuil-chip--active|prep|paused|ended|gm|player`, reflet doré = `.seuil-gleam` (globaux, `seuil.css`). **Boutons texte** : jamais de fond pâle ni de soulignement au survol ; un lien texte prend `.seuil-text-btn` (+ `--cartouche-inset`), les `q-btn flat` l'ont d'office : cartouche nuit et or qui se déplie (choix de l'utilisateur). `WorldDto.loreCount` / `eventCount` : remplis par `GET world/all` seulement (visibilité du lecteur). Page Personnages : `?open=<id>` ouvre la fiche. **Étape 5 faite** : écran d'entrée `HomeThreshold.vue` une fois par session (`useThreshold`, « Franchir le seuil » = le geste qui allume le son, Échap = en silence, « Revoir le seuil » dans le panneau son) ; **« Animations réduites »** du profil = `useReducedMotion` (système **ou** réglage mémorisé sur l'appareil) → `html.reduce-motion` (sous `body.seuil` : animations et transitions instantanées) ; tout mouvement en script lit `reduced` (réactif). Dans un style limité, **jamais `:global(html.x) .y`** (compile en règle sur `<html>`) : classe liée au composant. Mesurer les images/s **sur la carte graphique** (Chromium `--use-angle=d3d11 --enable-gpu …`), sinon rendu logiciel trompeur. **Étape 6 (pages) en cours** : connexion = le seuil (`SeuilLayout` sans rail ; `body.seuil` posée **par `useSeuilBody()`**, compteur partagé avec `MainLayout` — jamais `classList.add/remove('seuil')` à la main ; ciel `SeuilSky`, emblème `SeuilMark`) ; connexion réussie = `markArrival()` → l'accueil saute son seuil et avance sa scène. Les autres portes (inscription, réinitialisation, Rejoindre) = `AuthShell` (prop `ambiance` : décor d'une campagne derrière le panneau), sous `SeuilLayout`. L'aperçu d'invitation ne donne jamais la couverture (média illisible pour un non-membre). Page Campagnes faite : une table hors partie = `TableRow` (bannière), onglets `RoleTabs`, liste `useTables()`, actions MJ `useCampaignActions()` (paramètres, suppression) ; **plus de « Modifier » une campagne** : tout passe par ses paramètres. **Dialogues ouverts depuis un composable `.ts` : `useQuasar().dialog` (appelé dans le setup), jamais `Dialog.create` importé de `quasar` (undefined à l'exécution).** Pages Univers faites : **liste** = en-tête de page de liste commun (`seuil.css` : `.seuil-list-page`, `.seuil-head`, `.seuil-head-title`, `.seuil-kicker`, `.seuil-search`, `.seuil-filters`, `.seuil-pills` / `.seuil-pill` / `.seuil-count`, `.seuil-list-empty` — Campagnes les utilise aussi) + tuile `components/worlds/WorldTile.vue` (partagée avec l'accueil, liste = `useWorlds()`, actions = `useWorldActions()` : créer, modifier, supprimer avec nom à retaper) ; **page d'un univers** = `WorldStage` (couverture sinon décor animé de sa dernière campagne **et sa musique**, chiffres dorés qui ouvrent leur onglet), onglets collants avec nombres, lore « manuscrit » (lettrine), chronologie sur fil d'or alterné (date en cartouche), portraits 3:4, campagnes en `TableRow`, membres construits depuis `WorldDto.campaigns[].players` (`worldMembers.ts`). La page charge lore, chronologie et personnages une fois (prop `preloaded` des sections). **Pièges** : (`.lore-section` n'est plus encadrée : `css/components.css` supprimé à l'étape 7) ; une animation d'entrée en `both` fige `transform` (inclinaison et survol bloqués) → `backwards`. Page Personnages faite : galerie des personnages du compte (portrait commun `components/character/CharacterPortrait.vue`, aussi dans l'onglet Personnages d'un univers ; pastille par univers, recherche), fiche = `CharacterDetail.vue` (fenêtre plein écran : décor animé + musique de sa campagne, une puce par campagne qui ouvre la partie, onglets Fiche / Inventaire / Histoire ; `SheetBody` a une prop facultative `fixedTab` sans barre d'onglets interne). `?open=<id>` dans l'adresse : le retour du navigateur ferme la fiche, Échap aussi. **Piège** : un `q-btn flat` est `position: relative` sous `body.seuil` (cartouche) — pour le placer en absolu, le mettre dans un conteneur positionné. Fenêtres communes faites : **socle `.seuil-dialog` global (pas sous `body.seuil`)** — les fenêtres communes s'ouvrent aussi en partie et y gardent le même look nuit et or (choix de l'utilisateur) ; jetons propres `--sd-*`, `--q-primary` = or dedans, anciennes variables `--color-*` remappées dedans (`base.css` force boutons plats et paragraphes avec `!important`). Structure : `.seuil-dialog` (+ `--wide` / `--narrow`) > `SeuilDialogHead` (`components/seuil/`, titre New Rocker, sous-titre, icône, fermeture ; `titleId` → `aria-labelledby`) + `.seuil-dialog-body` (défile) + `.seuil-dialog-foot` (« Annuler » `q-btn flat` `.seuil-dialog-cancel`, bouton principal `.seuil-dialog-ok` or, `.seuil-dialog-danger` rouge) ; dans un `q-form` : `.seuil-dialog-form`. Fait : confirmation de suppression (consigne « tapez le nom » au-dessus du champ, `aria-label` sur le champ), profil, formulaires univers / campagne (envoi d'image en zone pointillée or), paramètres de campagne (4 onglets via `settings/settings-form.scss`), éditeur de lore plein écran (page de manuscrit), éditeur de chronologie (opaque), infos du système, mise à jour PWA (traduite). **Toute nouvelle fenêtre hors partie part de ce socle.** Les tests e2e ciblent les boutons par rôle / classe stable (`.seuil-dialog-danger`), jamais la structure interne. **Administration faite** (`d263aed`, go sur la proposition A + B + C + D) : **une seule page `/admin` à onglets collants** avec leur nombre (Comptes · Conditions · Systèmes de jeu, `?tab=accounts|conditions|systems`, anciennes adresses `/admin/users` etc. = redirections vers leur onglet ; un Admin non super-admin n'a que les conditions, sans onglets, garde du routeur + rail) ; **invitations dans l'onglet Comptes** (« En attente » au-dessus des comptes, pastille « Invitations », recherche commune, « Inviter » dans la barre) ; pas de décor ni de musique (outil) ; panneaux `components/admin/AdminAccounts.vue` / `AdminConditions.vue` / `AdminGameSystems.vue` + style commun `admin-panel.scss` (`@use`), données chargées par la page (état par onglet, prop `state`, `@reload`) ; `ConditionBadge.vue` (pastille comme sur un jeton, effet joué **au survol / focus seulement**, jamais en « animations réduites »), `RolePicker.vue` + `adminRoles.ts` (rôles, ids du seed, `primaryRole`, `roleChip`) ; les 4 fenêtres (compte, invitation, condition, système) sur le socle `.seuil-dialog` ; désactiver un compte et retirer une invitation confirment par `ConfirmDeleteDialog` (plus le `Dialog` Quasar de `plugin/dialog`). **Étape 7 (nettoyage) faite — refonte « Le Seuil » terminée** (`2d4fcf1` → `5570d6f`) : CSS de l'ancienne identité morts supprimés (dont `components.css`, `sidebar.css` ; règles vivantes dans `layout.css`), ancien gabarit de page retiré de `base.css` / `seuil.css`, 47 clés i18n mortes, 404 en « Le Seuil » (`SeuilLayout`, ciel + emblème ; vue seulement déconnecté, la garde mène un connecté à l'accueil), **Inter en local** (`css/fonts/Inter-*.woff2`, plus d'appel Google Fonts), `design-system.md` archivé (`documents/archives/design-system-arcane-studio.md` ; règle « composants Quasar d'abord » reprise dans `direction-le-seuil.md` § 11). **La partie garde l'ancienne identité** (`--color-*`, Inter, Gloock, `base.css`, `game.css`) : ne rien retirer de ce qu'elle utilise. `.text-secondary` / `.text-muted` restent (Quasar les pose sur `color="secondary"`). Le rail est stylé sur l'`<aside>` (`body.seuil .q-drawer`) : QDrawer pose sa `class` sur son contenu. Après « Le Seuil » : au choix de l'utilisateur (roadmap).
- **« Le Seuil » en partie (déc. 2026, en cours)** — plan `documents/feature-seuil-partie.md` (lot 1 mise en page, puis un lot par menu ; **liste « rien d'oublié » par lot**), maquette `documents/maquettes/partie-v2.html`. **Lot 1 fait** : `css/seuil-game.css` importé par `GamePage` (jetons sous `.seuil-game` ; volets Quasar rattachés à `<body>` : classe `sg-pop` sur `q-menu` / `q-tooltip` ; surfaces opaques, jamais de `backdrop-filter` sur la carte), barre `GameToolbar` (lieu carte ▾ › niveau ▾, heure / météo en volet), `GameSidebar` (rail d'onglets fixe + panneau ; **le chat est un onglet**, `activePanel === 'chat'`), `GameToolDock` (**mode Jouer / Préparer du MJ = `prepMode` local, plus le statut** : `buildMode` dans `GamePage` remplace « statut = Préparation » pour murs affichés, portails, épingles, point d'arrivée, sons de porte ; passer la campagne en Préparation l'active), rangée du bas (`GameConnectedPlayersPanel` = groupe avec PV, `GameTokenBar` = jeton sélectionné + dés, vue de la carte), `GameInitiativeStrip` (un joueur termine son propre tour : `CombatService.AdvanceTurnAsync`), raccourcis `useHudShortcuts` + `GameShortcutsDialog` (« ? »), H masque l'interface. Les panneaux gardent leur intérieur jusqu'à leur lot. **Mouvement du HUD** (`seuil-game.css`) : jetons `--sg-in` / `--sg-out` / `--sg-ease`, transitions Vue partagées `sg-panel`, `sg-swap`, `sg-fly`, `sg-rise`, `sg-pop-up`, `sg-banner` (à réutiliser pour tout nouvel élément du HUD), PV en `scaleX` + éclat (`useHpFlash`) ; transform / opacity seulement ; animations réduites = règle propre au HUD (`GamePage` appelle `useReducedMotion()`). Mode Jouer / Préparer dans la barre du haut ; tailles en variables (`--sg-btn` 36, `--sg-btn-sm` 30, `--sg-rail` 46, `--sg-panel`). **Lot 2 (chat) fait** : `GameChatPanel` (jetons `.sg-chat`), plateau de dés commun `dice/GameDiceTray.vue`, lecture des jets `utils/chatRoll.ts` ; « En tant que » : un joueur ne parle qu'au nom de ses personnages (serveur, 403), le MJ au nom de tous. **Lot 3 (Acteurs) fait** : dossiers repliés mémorisés sur l'appareil (`composables/useCollapsedFolders.ts`, `localStorage` par campagne), « Tout replier / déplier », actions de ligne au survol / focus ; **panneaux Acteurs et Épingles réservés au MJ** (le joueur voyait les PNJ et des boutons refusés ; ses épingles ramassées sont dans son inventaire) : rail du joueur = Chat, Combat, Journal, Son. **Lot 4 (Personnage et jeton) fait** : confirmation « Le Seuil » `useSeuilConfirm()` + `SeuilConfirmDialog` (à utiliser pour toute nouvelle question oui / non ; `plugin/dialog` supprimé au lot 13), configuration du personnage en blocs avec aperçu du jeton (`config/char-form.scss`), création avec dossier et « Créer et configurer » (`POST character` accepte `folderId`), menu radial = actions de la barre du jeton + « Configurer » (MJ). **Quasar plafonne une fenêtre à 560 px** (`q-dialog__inner--minimized > div`) : toute fenêtre `.seuil-dialog--wide` le lève (règle dans `seuil.css`, lot 7 ; configuration du personnage et générateur : `seuil-game.css`). **Lot 5 (Fiche et inventaire) fait** : fiche opaque nuit et or dans ses 3 modes, **apparence des fiches par variables `--sh-*`** (`game-systems/core/sheetTheme.ts`, posées par `SheetBody` ; un système peut donner son `theme` à l'enregistrement — règle dans `game-systems-architecture.md` § 2.5), inventaire avec « Modifier » un objet (`inventoryStore.saveItem`) ; **une mise à jour d'objet renvoie toujours son image et son épingle d'origine** (le serveur remplace ce qu'on n'envoie pas). Traduction des fiches = lot 5 bis. **Lot 6 (Combat) fait** : panneau réorganisé (round, « Au tour de », bouton or), lignes avec PV sous le nom, « À terre », clic = centrer la carte (`focusToken` ignore un jeton non vu), portrait commun `combat/CombatPortrait.vue`, fenêtres du combat sur le socle, marques de carte en opacité / transform seulement (anneau or, coins rouges) ; **une fenêtre montée en permanence (`v-model`) qui utilise `useEscapeToCancel` doit passer `() => !open.value` en garde**, sinon elle avale Échap pour toute la page. Notifications du chat à gauche du panneau ouvert et en bas pendant un combat. **Lot 7 (Cartes) fait** : panneau réorganisé (cartes en blocs avec vignette, niveaux **du plus haut au plus bas** comme des étages — même ordre dans le menu de la barre du haut —, « Montrer aux joueurs » en texte, interrupteur jour / nuit retiré : il est dans le volet heure), création de carte en 2 étapes (image du premier niveau une fois la carte créée : ses médias vivent dans son dossier), **largeur / hauteur d'un niveau toujours modifiables** même remplies par l'image (choix de l'utilisateur), sélecteur de médias avec Ressources partout, 5 fenêtres de carte / niveau / export sur le socle. **Lot 8 (Épingles et éléments de carte) fait** : **boutons posés sur la carte = `.sg-mapbtn`** (`seuil-game.css` : disque nuit opaque, liseré `--mb-c`, halo sombre, lisible sur toute image ; `--square`, `--dashed`, `--muted`, `.sg-mapbtn-badge` ; tout nouveau bouton de carte le prend), épingles Pixi sur la même palette (or vue, orange approche, gris cachée), panneau Épingles en blocs (clic = centrer, « Lire », dossiers mémorisés : `useCollapsedFolders(id, kind)`), **centrer la carte = `focusPoint` dans `GamePage`** (milieu de la partie visible à gauche du panneau ouvert), éditeur / lecteur d'épingle, lumière, portail (Échap à la main, fenêtre `persistent`), son de porte (« Écouter ») sur le socle ; une fenêtre qui gère Échap à la main laisse passer la touche quand une liste Quasar est ouverte (`document.querySelector('.q-menu')`). **Lot 9 (Journal) fait** : recherche + filtre Toutes / Publiques / Privées (MJ), **page de lecture dans le panneau** (précédente / suivante, Échap = retour à la liste par un écouteur en capture tant que le focus est dans le panneau), **« Nouveau » des joueurs = `useJournalSeen()`** (appareil, instance unique, nombre sur l'onglet du rail ; `JournalStore.loadedCampaignId`), fenêtre d'entrée sur le socle (calendrier nuit et or ; `text-primary` de Quasar est `!important`), abandon par `useSeuilConfirm`. (Les `<p>` ne sont plus forcés en gris par `base.css` depuis le lot 13 : ils héritent de leur parent ; hors partie, `seuil.css` leur donne `--ink-muted`.) Notes des joueurs : idée de l'utilisateur pour plus tard (roadmap, Futur). **Lot 10 (Rencontres) fait** : panneau en blocs (portraits « ×n », « Invoquer » toujours visible, = « Annuler » pendant l'attente, Dupliquer), fenêtre `encounter/EncounterTemplateDialog.vue` sur le socle (personnages cherchables, − / +) ; pendant l'invocation la case visée est encadrée en or (`GameStatusOverlays`) ; **bandeaux de mode avec bouton (invocation, don) = `.mode-banner--action` dans la colonne du haut de `GamePage`** (centrés sur la carte visible, empilés avec l'ordre du tour et les avis ; `.give-banner` gardée pour l'e2e). **Lot 11 (Musique et son) fait** : carte lecteur `PlaylistNowPlaying` (MJ : précédente / stop / suivante via `PlaylistStore.neighbour`, boucles en boutons), **piste finie sans boucle = le MJ arrête la musique pour tous** (`useGameAudio`), « Mes volumes » repliable, listes en blocs (`useCollapsedFolders(id, 'playlist')`), pistes réordonnables (`moveTrack`, glisser ou Alt + flèches) et modifiables, fenêtres sur le socle (les actions create / rename / addTrack / updateTrack du store lèvent : l'erreur reste dans la fenêtre) ; onglet « Musique » ; clic sur une piste = cette piste seule, « Lire la liste » = enchaîner ; **volumes = boutons rotatifs `components/seuil/SeuilKnob.vue` (QKnob de Quasar, choix de l'utilisateur), en partie et dans le bouton son hors partie**. **Lot 12 (Médias) fait** : `MediaPickerDialog` sur le socle large (même fenêtre en partie et hors partie), vignettes communes `media/MediaTiles.vue` (« Actuel » via la prop `currentId` du sélecteur, Écouter par `composables/useAudioPreview.ts`, un son à la fois), dossier vide = zone de dépôt, ressources retirables sur place ; le sélecteur filtre les deux onglets par type (images par défaut). **Lot 13 (Nettoyage final) fait** : `plugin/dialog` supprimé, **fenêtres ouvertes par le code = `$q.dialog` (`useQuasar()` dans le setup)**, `Dialog.create` seulement dans `boot/pwa-update.ts` ; `animations.css` supprimé (transition de route dans `layout.css`) ; règles mortes de `game.css` / `base.css` retirées. Page mobile (`GameMobilePage`) = lot à part, plus tard. Suite : lot 5 bis (traduction des fiches), puis lot 0 (tests e2e de la partie).
- **Open source (déc. 2026, en cours, rien de publié)** — plan `documents/open-source.md`. Décidé : **AGPL-3.0-or-later**, contributions par **DCO** (`Signed-off-by`), historique gardé mais nettoyé sur une copie au moment de publier (secrets + email de l'auteur). Fait : `LICENSE`, `README.md` anglais + `README.fr.md`, `CONTRIBUTING.md` (conventions, DCO, règles IA), `CODE_OF_CONDUCT.md`, `SECURITY.md`, `NOTICE.md`, modèles d'issues / PR ; `.env.local-docker` (vrai mot de passe SMTP) n'est plus suivi. AutoMapper remplacé par Mapperly (18 déc. 2026). **Bloquant avant publication** : origine et licence des sons de `public/sounds/`, nettoyage de l'historique au moment de publier (premier compte protégé par un jeton depuis le 18 déc. 2026). Ne jamais réintroduire de dépendance sous licence non compatible AGPL.
- **Menus dans un dialog `seamless`** (panneau latéral, fiche) : Quasar 2.35 ancre ses menus en CSS natif (Chromium) et monte ceux d'un dialog `seamless` dans `<body>` ; l'ancre est refusée dans une boîte `fixed`. Règle globale `game.css` : `.q-dialog--seamless .q-dialog__inner { position: absolute }` (même boîte).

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
16. `AddStagePortals`
17. `AddLightVisibilityRange`
18. `AddMapPinFolder`
19. `AddInventory`
20. `AddMapPinIsPickable`
21. `AddMapPinPickedUpAndItemSourceType`
22. `AddMapPinPickedUpBy`
23. `FixStagePortalCascadeDelete`
24. `AddWalls`
25. `AddDoorLocked`
26. `AddLightSourcesAndDayNightCycle`
27. `AddGameSystem`
28. `AddDiceLabel`
29. `AddPlayerColorAndPronouns`
30. `AddCampaignSettings`
31. `AddAmbientAudio`
32. `AddAmbientAudioLoop`
33. `AddPlaylist`
34. `AddWeather`
35. `AddPortalReturnPortalId`
36. `AddWeatherWindAngle`
37. `AddGameSystemDefinition`
38. `AddShowGrid`
39. `AddWardrobeFolder`
40. `AddExplorationHistoryUniqueIndex`
41. `AddVestigiaGameSystem`
42. `AddDoorSound`
43. `AddResourceLibrary`
44. `AddActiveStage`
45. `AddCharacterFolders`
46. `AddCampaignInvitation`
47. `AddLesCendresGameSystem`
48. `AddTokenSheetData`
49. `AddLoreAuthorAndUniqueEmail` — `LoreArticle.AuthorId` (brouillons privés des joueurs : visibles par l'auteur et le propriétaire du monde) + index unique filtré sur `User.Email` (emails stockés en minuscules)
50. `AddTokenInventory` — `Character.TokensShareInventory` (défaut true) + `InventoryItem.TokenId` (FK Token, cascade) : inventaire propre à chaque token
51. `AddMapLevelSync` — `Map.SyncWeather` / `Map.SyncDayNight` (défaut false) : météo / jour-nuit communs aux niveaux d'une carte
52. `AddCampaignCharacters` — table `CampaignCharacter` (personnage partagé : participation à une campagne autre que son origine, dossier Acteurs propre, `IsSynced` + copie des champs séparables) + `InventoryItem.CampaignCharacterId` (inventaire d'une campagne désynchronisée). Voir `documents/feature-personnages-partages.md`
53. `AddCharacterTypeOwner` — `CharacterType.OwnerId` (FK User, cascade) : types de personnage propres à chaque compte. Facultatif en base seulement pour les types d'avant, convertis au démarrage. Voir `documents/feature-types-personnage.md`
54. `AddCampaignAmbiance` — `Campaign.AmbianceKey` (`varchar(40)`, facultatif) : ambiance de la campagne (décor animé + musique) prise dans le catalogue ; `null` = celle de son système de jeu. Voir `documents/feature-le-seuil.md`
55. `AddActiveStageChangedAt` — `Campaign.ActiveStageChangedAt` (facultatif) : date du dernier changement du niveau des joueurs par le MJ, pour la règle « niveau d'un joueur » (`my-stage`)
56. `AddTokenIsBoss` — `Token.IsBoss` : première version du Boss (marqué sur le jeton), retirée par la 57
57. `MoveBossToCharacter` — `Character.IsBoss` + `CampaignCharacter.IsBoss` (champ séparable), `Token.IsBoss` supprimé : le Boss est un réglage du personnage (configuration, onglet Général)
58. `AddRoofs` — table `Roof` (niveau, coins du polygone en une colonne JSON `Points`, cascade avec le niveau) : zones couvertes dessinées par le MJ, la météo ne tombe pas dessous
59. `AddStageClouds` — `MapStage.CloudDensity` (0..1, défaut 0 = pas de nuages) + `MapStage.CloudSpeed` (0..1, défaut 0,5) : ombres de nuages qui traversent le niveau
60. `AddLightAnimationSettings` — `LightSource.AnimationSpeed` / `AnimationIntensity` + `Character` et `CampaignCharacter` `.LightAnimationSpeed` / `LightAnimationIntensity` (0..1, défaut 0,5 = normal ; champs séparables d'un personnage partagé) : vitesse et force de l'animation d'une lumière
61. `AddCharacterNotes` — table `CharacterNote` (personnage, campagne, auteur, titre ≤ 200, texte HTML, `IsShared`, `IsPinned`, cascade avec les trois) : notes des joueurs sur un personnage, onglet « Notes » de la fiche

---

## Principe architectural — Vision ≠ Fog of War

Ces deux systèmes sont **indépendants** et doivent le rester dans le code :

- **Vision** : ce qu'un token peut voir (portée, angle, mode, ownership joueur/MJ). Système de permission/filtrage. Fonctionne **avec ou sans fog activé**.
- **Fog of War** : l'overlay noir Pixi.js qui cache les zones non-explorées. Consomme les données de vision pour savoir quoi effacer. Optionnel par scène (`fogEnabled`).
- **Lumières tokens** : halos Pixi.js (`LightLayer.ts` — blend mode `add`, gradient radial via RenderTexture, LOS-clippé). Indépendants du fog. Fonctionnent même si `fogEnabled = false`. `TokenLightLayer.vue` désactivé (remplacé Pixi Phase 4).
- **Cycle jour/nuit** : `DayNightLayer.ts` — RenderTexture blanche percée par gradient doux par source lumineuse (`blend:erase`), redessinée seulement quand lumières / murs / portes changent ; montrée par deux sprites : ombre `multiply` (`darkSprite`) + éclat `screen` (`glowSprite`), **l'heure ne change que leur teinte et opacité** (palette `SKY` / `skyAt` : nuit bleu lune lisible, aube violette puis rose, heure dorée 17 h 15, coucher 18 h 30, crépuscule violet 19 h 30). **Le temps défile** (`setTime`) : saut ≥ 0,5 h = 3 s par les heures intermédiaires (plus court chemin du cadran), petits pas = 0,35 s, niveau neuf / ouverture / animations réduites = immédiat ; `setEnabled` = fondu 1,5 s ; `onTime` donne l'heure affichée aux nuages. Doit être instancié **avant** `LightLayer` — les halos `add` doivent être au-dessus des ténèbres pour que le rendu soit intégré.

**Ordre z Viewport Pixi (critique) :** `BackgroundLayer → WallLayer → PixiTokenLayer → PinLayer → DayNightLayer → speakingRingsContainer → LightLayer → FogLayer`

Ne jamais coupler la logique de vision à `FogOfWar.vue`. Si fog désactivé, la vision (POV joueur, restriction ownership) doit continuer à fonctionner.

Voir `documents/archives/feature-vision-lighting.md` et `documents/archives/feature-lighting-daynnight.md` pour le détail d'implémentation.
Voir `documents/archives/design-vision-light-fog.md` pour les règles de séparation Vision / Lumière / Fog (décision juin 2026).

---

## Points d'attention pour la prochaine session

- **Phase 4 — Migration Pixi.js ✅ COMPLÈTE** (étapes 0-7). Canvas unifié (doc de plan supprimé).
- **Phase 4.5 ✅ COMPLÈTE** — MapPin pickable inclus.
- **Phase 4.6 ✅ COMPLÈTE** — correctifs stabilisation.
- **Phase 5 ✅ COMPLÈTE (juin 2026)** — systèmes de jeu : `IGameSystem`, `GameSystemRegistry`, Simple JDR complet (stats, armes, sorts, fiche Vue).
- **Phase 6 + 6.1 ✅ COMPLÈTES** — audio ambiance + playlist MJ avec broadcast SignalR.
- **Refactoring GPU lumières ✅ (juin 2026)** — `LightLayer` + `DayNightLayer` : canvas 2D long-lived remplacés par `RenderTexture` (pattern hybride canvas temp → RT → `canvas.width=0`). Helper `renderGradientToRT`/`makeGradientRT`/`renderEraserToRT`/`makeEraserRT` dans `src/pixi/shaders/radialGradient.ts`. Élimine double stockage VRAM (~8MB→4MB/lumière) et `CanvasSource` long-lived. Contexte WebGL stable — plus de `CONTEXT_LOST_WEBGL`. Détail : `documents/archives/plan-refactor-light-gpu.md`.
- **Bugs murs ✅ CORRIGÉS (juin 2026)** — vision polygone + collision sub-grid (voir section murs ci-dessous).
- **Collision murs flush ✅ (juin 2026)** — `clampMovementToWall` : marge 1px supprimée. Token s'arrête bord visuel flush contre le mur (`minT` direct, plus de `safeT`). Pour murs sur ligne de grille, token atterrit sur position grille correcte.
- **Vision porte temps réel ✅ (juin 2026)** — Ouverture/fermeture porte déclenche maintenant `updateCurrentVision` immédiatement. Fix : le watcher `walls` dans `PixiStage.vue` appelle `fogLayer.updateCurrentVision(visionShapes, lightShapes)` après `buildBaseFog`. Le `computed` `visionShapes` dépend de `walls` → recalcul polygones automatique.
- **Drag & drop médias ✅ (juin 2026)** — `MediaExplorer.vue` panneau droit accepte le drop natif OS. Counter-based (`dragCounter`) évite flicker. Overlay visuel + validation `accept`. Upload dans `selectedFolderId` courant.
- **Fiche déplaçable ✅ (juin 2026)** — `CharacterSheetDialog.vue` mode standard : drag depuis `.dialog-header`, `transform: translate` sur `.sheet-card`. Position persistée dans `localStorage` (`noctaris:sheet-dialog-pos`), restaurée au mount. Mode panel inchangé.
- **Bug portails ✅ (juin 2026)** — spawn point dynamique au traverse : `ReturnPortalId` stocké sur `StagePortal`, destination calculée live (retour → spawnPoint stage → TargetX/Y fallback). Migration `AddPortalReturnPortalId`. Clic droit → dialog édition (PUT si edit, POST si create).
- **Toits ✅ (17 déc. 2026)** — zones couvertes : sous un toit, la météo qui tombe, vole ou dérive (pluie, rideaux, ronds, neige, sable, feuilles, cendre, **brouillard et son voile pâle** — ajouté sur retour de l'utilisateur) est coupée ; voile sombre des autres météos, fumée de cendre et éclair restent. Entité `Roof` (migration 58), routes `api/map/stage/{id}/roofs` (membres = lecture, MJ = écriture, 3 à 64 points), SignalR `RoofCreated/Updated/Deleted` au groupe du niveau (pas dans le snapshot : chargés par REST, `useRoofs`), export / import (`data/roofs.json`, absent des anciennes archives). Invisibles pour les joueurs ; le MJ voit les contours en pointillé en mode Préparer (`GameRoofOverlay`, SVG). Outil « Toits » de la barre de gauche (`useRoofEditor`, écouteurs souris en capture sur le conteneur, seulement les clics gauches sur `.map-stage`) : glisser = rectangle, clic par clic = polygone (double-clic / Entrée / clic sur le 1er coin pour fermer, Retour arrière), aimant bouts de murs puis grille (Alt = libre), clic sur un toit = sélection, coins et toit entier déplaçables, Suppr + « Annuler », Échap = brouillon → sélection → quitter. Masque : `WeatherScene` en trois plans (`air`, `fall`, `top`), `WeatherLayer.setRoofMask(g)` = masque **inversé** sur `fall`, `g` = polygones dessinés dans le viewport (suit déplacement et zoom). Détection automatique des pièces depuis les murs : plus tard (option).
- **Météo plus belle ✅ (17 déc. 2026)** — `WeatherLayer` = gestionnaire de **scènes** (`WeatherScene` : une météo, son conteneur) avec **fondu enchaîné de 1,5 s** à chaque changement (une scène qui s'efface ne lance plus d'éclair ; première météo de la page et redimensionnement sans fondu). Textures dessinées une fois et partagées (bruit fractal raccordable `noiseTexture`, traits `streakTexture`, points). Particules en **profondeur** (taille / opacité / vitesse), **rafales** (`gust()`), feuilles « tiling » tournées dans le vent (`_sheet`) pour rideaux de pluie, brouillard, voile de blizzard et de sable, ronds de pluie au sol, éclairs ramifiés (déplacement du point milieu, 3 passes, éclats répétés ; toujours dessinés + traînée `BOLT_AFTERGLOW_MS` du blanc au bleu pâle, choix de l'utilisateur : sur une carte l'œil doit voir l'éclair). Rotation le long du vent = `-rad` (0 = vers le bas). Un `ParticleContainer` par texture. Mesuré 60 images/s sur la carte graphique. Détail : plan `plan-session-1-et-mobile.md` D3.
- **Champs de couleur (17 déc. 2026)** — **toujours `components/form/ColorField.vue`** (jamais `<input type="color">` seul ni un code en lecture seule) : code hex tapé ou collé (`#ffaa00`, `ffaa00`, `#fa0` ; `utils/color.ts` `normalizeHex`), pastille, pipette `q-color` ; le modèle ne reçoit qu'un `#rrggbb` valide en minuscules ; `@change` = choix terminé (Entrée, sortie du champ, fermeture de la pipette) pour qui enregistre à chaque choix (couleur d'un joueur). Utilisé par la lumière posée, la lumière du personnage, `StageColorField` (ambiance, brouillard, lumière globale), la couleur des joueurs, le générateur de jeton et les conditions.
- **Notes des joueurs ✅ (17 déc. 2026)** — onglet **« Notes » de la fiche** (`SheetBody`, après Inventaire, nombre sur l'onglet ; choix de l'utilisateur : dans la fiche seulement, pas de rail). Entité `CharacterNote` (migration 61) **par personnage et par campagne** (campagne de l'action : `campaignParams`, jamais l'origine ; personnage partagé = notes séparées par campagne). Routes `GET|POST api/character/{id}/notes?campaignId=`, `PUT|DELETE api/character/notes/{noteId}` (`CharacterNoteController` / `CharacterNoteService`). **Lecture** : privée = auteur + MJ, partagée = tous les membres ; **écriture** d'une nouvelle note = qui contrôle le personnage (`EnsureCanControlCharacterAsync`) ; **modifier / épingler / supprimer = l'auteur seul** (403, même le MJ ; membre encore requis). Titre 1-200, texte ≤ 100 000. SignalR `CharacterNoteSaved` / `CharacterNoteDeleted` : partagée → groupe campagne ; privée → `:players` reçoit d'abord un `Deleted` (redevenue privée, sans contenu), puis `:gm` et le groupe `user:` de l'auteur (sauf auteur MJ, déjà servi). Front : `stores/characterNote.ts` (`noteKey`, listes chargées à l'ouverture de l'onglet, épinglées puis récentes), `composables/useRealtimeNotes.ts` (`GamePage` + `GameMobilePage`), `components/game/sheet/SheetNotes.vue` (liste dépliable, recherche au-delà de 3, badges Privée / Partagée), `CharacterNoteDialog.vue` (socle, éditeur `useRichTextEditor`, interrupteurs Partagée / Épinglée) ; texte affiché par `renderJournalContent` (DOMPurify). Pas sur la page Personnages (`fixedTab`).
- **Animations des lumières ✅ (17 déc. 2026)** — `pixi/lightAnimations.ts` = **seule source** des animations (carte et aperçu) : `animateLight(kind, t, seed, force, out)` remplit un état (opacité, échelle, rotation, décalage, teinte, ondes, faisceau) ; **temps en secondes × vitesse, jamais par image** (même rythme à 60 ou 144 Hz) ; bruit 1D doux (2 octaves) au lieu de sinus, ~5 Hz et 10-20 % pour les flammes (recherches), teinte plus chaude quand la flamme baisse. 12 animations : torche, feu, bougie (`flicker`, sursauts de courant d'air), pulsation, souffle, magie (scintille et tourne), éclair (`strobe`), **gyrophare** (`emergency` : faisceau en deux coins qui tourne, sprite masqué), **ondes** (`waves`, 3 copies du halo qui s'étendent), **arc-en-ciel** (`chroma` : halo blanc teinté, cercle des couleurs en 8 s), **lueur spectrale** (`ghost`). `LightLayer` : un seul `_tick` pour toutes les lumières, copies du même RT (donc coupées par les murs) ; vitesse / force changées sans recréer le halo ; animations réduites = halos immobiles (`setReducedMotion`). Réglages **vitesse / force** (0 = arrêt, 0,5 = normal, 1 = double ; `speedFactor` / `strengthFactor`) dans `LightSourceDialog` et l'onglet Lumière du personnage, avec **aperçu animé** `components/game/LightAnimationPreview.vue` (canvas 2D, même calcul). Nouvelle animation : l'ajouter à `LIGHT_ANIMATIONS`, `animateLight`, `LIGHT_PRESETS`, aux `z.enum` des DTO (`tokenDto`, `characterDto`), à `LightService.KnownAnimations` (serveur) et une clé `character.configDialog.light.anim<Nom>`. **Préréglages (17 déc. 2026)** : choisir une animation (fenêtre de la lumière, onglet Lumière du personnage) applique `LIGHT_PRESETS` = couleur + vitesse + force (portée et intensité gardées ; `none` garde la couleur), aussi en modification ; « Couleur d'avant » rend la couleur remplacée. **Animer d'un coup** : volet Lumières → « Animer les lumières… » (`LightBatchDialog`, MJ en mode Préparer) : lumières du niveau ou de toute la carte, regroupées par couleur, animation devinée par couleur (`guessAnimation` : blanc = aucune, rouge = feu, orange = torche, jaune = bougie, vert = lueur spectrale, bleu / violet = magie), couleurs gardées ; une requête `PUT api/map/{mapId}/lights/animations` (`{ items: [{ lightId, animation, animationSpeed, animationIntensity }] }`, MJ de la carte, ≤ 1000, animation connue sinon 400, lumière d'une autre carte = 404), `LightUpdated` par lumière. Serveur : migration 60, bornes 0..1, export / import (absents = 0,5).
- **Pings et curseurs en direct ✅ (18 déc. 2026, demande de l'utilisateur, recherches Foundry / Liveblocks / perfect-cursors)** — **Ping** (`composables/usePingSystem.ts`, `components/game/GameMapPings.vue`) : appui de **0,45 s** (`PING_HOLD_MS`, avant 1 s sans retour) avec une **jauge** sous le curseur (visible après 0,1 s : rien sur un clic bref ; déplacement > 12 px = glisser, annulé), puis ping net **à taille fixe à l'écran** (avant : 20rem dans la carte, suivait le zoom) : point qui rebondit, 3 ondes rapides décalées (attaque vive, jamais d'`ease-out` mou), nom au-dessus du point (le nom du curseur est dessous), 2,2 s. **Couleur du joueur** (`utils/playerColor.ts` : couleur de la campagne, sinon une couleur stable tirée de son id — même calcul partout, `inkOn` = texte lisible dessus). **Alt** = alerte (triangle rouge qui palpite) ; **Maj (MJ)** = « Regardez ici » (chevron, chaque écran se centre dessus via `focusPoint`) ; ping hors de la vue = **flèche au bord** (couche `map-pings-edge` au-dessus de la rangée du bas, sous le rail ; largeur utile mesurée jusqu'au rail à chaque ping), clic = centrer. Petit son synthétisé (`usePingSound`, WebAudio, volume Effets). Calques écran : pings z 600, curseurs 610, flèches 1060. Animations réduites = marques immobiles (classe liée, jamais `:global(html…)`). **Curseurs en direct** (`composables/useLiveCursors.ts`, `components/game/GameLiveCursors.vue`) : **tout le monde voit tout le monde, MJ compris** (choix de l'utilisateur) ; envoi ≤ 20 Hz + dernière position (`realtime.sendCursor`, sans attendre de réponse), seulement au-dessus de la carte (pas sur `.sg-hud`, menus, fenêtres), effacé en quittant la carte, à la perte du focus, au changement de niveau et au démontage ; affichage lissé par rAF (lissage exponentiel indépendant de la fréquence d'images, τ 70 ms ; transform seulement, pas de réactivité par image), fondu après 5 s immobile ; **petit point + nom à la couleur du joueur, opacité 0,6** (discret, choix de l'utilisateur : pas de flèche de souris). **Bouton de la barre du haut + touche P** (C est pris par le Chat) : masque les curseurs des autres **sur cet appareil** (`noctaris:show-cursors`) ; le sien reste envoyé. Pas sur le compagnon (pas de carte).
- **Jour / nuit plus beau ✅ (17 déc. 2026)** — voir « Cycle jour/nuit » (section Vision ≠ Fog) ; détail : plan `plan-session-1-et-mobile.md` D3. Heure reçue par SignalR (`TimeOfDayChanged`) : `GamePage` patche aussi le niveau du store (`patchStageTimeOfDay`), sinon l'horloge de la barre du joueur gardait l'ancienne heure.
- **Nuages ✅ (17 déc. 2026)** — ombres qui traversent la carte : `pixi/CloudLayer.ts`, **dans le viewport** (suit déplacement et zoom), créée après `LightLayer` : **au-dessus des jetons (choix de l'utilisateur) et des halos de lumière, sous le brouillard** — sous les halos (`add`), l'ombre était effacée partout où il y a des lumières (vu sur Luzenthal : ombres seulement côté rivière) ; la nuit il n'y a pas de nuages, donc jamais d'ombre sur l'obscurité. Deux `TilingSprite` de bruit fBm (`noiseTexture`, exporté de `WeatherLayer`) à échelles, vitesses et caps différents (formes qui évoluent), teinte bleu-gris, ≈ 14 cases ; seuil du bruit selon la densité (**au plus ≈ la moitié de la carte couverte**, sinon un assombrissement uniforme sans nuage visible ; **bords nets** et ombre forte — 0,3 à 0,55 —, sinon invisibles sur une carte chargée et éclairée, retour de l'utilisateur), fondu de 1,5 s quand elle change ; direction = vent de la météo (`weatherWindAngle` sinon `DEFAULT_WIND_ANGLE`) ; vitesse 1 = 1,4 case / s. **Heure** : nettes 8 h - 17 h, fondu 6 h - 8 h et 17 h - 20 h, aucune la nuit ; sans cycle jour / nuit, toujours visibles. **Toits** : masque inversé sur sa propre copie des polygones (`cloudRoofMask` : un masque Pixi ne sert qu'une cible). Réglage : section « Nuages » du volet Météo (`GameWeatherPanel`, densité puis vitesse, indépendant du type ; boussole visible aussi par temps clair si nuages). Serveur : champs `MapStage` (migration 59), `PUT stage/save/config` et `PUT stage/{id}/weather` (`cloudDensity` / `cloudSpeed` facultatifs : absents = gardés), recopiés par la synchro météo (`CopyWeather`), export / import (absents des anciennes archives = pas de nuages).
- **Météo direction vent ✅ (juin 2026)** — `WeatherWindAngle float?` sur `MapStage`. `WeatherLayer.ts` : direction sin/cos depuis angle, `DEFAULT_WIND_ANGLE` par type. `GameWeatherPanel.vue` : compass 3×3 (8 directions + reset). Migration `AddWeatherWindAngle`.
- **Toggle grille ✅ (juin 2026)** — `Map.ShowGrid: bool` (défaut `true`), migration `AddShowGrid`. Toggle dans `MapConfigDialog.vue` onglet Général. Grille rendue via overlay CSS (`linear-gradient`) dans `PixiStage.vue` — z-index 20, clippée aux dimensions carte, réactive pan/zoom via `computed`. Plus aucun rendu de grille côté Pixi (stub `drawGrid` supprimé nov. 2026). `GameWeatherPanel.vue` → `PUT map/stage/save/config` (broadcast `StageUpdated`) au lieu de l'endpoint custom `/weather` (broadcast `WeatherChanged` sans handler). `WeatherWindAngle` ajouté dans `SaveMapStageConfig`.
- **Garde-robe ✅ (juin 2026)** — `Character.WardrobeFolderId: Guid?`, migration `AddWardrobeFolder`. `GET /api/character/{id}/wardrobe` (images filtrées mimeType). `PUT /api/character/{id}/wardrobe/skin` → `TokenMediaFileId` + broadcast `CharacterUpdated`. `WardrobePanel.vue` grille vignettes, skin actif surligné violet. Radial menu : item `mdi-tshirt-crew` si `wardrobeFolderId` non null. `CharacterConfigDialog` Apparence : `q-select` dossiers aplatis. `TokenSprite.ts` : cross-fade 280ms ease-in-out quad sur changement texture (fade-in nouveau + fade-out ancien en parallèle).
- **Sons porte/fenêtre ✅ (juin 2026)** — `Wall.SoundPreset: string?` (presets : wood, metal, stone, magic, cell). Migration `AddDoorSound`. Son joué côté client via `HTMLAudioElement` (`/public/sounds/door/{preset}-{open|close}.mp3`). Double-clic sur bouton porte/fenêtre en mode préparation (MJ) → `WallSoundDialog.vue`. Sélecteur aussi dans panneau murs (mode select). Nouvelle porte : `wood` par défaut. Clients distants : son joué via callback `onDoorToggled` dans `useRealtimeWalls`. Fix : `UpdateWall` backend ajoutait `IsDoorLocked` et `SoundPreset` manquants. `useDoorSound.ts` composable.
- **Bibliothèque ressources ✅ (juin 2026)** — `MediaFile.IsResource: bool`, migration `AddResourceLibrary`. `PUT /api/media/file/{id}/resource` (toggle, ownership check). `GET /api/media/resources?mimeType=...` (user-scoped). `ResourceLibraryBrowser.vue` : grille read-only, filtrable, filtre mimeType depuis prop `accept`. `MediaExplorer.vue` : bouton ⭐ par fichier (visible hover, or si actif), toggle optimiste. Tous les pickers (MapStageConfigDialog image+audio, CharacterConfigDialog, GamePlaylistPanel) ont un 2e onglet "Ressources". Style `q-tabs` des pickers : global dans `game.css` via `.picker-tabs` — fond indigo sombre, indicateur actif gradient signature.
- **Bug portail returnPortalId ✅ (juin 2026)** — `usePortalManagement.ts` : `sanitizePortalPayload()` convertit `returnPortalId: ''` → `null` avant tout appel PUT/POST. Évitait 400 "JSON value could not be converted to Guid?" quand aucun portal retour sélectionné.
- **Export/Import cartes ✅ (juin 2026)** — `GET /api/campaign/{id}/maps/export?mapIds=...` → ZIP téléchargeable. `POST /api/campaign/{id}/maps/import` (multipart, `[DisableRequestSizeLimit]`) → JSON résultat. ZIP contient : `manifest.json` (version 1.0), `data/maps.json`, `data/stages.json`, `data/walls.json`, `data/lightsources.json`, `data/portals.json`, `media/index.json`, binaires. Import : dossier MediaFolder par Map importée lié à `entityType = "Map"` (visible dans MediaExplorer du stage config), thumbnails générés via ImageSharp, remapping GUID complet (maps → stages → walls/lights/portals), portails ReturnPortalId résolu en 2 passes, portails cross-export ignorés avec warning. Backend : `IMapExportService` / `MapExportService` (injection `NoctarisContext` + `IWebHostEnvironment`), `MapImportResultDto`, `MapExportController`. Frontend : `mapExportApi.ts` (blob download + multipart), `MapExportDialog.vue` (dialog 2 onglets, checkboxes export, dropzone import, résultat), bouton `mdi-swap-vertical` dans `GameScenesPanel.vue`.
- **Phase 7 (partielle)** — Mesure distance ✅, dessin éphémère ✅. Reste : macros.
- **Compagnon (page mobile de la partie, 17 déc. 2026)** — `GameMobilePage.vue` = la partie **sans carte** (aucun Pixi). **Vue** : `composables/useGameView.ts` — écran tactile sans souris ≤ 1366 px = compagnon par défaut, sinon la carte ; bouton « Vue compagnon » (`GameToolbar`, événement `companion`) et « Voir la carte » (en-tête du compagnon), choix mémorisé sur l'appareil (`noctaris:game-view`) ; chaque page renvoie vers l'autre si la vue voulue diffère (plus de `useScreen` < 1024 px). Coquille : mêmes composables temps réel que `GamePage` (`useRealtimeTokens/Campaign/StageUpdates/Combat/Journal`, `useGameRealtimeHandlers` sans couches, `useChatToasts`, `useGameAudio`, `useCampaignStatus`), règle du niveau d'un joueur partagée (`composables/usePlayerStage.ts` : `fetchPlayerStageId`, `restorePlayerStage`, `rememberPlayerStage`), jetons du niveau chargés par REST (pas de snapshot). Joueur = `components/companion/CompanionPlayer.vue` (onglets en bas Fiche / Combat / Chat / Journal / Musique ; personnage choisi en pastilles, mémorisé par campagne ; **réutilise les panneaux de la partie** : `CharacterSheetDialog` en mode `page`, `GameCombatPanel`, `GameChatPanel`, `GameJournalPanel`, `GamePlaylistPanel`, `GameBossBars` ; dés = bouton flottant → volet `GameDiceTray`). MJ = `components/companion/CompanionGm.vue` (onglets Groupe — **tous les jetons du niveau des joueurs**, une ligne par jeton, sections par type repliables (types des joueurs d'abord), puis « Pas sur ce niveau » pour les personnages des joueurs absents ; PV, états, fiche au toucher —, Combat, Niveaux — « Y envoyer les joueurs », le MJ suit —, Chat, Journal, Musique ; dés avec « Jet secret » coché d'office, `GameDiceTray` `secretByDefault` ; statut de la campagne dans l'en-tête). Briques communes : `CompanionTabs.vue` (onglets du bas, nombres / point), `CompanionDice.vue` (bouton flottant + volet), `companion.scss` (`@use`). **Bords de l'iPhone** : `useViewportFitCover()` (appelé par `GameMobilePage`) ajoute `viewport-fit=cover` tant que la page est ouverte, sinon iOS donne `env(safe-area-inset-*)` = 0 ; tout élément collé à un bord s'écarte avec `max(…, env(safe-area-inset-*))`. **Fiches étroites** : la zone de défilement de `SheetBody` ne défile jamais sur le côté (largeur forcée) et chaque onglet est un conteneur `@container sheet` : une fiche s'adapte à sa largeur par `@container sheet (max-width: …)`, jamais par `@media` (même fiche dans la fenêtre, le panneau de combat de 360 px et le compagnon) ; au doigt (`pointer: coarse`) sur fiche étroite, les petits boutons ronds des fiches font 40 px. **Finitions (C4)** : écran gardé allumé tant que la page est ouverte **et visible** (`useWakeLock`, relâché dès qu'elle est cachée, jamais redemandé cachée : le téléphone se verrouille normalement hors de l'appli) ; une couche ouverte (fiche du MJ, volet des dés) vit dans l'adresse (`useBackLayer('sheet' | 'dice')`) : le geste retour la ferme au lieu de quitter la partie ; animations réduites = compagnon immobile (`seuil-game.css`). Partie C du plan `plan-session-1-et-mobile.md` terminée (C4 compris).
- **Mesure de distance ✅ (juin 2026)** — Outil règle dans `GameToolDock` (bouton mdi-ruler). Click-drag → SVG overlay ligne + dots + label « 5 cases » (extrémités au centre des cases, Maj = libre). Couleur joueur. **Partagé en temps réel** : `SendRuler/RulerUpdated` SignalR, règle distante en pointillé + nom au-dessus. Effacement au mouseup (jamais jeté par le hub) + timeout 3s.
- **Outil dessin éphémère ✅ (juin 2026)** — Bouton mdi-brush dans GameToolDock, curseur crosshair. Click-drag = tracé freehand couleur joueur. Broadcast `SendDrawing/DrawingReceived` au mouseup. Fade CSS 5s (3s plein → 2s fondu ease-in), supprimé DOM à 5s. Composables : `useDrawingTool.ts`, `useSharedRuler.ts`.
- **Bouton main ✅ (juin 2026)** — Sélection par défaut dans GameToolDock (actif si aucun outil activé). Clic réinitialise : rulerMode, drawingMode, wallMode, placingLight.
- **Optimisations temps réel ✅ (juin 2026)** — voir `documents/archives/optimisation-realtime.md` pour détail. Résumé :
  - `TokenUpdated` = payload delta `{id, x, y, rotation}` (pas le DTO complet)
  - Queue flush globale tokens : `_pendingUpdates + _flushTimer` unique dans `token.ts` → N drags = 1 flush `Promise.all` au lieu de N timers étalés
  - Rate-limit `SendRuler` serveur : 80ms min entre broadcasts par connexion (~12 Hz), `ConcurrentDictionary` nettoyé au disconnect
  - `StageSnapshot` SignalR : switch de scène envoie tokens+walls+lights en 1 event (`RequestStageSnapshot` → `StageSnapshot`). Remplace 2 appels REST séparés. Pins restent REST.
- **Bug audio coupures ✅ (juin 2026)** — `watch(() => map.currentStage, ...)` dans `GamePage.vue` remplacé par watches sur primitives : `[id, ambientAudioFileId, ambientAudioYoutubeUrl]` pour l'ambiance, `id` pour la météo. L'audio ne coupe plus sur `StageUpdated` non-audio (jour/nuit, brouillard, grille…).
- **Drag joueur amélioré ✅ (juin 2026)** — remplace tick-based (150ms/case) par drag instantané avec collision mur. Ghost pendant le drag (token ne bouge qu'au mouseup, identique au MJ). Clamp depuis `originX/Y` (position de départ) à chaque frame — empêche le contournement des murs en plusieurs frames. `useTokenInteraction.ts` branche joueur réécrite.
- **Camera follow joueur ✅ (juin 2026)** — caméra suit le token du joueur après chaque déplacement (drag souris + clavier + slide mur). `usePanZoom.ts` : `smoothCenterOn` (tween ease-in-out quad 300ms via RAF), `centerOn` inchangé pour `fitView`. Callback `onPlayerDropped?(x, y, wCells, hCells)` dans `useTokenInteraction` — déclenché pour les joueurs uniquement, absent pour le MJ.
- **Volume SFX ✅ (juin 2026)** — `sfxVolume` ajouté dans `useLocalAudioMix.ts` (localStorage `noctaris_sfx_volume`, défaut 0.7). `useDoorSound.ts` et `useDiceSound.ts` utilisent `toAudioVolume(sfxVolume.value)` au lieu d'un volume hardcodé. Slider "Effets" (orange) ajouté dans `GamePlaylistPanel.vue`. Tout nouveau SFX one-shot doit importer `sfxVolume` depuis `useLocalAudioMix`.
- **Niveau d'un joueur à l'ouverture ✅ (règle revue le 16 déc. 2026, bug de la première session)** — `GET /api/token/campaign/{id}/my-stage` (`TokenRepository.FindPlayerTokenStageAsync`) : le niveau des joueurs s'il y a un jeton du joueur, sinon le niveau de son jeton le plus récemment modifié **seulement s'il a bougé après le dernier changement de niveau du MJ** (`Campaign.ActiveStageChangedAt` : portail, jeton posé par le MJ), sinon le niveau des joueurs. Avant : premier jeton venu → un jeton oublié sur une vieille carte y renvoyait le joueur. Front : `fetchPlayerStageId` dans `GamePage`, utilisé à l'ouverture (`restorePlayerStage`) et après une coupure (`game.resync(..., preferStageId)` → `map.fetchAll({ preferStageId })`, un seul changement de vue) ; ne change que la vue, jamais `activatedStageId` (le niveau des joueurs). Fallback localStorage si le backend échoue. MJ non affecté. Watch `currentStage.id` enregistré après restore (pas au setup) pour éviter d'écraser la valeur sauvée.
- **Panneau joueurs connectés ✅ (juin 2026)** — `GameConnectedPlayersPanel.vue` fixe bottom-left : liste `campaign.currentPlayers`, avatar coloré, pseudo, nom du perso (via `characterStore.currentCharacters` — toujours dispo, indépendant des snapshots), pronoms, dot vert/gris. Rétractable. Présence temps réel via SignalR : `UserConnected/Disconnected` dans `IGameClient`, `_connectionCampaign ConcurrentDictionary` dans `GameHub` (broadcast au `JoinCampaign` + `OnDisconnectedAsync`). `connectedUserIds[]` dans `campaignStore`, handlers dans `useGameRealtimeHandlers`. `setupHandlers()` déplacé avant `realtime.start()` pour ne pas manquer le `UserConnected` propre au joueur.
- 159 warnings nullable C# — non bloquants, à traiter progressivement
- **Statut de campagne appliqué côté serveur (nov. 2026)** — `PlayerActionScope` (`Services/Access/`) : actions carte (token, porte, portail, ramassage/don) = Active uniquement ; fiche/inventaire/garde-robe = Preparation ou Active ; exploration non bloquée ; MJ jamais bloqué. Vérifié dans `EnsureCanControlTokenAsync`/`EnsureCanControlCharacterAsync` (+ `EnsurePlayerCanActAsync`, `CampaignPlayState`). Réglage `PlayersCanMoveTokens` désormais appliqué côté serveur aussi (`isMove`). Les messages hub éphémères (ping, règle, dessin, parole) ne sont pas bloqués.
- **Voix — qui parle ✅ (refait le 18 déc. 2026, recherches hark / VAD adaptatif / Discord)** — **`composables/useVoiceInput.ts` = seule source** (état de module : une instance par page, partagée par le panneau et la page ; remplace `useMicDetection.ts`). Micro filtré sur la **bande de la voix** (passe-haut 250 Hz + passe-bas 3 500 Hz), niveau **RMS réel en dB** calculé dans un `AudioWorklet` toutes les 1024 trames (~21 ms ; analyseur sur `requestAnimationFrame` seulement en repli). **Sensibilité automatique** (défaut) : seuil = bruit de fond + 14 dB (≥ −62 dB), bruit suivi vite à la baisse, lentement à la hausse, figé pendant la parole, 0,5 s de calibrage ; **manuelle** = curseur (−25 à −70 dB). Démarrage = **~85 ms de voix d'affilée** (un clic, un choc, une toux brève ne comptent pas — vérifié avec un faux micro Chromium et un WAV voix + clic), arrêt après 450 ms sous le seuil − 6 dB. Niveau envoyé 1 doux / 2 normal / 3 fort (anneau qui suit la voix). **Appuyer pour parler** : touche au choix (défaut **T**, `KeyboardEvent.code`, ou boutons latéraux de la souris `Mouse3` / `Mouse4`), écouteurs en capture (la touche n'est pas aussi un raccourci du HUD), relâché 150 ms après, perte du focus = relâché ; marche sans micro (niveau normal). Réglages mémorisés sur l'appareil (`noctaris:voice-*`, micro `noctaris_mic_device_id`) ; voix rallumée à l'ouverture de la partie si elle l'était et que le micro est déjà autorisé (`restore`, Permissions API) ; micro choisi débranché = micro par défaut ; `echoCancellation` / `noiseSuppression` / `autoGainControl` demandés. **UI** : `components/game/GameVoiceControls.vue` = pied du panneau Groupe (bouton vert allumé, vumètre avec repère doré du seuil, ou « Maintenir T ») + volet de réglages (micro en `q-select` avec « Par défaut (nom) », mode en `q-btn-toggle`, sensibilité auto / curseur + grand vumètre, touche à enregistrer, phrase de confidentialité). Touche **U** = allumer / couper la voix ; la touche « parler » est listée dans la fenêtre des raccourcis. **Envoi** (`useSpeakingIndicators`) : ≤ 1 message « parle » / 150 ms + dernier état, renvoyé quand le niveau ou le jeton sélectionné change (l'anneau suit la sélection) ; en changeant de niveau, les « parle » des autres sont effacés (ils appartenaient à l'ancien niveau) et un `PlayerSpeaking` d'un autre niveau est ignoré. **Hub** : `SendSpeaking(stageId, tokenId, level)` (≤ 1 / 100 ms par connexion, niveau borné 1..3) → `PlayerSpeaking(stageId, userId, tokenId, level)` ; le serveur envoie lui-même `PlayerStoppedSpeaking` au `LeaveStage` et à la déconnexion d'une connexion qui parlait (avant : anneau bloqué chez les autres). **Anneau** (`TokenSprite`) : halo doux + trait fin serré autour du jeton (couleur du joueur, `playerColor`), 3 ondes **au temps réel** (`deltaMS`, même rythme à 60 / 144 Hz), plus rapides / larges / vives quand la voix est forte ; animations réduites = un anneau immobile ; **coupé quand le jeton devient caché** (sa couche est à part, il trahissait le jeton). Couche `speakingRingsContainer` au-dessus de `DayNightLayer` (non assombrie la nuit).

**Architecture audio (mai 2026) :**
- `useAmbientAudio.ts` — audio ambiance par stage (HTML5 Audio + YouTube IFrame API)
- `usePlaylistAudio.ts` — playlist MJ (instance YouTube séparée de l'ambiance)
- `useLocalAudioMix.ts` — seul point de contact entre préférences joueur et les couches audio : `musicVolume`, `ambientVolume`, `weatherVolume`, `sfxVolume`
- Modèle broadcast : MJ trigger play/stop via REST → SignalR `PlaylistPlay/Stop` → chaque joueur joue localement
- `playlistStore.ts` — état lecture en cours + CRUD API
- **⚠️ Piège watches audio (corrigé juin 2026)** — ne jamais watcher `map.currentStage` (objet entier) pour déclencher audio : chaque `StageUpdated` SignalR remplace la référence → `stopAll()` sans reprise. Watcher `[id, ambientAudioFileId, ambientAudioYoutubeUrl]` pour l'ambiance, `id` seul pour la météo. Le watch `weatherType` existant gère les changements en cours de scène.

**Animation glissement tokens (mai 2026) :**
- `TokenSprite.ts` — `animateTo(x, y)` : tween 220ms ease-out via Ticker Pixi sur chaque sprite
- Premier positionnement : instantané. Moves suivants (local drop + SignalR `TokenUpdated`) : animés.
- `stepTween()` tick séparé du tick animation conditions (deux `tickFn` indépendants)

**Cross-fade skin garde-robe (juin 2026) :**
- `TokenSprite.ts` — `loadImage()` : si sprite existant → nouveau sprite fade-in 0→opacité + ancien fade-out opacité→0 en parallèle, 280ms ease-in-out quad via `stepFade()`. Premier chargement : fade-in simple. Fade interrompu : sprites orphelins nettoyés. Tick séparé `fadeTickFn`.

**Système de murs — état actuel (juin 2026) :**
- ✅ Pose/édition : solid, invisible, door, window — CRUD complet + SignalR realtime
- ✅ Sélection/déplacement : mode select, drag corps ou endpoint, Delete key
- ✅ Collision tokens : les murs solid/invisible/door-fermée bloquent le déplacement
- ✅ **Vision bloquée par murs** : raycasting complet — `visionRaycasting.ts` calcule un polygone de visibilité depuis chaque token contre tous les murs bloquants. `FogLayer.ts` dessine ce polygone au lieu du cercle. `visibleTokenIds` vérifie l'occlusion murale.
- ✅ **Forme de vision polygone** : STEP dynamique (`max(36, 140 - nearby×6)`) + filtrage spatial `wallIntersectsCircle` — garantit < 140 vertices quel que soit le nombre de murs.
- ✅ **Exploration fog clippée par murs** : `_updateExplorationMask` appelle `computeVisionPolygon` per cercle d'exploration. Quand les murs changent, `invalidateExplorationMask()` force un re-bake complet. Les cercles chargés depuis DB sont aussi re-clippés contre les murs actuels.
- ✅ **Collision sub-grid** : `clampMovementToWall` (drag) glisse le token flush contre le mur — pas de gap d'une case. Keyboard garde `tokenMovementBlocked` (grid-snapped).
- ✅ **Snap murs sur la grille** : toggle "Snap à la grille" dans le sous-menu Murs (icône magnet, violet). Quand activé, endpoints snappent sur intersections grille (`Math.round(x/g)*g`). Corps déplacé sans snap. Fonctionne en pose ET en drag endpoint.
- ✅ **Magnet murs** : toujours actif, seuil `min(gridSize×0.4, 28px)`. Snape sur le point le plus proche sur tout segment (endpoint ET corps) via projection `t = clamp(dot/lenSq, 0,1)`. Priorité sur grid snap. Indicateur violet dans WallLayer. Anchor exclu pour éviter auto-snap sur départ segment.
- ✅ **Ergonomie tracé** : click-drag pose anchor au mousedown + crée le mur au mouseup (seuil 10px). Indicateur anchor blanc visible. Clic droit avec anchor actif = annule segment (sans supprimer de mur).
- ✅ **Bug mini-walls magnet corrigé (juin 2026)** : `setSuppressNextClick(true)` toujours mis au mousedown en mode wall draw (plus seulement si drag ≥ 10px). Sans ça : mousedown crée le mur + déplace anchor vers P2 → événement `click` réappelle `onWallClick` → magnet exclut P2 (anti-self-snap) → snap retourne coords brutes du curseur → mini-wall parasite. Fix dans `GamePage.vue` `onPointerDownWrapped`.
- ✅ **Collision flush murs (juin 2026)** : marge 1px supprimée dans `clampMovementToWall` — token flush contre mur au drag.
- ✅ **Vision porte temps réel (juin 2026)** : `PixiStage.vue` walls watcher appelle `updateCurrentVision` → fog recalculé immédiatement à l'ouverture/fermeture porte.

**Torche et Boss (16 déc. 2026)** — **Torche** : `PUT character/{id}/light` `{ enabled }` ne change que `LightEnabled` (MJ ou joueur propriétaire, même fiches verrouillées ; version de la campagne via `CharacterViewResolver`, diffusion `CharacterUpdated`) ; front `composables/useTokenTorch.ts` (`hasTorch` = portée de lumière > 0, `toggleTorch` immédiat puis retour arrière si refus), bouton dans `GameTokenBar` (`aria-pressed`) et `TokenRadialMenu`, touche **L**. **Boss (revu par l'utilisateur le 16 déc.)** : **réglage du personnage** `Character.IsBoss` (configuration, onglet Général, section « Côté joueurs » ; champ séparable d'un personnage partagé ; passe par `PUT character` et `CharacterUpdated`, plus de route ni d'événement propre). `GameBossBars.vue` en tête de la colonne du haut, affichée **seulement pendant un combat** : une barre par jeton d'un personnage Boss **participant au combat** (`utils/bossTokens.ts` `bossTokensInCombat`, ordre du tour, jetons du niveau affiché), **vu ou non** ; proportion de PV lue dans la fiche du jeton (`tokenSheet` + `adapter.getHp`, jamais les nombres), nom masqué = « ??? », à 0 PV barre vide + nom barré jusqu'à sa sortie du combat, éclat `useHpFlash`.

**Jetons vus par un joueur (16 déc. 2026)** — `useVision.visibleTokenIds` : sans jeton sélectionné, le joueur voit avec **tous ses jetons réunis** (avant : tous les jetons de la carte). **Distance de visibilité par lumière** (`Character.LightVisibilityRange`, cases) = **limite** : lumière allumée et distance > 0, le jeton n'est vu des autres qu'à cette distance (+ une demi-case, murs compris), quelle que soit leur vision ; son halo et sa trouée dans la nuit sont cachés avec lui (`lightHiddenWithToken`, `LightLayer`). 0 = pas de limite. Les autres lumières restent visibles de loin.
**Règles vision murs (déc. 2026) :** solid + door-fermée → bloquent la vision, le brouillard et la lumière. door-ouverte, window (toujours) et invisible (toujours) → laissent passer. Un mur invisible n'arrête que les jetons.
**Règles collision murs :** solid + invisible + door-fermée + window-fermée → bloquent. door-ouverte + window-ouverte → laissent passer. Une porte ou une fenêtre verrouillée par le MJ (clic droit) ne s'ouvre pas pour un joueur (refus serveur 403).
**Marge de collision (déc. 2026, choix de l'utilisateur)** — pour les **déplacements seulement**, le jeton est un carré réduit de `COLLISION_INSET_RATIO` (**0,45** = 45 % de son petit côté, de chaque côté ; `wallCollision.ts`, `collisionBox`) : presque seul le centre collisionne (proche de Foundry), collé à un mur il le recouvre de près d'une demi-case, les bouts de murs qui dépassent, les coins et les tracés imparfaits ne l'accrochent plus ; son centre ne traverse jamais. Vision, lumière, brouillard : jeton entier, inchangés. Historique : 0,15 laissait encore des jetons coincés ; 0,25 essayé ; 0,45 retenu par l'utilisateur après essai sur son instance (`ee1abe7`). 0,5 = centre seul. Distance « s'enfoncer » mesurée au **segment** du mur (pas à sa droite prolongée : un mur qui finit près du jeton ne l'empêchait plus de partir), tolérance max(1,5 px, 5 % du pas).
**Mur déjà à travers un jeton (déc. 2026)** — porte refermée sur lui, mur hors grille sous un jeton aimanté, mur tracé par-dessus : `wallThroughToken` (plus de 1,5 px dans la boîte). Pour ces murs, seul `movesDeeperIntoWall` compte : refus si le centre se rapproche de la ligne du mur ou passe de l'autre côté ; centre sur la ligne (≤ 1 px) = à cheval, sortie libre des deux côtés ; ils sont ensuite exclus des autres contrôles (rayons, pré-contrôle, « mur dans la case d'arrivée » via le paramètre `except` de `wallsInteriorIntersectAABB`). Clavier : tous les contrôles partent de la **vraie** position du jeton, jamais de sa case de grille (arrondie en haut à gauche, elle est de l'autre côté d'un mur contre lequel le jeton est collé par-dessous ou par la droite : chaque pas pour s'en éloigner « traversait » le mur — bug vu chez l'utilisateur, porte de taverne en biais, grille 256). Un coin qui croise un mur à moins de `TOUCH_PX` (1,5 px) de son départ ne fait que le toucher (porte en biais) ; un coin qui reste à moins de `TOUCH_PX` de la ligne du mur sur tout son trajet le frôle (`grazesWall` : longer un mur tracé à la main, jamais parfaitement droit) ; entrer dans le mur reste détecté par le trajet du centre. Glisser (joueur) : un axe bougé de moins d'une demi-case garde la coordonnée du jeton (l'aimant de grille viserait sinon l'autre côté du mur contre lequel il est collé). Avant : tout trajet qui faisait retraverser le bord dépassant était refusé → jeton coincé (glisse le long du mur, ne s'en éloigne plus). Vérif : `wallv.mjs` (scratchpad).
**Fichier clé vision :** `src/pixi/visionRaycasting.ts` — `blocksVision()`, `computeVisionPolygon()`, `isVisionOccluded()`, `wallIntersectsCircle()`
**Fichier clé collision :** `src/pixi/wallCollision.ts` — `tokenMovementBlocked()` (clavier), `clampMovementToWall()` (drag), `collisionBox()` (marge `COLLISION_INSET_RATIO`), `movesDeeperIntoAnyWall()`, `wallsInsideAABB()`. Le MJ qui glisse un jeton n'est jamais arrêté par les murs (clavier : si).
**Fichier clé wall editor :** `src/composables/useWallEditor.ts` — `wallSnapEnabled`, `snapTargetPos`, `snapPoint()`, `toggleWallSnap()`
**Piège earcut PixiJS 8 :** earcut échoue silencieusement au-delà de ~196 vertices → polygone invisible. Fix actuel : filtrage spatial (murs hors portée exclus) + STEP dynamique → total garanti < 140 vertices.
**Templates de rencontres — architecture clé :**
- `EncounterTemplate` (campaignId, name) + `EncounterTemplateEntry` (characterId, count 1..20 ; offsetX/offsetY inutilisés)
- Spawn : le client envoie le point cliqué, le serveur (`EncounterFormation.Pack` / `Place`) range tous les jetons sur des cases entières (emprise arrondie à la case supérieure), bloc presque carré centré sur la case cliquée, gardé dans le niveau
- Tokens spawned ajoutés directement au tokenStore côté MJ (SignalR filtre les événements propres)
- `GameEncounterPanel.vue` émet `startSpawning(templateId)` → bandeau `GameStatusOverlays` (même modèle que le mode don), Échap annule, échec = mode gardé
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
- Visuels rendus en Pixi dans `TokenSprite.ts` (aura, anneau, badges, animations selon `AnimationType` / `AnimationSpeed`). L'ancienne version CSS `GameToken.vue` n'existe plus depuis la migration Pixi (Phase 4).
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
