# Noctemyr — Roadmap & Vision produit

> Document vivant. Dernière mise à jour : 22 déc. 2026 (nettoyage : ce qui est fait tient en une ligne ; retours de la deuxième session ; système générique, suite).

---

## Vision globale

Noctemyr est un **outil de JDR complet** combinant deux axes :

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
- **« Le Seuil » en partie, lots 0 à 13 (déc. 2026)** — fait.
- **Compagnon mobile (17 déc. 2026)** — fait : joueur, MJ, finitions.
- **Retours de la première session (16-18 déc. 2026)** — fait : gels du MJ, mauvais niveau à l'ouverture, distance de visibilité de la torche, latence de la voix, bouton torche, météo plus belle, jour / nuit, Boss, nuages, toits (et leurs coins).
- **Lumières (17 déc. 2026)** — fait : animations refaites, vitesse / force, préréglages, couleurs collables, animation par lot.
- **Notes des joueurs (17 déc. 2026)** — fait.
- **Pings, curseurs en direct, voix et appuyer pour parler (18 déc. 2026)** — fait.
- **Systèmes de jeu v2, lots 1 à 5 (18-22 déc. 2026)** — fait : un dossier par système, fenêtre « Choisir le système », onglet Règles, système générique ; suite le 22 déc. : générique présélectionné à la création, fiche en médaillons + listes avec lignes ajoutées dans un groupe, éditeur plein écran avec aperçu, bonus par groupe (valeur, façon D&D, moitié, aucun), maximum des PV et jauges = base + caractéristique × facteur (+ ajustement par personnage), saisie possible dans une fiche ouverte depuis la configuration du personnage.
- **Fiches traduites FR / EN, lot 5 bis (22 déc. 2026)** — fait : Simple JDR, Vestigia, Les Cendres et leurs données ; noms de départ du générique dans la langue du MJ.
- **Système 5E (SRD 5.2.1), lot 7a (22 déc. 2026)** — fait : fiche assistée FR / EN, Avantage / Désavantage, PV temporaires et jets contre la mort.
- **Fiche 5E refaite en parchemin (22 déc. 2026)** — fait (maquette `documents/maquettes/fiche-5e.html`).
- **Système 5E, lot 7b (22 déc. 2026)** — fait : armes, armures, boucliers du SRD avec leurs règles.
- **Système 5E, lot 7c (22 déc. 2026)** — fait : création pas à pas, montée de niveau, aptitudes avec texte officiel et effets chiffrés.
- **Système 5E, lot 7d (23 déc. 2026)** — fait : les 339 sorts du SRD (textes FR / EN), sorts préparés selon la table, lancer automatique, concentration.
- **Système 5E, lot 7e (23 déc. 2026)** — fait : les 330 créatures du SRD pour le MJ (bloc de stats FR / EN cliquable, ajout depuis Acteurs, PV moyens ou lancés par jeton). Système 5E complet.
- **CLAUDE.md courts et gros fichiers découpés (23 déc. 2026)** — fait : un fichier = un sujet, 400 lignes au plus vérifiées par script, plus aucun fichier de code au-dessus de 500 (hors tests, données générées et variables Quasar).
- **Anciens tests e2e réécrits et CI allégée (23 déc. 2026)** — fait : plus aucun test ignoré ; rien ne tourne à un push, tests longs avec un bouton.
- **Bug de la liste des campagnes et des univers en erreur pour un utilisateur en anglais (23 déc. 2026)** — fait.
- **Bug connexion « erreur inconnue » (22 déc. 2026, prod)** — fait (`995847a`).
- **Bug des escaliers absents (session 2, 22 déc. 2026)** — fait : la synchro jour / nuit / météo diffusait les niveaux sans leurs portails.
- **Bug de la météo synchronisée absente sur un autre niveau (session 2, 22 déc. 2026)** — fait : un niveau changé pendant qu'on regardait ailleurs est relu à l'arrivée.
- **Bug « vue MJ » après un changement d'onglet (session 2, 22 déc. 2026)** — fait : contexte WebGL perdu = carte masquée puis canvas reconstruit (brouillard, vision, lumières revenaient vides).
- **Page « À propos » (licence, code source, crédits, usage de l'IA) (26 déc. 2026)** — fait.
- **Épingles cachées et noms masqués gardés par le serveur (26 déc. 2026)** — fait.
- **Petits correctifs** — fait : ordre du combat et dégâts / soins, statut de campagne côté serveur, système de jeu gardé à l'enregistrement, `Microsoft.Bcl.Cryptography` épinglé.

---

## À faire

### Systèmes de jeu v2 et open source

Plan : `documents/feature-systemes-de-jeu-v2.md` (un lot à la fois) et `documents/open-source.md`.

- [x] **7. 5E (SRD 5.2.1)** : fait ; puis Docker pour tous, anciens tests e2e, inscription libre et espace par compte (lots 8 à 10) : faits
- [x] **Site de documentation** (joueurs, MJ, hébergeurs, contributeurs) en français et en anglais, publié au lancement
- [x] **Vision et lumière d'un personnage** : vraiment en cases, quelle que soit la grille
- [x] **Nouveau nom, Noctemyr**, et nouvelle icône
- [ ] **Lancement open source** (rien de publié : reste le nettoyage de l'historique au moment de publier) ; plus tard plateforme web, client lourd
- [ ] Autres systèmes (Call of Cthulhu, …)

### Tests

- [ ] Porter les scripts de carte et de partie restants (`documents/feature-tests-e2e.md`)

### Traduction (⏸ en pause depuis nov. 2026)

Infra FR / EN faite, presque tous les composants passent par `t()` (`documents/guide-i18n.md`). Restes :

- [ ] Textes en dur dans `GamePage`, `CampaignSettingsDialog`, `LoreArticleEditor`, `MediaUploader`, `GameWeatherPanel`
- [ ] `GameDayNightPanel`, `TokenRadialMenu`, `WallSoundDialog`, `WardrobePanel`, `JoinCampaignPage`, `GameMobilePage`
- [ ] Messages du serveur hors `MessageTranslator`

### Jeu

- [ ] **Thèmes de fiche par système de jeu** (demande de l'utilisateur) : choisir l'apparence d'une fiche (qui choisit et où : à décider). Le thème « Nuit et or » de la fiche 5E est prêt dans la maquette `fiche-5e.html` (mêmes variables que le parchemin).

- [ ] **Macros** — raccourcis pour actions répétées (lancer un jet, appliquer un effet)
- [ ] Option : « Créer un toit depuis cette pièce » (détection des pièces fermées par les murs)
- [ ] Plus tard si besoin : onglet Notes dans le rail

### Technique

- [ ] Ne plus envoyer aux joueurs la fiche des adversaires (les PV du Boss et la Défense de la cible à part) ni les jetons hors de vue
- [ ] **Régénérer le mot de passe SMTP Mailgun** (resté dans l'historique git), puis `dotnet user-secrets set Smtp:Password <nouveau>` — à faire par l'utilisateur
- [ ] Réduction des 159 warnings nullable C#
- [ ] Nettoyage backend : `catch` qui remplacent l'exception d'origine (perte de la cause), `Guid == null` toujours faux
- [ ] Dépendances de build en retard de majeure (Vite, `@quasar/app-vite`, `@intlify/unplugin-vue-i18n`) ; `typescript-eslint` figé en 8.46.1 (faux positifs en 8.72)
