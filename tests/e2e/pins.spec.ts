// A pin with a wide zone and a token in it: the token comes first, the pin opens on the ground around it.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { mapPoint, openGame, pinia } from './fixtures/helpers';
import { API } from './fixtures/env';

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

/** The smallest PDF: one empty page. */
const PDF = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';

test('PDF pin: the GM and the player get the file itself, not the app, even with the service worker of the installed app', async ({ gm, player, data, accounts }) => {
  const c = await data.campaign();
  await data.cast(c);
  const pin = await data.gmApi.must<{ id: string }>('POST', '/mappin', {
    mapStageId: c.stageId, posX: 600, posY: 400, title: 'Compte rendu', type: 'PDF', isClickable: true, triggerOnApproach: false, triggerRadius: 0.5, isVisibleToPlayers: true,
  });
  const form = new FormData();
  form.append('file', new Blob([PDF], { type: 'application/pdf' }), 'compte-rendu.pdf');
  form.append('entityId', pin.id);
  form.append('entityType', 'MapPin');
  const up = await fetch(`${API}/media/upload/file`, { method: 'POST', headers: { Authorization: `Bearer ${accounts.gm.token}` }, body: form });
  expect(up.ok, await up.clone().text()).toBe(true);
  const file = (await up.json()) as { id?: string; media?: { id: string } };
  const { data: pins } = await data.gmApi.call<Record<string, unknown>[]>('GET', `/mappin/stage/${c.stageId}`);
  await data.gmApi.must('PUT', `/mappin/${pin.id}`, { ...pins[0], mediaFileId: file.id ?? file.media?.id });

  for (const page of [gm, player]) {
    await openGame(page, c.id, { tokens: 3 });
    await expect.poll(() => pinia<string | null>(page, 'Object.values(s.mapPin.pinsByStage).flat()[0]?.mediaFileId ?? null')).toBeTruthy();
    await expect(async () => {
      await click(page, 600, 400);
      await expect(viewer(page)).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 15_000 });
    const src = (await viewer(page).locator('iframe').getAttribute('src'))!;
    // A blob: address is a file already in the page; an address of the server would go through the service worker.
    expect(src).toMatch(/^blob:/);
    expect(await page.evaluate(async (u) => (await (await fetch(u)).text()).slice(0, 8), src)).toBe('%PDF-1.4');
  }
});
