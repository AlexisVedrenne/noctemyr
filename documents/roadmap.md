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

## Roadmap par phase

### Phase 1 ✅ COMPLÈTE
*Bugs UI, nettoyage technique, gestion comptes, reset mdp, invitations, rôles SuperAdmin/Admin/Player, déploiement Debian.*

### Phase 2 — Finir le loop de base
*Objectif : une session de JDR jouable de bout en bout*

- [x] **Chat en jeu** — texte, dés `/r`, chuchotements, jet caché `/sr`, suppression MJ, filtre jets
- [x] **Journal de campagne** — TipTap, groupé par mois, isPublic toggle, SignalR realtime
- [x] **MapPins (épingles interactives)** — texte riche TipTap ou image MediaFile, visibilité toggle, SignalR
- [ ] **MapPins — améliorations**
  - Organisation en dossiers en cascade dans `GamePinsPanel`
  - Recherche fonctionnelle dans le panel (filtre par titre/contenu)
  - Déplacement par glissé-déposer des épingles existantes sur la carte
  - Support PDF : upload via MediaFile, viewer inline dans le viewer d'épingle
- [ ] **MapPin récupérable → inventaire** — `IsPickable` bool sur MapPin
  - Bouton "Récupérer" → crée un `InventoryItem` lié au Character owner du token
  - Param `DisappearOnPick` optionnel
  - Voir section Inventaire (Phase 2.5)
- [x] **États de campagne** — Préparation / En cours / En pause / Terminée, broadcast SignalR
- [x] **Paramètres génériques de campagne** — nom, cover, tags, isPublic ⚠️ persistés uniquement, pas d'effet gameplay
- [x] **Fix vision token fantôme après suppression**
- [x] **GameActorsPanel**
- [x] **GameScenesPanel**
- [x] **Navigation carte joueurs** — StageActivated, spawn point draggable MJ ⚠️ spawn auto non implémenté
- [x] **Portails inter-étage** — StagePortal CRUD + traverse + SignalR + auto-camera
- [x] **Vision MJ/Joueur** — POV, présence minimale, multi-token, fog, tintes darkvision/blindsight/truesight
- [x] **Gestion joueurs campagne** — ajout/retrait/rôle depuis settings MJ
- [x] **Tracker d'initiative / combat** — initiative, tour, HP bar MJ, batch ajout, SignalR ⚠️ drag réordonner abandonné
- [x] **Statuts visuels sur les tokens** — ConditionDefinition CRUD admin, TokenCondition, visuels CSS, radial menu
- [x] **Pings / marqueurs** — hold 1s, cercle animé, SignalR éphémère
- [x] **Nom de token masquable** — `HideNameForPlayers` sur Character
- [x] **Visibilité token via lumière** — `LightVisibilityRange` (cellules), fog + CSS glow filtrés sur visibleTokenIds
- [ ] **Fix ambiance couleur scène vs lumière token** — `mix-blend-mode` pour ne pas écraser les halos CSS des tokens
- [x] **Templates de rencontres** — EncounterTemplate CRUD + spawn formation + overlay crosshair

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
  - `POST /api/character/{id}/inventory/{itemId}/give` — donner à un autre character (`{ targetCharacterId }`)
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

### Phase 3 — Richesse narrative (World) ✅ COMPLÈTE (sauf)
*Objectif : faire de World une vraie plateforme de narration*

- [x] **World/DetailPage** — header immersif, onglets Lore / Chronologie / Personnages / Campagnes / Membres
- [x] **LoreArticle** — card grid, viewer full-screen, éditeur TipTap, filtrage isPublic
- [x] **TimelineEvent** — ligne verticale, expansion-item, badge date gold
- [x] **Personnages du lore** — toggle `IsLore`, grille portraits, dialog hero + articles liés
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
