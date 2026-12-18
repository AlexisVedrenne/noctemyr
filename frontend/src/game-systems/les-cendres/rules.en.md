# Les Cendres

Post-apocalyptic survival: 5 attributes as modifiers, 2d6 + modifier, three outcomes on every roll (success, success at a cost, failure with a complication). Resources, Fatigue, Radiation and permanent mutations.

## 1. Philosophy

* Survival first — resources matter as much as HP
* Three outcomes on every action: success, costly success, failure + complication
* Mutations change the character permanently and for good
* No classes — skills grow out of the story and the choice of stats
* Death is not automatic, but the world is hostile and bad decisions cost a lot

The world is in ruins. Survivors make do with what they have. Every roll asks a concrete question: does it work, and does it cost something?

## 2. Characters

### 2.1 Stats

| Stat | Covers | Derived |
| --- | --- | --- |
| **Muscle** | melee, lifting, breaking in, taking hits | HP = (Muscle + 4) × 3 |
| **Instinct** | dodging, stealth, shooting, reflexes | — |
| **Wits** (Débrouille) | searching, tinkering, field medicine, lockpicking | — |
| **Mouth** (Gueule) | trading, intimidation, bluffing, leadership | — |
| **Nerve** (Cran) | resisting fear, desperate situations, staying on your feet | — |

**Each stat is a modifier**, not a dice pool. Value: **−1 to +3**.

**Creation**: 5 points to spread freely. At most +3 per stat, at least −1.

### 2.2 Derived stats

| Derived | Formula |
| --- | --- |
| **Max HP** | (Muscle + 4) × 3 |
| **Defence** | 8 + Instinct + armour bonus |
| **Max load** | (Muscle + 3) × 3 kg |

## 3. Survival resources

Survival resources are the heart of the system. Managing them is what playing "Les Cendres" means.

| Resource | Max stock | Use | At 0 |
| --- | --- | --- | --- |
| **Water** | 5 portions | 1 per day | −1 to every Muscle and Instinct roll per day without water |
| **Food** | 5 rations | 1 per day | Fatigue builds up ×2 per day without food |
| **Ammo** | per weapon (see §8) | 1 per shot | firearm / bow unusable |
| **Medicine** | 3 charges | 1 per heal | cannot heal above 50% of max HP |

> Daily use: the GM marks the passing of time. A session rarely lasts less than a day in game.

## 4. Resolving actions

### 4.1 The basic roll

Every uncertain action is resolved with: **2d6 + matching stat**

| Result | Outcome |
| --- | --- |
| **10+** | Full success — it works, at no cost |
| **7–9** | Success at a cost — it works, but the GM imposes a consequence |
| **6−** | Failure — it misses, and the GM adds a complication |

### 4.2 Possible costs on a 7–9

The GM picks from the list matching the action. Always one cost per 7–9.

**Combat**
- Takes damage in return (the defender strikes back)
- Uses extra ammo (×2)
- Exposed — the next enemy has the advantage
- Succeeds but draws attention (noise, light, signal)

**Searching / Exploring**
- Finds something but loses time (uses an extra resource)
- Triggers a danger (prowlers, trap, unstable building)
- Finds half of what they were looking for

**Tinkering / Field medicine**
- It works but it is fragile — reduced durability (1 use)
- Uses twice the ingredients
- Takes much longer than expected (the GM moves the clock forward)

**Trading / Mouth**
- The deal holds but the NPC asks for something unexpected in return
- The NPC agrees, but someone else saw it — rumour, reputation
- Loses the trust of another NPC present

**Nerve**
- Holds on but takes a mental scar (next similar situation: −1 to the roll)
- Holds on but shakes — an involuntary movement everyone can see

### 4.3 Complications on a 6−

On a failure, the GM adds a "complication" — something gets worse.

Examples:
- A danger appears (prowlers alerted, structure collapses, enemy closes in)
- A resource is lost or damaged
- An ally is put in danger
- The situation worsens in a way that cannot be undone

Failure does not stop the story — it pushes it in an unfavourable direction.

### 4.4 Advantage / Disadvantage

Favourable situations (ally, preparation, surprise): **advantage** = roll 3d6, keep the 2 best.

Unfavourable situations (badly wounded, total darkness, exhausted): **disadvantage** = roll 3d6, keep the 2 worst.

## 5. Fatigue

Fatigue is a gradual loss of abilities.

**Fatigue gauge: 0 to 10**

### 5.1 Sources of Fatigue

