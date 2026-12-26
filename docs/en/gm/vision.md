# Vision and fog of war

Two separate things:

- **Vision** decides what a player is allowed to see. It always works.
- **Fog** is the veil that hides the rest. It is turned on level by level.

## A character's vision

Character configuration › **Vision** › **Vision enabled**.

- **Range**, in cells.
- **Angle**: 360° to see all around.
- **Mode**: basic, darkvision, blindsight, truesight. Each mode tints what the player sees. Blindsight and truesight always cover 360°.

::: warning Vision forgotten
Without vision, a player only sees the cell around their token. It is the first thing to check when someone says "I see nothing".
:::

A player sees with the token they selected. With none selected, they see with all their tokens together. Walls, closed doors and distance always apply.

## Seeing like a player

You see everything. **Select a token** to see what that character sees, then press <kbd>Esc</kbd> to deselect.

## Fog of war

Level configuration › **Fog**.

- **Fog of war**: what nobody has explored is hidden.
- **Progressive exploration**: what was seen stays visible, darkened. Exploration is remembered for each character, from one session to the next.
- **Opacities**: how much each area is hidden.
- **Colour**: black, or a shade of mist.
- **Resolution**: the lower it is, the lighter it is for modest computers.

**Resetting the fog** erases the exploration of every character on that level. There is no way back.

## What players cannot see

Hit points hidden in the combat tracker, private notes and journal entries, hidden pins, hidden names and secret rolls are not sent to their browser.

However, a player's page receives the position of every token of the level and the sheets of the opponents: it uses them for vision, for the Boss bar and for a target's Defense. The screen does not show them, but a player who knows how to dig into their browser can read them.
