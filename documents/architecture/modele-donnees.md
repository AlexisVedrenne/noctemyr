# Modèle de données

> Entités, fiches, personnages partagés, types, inventaires. Repris de l'ancien `CLAUDE.md` le 23 déc. 2026 ; si le code dit autre chose, le code a raison et ce fichier est à corriger.

## Vue d'ensemble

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

## Fiche par jeton

**Fiche par token (nov. 2026)** : `Character.TokensShareSheet` (défaut `true`, toggle dans `CharacterConfigDialog`). `true` = tous les tokens lisent/écrivent `Character.SheetData` (PJ). `false` = chaque token créé (pose ou rencontre) reçoit une copie dans `Token.SheetData` (5 gobelins = 5 fiches). Bascule lié→non lié : copie dans les tokens existants ; non lié→lié : fiches tokens effacées (confirmation). `PUT /api/character/{id}/sheet?tokenId=` — le serveur écrit dans le token seulement si le perso est non lié ; renvoie `SheetUpdateResultDto { characterId, tokenId?, sheetData }`. SignalR `TokenSheetUpdated(stageId, tokenId, sheetData?)`. **Front : toujours passer par `game-systems/core/sheetAccess.ts`** (`tokenSheet(token)`, `readSheet`, `saveSheet`) — ne jamais lire `token.character.sheetData` directement. Combat : les PV d'un participant avec token viennent de la fiche (adapter `getHp`/`getHpPatch`) ; `CombatParticipant.CurrentHp/MaxHp` = miroir + participants sans token.

## Personnages partagés entre campagnes

