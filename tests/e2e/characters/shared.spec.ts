// Characters shared across the campaigns of a world: the GM adds a character of
// campaign A to campaign B ("Partagé" badge), one sheet seen live in both, the
// sync switch, then removes it from B. GM in B, player in A.
import { test, expect } from '../fixtures/test';
import { unique, type Campaign, type Cast } from '../fixtures/data';
import { actorRow, failOn, openGame, openPanel, pinia, rowAction } from '../fixtures/helpers';
import { Api } from '../fixtures/api';

let a: Campaign;
let b: Campaign;
let cast: Cast;

test.beforeAll(async ({ data }) => {
  a = await data.campaign({ name: unique('Campagne A') });
  cast = await data.cast(a);
  b = await data.campaign({ name: unique('Campagne B'), worldId: a.worldId, withPlayer: false });
});

test('add to another campaign, shared sheet, sync switch, remove', async ({ gm, player, gmApi, accounts }) => {
  test.setTimeout(120_000);
  await openGame(gm, b.id);
  await openGame(player, a.id);
  await openPanel(gm, 'Acteurs');

  const addBtn = gm.locator('.actors-panel').getByRole('button', { name: "Ajouter un personnage de l'univers" });
  await expect(addBtn, '"add a character of the world" named').toHaveCount(1);
  const fits = await gm.evaluate(() => {
    const p = document.querySelector('.actors-panel')!.getBoundingClientRect();
    const c = document.querySelector('.actors-panel .ap-create')!.getBoundingClientRect();
    return c.right <= p.right + 0.5 && c.left >= p.left;
  });
  expect(fits, 'the "Personnage" button fits inside the panel').toBe(true);

  // The dialog lists the characters of the world's other campaigns.
  await addBtn.click();
  const dlg = gm.getByRole('dialog', { name: "Ajouter un personnage de l'univers" });
  await expect(dlg.locator('.cand-name').first()).toBeVisible();
  const cands = await dlg.locator('.cand-name').allInnerTexts();
  expect(cands).toContain('Aria');
  expect(cands).toContain('Gobelin');
  await expect(dlg.locator('.cand').first(), 'each one says where it is').toContainText(`Dans : ${a.name}`);
  await gm.keyboard.press('Escape');
  await expect(dlg, 'Escape closes').toHaveCount(0);

  await addBtn.click();
  await dlg.locator('.cand', { hasText: 'Aria' }).click();
  await expect(dlg.locator('.owner-box'), 'its player is not in B: told').toContainText(accounts.player.pseudo);
  await expect(dlg.locator('.owner-box .q-checkbox'), 'offered to add them, checked').toHaveAttribute('aria-checked', 'true');
  const ADD = '**/api/character/*/campaign/*';
  await gm.route(ADD, failOn('POST'));
  await dlg.getByRole('button', { name: 'Ajouter à la campagne' }).click();
  await expect(dlg.locator('.dialog-error')).toContainText('Erreur serveur simulée');
  await expect(dlg.locator('.cand--selected'), 'choice kept').toHaveCount(1);
  await gm.unroute(ADD);
  await dlg.getByRole('button', { name: 'Ajouter à la campagne' }).click();
  await expect(dlg).toHaveCount(0);

  const ariaRow = actorRow(gm, 'Aria');
  await expect(ariaRow).toHaveCount(1);
  await expect(ariaRow.locator('.ar-badge--shared')).toContainText('Partagé');
  expect((await new Api(accounts.player.token).call('GET', `/character/all/campaign/${b.id}`)).status, 'its player became a member of B').toBe(200);

  // One sheet: edited from B, the player sees it live in A.
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet?campaignId=${b.id}`, { pvCurrent: 3 });
  await expect.poll(async () => {
    const sheet = await pinia<string | null>(player, `s.character.currentCharacters.find(c => c.id === '${cast.aria.id}')?.sheetData ?? null`);
    return sheet ? JSON.parse(sheet).pvCurrent : null;
  }, { message: 'sheet edited from B, seen live in A' }).toBe(3);

  // Settings: "Personnage partagé" section and the sync switch.
  await rowAction(gm, 'Aria', 'Configurer');
  const cfg = gm.locator('.char-config');
  const sharedBox = cfg.getByRole('region', { name: 'Personnage partagé' });
  await expect(sharedBox).toContainText(`Aussi dans : ${a.name}`);
  const toggle = sharedBox.getByRole('switch', { name: 'Synchronisé avec les autres campagnes' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(sharedBox, 'this campaign has its own sheet').toContainText('propre fiche');
  await expect(cfg, 'form kept whole (type still set)').not.toContainText('Type requis');

  await toggle.click();
  const confirm = gm.locator('.q-dialog').last();
  await expect(confirm, 'sync back on asks first').toContainText('Synchroniser de nouveau');
  await confirm.getByRole('button', { name: 'Synchroniser' }).click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(sharedBox).toContainText('communs');
  await expect(cfg).not.toContainText('Type requis');
  await gm.keyboard.press('Escape');
  await expect(cfg, 'Escape closes the settings').toHaveCount(0);

  // Not its origin here: only "remove from this campaign", never "delete".
  await expect(ariaRow.locator('button[aria-label="Retirer de cette campagne"]')).toHaveCount(1);
  await expect(ariaRow.locator('button[aria-label="Supprimer"], button[aria-label="Supprimer partout"]')).toHaveCount(0);
  await rowAction(gm, 'Aria', 'Retirer de cette campagne');
  const rm = gm.locator('.q-dialog').last();
  await expect(rm, 'says where it stays').toContainText(`Il reste dans : ${a.name}`);
  await rm.getByRole('button', { name: 'Retirer de la campagne' }).click();
  await expect(actorRow(gm, 'Aria'), 'removed from B').toHaveCount(0);
  expect(await pinia(player, `s.character.currentCharacters.some(c => c.id === '${cast.aria.id}')`), 'still in A for the player').toBe(true);
});
