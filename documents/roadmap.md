# Noctaris — Roadmap & Vision produit

> Document vivant. Dernière mise à jour : 2 juin 2026 (grille CSS overlay ✅, bugs météo + garde-robe en attente)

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
| **Walls** | Pose fluide click-drag, anchor indicator, clic droit cancel, snap grille, magnétisme, fenêtres dynamiques, fix earcut vision, collision sub-grid flush |
| **Features** | Templates rencontres + spawn crosshair, chat (dés/secret/chuchotements), combat tracker, journal TipTap, statuts visuels tokens + radial menu, paramètres campagne, drag & drop médias, fiche déplaçable (localStorage), bug portails (ReturnPortalId), son météo panel rapide, double-clic actor panel |

**Migrations appliquées (34) :** Init → … → AddWeatherWindAngle *(détail dans CLAUDE.md)*

---

## À faire

### Bug — Météo

- [ ] **Météo désactive le cycle jour/nuit** — `WeatherLayer` et `DayNightLayer` sont deux containers indépendants sur `app.stage` → pas de désactivation logique volontaire. Chercher un watcher ou une condition dans `GamePage.vue` / `PixiStage.vue` qui stoppe `DayNightLayer` quand la météo est active. Supprimer cette logique pour les faire coexister.

- [ ] **Météo via raccourci hors préparation non temps-réel joueurs** — `GameWeatherPanel` appelle `mapStore.patchStageWeather()` (mutation locale in-place) + `api.put('map/stage/{id}/weather')`. Le backend broadcast `WeatherChanged` via SignalR. Vérifier que :
  1. Le backend `UpdateWeather` broadcast bien `WeatherChanged` avec `stageId` correct
  2. Le handler SignalR frontend (`useGameRealtimeHandlers` ou `GamePage.vue`) capte `WeatherChanged` et met à jour le store + applique `WeatherLayer.setWeather()`
  3. Le watch sur `weatherType` dans `GamePage.vue` est un primitif (non réactif si mutation in-place) → migrer vers un watch profond ou utiliser `computed` sur les champs individuels

---

### Feature — Garde-robe (Token Wardrobe)

Permet au MJ (et à l'owner joueur) de changer l'apparence d'un token directement sur la carte, en piochant dans un dossier média configuré sur le personnage.

**Modèle de données :**
- `Character.WardrobeFolderId: Guid?` — dossier média source des variantes de skin
- Migration `AddWardrobeFolder`

**Backend :**
- `GET /api/character/{id}/wardrobe` — retourne les `MediaFile` du dossier `WardrobeFolderId` (images uniquement)
- `PUT /api/character/{id}/wardrobe/skin` — body `{ mediaFileId }` → met à jour `Character.TokenMediaFileId` + broadcast SignalR `CharacterUpdated`
- Pas d'entité dédiée : les variantes = les fichiers images du dossier média

**Frontend :**
- `CharacterConfigDialog.vue` onglet Apparence — ajouter un sélecteur de dossier (`MediaExplorer` en mode sélection dossier) pour `wardrobeFolderId`
- `TokenRadialMenu.vue` — ajouter item "Garde-robe" (icône `mdi-tshirt-crew`) visible MJ + owner joueur
- `WardrobePanel.vue` (nouveau composant) — grille de vignettes des images du dossier, image active surlignée, clic → `PUT /api/character/{id}/wardrobe/skin` → SignalR met à jour tous les clients
- `TokenSprite.ts` reçoit déjà la mise à jour via `CharacterUpdated` → re-render automatique

**Règles :**
- Si `WardrobeFolderId` null → item "Garde-robe" masqué dans le radial menu
- Seules les images (`mimeType.startsWith('image/')`) sont affichées
- MJ peut changer le skin de n'importe quel token ; joueur uniquement ses tokens owned

---

### Phase 7 — Expérience de jeu avancée (suite)

- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)

---

### Futur

- [ ] Systèmes de jeu additionnels (D&D 5e, Call of Cthulhu, …)
- [ ] Drag réordonner participants combat + UI appliquer dégâts/soins
- [ ] Vérification statut Campaign dans le Hub SignalR avant d'accepter les actions joueurs
- [ ] Réduction des 130 warnings nullable C#
