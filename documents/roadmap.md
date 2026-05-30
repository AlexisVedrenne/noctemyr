# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 30 mai 2026 (ajout Phase 4.5 — Correctifs & UX joueur)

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

## Roadmap active

### Phase 4.5 — Correctifs & Améliorations UX joueur
*Objectif : stabiliser l'expérience joueur sur la table virtuelle avant Phase 5*

#### Campagne — paramètres génériques
- [ ] **Affichage paramètres campagne côté front** — `CampaignSettingsDialog` édite déjà `tags/isPublic/coverId`, mais les valeurs ne sont pas exploitées visuellement (tags affichés, cover sur header, badge public/privé)
- [ ] **Blocage actions joueurs hors-session** — quand `campaign.status !== Active`, désactiver côté front : déplacement tokens, jets de dés, toute interaction canvas. Vérification aussi côté hub SignalR (Hub ne vérifie pas encore le statut).

#### Configuration joueur dans campagne
- [ ] **Pronoms par joueur** — nouveau champ `CampaignUserRole.Pronouns` (string libre, ex: "Il/Lui", "Elle/La", "Iel/Iel"). Affiché dans l'onglet joueur des settings campagne + visible dans les panneaux jeu (actors panel, chat).
- [ ] **Couleur par joueur** — nouveau champ `CampaignUserRole.Color` (hex). Utilisée pour :
  - Colorer le nom de l'expéditeur dans le chat
  - Couleur des pings carte de ce joueur (remplace la couleur fixe)
  - Potentiellement : highlight token owned par ce joueur
- [ ] **Overlays état campagne** — états déjà en DB, overlays front à implémenter :
  - `Active` → jeu normal, pas d'overlay
  - `Preparation` → overlay plein écran : *"La campagne est en cours de préparation, merci de patienter."* (bloque toute interaction)
  - `Paused` → overlay : *"Session en pause"* (interactions désactivées)
  - `Ended` → overlay : *"La session est terminée"* (même comportement que pause)

#### Déplacement des tokens
- [ ] **Preview ghost lors du drag** — pendant le drag, afficher une version semi-transparente (ghost) du token à la position cible. Le token d'origine reste en place. Validation au `mouseup` / `pointerup`. Annulation si `Escape` pendant le drag.
- [ ] **Animation glissement fluide** — au drop et à la réception SignalR d'un `TokenUpdated`, tweener la position (`gsap` ou tween natif Pixi.js) plutôt que téléportation instantanée.
- [ ] **MJ bypass collision murs** — les tokens déplacés par le MJ ignorent la collision murale. La vérification `blocksVision` / collision ne s'applique qu'aux joueurs.
- [ ] **Joueurs : collision murs reste active** — comportement actuel à conserver et vérifier pour les joueurs.

#### Expérience joueur — sélection token
- [ ] **Auto-sélection token propriétaire à la connexion** — à la connexion du joueur sur une scène active, sélectionner automatiquement son premier token owned. Empêcher la désélection totale (si le joueur tente de désélectionner tous ses tokens, re-sélectionner le premier).
- [ ] **FOV restreint sans sélection** — alternative : si aucun token sélectionné, le joueur ne voit que la zone visible par l'ensemble de ses tokens propriétaires (fusion des polygones de vision), pas toute la carte.

#### Map Pin — transfert d'objet
- [ ] **Transfert direct sur la carte** — quand un MapPin `isPickable` est dans l'inventaire d'un token et que le joueur veut le donner, remplacer la liste déroulante par un mode interactif : cliquer directement sur un token sur la carte pour lui transférer l'objet. Sortie du mode avec `Escape` ou clic hors d'un token.

---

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
