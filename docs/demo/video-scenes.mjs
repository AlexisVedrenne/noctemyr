import { CELL, TOKENS_AT } from './layout.mjs';

// What the film shows, in order. Each scene prepares its page, then `run` is what gets filmed.
const TEXT = {
  fr: { sky: 'Des cartes qui vivent', door: 'Chacun voit ce que voit son personnage', sheet: 'Des fiches qui calculent', fight: 'Des combats en direct', end: 'Libre, gratuit, chez vous', call: 'Essayez sans compte : demo.noctemyr.com', credit: 'Cartes : Dyson Logos · Portraits : Justin Nichol, artistes de Battle for Wesnoth' },
  en: { sky: 'Maps that come alive', door: 'You see what your character sees', sheet: 'Sheets that do the maths', fight: 'Combat, live', end: 'Free, open source, self-hosted', call: 'Try it without an account: demo.noctemyr.com', credit: 'Cartography by Dyson Logos · Portraits: Justin Nichol, Battle for Wesnoth artists' },
};

export default {
  async 'sky'(c) {
    const inn = c.stage('inn');
    await c.sky(inn, { weatherType: 'none', timeOfDay: 16.5, cloudDensity: 0.35 });
    const page = await c.open(c.users.gm, `/#/game/${c.campaign}`);
    await page.keyboard.press('h');
    await c.closeUp(page, 9.1, 6.6, 6);
    return { page, async run() {
      await c.caption(page, TEXT[c.lang].sky);
      for (let t = 16.5; t <= 21.6; t += 0.17) { void c.users.gm.put(`/map/stage/${inn.id}/time`, { timeOfDay: t }); await c.wait(75); if (Math.abs(t - 18.03) < 0.08) void c.sky(inn, { weatherType: 'storm', weatherIntensity: 1, timeOfDay: t }); }
      await c.wait(2600);
    } };
  },

  async 'door'(c) {
    const inn = c.stage('inn');
    await c.sky(inn, { weatherType: 'rain_light', weatherIntensity: 0.4, timeOfDay: 21 });
    const walls = await c.users.gm.get(`/map/stage/${inn.id}/walls`);
    const door = walls.find((w) => w.type === 'door' && w.soundPreset === 'metal');
    await c.users.gm.put(`/map/stage/${inn.id}/walls/${door.id}`, { ...door, isDoorLocked: false, isDoorOpen: false });
    const page = await c.open(c.users.theo, `/#/game/${c.campaign}`);
    await page.keyboard.press('h');
    await c.closeUp(page, 10, 6.9, 8);
    return { page, async run() {
      await c.caption(page, TEXT[c.lang].door);
      await c.pointer(page, true);
      await c.wait(500);
      await c.click(page, await c.point(page, door.x1 / CELL, (door.y1 + door.y2) / 2 / CELL), 800);
      await c.wait(1100);
      const [x, y] = TOKENS_AT.inn.lyra;
      await c.glide(page, await c.point(page, x + 0.35, y + 0.5), 450);
      await page.mouse.down();
      await c.glide(page, await c.point(page, x + 2.5, y + 0.5), 900);
      await page.mouse.up();
      await c.wait(1300);
    } };
  },

  async 'sheet'(c) {
    await c.sky(c.stage('inn'), { weatherType: 'rain_light', weatherIntensity: 0.4, timeOfDay: 19.5 });
    const page = await c.open(c.users.theo, `/#/game/${c.campaign}`, c.NEAR);
    await page.locator('.sg-sidebar [role=tab]').first().click();
    await page.locator('.sg-tokenbar').getByRole('button').first().click();
    await c.wait(1200);
    const sheet = page.locator('.dnd-sheet').last();
    // Beside the chat, where the results arrive.
    const head = await page.getByText(c.lang === 'fr' ? 'Personnage joueur · Theo' : 'Player character · Theo').first().boundingBox();
    const grip = { x: head.x + head.width + 60, y: head.y };
    await page.mouse.move(grip.x, grip.y); await page.mouse.down(); await page.mouse.move(grip.x - 190, grip.y - 20, { steps: 10 }); await page.mouse.up();
    // Clicking near an edge made the page slide under its bar: put it back.
    await page.evaluate(() => document.querySelectorAll('*').forEach((el) => { if (el.scrollTop && getComputedStyle(el).overflowY === 'hidden') el.scrollTop = 0; }));
    return { page, async run() {
      await c.caption(page, TEXT[c.lang].sheet);
      await c.pointer(page, true);
      await c.wait(300);
      await c.click(page, await c.middle(sheet.locator('.p5-init')), 700);
      await c.wait(1100);
      await c.click(page, await c.middle(sheet.getByText(c.lang === 'fr' ? 'Avantage' : 'Advantage', { exact: true }).first()), 500);
      await c.wait(200);
      await c.click(page, await c.middle(sheet.locator('.p5-init')), 500);
      await c.wait(1500);
    } };
  },

  async 'fight'(c) {
    const { gm } = c.users;
    const crypt = c.stage('crypt');
    if (!(await gm.get(`/token/all/stage/${crypt.id}`)).some((t) => t.character.name === 'Brom')) {
      const heroes = await gm.get(`/token/all/stage/${c.stage('inn').id}`);
      for (const [name, [x, y]] of Object.entries(TOKENS_AT.crypt.heroes)) {
        const t = heroes.find((k) => k.character.name === name);
        await gm.post(`/token/${t.character.id}/${crypt.id}`, { positionX: x * CELL, positionY: y * CELL, rotation: 0 });
      }
    }
    await gm.post(`/map/stage/${crypt.id}/activate`);
    let fight = await gm.get(`/campaign/${c.campaign}/combat`).catch(() => null);
    if (!fight?.id) fight = await gm.post(`/campaign/${c.campaign}/combat`, { mapStageId: crypt.id });
    const tokens = await gm.get(`/token/all/stage/${crypt.id}`);
    for (const t of tokens) await gm.post(`/campaign/${c.campaign}/combat/${fight.id}/join`, { tokenId: t.id }).catch(() => {});
    fight = await gm.get(`/campaign/${c.campaign}/combat`);
    const king = tokens.find((t) => t.character.isBoss), brom = tokens.find((t) => t.character.name === 'Brom');
    const boss = fight.participants.find((p) => p.tokenId === king.id) ?? fight.participants.find((p) => p.name === king.character.name);
    const page = await c.open(gm, `/#/game/${c.campaign}`, c.NEAR);
    // The boss bar and the turn order take the top of the screen.
    await c.closeUp(page, 8.2, 2.9, 3);
    return { page, async run() {
      await c.caption(page, TEXT[c.lang].fight);
      await c.wait(700);
      await gm.put('/token', { id: brom.id, positionX: 8 * CELL, positionY: 3 * CELL, rotation: 0 });
      await c.wait(900);
      for (const amount of [14, 21]) { await gm.post(`/campaign/${c.campaign}/combat/${fight.id}/hp`, { participantIds: [boss.id], amount, kind: 'damage' }); await c.wait(900); }
      await gm.post(`/campaign/${c.campaign}/combat/${fight.id}/next-turn`);
      await c.wait(1300);
    } };
  },

  async 'end'(c) {
    const page = await c.open(null, '/#/', c.NEAR);
    await page.addStyleTag({ content: '.door-inner > :not(.mark) { display: none !important; } .door-inner { scale: 1.5; translate: 0 -9vh; }' });
    return { page, async run() { await c.wait(1200); await c.last(page, TEXT[c.lang].end, TEXT[c.lang].call, TEXT[c.lang].credit); await c.wait(3300); } };
  },
};
