# Refactor — découpage de `GamePage.vue`

> Démarré le 2026-11-15. Fichier de départ : 2 339 lignes (template ~590, script ~1 320, styles ~430).
> Objectif : GamePage ≈ 500–600 lignes, réduit à la **composition** des pièces + l'**ordre d'initialisation**.
>
> **Terminé le 2026-11-16 — 2 339 → 1 036 lignes** (template ~350, script ~600, styles ~80). Le script ne contient plus que l'appel ordonné des composables et quelques petits handlers d'UI ; le reste du volume vient des props de `PixiStage` / `PortalLayer` et des dialogs. 14 commits, chacun validé par tsc + lint + build + test navigateur (74 vérifications à la fin).

## Règles du chantier

1. **Déplacement à l'identique** — aucun correctif ni amélioration mélangé au déplacement. Tout bug repéré va dans la section « Bugs repérés ».
2. **1 étape = 1 domaine = 1 commit** — revert / bisect faciles.
3. **Après chaque étape** : `vue-tsc --noEmit`, `npm run lint`, `npm run build`, puis la checklist navigateur du domaine (MJ + joueur).
4. **Du moins risqué au plus risqué** — routage souris et init en dernier.

## Pièges à préserver (comportement existant, ne pas modifier)

| Piège | Pourquoi |
|-------|----------|
| **Ordre d'enregistrement `realtime.setHandlers`** | Les handlers sont fusionnés, le **dernier enregistré gagne**. Les handlers journal sont déclarés 3 fois (`useRealtimeJournal`, `useRealtimeCampaign`, `useGameRealtimeHandlers`) — c'est `setupHandlers()` (dans `onMounted`) qui gagne. Déplacer un appel peut changer le comportement en silence. |
| **`setupHandlers()` avant `realtime.start()`** | Sinon le joueur rate son propre `UserConnected`. |
| **Watchers audio sur primitives** | `[id, ambientAudioFileId, ambientAudioYoutubeUrl]` pour l'ambiance, `id` pour la météo, `weatherType` pour les changements en cours de scène. Jamais `map.currentStage` entier (bug coupures audio). |
| **Watch `currentStage.id` → localStorage créé après la restauration de scène joueur** | Sinon il écrase la scène sauvegardée. |
| **`setSuppressNextClick(true)` au mousedown en mode mur** | Sinon `click` rappelle `onWallClick` → mini-murs parasites. |
| **Priorité du routage souris** | clic droit (pan) → dessin → règle → mur (select / Ctrl+draw) → épingle (MJ) → token → ping + pan. |
| **Mur : rendu direct pendant le drag** | `setWallsDirect` sans réactivité, store mis à jour une seule fois au mouseup (évite recalcul fog/lumières à chaque frame). |

## Étapes

| # | Extraction | Contenu | Risque | Statut |
|---|-----------|---------|--------|--------|
| 0 | Référence | Environnement de test (backend + base jetable + front dev), checklist de référence passée sur le code actuel | — | ✅ 39/39 (×2) |
| 1 | `GameRulerOverlay.vue` | Overlay SVG : règle locale, règles distantes, tracés | faible | ✅ `4403d12` |
| 2 | `GameStatusOverlays.vue` | Overlays préparation / pause / fin, spawn, mode don | faible | ✅ `12ab360` |
| 3 | `GameFloatingChat.vue` | Chat flottant + popup dés (`useCustomDice` dedans) | faible | ✅ `f8b5d8c` |
| 4 | `useChatToasts` | Toasts + handler `onMessageCreated` | moyen | ✅ `78688bd` |
| 5 | `useCampaignStatus` | Statut, couleur, libellé, `changeStatus` | faible | ✅ `d58f16c` |
| 6 | `GameCombatOverlays.vue` + `useCombatView` | Overlays combat, cible, fiche auto au tour | moyen | ✅ `dcd01a9` (composable nommé `useSelectedTokenSheet`) |
| 7 | `GameDoorButtons.vue` | Boutons porte/fenêtre + filtre visibilité par vision | moyen | ✅ `d711a56` |
| 8 | `GameLightMarkers.vue` + `useLightPlacement` | Marqueurs, drag, éditeur lumière | moyen | ✅ `0494c6f` |
| 9 | `useSpeakingIndicators` | Rings de parole + micro | faible | ✅ `652278f` |
| 10 | `useGameAudio` | Ambiance, météo, playlist, auto-advance | **élevé** | ✅ `d6a63f4` |
| 11 | `useRuler` | Règle locale + envoi throttlé + exclusion dessin | moyen | ✅ `cf99d90` |
| 12 | `useStageLifecycle` | Chargement, switch de scène, snapshot, auto-sélection | **élevé** | ✅ `b544107` |
| 13 | `useMapInputRouter` | pointer down/move/up, click, dblclick, contextmenu, drag mur | **élevé** | ✅ `1b7306e` |
| 14 | Init / teardown | `onMounted` / `onBeforeUnmount` lisibles, ordre inchangé et commenté | **élevé** | ✅ `a2d158c` |

