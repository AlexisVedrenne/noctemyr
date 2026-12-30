# Walls, doors, roofs, stairs

These tools are on the left, in **Prepare** mode (<kbd>2</kbd>).

<Shot name="tool-walls" alt="The wall tools, open over the inn" width="620px" />

## Drawing walls

1. Choose a type.
2. Hold <kbd>Ctrl</kbd> and click to place each point. The next wall starts from the last point.
3. <kbd>Esc</kbd> to stop.

Ends snap to nearby walls. **Snap to grid** also puts them on the cells.

| Type | Stops tokens | Stops sight and light |
|---|---|---|
| **Solid wall** | yes | yes |
| **Door**, closed | yes | yes |
| **Door**, open | no | no |
| **Window** | yes, when closed | no |
| **Invisible wall** | yes | no |

The invisible wall is for obstacles you can see over: a ravine, a counter, a grate.

**Select** lets you move a wall or one of its ends, and delete it with <kbd>Del</kbd>.

::: tip Close the corners
A gap of a few pixels between two walls lets sight through. Let the ends snap together.
:::

## Doors and windows

- **Click**: open or close. Players can too, if it is not locked.
- **Right-click**: lock or unlock.
- **Double-click**: choose the sound. Wood, metal, stone, magic or cell.

What the players see changes at once. They only hear the doors they see.

## Roofs

A **roof** shelters an area from the weather: no rain, snow or fog under it, and no cloud shadow. Players do not see it.

- **Double-click in a room** closed by your walls: the roof takes its shape. Doors and windows close it, even open; invisible walls do not count.
- **Dragging** draws a rectangle. **Clicking** corner by corner draws a shape; double-click or <kbd>Enter</kbd> closes it.
- Once selected, drag its corners. Double-click an edge to add a corner, a corner to remove it.

If the room is not closed, the wall ends to join light up for a few seconds. A small gap, under a quarter of a cell, does not matter.

A roof covers one room: double-click in each of them. It does not follow walls you move afterwards.

## Stairs and passages

A **portal** connects two levels, of the same map or of another.

1. **Portal** tool, then click on the map.
2. Give a name, an icon and the **target level**.
3. **Return portal**: if you choose a portal of the target level, tokens arrive on it. Otherwise they arrive at the spawn point of the level.

For stairs that work both ways, place a portal at each end and choose the other one as the return.

A player clicks the icon to take their token there. **Drag** moves the portal, **right-click** changes it.
