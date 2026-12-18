# Vestigia

Un système narratif libre : pas de liste de compétences ni de sorts, le joueur décrit son intention et le MJ la traduit en jet. Pool de d10, un dé sur deux réussit.

## 1. Philosophie générale

* Liberté totale d'action (pas de liste de compétences ou de sorts)
* Résolution par interprétation + mécanique simple
* Pouvoirs définis par l'intention du joueur, pas par des capacités fixes
* Progression continue sans plafond (style shonen)

Le joueur décrit ce qu'il veut faire. Le MJ traduit en mécanique.

## 2. Structure des personnages

### 2.1 Attributs

| Attribut     | Couvre                                       | Dérivé                            |
| ------------ | -------------------------------------------- | --------------------------------- |
| Force        | frapper, briser, projeter, soulever          | —                                 |
| Agilité      | esquiver, acrobaties, précision, discrétion  | —                                 |
| Intelligence | analyse, déduction, magie, stratégie         | Endurance = 20 + Intelligence × 3 |
| Instinct     | percevoir, réagir, survivre, pister          | —                                 |
| Présence     | intimider, persuader, inspirer               | —                                 |
| Vitalité     | endurer, tenir debout, récupérer             | PV = 30 + Vitalité × 2            |

**1 point dans un attribut = +1d10 au pool pour les actions correspondantes.**

### 2.2 Affinité (ce que le personnage MANIPULE)

L'affinité est un **tag narratif uniquement** — pas une stat, pas une valeur numérique, pas de dés.

Elle définit ce qu'un personnage peut *tenter*, pas à quel point il réussit.

Exemples : Feu · Gravité · Chair · Lumière et Ombre · Temps · Vide · Métal · etc.

Sans affinité : impossible de tenter des actions surnaturelles. En combat direct, un guerrier et un mage de même niveau de stats sont **mécaniquement équivalents**.

### 2.3 Ressources

| Ressource  | Calcul                    | Représente                                 |
| ---------- | ------------------------- | ------------------------------------------ |
| PV         | 30 + Vitalité × 2         | résistance physique totale                 |
| Endurance  | 20 + Intelligence × 3     | capacité à utiliser son affinité           |
| Résistance | 0 par défaut              | absorption de dégâts (équipement/pouvoirs) |

## 3. Création de personnage

* **7 points** à répartir librement entre les 6 attributs
* Minimum **0** par attribut, maximum **2** par attribut à la création
* 1 affinité choisie (tag narratif) ou aucune

**Exemples de distributions :**

| Build               | Force | Agilité | Intelligence | Instinct | Présence | Vitalité |
| ------------------- | ----- | ------- | ------------ | -------- | -------- | -------- |
| Spécialiste léger   | 2     | 1       | 1            | 1        | 1        | 1        |
| Double spécialiste  | 2     | 2       | 1            | 1        | 1        | 0        |
| Triple spécialiste  | 2     | 2       | 2            | 1        | 0        | 0        |

**Exemple — guerrier du feu :**
> Force 2 / Agilité 2 / Intelligence 1 / Instinct 1 / Présence 1 / Vitalité 0 — Affinité Feu
> PV = 30 / Endurance = 23

## 4. Résolution des actions

### 4.1 Jet de dés

Pool de **d10**.

> Nombre de dés = **4 (base)** + valeur de l'attribut utilisé

L'affinité n'ajoute pas de dés — elle détermine uniquement ce qu'on peut tenter.

### 4.2 Succès

* **≤ 5** sur un d10 = 1 succès (50% par dé)
* **> 5** = échec sur ce dé

### 4.3 L'attribut dépend de l'intention

L'attribut reflète *comment* le personnage agit, pas *quoi* il fait.

Exemple avec l'affinité Feu :

| Action                       | Attribut     |
| ---------------------------- | ------------ |
| Tir précis de flamme         | Intelligence |
| Explosion brute              | Force        |
| Réaction instinctive de feu  | Instinct     |
| Intimidation par flammes     | Présence     |

## 5. Paliers de difficulté

| Difficulté    | Succès requis |
| ------------- | ------------- |
| Simple        | 1             |
| Standard      | 2             |
| Difficile     | 3             |
| Extrême       | 4             |
| Cataclysmique | 5             |
| Légendaire    | 7             |
| Mythique      | 10            |

Légendaire et Mythique sont réservés aux situations épiques.

Le MJ peut également décider librement de la difficulté.

## 6. Initiative

En début de combat, chaque participant lance **1d20**.

* Plus le résultat est élevé, plus on agit tôt.
* Égalité → le MJ tranche (ou simultané selon la situation).

## 7. Utilisation de l'affinité

Chaque utilisation coûte de l'Endurance. Le coût est payé **qu'on réussisse ou non**.

| Échelle de l'action         | Coût Endurance     |
| --------------------------- | ------------------ |
| Action standard             | 1                  |
| Action puissante            | 2–3 (MJ juge)      |
| Action massive / hors-norme | MJ décide          |

Coût déterminé en fonction de la difficulté du jet.

À **0 Endurance** : affinité inutilisable jusqu'au repos.

## 8. Dégâts

Le jet de toucher et le jet de dégâts sont **séparés**. Les stats et le nombre de succès n'influencent pas les dégâts.

| Type                  | Exemples                          | Dégâts de base |
| --------------------- | --------------------------------- | -------------- |
| Mains nues            | poings, arts martiaux             | 1d6            |
| Arme légère           | dague, couteau, matraque          | 1d8            |
| Arme standard         | épée, hache, lance                | 2d6            |
| Arme lourde           | épée à 2 mains, marteau de guerre | 3d6            |
| Arc / Arbalète        | projectile mécanique              | 1d8            |
| Arme à feu légère     | pistolet, revolver                | 2d8            |
| Arme à feu lourde     | fusil, shotgun                    | 3d6+2          |
| Pouvoir (affinité)    | selon intention + contexte        | MJ décide      |

