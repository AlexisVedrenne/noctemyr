# Noctaris — Roadmap & Vision produit

> Document vivant. Mis à jour au fil des sessions.  
> Dernière mise à jour : 31 mai 2026 (Phase 4.6 — correctifs & stabilisation)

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

### Phase 4.6 — Correctifs & Stabilisation ✅ COMPLÈTE

#### Lumières
- [x] **Option Afficher/Masquer lumières (MJ)** — toggle dans `GameToolDock` (sous-menu lumières). Icône invisible, source lumineuse reste active.

#### Tokens
- [x] **Ratio token — mise à jour temps réel** — `TokenSprite.ts` resize `imageSprite` si URL inchangée.
- [x] **Joueurs ne peuvent pas supprimer de tokens** — guard 403 backend (`TokenService.DeleteToken` vérifie rôle GameMaster via `CampaignRepository`).

#### Map Pin
- [x] **Pin masquée invisible côté joueur** — `PinLayer.ts` : skip `!isMJ && !pin.isVisibleToPlayers`.

#### Journal
- [x] **Journal privé invisible côté joueur** — `useRealtimeJournal.ts` filtre SignalR selon `isPublic` + `isMJ`.
- [x] **Journaux publics — ouverture** — entrée devenue publique via SignalR → `addEntry` si absente du store joueur.

#### Chat
- [x] **Couleurs personnalisées joueurs dans le chat** — `ChatMessageDto` expose `SenderUserId` (mappé depuis `UserId`) ; `senderColor()` fallback sur `senderUserId` si pas de character owner.

#### Paramètres de campagne
- [x] **Mise à jour dynamique sans rechargement** — `CampaignService.UpdateSettings` broadcast `CampaignSettingsChanged` SignalR ; handler frontend met à jour `currentCampaign.settingsJson`.
- [x] **Statut Pause sans overlay noir** — overlay pause = `background: transparent`, interactions bloquées sans fond noir.

#### Toolbar
- [x] **Bouton Fullscreen** — `toggleFullscreen()` → `document.requestFullscreen()` / `exitFullscreen()`.

---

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
