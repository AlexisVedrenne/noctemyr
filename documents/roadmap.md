# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 29 avril 2026 (session 2)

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
├── DndGameSystem       (D&D 5e)
├── DBZGameSystem       (Dragon Ball Z)
├── CoCGameSystem       (Call of Cthulhu)
├── HomebrewGameSystem  (système maison générique)
└── ...
Chaque système définit : characterSheetSchema, diceFormulas, combatRules

World (univers narratif)
├── parentWorldId? (relation optionnelle — univers alternatif/lié)
├── Timeline
│   └── TimelineEvent (date fictive, titre, description, isPublic)
├── Lore
│   └── LoreArticle (titre, contenu markdown, isPublic, tags, sourceCharacterId?)
├── Members → CampaignUserRole
└── Campaigns (arcs/périodes dans cet univers)
    ├── gameSystemId → GameSystem
    ├── Maps → MapStages → Tokens
    ├── Characters
    │   └── characterSheet (JSON — données selon le GameSystem)
    │   └── lore (bio/histoire du personnage, visible dans le Lore du monde)
    ├── ChatMessages
    └── JournalEntries (notes de session)

CharacterType
├── label, color, icon
└── usage : filtrage et organisation uniquement (pas de comportement)
```

---

## Système de comptes et d'accès

### Rôles globaux (niveau plateforme)

| Rôle | Droits |
|------|--------|
| **SuperAdmin** | Tout gérer : utilisateurs, invitations, tous les mondes |
| **Admin** | Créer des mondes, gérer ses propres mondes et campagnes |
| **Player** | Rejoindre des campagnes sur invitation, accès lecture au lore public |

### États de campagne

| État | Description |
|------|-------------|
| **Préparation** | MJ travaille seul. Joueurs ne peuvent pas interagir avec la carte. Toute la config se fait ici : scènes, tokens, rencontres, notes, fog, murs... |
| **En cours** | Session active. Tous les joueurs peuvent interagir selon leur rôle. |
| **En pause** | Session gelée. Seul le MJ peut agir. Overlay pause visible sur la carte côté joueurs. Broadcast SignalR `SessionPaused`. |
| **Terminée** | Campagne archivée. Lecture seule, accessible dans l'historique du monde. |

Champ `status` sur Campaign (`Preparation | Active | Paused | Ended`). Le hub SignalR vérifie l'état avant d'accepter les actions joueurs.

### Rôles par campagne (niveau session)

| Rôle | Droits |
|------|--------|
| **MJ** | Tous les droits. Créateur de la campagne par défaut. Peut promouvoir/rétrograder un Co-MJ |
| **Co-MJ** | Mêmes droits que MJ sauf gestion des rôles. Promu par le MJ uniquement |
| **Joueur** | Déplace son propre token, envoie des messages, consulte le lore public |

Table existante `CampaignUserRole` — enrichir l'enum : `MJ | CoMJ | Player`

### Inscription par invitation
- Pas d'inscription publique
- Un SuperAdmin génère un lien d'invitation (token unique, TTL configurable)
- Le lien crée un compte avec rôle Admin ou Player selon le choix de l'invitant
- Profil utilisateur : pseudo, avatar, changement de mot de passe
- Reset mot de passe par email (SMTP configurable)

---

## Roadmap par phase

### Phase 1 — Stabilisation & déploiement
*Objectif : avoir quelque chose de testable en vrai*

- [ ] Corriger les bugs UI bloquants (retour GamePage, openWorld, refresh liste monde)
- [ ] Nettoyage technique (IRealtimeNotifier 2×, URL API en .env, async warning)
- [ ] Gestion des comptes : profil, changement de mot de passe
- [ ] Reset mot de passe par email (SMTP)
- [ ] Système d'invitation (token + lien)
- [ ] Rôles SuperAdmin / Admin / Player
- [ ] Déploiement sur serveur (Docker ou direct, variables d'env)

### Phase 2 — Finir le loop de base
*Objectif : une session de JDR jouable de bout en bout*

- [x] **Chat en jeu** — endpoints REST + SignalR `MessageCreated/MessageDeleted`
  - Messages texte avec speaker (pseudo ou nom du personnage si token sélectionné)
  - Dés dans le chat : `/r 2d6+3`, résultat broadcasté à tous (backend autoritatif)
  - Boutons rapides d20 / d6 + formulaire personnalisé dans le header du chat
  - [x] Messages privés MJ → joueur spécifique (chuchotements, groupes SignalR `user:{id}`)
  - [x] Historique des jets filtrable (filtre front Tout/Jets/Messages)
- [ ] **Chat — correctifs et améliorations**
  - [x] Jet caché (`/sr`) — MessageType=2, éphémère (pas en DB), SignalR `user:{id}` uniquement, bouton mdi-eye-off dans header chat
  - [x] Fix effet visuel chuchotement côté destinataire — badge contextuel "chuchoté à vous" / "→ pseudo", style italique
  - [x] Suppression de message — MJ uniquement (bouton delete on hover, 403 backend si pas MJ)
- [x] **Journal de campagne** — panel latéral in-game, recaps post-session
  - Éditeur TipTap (bold/italic/listes/citation/séparateur) — stocke HTML
  - Groupé par mois/année (sessionDate ou createdAt), entries expandables
  - Toggle `isPublic` MJ inline + broadcast SignalR → toast joueurs (`infoNotify`)
  - QDate popup pour date de session
  - Joueurs voient uniquement entrées publiques (filtrage backend)
  - `useRealtimeJournal` composable (Created/Updated/Deleted)
- [x] **MapPins (épingles interactives)** — éléments posés sur la carte (texte riche TipTap ou image MediaFile)
  - `IsClickable` + `TriggerOnApproach` + `TriggerMaxCount` (combinables)
  - Détection proximité frontend + `MapPinTriggerLog` par joueur
  - Toggle visibilité par pin (broadcast SignalR)
  - Remplace `MjNote` (supprimée) + `GameJournalPanel` → `GamePinsPanel`
  - Upload d'image via MediaFile
  - UI redesign thème chaud (avril 2026)
  - Voir `documents/feature-map-pins.md`
- [ ] **MapPins — améliorations**
  - Organisation en dossiers en cascade dans `GamePinsPanel` (arborescence côté UI, pas forcément en DB — tri/groupement)
  - Recherche fonctionnelle dans le panel (filtre par titre/contenu)
  - Déplacement par glissé-déposer des épingles existantes sur la carte
  - Support PDF : upload via MediaFile (MIME `application/pdf`), viewer PDF inline dans le viewer d'épingle
- [ ] **MapPin récupérable → inventaire** — nouveau param `IsPickable` bool sur MapPin
  - Si activé : bouton "Récupérer" visible pour le joueur dans la popup de l'épingle
  - Action récupérer → crée un `InventoryItem` lié au Character owner du token, avec le contenu/titre du pin
  - Le pin peut rester sur la carte ou disparaître selon un param `DisappearOnPick`
  - Voir section Inventaire ci-dessous
- [x] **États de campagne** — champ `status` sur Campaign, transitions libres MJ-only, broadcast SignalR
  - Dropdown statut dans toolbar GamePage (Préparation / En cours / En pause / Terminée)
  - Badge statut sur CardCampaign
  - Overlay pause visible côté joueurs
- [x] **Paramètres génériques de campagne** — panneau settings câblé
  - Champs : nom, description, cover (MediaExplorer), tags libres (chips), visibilité isPublic
  - `Campaign` entity : `Tags` (CSV string), `IsPublic` bool, `CoverId` FK explicite
  - `PUT /api/campaign/{id}` — service explicite, repo met à jour tous les champs
  - Migration : `AddCampaignTagsAndVisibility`
  - ⚠️ **Persistance uniquement** — `isPublic` et `tags` sont stockés en DB mais n'ont pas encore d'effet concret en gameplay (filtrage lore, visibilité inter-monde, etc.). À brancher dans les phases suivantes.
- [ ] **Fix vision token après suppression** — quand MJ sélectionne un token et le supprime, le FOV du token supprimé reste affiché jusqu'au refresh
  - Le token est retiré du store mais `selectedTokenId` reste défini → le composable vision calcule encore sur un token inexistant
  - Fix : dans le handler `TokenDeleted` SignalR, si `selectedTokenId === deletedToken.id` → désélectionner
- ~~**Notes de préparation MJ**~~ — abandonné, remplacé par MapPins
- [x] **GameActorsPanel** — compléter l'UI de gestion des personnages en jeu
- [x] **GameScenesPanel** — compléter l'UI de navigation entre cartes/stages
- [x] **Navigation carte joueurs (MapStage)** — rendre fonctionnel le changement de scène côté joueurs
  - [x] Côté joueurs : sélecteur de carte (stage) masqué — seul le MJ choisit la scène active
  - [x] MJ active une carte → tous les joueurs présents sont déplacés sur cette carte (broadcast SignalR `StageActivated`)
  - [x] Nouveau champ `SpawnPointX / SpawnPointY` sur `MapStage` — point d'apparition par défaut (migration `AddSpawnPoint`)
  - [x] UI MJ : marqueur draggable sur la carte, sauvegardé en DB via `SaveMapStageConfig`
  - [x] `activatedStageId` dans MapStore — découple le badge "Actif/Joueurs ici" de la navigation MJ locale
  - ⚠️ Spawn automatique au point d'apparition si aucun token présent — non implémenté (tokens ne se déplacent pas auto)
- [x] **Boutons de navigation inter-étage** — entité `StagePortal` (sourceStageId, posX, posY, targetStageId, targetX, targetY, label, icon)
  - Placés sur la carte par le MJ en mode Préparation (dock gauche, outil `mdi-door-open`)
  - Joueur sélectionne un token + clique un portail → token téléporté au stage/position cible
  - MJ peut aussi traverser (hors Préparation), drag pour repositionner, bouton delete on hover
  - Dialog création : label obligatoire, sélecteur portail retour (arrive à sa position, sinon spawn point)
  - Visuel : carré sombre semi-transparent + icône blanche, z-index sous les modals
  - Migration : `AddStagePortals`
  - Backend complet : `POST|PUT|DELETE /api/map/stage/{id}/portals` + `POST .../traverse`
  - SignalR : `TokenMovedToStage(campaignId, sourceStageId, targetStageId, token)` — switch stage view automatique côté client si token sélectionné
  - `usePanZoom` : `fitView` + `centerOn` + `BASE_SCALE=0.2` (zoom confortable par défaut, caméra centrée sur token du joueur au chargement)
- [x] **Vision MJ/Joueur (Foundry-like)** — restriction POV, présence minimale, multi-token, fog POV sélectionné
  - MJ sans sélection = fog caché (vue globale) ; avec sélection = POV token
  - Joueur sans sélection = présence 1 cellule par token owned ; avec sélection = vision full
  - Tokens owned toujours cliquables même hors vision d'un autre token
  - Lumières tokens : glow CSS + fog clearing + animations (torch, pulse)
  - Tintes vision mode : darkvision (bleu-gris), blindsight (violet), truesight (doré)
  - Échap désélectionne le token actif
- [x] **Gestion joueurs campagne** — ajout/retrait/changement de rôle depuis les paramètres MJ
  - Profil utilisateur affiche l'ID copiable pour que le joueur le partage au MJ
- [x] **Tracker d'initiative / combat** — panel latéral, participants triés par initiative
  - Participants dans l'ordre d'initiative, tour actif mis en évidence (glow + couronne)
  - Bouton tour suivant MJ, retrait participant, start/end session
  - Portrait, barre de PV (MJ only), badge initiative par participant
  - Joueur : dialog rejoindre avec jet d20 automatique
  - Temps réel SignalR (CombatStarted/Ended/ParticipantAdded/Removed/TurnAdvanced)
  - Backend complet : CombatController + CombatService + CombatRepository + 3 migrations
  - Ajout batch MJ : dialog group_add → liste tokens du stage non-participants, checkboxes, d20 auto-rollé par token, relance individuelle, appels séquentiels /join
  - ⚠️ Manque : drag pour réordonner
- [x] **Statuts visuels sur les tokens** — conditions visuelles configurables par admin, appliquées MJ in-game
  - **Entité `ConditionDefinition`** — définitions gérées en DB, CRUD admin
    - `Key` (string unique, stable — utilisé par IGameSystem en Phase 5)
    - `Label` (string)
    - `IconMdi` (string — ex: "mdi-skull")
    - `Color` (hex)
    - `AnimationType` enum : `none / pulse / glow / shake / flash / rotate`
    - `AnimationSpeed` enum : `slow / normal / fast`
    - `ShowAura` bool — grand cercle coloré semi-transparent derrière le token
    - `AuraSize` enum : `small / medium / large`
  - **Entité `TokenCondition`** — jointure Token ↔ ConditionDefinition
    - `TokenId` FK, `ConditionDefinitionId` FK
    - `Source?` string (ex: "Boule de feu", "Manuel MJ")
    - `Duration?` int tours (null = permanent)
    - `AppliedAt`
  - Migration : `AddTokenConditions`
  - Admin CRUD : `GET|POST|PUT|DELETE /api/admin/conditions` — SuperAdmin/Admin only
  - Token endpoints : `POST /api/token/{id}/conditions`, `DELETE /api/token/{id}/conditions/{conditionId}`
  - `TokenDto` embarque `ICollection<TokenConditionDto>` (avec `ConditionDefinition` incluse)
  - SignalR : `ConditionAdded(stageId, tokenId, tokenConditionDto)` + `ConditionRemoved(stageId, tokenId, conditionId)`
  - **Visuels frontend (pure CSS/HTML, zéro Pixi.js)**
    - Aura : pseudo-element `::before` derrière le token, `border-radius: 50%`, blur coloré
    - Ring pulsant : `box-shadow` animé couleur condition
    - Badge icône : coin bas-gauche du token, max 4 empilés
    - Animations CSS `@keyframes` mappées sur `AnimationType` + `AnimationSpeed`
  - **Radial menu Foundry-style** sur clic droit token
    - MJ : tous tokens ; Joueur : owned seulement
    - Items en arc autour du token (CSS `transform: rotate + translate`)
    - Item "Conditions" → sub-panel liste conditions, actives surlignées, clic = toggle
    - Composant `TokenRadialMenu.vue`
  - ✅ Settings admin back : `GET|POST|PUT|DELETE /api/admin/conditions`
  - ✅ `conditionStore` Pinia — charge les définitions au boot
  - ✅ Settings admin front : onglet "Conditions" dans `/admin`, tableau CRUD, color picker natif, preview icône live, aura size conditionnelle
  - Duration non décrémentée pour l'instant (logique par tour → Phase 5 IGameSystem)
  - Foundation Phase 5 : `conditionKey` opaque côté backend → IGameSystem appelle les mêmes endpoints
- [x] **Pings / marqueurs** — hold 1s sur carte = signal visuel animé visible par tous en temps réel (SignalR éphémère, 2.5s, cercle 80px + nom expéditeur, au-dessus du fog)
- [x] **Nom de token masquable** — param `HideNameForPlayers` bool sur Character
  - MJ : nom toujours affiché
  - Joueurs : label masqué si activé (token anonyme)
  - Toggle dans CharacterConfigDialog onglet Général
- [ ] **Visibilité token via lumière** — quand vision activée, token qui émet de la lumière est visible pour les autres (même hors portée de vision)
  - Nouveau param `LightVisibilityRange` (float, en cellules) sur Character — distance à laquelle la lumière rend le token visible
  - Côté fog : un token allumé éclaircit autour de lui → autres tokens voient sa position
- [ ] **Fix ambiance couleur scène vs lumière token** — le layer de couleur ambiante (color/brightness/saturation) se superpose par-dessus la lumière CSS des tokens
  - Réordonner les layers ou appliquer l'ambiance via `mix-blend-mode` pour ne pas écraser les halos
- [x] **Templates de rencontres** — MJ prépare un groupe d'ennemis et spawne en 1 clic
  - Entités `EncounterTemplate` (campaignId, name) + `EncounterTemplateEntry` (characterId, offsetX, offsetY, count)
  - CRUD complet `GET|POST|PUT|DELETE /api/campaign/{id}/encounter-templates`
  - `POST .../spawn` → body `{ stageId, originX, originY }` → crée N tokens en formation autour du point cliqué
  - `Count` par entrée : N tokens du même personnage en sub-formation (40px d'écart)
  - `GameEncounterPanel.vue` — liste templates, dialog création/édition, bouton invoquer
  - Spawn UX : clic bouton → overlay crosshair → clic carte → tokens apparaissent (coords corrigées pan+zoom)
  - Store `EncounterStore` (Pinia) — CRUD + spawn
  - Formation automatique : grille radiale 80px par entrée, pas de config manuelle
  - Migration : `AddEncounterTemplates` + `AddEncounterTemplateEntryCount`
- ~~**Mode spectateur**~~ — abandonné

### Phase 2.5 — Inventaire générique & mini fiche de personnage
*Objectif : poser les bases de la fiche perso sans dépendre du système de jeu (Phase 5)*

> L'inventaire est **générique par conception** : aucun champ spécifique à D&D, DBZ, etc.
> Il fonctionnera quel que soit le système de jeu. Phase 5 enrichira les champs selon IGameSystem.

- [ ] **Entité `InventoryItem`** — lié à `Character`
  - `CharacterId` FK, `Name` (string), `Description?` (HTML/texte), `Quantity` (int, défaut 1)
  - `ImageMediaFileId?` FK → MediaFile (optionnel, pour afficher une image de l'objet)
  - `SourcePinId?` FK → MapPin (traçabilité : l'objet vient d'un pin récupéré)
  - `CreatedAt`
  - Migration : `AddInventory`
- [ ] **Backend inventaire**
  - `GET /api/character/{id}/inventory` — liste des items
  - `POST /api/character/{id}/inventory` — ajouter item (MJ ou owner du character)
  - `PUT /api/character/{id}/inventory/{itemId}` — modifier (quantité, description...)
  - `DELETE /api/character/{id}/inventory/{itemId}` — supprimer
  - `POST /api/character/{id}/inventory/{itemId}/give` — donner à un autre character (`{ targetCharacterId }`) — déplace l'item (ou crée une copie + supprime l'original)
  - Règle auth : MJ peut tout modifier ; joueur uniquement les characters dont il est owner
- [ ] **Fiche de personnage (squelette)** — `CharacterSheetDialog.vue`
  - Ouverture : double-clic sur un token
    - Joueur : uniquement ses tokens owned (`token.character.userId === currentUser.id`)
    - MJ : n'importe quel token
  - Onglets : **Infos** (nom, type, description, portrait) / **Inventaire** (liste items)
  - Onglet Inventaire : liste déroulante, bouton ajouter, modifier quantité inline, bouton donner (dialog cible)
  - Les données Phase 5 (stats, PV, compétences...) viendront se greffer comme onglets supplémentaires
- [ ] **Don d'objet entre joueurs en jeu**
  - Via fiche : bouton "Donner" sur un item → sélectionner un character cible (joueurs présents dans le stage)
  - SignalR : `InventoryItemGiven(fromCharacterId, toCharacterId, item)` → toast chez le destinataire

### Phase 3 — Richesse narrative (World) ✅ COMPLÈTE
*Objectif : faire de World une vraie plateforme de narration*

- [x] **World/DetailPage** — refonte complète
  - Header immersif (cover bg blur, titre Gloock, gradient overlay)
  - `q-tabs`/`q-tab-panels` : Lore / Chronologie / Personnages / Campagnes / Membres
- [x] **LoreArticle** — entité backend (titre, contenu HTML, isPublic, worldId, tags CSV, order, characterId?)
  - Card grid avec gradients déterministes, viewer full-screen, éditeur style livre TipTap
  - Filtrage isPublic côté backend selon ownership
- [x] **TimelineEvent** — entité backend (fictiveDate string, sortOrder, titre, description, isPublic, worldId)
  - Ligne verticale gauche, `q-expansion-item` par event, badge date gold
- [x] **Personnages du lore** — toggle `IsLore` sur Character, onglet Personnages dans DetailPage
  - Grille portraits, clic → dialog hero + articles lore filtrés par personnage
- [ ] Lien optionnel entre World (`parentWorldId`) pour les univers alternatifs/liés
- [ ] Page Personnages globale (tous mes persos, filtrables par type/campagne)

### Phase 4 — Moteur de carte avancé
*Objectif : table virtuelle à la Foundry VTT*

> ⚠️ Cette phase nécessite une migration du rendu de GameMapStage vers Pixi.js complet.
> Actuellement HTML/CSS + Pixi.js (FogOfWar uniquement). La migration doit être faite
> prudemment : FogOfWar est sensible et une tentative précédente avait cassé le fog.
> Stratégie : migrer couche par couche en gardant FogOfWar intact jusqu'en dernier.

- [ ] **Migration rendu carte → Pixi.js** — fond image, grille, overlays sur un seul canvas
- [ ] **Système de murs** — dessin de segments sur la carte, stockés en DB
  - Types : mur plein, mur invisible, porte (ouverte/fermée), fenêtre
  - Broadcast état porte en temps réel (SignalR)
- [ ] **Line-of-sight dynamique** — raycasting sur les murs, intégré au canvas Pixi.js
  - La vision des tokens est bloquée par les murs
  - Mise à jour temps réel au mouvement
- [ ] **Lumières manuelles** — sources placées sur la carte (torche, lanterne...)
  - Rayon, couleur, intensité, flickering optionnel
  - Interagit avec le line-of-sight

### Phase 5 — Systèmes de jeu & fiches de personnage
*Objectif : Noctaris devient agnostique au système de règles*

- [ ] **IGameSystem (pattern Strategy)** — interface backend, une classe par système
  - `DndGameSystem`, `DBZGameSystem`, `CoCGameSystem`, `HomebrewGameSystem`...
  - Chaque système définit : `CharacterSheetSchema`, `DiceFormulas`, `CombatRules`
  - Choix du système à la création de campagne
- [ ] **Fiche de personnage dynamique** — rendu du formulaire selon le schéma du système
  - Stats, compétences, PV, inventaire... selon le système
  - Données stockées en JSONB sur le Character
- [ ] **Dés liés au système** — formules selon le système (d20, percentile, pool de dés...)
- [ ] **Dés niveau 1** — `/r 2d6+3` dans le chat, résultat broadcasté à tous
- [ ] **Dés niveau 2** — cliquer sur un stat de la fiche lance automatiquement le bon jet
- [ ] **Dés niveau 3** — jet de dégâts soustrait automatiquement les PV de la cible
- [ ] **Combat lié au système** — règles d'initiative, ordre de tour, calcul PV selon le système
- [ ] **VFX combat sur canvas** — animations Pixi.js déclenchées par les actions (attaque, sort, dégâts)
  - Exemples : slash animé entre attaquant et cible, explosion pour un sort, éclair pour foudre
  - Déclenché via SignalR → visible par tous les joueurs en temps réel

### Phase 6 — Audio & ambiance
*Objectif : l'atmosphère sonore de la table*

> La propriété `volume` + ambiance existe déjà sur MapStage. C'est la bonne base.

- [ ] **Playlists de musique par stage** — musique qui change automatiquement en changeant de scène
- [ ] **Médiathèque audio** — upload de fichiers audio (mp3/ogg), organisés en dossiers (via MediaExplorer existant)
- [ ] **Soundboard MJ** — sons ponctuels déclenchés à la demande (bruit de porte, tonnerre...)
- [ ] **Streaming audio** — broadcast en temps réel aux joueurs connectés (via SignalR ou HLS)

### Phase 7 — Expérience de jeu avancée

- [ ] **Mesure de distance** — outil règle sur la carte, calcul en cases ou unités selon le système
- [ ] **Export/import de campagne**
- [ ] **Partage du brouillard de guerre** — MJ voit la vision fusionnée de tous les joueurs
- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)
- [ ] **Météo sur la carte** — overlay pluie/neige/brouillard visuel sur le canvas Pixi.js

---

## Features existantes — état actuel

| Feature | Statut |
|---------|--------|
| Auth JWT | ✅ complet |
| World CRUD | ✅ complet (UI incomplète) |
| Campaign CRUD | ✅ complet |
| Character CRUD | ✅ complet |
| CharacterType CRUD | ✅ complet (filtrage/organisation uniquement) |
| Map / MapStage CRUD | ✅ complet |
| Tokens (placement, drag, realtime) | ✅ complet |
| Rendu carte (HTML/CSS, pan/zoom) | ✅ complet |
| Brouillard de guerre (Pixi.js + persistance) | ✅ complet |
| Vision MJ/Joueur — restriction POV, présence minimale | ✅ complet |
| Fog MJ : invisible sans sélection, POV token sélectionné | ✅ complet |
| Multi-token joueur : présence tous + vision full sélectionné | ✅ complet |
| Lumières tokens (glow CSS + fog clearing + animations) | ✅ complet |
| Tintes vision mode (darkvision / blindsight / truesight) | ✅ complet (CSS simplifié) |
| Médias (upload, dossiers, thumbnails) | ✅ complet |
| SignalR temps réel | ✅ complet |
| Chat | ✅ complet (texte + dés + boutons rapides) |
| Gestion joueurs campagne (ajout/retrait/rôle) | ✅ complet |
| Profil utilisateur avec ID copiable (invitation MJ) | ✅ complet |
| Échap désélectionne token actif | ✅ complet |
| Combat / Initiative | ✅ complet (tracker initiative, tour, HP bar MJ, realtime, batch ajout MJ) |
| Journal de campagne | ✅ complet (TipTap, QDate, isPublic toggle, SignalR realtime, toast joueurs) |
| MapPins (épingles interactives sur carte) | ✅ complet (texte + image, UI redesign) |
| MjNote | ❌ abandonné — remplacé par MapPins |
| Timeline / Lore | ✅ complet (LoreArticle + TimelineEvent, CRUD, public/privé, card grid, viewer, éditeur TipTap) |
| Lore personnage (IsLore toggle → onglet Personnages → articles liés) | ✅ complet |
| Murs / Line-of-sight | 🚫 absent (Phase 4) |
| Système d'invitation | ✅ complet |
| Rôles SuperAdmin/Admin/Player | ✅ complet |
| Systèmes de jeu (IGameSystem pattern Strategy) | 🚫 absent |
| Fiches de personnage dynamiques | 🚫 absent |
| Audio / musique / soundboard | 🚫 absent |
| Statuts visuels sur tokens | ✅ complet — backend + visuels CSS + radial menu + UI admin settings |
| Nom token masquable (joueurs) | ✅ complet |
| Visibilité token via lumière (LightVisibilityRange) | 🔲 planifié |
| Fix ambiance couleur vs lumière token (layer ordering) | 🔲 planifié |
| Navigation carte joueurs (StageActivated, spawn point) | ✅ complet (broadcast + marqueur draggable, spawn auto non fait) |
| Portails inter-étage (StagePortal, boutons carte) | ✅ complet (CRUD + traverse + SignalR + auto-camera) |
| Inventaire générique (InventoryItem) | 🔲 planifié (Phase 2.5) |
| Fiche personnage squelette (double-clic token) | 🔲 planifié (Phase 2.5) |
| Don d'objet entre joueurs | 🔲 planifié (Phase 2.5) |
| MapPins — dossiers, recherche, drag, PDF | 🔲 planifié |
| MapPin récupérable → inventaire | 🔲 planifié |
| Chat — jet caché, fix chuchotement, suppression MJ | ✅ complet |
| Paramètres campagne génériques (front câblé) | ✅ complet |
| Fix vision token fantôme après suppression | ✅ complet |
| Pings / marqueurs carte | ✅ complet (hold 1s, cercle 80px animé, au-dessus fog, SignalR éphémère) |
| Templates de rencontres | ✅ complet (CRUD + spawn avec count, formation auto, overlay crosshair) |
| Mode spectateur | ❌ abandonné |
| États de campagne (Préparation/Active/Pause/Terminée) | ✅ complet |
| Messages privés MJ→joueur | ✅ complet (chuchotements, groupes SignalR user:{id}) |
| Historique des jets | ✅ complet (filtre front Tout/Jets/Messages) |
| VFX combat (Pixi.js) | 🚫 absent |
