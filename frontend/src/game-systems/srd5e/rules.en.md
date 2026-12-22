# 5E (SRD 5.2.1)

The fifth edition rules as published in the **System Reference Document 5.2.1**: six abilities, a d20, Advantage and Disadvantage. The sheet works out everything the rules derive.

> This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Compatible with fifth edition. Game terms are those of the official SRD 5.2.1.

## At a glance

- **D20 Test**: 1d20 + modifier (+ Proficiency Bonus if proficient), against a Difficulty Class or an Armor Class.
- **Advantage**: two d20, keep the higher. **Disadvantage**: two d20, keep the lower.
- **Modifier** = (score − 10) / 2, rounded down.
- **Proficiency Bonus**: +2 at level 1, +3 at level 5, +4 at level 9, +5 at level 13, +6 at level 17.

## 1. The sheet

### Identity

The top of the sheet shows the class crest, level, species, background and XP. **Edit** opens the window where you pick the **class**, **level** (1 to 20), **species**, **background** and XP. The sheet derives:

| Choice | What the sheet derives |
| --- | --- |
| Class | Hit Point Die, the two proficient saving throws, spellcasting ability and spell slots |
| Level | Proficiency Bonus, Hit Point maximum, number of Hit Point Dice, spell slots |
| Species | size, Speed, Darkvision; Dwarf: Dwarven Toughness (+1 Hit Point maximum per level) |
| Background | proficiency in its two skills; its feat, tools and ability scores are recalled under the identity |

XP are written apart; the sheet shows the next level's threshold, but you level up yourself.

### The twelve classes

| Class | Hit Point Die | Saving throws | Spells |
| --- | --- | --- | --- |
| Barbarian | d12 | Strength, Constitution | — |
| Bard | d8 | Dexterity, Charisma | Charisma |
| Cleric | d8 | Wisdom, Charisma | Wisdom |
| Druid | d8 | Intelligence, Wisdom | Wisdom |
| Fighter | d10 | Strength, Constitution | — |
| Monk | d8 | Strength, Dexterity | — |
| Paladin | d10 | Wisdom, Charisma | Charisma |
| Ranger | d10 | Strength, Dexterity | Wisdom |
| Rogue | d8 | Dexterity, Intelligence | — |
| Sorcerer | d6 | Constitution, Charisma | Charisma |
| Warlock | d8 | Wisdom, Charisma | Charisma (Pact Magic) |
| Wizard | d6 | Intelligence, Wisdom | Intelligence |

### Species and backgrounds

| Species | Size | Speed | Darkvision |
| --- | --- | --- | --- |
| Dragonborn | M | 30 ft. | 60 ft. |
| Dwarf | M | 30 ft. | 120 ft. |
| Elf | M | 30 ft. | 60 ft. |
| Gnome | S | 30 ft. | 60 ft. |
| Goliath | M | 35 ft. | — |
| Halfling | S | 30 ft. | — |
| Human | M or S | 30 ft. | — |
| Orc | M | 30 ft. | 120 ft. |
| Tiefling | M or S | 30 ft. | 60 ft. |

| Background | Skills | Feat | Tools |
| --- | --- | --- | --- |
| Acolyte | Insight, Religion | Magic Initiate (Cleric) | Calligrapher's Supplies |
| Criminal | Sleight of Hand, Stealth | Alert | Thieves' Tools |
| Sage | Arcana, History | Magic Initiate (Wizard) | Calligrapher's Supplies |
| Soldier | Athletics, Intimidation | Savage Attacker | One kind of Gaming Set |

Other species traits, class features and feats go in the **Features** tab (with a uses counter recharged by a Short or Long Rest). Guided character creation comes in a later version.

## 2. Abilities, saving throws, skills

- The six abilities are **medallions**: the modifier large, the score below (a click on the score changes it), the saving throw under the name. The 18 skills follow in two columns, ordered by ability; hovering an ability lights its skills.
- Click a **medallion** for a check, **Save** for a saving throw, a **skill** for a skill check.
- The **diamond** in front of a saving throw or a skill shows proficiency: empty = none, gold = proficient, red ringed with gold = **Expertise** (Proficiency Bonus doubled). A click changes it (except the class's saving throws and the background's skills, always proficient; "Bkg." = given by the background).
- **Passive Perception** = 10 + Wisdom (Perception) bonus.

## 3. Rolls

- **Click** = normal roll, **Shift + click** = Advantage, **Ctrl + click** = Disadvantage.
- The **Disadvantage / Normal / Advantage** switch at the top of the sheet applies to every roll (handy on a touch screen); it stays in view when the sheet scrolls.
- In the combat panel and on a phone, the narrow sheet shows icons instead of words (▼ d20 ▲, sword = Damage, heart = Healing, campfire = Short Rest, moon = Long Rest…); the full name appears on hover.
- The chat shows both d20; the one left aside is struck through. A natural 20 is shown as a critical, a 1 as a failure.
- The GM's rolls are secret.