## Test navigateur automatisé

Script Playwright (Chrome headless, deux sessions MJ + joueur) : setup via l'API sur base vide, puis 64 vérifications (39 au départ, étendues à chaque étape) (chargement, zoom, portes/fenêtres/verrou, lumières, règle locale + distante, dessin, ping, drag token joueur, chat + toast + dés, combat + couronne, menu radial, overlays de statut, changement de scène, restauration joueur au rechargement, spawn de rencontre, mode don, popup de dés, menu de statut, fiche auto en combat, éditeur et pose de lumière, parole simulée, audio instrumenté (play/pause), aucune nouvelle erreur console/HTTP).
Erreurs connues de la référence (tolérées) : `401 POST /auth/token` sur la page de login, `403 encounter-templates` côté joueur.

## Checklist navigateur (MJ + joueur, deux sessions)

**Base (après chaque étape)**
- [ ] La page de jeu charge, carte + tokens visibles, aucun erreur console nouvelle
- [ ] Pan (clic droit), zoom (molette + boutons)
- [ ] Joueur : sélection auto de son token, déplacement à la souris, caméra suit

**Par domaine**
- [ ] Règle : tracé local + affichage chez l'autre (pointillé + nom), effacement au relâchement
- [ ] Dessin : tracé visible chez l'autre, fondu
- [ ] Ping : maintien 1 s → cercle + nom chez l'autre
- [ ] Statut campagne : changement MJ → overlays joueur (préparation / pause / fin)
- [ ] Chat : message, `/r 1d20`, toast quand le chat est fermé, popup dés personnalisés
- [ ] Combat : démarrage, couronne sur le token actif, cible, fiche auto au tour
- [ ] Portes/fenêtres : ouverture joueur, verrou MJ (clic droit), son, double-clic préparation → dialog son
- [ ] Lumières : pose, drag, double-clic éditer, clic droit on/off, masquer icônes
- [ ] Parole : micro → ring sur le token
- [ ] Audio : ambiance au chargement, pas de coupure sur changement jour/nuit ou brouillard, météo, playlist + enchaînement
- [ ] Scène : changement de scène MJ → overlay chargement, snapshot, recadrage ; joueur restauré sur la scène de son token au rechargement
- [ ] Murs : pose Ctrl+clic, drag Ctrl, sélection + déplacement + suppression, pas de mini-murs
- [ ] Épingles : pose, drag MJ, clic joueur, approche
- [ ] Menu radial : conditions, garde-robe, suppression MJ
- [ ] Spawn rencontre, mode don d'objet, portails (pose, traversée)

## Structure finale

| Pièce | Rôle |
|-------|------|
| `GameRulerOverlay.vue` | SVG règle locale / distantes / tracés |
| `GameStatusOverlays.vue` | Overlays spawn, don, préparation / pause / fin |
| `GameFloatingChat.vue` | Chat flottant + popup dés |
| `GameCombatOverlays.vue` | Cadres + couronne des participants au combat |
| `GameDoorButtons.vue` | Boutons porte / fenêtre (filtre vision) |
| `GameLightMarkers.vue` | Marqueurs de lumière MJ (drag, on/off) |
| `useChatToasts` | Toasts + handler `onMessageCreated` |
| `useCampaignStatus` | Statut campagne, couleur, libellé |
| `useSelectedTokenSheet` | Token sélectionné, fiche, tour + cible de combat |
| `useLightPlacement` | Mode pose + état de l'éditeur de lumière |
| `useSpeakingIndicators` | Parole + micro |
| `useGameAudio` | Ambiance, météo, playlist (watchers sur primitives) |
| `useRuler` | Règle + dessin + exclusion mutuelle |
| `useStageLifecycle` | Chargement, switch de scène, snapshot, auto-sélection |
| `useMapInputRouter` | Routage souris (priorités documentées) |

