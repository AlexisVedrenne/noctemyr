// Notifications of the chat on the map: one per message, gone after a few seconds.
import { test, expect } from './fixtures/test';
import { mapPoint, openGame, pinia } from './fixtures/helpers';

test('a secret roll of the GM shows one notification, which goes away by itself', async ({ gm, player, data }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await expect(async () => {
    const p = await mapPoint(gm, 125, 125);
    await gm.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(gm, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await gm.locator('.sg-tokenbar').getByRole('button', { name: 'Fiche' }).click();

  // From the sheet the GM always rolls in secret: result for the GM, a masked notice for the player.
  await gm.locator('.sheet-root').last().locator('.stat-card', { hasText: 'Force' }).click();
  const [mine, theirs] = [gm.locator('.chat-toast'), player.locator('.chat-toast')];
  await expect(mine.first()).toBeVisible();
  await expect(theirs.locator('.ct-masked')).toHaveCount(1);
  await expect.poll(() => pinia<number>(gm, 's.chat.messages.length')).toBe(1);
  await expect(mine).toHaveCount(1);

  // A second roll: two notifications, then none.
  await gm.locator('.sheet-root').last().locator('.stat-card', { hasText: 'Force' }).click();
  await expect(mine).toHaveCount(2);
  await expect(mine).toHaveCount(0, { timeout: 12_000 });
  await expect(theirs).toHaveCount(0, { timeout: 12_000 });
});
