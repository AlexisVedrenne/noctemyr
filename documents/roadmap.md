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
- **Cartes** : niveaux, murs, portes, toits (dessinés ou pris d'une pièce), escaliers, vision en cases, brouillard, lumières animées, météo, jour et nuit, export et import.
- **Partie** : combat, rencontres, états, Boss, épingles, notes, chat et dés, musique, pings, curseurs, voix.
- **Téléphone** : la partie sans la carte, pour les joueurs et le MJ.
- **Macros** : une barre de raccourcis par personnage, pour tous les systèmes de jeu, sur ordinateur et téléphone.
- **Systèmes de jeu** : générique, 5E (SRD 5.2.1), D20 Express, Vestigia, Les Cendres, en français et en anglais.
- **Design « Le Seuil »** : toute l'appli, avec ses ambiances et ses sons.
- **Hébergement** : images Docker, une seule adresse, HTTPS automatique.
- **Français et anglais** : toute l'appli, les fiches, les messages du serveur et les états de départ.
- **Site de documentation**, en français et en anglais.
- **Page « À propos »** : licence, code source, crédits, usage de l'IA.
- **Secrets du MJ gardés par le serveur** : épingles cachées, noms masqués, chat, fiches de ses personnages (Défense de la cible au choix), jetons hors de vue.

## À venir

Mêmes étapes, mêmes noms et mêmes textes que sur le site. Pas de date, l'ordre peut changer selon les retours.

### Bientôt

- [ ] **Notes partagées** (nouveauté) : lire au même endroit, dans le journal, les notes que les joueurs partagent avec le groupe.
- [ ] **Thèmes de fiche** (nouveauté) : choisir l'apparence de la fiche de personnage, pour chaque système de jeu.

### Ensuite

- [ ] **Un nouveau système de jeu** (nouveauté) : choisi avec les joueurs, créé par son auteur ou sous une licence gratuite qui permet de l'intégrer.

### Plus tard

- [ ] **Appli de bureau** (nouveauté) : Noctemyr sur Windows, macOS et Linux, sans Docker ni serveur. Gratuite, elle aussi.

### À l'étude (non planifié)

- **Créateur de systèmes de jeu** (nouveauté) : composer sa fiche, ses calculs, ses jets et ses règles de combat dans l'appli, sans écrire de code. Le système générique en est la première marche.
- **Univers, scénarios et sessions** (mise à jour) : écrire son monde, préparer ses scénarios et raconter ses sessions, avec des outils bien plus complets que le lore, la chronologie et le journal d'aujourd'hui.
- **Jouer autour d'une vraie table** (nouveauté) : avec ou sans carte : fiches et dés sur les téléphones, et la tablette du MJ pour lancer ses propres bruitages sur l'enceinte et montrer des images à tous.
- **Version hébergée** (nouveauté) : Noctemyr sans rien installer, sur abonnement : toujours à jour, sauvegardée, sans serveur à gérer. Seul le stockage se paie, jamais une fonction. La version à installer soi-même restera libre, gratuite et complète.

## Suivi interne (pas sur le site)

### Lancement

- [x] Dépôt et images Docker publics (27 déc. 2026)
- [x] Démo publique sur `demo.noctemyr.com` : une table par visiteur, effacée après 3 heures
- [x] Mentions légales, confidentialité, adresse de contact
- [x] Vidéo de présentation, tournée par l'appli elle-même
- [ ] Annonces, dès le 5 janvier 2027
- [ ] Page itch.io (catégorie « Tool »), vers la mi-janvier 2027, après les premiers retours : lien vers la démo en haut, `.zip` d'installation Docker avec un guide court, usage de l'IA déclaré, puis un devlog par version. Une seule publication possible en « Most Recent » : page soignée avant de publier

### Détail des chantiers


### Technique

- [ ] Porter les derniers scripts de vérification de la carte dans `tests/e2e/`
- [ ] Réduire les avertissements « nullable » du serveur
- [x] Outils de compilation à jour (Quasar app-vite 3, 28 déc. 2026)
- [ ] Sortir du blocage de `typescript-eslint` en 8.46.1 (faux positifs dans les versions suivantes)
- [ ] Gardes du routeur sans `next()` (déprécié par Vue Router 5)
- [ ] Garder la cause d'origine dans les `catch` qui remplacent une exception