**Personnages partagés entre campagnes (déc. 2026)** — un seul personnage dans plusieurs campagnes du même univers, **jamais de copie** (détail : `documents/feature-personnages-partages.md`). `Character.Campaign` = campagne d'**origine** (porte la version de référence) ; `CampaignCharacter` = participation à une autre campagne (dossier Acteurs propre, `IsSynced`, copie des champs séparables). Règles à respecter :
- **« Personnages de la campagne X »** = origine X ∪ participations X : passer par `CharacterRepository` (`InCampaign`, `ExistsInCampaignAsync`, `AllInCampaignAsync`), jamais `c.Campaign.Id == X`.
- **Campagne de l'action** : les contrôles d'accès d'un personnage prennent la campagne où l'action a lieu (`EnsureCanControlCharacterAsync` / `EnsureCharacterMemberAsync(..., campaignId)`) : celle du niveau, du jeton, de l'épingle, du combat, sinon `?campaignId=` (absent = origine). Ses MJ, réglages et statut s'appliquent. Front : `campaignParams(characterId)` (`utils/campaignContext.ts`) sur fiche, inventaire, garde-robe, jetons d'un perso.
- **Synchro coupée** (`PUT character/{id}/sync?campaignId=`, MJ, jamais sur l'origine) : **tout séparé sauf le lore** — fiche, inventaire (`InventoryItem.CampaignCharacterId`), image / taille / opacité du jeton, garde-robe, vision, lumière, nom masqué, modes « par jeton ». Nom, type, portrait, joueur, lore restent communs. **Seul `CharacterViewResolver` choisit la version** (lecture : liste, jetons, snapshot, combat, pose, rencontres, portail ; écriture : config, fiche, garde-robe, objets) ; la liste des champs séparables est `ICharacterSplitFields` / `CharacterSplitFields.Copy` (un nouveau champ séparable va là).
- **Diffusion** : toute modification part à chaque campagne qui utilise la version modifiée (identité : toutes), chacune avec sa version et son dossier (`CharacterBroadcaster.SendUpdatedAsync`) ; suppression diffusée à toutes ses campagnes.
- **Ajouter / retirer** : `GET character/campaign/{id}/available`, `POST character/{id}/campaign/{campaignId}` (même univers, même système, 409 si présent, 404 si le MJ ne mène aucune de ses campagnes, option « ajouter aussi son joueur »), `DELETE character/{id}/campaign/{campaignId}` (ses jetons et entrées de rencontre de cette campagne partent ; refusé pour sa seule campagne). **Supprimer partout** = `DELETE character/{id}`, MJ de l'origine seulement.
- **Rattachement** (retrait de l'origine, suppression de la campagne d'origine) : plus ancienne participation synchronisée, sinon la plus ancienne dont la copie devient la référence ; une seule écriture (`RehomeAsync`).
- **Joueur retiré** d'une campagne : il garde un personnage partagé tant qu'il est membre d'une autre de ses campagnes.
- `CharacterDto.campaigns` (origine en premier, `isOrigin`) et `isSynced` : badge « Partagé », menus « Retirer de cette campagne » / « Supprimer partout », bandeau + interrupteur dans `CharacterConfigDialog`, fenêtre `AddWorldCharacterDialog`.

## Types de personnage par compte

**Types de personnage par compte (déc. 2026)** — plus de liste globale ni de gestion par le super-admin (détail : `documents/feature-types-personnage.md`). `CharacterType.OwnerId` : chaque compte crée, renomme, supprime **ses** types (tout rôle), **depuis la liste « Type de personnage » des fenêtres du personnage** (pas dans le profil : refusé par l'utilisateur). **Une campagne utilise les types du propriétaire de son univers** (`GET characterType/campaign/{id}`, chargé par `game.init` dans `campaignTypes`) ; le serveur refuse un autre type pour un personnage, sauf son type actuel (toujours gardé : personnage partagé, données converties). Nom unique **par compte**. Supprimer un type utilisé exige `?replacementId=` (ses personnages y passent ; la base supprimerait sinon les personnages en cascade). Compte neuf : « Personnage joueur », « PNJ », « Créature » (`CharacterType.DefaultsFor`, dans les dépôts qui créent un compte). Types d'avant (sans propriétaire) : convertis **une fois au démarrage** (`GiveOwnerlessTypesToOwnersAsync`) ; le code n'écrit jamais de type sans propriétaire. Front : `CharacterTypeSelect.vue` (types de la campagne + type actuel ; pour le propriétaire de l'univers : nom + Entrée = nouveau type, crayon / corbeille sur chaque type → `CharacterTypeRenameDialog`, `CharacterTypeDeleteDialog` avec remplacement), filtres du panneau Acteurs = types des personnages listés.

## Inventaire par jeton

**Inventaire par token (déc. 2026)** : même principe, interrupteur à part `Character.TokensShareInventory` (défaut `true`). `false` = `InventoryItem.TokenId` renseigné : chaque token a son sac, copié à la pose (main ou rencontre) depuis l'inventaire du perso (TokenId null = modèle). Bascule partagé→séparé : copie dans les tokens sans objet ; séparé→partagé : objets fusionnés dans celui du perso (même nom/description/image = quantités additionnées). Routes `api/character/{id}/inventory?tokenId=` (le serveur résout l'inventaire réellement utilisé), don `{ targetCharacterId, targetTokenId?, quantity? }`. **Front : `inventoryRef(character, token)` / `inventoryKey` (`stores/inventory.ts`)** ; le joueur gère l'inventaire de son perso même si la modification des fiches est coupée.

## Notes des joueurs

- **Notes des joueurs ✅ (17 déc. 2026)** — onglet **« Notes » de la fiche** (`SheetBody`, après Inventaire, nombre sur l'onglet ; choix de l'utilisateur : dans la fiche seulement, pas de rail). Entité `CharacterNote` (migration 61) **par personnage et par campagne** (campagne de l'action : `campaignParams`, jamais l'origine ; personnage partagé = notes séparées par campagne). Routes `GET|POST api/character/{id}/notes?campaignId=`, `PUT|DELETE api/character/notes/{noteId}` (`CharacterNoteController` / `CharacterNoteService`). **Lecture** : privée = auteur + MJ, partagée = tous les membres ; **écriture** d'une nouvelle note = qui contrôle le personnage (`EnsureCanControlCharacterAsync`) ; **modifier / épingler / supprimer = l'auteur seul** (403, même le MJ ; membre encore requis). Titre 1-200, texte ≤ 100 000. SignalR `CharacterNoteSaved` / `CharacterNoteDeleted` : partagée → groupe campagne ; privée → `:players` reçoit d'abord un `Deleted` (redevenue privée, sans contenu), puis `:gm` et le groupe `user:` de l'auteur (sauf auteur MJ, déjà servi). Front : `stores/characterNote.ts` (`noteKey`, listes chargées à l'ouverture de l'onglet, épinglées puis récentes), `composables/realtime/useRealtimeNotes.ts` (`GamePage` + `GameMobilePage`), `components/game/sheet/SheetNotes.vue` (liste dépliable, recherche au-delà de 3, badges Privée / Partagée), `CharacterNoteDialog.vue` (socle, éditeur `useRichTextEditor`, interrupteurs Partagée / Épinglée) ; texte affiché par `renderJournalContent` (DOMPurify). Pas sur la page Personnages (`fixedTab`).