## 4. Combat

| Value | Formula |
| --- | --- |
| Armor Class | armor worn (Light: base + Dex; Medium: base + Dex, max 2; Heavy: base), else Unarmored Defense: 10 + Dex (Barbarian: + Con; Monk: + Wis, no Shield), or a typed value; Shield +2 **with Shield training**; other bonus (magic armor, ring…) |
| Initiative | Dexterity modifier + other bonus (Disadvantage in armor without training) |
| Speed | the species', + bonus; −10 feet in an armor whose Strength you lack |

### Equipment

The **Combat** tab starts with the **armor** (the 12 SRD armors) and the **Shield**; a click on the **AC** opens the same settings. The sheet applies the SRD rules by itself:

- **Armor Training** (the class's): without it, Disadvantage on every Strength and Dexterity D20 Test (initiative too, even when the server rolls it in combat) and no spellcasting;
- a **Shield** without training gives no +2;
- **Strength** required (Chain Mail 13, Splint and Plate 15): Speed −10 feet otherwise;
- **Stealth**: Disadvantage in the armors that say so.

A Disadvantage forced by the rules is marked ▼ on the row (the reason on hover) and applies to the roll; it **cancels** a chosen Advantage (the roll is then normal, as the rule says).

### Weapons

**Add an SRD weapon**: the 38 SRD weapons, with damage, properties (their official text on hover), weight and cost. Each weapon gives its buttons:

- **To hit** = d20 + modifier + Proficiency Bonus (if the class is proficient with it) + magic bonus. The modifier: Strength in melee (thrown weapons too), Dexterity at range, the better of both for a Finesse weapon;
- **Damage** = the weapon's dice + the same modifier + magic bonus; **2 hands** for a Versatile weapon; **Bonus** for the extra attack of a Light weapon (no modifier unless it's negative);
- **Heavy** weapon with Strength (melee) or Dexterity (ranged) below 13: Disadvantage on the attack;
- **magic bonus** +1 to +3 (wand on the row).

**Weapon Mastery** (Barbarian, Fighter, Paladin, Ranger, Rogue): the sheet counts how many kinds the class has at its level; click a weapon's mastery to use it (proficient weapons only, Melee weapons for the Barbarian). Its text is on hover; the **Topple DC** and **Graze** damage are computed. The choices may change when you finish a Long Rest.

### Other attacks

For a weapon outside the SRD or an attack spell, add an attack: name, ability (or the spellcasting one), proficiency, damage ("1d8", "2d6+1"), damage type. The sheet computes:

- **attack** = d20 + modifier + Proficiency Bonus (if proficient) + other bonus;
- **damage** = dice + modifier (if ticked) + bonus.

When the combat target is chosen, the roll names it with its AC. **Critical Hit**: when the kept d20 shows 20, the next damage button doubles the dice (not the modifiers).

### Spellcasting

In the **Spells** tab, for a spellcasting class: **spell save DC** = 8 + modifier + Proficiency Bonus, **spell attack** = modifier + Proficiency Bonus, and the class table's **spell slots** (full casters; Paladin and Ranger; the Warlock's Pact Magic, regained on a Short Rest). A click on a slot spends or regains it.

## 5. Hit Points and rests

- **Hit Point maximum**: level 1 = top of the Hit Point Die + Con; every later level = fixed value (half the die + 1) or the die roll, + Con, at least 1 per level. A Constitution change applies to every level. A click on the maximum picks the method and takes the rolls.
- **Damage**: **Temporary Hit Points** go first. Damage taken at 0 HP is a Death Saving Throw failure; damage of at least the maximum kills.
- **Short Rest**: spend Hit Point Dice (die + Con, at least 1 HP); Pact Magic and Short Rest features come back.
- **Long Rest**: all HP and Hit Point Dice, spell slots and features; Exhaustion −1; Temporary HP end. A rest needs at least 1 HP to start.
- Damage and healing from the combat panel follow the same rules.

### At 0 HP

**Death Saving Throws**: 10 or higher = success, lower = failure; natural 1 = two failures; natural 20 = you regain 1 HP. Three successes: Stable. Three failures: dead. Any healing resets both. The **Roll** button makes the roll and updates the sheet.

### Exhaustion

Each level takes 2 off every D20 Test (the sheet applies it, initiative included) and 5 feet off Speed. At level 6 the character dies. A Long Rest removes one level.

### Heroic Inspiration

One at a time: spend it to reroll a die you just rolled.

## 6. The rest of the sheet

Coins (CP, SP, EP, GP, PP), weapon, armor and tool training, languages and notes, in the **Features** tab.
