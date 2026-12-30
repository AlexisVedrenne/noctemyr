/** What search engines and link previews show under each title: [English, French], 50 to 165 characters. Checked by docs/check.mjs. */
export const DESCRIPTIONS: Record<string, [en: string, fr: string]> = {
  'index': [
    'Free, self-hosted virtual tabletop (VTT): maps with walls, animated lights and fog of war, 5E sheets, dice, combat and a phone view.',
    'Table virtuelle (VTT) libre et gratuite à héberger soi-même : cartes avec murs, lumières et brouillard de guerre, fiches 5E, dés, combat, vue téléphone.',
  ],
  'roadmap': [
    'What is coming to Noctemyr, the free virtual tabletop: next features, desktop app, and the ideas under study. Suggest yours.',
    'Ce qui arrive dans Noctemyr, la table virtuelle libre : prochaines fonctions, appli de bureau, idées à l\'étude. Proposez la vôtre.',
  ],
  'legal/index': [
    'Who publishes and hosts Noctemyr, its demo and its own instance, how to get in touch, and how to report content.',
    'Qui publie et héberge Noctemyr, sa démo et son instance, comment prendre contact, et comment signaler un contenu.',
  ],
  'legal/privacy': [
    'What the site, the demo and the app of Noctemyr keep about you, for how long, who else sees it, and how to have it erased.',
    'Ce que le site, la démo et l\'appli Noctemyr gardent sur vous, combien de temps, qui d\'autre y a accès, et comment le faire effacer.',
  ],
  'play/index': [
    'Noctemyr is a free virtual tabletop for role-playing games: what it does, who it is for, and where to start as a player or a GM.',
    'Noctemyr est une table virtuelle libre pour le jeu de rôle : ce qu\'elle fait, pour qui, et par où commencer quand on est joueur ou MJ.',
  ],
  'play/first-game': [
    'From an empty screen to a map your players can explore: create a world and a campaign, place walls and lights, invite players, start the game.',
    'De l\'écran vide à une carte que vos joueurs explorent : créer un univers et une campagne, poser murs et lumières, inviter, lancer la partie.',
  ],
  'play/join': [
    'Join an online role-playing game with an invitation link, create your account, find your tables again and set up your profile.',
    'Rejoindre une partie de jeu de rôle en ligne avec un lien d\'invitation, créer son compte, retrouver ses tables et régler son profil.',
  ],
  'play/table': [
    'The game screen for players: move around the map, measure, draw, ping a place, and see what your character sees.',
    'L\'écran de jeu côté joueur : se déplacer sur la carte, mesurer, dessiner, signaler un endroit, et voir ce que voit son personnage.',
  ],
  'play/token': [
    'Move your token on the map, light a torch, open doors, take the stairs, change your appearance and pick up items.',
    'Déplacer son jeton sur la carte, allumer une torche, ouvrir les portes, prendre les escaliers, changer d\'apparence et ramasser des objets.',
  ],
  'play/dice-and-chat': [
    'Roll dice online with the /r command, from the sheet or the dice tray, make secret rolls, whisper and speak as your character.',
    'Lancer des dés en ligne avec la commande /r, depuis la fiche ou le plateau de dés, faire des jets secrets, chuchoter et parler en personnage.',
  ],
  'play/sheet': [
    'Your online character sheet: click a value to roll, manage the inventory, give an item and write private or shared notes.',
    'Votre fiche de personnage en ligne : cliquer sur une valeur pour lancer le jet, gérer l\'inventaire, donner un objet, écrire des notes.',
  ],
  'play/quick-bar': [
    'Macros for your character: a bar of shortcuts to roll attacks, spells and skills in one click or one key, without opening the sheet.',
    'Les macros de votre personnage : une barre de raccourcis pour lancer attaques, sorts et compétences d\'un clic ou d\'une touche, sans ouvrir la fiche.',
  ],
  'play/combat': [
    'Combat as a player: initiative, turn order at the top of the map, what to do on your turn and which hit points you can see.',
    'Le combat côté joueur : initiative, ordre du tour en haut de la carte, quoi faire à son tour et quels points de vie on voit.',
  ],
  'play/voice-and-sound': [
    'A ring shows who is speaking around the table, with voice detection or push-to-talk, and everyone sets their own music volumes.',
    'Un anneau montre qui parle autour de la table, par détection de la voix ou appuyer pour parler, et chacun règle ses volumes.',
  ],
  'play/phone': [
    'Play a tabletop RPG from your phone: sheet, dice, combat and chat without the map, for a real table or next to the computer.',
    'Jouer au jeu de rôle depuis son téléphone : fiche, dés, combat et chat sans la carte, autour d\'une vraie table ou à côté de l\'ordinateur.',
  ],
  'play/shortcuts': [
    'Every keyboard and mouse shortcut of the game screen, for players and for the GM.',
    'Tous les raccourcis clavier et souris de l\'écran de jeu, pour les joueurs et pour le MJ.',
  ],
  'play/credits': [
    'The artists behind the maps and portraits of this site, with their sources and licences: Dyson Logos, Justin Nichol, The Battle for Wesnoth.',
    'Les artistes des cartes et portraits de ce site, avec leurs sources et licences : Dyson Logos, Justin Nichol, The Battle for Wesnoth.',
  ],
  'gm/index': [
    'Organise your role-playing games: a world holds campaigns, each with its game system, its players, its maps and its mood.',
    'Organiser ses parties de jeu de rôle : un univers contient des campagnes, chacune avec son système de jeu, ses joueurs et ses cartes.',
  ],
  'gm/players': [
    'Invite players to your campaign with a link, give them a role, choose what they may do and remove someone.',
    'Inviter des joueurs dans sa campagne avec un lien, leur donner un rôle, choisir ce qu\'ils peuvent faire et retirer quelqu\'un.',
  ],
  'gm/maps': [
    'Create a battle map for your virtual tabletop: image, grid, stacked levels, arrival point, and export or import as a ZIP file.',
    'Créer une carte pour sa table virtuelle : image, grille, niveaux empilés, point d\'arrivée des joueurs, export et import en ZIP.',
  ],
  'gm/walls': [
    'Draw walls that block sight and movement, doors and windows that lock, roofs that hide the inside, stairs between levels.',
    'Tracer des murs qui bloquent la vue et le passage, des portes et fenêtres à verrouiller, des toits et des escaliers entre niveaux.',
  ],
  'gm/lights': [
    'Dynamic lighting for your maps: animated torches, fires and magic lights, lights carried by tokens, and walls that stop them.',
    'Lumières dynamiques sur vos cartes : torches, feux et lueurs magiques animés, lumières portées par les jetons, arrêtées par les murs.',
  ],
  'gm/vision': [
    'Line of sight and fog of war on a virtual tabletop: each player only sees what their character sees, and exploration is remembered.',
    'Ligne de vue et brouillard de guerre sur table virtuelle : chaque joueur ne voit que ce que voit son personnage, l\'exploration est gardée.',
  ],
  'gm/sky': [
    'Make night fall or a storm break over your map: time of day, rain, snow, fog and lightning, live for the whole table.',
    'Faire tomber la nuit ou éclater l\'orage sur sa carte : heure du jour, pluie, neige, brouillard et éclairs, en direct pour toute la table.',
  ],
  'gm/characters': [
    'Create heroes, allies and monsters, make round tokens from an image, place them on the map and set their vision and light.',
    'Créer héros, alliés et monstres, fabriquer des jetons ronds depuis une image, les poser sur la carte, régler leur vision et leur lumière.',
  ],
  'gm/shared-characters': [
    'Use one character in several campaigns of the same world, without a copy: one sheet, one inventory, kept up to date everywhere.',
    'Utiliser un même personnage dans plusieurs campagnes d\'un univers, sans copie : une seule fiche et un seul inventaire, à jour partout.',
  ],
  'gm/combat': [
    'Run a fight as the GM: initiative, turns, damage and healing, hidden hit points, boss bars, and encounters prepared in advance.',
    'Mener un combat en tant que MJ : initiative, tours, dégâts et soins, points de vie masqués, barres de Boss et rencontres préparées.',
  ],
  'gm/conditions': [
    'Mark a token as prone, poisoned or invisible, with an icon, an aura or an animation, and create your own conditions.',
    'Marquer un jeton à terre, empoisonné ou invisible, avec une icône, une aura ou une animation, et créer ses propres états.',
  ],
  'gm/music': [
    'Play music for the whole table, from your files or YouTube, and give each level of a map its own ambient sound.',
    'Diffuser de la musique à toute la table, depuis vos fichiers ou YouTube, et donner à chaque niveau de la carte son ambiance sonore.',
  ],
  'gm/journal-and-pins': [
    'Keep a campaign journal, share entries with your players, and place pins on the map that show up when they come near.',
    'Tenir le journal de la campagne, partager des entrées avec les joueurs, et poser sur la carte des épingles visibles à l\'approche.',
  ],
  'gm/lore': [
    'Write the lore of your world: articles on places, gods and factions, the stories of the characters, and a timeline.',
    'Écrire le lore de son univers : articles sur les lieux, les dieux et les factions, histoire des personnages et chronologie.',
  ],
  'gm/media': [
    'Sort your images and sounds into folders, reuse them from one campaign to the next and keep an eye on your storage space.',
    'Ranger ses images et ses sons en dossiers, les réutiliser d\'une campagne à l\'autre et surveiller son espace disque.',
  ],
  'systems/index': [
    'Choose the rules of your campaign: 5E (SRD 5.2.1), light or narrative original systems, or a generic system for any game.',
    'Choisir les règles de sa campagne : 5E (SRD 5.2.1), systèmes originaux légers ou narratifs, ou système générique pour tout autre jeu.',
  ],
  'systems/generic': [
    'Play any role-playing game: describe its abilities, skills, gauges and dice, and every sheet of the campaign follows.',
    'Jouer à n\'importe quel jeu de rôle : décrivez ses caractéristiques, compétences, jauges et dés, toutes les fiches suivent.',
  ],
  'systems/d20-express': [
    'D20 Express, a very light role-playing system for one-shots and first games: four abilities, one d20, and off you go.',
    'D20 Express, un système de jeu de rôle très léger pour les one-shots et les parties d\'essai : 4 caractéristiques, un d20, et c\'est parti.',
  ],
  'systems/vestigia': [
    'Vestigia, a free-form narrative role-playing system: no list of skills or spells, you say what you intend and roll a pool of d10.',
    'Vestigia, un système de jeu de rôle narratif et libre : ni liste de compétences ni sorts, on dit son intention et on lance un pool de d10.',
  ],
  'systems/les-cendres': [
    'Les Cendres, a post-apocalyptic survival role-playing system: 2d6, three outcomes to every roll, scarce resources, permanent mutations.',
    'Les Cendres, un système de jeu de rôle de survie post-apocalyptique : 2d6, trois issues à chaque jet, ressources rares, mutations permanentes.',
  ],
  'systems/srd5e': [
    '5E sheet that does the maths (SRD 5.2.1): guided character creation, 339 spells, 330 creatures, Advantage and level-up.',
    'Fiche 5E qui calcule pour vous (SRD 5.2.1) : création guidée du personnage, 339 sorts, 330 créatures, Avantage et montée de niveau.',
  ],
  'host/index': [
    'Install Noctemyr with Docker on your computer or your server: one command, one address, and your games stay on your machine.',
    'Installer Noctemyr avec Docker sur son ordinateur ou son serveur : une commande, une adresse, et vos parties restent chez vous.',
  ],
  'host/online': [
    'Put your virtual tabletop on the internet with your own domain and automatic HTTPS, or behind your own proxy.',
    'Mettre sa table virtuelle sur internet avec son nom de domaine et le HTTPS automatique, ou derrière son propre proxy.',
  ],
  'host/settings': [
    'Every setting of a Noctemyr instance: address, database, secrets, mail, disk space, cache and version.',
    'Tous les réglages d\'une instance Noctemyr : adresse, base de données, secrets, mails, espace disque, cache et version.',
  ],
  'host/administration': [
    'Manage the accounts of your instance: roles, invitations, open registration, storage limit per account and game systems.',
    'Gérer les comptes de son instance : rôles, invitations, inscription libre, limite d\'espace par compte et systèmes de jeu.',
  ],
  'host/update-and-backup': [
    'Back up the database and the files of your instance, restore them, and update Noctemyr without losing a campaign.',
    'Sauvegarder la base et les fichiers de son instance, les restaurer, et mettre Noctemyr à jour sans perdre une campagne.',
  ],
  'host/security': [
    'Secure an online instance, know which data is kept and where, what the AGPL asks if you modify the app, and report a flaw.',
    'Sécuriser une instance en ligne, savoir quelles données sont gardées et où, ce que demande l\'AGPL si on modifie l\'appli, signaler une faille.',
  ],
  'host/troubleshooting': [
    'The app does not start, a map does not show, an upload or a mail fails: causes and fixes for a Noctemyr instance.',
    'L\'appli ne démarre pas, une carte ne s\'affiche pas, un envoi ou un mail échoue : causes et solutions pour une instance Noctemyr.',
  ],
  'dev/index': [
    'Run Noctemyr from its source code to contribute: tools to install, database, .NET server and Vue front end.',
    'Lancer Noctemyr depuis son code source pour contribuer : outils à installer, base de données, serveur .NET et front Vue.',
  ],
  'dev/conventions': [
    'The rules of the code: languages, file size, server and front-end habits, signed commits, dependencies compatible with the AGPL.',
    'Les règles du code : langues, taille des fichiers, habitudes du serveur et du front, commits signés, dépendances compatibles AGPL.',
  ],
  'dev/tests': [
    'Run and write the tests of Noctemyr: integration suites on a real server and browser tests with Playwright.',
    'Lancer et écrire les tests de Noctemyr : suites d\'intégration sur un vrai serveur et tests navigateur avec Playwright.',
  ],
  'dev/docs-and-releases': [
    'Edit this documentation site, retake its screenshots and publish a version of the Docker images.',
    'Modifier ce site de documentation, refaire ses captures d\'écran et publier une version des images Docker.',
  ],
  'dev/architecture': [
    'How Noctemyr is built: .NET and PostgreSQL server, Vue and Pixi.js front end, SignalR in between, and the reasons behind it.',
    'Comment Noctemyr est construit : serveur .NET et PostgreSQL, front Vue et Pixi.js, SignalR entre les deux, et les raisons de ces choix.',
  ],
  'dev/server': [
    'Inside the Noctemyr server: ASP.NET Core layers, errors, media files, cache and configuration.',
    'Dans le serveur de Noctemyr : couches ASP.NET Core, erreurs, fichiers médias, cache et configuration.',
  ],
  'dev/data': [
    'The data model of Noctemyr: worlds, campaigns, maps, levels, tokens, sheets and shared characters, and how to change the schema.',
    'Le modèle de données de Noctemyr : univers, campagnes, cartes, niveaux, jetons, fiches et personnages partagés, et changer le schéma.',
  ],
  'dev/access': [
    'Who may do what in Noctemyr: account roles, campaign roles, the check every route must make, and sessions.',
    'Qui a le droit de faire quoi dans Noctemyr : rôles de compte, rôles de campagne, contrôle à faire sur chaque route, sessions.',
  ],
  'dev/realtime': [
    'Real time in Noctemyr with SignalR: groups, data kept for the GM, and how to add an event from one screen to the others.',
    'Le temps réel de Noctemyr avec SignalR : groupes, données réservées au MJ, et ajouter un événement d\'un écran à celui des autres.',
  ],
  'dev/api': [
    'The Noctemyr REST API: signing in, conventions, and the main routes for campaigns, maps, tokens and characters.',
    'L\'API REST de Noctemyr : se connecter, principes communs et routes principales des campagnes, cartes, jetons et personnages.',
  ],
  'dev/front': [
    'Inside the Noctemyr front end: Vue 3, Quasar and Pinia, how the game screen is split, windows and visual style.',
    'Dans le front de Noctemyr : Vue 3, Quasar et Pinia, découpage de l\'écran de jeu, fenêtres et direction visuelle.',
  ],
  'dev/map-rendering': [
    'How the map is drawn with Pixi.js 8: layers, line-of-sight computation, light, fog of war and known traps.',
    'Comment la carte est dessinée avec Pixi.js 8 : couches, calcul de la ligne de vue, lumière, brouillard de guerre et pièges connus.',
  ],
  'dev/game-system': [
    'Add a role-playing system to Noctemyr step by step: a server class, a front-end folder, a sheet and its rules.',
    'Ajouter un système de jeu de rôle à Noctemyr, pas à pas : une classe côté serveur, un dossier côté front, une fiche et ses règles.',
  ],
  'dev/translation': [
    'Translate Noctemyr: where the texts are, how to fix or add one, and how to add a language.',
    'Traduire Noctemyr : où sont les textes, comment en corriger ou en ajouter un, et comment ajouter une langue.',
  ],
}
