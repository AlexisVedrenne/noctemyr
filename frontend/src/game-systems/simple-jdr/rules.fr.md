# D20 Express

Un système très léger pour les parties d'essai, les one-shots et les prototypes : 4 caractéristiques, un d20, et c'est parti.

## L'essentiel

- **Jet** : 1d20 + caractéristique, contre une difficulté fixée par le MJ.
- **Attaque** : 1d20 + Force (corps à corps) ou + Agilité (distance), contre la Défense de la cible.
- **PV** : 20 + 2 × Force. **Défense** : 10 + Agilité + armure.
- **Initiative** : 1d20 + Agilité.

## 1. Création du personnage

### Caractéristiques

Répartissez la **réserve de points** entre les 4 caractéristiques. Elle vaut **6** par défaut ; le MJ peut la changer sur la fiche (de 1 à 12).

| Caractéristique | Sert à |
| --- | --- |
| **Force** | combat au corps à corps, puissance, PV |
| **Agilité** | esquive, tir, discrétion, réflexes, initiative |
| **Esprit** | magie, perception, connaissances |
| **Social** | charisme, intimidation, persuasion |

### Valeurs calculées

| Valeur | Calcul |
| --- | --- |
| **Points de vie** | 20 + 2 × Force |
| **Défense** | 10 + Agilité + bonus d'armure (l'armure peut réduire l'Agilité) |
| **Mana** | 10 ; 10 + Esprit avec le talent *Mage né* |

La fiche fait ces calculs toute seule.

### Équipement

Choisissez une arme et, si votre Force le permet, une armure.

| Arme | Dégâts | Condition |
| --- | --- | --- |
| Dague | 1d4 | — |
| Épée | 1d6 | Force 1 |
| Hache lourde | 1d8 | Force 3 |
| Arc | 1d6 | Agilité 1 |

Sans arme : 1d4.

| Armure | Défense | Agilité | Condition |
| --- | --- | --- | --- |
| Légère | +1 | — | Force 1 |
| Moyenne | +2 | −1 | Force 2 |
| Lourde | +3 | −2 | Force 3 |

### Talent

Chaque personnage peut choisir **un talent**.

| Talent | Effet |
| --- | --- |
| **Berserker** | *Rage* : +2 aux dégâts de ses attaques tant que ses PV sont sous la moitié du maximum (et au-dessus de 0). La fiche affiche la rage dès qu'elle commence |
| **Tireur** | +2 aux attaques à distance |
| **Mage né** | Mana = 10 + Esprit |
| **Agile** | +2 à l'initiative |

## 2. Résoudre une action

Quand un personnage tente quelque chose de risqué, il lance **1d20 + la caractéristique concernée**. Le MJ fixe la difficulté :

| Difficulté | Valeur |
| --- | --- |
| Facile | 10 |
| Moyenne | 15 |
| Difficile | 20 |
| Extrême | 25 |

Un clic sur une caractéristique de la fiche lance le jet dans le chat.

## 3. Combat

### Initiative

Chacun lance **1d20 + Agilité** (+2 avec *Agile*). On agit du plus haut au plus bas. L'appli fait le jet quand le combat commence.

### Le tour

À son tour, un personnage peut **se déplacer** et faire **une action** : attaquer, lancer un sort, utiliser une technique ou un objet, courir, aider un allié, se cacher…

### Attaque et dégâts

- **Toucher** : 1d20 + Force (corps à corps) ou 1d20 + Agilité (distance). Si le résultat est **égal ou supérieur** à la Défense de la cible, l'attaque touche.
- **Dégâts** : dé de l'arme + Force (corps à corps) ou + Agilité (distance). Minimum 1.

### Critiques

- **20 naturel** : dégâts doublés.
- **1 naturel** : le MJ choisit une complication (arme bloquée, chute, action perdue, allié touché…).

### À 0 PV

Le personnage tombe inconscient. À chaque tour, il lance 1d20 :

| Résultat | Effet |
| --- | --- |
| 10 ou plus | stabilisé |
| 2 à 9 | perd son tour |
| 1 naturel | mort |

Un allié peut le stabiliser avec un jet d'Esprit de difficulté 10.

## 4. Techniques

Chaque personnage a **3 emplacements de technique**. Une technique coûte du mana.

| Technique | Coût | Effet |
| --- | --- | --- |
| Frappe puissante | 1 | +1d4 dégâts |
| Cri de guerre | 1 | alliés +1 à l'attaque ce tour |
| Premiers secours | 1 | soigne 1d4 PV (hors combat) |
| Intimidation | 1 | un ennemi −2 à l'attaque |
| Esquive | 2 | +2 en Défense ce tour |
| Riposte | 2 | contre-attaque de 1d6 si l'ennemi rate |
| Tir précis | 2 | ignore 3 points de Défense |
| Parade | 3 | annule une attaque reçue |

## 5. Magie

Si la magie est activée sur la fiche, le personnage connaît **un sort par palier**. Lancer un sort : **1d20 + Esprit**, contre la Défense de la cible ou une difficulté du MJ.

| Palier | Sort | Coût | Effet |
| --- | --- | --- | --- |
| 1 | Projectile | 1 | 1d4 + Esprit dégâts |
| 1 | Givre | 1 | 1d4 dégâts, cible ralentie |
| 1 | Éclair | 1 | 1d4 dégâts, cible −2 à l'attaque |
| 2 | Soin | 2 | rend 1d8 PV |
| 2 | Bouclier | 2 | +3 en Défense pendant 1 tour |
| 2 | Lien mystique | 2 | cible immobilisée 1 tour |
| 3 | Explosion | 3 | 1d10 + Esprit, en zone |
| 3 | Tempête | 3 | 2d6 à tous les ennemis proches |
| 3 | Résurrection | 3 | une cible à 0 PV revient à 1d8 PV |

## 6. Progression

Après une session, le MJ peut accorder au choix :

- un point de plus dans la réserve (jusqu'à 12) ;
- un nouveau sort, une nouvelle technique ou un autre talent.