| Event | Fatigue gained |
| --- | --- |
| Combat (one encounter) | +1 |
| Night without sleep | +2 |
| Interrupted night of rest | +1 |
| Lack of food (per day) | +1 |
| Lack of water (per day) | +2 |
| Extreme physical effort (long sprint, heavy carrying…) | +1 |

### 5.2 Thresholds

| Fatigue | Effect |
| --- | --- |
| 3 | Disadvantage on every Muscle and Instinct roll |
| 6 | Cannot sprint, double actions, Defence −2 |
| 9 | Unconscious at the end of the next physical action |
| 10 | Collapses at once |

### 5.3 Recovery

| Type | Condition | Recovers |
| --- | --- | --- |
| Short rest | 1 h out of danger | −2 Fatigue |
| Long rest | full night, safe place | −5 Fatigue |
| Medicine | one medicine charge used | −3 Fatigue (on top of the HP) |

## 6. Radiation

Radiation is a permanent, double-edged progression.

**Radiation gauge: 0 to 20**

It never goes down — except through extremely rare medical treatment (unique item, story event).

### 6.1 Sources of radiation

| Source | Rad gained |
| --- | --- |
| Lightly irradiated area (short time) | +1 |
| Moderately irradiated area (a few hours) | +2 |
| Heavily irradiated area (a few minutes) | +3 |
| Contaminated water drunk | +2 |
| Contaminated food | +1 |
| Explosion or radioactive artefact | GM decides |

### 6.2 Mutations

At each threshold (5, 10, 15, 20 Radiation), the character gains **one permanent mutation** (roll 1d6).

If the result was already gained, roll again (or the GM picks a fitting mutation).

| d6 | Mutation | Upside | Downside |
| --- | --- | --- | --- |
| 1 | **Scaly skin** | Natural armour +1 Defence | −1 Mouth for good (repulsive look) |
| 2 | **Overgrown limbs** | +1 Muscle for good | −1 Instinct for good |
| 3 | **Heightened senses** | Can sense presences within 50 m (Instinct roll) | Disadvantage in bright light |
| 4 | **Fast metabolism** | +6 max HP | Eats 2× food per day |
| 5 | **Slow regeneration** | Recovers 1 HP per hour of rest (no medicine) | Each new mutation lowers Mouth by 1 more, for good |
| 6 | **Toxicity** | Immune to poisons and diseases | Bare-hand hits deal +1 damage, but melee weapons wear out 2× faster |

> At Radiation 20: the character survives, but the GM can trigger a story "critical mutation" (visible transformation, mental instability, etc.).

## 7. Combat

### 7.1 Initiative

At the start of an encounter, every participant rolls **1d6 + Instinct**.

Higher acts earlier. Tie = simultaneous, or the GM decides.

### 7.2 Attack

Roll 2d6 + Instinct (shooting / light weapons) or 2d6 + Muscle (melee).

| Result | Effect |
| --- | --- |
| 10+ | Hits, deals the weapon's damage |
| 7–9 | Hits, but at a cost (see §4.2 — combat costs) |
| 6− | Misses, the GM adds a complication |

The defender's Defence **is not part of the roll** — it is only used when NPCs attack players (the GM compares their roll with the player's Defence directly).

### 7.3 Damage

| Type | Damage |
| --- | --- |
| Bare hands | 1d4 |
| Makeshift weapon (bat, pipe) | 1d6 |
| Melee weapon (knife, axe) | 1d8 |
| Light firearm (pistol) | 1d10 |
| Heavy firearm (rifle, shotgun) | 2d6 |
| Home-made explosive | 2d8 area |

Damage does not depend on the number of successes — the attack roll and the damage roll are separate.

### 7.4 Armour

| Type | Defence bonus | Drawback |
| --- | --- | --- |
| Thick clothes / leather | +1 | — |
| Salvaged armour (metal) | +2 | Disadvantage on stealth |
| NBC suit | +1 | Protects from radiation (−1 Rad / hour in a zone) |

## 8. Ammo

Ammo is tracked per weapon, not by type.

| Weapon | Max stock | Use |
| --- | --- | --- |
| Pistol | 12 | 1 per shot |
| Rifle / shotgun | 8 | 1 per shot |
| Bow | 10 | 1 per shot (recovered on 7+) |
| Molotov | 3 | 1 per throw |

On a 7–9 in combat with a firearm, the GM can pick "loses 2 ammo" as the cost.

At 0 ammo, the weapon becomes a melee object (stock, 1d4 damage).

## 9. Crafting

Crafting is the knack of making or fixing things out of junk.

### 9.1 Ingredients

Four kinds, stacked in the inventory:

| Ingredient | Typical sources |
| --- | --- |
| **Scrap** | metal debris, car wrecks |
| **Cloth** | abandoned clothes, canvas, tents |
| **Chemicals** | salvaged medicine, fuel, acid |
| **Electronics** | broken devices, wiring, batteries |

### 9.2 Craftable items (examples)

| Item | Ingredients | Roll |
| --- | --- | --- |
| Molotov | Cloth + Chemicals | 2d6 + Wits, diff 7 |
| Home-made first-aid kit | Cloth + Chemicals | 2d6 + Wits, diff 8 |
| Salvaged light armour | Scrap + Cloth | 2d6 + Wits, diff 9 |
| Trap | Scrap + Electronics | 2d6 + Wits, diff 8 |
| Makeshift radio | Scrap + Electronics | 2d6 + Wits, diff 10 |

On a 7–9, the item is made but fragile (1 use or reduced durability).

### 9.3 Repair

Repairing a worn weapon or a damaged item: 2d6 + Wits, ingredients cost at the GM's discretion.

## 10. Advancement

Advancement follows the story — the GM decides, based on deeds, hard choices or story milestones.

At each advancement, the player picks **one** of:
- +1 in a stat (max +3)
- +3 max HP for good
- Learn a "Survival technique" (see §11)

There are no numbered levels. Growth mirrors the story lived.

## 11. Survival techniques

Techniques replace the talents and spells of other systems. Each one is gained through advancement.

A character can have any number of techniques, but each one costs an advancement choice.

**Sample techniques:**

| Technique | Effect |
| --- | --- |
| **Prowler sense** | Once per scene, can ask the GM whether the area is watched or dangerous (honest answer) |
| **Field surgery** | When using a medicine charge, heals the most possible (no roll — up to 50%, or full with 2 charges) |
| **Negotiator** | On a 7–9 when trading, the cost can never be "loses money / resources" — only social complications |
| **Thrifty shooter** | On a 10+, uses no ammo (shot recovered or saved) |
| **Back to the wall** | At 25% of max HP or less, +2 to every combat roll |
| **Scavenger** | When searching a place, always finds at least 1 ingredient (even on a 6−) |
| **Iron stomach** | Uses only 0.5 portion of water and food per day (rounded up every 2 days) |
| **Human radar** | Cannot be surprised — never caught from behind without an Instinct roll |

## 12. NPCs and enemies

NPCs and enemies use the same frame as the players, simplified.

The GM does not roll NPC attacks — they compare the attack score (stat + hidden roll) with the player's **Defence** directly, or use the complication rules on 6−.

| Tier | Typical stats | HP | Defence |
| --- | --- | --- | --- |
| Lone prowler | Muscle 0, Instinct 0 | 12 | 8 |
| Armed scavenger | Muscle +1, Instinct +1 | 18 | 10 |
| Seasoned raider | Muscle +2, Instinct +2 | 24 | 12 |
| Gang leader | Muscle +3, Instinct +2, Mouth +2 | 30 | 13 |
| Mutant | Muscle +3, Nerve +3 | 40 | 10, natural armour +2 |
| Irradiated creature | Muscle +4 | 50+ | scaled freely by the GM |

## 13. Odds of success

A fixed pool of 2d6 + modifier.

| Mod | P(10+) | P(7–9) | P(6−) |
| --- | --- | --- | --- |
| −1 | 6% | 33% | 61% |
| 0 | 17% | 42% | 42% |
| +1 | 28% | 44% | 28% |
| +2 | 42% | 39% | 19% |
| +3 | 58% | 31% | 11% |

A +3 mod = absolute expert in their field, still with ~11% failures — death can come from anywhere.

## 14. Quick summary

* **Creation**: 5 pts / 5 stats (min −1 / max +3) — HP = (Muscle + 4) × 3
* **Resolution**: 2d6 + stat → 10+ success / 7–9 success at a cost / 6− failure + complication
* **Advantage**: 3d6 keep the 2 best — **Disadvantage**: 3d6 keep the 2 worst
* **Resources**: Water (5) / Food (5) / Ammo (per weapon) / Medicine (3) — 1 Water + 1 Food per day
* **Fatigue**: 0–10, thresholds at 3/6/9 — long rest −5
* **Radiation**: 0–20, never goes down — a mutation at each threshold 5/10/15/20
* **Combat**: init 1d6 + Instinct / attack 2d6 + stat / separate damage roll
* **Crafting**: 4 ingredients + Wits roll — 7–9 = fragile item
* **Advancement**: story-driven — +1 stat / +3 HP / 1 survival technique
* **0 HP**: unconscious, badly wounded — death depends on the story (GM decides)

The sheet itself is in French for now (French names in brackets above).