**Règle pour la suite** : dans `GamePage.vue`, l'**ordre des appels de composables est significatif** (watchers et `realtime.setHandlers` sont enregistrés à l'appel). Ne pas réordonner sans relire la section « Pièges ».

## Deuxième découpage (23 déc. 2026, limite de 400 lignes)

La page était remontée à 1 459 lignes. Elle en fait 136 : balisage et appels ont été déplacés tels quels.

| Pièce | Rôle |
|-------|------|
| `composables/game/page/useGamePage` | Tout l'état de la page. **C'est ici que l'ordre des appels compte maintenant.** |
| `useGameSession` | Rôle, statut de la campagne, mode « Préparer », vue compagnon |
| `useStageDisplay`, `useTimeOfDay` | Ce que la carte montre du niveau : taille, lumière, brouillard, portails, heure |
| `useMapCamera` | Zoom, centrage, partie visible de la carte |
| `useMapTools` | Outils : pings, curseurs, rencontres, portails, murs, toits, règle, dessin, lumières |
| `useTokenMenus` | Menu radial et garde-robe |
| `useGameEntry` | Ouverture de la partie, reprise après une coupure |
| `useGameSubscriptions`, `useHudActions`, `useGameDialogs`, `useFullscreen`, `usePixiRecovery` | Temps réel, raccourcis, fenêtres, plein écran, contexte WebGL perdu |
| `gamePageContext` | `provideGamePage` / `injectGamePage` : les sections lisent l'état sans longue liste de props |
| `components/game/page/` | `GameMapLayers`, `GameHud`, `GameNotices`, `GameWindows` |

Preuve : 89 enregistrements (watchers, hooks, abonnements) dans le même ordre qu'avant ; structure et styles identiques dans 54 états (MJ et joueur).

Bugs trouvés et corrigés à cette occasion :
- **Une carte Pixi de plus à chaque passage « Préparer » ↔ « Jouer »** : la clé `0` de `PixiStage` se confondait avec celle que Vue donne à un `v-if` voisin. Clé préfixée.
- **Curseur « main » avec la règle** quand la souris quittait la carte puis revenait (`usePanZoom` écrasait le curseur de l'outil).

## Bugs repérés pendant le refactor — ✅ corrigés (2026-11-16)

- **Handlers journal déclarés 3 fois** → une seule version gardée (`useRealtimeJournal` : filtre campagne, transitions public/privé, notification MJ « maintenant public » qui n'était jamais déclenchée). Retirés de `useGameRealtimeHandlers` et `useRealtimeCampaign`.
- **Boutons porte/fenêtre invisibles pour le MJ en Préparation** → le double-clic « dialog son » et la classe `door-btn--prep` sont de nouveau atteignables (le filtre datait d'avant l'ajout du mode préparation, `92743ac` vs `bf71396`).
- **Templates de rencontre chargés pour les joueurs (403)** → chargés seulement pour le MJ.
- **Refus de permission en 401 dans `CampaignService`** (8 cas) → 403. Le front déconnecte l'utilisateur sur 401 (« session expirée »), donc un simple refus le renvoyait au login.
- Code mort `selectedTokenCanEdit` supprimé ; indentation `:viewerTokens` corrigée (étape 14).

Tests ajoutés : portes en préparation + dialog son, journal temps réel côté joueur + notification MJ, aucune erreur HTTP tolérée hors `/auth/token` (navigateur, 80/80) ; refus en 403 (API, 98/98). Les nouveaux tests navigateur échouent sur le code d'avant correctif.
