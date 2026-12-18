# Les Cendres

Survie post-apocalyptique : 5 caractéristiques en modificateurs, 2d6 + modificateur, trois issues à chaque jet (succès, succès avec un coût, échec avec une complication). Ressources, Fatigue, Radiation et mutations permanentes.

## 1. Philosophie générale

* Survie d'abord — les ressources sont aussi importantes que les PV
* Trois issues à chaque action : succès, succès coûteux, échec + complication
* Les mutations changent le personnage de façon permanente et irréversible
* Pas de classes — les compétences émergent de l'histoire et des choix de stat
* La mort n'est pas automatique, mais le monde est hostile et les mauvaises décisions coûtent cher

Le monde est ravagé. Les survivants font ce qu'ils peuvent avec ce qu'ils ont. Chaque jet est une question concrète : est-ce que ça marche, et est-ce que ça coûte quelque chose ?

## 2. Structure des personnages

### 2.1 Stats

| Stat | Couvre | Dérivé |
|------|--------|--------|
| **Muscle** | mêlée, soulever, enfoncer, encaissement | PV = (Muscle + 4) × 3 |
| **Instinct** | esquive, discrétion, tir, réflexes | — |
| **Débrouille** | fouille, bricolage, médecine terrain, crochetage | — |
| **Gueule** | troc, intimidation, bluff, leadership | — |
| **Cran** | résistance à la peur, situations désespérées, tenir debout | — |

**Chaque stat est un modificateur**, pas un pool de dés. Valeur : **−1 à +3**.

**Création** : 5 points à répartir librement. Maximum +3 par stat, minimum −1.

### 2.2 Stats dérivées

| Dérivé | Calcul |
|--------|--------|
| **PV max** | (Muscle + 4) × 3 |
| **Défense** | 8 + Instinct + bonus armure |
| **Charge max** | (Muscle + 3) × 3 kg |

## 3. Ressources de survie

Les ressources de survie sont au cœur du système. Les gérer, c'est jouer à "Les Cendres".

| Ressource | Stock max | Consommation | Effet à 0 |
|-----------|-----------|--------------|-----------|
| **Eau** | 5 portions | 1 par jour | −1 à tous les jets de Muscle et Instinct par jour sans eau |
| **Nourriture** | 5 rations | 1 par jour | Accumulation Fatigue ×2 par jour sans nourriture |
| **Munitions** | par arme (voir §8) | 1 par tir | arme à feu/arc inutilisable |
| **Médecine** | 3 charges | 1 par soin | impossible de soigner au-delà de 50% des PV max |

> Consommation journalière : le MJ marque le temps qui passe. Une session = rarement moins d'un jour in-game.

## 4. Résolution des actions

### 4.1 Le jet de base

Toutes les actions incertaines se résolvent par : **2d6 + stat correspondante**

| Résultat | Outcome |
|----------|---------|
| **10+** | Succès plein — ça marche, sans coût |
| **7–9** | Succès avec coût — ça marche mais le MJ impose une conséquence |
| **6−** | Échec — ça rate + le MJ fait une complication |

### 4.2 Coûts possibles sur un 7–9

Le MJ choisit dans la liste correspondant à l'action. Toujours un seul coût par 7–9.

**Combat**
- Prend des dégâts en retour (le défenseur riposte)
- Perd des munitions supplémentaires (×2)
- S'expose — prochain ennemi a l'avantage
- Réussit mais attire l'attention (bruit, lumière, signal)

**Fouille / Exploration**
- Trouve quelque chose mais perd du temps (consomme une ressource supplémentaire)
- Déclenche un danger (rôdeurs, piège, instabilité du bâtiment)
- Trouve la moitié de ce qu'il cherchait

**Bricolage / Médecine terrain**
- Ça marche mais c'est fragile — durabilité réduite (1 utilisation)
- Consomme le double d'ingrédients
- Prend beaucoup plus de temps qu'attendu (le MJ avance l'horloge)

**Troc / Gueule**
- L'accord tient mais avec une contrepartie inattendue du PNJ
- Le PNJ accepte mais quelqu'un d'autre l'a vu faire — rumeur, réputation
- Perd la confiance d'un autre PNJ présent

