// A member whose place at the table changes while the game is open.
import { test, expect } from './fixtures/test';
import { openGame } from './fixtures/helpers';

test('a player made GM rejoins at once with the GM panels; removed, they leave the game', async ({ player, data, gmApi, accounts }) => {
  const c = await data.campaign();
  const member = { idCampaign: c.id, idPlayer: accounts.player.id };
  await openGame(player, c.id);
  // Connected first: a change sent before would be missed.
  await expect(player.locator('.member:not(.member--off)', { hasText: accounts.player.pseudo })).toBeVisible();
  const actors = player.locator('.sg-sidebar [role="tab"][aria-label="Acteurs"]');
  await expect(actors).toHaveCount(0);

  // The server closes the connection: under 8 s = rejoined at once, not by the 15 s retry.
  await gmApi.must('PUT', '/campaign/player/role', { ...member, role: 'GameMaster' });
  await expect(actors).toHaveCount(1, { timeout: 8_000 });

  // Same connection object after the return: its events still arrive.
  await gmApi.must('DELETE', '/campaign/player', member);
  await expect(player.getByText('Vous avez été retiré de cette campagne.')).toBeVisible();
  await expect(player).toHaveURL(/#\/campaign$/);
});
