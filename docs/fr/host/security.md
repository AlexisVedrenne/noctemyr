# Sécurité et vie privée

## À faire sur une instance en ligne

- Servez-la en **HTTPS** seulement.
- Donnez un mot de passe long et aléatoire à la base. Ne reprenez pas les exemples.
- Créez le compte administrateur juste après le premier démarrage.
- N'exposez ni la base ni Redis sur internet. Le `docker-compose.yml` fourni ne le fait pas.
- Mettez à jour, et sauvegardez.

## Ce que Noctemyr fait

- **Les secrets du MJ restent au MJ** : notes, journal privé, épingles cachées, noms masqués, jets secrets et fiches de ses personnages ne sont pas envoyés aux joueurs. Il y a une [limite](/fr/gm/vision#ce-que-les-joueurs-ne-peuvent-pas-voir) pour la position des jetons.
- **Chaque demande est vérifiée** par le serveur : être connecté ne suffit pas, il faut être membre de la campagne.
- Les mots de passe sont chiffrés à sens unique. Les tentatives de connexion sont limitées.
- Les photos perdent leur position GPS à l'envoi.
- Désactiver un compte coupe sa session aussitôt.

## Quelles données ?

Tout est sur votre machine : comptes (pseudo, nom, adresse), campagnes, messages et fichiers. Il n'y a ni mesure d'audience, ni publicité, ni service tiers, sauf :

- **YouTube**, si un MJ lance une piste YouTube : le navigateur de chacun s'y connecte ;
- **votre serveur mail**, si vous en configurez un.

La voix n'est ni transmise ni enregistrée : voir [Voix et son](/fr/play/voice-and-sound).

Si vous ouvrez votre instance à d'autres, vous êtes responsable de leurs données. Supprimer un compte efface ses univers et ses fichiers.

## Si vous modifiez l'appli

Noctemyr est sous licence AGPL-3.0. Si d'autres personnes utilisent votre version modifiée en ligne, vous devez leur en proposer le code source. Mettez l'adresse de votre dépôt dans `repository`, dans `frontend/package.json` : le bouton **Code source** de la page **À propos** la suivra. Sans modification, il n'y a rien à faire.

## Signaler une faille

**Pas de ticket public.** Sur GitHub, onglet **Security** › **Report a vulnerability**. Détails dans [SECURITY.md](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/SECURITY.md).
