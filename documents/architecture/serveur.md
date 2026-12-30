# Serveur

> Organisation du backend, règles des services, cache, médias, export. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Pile technique

**Backend** : `backend/Noctaris/`
- .NET 10, C#, ASP.NET Core
- Entity Framework Core 10 + PostgreSQL (Npgsql)
- SignalR pour le temps réel
- JWT Bearer authentication
- **Mapperly 4.x** (Apache-2.0, généré à la compilation) : entité → DTO dans `Mappers/DtoMapper.cs`, méthodes d'extension `x.ToXxxDto()` / `liste.ToXxxDtos()` (déc. 2026, remplace AutoMapper, dont la licence depuis la v15 — RPL-1.5 ou commerciale — n'est pas compatible avec l'AGPL : **ne jamais le réintroduire**). Règles gardées d'AutoMapper : chaque méthode accepte `null` et rend `null` (navigation non chargée), une liste nulle donne une liste vide, gestion des références (cycles chargés par EF). Les collections des entités sont toujours initialisées (`= new List<T>()`) : non chargées, elles sont vides, jamais nulles. Nouveau DTO : déclarer sa méthode dans `DtoMapper` ; une propriété de même nom que l'entité est copiée d'office, un calcul passe par `[MapProperty]` / `[MapPropertyFromSource]`
- Swashbuckle 10.x / OpenAPI 2.x (types dans `Microsoft.OpenApi`, plus de sous-namespace `Models`)
- SkiaSharp 3.119 (MIT) pour les images : ré-encodage upload (supprime EXIF/GPS, GIF gardés tels quels) + vignettes 400 px, via `Helpers/ImageProcessing.cs`. **Ne pas réintroduire SixLabors.ImageSharp ≥ 3.2** : licence exigée au build Release (Docker), les 3.1.x ont des failles High.

## Dossiers

```
Controllers/     → 25 contrôleurs REST (Admin, Auth, Campaign, Character, CharacterNote, CharacterType, Chat, Combat, Condition, Encounter, ExplorationHistory, GameSystem, Inventory, Journal, Lore, Map, MapExport, MapPin, Media, Playlist, Timeline, Token, User, WorldCharacter, World)
Services/        → Admin, Auth, Campaign, Character (CharacterService ; CharacterSheetService écrit les fiches ; CharacterFolderService ; CharacterSharingService avec la synchro ; CharacterBroadcaster prévient les campagnes ; CharacterViewResolver), CharacterType, Chat, Combat (CombatService ; CombatHpService dégâts et soins ; CombatInitiative ; CombatHpVisibility PV cachés aux joueurs), Condition, Dice, Email, Encounter, ExplorationHistory, GameSystemDefinitions, Inventory, Journal, Lore, Map (cartes, scènes, jour/nuit, météo) + Map/WallService, LightService, PortalService (découpés nov. 2026), MapExport, MapPin, Media, Playlist, Realtime, StageSnapshot, Timeline, Token, World
GameSystems/     → IGameSystem, GameSystemRegistry, SimpleJdr / Vestigia / LesCendres / Generic GameSystem ; Srd5e/ : Srd5eGameSystem, Srd5eSheet (calcul de la fiche), Srd5eTables, Srd5eSpellcasting, Srd5eCreatureSheet, Srd5eTraining, sorts et créatures générés
Repositories/    → Couche data access (pattern Repository) — les services n'utilisent pas `NoctarisContext` directement. Exceptions assumées : `MapExporter` / `MapImporter` (transaction unique sur tout l'import), `CampaignAccessService`, `RealtimeNotifier`
Entities/        → 46 entités EF Core rangées par domaine (Users, Worlds, Campaigns, Characters, Maps, Combat, Chat, Media, Audio ; lot 8 bis, 23 déc. 2026). **Espace de noms toujours `Noctaris.Entities`** quel que soit le dossier (l'instantané EF nomme les types par espace de noms : le changer ferait une fausse migration)
DTOs/            → DTOs ; correspondances entité → DTO dans Mappers/DtoMapper.cs (Mapperly)
Hubs/GameHub.cs  → Hub SignalR
Data/NoctarisContext.cs → DbContext EF Core ; relations, index et colonnes dans Data/Model/<Domaine>Model.cs, lignes de départ dans Data/Model/SeedData.cs
Exceptions/AppException.cs → Exception métier avec StatusCode
Exceptions/GlobalExceptionHandler.cs → seul point exception → HTTP : AppException = son code + message ; le reste = loggé, 500 générique `{ message }`. **Pas de try/catch dans les contrôleurs, pas de wrap `throw new Exception(..., ex)` dans services/repos** : lever `AppException(msg, code)` (404 introuvable, 403 refus, 400 invalide). Messages écrits en français ; **tout nouveau message (erreur ou `{ message }` de succès) doit avoir son anglais dans `Localization/EnglishMessages.cs`, ou un motif dans `MessageTranslator.cs` s'il contient des valeurs** (`node scripts/check-translations.mjs` échoue sinon ; test : `messages.mjs`) (renvoyée quand le front envoie `Accept-Language: en`, depuis `<html lang>`).
Migrations/      → 63 migrations nommées (dernière : AddCampaignGameSystemConfig)
```

