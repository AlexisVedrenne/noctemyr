import { expect, type Page } from '@playwright/test';

/** Opens the game page of the campaign and waits until the level is shown. */
export async function openGame(page: Page, campaignId: string): Promise<void> {
  await page.goto(`/#/game/${campaignId}`);
  await expect(page.locator('.scene-title')).toBeVisible({ timeout: 20_000 });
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

/** Answers a route with a server error, for the error paths of the UI. */
export const serverError = { status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Erreur serveur simulée' }) };
