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

Ces informations ne sont pas envoyées à leur navigateur :

- les points de vie masqués, les noms masqués et les jets secrets ;
- les notes et le journal privés, les épingles cachées ;
- la fiche et l'inventaire de vos personnages. Un joueur en connaît seulement la [Défense de sa cible](/fr/gm/combat#ce-que-voient-les-joueurs), si vous le voulez, et la part de vie qui reste à un Boss.

En revanche, la page d'un joueur reçoit la position de tous les jetons du niveau, car elle calcule elle-même ce qu'il voit. L'écran cache les autres, mais un joueur qui sait fouiller dans son navigateur peut les trouver. Pour une vraie surprise, posez le jeton au dernier moment.