## Cache des instantanés de niveau

**Cache snapshots de scène (juin 2026)** : `IStageSnapshotCache` — `RedisStageSnapshotCache` si `ConnectionStrings:Redis` défini, sinon `NullStageSnapshotCache` (no-op). Accélère `RequestStageSnapshot` au switch de scène. **Règle : tout événement qui modifie le contenu du snapshot (tokens + leur perso + conditions, murs, lumières) doit invalider le snapshot de la scène** — fait dans `RealtimeNotifier` (perso = toutes les scènes de la campagne). Sérialisation en `IgnoreCycles` (avant nov. 2026 chaque SET échouait en silence sur `Owner.Characters`, le cache ne servait jamais).

- **Redis snapshot cache ✅** — voir section backend.

## Pièges des DTO

- **Fiche jamais enregistrée** : `SheetData` null = valeurs par défaut du système (`IGameSystem.DefaultSheet()` côté serveur, `parseSheet('')` côté front), jamais 0/0.
- **DTO ↔ schémas zod du front (22 déc. 2026, bug de connexion en prod)** : un champ `string` du front (`z.string()`) ne doit jamais devenir `string?` côté serveur sans rendre le schéma `nullable()` — le passage à Mapperly avait rendu `RoleDto.Description` nullable, la réponse de connexion portait `null`, le front rejetait l'utilisateur (« Une erreur inconnue est survenue »). `RoleDto.Description` vaut `""` par défaut (Mapperly saute un `null` vers un champ non nullable). **`door.spec.ts` (connexion) fait partie de chaque série de tests e2e.**
- **Identité d'un joueur diffusée** : toujours `OwnerDto` (id, pseudo, prénom, nom, image), jamais `UserDto` (email, rôles) dans un DTO envoyé aux membres (`CharacterDto.Owner`, `CharacterTokenDto.Owner`).

- **DTO diffusé = entité entièrement chargée** (22 déc. 2026, bug des escaliers de la session 2) : Mapperly change une collection non chargée en **liste vide**, et une liste vide est envoyée (seuls les `null` sont omis) : le client remplace alors ses données. Les niveaux recopiés par la synchro météo / jour-nuit et les cartes de `MapUpdated` venaient de `FetchMapByIdAsync` **sans les portails** → `portals: []` à chaque changement d'heure, escaliers disparus jusqu'au rechargement. `FetchMapByIdAsync` charge maintenant `Stages.Portals` ; tout nouveau chargement qui alimente une diffusion de niveau ou de carte doit en faire autant.
- **SignalR omet les `null`** (`WhenWritingNull`) : une mise à jour fusionnée côté client doit remettre à `null` les champs absents qui peuvent être vidés (`mergeCharacter` dans `useRealtimeCampaign`).

## Médias

