# Conventions

## Code

- Code, commentaires et commits **en anglais**. Textes de l'appli en français et en anglais.
- **Un fichier, une responsabilité.** Visez 300 lignes, 400 au plus. `scripts/check-file-size.mjs` le vérifie : les fichiers déjà plus longs ne peuvent que raccourcir.
- Un nouveau fichier va dans le dossier de son domaine. Découpez par sujet, pas à la ligne 400.
- Commentez le **pourquoi**, pas ce que le code dit déjà.

## Serveur

- Un contrôleur vérifie l'accès, appelle un service, renvoie un DTO. Pas de `try/catch`.
- Une erreur attendue : `throw new AppException("Message en français.", 404)`. `GlobalExceptionHandler` en fait la réponse. Ajoutez sa traduction dans `Localization/MessageTranslator.cs`.
- **403** pour un refus, jamais 401 : le front déconnecte l'utilisateur sur un 401.
- **Jamais de migration EF écrite à la main** : modifiez l'entité, puis `dotnet ef migrations add <Nom>`.

## Front

- Composants Quasar d'abord. Pixi pour tout ce qui se dessine sur la carte.
- Aucun texte en dur : tout passe par `t()`.
- Pas d'affichage optimiste sans retour arrière : en cas d'échec, on montre l'erreur et on revient à l'état du serveur.
- Respectez `useReducedMotion()`. N'animez que `transform` et `opacity`.
- Pas de `backdrop-filter` au-dessus de la carte : il fait chuter la fluidité.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/fr/), un sujet par commit, signés :

```bash
git commit -s -m "fix(game): keep the ping arrow above the rail"
```

## Dépendances et contenus

- Dépendances compatibles avec l'**AGPL-3.0-or-later**.
- Sons en CC0, en CC-BY avec crédit, ou générés par le code.
- Jamais de marque de jeu : on dit « 5E (SRD 5.2.1) », avec la mention CC-BY telle quelle. Voir [NOTICE.md](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/NOTICE.md).
- Les règles sur l'usage d'un assistant IA sont dans [CONTRIBUTING.md](https://github.com/AlexisVedrenne/noctemyr/blob/HEAD/CONTRIBUTING.md#use-of-ai).