## Dossiers et garde-robe

- **Dossiers de personnages ✅** — `CharacterFolder` (migration `AddCharacterFolders`), `ActorFolderTree.vue`, accès fiche depuis config.

- **Garde-robe ✅ (juin 2026)** — `Character.WardrobeFolderId: Guid?`, migration `AddWardrobeFolder`. `GET /api/character/{id}/wardrobe` (images filtrées mimeType). `PUT /api/character/{id}/wardrobe/skin` → `TokenMediaFileId` + broadcast `CharacterUpdated`. `WardrobePanel.vue` grille vignettes, skin actif surligné violet. Radial menu : item `mdi-tshirt-crew` si `wardrobeFolderId` non null. `CharacterConfigDialog` Apparence : `q-select` dossiers aplatis. `TokenSprite.ts` : cross-fade 280ms ease-in-out quad sur changement texture (fade-in nouveau + fade-out ancien en parallèle).

## Lore, chronologie, personnages du lore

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

## Exploration

- **`AddExplorationHistoryUniqueIndex`** — unicité exploration par (token/scène).

## Liste des migrations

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
54. `AddCampaignAmbiance` — `Campaign.AmbianceKey` (`varchar(40)`, facultatif) : ambiance de la campagne (décor animé + musique) prise dans le catalogue ; `null` = celle de son système de jeu. Catalogue : `frontend/src/ambiances/catalog.ts`
55. `AddActiveStageChangedAt` — `Campaign.ActiveStageChangedAt` (facultatif) : date du dernier changement du niveau des joueurs par le MJ, pour la règle « niveau d'un joueur » (`my-stage`)
56. `AddTokenIsBoss` — `Token.IsBoss` : première version du Boss (marqué sur le jeton), retirée par la 57
57. `MoveBossToCharacter` — `Character.IsBoss` + `CampaignCharacter.IsBoss` (champ séparable), `Token.IsBoss` supprimé : le Boss est un réglage du personnage (configuration, onglet Général)
58. `AddRoofs` — table `Roof` (niveau, coins du polygone en une colonne JSON `Points`, cascade avec le niveau) : zones couvertes dessinées par le MJ, la météo ne tombe pas dessous
59. `AddStageClouds` — `MapStage.CloudDensity` (0..1, défaut 0 = pas de nuages) + `MapStage.CloudSpeed` (0..1, défaut 0,5) : ombres de nuages qui traversent le niveau
60. `AddLightAnimationSettings` — `LightSource.AnimationSpeed` / `AnimationIntensity` + `Character` et `CampaignCharacter` `.LightAnimationSpeed` / `LightAnimationIntensity` (0..1, défaut 0,5 = normal ; champs séparables d'un personnage partagé) : vitesse et force de l'animation d'une lumière
61. `AddCharacterNotes` — table `CharacterNote` (personnage, campagne, auteur, titre ≤ 200, texte HTML, `IsShared`, `IsPinned`, cascade avec les trois) : notes des joueurs sur un personnage, onglet « Notes » de la fiche
62. `SlimGameSystemDefinition` — `GameSystemDefinition` perd `Label`, `Description`, `RulesContent`, `IconUrl`, `ConfigJson` : nom, résumé, logo et règles sont livrés avec le code du système (front `game-systems/<key>/`), la base ne garde que proposé / obsolète / ordre
63. `AddCampaignGameSystemConfig` — `Campaign.GameSystemConfig` (jsonb, facultatif) : réglages du système de jeu de la campagne (système générique : groupes et lignes nommés, jauges, défense, dés, initiative), vérifiés par `IGameSystem.NormalizeConfig`
64. `AddOpenRegistration` : inscription libre et espace par compte (voir `comptes-et-acces.md`)
65. `AddQuickActions` : table `QuickAction` (utilisateur, personnage, campagne, `ActionKey` ≤ 120 ou `Formula` ≤ 30, `Label` ≤ 60, `Position`, cascade avec les trois) : barre de raccourcis (voir `systemes-de-jeu.md`)
