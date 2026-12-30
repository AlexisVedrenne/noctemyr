// A pin with a wide zone and a token in it: the token comes first, the pin opens on the ground around it.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { mapPoint, openGame, pinia } from './fixtures/helpers';

const viewer = (page: Page) => page.locator('.pin-viewer');
const selected = (page: Page) => pinia<string | null>(page, 's.token.selected.tokenId');
async function click(page: Page, x: number, y: number, button: 'left' | 'right' = 'left') {
  const p = await mapPoint(page, x, y);
  await page.mouse.click(p.x, p.y, { button });
}

test('token in the zone of a pin: a click selects it, a drag moves it, its menu opens; the pin opens beside it', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  // Zone of 2 cells (100 px) around (190, 125): Aria (100 to 150) is inside, the goblins are not.
  await gmApi.must('POST', '/mappin', {
    mapStageId: c.stageId, posX: 190, posY: 125, title: 'Registre', type: 'Text', content: 'Une page arrachée', icon: 'mdi-map-marker',
    isClickable: true, triggerOnApproach: false, triggerRadius: 2, isVisibleToPlayers: true,
  });
  for (const page of [player, gm]) {
    await openGame(page, c.id, { tokens: 3 });
    await expect.poll(() => pinia<number>(page, 'Object.values(s.mapPin.pinsByStage).flat().length')).toBe(1);
    // The camera settles before the first click.
    await expect(async () => {
      await click(page, 125, 125);
      expect(await selected(page)).toBe(cast.ariaToken);
    }).toPass({ timeout: 15_000 });
    await expect(viewer(page)).toHaveCount(0);
    await click(page, 190, 190);
    await expect(viewer(page)).toContainText('Une page arrachée');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
  }

  // The GM: right click on the token, then a drag; the pin stays where it is.
  await click(gm, 125, 125, 'right');
  await expect(gm.locator('.radial-item').first()).toBeVisible();
  await gm.keyboard.press('Escape');
  await expect(gm.locator('.radial-item')).toHaveCount(0);
  const [from, to] = [await mapPoint(gm, 125, 125), await mapPoint(gm, 125, 225)];
  await gm.mouse.move(from.x, from.y);
  await gm.mouse.down();
  await gm.mouse.move(to.x, to.y, { steps: 8 });
  await gm.mouse.up();
  await expect.poll(() => pinia<number>(gm, `Object.values(s.token.tokensByStage).flat().find(t => t.id === '${cast.ariaToken}').positionY`)).toBe(200);
  expect(await pinia<string>(gm, "(p => `${p.posX},${p.posY}`)(Object.values(s.mapPin.pinsByStage).flat()[0])")).toBe('190,125');
});
