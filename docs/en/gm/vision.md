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

The following is not sent to their browser:

- hidden hit points, hidden names and secret rolls;
- private notes and journal, hidden pins;
- the sheet and inventory of your characters. A player only knows the [Defense of their target](/gm/combat#what-players-see), if you allow it, and the share of health a Boss has left;
- the tokens their character cannot see: too far, behind a wall or a closed door. The server sends them as they come into view, give or take one cell.

A player's page still receives the walls and the placed lights, because it draws the fog with them: a player who knows how to dig into their browser can guess the layout of the level, not where your creatures are. For tokens to stay secret, set the vision of the characters: a token without vision sees everything. A player without a token on the level only receives those of the other players when the fog is on, and all of them when it is off.
