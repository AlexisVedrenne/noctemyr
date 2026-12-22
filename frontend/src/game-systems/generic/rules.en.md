# Generic

A **custom** system: it has no rules of its own. The GM describes their game (stats, skills, gauges, defense, dice) and every sheet of the campaign follows. To play a game Noctaris does not know, or your own rules.

## The essentials

- **The GM sets the game up** in the campaign settings, **System** tab › *Open the game editor*.
- **A roll**: click a stat on the sheet, the result goes to the chat.
- **Two ways to read a roll**, chosen by the GM: *die + value* or *under the value*.
- **HP** are always there: combat, damage and healing, boss bars.

## 1. The GM's settings

Campaign settings › **System** tab › **Open the game editor**. The editor opens full screen: the settings on the left, **the sheet's preview** on the right (with sample values and a few rolls), updated at each change. Once saved, changes reach every player's sheet at once.

### Stats and skills

Sorted in **groups** (up to 6): for instance *Stats* and *Skills*, or *Attributes*, *Knowledge*, *Powers*. Each line has a **name** and a **starting value**, the one of a new sheet. 60 lines at most in all.

The **first group** shows as medallions at the top of the sheet; the others as lists.

Removing a line hides it from the sheets; created again, it starts from its starting value.

### Bonus added to the die

In *die + value* mode, each group picks what is added to the die:

| Setting | Bonus | Example |
|---|---|---|
| The value | the value as is | Strength 3 → +3 |
| D&D style | (value − 10) ÷ 2, rounded down | Strength 14 → +2, Strength 9 → −1 |
| Half | value ÷ 2, rounded down | Strength 7 → +3 |
| None | nothing: the die only | the value is for the GM |

A classic: *Stats* D&D style (values 3 to 18) and *Skills* with their value. On the sheet, the medallion shows the bonus large and the value small. The initiative follows its line's bonus.

### Gauges

**HP** are always there. The GM adds up to **4 gauges**: name, colour and starting maximum (Mana, Sanity, Stress, Ammo…).

**Computed maximum**: the maximum of the HP or of a gauge can follow a stat: **base + stat × factor** (rounded down), with a factor the GM picks (0.5, 2, 5…). Examples: *HP = 10 + Constitution × 2*, *Sanity = Power × 5*. It changes by itself when the stat changes. On the sheet, a click on the maximum sets an **adjustment of this character only** (level, item…); the formula shows on hover. Without a stat, the maximum is typed on each sheet.

### Defense

An optional value the GM names (AC, Parry, Dodge…). It shows on the selected token's bar.

### Initiative

The **initiative die** (d4 to d100) and the line added to it, or nothing. The server rolls everyone's initiative when the fight starts.

## 2. Reading a roll

### Die + value

The result is **the die + the line's bonus** (the value, or what the group's setting makes of it), against a difficulty the GM states. With 1d20: *Stealth 3* rolls 1d20 + 3.

| Difficulty | Suggested target (1d20) |
|---|---|
| Easy | 8 |
| Medium | 12 |
| Hard | 16 |
| Heroic | 20 |

The number of dice can change (2d6, 3d6…), for results closer to the average.

### Under the value

Roll **1d100** (or 1d20): **a success when the result is lower than or equal to the value**. The chat says so: *success (≤ 45)* or *failure (> 45)*. Example: *Stealth 45* succeeds on 01 to 45.

The GM can give a bonus or a penalty by asking to roll against half, or double, the value.

## 3. The sheet

- **At the top**: HP and gauges (− / + buttons, maximum changed with a click), the defense in its shield.
- **First group as medallions**, the others as lists: a click rolls (the formula shows on hover); − / + on hover change the value.
- **The character's own lines**: *Add to…* under each group adds a talent of this character only (Lockpicking, Elvish…), marked with a star, rolled with the group's bonus.
- **Abilities**: name, description (a click on the name opens it) and an **optional roll** (e.g. *Fireball: 3d6*), sent to the chat with a click. Formula: *NdM+K*, as in the chat.

The GM's rolls are **secret** (only GMs see the result), as on the other sheets.

## 4. Combat

- **Initiative**: the die and the bonus of the line chosen by the GM.
- **HP**: damage and healing from the Combat panel, on several targets.
- **Hidden HP**: the campaign's setting applies as for the other systems.

## 5. Tips

- **An existing game**: copy its stats into the groups and pick its die. The detailed rules stay those of your book.
- **Keep it simple**: 4 to 6 stats and about ten skills read well on a phone.