- **Droits d'écriture des médias (déc. 2026)** : créer un dossier, envoyer un fichier (`media/upload`) ou une image liée (`media/upload/file`) exige le droit de **modifier** l'élément du dossier racine (`IMediaRepository.CanEditEntityAsync` / `CanEditFolderAsync`) : campagne / carte / épingle = MJ (ou propriétaire de l'univers), univers = propriétaire, personnage = MJ ou joueur propriétaire, dossier sans élément = son créateur, type inconnu = refusé (403). Avant, aucun contrôle (faille). Nom de dossier obligatoire. L'image liée est ré-encodée comme les autres (EXIF / GPS retirés). La lecture passe toujours par `CanAccessFileAsync`. Personnage partagé : MJ / membre de **n'importe laquelle** de ses campagnes (fait déc. 2026).

- **Médias** : `MediaNameDialog` garde le nom et affiche l'erreur (`createFolder` / `renameFolder` du store lèvent) ; suppressions par `ConfirmDeleteDialog` ; actions visibles (fichier : supprimer ; dossier : bouton « … ») en plus du clic droit ; `MediaPickerDialog` titré selon `accept`.

- **Drag & drop médias ✅ (juin 2026)** — `MediaExplorer.vue` panneau droit accepte le drop natif OS. Counter-based (`dragCounter`) évite flicker. Overlay visuel + validation `accept`. Upload dans `selectedFolderId` courant.

- **Bibliothèque ressources ✅ (juin 2026)** — `MediaFile.IsResource: bool`, migration `AddResourceLibrary`. `PUT /api/media/file/{id}/resource` (toggle, ownership check). `GET /api/media/resources?mimeType=...` (user-scoped). `ResourceLibraryBrowser.vue` : grille read-only, filtrable, filtre mimeType depuis prop `accept`. `MediaExplorer.vue` : bouton ⭐ par fichier (visible hover, or si actif), toggle optimiste. Tous les pickers (MapStageConfigDialog image+audio, CharacterConfigDialog, GamePlaylistPanel) ont un 2e onglet "Ressources". Style `q-tabs` des pickers : global dans `game.css` via `.picker-tabs` — fond indigo sombre, indicateur actif gradient signature.

## Espace disque

**Espace par compte (lot 10, déc. 2026)** : dossier `Services/Storage/`.
- **Un fichier compte pour le compte qui l'a envoyé** (`MediaFile.UploadedById`). `MediaFile.Size` = place réelle sur le disque, **miniature comprise** ; recalculée pour tous les fichiers à chaque démarrage (`AccountStorage.RecountAsync`), les anciennes lignes gardaient la taille envoyée.
- **Limite** : celle du compte (`User.StorageLimitMb`), sinon celle de l'instance (`InstanceSettings.AccountStorageLimitMb`) ; en Mo, 0 = sans limite. Un super-administrateur n'est jamais limité. Activer l'inscription libre sans limite en pose une de 250 Mo. Un compte déjà au-dessus garde ses fichiers mais ne peut plus en envoyer (413).
- **Réserve de disque** : `Storage:ReserveMb` (2048 ; `STORAGE_RESERVE_MB` en Docker). Sous ce seuil, tous les envois sont refusés (507), pour que la base garde de la place.
- **Tout nouveau chemin d'envoi** : `[UploadRoom]` sur la route (vérifié avant de lire le corps, que le serveur écrit d'abord dans un fichier temporaire), puis dans le service `IAccountStorage.LockAsync` + `EnsureRoomAsync` avec la taille réelle avant d'enregistrer. Sans le verrou, deux envois simultanés passent tous les deux.
- **Import de cartes** : taille vérifiée avant de décompresser chaque fichier, jamais plus d'octets que la taille annoncée, types de `MediaTypes` seulement (une page HTML serait servie telle quelle).
- **Supprimer un élément supprime ses fichiers** : univers, campagne, carte et personnage passent par `IMediaCleanup.DeleteWithMediaAsync`. Restent dans la bibliothèque de leur auteur les fichiers marqués ressource et ceux qu'un autre élément affiche encore. Avant, ils restaient tous sur le disque, hors d'atteinte ; ceux des suppressions passées se voient dans Profil › Stockage. Compte supprimé (`DeleteAccountAsync`) : ses univers et leurs fichiers partent, ce qu'il avait posé chez un autre MJ revient à ce MJ.
- Routes : `GET api/storage`, `GET api/storage/files` (les 50 plus gros) ; SuperAdmin : `GET api/admin/storage`, `PUT api/admin/users/{id}/storage`. Écrans : `ProfileStorage.vue`, `AdminStorage.vue`, `UserStorageLimit.vue`. Test : `tests/integration/storage.mjs`.

## Export et import de cartes

- **Export/Import cartes ✅ (juin 2026)** — `GET /api/campaign/{id}/maps/export?mapIds=...` → ZIP téléchargeable. `POST /api/campaign/{id}/maps/import` (multipart, `[DisableRequestSizeLimit]`) → JSON résultat. ZIP contient : `manifest.json` (version 1.0), `data/maps.json`, `data/stages.json`, `data/walls.json`, `data/lightsources.json`, `data/portals.json`, `media/index.json`, binaires. Import : dossier MediaFolder par Map importée lié à `entityType = "Map"` (visible dans MediaExplorer du stage config), thumbnails générés via `Helpers/ImageProcessing.cs` (SkiaSharp), remapping GUID complet (maps → stages → walls/lights/portals), portails ReturnPortalId résolu en 2 passes, portails cross-export ignorés avec warning. Backend : `IMapExportService` / `MapExportService`, qui appelle `MapExporter` et `MapImporter` (format de l'archive : `MapArchive.cs`), `MapImportResultDto`, `MapExportController`. Frontend : `mapExportApi.ts` (blob download + multipart), `MapExportDialog.vue` (dialog 2 onglets, checkboxes export, dropzone import, résultat), bouton `mdi-swap-vertical` dans `GameScenesPanel.vue`.

## Dépendances et avertissements

- **Dépendances** — NuGet et npm patchés (0 vulnérabilité prod), `yarn.lock` et deps parasites (`npm`, `i`) retirés, Docker `node:22`. `typescript-eslint` figé en 8.46.1 via `overrides` (la 8.72 signale à tort des assertions nécessaires, son autofix casse les types).

- 159 warnings nullable C# — non bloquants, à traiter progressivement
