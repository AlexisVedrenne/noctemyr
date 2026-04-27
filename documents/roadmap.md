# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 22 avril 2026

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
- [ ] **Journal de campagne** — redesign : recaps post-session, hors game panel (modal settings campagne)
  - `isPublic` toggle MJ + broadcast SignalR → toast joueurs
  - Preview markdown inline, groupé par sessionDate
  - Joueurs voient entrées publiques
- [x] **MapPins (épingles interactives)** — éléments posés sur la carte (texte riche TipTap ou image MediaFile)
  - `IsClickable` + `TriggerOnApproach` + `TriggerMaxCount` (combinables)
  - Détection proximité frontend + `MapPinTriggerLog` par joueur
  - Toggle visibilité par pin (broadcast SignalR)
  - Remplace `MjNote` (supprimée) + `GameJournalPanel` → `GamePinsPanel`
  - Upload d'image via MediaFile
  - UI redesign thème chaud (avril 2026)
  - Voir `documents/feature-map-pins.md`
- [x] **États de campagne** — champ `status` sur Campaign, transitions libres MJ-only, broadcast SignalR
  - Dropdown statut dans toolbar GamePage (Préparation / En cours / En pause / Terminée)
  - Badge statut sur CardCampaign
  - Overlay pause visible côté joueurs
- ~~**Notes de préparation MJ**~~ — abandonné, remplacé par MapPins
- [x] **GameActorsPanel** — compléter l'UI de gestion des personnages en jeu
- [x] **GameScenesPanel** — compléter l'UI de navigation entre cartes/stages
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
  - ⚠️ Manque : drag pour réordonner, clic pour appliquer dégâts/soins depuis le panel
- [ ] **Statuts visuels sur les tokens** — icônes de conditions (empoisonné, endormi...), broadcast SignalR
- [ ] **Pings / marqueurs** — clic carte = signal visuel animé visible par tous en temps réel
- [ ] **Templates de rencontres** — MJ prépare un groupe d'ennemis et spawne en 1 clic
- [ ] **Mode spectateur** — rejoindre une session en lecture seule (sans token, sans actions)

### Phase 3 — Richesse narrative (World)
*Objectif : faire de World une vraie plateforme de narration*

- [ ] **World/DetailPage** — refonte complète
  - Timeline interactive (axe chronologique, events publics/privés)
  - Lore (articles markdown, tags, visibilité par rôle)
  - Campagnes organisées comme "périodes" sur la timeline
  - Membres avec leurs rôles
- [ ] **LoreArticle** — entité backend (titre, contenu, isPublic, worldId, tags)
- [ ] **TimelineEvent** — entité backend (dateFictive, titre, description, isPublic, worldId)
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
| Combat / Initiative | ✅ complet (tracker initiative, tour, HP bar MJ, realtime) — drag + HP edit manquants |
| Journal de campagne | 🔄 redesign — à déplacer dans settings campagne, enrichir |
| MapPins (épingles interactives sur carte) | ✅ complet (texte + image, UI redesign) |
| MjNote | ❌ abandonné — remplacé par MapPins |
| Timeline / Lore | 🚫 absent |
| Lore personnage (bio joueur → lore monde) | 🚫 absent |
| Murs / Line-of-sight | 🚫 absent (Phase 4) |
| Système d'invitation | ✅ complet |
| Rôles SuperAdmin/Admin/Player | ✅ complet |
| Systèmes de jeu (IGameSystem pattern Strategy) | 🚫 absent |
| Fiches de personnage dynamiques | 🚫 absent |
| Audio / musique / soundboard | 🚫 absent |
| Statuts visuels sur tokens | 🚫 absent |
| Pings / marqueurs carte | 🚫 absent |
| Templates de rencontres | 🚫 absent |
| Mode spectateur | 🚫 absent |
| États de campagne (Préparation/Active/Pause/Terminée) | ✅ complet |
| Messages privés MJ→joueur | ✅ complet (chuchotements, groupes SignalR user:{id}) |
| Historique des jets | ✅ complet (filtre front Tout/Jets/Messages) |
| VFX combat (Pixi.js) | 🚫 absent |