## 9. Zéro PV

0 PV = **inconscient et blessure très grave**. Pas de mort automatique.

Le MJ décide si la situation entraîne la mort selon le contexte narratif.

## 10. Réaction défensive

Quand une action réussit contre un personnage, le défenseur a **3 secondes (temps réel)** pour déclarer une réaction.

* Peut tenter **n'importe quoi** : esquiver, parer, utiliser son affinité, se mettre à couvert, etc.
* Le MJ fixe la difficulté selon ce qui est tenté.
* Le défenseur lance son pool (attribut approprié).

| Résultat               | Conséquence                                              |
| ---------------------- | -------------------------------------------------------- |
| Succès ≥ seuil MJ      | Réaction réussie — MJ décide de l'effet (dégâts nuls / réduits / repositionnement…) |
| Succès < seuil MJ      | Réaction partielle — MJ décide d'une réduction ou complication |
| Aucune réaction (3s)   | Prend le hit dans son intégralité                        |

## 11. Résistance

**Base = 0 pour tout le monde.** Monte via équipement ou pouvoirs.

| Source                       | Résistance                    |
| ---------------------------- | ----------------------------- |
| Armure légère                | +1                            |
| Armure lourde                | +2                            |
| Armure exceptionnelle        | +3                            |
| Pouvoir défensif (affinité)  | +X pour 1 round (MJ fixe X)  |
| Créature / boss              | MJ scale librement            |

La résistance soustrait des succès au jet d'attaque. Ne s'applique pas aux jets sociaux, de perception ou d'exploration.

## 12. Modificateurs situationnels

| Situation                                        | Modificateur |
| ------------------------------------------------ | ------------ |
| Conditions favorables (allié, surprise, prépa)   | +1 à +2 dés  |
| Conditions défavorables (aveugle, chaos, terrain) | −1 à −3 dés |

Le MJ juge au cas par cas.

## 13. Ennemis et PNJ

Les ennemis utilisent **les mêmes stats** que les joueurs. Le MJ construit librement selon le niveau souhaité. À titre d'exemple :

| Tier          | Stats typiques              | PV     | Résistance |
| ------------- | --------------------------- | ------ | ---------- |
| Sbire         | 0–1 partout                 | 20–22  | 0          |
| Soldat        | 1–2 dans 2–3 stats          | 22–26  | 1          |
| Élite         | 2–3 dans 3–4 stats          | 26–32  | 2          |
| Boss          | 3–6 dans plusieurs stats    | 35–50+ | 3–5        |
| Légendaire    | 8+ dans les stats clés      | 60+    | 6+         |

## 14. Récupération

| Type            | Condition                     | Récupère                        |
| --------------- | ----------------------------- | ------------------------------- |
| Court repos     | quelques minutes, hors combat | toute l'Endurance               |
| Long repos      | nuit complète                 | tous les PV + toute l'Endurance |
| Soin (affinité) | jet affinité appropriée       | MJ décide les PV récupérés      |

## 15. Probabilités de réussite

Pool = 4 (base) + valeur stat. Succès = ≤ 5 sur d10 (50% par dé).

| Stat | Pool  | Diff 0 | Diff 1 | Diff 2 | Diff 3 | Diff 4 | Diff 5 |
| ---- | ----- | ------ | ------ | ------ | ------ | ------ | ------ |
| 0    | 4d10  | 100%   | 94%    | 69%    | 31%    | 6%     | 0%     |
| 1    | 5d10  | 100%   | 97%    | 81%    | 50%    | 19%    | 3%     |
| 2    | 6d10  | 100%   | 98%    | 89%    | 66%    | 34%    | 11%    |
| 3    | 7d10  | 100%   | 99%    | 94%    | 77%    | 50%    | 23%    |
| 4    | 8d10  | 100%   | 100%   | 96%    | 86%    | 64%    | 36%    |
| 5    | 9d10  | 100%   | 100%   | 98%    | 91%    | 75%    | 50%    |
| 6    | 10d10 | 100%   | 100%   | 99%    | 95%    | 83%    | 62%    |

Sachant que Stat 6 est quasiment un niveau **divin**.
Plus les joueurs sont forts, plus ils rencontrent des ennemis avec de la Résistance, pour garder l'équilibre.

## 16. Résumé rapide

* **Création** : 7 pts / 6 attributs (min 0 / max 2) / 1 affinité tag ou aucune
* **PV** : 30 + Vitalité × 2 — **Endurance** : 20 + Intelligence × 3
* **Résistance** : 0 par défaut + équipement/pouvoirs
* **Pool** : 4d10 (base) + valeur de l'attribut utilisé
* **Succès** : ≤ 5 sur chaque d10 (50% par dé)
* **Paliers** : 1 (Simple) → 10 (Mythique)
* **Initiative** : 1d20, plus haut = premier
* **Dégâts** : jet séparé selon arme — stats et succès n'influencent pas
* **Affinité** : coût 1 Endurance (standard) / 2–3 (puissant) / MJ (massif)
* **Réaction** : 3 secondes pour déclarer — MJ fixe difficulté — silence = dégâts pleins
* **0 PV** : inconscient + blessure très grave — mort selon MJ
* **Récupération** : court repos → Endurance / long repos → tout
* **Réussite partielle** : seuil non atteint → MJ décide (partiel / complication / effet involontaire)
* **Progression** : MJ décide selon exploits narratifs
