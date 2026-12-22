# Générique

Un système **sur mesure** : il ne porte pas de règles à lui. Le MJ y décrit son jeu (caractéristiques, compétences, jauges, défense, dés) et toutes les fiches de la campagne suivent. Pour jouer à un jeu que Noctaris ne connaît pas, ou à vos propres règles.

## L'essentiel

- **Le MJ règle le jeu** dans les paramètres de la campagne, onglet **Système** › *Ouvrir l'éditeur du jeu*.
- **Un jet** : cliquez sur une caractéristique de la fiche, le résultat part au chat.
- **Deux façons de lire un jet**, au choix du MJ : *dé + valeur* ou *sous la valeur*.
- **Les PV** sont toujours là : combat, dégâts et soins, barres de Boss.

## 1. Réglages du MJ

Paramètres de la campagne › onglet **Système** › **Ouvrir l'éditeur du jeu**. L'éditeur s'ouvre en grand : les réglages à gauche, **l'aperçu de la fiche** à droite (avec des valeurs d'exemple et quelques jets), mis à jour à chaque changement. Une fois enregistrés, les changements arrivent tout de suite sur les fiches de tous les joueurs.

### Caractéristiques et compétences

Rangées en **groupes** (jusqu'à 6) : par exemple *Caractéristiques* et *Compétences*, ou *Attributs*, *Savoirs*, *Pouvoirs*. Chaque ligne a un **nom** et une **valeur de départ**, celle d'une fiche neuve. 60 lignes au plus en tout.

Le **premier groupe** s'affiche en médaillons en tête de la fiche ; les autres en listes.

Retirer une ligne la fait disparaître des fiches ; si vous la recréez, elle repart de sa valeur de départ.

### Bonus ajouté au dé

En mode *dé + valeur*, chaque groupe choisit ce qui s'ajoute au dé :

| Réglage | Bonus | Exemple |
|---|---|---|
| La valeur | la valeur telle quelle | Force 3 → +3 |
| Façon D&D | (valeur − 10) ÷ 2, arrondi en dessous | Force 14 → +2, Force 9 → −1 |
| La moitié | valeur ÷ 2, arrondi en dessous | Force 7 → +3 |
| Aucun | rien : le dé seul | la valeur sert au MJ |

Exemple classique : *Caractéristiques* façon D&D (valeurs de 3 à 18) et *Compétences* avec leur valeur. Sur la fiche, le médaillon montre le bonus en grand et la valeur en petit. L'initiative suit le bonus de sa ligne.

### Jauges

Les **PV** sont toujours présents. Le MJ ajoute jusqu'à **4 jauges** : nom, couleur et maximum de départ (Mana, Santé mentale, Stress, Munitions…).

**Maximum calculé** : le maximum des PV ou d'une jauge peut suivre une caractéristique : **base + caractéristique × facteur** (arrondi en dessous), facteur au choix du MJ (0,5, 2, 5…). Exemples : *PV = 10 + Constitution × 2*, *Santé mentale = Pouvoir × 5*. Il change tout seul quand la caractéristique change. Sur la fiche, un clic sur le maximum règle un **ajustement propre au personnage** (niveau, objet…) ; la formule s'affiche au survol. Sans caractéristique, le maximum se tape sur chaque fiche.

### Défense

Une valeur facultative, que le MJ nomme (CA, Parade, Esquive…). Elle s'affiche sur la barre du jeton sélectionné.

### Initiative

Le **dé d'initiative** (d4 à d100) et la ligne qui s'y ajoute, ou rien. Le serveur lance l'initiative pour tout le monde au début du combat.

## 2. Lire un jet

### Dé + valeur

Le résultat vaut **le dé + le bonus de la ligne** (la valeur, ou ce qu'en fait le réglage du groupe), comparé à une difficulté que le MJ annonce. Exemple avec 1d20 : *Discrétion 3* donne 1d20 + 3.

| Difficulté | Seuil à atteindre (1d20) |
|---|---|
| Facile | 8 |
| Moyenne | 12 |
| Difficile | 16 |
| Héroïque | 20 |

Le nombre de dés est réglable (2d6, 3d6…), pour une courbe plus resserrée autour de la moyenne.

### Sous la valeur

On lance **1d100** (ou 1d20) : **réussi si le résultat est inférieur ou égal à la valeur**. Le chat l'écrit tout seul : *réussite (≤ 45)* ou *échec (> 45)*. Exemple : *Discrétion 45* réussit sur 01 à 45.

Le MJ peut donner un bonus ou un malus en demandant de jouer contre la moitié, ou le double, de la valeur.

## 3. La fiche

- **En tête** : PV et jauges (boutons − / +, maximum modifiable d'un clic), la défense dans son écusson.
- **Premier groupe en médaillons**, les autres en listes : un clic lance le jet (la formule s'affiche au survol) ; − / + au survol pour changer la valeur.
- **Lignes du personnage** : *Ajouter à…* sous chaque groupe ajoute un talent propre à ce personnage (Crochetage, Langue elfique…), marqué d'une étoile, lancé avec le bonus du groupe.
- **Capacités** : nom, description (un clic sur le nom la déplie) et **jet facultatif** (ex. *Boule de feu : 3d6*), lancé au chat d'un clic. Formule : *NdM+K*, comme au chat.

Les jets du MJ sont **secrets** (seuls les MJ voient le résultat), comme sur les autres fiches.

## 4. Combat

- **Initiative** : le dé et le bonus de la ligne choisis par le MJ.
- **PV** : dégâts et soins depuis le panneau Combat, à plusieurs cibles.
- **PV masqués** : le réglage de la campagne s'applique comme pour les autres systèmes.

## 5. Conseils

- **Un jeu existant** : recopiez ses caractéristiques dans les groupes et choisissez son dé. Les règles détaillées restent celles de votre livre.
- **Rester simple** : 4 à 6 caractéristiques et une dizaine de compétences se lisent bien sur téléphone.
