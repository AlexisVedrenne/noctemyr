import { expect, type Locator, type Page, type Route } from '@playwright/test';

/** Opens the game page of the campaign and waits until the level is shown. */
export async function openGame(page: Page, campaignId: string, opts: { tokens?: number } = {}): Promise<void> {
  await page.goto(`/#/game/${campaignId}`);
  // Top bar of the game, then the map of the level (the page shows it once loaded).
  await expect(page.locator('.sg-topbar')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.map-stage')).toBeVisible({ timeout: 20_000 });
  if (opts.tokens) {
    await expect.poll(() => pinia<number>(page, 'Object.values(s.token.tokensByStage).flat().length'), { timeout: 15_000 })
      .toBeGreaterThanOrEqual(opts.tokens);
  }
}

/**
 * Reads the Pinia state of the page: `expr` is evaluated with `s` = the state of
 * every store (e.g. `s.token.tokens.length`). For checks the screen cannot show
 * (positions on the canvas, data behind the Pixi layers).
 */
export async function pinia<T = unknown>(page: Page, expr: string): Promise<T> {
  return page.evaluate(`(() => {
    const s = document.querySelector('#q-app').__vue_app__.config.globalProperties.$pinia.state.value;
    return ${expr};
  })()`) as Promise<T>;
}

/** A character of the current campaign, as the page knows it (null if absent). */
export const characterOf = <T = Record<string, unknown>>(page: Page, name: string) =>
  pinia<T | null>(page, `s.character.currentCharacters.find(c => c.name === ${JSON.stringify(name)}) ?? null`);

/** Answers a route with a server error, for the error paths of the UI. */
export const serverError = { status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Erreur serveur simulée' }) };

/** Route handler: server error for one HTTP method, the real server otherwise. */
export const failOn = (method: string) => (route: Route) =>
  route.request().method() === method ? route.fulfill(serverError) : route.continue();

/** Matches an API route by its path, whatever the query (?campaignId=, ?tokenId=...). */
export const apiPath = (suffix: string) => (url: URL) => url.pathname.endsWith(suffix);

/** Screen point of a map point (map pixels), through the pan / zoom of the map. */
export async function mapPoint(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(([wx, wy]) => {
    const el = document.querySelector('.map-stage') as HTMLElement;
    const r = el.getBoundingClientRect();
    const m = /scale\(([\d.]+)\)/.exec(el.style.transform);
    const k = m ? Number(m[1]) : 1;
    return { x: r.left + wx * k, y: r.top + wy * k };
  }, [x, y] as const);
}

/** Right-clicks the token at a map point and picks an item of its radial menu. */
export async function tokenMenu(page: Page, x: number, y: number, item: string): Promise<void> {
  const target = page.locator(`.radial-item[aria-label="${item}"]`);
  await expect(async () => {
    const p = await mapPoint(page, x, y);
    await page.mouse.click(p.x, p.y, { button: 'right' });
    await expect(target).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 15_000 });
  await target.click();
}

/** Text of the notifications on screen, joined. */
export async function notes(page: Page): Promise<string> {
  return (await page.locator('.q-notification').allInnerTexts()).map((x) => x.replace(/\n/g, ' ')).join(' | ');
}

/** Closes the notifications that have a close button (some may be leaving already). */
export async function closeNotes(page: Page): Promise<void> {
  for (const b of await page.locator('.q-notification button').all()) await b.click({ timeout: 1_000 }).catch(() => {});
}

/** Opens a panel of the game's side rail (Acteurs, Cartes, Chat, Combat...). */
export async function openPanel(page: Page, name: string): Promise<void> {
  const tab = page.locator(`.sg-sidebar [role="tab"][aria-label="${name}"]`);
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
  await expect(page.locator('.sg-sidebar [role="tabpanel"]')).toBeVisible();
}

/** Row of a character in the actors panel. */
export const actorRow = (page: Page, name: string): Locator =>
  page.locator('.ar', { has: page.locator('.ar-name', { hasText: new RegExp(`^${name}$`) }) });

/** Clicks an action of a character's row: they show when the row is hovered. */
export async function rowAction(page: Page, name: string, action: string): Promise<void> {
  const row = actorRow(page, name);
  await row.hover();
  await row.getByRole('button', { name: action, exact: true }).click();
}

/** Clicks an option of the open list (q-select / q-menu). */
export async function pickOption(page: Page, text: string | RegExp): Promise<void> {
  await page.locator('.q-menu .q-item', { hasText: text }).first().click();
}

/** Bounding box of a locator, which must be on screen. */
export async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('element not on screen');
  return b;
}
