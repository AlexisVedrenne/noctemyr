# Personnages partagés entre les campagnes d'un univers — analyse

> État : **fait** (10 déc. 2026), étapes 1 → 8 commitées (`d8ec307` analyse, `04242ac` entité + migration 52, `e45557a` requêtes, `b71b569` accès, `7cd1e83` version par campagne + diffusions, `5dc62cf` ajout / retrait / rattachement + suite `shared-characters.mjs`, `169951e` interface). Vérifié : 5 suites d'intégration (148 / 42 / 10 / 293 / 55), Playwright `sharedv` 23/23 (MJ + joueur, deux campagnes), `f7v`, `f8v`, `f9v`, `f12v` rejoués. Reste à voir sur l'instance de l'utilisateur.

## 1. Objectif et décisions prises

Un **seul** personnage présent dans plusieurs campagnes du **même univers**. Son identité et son lore ne sont jamais copiés. Par défaut, tout le reste est commun aussi ; chaque campagne peut se **désynchroniser** (§2) et garder sa propre version de la fiche, de l'inventaire et de la config.

Décisions déjà prises par l'utilisateur (non rediscutées) :
- `Character.Campaign` reste la **campagne d'origine** ; nouvelle table **`CampaignCharacter`** (campagne, personnage, dossier du panneau Acteurs propre à cette campagne, date). Une migration, données existantes inchangées.
- **Même système de jeu** obligatoire : refus clair sinon.
- **Qui ajoute** : le MJ de la campagne cible, parmi les personnages des campagnes de l'univers dont il est aussi MJ. Le propriétaire de l'univers voit tout.
- **Propre à chaque campagne** : jetons, dossier Acteurs, combat, exploration, chat.
- **Temps réel** : modification diffusée à **toutes** ses campagnes, snapshots invalidés partout.
- Deux actions : **« Retirer de cette campagne »** et **« Supprimer partout »** (confirmation qui liste les campagnes).
- **Campagne d'origine supprimée** : le personnage passe dans une autre de ses campagnes (aujourd'hui : supprimé en cascade).
- Panneau Acteurs : bouton **« Ajouter un personnage de l'univers »**, badge **« partagé »**.

