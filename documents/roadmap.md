# Noctaris — Roadmap & Vision produit

> Document vivant. Dernière mise à jour : 22 déc. 2026 (nettoyage : ce qui est fait tient en une ligne ; retours de la deuxième session ; système générique, suite).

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
├── VestigiaGameSystem   ✅
├── LesCendresGameSystem ✅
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

## Fait (résumé)

Le détail de chaque chantier est dans `CLAUDE.md`, `features.md` et les plans de `documents/`.

- **Phases 1 à 6** — fait : socle (auth, invitations, rôles, déploiement), univers / lore / chronologie, canvas Pixi unifié, épingles / portails / don, systèmes de jeu (Simple JDR, Vestigia, Les Cendres), audio d'ambiance et playlist MJ.
- **Phase 7 (partie)** — fait : météo et vent, règle et dessin partagés, bouton main, grille CSS.
- **Murs, vision, lumières** — fait : pose aimantée, collision (marge 0,45), vision par raycasting, portes et fenêtres, sons de porte, cycle jour / nuit, lumières GPU.
- **Sécurité et dépendances (nov. 2026)** — fait : contrôle d'accès hub + REST, 403 au lieu de 401, 0 vulnérabilité en prod.
- **Refactor `GamePage` (nov. 2026)** — fait : 2 339 → ~1 040 lignes.
- **Audit UX de la partie F1–F14 (déc. 2026)** — fait.
- **Après l'audit (déc. 2026)** — fait : météo / jour-nuit communs aux niveaux, générateur de jeton, droits des médias, jetons coincés contre un mur, personnages partagés, types de personnage par compte, mur invisible = déplacements seulement.
- **Tests et CI** — fait : 5 suites d'intégration, e2e Playwright (dont la partie en version courte), CI verte.
- **« Le Seuil » hors partie (déc. 2026)** — fait : socle, son, ambiances, accueil, seuil d'entrée, toutes les pages, nettoyage.
- **« Le Seuil » en partie, lots 0 à 13 (déc. 2026)** — fait (sauf 5 bis, ci-dessous).
- **Compagnon mobile (17 déc. 2026)** — fait : joueur, MJ, finitions.
- **Retours de la première session (16-18 déc. 2026)** — fait : gels du MJ, mauvais niveau à l'ouverture, distance de visibilité de la torche, latence de la voix, bouton torche, météo plus belle, jour / nuit, Boss, nuages, toits (et leurs coins).
- **Lumières (17 déc. 2026)** — fait : animations refaites, vitesse / force, préréglages, couleurs collables, animation par lot.
- **Notes des joueurs (17 déc. 2026)** — fait.
- **Pings, curseurs en direct, voix et appuyer pour parler (18 déc. 2026)** — fait.
- **Systèmes de jeu v2, lots 1 à 5 (18-22 déc. 2026)** — fait : un dossier par système, fenêtre « Choisir le système », onglet Règles, système générique ; suite le 22 déc. : générique présélectionné à la création, fiche en médaillons + listes avec lignes ajoutées dans un groupe, éditeur plein écran avec aperçu, bonus par groupe (valeur, façon D&D, moitié, aucun), maximum des PV et jauges = base + caractéristique × facteur (+ ajustement par personnage), saisie possible dans une fiche ouverte depuis la configuration du personnage.
- **Bug connexion « erreur inconnue » (22 déc. 2026, prod)** — fait (`995847a`).
- **Petits correctifs** — fait : ordre du combat et dégâts / soins, statut de campagne côté serveur, système de jeu gardé à l'enregistrement, `Microsoft.Bcl.Cryptography` épinglé.

---

## À faire

### Retours de la deuxième session (notés le 22 déc. 2026)

Pistes à vérifier avant de corriger (analyse complète d'abord).

- [ ] **Escaliers absents sur la carte d'arrivée** (le plus gênant, souvent) — un jeton contrôlé (MJ ou joueur) prend un escalier (portail) ; sur le niveau suivant, les escaliers ne s'affichent pas, il faut recharger la page. Piste : portails du nouveau niveau pas rechargés (ni dans le snapshot ni par REST) après un changement de niveau par portail, ou chargés pour l'ancien niveau puis écrasés (`usePortalManagement`, `goToStage`, `StageSnapshot`).
- [ ] **Lumières perdues après un changement d'onglet** (vu une fois) — un joueur revient sur l'onglet : plus aucun effet de lumière et toute la carte visible comme un MJ. Piste : contexte WebGL perdu pendant que l'onglet était caché (`webglcontextlost`), couches Pixi (lumières, jour / nuit, brouillard) jamais recréées ; à reproduire en forçant la perte du contexte (`WEBGL_lose_context`).
- [ ] **Météo synchronisée non reçue sur un autre niveau** (vu une fois) — synchro météo de la carte active, joueurs sur un autre niveau que le MJ : la météo changée par le MJ ne change pas chez eux. Piste : `BroadcastLevelSynced` envoie `StageUpdated` au groupe du niveau et au `:gm` de la campagne ; vérifier que les niveaux recopiés partent bien à leur propre groupe et que le client applique la météo du niveau affiché (`onStageUpdated`, watch `weatherType`).

### Systèmes de jeu v2 et open source

Plan : `documents/feature-systemes-de-jeu-v2.md` (un lot à la fois) et `documents/open-source.md`.

- [ ] **5 bis. Traduction des fiches** (textes en dur des 3 fiches et des données des systèmes)
- [ ] **7. D&D 5e (SRD 5.2, CC-BY 4.0)**, puis Docker pour tous, anciens tests e2e, inscription libre (lots 8 à 10)
- [ ] **Lancement open source** (rien de publié : reste le nettoyage de l'historique au moment de publier) ; plus tard plateforme web, client lourd
- [ ] Autres systèmes (Call of Cthulhu, …)

### Tests

- [ ] **Réécrire les 16 anciens tests e2e qui ouvrent la partie** (`test.fixme` : `characters/`, `smoke.spec.ts`, interface d'avant « Le Seuil »)
- [ ] Porter les scripts de carte et de partie restants (`documents/feature-tests-e2e.md`)

### Traduction (⏸ en pause depuis nov. 2026)

Infra FR / EN faite, presque tous les composants passent par `t()` (`documents/guide-i18n.md`). Restes :

- [ ] Textes en dur dans `GamePage`, `CampaignSettingsDialog`, `LoreArticleEditor`, `MediaUploader`, `GameWeatherPanel`
- [ ] Fiches des systèmes (lot 5 bis), `GameDayNightPanel`, `TokenRadialMenu`, `WallSoundDialog`, `WardrobePanel`, `JoinCampaignPage`, `GameMobilePage`
- [ ] Messages du serveur hors `MessageTranslator`

### Jeu

- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)
- [ ] Option : « Créer un toit depuis cette pièce » (détection des pièces fermées par les murs)
- [ ] Plus tard si besoin : onglet Notes dans le rail

### Technique

- [ ] **Régénérer le mot de passe SMTP Mailgun** (resté dans l'historique git), puis `dotnet user-secrets set Smtp:Password <nouveau>` — à faire par l'utilisateur
- [ ] Réduction des 159 warnings nullable C#
- [ ] Nettoyage backend : `catch` qui remplacent l'exception d'origine (perte de la cause), `Guid == null` toujours faux
- [ ] Dépendances de build en retard de majeure (Vite, `@quasar/app-vite`, `@intlify/unplugin-vue-i18n`) ; `typescript-eslint` figé en 8.46.1 (faux positifs en 8.72)
