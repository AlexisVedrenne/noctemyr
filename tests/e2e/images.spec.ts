// The map and the token faces are drawn from downloaded files: their address must hold with the front and the
// API on one address ("/api"), as in the Docker images (24 Dec 2026: "/api/api/media/file", black maps).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { mapPoint, openGame } from './fixtures/helpers';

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

/** Colour [r, g, b] shown at a map point: what is drawn is on a canvas, only the picture of the page tells. */
async function colourAt(page: Page, x: number, y: number): Promise<number[]> {
  const at = await mapPoint(page, x, y);
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(async ({ data, px, py }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return [...context.getImageData(px, py, 1, 1).data].slice(0, 3);
  }, { data: shot, px: Math.round(at.x), py: Math.round(at.y) });
}
const isRed = ([r, g, b]: number[]) => r! > 150 && g! < 110 && b! < 110;
const light = (rgb: number[]) => rgb.reduce((sum, v) => sum + v, 0);

test('a level without an image: the GM sees its walls, and its night falls on the tokens', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  await gmApi.must('POST', `/map/stage/${c.stageId}/walls`, { x1: 510, y1: 325, x2: 890, y2: 325, type: 'solid', isDoorOpen: false, isDoorLocked: false });
  const goblin = await data.character(c, 'Gobelin');
  await data.token(goblin.id, c.stageId, 600, 500);
  await openGame(gm, c.id, { tokens: 1 });
  await gm.getByRole('button', { name: 'Préparer' }).click();
  await expect.poll(async () => isRed(await colourAt(gm, 700, 325)), { message: 'wall drawn' }).toBe(true);
  // One more, live.
  await gmApi.must('POST', `/map/stage/${c.stageId}/walls`, { x1: 510, y1: 425, x2: 890, y2: 425, type: 'solid', isDoorOpen: false, isDoorLocked: false });
  await expect.poll(async () => isRed(await colourAt(gm, 700, 425)), { message: 'new wall drawn' }).toBe(true);

  const day = light(await colourAt(gm, 606, 540));
  expect(day).toBeGreaterThan(100);
  const stage = await gmApi.must<Record<string, unknown>>('GET', `/map/stage/${c.stageId}`);
  await gmApi.must('PUT', '/map/stage/save/config', { ...stage, dayNightEnabled: true, timeOfDay: 0 });
  await expect.poll(async () => light(await colourAt(gm, 606, 540)), { message: 'token in the dark' }).toBeLessThan(day * 0.7);
});

test('from a level with an image to one without: the first image goes, the walls of the second show, and back', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  const folder = await data.characterFolder((await data.character(c, 'Aria')).id, 'Images');
  const picture = await gmApi.upload(folder, 'carte.png', icon(512));
  const map = async () => (await gmApi.must<{ stages: { id: string; level: number }[] }[]>('GET', `/map/${c.id}/all`))[0]!;
  await gmApi.must('PUT', '/map/stage/save/config', { ...(await map()).stages[0], mediaFileId: picture.id, name: 'Avec' });
  // Another size too: every layer of the map changes with it.
  await gmApi.must('POST', `/map/stage/${c.mapId}`, { name: 'Sans', level: 1, width: 1200, height: 900 });
  const bare = (await map()).stages.find((s) => s.level === 1)!;
  await gmApi.must('POST', `/map/stage/${bare.id}/walls`, { x1: 310, y1: 325, x2: 690, y2: 325, type: 'solid', isDoorOpen: false, isDoorLocked: false });

  await openGame(gm, c.id);
  await gm.getByRole('button', { name: 'Préparer' }).click();
  const middle = async () => light(await colourAt(gm, 480, 480));
  const background = 60;
  await expect.poll(middle, { message: 'image shown' }).toBeGreaterThan(background);
  const goTo = async (from: string, to: string) => {
    await gm.locator('.tb-level', { hasText: from }).click();
    await gm.locator('.q-menu .q-item', { hasText: to }).click();
    await expect(gm.locator('.tb-level')).toHaveText(to);
  };
  await goTo('Avec', 'Sans');
  await expect.poll(async () => isRed(await colourAt(gm, 500, 325)), { message: 'wall of the level without an image' }).toBe(true);
  expect(await middle(), 'image of the other level gone').toBeLessThan(background);
  await goTo('Sans', 'Avec');
  await expect.poll(middle, { message: 'image back' }).toBeGreaterThan(background);
  expect(isRed(await colourAt(gm, 500, 325)), 'wall of the other level gone').toBe(false);
});