**Cran**
- Réussit à tenir mais encaisse une blessure psychologique (prochaine situation similaire : −1 au jet)
- Réussit mais tremble — mouvement involontaire visible par tous

### 4.3 Complications sur un 6−

En cas d'échec, le MJ fait une "complication" — quelque chose empire.

Exemples :
- Un danger apparaît (rôdeurs alertés, structure s'effondre, ennemi se rapproche)
- Une ressource est perdue ou dégradée
- Un allié est mis en danger
- La situation empire d'une façon non-annulable

L'échec ne bloque pas la fiction — il la fait évoluer dans une direction défavorable.

### 4.4 Avantage / Désavantage

Situations favorables (allié, préparation, surprise) : **avantage** = lancer 3d6 garder les 2 meilleurs.

Situations défavorables (blessé grave, obscurité totale, épuisé) : **désavantage** = lancer 3d6 garder les 2 plus mauvais.

## 5. Fatigue

La fatigue est une dégradation progressive des capacités.

**Jauge Fatigue : 0 à 10**

### 5.1 Sources de Fatigue

| Événement | Gain Fatigue |
|-----------|-------------|
| Combat (une rencontre) | +1 |
| Nuit sans dormir | +2 |
| Nuit de repos interrompue | +1 |
| Manque de nourriture (par jour) | +1 |
| Manque d'eau (par jour) | +2 |
| Action physique extrême (sprint long, portage lourd…) | +1 |

### 5.2 Effets des seuils

| Fatigue | Effet |
|---------|-------|
| 3 | Désavantage sur tous les jets de Muscle et Instinct |
| 6 | Impossible de sprinter, actions doubles, Défense −2 |
| 9 | Inconscient dès la fin de la prochaine action physique |
| 10 | Effondrement immédiat |

### 5.3 Récupération

| Type | Condition | Récupère |
|------|-----------|----------|
| Court repos | 1h hors danger | −2 Fatigue |
| Long repos | Nuit complète, lieu sûr | −5 Fatigue |
| Médecine | Charge de médecine utilisée | −3 Fatigue (en plus des PV) |

## 6. Radiation

La radiation est une mécanique de progression permanente à double tranchant.

**Jauge Radiation : 0 à 20**

Elle ne descend jamais — sauf traitement médical extrêmement rare (objet unique, événement narratif).

### 6.1 Sources de radiation

| Source | Gain Rad |
|--------|---------|
| Zone légèrement irradiée (temps court) | +1 |
| Zone modérément irradiée (quelques heures) | +2 |
| Zone fortement irradiée (quelques minutes) | +3 |
| Eau contaminée consommée | +2 |
| Nourriture contaminée | +1 |
| Explosion ou artefact radioactif | MJ décide |

### 6.2 Mutations

À chaque seuil (5, 10, 15, 20 de Radiation), le personnage gagne **une mutation permanente** (jet 1d6).

Si la valeur est déjà obtenue, rejouer (ou MJ choisit une mutation thématiquement adaptée).

| d6 | Mutation | Bonus | Malus |
|----|----------|-------|-------|
| 1 | **Peau squameuse** | Armure naturelle +1 à la Défense | −1 permanent à Gueule (apparence repoussante) |
| 2 | **Membres surdéveloppés** | +1 permanent à Muscle | −1 permanent à Instinct |
| 3 | **Sens amplifiés** | Peut détecter présences dans un rayon de 50m (jet Instinct) | Désavantage en pleine lumière vive |
| 4 | **Métabolisme rapide** | +6 PV max recalculés | Consomme 2× Nourriture par jour |
| 5 | **Régénération lente** | Récupère 1 PV par heure de repos (sans médecine) | Chaque mutation gagnée réduit définitivement Gueule de 1 supplémentaire |
| 6 | **Toxicité** | Immunisé aux poisons et maladies | Ses coups à mains nues infligent +1 dégât, mais ses armes de mêlée se dégradent 2× plus vite |

> À Radiation 20 : le personnage survit, mais le MJ peut déclencher une "mutation critique" narrative (transformation visible, instabilité psychologique, etc.).

## 7. Combat

### 7.1 Initiative

En début de rencontre, chaque participant lance **1d6 + Instinct**.

Plus le résultat est élevé, plus on agit tôt. Égalité = simultané ou MJ tranche.

### 7.2 Attaque

Jet 2d6 + Instinct (tir / armes légères) ou 2d6 + Muscle (mêlée).

| Résultat | Effet |
|----------|-------|
| 10+ | Touche, inflige les dégâts de l'arme |
| 7–9 | Touche, mais coût (voir §4.2 — coûts combat) |
| 6− | Rate, MJ fait une complication |

La Défense du défenseur **n'entre pas dans le jet** — elle est utilisée uniquement pour les jets de PNJ contre les joueurs (MJ compare son jet à la Défense du joueur directement).

### 7.3 Dégâts

| Type | Dégâts |
|------|--------|
| Mains nues | 1d4 |
| Arme de fortune (batte, tuyau) | 1d6 |
| Arme de mêlée (couteau, hache) | 1d8 |
| Arme à feu légère (pistolet) | 1d10 |
| Arme à feu lourde (fusil, shotgun) | 2d6 |
| Explosif artisanal | 2d8 zone |

Les dégâts ne tiennent pas compte du nombre de succès — le jet d'attaque est séparé du jet de dégâts.

### 7.4 Armures

| Type | Bonus Défense | Pénalité |
|------|--------------|---------|
| Vêtements épais / cuir | +1 | — |
| Armure récupérée (métal) | +2 | Désavantage discrétion |
| Combinaison NBC | +1 | Protège de la radiation (−1 Rad/heure en zone) |

## 8. Munitions

Les munitions sont trackées par arme, pas par type global.

| Arme | Stock max | Consommation |
|------|-----------|-------------|
| Pistolet | 12 | 1 par tir |
| Fusil / shotgun | 8 | 1 par tir |
| Arc | 10 | 1 par tir (récupérable sur 7+) |
| Molotov | 3 | 1 par lancer |

Sur un résultat 7–9 en combat avec une arme à feu, le MJ peut choisir "perd 2 munitions" comme coût.

À 0 munitions, l'arme devient un objet de mêlée (crosse, dégâts 1d4).

## 9. Crafting

Le crafting représente la capacité à fabriquer ou réparer avec des déchets.

### 9.1 Ingrédients

Quatre types, stackables dans l'inventaire :

| Ingrédient | Sources typiques |
|-----------|-----------------|
| **Ferraille** | décombres métalliques, carcasses de voitures |
| **Tissu** | vêtements abandonnés, toiles, tentes |
| **Produits chimiques** | médicaments récupérés, carburant, acide |
| **Électronique** | appareils brisés, câblage, batteries |

### 9.2 Objets craftables (exemples)

| Objet | Ingrédients | Jet |
|-------|-------------|-----|
| Molotov | Tissu + Produits chimiques | 2d6 + Débrouille, diff 7 |
| Trousse de soins artisanale | Tissu + Produits chimiques | 2d6 + Débrouille, diff 8 |
| Armure légère récupérée | Ferraille + Tissu | 2d6 + Débrouille, diff 9 |
| Piège | Ferraille + Électronique | 2d6 + Débrouille, diff 8 |
| Radio de fortune | Ferraille + Électronique | 2d6 + Débrouille, diff 10 |

Sur un 7–9, l'objet est créé mais fragile (1 utilisation ou durabilité réduite).

### 9.3 Réparation

Réparer une arme dégradée ou un objet endommagé : 2d6 + Débrouille, coût d'ingrédients à la discrétion du MJ.

## 10. Avancement

L'avancement est narratif — le MJ décide selon les exploits accomplis, les choix difficiles, ou les étapes de l'histoire.

À chaque avancement, le joueur choisit **une** des options suivantes :
- +1 dans une stat (max +3)
- +3 PV max permanents
- Apprendre une "Technique de survie" (voir §11)

Il n'y a pas de niveaux numérotés. La progression reflète l'histoire vécue.

## 11. Techniques de survie

Les techniques remplacent les talents et sorts des autres systèmes. Chacune s'acquiert via l'avancement.

Un personnage peut avoir un nombre illimité de techniques, mais chaque acquisition coûte un choix d'avancement.

**Exemples de techniques :**

| Technique | Effet |
|-----------|-------|
| **Sens des rôdeurs** | Une fois par scène, peut demander au MJ si la zone est surveillée ou dangereuse (réponse honnête) |
| **Chirurgie de fortune** | Quand utilise une charge de médecine, soigne le maximum possible (pas de jet — full heal jusqu'à 50% ou full si 2 charges) |
| **Négociateur** | Sur un 7–9 en troc, le coût ne peut jamais être "perd de l'argent/ressources" — uniquement des complications sociales |
| **Tireur économe** | Sur un résultat 10+, ne consomme pas de munition (tir parfaitement récupéré ou économisé) |
| **Dos au mur** | Quand PV ≤ 25% du max, +2 à tous les jets de combat |
| **Récupérateur** | Quand fouille un lieu, toujours trouve au moins 1 ingrédient (même sur un 6−) |
| **Estomac d'acier** | Ne consomme que 0.5 portion d'eau et de nourriture par jour (arrondi à l'entier supérieur tous les 2 jours) |
| **Radar humain** | Immunisé à la surprise — ne peut pas se faire prendre de dos sans avoir le droit à un jet d'Instinct |

## 12. PNJ et ennemis

Les PNJ et ennemis utilisent le même cadre que les joueurs, simplifié.

Le MJ ne lance pas de jets pour les attaques de PNJ — il compare le score d'attaque (stat + roll invisible) à la **Défense** du joueur directement, ou utilise les règles de complication sur 6−.

| Tier | Stats typiques | PV | Défense |
|------|---------------|----|---------|
| Rôdeur isolé | Muscle 0, Instinct 0 | 12 | 8 |
| Scavenger armé | Muscle +1, Instinct +1 | 18 | 10 |
| Raider expérimenté | Muscle +2, Instinct +2 | 24 | 12 |
| Chef de gang | Muscle +3, Instinct +2, Gueule +2 | 30 | 13 |
| Mutant | Muscle +3, Cran +3 | 40 | 10, armure naturelle +2 |
| Créature irradiée | Muscle +4 | 50+ | MJ scale librement |

## 13. Probabilités de réussite

Pool fixe de 2d6 + modificateur.

| Mod | P(10+) | P(7-9) | P(6-) |
|-----|--------|--------|-------|
| −1 | 6% | 33% | 61% |
| 0 | 17% | 42% | 42% |
| +1 | 28% | 44% | 28% |
| +2 | 42% | 39% | 19% |
| +3 | 58% | 31% | 11% |

Un mod +3 = expert absolu dans son domaine, avec encore ~11% d'échecs — la mort peut venir de n'importe où.

## 14. Résumé rapide

* **Création** : 5 pts / 5 stats (min −1 / max +3) — PV = (Muscle + 4) × 3
* **Résolution** : 2d6 + stat → 10+ succès / 7–9 succès avec coût / 6− échec + complication
* **Avantage** : 3d6 garder 2 meilleurs — **Désavantage** : 3d6 garder 2 moins bons
* **Ressources** : Eau (5) / Nourriture (5) / Munitions (par arme) / Médecine (3) — 1 Eau + 1 Nourr. par jour
* **Fatigue** : 0–10, seuils à 3/6/9 — reset : long repos −5
* **Radiation** : 0–20, jamais baisse — mutation à chaque seuil 5/10/15/20
* **Combat** : init 1d6 + Instinct / attaque 2d6 + stat / dégâts jet séparé
* **Crafting** : 4 ingrédients + jet Débrouille — 7–9 = objet fragile
* **Avancement** : narratif — +1 stat / +3 PV / 1 technique de survie
* **0 PV** : inconscient, blessure grave — mort selon contexte narratif (MJ décide)
