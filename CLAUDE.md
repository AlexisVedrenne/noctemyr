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
- Pixi.js 8 (uniquement pour le brouillard de guerre dans `FogOfWar.vue`)
- SignalR client (@microsoft/signalr)
- Axios

---

## Architecture backend

```
Controllers/     → 9 contrôleurs REST
Services/        → Auth, Campaign, Character, CharacterType, Map, Media, Realtime, Token, World
Repositories/    → Couche data access (pattern Repository)
Entities/        → 17 entités EF Core
DTOs/            → 22 DTOs + AutoMapper profiles dans Mappers/
Hubs/GameHub.cs  → Hub SignalR
Data/NoctarisContext.cs → DbContext EF Core
Exceptions/AppException.cs → Exception métier avec StatusCode
Migrations/      → 47 migrations (dernière : RemoveStageExploration)
```

## Architecture frontend

```
pages/           → login, home, world (index+detail), campaign (index+GamePage)
components/game/ → GameMapStage, TokenLayer, GameToken, FogOfWar, panneaux...
stores/          → 12 stores Pinia (token, campaign, character, map, media...)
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
- `MapStage` : dimensions, gridSize, lighting global, ambiance (color/brightness/saturation/volume), fog (enabled, explorationEnabled, opacités, couleur, résolution)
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

`originClientId` = header `X-Client-Id` pour éviter l'écho.

---

## État actuel (avril 2026)

### Fonctionnel
- Auth JWT (login/register/token)
- CRUD World, Campaign, Map, MapStage, Character, Token, Media
- SignalR temps réel (tokens, characters, maps, stages)
- Rendu jeu : carte image + grille CSS + tokens HTML/CSS + lighting CSS
- Brouillard de guerre Pixi.js (vision en mémoire, sans persistance pour l'instant)
- Gestionnaire de médias (upload, dossiers, suppression)
- Build .NET 10 → 0 erreur, 0 warning

### Partiel / placeholder
- `GameActorsPanel.vue` — partiel
- `GameScenesPanel.vue` — partiel
- `GameChatPanel.vue` — placeholder (entité ChatMessage existe en DB, pas d'endpoints)
- `GameCombatPanel.vue` — placeholder (aucun backend)
- `GameJournalPanel.vue` — placeholder (aucun backend)
- Page `world/DetailPage.vue` — incomplète

### Implémenté (session avril 2026)
- **ExplorationHistory** (persistance du brouillard) : ✅ complet. DbSet + migration `AddExplorationHistory`, repository, service (upsert JSONB), contrôleur (`GET/POST save/PUT/DELETE`). Côté frontend : tracking par personnage (`explorationByCharacter`), auto-save debouncé 2s + save après chaque `handleMoveFinal`, chargement au montage pour tous les tokens de la scène.

---

## Bugs corrigés (session avril 2026)

| Bug | Fichier | Fix |
|-----|---------|-----|
| MapController méthodes dupliquées `CreateMap()` | `Controllers/MapController.cs` | Renommé en `CreateMapStage()` et `DeleteMapStage()` |
| Migration .NET 10 — `Microsoft.OpenApi.Models` supprimé | `Program.cs` | `using Microsoft.OpenApi` + `OpenApiSecuritySchemeReference("Bearer")` + lambda `AddSecurityRequirement` |
| AutoMapper 16 — package extension obsolète | `Noctaris.csproj` | Supprimé `AutoMapper.Extensions.Microsoft.DependencyInjection`, `AddAutoMapper(cfg => cfg.AddMaps(...))` |
| `GetFile` sans try/catch → crash API | `Controllers/MediaController.cs` | Ajout try/catch |
| `DeleteMediaFile` bloqué si fichier absent sur disque | `Services/Media/MediaService.cs` | Suppression physique optionnelle, DB toujours nettoyée |
| ExplorationHistory store appelait endpoints inexistants | `components/game/FogOfWar.vue` | Appels API désactivés, historique en mémoire uniquement |

---

## Checklist stabilisation (en cours)

Voir `documents/stabilisation.md` pour le détail complet.

- [x] Build sans erreur
- [x] Bugs bloquants corrigés
- [ ] ETAPE 1 : Backend démarre, DB connectée, migrations �� jour
- [ ] ETAPE 2 : Auth login/register fonctionnel
- [ ] ETAPE 3 : CRUD World/Campaign/Map/Stage
- [ ] ETAPE 4 : Médias upload/affichage
- [ ] ETAPE 5 : Personnages et tokens (placement, drag, clavier)
- [ ] ETAPE 6 : Temps réel SignalR multi-onglets
- [ ] ETAPE 7 : Brouillard de guerre
- [ ] ETAPE 8 : Robustesse générale

---

## Points d'attention pour la prochaine session

- `ExplorationHistory` : ✅ entièrement implémenté et fonctionnel
- `IRealtimeNotifier` est enregistré deux fois dans `Program.cs` (Scoped + Singleton) — à nettoyer
- URL API frontend hardcodée `http://localhost:5270/api` — à externaliser en variable d'env
- Pixi.js uniquement dans `FogOfWar.vue`, le reste du jeu est HTML/CSS pur
- 109 warnings nullable C# — non bloquants mais à traiter progressivement
- `DeleteFile()` helper privé dans `MediaService` déclaré `async` sans `await` — à nettoyer
