# Noctemyr : ce qui est fait, ce qui vient

La version pour les joueurs est sur le site : `docs/fr/roadmap.md` et `docs/en/roadmap.md`, à changer en même temps que celle-ci.

## Le projet

Un outil de jeu de rôle complet, à héberger soi-même :

1. **Une table virtuelle** : cartes, jetons, murs, lumières, brouillard, temps réel.
2. **Une plateforme narrative** : univers, chronologie, lore public ou privé, campagnes.

Plusieurs groupes cohabitent sur la même instance.

## Fait

Le détail est dans `documents/architecture/` et sur le site de documentation.

- **Socle** : comptes, invitations, inscription libre, droits, espace disque par compte.
- **Univers et campagnes** : lore, chronologie, journal, personnages partagés entre campagnes.
- **Cartes** : niveaux, murs, portes, toits, escaliers, vision en cases, brouillard, lumières animées, météo, jour et nuit, export et import.
- **Partie** : combat, rencontres, états, Boss, épingles, notes, chat et dés, musique, pings, curseurs, voix.
- **Téléphone** : la partie sans la carte, pour les joueurs et le MJ.
- **Systèmes de jeu** : générique, 5E (SRD 5.2.1), Simple JDR, Vestigia, Les Cendres, en français et en anglais.
- **Design « Le Seuil »** : toute l'appli, avec ses ambiances et ses sons.
- **Hébergement** : images Docker, une seule adresse, HTTPS automatique.
- **Site de documentation**, en français et en anglais.
- **Page « À propos »** : licence, code source, crédits, usage de l'IA.
- **Secrets du MJ gardés par le serveur** : épingles cachées, noms masqués, chat, fiches de ses personnages (Défense de la cible au choix).

## À faire

### Lancement

- [x] Dépôt et images Docker publics (27 déc. 2026)
- [x] Démo publique sur `demo.noctemyr.com` : une table par visiteur, effacée après 3 heures
- [x] Mentions légales, confidentialité, adresse de contact
- [x] Vidéo de présentation, tournée par l'appli elle-même
- [ ] Annonces

### Jeu

- [ ] Ne plus envoyer aux joueurs les jetons hors de vue (la vision est calculée par leur page)
- [ ] Thèmes de fiche par système de jeu
- [ ] Macros : raccourcis pour les actions répétées
- [ ] « Créer un toit depuis cette pièce »
- [ ] D'autres systèmes de jeu : créés par leurs auteurs, ou sous une licence gratuite qui permet de les intégrer

### Traduction

Presque tous les composants passent par `t()` (`documents/guide-i18n.md`).

- [ ] Textes restés en dur dans quelques composants de la partie
- [ ] Messages du serveur hors `MessageTranslator`

### Technique

- [ ] Porter les derniers scripts de vérification de la carte dans `tests/e2e/`
- [ ] Réduire les avertissements « nullable » du serveur
- [ ] Garder la cause d'origine dans les `catch` qui remplacent une exception
- [ ] Mettre à jour les outils de compilation (Vite, `@quasar/app-vite`, `@intlify/unplugin-vue-i18n`, `typescript-eslint`)

## À l'étude (non planifié)

- **Créateur de systèmes de jeu dans l'appli**, façon « no code » : composer sa fiche, ses calculs, ses jets et ses règles de combat sans écrire de code. Le système générique en est la première marche.
- **Version hébergée, sur abonnement**, pour ceux qui ne veulent pas gérer de serveur : toujours à jour, sauvegardée. Seul le stockage se paie, jamais une fonction. La version à installer soi-même reste libre, gratuite et complète.
