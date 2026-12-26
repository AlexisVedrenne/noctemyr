# Vision et brouillard

Deux choses distinctes, à ne pas confondre :

- La **vision** décide de ce qu'un joueur a le droit de voir. Elle fonctionne toujours.
- Le **brouillard** est le voile qui cache le reste. Il s'active niveau par niveau.

## La vision d'un personnage

Configuration du personnage › **Vision** › **Vision activée**.

- **Portée**, en cases.
- **Angle** : 360° pour voir tout autour.
- **Mode** : de base, dans le noir, aveugle, véritable. Chaque mode teinte ce que voit le joueur. Les visions aveugle et véritable couvrent toujours 360°.

::: warning Vision oubliée
Sans vision activée, un joueur ne voit que la case autour de son jeton. C'est la première chose à vérifier quand quelqu'un dit « je ne vois rien ».
:::

Un joueur voit avec le jeton qu'il a sélectionné. Sans sélection, il voit avec tous ses jetons réunis. Les murs, les portes fermées et la distance s'appliquent toujours.

## Voir comme un joueur

Vous voyez tout. **Sélectionnez un jeton** pour voir ce que voit ce personnage, puis désélectionnez avec <kbd>Échap</kbd>.

## Le brouillard de guerre

Configuration du niveau › **Brouillard**.

- **Brouillard de guerre** : ce que personne n'a exploré est caché.
- **Exploration progressive** : ce qui a été vu reste visible, assombri. L'exploration est retenue pour chaque personnage, d'une séance à l'autre.
- **Opacités** : à quel point chaque zone est cachée.
- **Couleur** : noir, ou une teinte de brume.
- **Résolution** : plus elle est basse, plus c'est léger pour les ordinateurs modestes.

**Réinitialiser le brouillard** efface l'exploration de tous les personnages sur ce niveau. C'est définitif.

## Ce que les joueurs ne peuvent pas voir

Les points de vie masqués dans le suivi du combat, les notes et le journal privés, les épingles cachées, les noms masqués et les jets secrets ne sont pas envoyés à leur navigateur.

En revanche, la page d'un joueur reçoit la position de tous les jetons du niveau et la fiche des adversaires : elle s'en sert pour la vision, la barre des Boss et la Défense d'une cible. L'écran ne les montre pas, mais un joueur qui sait fouiller dans son navigateur peut les lire.
