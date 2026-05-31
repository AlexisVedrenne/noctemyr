# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 31 mai 2026 (Phase 5 — systèmes de jeu ✅)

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
- [x] **CardCampaign — tags + badge public/privé** — badge `mdi-lock`/`mdi-earth` en haut à gauche de la cover ; chips tags en footer (CSV→split). `CardCampaign.vue`.
- [x] **Onglet Système — refonte + affichage gameSystemKey** — section "Paramètres de gameplay" retirée. Affichage read-only du système via `rulesetLabels` map. `CampaignSettingsDialog.vue`.
- [x] **Onglet Joueurs — permissions branchées + enforced** — `Campaign.SettingsJson` (JSONB), `PUT /api/campaign/{id}/settings`, save/load dialog. Guards frontend : `useCampaignPermissions` dans `useTokenInteraction`, `GameChatPanel`, `CharacterSheetDialog`. Guards backend : `ChatService` (403 `/r`/`/sr`), `CharacterService.UpdateSheet` (403 non-owner + permission).
- [x] **Onglet Combat — branché** — `engine.combat` persisté dans `SettingsJson`. `showHpToPlayers` lu dans `GameCombatPanel` (HP read-only pour joueurs si activé).
- [x] **Blocage actions joueurs hors-session** — overlays Preparation/Paused/Ended (non-MJ), `pointer-events: all`, guard dans `useTokenInteraction` + `onDoorClick`

#### Configuration joueur dans campagne
- [x] **Pronoms par joueur** — `CampaignUserRole.Pronouns`, endpoint `PUT /player/profile`, input dans settings onglet Joueurs
- [x] **Couleur par joueur** — `CampaignUserRole.Color`, color picker natif dans settings, nom chat colorisé, pings colorisés par joueur via `senderId` dans l'event SignalR
- [x] **Overlays état campagne** — Preparation (château), Paused (pause), Ended (drapeau) — bloquent toute interaction canvas côté joueurs

#### Déplacement des tokens
- [x] **Preview ghost lors du drag** — token reste en place, ghost violet au target, commit au `mouseup`, Escape annule. MJ bypass collision murs.
- [x] **Animation glissement fluide** — au drop et à la réception SignalR d'un `TokenUpdated`, tweener la position (tween natif Pixi.js) plutôt que téléportation instantanée.
- [x] **MJ bypass collision murs** — implémenté dans le guard ghost drag

#### Expérience joueur — sélection token
- [x] **Auto-sélection token propriétaire à la connexion** — `autoSelectPlayerToken` au mount + changement de scène. `handleSmartDeselect` re-sélectionne au lieu de vider.

#### Map Pin — transfert d'objet
- [x] **Transfert direct sur la carte** — quand un MapPin `isPickable` est dans l'inventaire d'un token et que le joueur veut le donner, remplacer la liste déroulante par un mode interactif : cliquer directement sur un token sur la carte pour lui transférer l'objet. Sortie du mode avec `Escape` ou clic hors d'un token.

---

### Phase 5 — Systèmes de jeu & fiches de personnage ✅ COMPLÈTE
*Objectif : Noctaris devient agnostique au système de règles*

- [x] **IGameSystem (pattern Strategy)** — interface backend, une classe par système
  - `DndGameSystem`, `DBZGameSystem`, `CoCGameSystem`, `HomebrewGameSystem`...
  - Chaque système définit : `CharacterSheetSchema`, `DiceFormulas`, `CombatRules`
  - Choix du système à la création de campagne
- [x] **Fiche de personnage dynamique** — rendu du formulaire selon le schéma du système
  - Stats, compétences, PV, inventaire... selon le système
  - Données stockées en JSONB sur le Character
- [x] **Dés liés au système** — formules selon le système (d20, percentile, pool de dés...)
- [x] **Dés niveau 1** — `/r 2d6+3` dans le chat, résultat broadcasté à tous
- [x] **Dés niveau 2** — cliquer sur un stat de la fiche lance automatiquement le bon jet
- [x] **Dés niveau 3** — jet de dégâts soustrait automatiquement les PV de la cible
- [x] **Combat lié au système** — règles d'initiative, ordre de tour, calcul PV selon le système
- [x] **VFX combat sur canvas** — animations Pixi.js déclenchées par les actions (attaque, sort, dégâts)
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
