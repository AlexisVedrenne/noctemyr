// Token stamp generator, opened from the character settings (GM), for a 2 x 1
// token: source image, frame, keyboard framing, failure, PNG saved in a
// "Jetons" folder and set as the token image.
import zlib from 'node:zlib';
import { test, expect } from '../fixtures/test';
import type { Campaign, Cast } from '../fixtures/data';
import { actorRow, closeNotes, openGame, openPanel, pinia, serverError } from '../fixtures/helpers';

/** Opaque PNG, red on the left half, blue on the right half. */
function makePng(w: number, h: number): Buffer {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = table[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows: Buffer[] = [];
  for (let y = 0; y < h; y++) {
    const r = Buffer.alloc(1 + w * 3);
    for (let x = 0; x < w; x++) { r[1 + x * 3] = x < w / 2 ? 220 : 30; r[3 + x * 3] = x < w / 2 ? 30 : 220; }
    rows.push(r);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

let c: Campaign;
let cast: Cast;

test.beforeAll(async ({ data }) => {
  c = await data.campaign();
  cast = await data.cast(c);
});

test.fixme('generator: 2 x 1 token, framing, failure, saved as the token image', async ({ gm, gmApi }) => {
  test.setTimeout(120_000);
  await openGame(gm, c.id);
  await openPanel(gm, 'Acteurs');
  await actorRow(gm, 'Gobelin').locator('button[aria-label="Configurer"]').click();
  await gm.locator('.q-tab', { hasText: 'Apparence' }).click();
  await gm.locator('.q-field', { hasText: 'Largeur' }).locator('input').fill('2');
  const stampBtn = gm.locator('button', { hasText: 'Créer un jeton' });
  await expect(stampBtn).toHaveCount(1);

  await stampBtn.click();
  const dlg = gm.locator('.stamp-dialog');
  await expect(dlg).toHaveAttribute('aria-label', 'Créer un jeton');
  await expect(dlg.locator('.size-info'), 'output follows the 2 x 1 token').toContainText('800 × 400 px');
  expect(await dlg.locator('canvas.preview').evaluate((el) => [(el as HTMLCanvasElement).width, (el as HTMLCanvasElement).height])).toEqual([800, 400]);
  await expect(dlg.locator('.btn-submit'), 'no source yet: create disabled').toBeDisabled();
  await expect(dlg).toContainText('Choisissez une image de départ.');
  await expect(dlg.locator('.btn-source', { hasText: 'Portrait' })).toBeDisabled();
  await expect(dlg.locator('.btn-source', { hasText: 'Image actuelle du jeton' })).toBeDisabled();
  await gm.keyboard.press('Escape');
  await expect(dlg, 'Escape closes it (nothing framed)').toHaveCount(0);
  await expect(gm.locator('.q-tab', { hasText: 'Apparence' }), 'settings stay open').toHaveCount(1);

  // Import a file, gold frame, keyboard framing.
  await stampBtn.click();
  const [chooser] = await Promise.all([
    gm.waitForEvent('filechooser'),
    dlg.locator('.btn-source', { hasText: "Fichier de l'ordinateur" }).click(),
  ]);
  await chooser.setFiles({ name: 'face.png', mimeType: 'image/png', buffer: makePng(64, 64) });
  await expect(dlg.locator('.btn-submit'), 'image loaded: create enabled').toBeEnabled();
  const gold = dlg.locator('.frame-btn', { hasText: 'Doré' });
  await gold.click();
  await expect(gold).toHaveAttribute('aria-pressed', 'true');
  const preview = dlg.locator('canvas.preview');
  const before = await preview.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await preview.focus();
  await gm.keyboard.press('ArrowRight');
  await gm.keyboard.press('+');
  await gm.keyboard.press(']');
  await expect.poll(() => preview.evaluate((el) => (el as HTMLCanvasElement).toDataURL()), { message: 'keyboard moves / zooms the image' }).not.toBe(before);
  expect((await dlg.innerText()).toLowerCase(), 'turned 15°').toContain('rotation · 15°');
  await gm.keyboard.press('Escape');
  const ask = gm.locator('.q-dialog').last();
  await expect(ask, 'Escape with a framed image asks first').toContainText('Abandonner les modifications');
  await ask.locator('button', { hasText: 'Annuler' }).click();

  // Failure, then success.
  await gm.route('**/media/upload', (r) => r.fulfill(serverError));
  await dlg.locator('.btn-submit').click();
  await expect(dlg.locator('.dialog-error'), 'failure shown in the dialog').toContainText('Erreur serveur simulée');
  await gm.unroute('**/media/upload');
  await dlg.locator('.btn-submit').click();
  await expect(dlg, 'closes after saving').toHaveCount(0);
  await closeNotes(gm);

  type Folder = { name: string; files?: { id: string; name: string }[] };
  const folders = await gmApi.must<Folder[]>('GET', `/media/folder/Character/${cast.goblin.id}`);
  const stampFolders = folders.filter((f) => f.name === 'Jetons');
  expect(stampFolders, 'a single "Jetons" folder after a failed try').toHaveLength(1);
  const file = stampFolders[0]?.files?.find((f) => f.name === 'jeton-gobelin.png');
  expect(file, 'PNG saved in the "Jetons" folder of the character').toBeTruthy();

  // The image shown in the settings (thumbnail URL) -> the full file: a centred circle.
  await expect(gm.locator('.image-thumb img')).toBeVisible();
  const shape = await gm.evaluate(async () => {
    const url = (document.querySelector('.image-thumb img')?.getAttribute('src') ?? '').replace('&thumbnail=true', '');
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const ctx = cv.getContext('2d')!; ctx.drawImage(bmp, 0, 0);
    const alpha = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3];
    return { w: bmp.width, h: bmp.height, corner: alpha(2, 2), side: alpha(60, Math.floor(bmp.height / 2)),
      centre: alpha(Math.floor(bmp.width / 2), Math.floor(bmp.height / 2)), top: alpha(Math.floor(bmp.width / 2), 30) };
  });
  expect(shape, '800 x 400, transparent corner and sides, opaque centre and top').toEqual({ w: 800, h: 400, corner: 0, side: 0, centre: 255, top: 255 });

  await gm.locator('.q-dialog .btn-submit').last().click();
  await expect.poll(() => pinia(gm, `s.character.currentCharacters.find(c => c.id === '${cast.goblin.id}')?.tokenMediaFileId ?? null`),
    { message: 'the stamp is the goblin\'s token image' }).toBe(file?.id);
});
