# Noctaris — Roadmap & Vision produit

> Document vivant. Dernière mise à jour : 2 juin 2026 (garde-robe ✅, cross-fade skin ✅)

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
├── SimpleJdrGameSystem  ✅
├── DndGameSystem        (futur)
└── ...
Chaque système définit : characterSheetSchema, diceFormulas, combatRules

World
├── Timeline → TimelineEvent
├── Lore → LoreArticle
├── Members → CampaignUserRole
└── Campaigns
    ├── gameSystemKey → IGameSystem
    ├── Maps → MapStages → Tokens
    ├── Characters (SheetData JSONB)
    ├── ChatMessages
    └── JournalEntries
```

---

## Terminé — Phases complètes

| Phase | Contenu |
|-------|---------|
| **1 — Stabilisation** | Auth JWT, CRUD complet, reset mdp (Mailgun), invitations, rôles (SuperAdmin/Admin/Player), bootstrap, déploiement Debian |
| **3 — World/Lore** | World detail page, LoreArticle, TimelineEvent, WorldCharacters (IsLore), articles liés aux personnages |
| **4 — Migration Pixi** | Canvas unifié Pixi.js 8 : BackgroundLayer, TokenLayer, LightLayer, FogLayer, WallLayer, DayNightLayer, PinLayer, VFXLayer |
| **4.5** | MapPin pickable, portails, spawn system, give mode |
| **4.6** | Toggle lumières MJ, ratio token realtime, guard 403 suppression tokens, pin invisible joueur, journal privé joueur, couleurs chat, overlay pause transparent, Fullscreen |
| **5 — Game Systems** | `IGameSystem` + `GameSystemRegistry`, Simple JDR complet (4 stats, dérivées, armes, armures, sorts, techniques, formules dés, fiche Vue) |
| **6 — Audio** | Ambiance par stage (fichier + YouTube, boucle), Playlist MJ (CRUD + broadcast SignalR), mix volume local |
| **7 (partiel)** | Météo (pluie/neige/brouillard/vent + compass direction), mesure de distance partagée SignalR, dessin éphémère freehand SignalR, bouton main (reset outils) |
| **Grille CSS** | Toggle `ShowGrid` sur `Map` (migration `AddShowGrid`). Grille rendue via overlay CSS dans `PixiStage.vue` (linear-gradient, z-index 20, clippée aux dimensions carte, réactive pan/zoom) — remplace le rendu Pixi invisible. |
| **WeatherChanged SignalR** | `WeatherChanged` broadcast côté serveur mais jamais capté côté clients. Fix : `windAngle` ajouté au broadcast backend (4 fichiers C#), `onWeatherChanged` ajouté dans `Handlers` + `realtime.ts`, handler dans `useGameRealtimeHandlers` patche le store (`weatherType/intensity/windAngle/soundEnabled/soundVolume`). Audio et Pixi réactifs via watchers existants sur `currentStage`. |
| **Walls** | Pose fluide click-drag, anchor indicator, clic droit cancel, snap grille, magnétisme, fenêtres dynamiques, fix earcut vision, collision sub-grid flush |
| **Garde-robe** | `Character.WardrobeFolderId: Guid?` (migration `AddWardrobeFolder`). `GET /api/character/{id}/wardrobe` retourne images du dossier. `PUT /api/character/{id}/wardrobe/skin` met à jour `TokenMediaFileId` + broadcast `CharacterUpdated`. `WardrobePanel.vue` — grille vignettes, skin actif surligné. Radial menu : item `mdi-tshirt-crew` visible si `wardrobeFolderId` non null. `CharacterConfigDialog` onglet Apparence : sélecteur dossier (arbre aplati). Cross-fade Pixi 280ms ease-in-out quad sur changement de texture. |
| **Features** | Templates rencontres + spawn crosshair, chat (dés/secret/chuchotements), combat tracker, journal TipTap, statuts visuels tokens + radial menu, paramètres campagne, drag & drop médias, fiche déplaçable (localStorage), bug portails (ReturnPortalId), son météo panel rapide, double-clic actor panel |

**Migrations appliquées (35) :** Init → … → AddShowGrid *(détail dans CLAUDE.md)*
**Migration en attente :** `AddWardrobeFolder` — lancer `dotnet ef migrations add AddWardrobeFolder && dotnet ef database update`

---

## À faire

---

### Feature Responsive ⚡ PRIORITÉ

- [ ] Rendre l'ensemble du site entièrement responsive
- [ ] **Exception :** `GamePage` exclue (VTT desktop uniquement)

---

### Feature Walls ⚡ PRIORITÉ

- [ ] **Collision trop large** — token bloqué dès qu'une case intersecte le mur ; le token doit pouvoir se coller visuellement au trait du mur. Réduire la marge de collision pour coller à la limite visuelle réelle.
- [ ] **Vision porte en temps réel** — actuellement le recalcul vision/fog ne se déclenche qu'au déplacement du token. Ouvrir/fermer une porte doit déclencher immédiatement le recalcul fog of war et vision pour tous les tokens du stage.

---

### Phase 7 — Expérience de jeu avancée (suite)

- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)

---

### Futur

- [ ] Systèmes de jeu additionnels (D&D 5e, Call of Cthulhu, …)
- [ ] Drag réordonner participants combat + UI appliquer dégâts/soins
- [ ] Vérification statut Campaign dans le Hub SignalR avant d'accepter les actions joueurs
- [ ] Réduction des 130 warnings nullable C#
