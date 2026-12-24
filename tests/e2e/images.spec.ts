// The map and the token faces are drawn from downloaded files: their address must hold with the front and the
// API on one address ("/api"), as in the Docker images (24 Dec 2026: "/api/api/media/file", black maps).
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures/test';
import { openGame } from './fixtures/helpers';

const icon = (size: number) => readFileSync(new URL(`../../frontend/public/icons/icon-${size}x${size}.png`, import.meta.url));

test('the player gets the image of the map and of a token', async ({ player, data, gmApi }) => {
  const c = await data.campaign();
  const aria = await data.character(c, 'Aria', { owner: 'player' });
  const folder = await data.characterFolder(aria.id, 'Images');
  const mapImage = await gmApi.upload(folder, 'carte.png', icon(512));
  const face = await gmApi.upload(folder, 'aria.png', icon(192));
  await data.updateCharacter(aria.id, { mediaFileId: face.id });
  const maps = await gmApi.must<{ stages: Record<string, unknown>[] }[]>('GET', `/map/${c.id}/all`);
  await gmApi.must('PUT', '/map/stage/save/config', { ...maps[0]!.stages[0], mediaFileId: mapImage.id });
  await data.token(aria.id, c.stageId, 100, 100);

  const full: Record<string, number> = {};
  const failed: string[] = [];
  player.on('response', (r) => {
    const url = new URL(r.url());
    if (!url.pathname.includes('/media/file/')) return;
    if (r.status() >= 400) failed.push(`${r.status()} ${url.pathname}`);
    else if (r.request().resourceType() === 'xhr') full[url.pathname.split('/').pop()!] = r.status();
  });
  await openGame(player, c.id, { tokens: 1 });
  await expect.poll(() => [mapImage.id, face.id].filter((id) => !full[id]), { message: 'images drawn on the map' }).toEqual([]);
  expect(failed).toEqual([]);
});
