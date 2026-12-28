# D20 Express

A very light system for test games, one-shots and prototypes: 4 attributes, one d20, and off you go.

## At a glance

- **Roll**: 1d20 + attribute, against a difficulty set by the GM.
- **Attack**: 1d20 + Strength (melee) or + Agility (ranged), against the target's Defence.
- **HP**: 20 + 2 × Strength. **Defence**: 10 + Agility + armour.
- **Initiative**: 1d20 + Agility.

## 1. Making a character

### Attributes

Spread the **point pool** over the 4 attributes. It is **6** by default; the GM can change it on the sheet (1 to 12).

| Attribute | Used for |
| --- | --- |
| **Strength** (Force) | melee, power, HP |
| **Agility** (Agilité) | dodging, shooting, stealth, reflexes, initiative |
| **Mind** (Esprit) | magic, perception, knowledge |
| **Social** | charm, intimidation, persuasion |

### Computed values

| Value | Formula |
| --- | --- |
| **Hit points** | 20 + 2 × Strength |
| **Defence** | 10 + Agility + armour bonus (armour can lower Agility) |
| **Mana** | 10; 10 + Mind with the *Born mage* talent |

The sheet does the maths for you.

### Gear

Pick a weapon and, if your Strength allows it, an armour.

| Weapon | Damage | Requires |
| --- | --- | --- |
| Dagger | 1d4 | — |
| Sword | 1d6 | Strength 1 |
| Heavy axe | 1d8 | Strength 3 |
| Bow | 1d6 | Agility 1 |

Unarmed: 1d4.

| Armour | Defence | Agility | Requires |
| --- | --- | --- | --- |
| Light | +1 | — | Strength 1 |
| Medium | +2 | −1 | Strength 2 |
| Heavy | +3 | −2 | Strength 3 |

### Talent

Each character may pick **one talent**.

| Talent | Effect |
| --- | --- |
| **Berserker** | *Rage*: +2 damage on its attacks while its HP are below half of the maximum (and above 0). The sheet shows the rage as soon as it starts |
| **Marksman** (Tireur) | +2 to ranged attacks |
| **Born mage** (Mage né) | Mana = 10 + Mind |
| **Nimble** (Agile) | +2 to initiative |

## 2. Resolving an action

When a character tries something risky, they roll **1d20 + the matching attribute**. The GM sets the difficulty:

| Difficulty | Value |
| --- | --- |
| Easy | 10 |
| Medium | 15 |
| Hard | 20 |
| Extreme | 25 |

Clicking an attribute on the sheet rolls it in the chat.

## 3. Combat

### Initiative

Everyone rolls **1d20 + Agility** (+2 with *Nimble*). Highest goes first. The app rolls it when the combat starts.

### The turn

On their turn, a character can **move** and take **one action**: attack, cast a spell, use a technique or an item, run, help an ally, hide…

### Attack and damage

- **To hit**: 1d20 + Strength (melee) or 1d20 + Agility (ranged). If the result is **equal to or higher than** the target's Defence, the attack hits.
- **Damage**: weapon die + Strength (melee) or + Agility (ranged). At least 1.

### Criticals

- **Natural 20**: double damage.
- **Natural 1**: the GM picks a complication (weapon stuck, fall, lost action, ally hit…).

### At 0 HP

The character falls unconscious. Each turn, they roll 1d20:

| Result | Effect |
| --- | --- |
| 10 or more | stabilised |
| 2 to 9 | loses their turn |
| natural 1 | dead |

An ally can stabilise them with a Mind roll, difficulty 10.

## 4. Techniques

Each character has **3 technique slots**. A technique costs mana.

| Technique | Cost | Effect |
| --- | --- | --- |
| Mighty blow | 1 | +1d4 damage |
| War cry | 1 | allies +1 to attack this turn |
| First aid | 1 | heals 1d4 HP (out of combat) |
| Intimidation | 1 | one enemy −2 to attack |
| Dodge | 2 | +2 Defence this turn |
| Riposte | 2 | 1d6 counter-attack if the enemy misses |
| Precise shot | 2 | ignores 3 points of Defence |
| Parry | 3 | cancels one incoming attack |

## 5. Magic

If magic is turned on in the sheet, the character knows **one spell per tier**. Casting: **1d20 + Mind**, against the target's Defence or a GM difficulty.

| Tier | Spell | Cost | Effect |
| --- | --- | --- | --- |
| 1 | Bolt | 1 | 1d4 + Mind damage |
| 1 | Frost | 1 | 1d4 damage, target slowed |
| 1 | Lightning | 1 | 1d4 damage, target −2 to attack |
| 2 | Heal | 2 | restores 1d8 HP |
| 2 | Shield | 2 | +3 Defence for 1 turn |
| 2 | Mystic bond | 2 | target held for 1 turn |
| 3 | Explosion | 3 | 1d10 + Mind, area |
| 3 | Storm | 3 | 2d6 to every nearby enemy |
| 3 | Resurrection | 3 | a target at 0 HP comes back with 1d8 HP |


## 6. Advancement

After a session, the GM can grant one of:

- one more point in the pool (up to 12);
- a new spell, a new technique or another talent.