Décisions du 10 déc. 2026 (réponses aux questions de l'analyse) :
- **Bouton « Synchronisé avec les autres campagnes »**, réglé par campagne (§2). Coupé : **tout est séparé sauf le lore**.
- **Joueur retiré d'une campagne** : il perd un personnage partagé seulement s'il n'est plus membre d'**aucune** des campagnes de ce personnage.
- **« Supprimer partout »** : réservé au **MJ de la campagne d'origine** (le propriétaire de l'univers l'est toujours).
- **Jetons dans plusieurs campagnes en même temps** : oui.
- **Propriétaire absent de la campagne cible** : la fenêtre d'ajout propose de l'y ajouter comme joueur ; après confirmation, il devient membre automatiquement.
- **Retirer de la campagne d'origine** alors qu'il est ailleurs : autorisé, le personnage est rattaché à une autre de ses campagnes.
- **Campagne de l'action** transmise par un paramètre `?campaignId=` (choix laissé à Claude : explicite, visible dans chaque requête, testable).

## 2. Modèle

```
CampaignCharacter
- Id
- CampaignId  FK Campaign  (cascade)
- CharacterId FK Character (cascade)
- FolderId?   FK CharacterFolder (SetNull) — dossier Acteurs dans CETTE campagne
- AddedAt
- index unique (CampaignId, CharacterId)
```

- Campagne d'origine : pas de ligne `CampaignCharacter` ; son dossier reste `Character.FolderId`. Elle porte toujours la version **de référence** (les colonnes de `Character`).
- **« Personnages de la campagne X »** = `Character.Campaign == X` ∪ `CampaignCharacter.CampaignId == X`. Un seul helper du dépôt pour ça, utilisé partout (§4).
- **Dossier dans la campagne X** = `Character.FolderId` si X est l'origine, sinon `CampaignCharacter.FolderId`. Un seul helper aussi.
- Postgres accepte les deux chemins de cascade (`Campaign → Character` et `Campaign → CampaignCharacter`).

### Synchronisation par campagne

`CampaignCharacter` reçoit en plus :
- `IsSynced` (bool, défaut `true`) ;
- une **copie complète** des champs séparables, remplie au moment où l'on coupe la synchro, ignorée tant que `IsSynced` est vrai.

| Toujours commun (identité + lore) | Séparable (copié quand la synchro est coupée) |
|---|---|
| nom, type, portrait (`MediaFileId`), joueur propriétaire, « fait partie de l'histoire », articles de lore, campagne d'origine | fiche (`SheetData`), inventaire, image du jeton, garde-robe, taille / échelle / opacité du jeton, vision (4 champs), lumière (8 champs), nom masqué aux joueurs, « fiche par jeton », « inventaire par jeton » |

Des colonnes dédiées, pas de JSON (règle du projet : le schéma reflète le domaine). Inventaire : `InventoryItem.CampaignCharacterId?` (FK, cascade), sur le modèle de `InventoryItem.TokenId`.

**Version utilisée dans la campagne X** (« vue par campagne ») :
1. X = origine, ou participation synchronisée → colonnes de `Character`, objets sans `CampaignCharacterId` ;
2. participation désynchronisée → copie de la participation, objets de cette participation ;
3. puis, comme aujourd'hui, « fiche / inventaire par jeton » si le réglage **de la version utilisée** le demande (copie prise sur cette version à la pose).

**Couper la synchro** (MJ de la campagne) : copie de la version de référence dans la participation (fiche, config, objets). **La rétablir** : confirmation « La fiche, l'inventaire et les réglages propres à cette campagne seront abandonnés au profit de ceux des autres campagnes » ; la copie et ses objets sont supprimés. Pas de synchro coupée sur la campagne d'origine : elle porte la référence.

**Modifier** : écrit dans la version utilisée par la campagne de l'action, puis diffuse à toutes les campagnes qui utilisent **cette** version (référence = origine + participations synchronisées ; copie = sa seule campagne).

## 3. Le point central : le « contexte de campagne »

Aujourd'hui, chaque contrôle d'accès sur un personnage déduit **sa** campagne : `CampaignAccessService.FetchCharacterLinksAsync` lit `ch.Campaign.Id`. C'est utilisé par :
- `EnsureCharacterMemberAsync` (lecture) ;
- `EnsureCanControlCharacterAsync` (joueur propriétaire ou MJ + statut de la campagne) ;
- `CharacterService.UpdateSheet` (droit « les joueurs modifient leur fiche » + statut, lus sur la campagne d'origine).

Pour un personnage partagé, **la campagne qui compte est celle où l'action a lieu**. Exemples : un joueur de B dont la campagne d'origine A est en pause doit pouvoir agir dans B ; le MJ de B, qui n'est pas MJ de A, doit pouvoir configurer le personnage depuis B.

**Proposition :** chaque contrôle reçoit la campagne de l'action et vérifie que le personnage y participe (origine ou `CampaignCharacter`).
- Quand l'action vise un niveau, un jeton ou une épingle, la campagne vient de là (rien à envoyer) : pose de jeton, exploration, ramassage, combat.
- Sinon, paramètre `?campaignId=` sur les routes du personnage (fiche, inventaire sans jeton, garde-robe, lecture, modification, suppression, don). Absent = campagne d'origine (compatibilité : page « Mes personnages », anciens clients).
- Côté front, la partie connaît toujours sa campagne : `sheetAccess.ts`, `stores/inventory.ts`, `stores/character.ts` l'ajoutent.

## 4. Inventaire — ce qui change, usage par usage

### Dépôts
| Fichier | Aujourd'hui | Voulu |
|---|---|---|
| `CharacterRepository.ExistsInCampaignAsync` / `AllInCampaignAsync` | `c.Campaign.Id == X` | helper « participe à X ». Corrige d'un coup chat (auteur), combat (ajout), rencontres (création, invocation) |
| `CharacterRepository.FetchAllByCampaignIdAsync` | origine seulement | origine ∪ participations, avec le dossier propre à X (§2) |
| `CharacterRepository.FetchLoreByWorldAsync` / `FetchAllByWorldAsync` | par `Campaign.WorldId` | inchangé : une seule ligne par personnage, pas de doublon |
| `TokenRepository.FindPlayerTokenStageAsync` (« my-stage ») | jetons des niveaux de X | inchangé (déjà par niveau) |
| `MediaRepository.CanEditEntityAsync("Character")` | propriétaire ou MJ de l'origine | propriétaire ou MJ de **n'importe laquelle** de ses campagnes |
| `MediaRepository.IsEntityAccessibleAsync("Character")` | membre de l'origine | membre de **n'importe laquelle** de ses campagnes |
| `UserRepository` (comptes : persos des autres joueurs) | par univers | inchangé (même univers) |
| `InventoryRepository` (inclut `Character.Campaign.CampaignUserRoles`) | sert à `InventoryService.CheckAccess` | voir Services |

### Accès (`Services/Access/CampaignAccessService`)
| Méthode | Voulu |
|---|---|
| `EnsureCharacterMemberAsync(characterId, user)` | `+ campaignId?` : membre de cette campagne **et** perso qui y participe ; absent = origine |
| `EnsureCanControlCharacterAsync(characterId, user, scope)` | `+ campaignId?` : MJ de cette campagne, ou propriétaire membre de cette campagne, statut de **cette** campagne |
| `EnsureCanControlTokenAsync` | inchangé : la campagne vient déjà du niveau du jeton |
| nouveau `EnsureCharacterInCampaignAsync(characterId, campaignId)` | 400 « Le personnage ne fait pas partie de cette campagne. » |

### Contrôleurs
| Route | Voulu |
|---|---|
| `GET character/all/campaign/{id}` | helper (origine ∪ participations) |
| `GET/PUT/DELETE character…`, `PUT {id}/sheet`, `wardrobe` | `?campaignId=` → contrôle dans cette campagne |
| `PUT character` (config) | MJ de la campagne du contexte ; le `folderId` envoyé s'écrit **dans le dossier de cette campagne** (participation ou `Character.FolderId`), jamais dans celui d'une autre |
| `DELETE character/{id}` | devient « Supprimer partout » (§5) ; nouvelle route « Retirer de cette campagne » |
| `TokenController.CreateToken` | « même campagne » → « le perso participe à la campagne du niveau » ; contrôle dans la campagne du niveau |
| `TokenController.GetAllTokenByCharacter` | **fuite** : renverrait les jetons de toutes ses campagnes → filtrer sur la campagne du contexte |
| `ExplorationHistoryController` | idem pose de jeton (campagne du niveau) |
| `InventoryController` (CRUD, pickup) | campagne du jeton / de l'épingle / du contexte |
| `InventoryController.Give` | « même campagne » → les deux persos participent à la campagne du contexte |
| `CombatService.ChangeHp` (joueur) | `EnsureCanControlCharacterAsync(..., campaignId)` du combat |

### Services
| Service | Voulu |
|---|---|
| `CharacterService.UpdateSheet` | réglages et statut de la campagne du contexte ; système de jeu = le même partout (garanti à l'ajout) |
| `CharacterService.UpdateCharacter` | propriétaire choisi : membre de la campagne du contexte (aujourd'hui : de l'origine) |
| `CharacterService.DeleteCharacter` | « Supprimer partout » ; diffusion à toutes ses campagnes |
| `CampaignService.RemovePlayer` | utilise le helper → touche aussi les persos partagés : propriétaire gardé s'il est membre d'une autre campagne du perso (§5) |
| `CampaignService.DeleteCampaign` | avant la suppression : chaque perso d'origine X encore dans une autre campagne y change d'origine (§5) |
| `InventoryService` (diffusions, `CheckAccess`) | inventaire partagé → diffusé à toutes ses campagnes ; inventaire d'un jeton → campagne du jeton ; `CheckAccess` = MJ de n'importe laquelle de ses campagnes |
| `LoreService.CheckWritePermissionAsync` | inchangé (`Campaign.WorldId`, même univers) |
| `EncounterService` | via le helper ; « Retirer de cette campagne » retire aussi le perso des modèles de rencontre de cette campagne |
| `ChatService` | via le helper |

### Vue par campagne (nouveau, à cause de la synchro)
| Endroit | Voulu |
|---|---|
| `CharacterDto` renvoyé à une campagne (liste, lecture, diffusions) | champs séparables pris dans la version de cette campagne + `isSynced` |
| `TokenDto` / `CharacterTokenDto` (snapshot de niveau, `TokenCreated`, liste des jetons) | idem, campagne = celle du niveau : vision, lumière, image et taille du jeton affichées comme réglées dans cette campagne |
| Combat (PV, initiative), `IGameSystem.GetHp / GetInitiativeBonus` | lisent la fiche de la version de la campagne du combat |
| `CharacterService.ApplySheetLinkToTokens`, pose de jeton (copie de fiche / inventaire) | partent de la version de la campagne du niveau |
| `InventoryService` (résolution de l'inventaire utilisé) | jeton → participation désynchronisée → personnage |
| Un seul service (`CharacterViewResolver`) applique la version après le mapping entité → DTO (`DtoMapper`) ; aucun autre code ne choisit lui-même |

### Temps réel (`RealtimeNotifier`)
- `BroadcastCharacterCreated/Updated/Deleted(campaignId, …)` → nouvelles variantes « par personnage » : envoi à **chacune** des campagnes qui utilisent la version modifiée (identité / lore : toutes), avec le `folderId` et la version propres à chacune, et `InvalidateCampaignStagesAsync` pour chacune.
- `BroadcastInventoryItem*` : idem pour un inventaire partagé.
- Nouvel événement pour l'ajout / le retrait dans une campagne : `CharacterCreated` / `CharacterDeleted` au groupe de **cette** campagne seulement (le front sait déjà les traiter).
- `useRealtimeCampaign.ts` filtre déjà par campagne courante : rien à changer, sauf `mergeCharacter` si de nouveaux champs vidables apparaissent.

### Front
| Fichier | Voulu |
|---|---|
| `interfaces/api/world/characterDto.ts` | + `sharedCampaignIds: string[]` (ses autres campagnes) ; `campaign` = origine |
| `stores/character.ts` | `campaignId` envoyé sur config / suppression / garde-robe ; `removeFromCampaign`, `deleteEverywhere`, `addFromWorld` |
| `game-systems/core/sheetAccess.ts`, `stores/inventory.ts`, `stores/token.ts` (`all/character`) | `campaignId` de la partie |
| `GameActorsPanel.vue` | bouton « Ajouter un personnage de l'univers » → nouvelle fenêtre |
| nouvelle `AddWorldCharacterDialog.vue` | liste des persos des campagnes de l'univers que je gère (déjà présents exclus) ; autre système = grisé avec la raison ; recherche ; dossier cible |
| `ActorRow.vue` | badge « partagé » ; menu : « Retirer de cette campagne » + « Supprimer partout » (liste des campagnes dans la confirmation) |
| `ActorFolderTree.vue` | rien : le serveur renvoie déjà le dossier de cette campagne |
| `CharacterConfigDialog.vue` | bandeau « Partagé avec : … » ; interrupteur « Synchronisé avec les autres campagnes » (hors campagne d'origine), confirmation pour le rétablir ; quand il est coupé, les champs communs (nom, type, portrait, lore, joueur) sont signalés « communs à toutes les campagnes » |
| `pages/character/IndexPage.vue` (« Mes personnages ») | lien vers la campagne d'origine → liste de ses campagnes |
| i18n FR / EN | toutes les nouvelles chaînes |

## 5. Ajout, retrait, suppression

**Ajouter** (`POST campaign/{id}/characters/{characterId}`, MJ de la campagne cible) :
- même univers, sinon 400 ;
- MJ d'une campagne où le perso est déjà (ou propriétaire de l'univers), sinon **404** (fait : 404 plutôt que 403, pour ne même pas confirmer qu'un PNJ d'un autre MJ existe) ;
- joueur propriétaire absent de la campagne cible : la fenêtre le signale et propose « Ajouter aussi P comme joueur de cette campagne » ; confirmé, le serveur l'ajoute (rôle Joueur, comme l'ajout par pseudo) dans la même requête ; refusé, le perso est ajouté sans que P puisse le jouer ici ;
- ajouté synchronisé ;
- même système de jeu, sinon 400 « Ce personnage utilise un autre système de jeu (…). » ;
- déjà présent : 409 ;
- liste des candidats : `GET campaign/{id}/characters/available`.

**Retirer de cette campagne** (MJ de cette campagne) :
- supprime, dans cette campagne seulement : ses jetons (fiches / inventaires de jeton compris), ses participations aux combats, ses entrées de modèles de rencontre ;
- garde : l'historique du chat, l'exploration (liée aux niveaux de cette campagne, sans effet), les objets ramassés, et ses lignes de combat (comme à la suppression d'un perso aujourd'hui : le nom reste, le jeton est retiré ; le MJ les enlève s'il veut) ;
- si c'est la campagne d'origine : l'origine passe à une autre de ses campagnes (règle de rattachement ci-dessous) ;
- joueur propriétaire : gardé (seul le retrait d'un **joueur** peut le lui faire perdre, voir plus bas) ;
- refusé s'il n'est que dans cette campagne : c'est alors « Supprimer ».

**Supprimer partout** (MJ de la campagne d'origine seulement, 403 sinon ; dans une autre campagne, le menu ne propose que « Retirer ») : comme la suppression d'aujourd'hui, diffusée à toutes ses campagnes.

**Supprimer une campagne** : pour chaque perso dont c'est l'origine et qui est ailleurs, rattachement (ci-dessous), puis la suppression habituelle. Supprimer l'univers : tout part en cascade, comme aujourd'hui.

**Rattachement à une nouvelle origine** (retrait de l'origine, suppression de la campagne d'origine), en une transaction :
- nouvelle origine = la plus ancienne participation **synchronisée** : la référence ne change pas, les autres campagnes ne voient aucune différence ;
- s'il n'y en a aucune (toutes désynchronisées) : la plus ancienne participation ; sa copie devient la référence (colonnes de `Character`, ses objets perdent `CampaignCharacterId`), les autres gardent leur copie ;
- la ligne `CampaignCharacter` de la nouvelle origine est supprimée, son dossier passe dans `Character.FolderId`.

**Retrait d'un joueur** (`CampaignService.RemovePlayer`) : pour chacun de ses persos de cette campagne, le propriétaire est retiré seulement s'il n'est membre d'**aucune** autre campagne de ce perso ; diffusion à toutes les campagnes du perso dans ce cas.

## 6. Réponses aux questions

Intégrées au §1 (décisions du 10 déc. 2026), au §2 (synchronisation) et au §5 (retrait d'un joueur, supprimer partout, rattachement, propriétaire absent). Plus de question ouverte.

Hypothèse à confirmer en relisant : le **nom** reste commun (il figure dans le lore). S'il doit être séparable, il passe dans la colonne de droite du §2.

## 7. Plan (un commit par étape)

1. **Analyse** : ce document, compte rendu, réponses aux questions. ← ici
2. **Entité + migration** : `CampaignCharacter` (dossier, `IsSynced`, copie des champs séparables) + `InventoryItem.CampaignCharacterId` + config EF ; build ; **donner la commande** `cd backend/Noctaris && dotnet ef migrations add AddCampaignCharacters` puis `dotnet ef database update` et attendre qu'elle soit lancée. Migration 52 dans `CLAUDE.md`.
3. **Requêtes** : helpers « participe à X » et « dossier dans X » dans `CharacterRepository` ; `ExistsInCampaignAsync`, `AllInCampaignAsync`, `FetchAllByCampaignIdAsync` passent par eux.
3 bis. **Vue par campagne** : `CharacterViewResolver` (personnage, jetons, snapshot, combat, pose de jeton, inventaire) ; écriture dans la bonne version (config, fiche, garde-robe, objets) ; couper / rétablir la synchro.
4. **Accès** : contexte de campagne dans `CampaignAccessService` ; contrôleurs personnage / fiche / inventaire / garde-robe / jeton / exploration / combat ; médias (lecture + écriture) ; fuite `GetAllTokenByCharacter` fermée.
5. **Temps réel** : diffusions par personnage vers toutes ses campagnes, dossier propre à chacune, snapshots invalidés partout ; inventaire partagé idem.
6. **Endpoints** : ajouter (avec ajout du joueur en option), candidats, retirer, supprimer partout (MJ d'origine), synchro, suppression de campagne et retrait → rattachement, retrait d'un joueur. Messages traduits dans `MessageTranslator.cs`.
7. **Front** : fenêtre « Ajouter un personnage de l'univers » (proposition d'ajouter le joueur), badge, actions, interrupteur de synchro, `campaignId` dans les stores, « Mes personnages », i18n FR / EN.
8. **Tests** :
   - intégration (nouvelle suite `tests/integration/shared-characters.mjs`, ajoutée à la CI) : ajout (403 / 400 autre univers / 400 autre système / 409, ajout du joueur), lecture et contrôle depuis B, statut et réglages de B appliqués, diffusion `CharacterUpdated` reçue dans A et B, snapshots invalidés dans les deux, retrait (jetons de B seulement), supprimer partout (403 hors MJ d'origine), suppression de l'origine → rattachement (synchronisée d'abord, sinon copie promue), retrait d'un joueur encore membre ailleurs, médias du perso depuis B, pas de fuite des jetons de A vers B ;
   - synchro : coupée → fiche, inventaire, vision modifiés dans B sans effet dans A (et l'inverse), jetons de B affichés avec la config de B, combat de B lit la fiche de B ; rétablie → copie et objets abandonnés, B revoit la référence ;
   - Playwright MJ + joueur sur deux campagnes du même univers : ajout, badge, fiche modifiée dans A vue dans B en direct, retrait.
   - Les 4 suites existantes doivent rester à 148 / 42 / 10 / 293.

## 8. Risques

- **Oublier un contrôle** qui lit encore `Character.Campaign` : après l'étape 4, `grep "\.Campaign\b"` sur les personnages ne doit plus servir qu'à l'origine (suppression, re-rattachement, lore).
- **Dossier écrasé** par un MJ d'une autre campagne : couvert par l'écriture du dossier dans la campagne du contexte (test dédié).
- **Diffusions en double** si un client est dans deux campagnes à la fois : le front filtre déjà par campagne courante.
- **Version mal choisie** (la synchro coupée est le gros de la complexité) : un seul `CharacterViewResolver`, jamais de lecture directe des champs séparables d'un `Character` hors de lui ; tests « coupée » pour chaque lecteur (liste, jeton, snapshot, combat, pose).
- **Taille** : la synchro coupée double à peu près le chantier (colonnes, résolution, écriture, rattachement). Les étapes 3 bis et 6 en portent l'essentiel.
- **Suppression de campagne** : transaction unique (changement d'origine + suppression) pour ne jamais perdre un perso à mi-chemin.
