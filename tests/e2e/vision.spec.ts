// Vision ranges are in cells, whatever the size of the grid (they used to count 50 px per cell).
import { test, expect } from './fixtures/test';
import { openGame } from './fixtures/helpers';

for (const grid of [100, 40]) {
  test(`a vision of 4 cells reaches 4 cells on a grid of ${grid} px`, async ({ player, data, gmApi }) => {
    const c = await data.campaign({ gridSize: grid });
    const at = (cells: number) => cells * grid;
    const aria = await data.character(c, 'Aria', { owner: 'player' });
    await data.updateCharacter(aria.id, { visionEnabled: true, visionRangeMeters: 4, visionAngleDeg: 360 });
    // Centre of Aria: (2.5, 2.5) cells.
    await data.token(aria.id, c.stageId, at(2), at(2));
    const door = (x1: number, y1: number, x2: number, y2: number) =>
      gmApi.must('POST', `/map/stage/${c.stageId}/walls`, {
        x1: at(x1), y1: at(y1), x2: at(x2), y2: at(y2), type: 'door', isDoorOpen: false, isDoorLocked: false,
      });
    await door(6, 2, 6, 3); // 3.5 cells to the right: in sight
    await door(2, 7, 3, 7); // 4.5 cells below: too far
    // A fighter 2.8 cells away diagonally: its turn mark shows only if its token is seen.
    const goblin = await data.character(c, 'Gobelin');
    const token = await data.token(goblin.id, c.stageId, at(4), at(4));
    const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
    await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: token, initiative: 10 });

    await openGame(player, c.id, { tokens: 2 });
    await expect(player.locator('.cbo-ring'), 'goblin 2.8 cells away: seen').toHaveCount(1);
    await expect(player.locator('.door-btn'), 'only the door 3.5 cells away').toHaveCount(1);

    // One more cell of vision: the second door too.
    await data.updateCharacter(aria.id, { visionRangeMeters: 5 });
    await expect(player.locator('.door-btn')).toHaveCount(2, { timeout: 15_000 });
  });
}
