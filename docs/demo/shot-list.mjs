import { AT, CELL, TOKENS_AT } from './layout.mjs';

// What each screenshot shows. The order matters: a later one may start from the state of the one before.
export default (shot, c) => {
  const { ui, tokens, account, home, settings, character } = c.texts;
  const P = ui.panel;
  // The rail and its open panel, with a strip of the map beside it.
  const SIDE = { clip: { x: 1120, y: 52, width: 480, height: 848 } };
  const { gm, theo } = c.users;
  // Saved like the app's own panel does: this is what every open page listens to.
  const sky = async (stage, weather, time, extra = {}) => {
    const level = (await gm.get(`/map/${c.campaign}/all`)).flatMap((m) => m.stages).find((x) => x.id === stage.id);
    await gm.put('/map/stage/save/config', { ...level, weatherType: weather, weatherIntensity: 0.7, weatherWindAngle: 25, cloudDensity: 0, timeOfDay: time, ...extra });
  };
  const gmGame = async () => { const g = await c.gmPage(); if (!g.url().includes('/game/')) await c.game(g); return g; };
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const inn = c.inn, crypt = c.crypt, LYRA = TOKENS_AT.inn.lyra;

  shot('door', async () => {
    const page = await c.open(null); await page.goto('/#/'); await c.wait(page, 4000); await c.save(page, 'door'); await page.context().close();
  });
  shot('home', async () => {
    const g = await c.gmPage(); await g.goto('/#/app/home'); await button(g, home.home.threshold.silent).click(); await c.wait(g, 5500); await c.save(g, 'home');
  });
  shot('world', async () => { const g = await c.gmPage(); await g.goto(`/#/world/detail/${c.worldId}`); await c.wait(g, 2500); await c.save(g, 'world'); });
  shot('campaigns', async () => { const g = await c.gmPage(); await g.goto('/#/campaign'); await c.wait(g, 2000); await c.save(g, 'campaigns'); });
  shot('campaign-create', async () => {
    const g = await c.gmPage(); await g.goto('/#/campaign'); await c.wait(g, 1200);
    await button(g, c.texts.campaignUi.campaign.page.createBtn).first().click(); await c.wait(g, 900); await c.save(g, 'campaign-create');
    await g.locator('[aria-label*="5E"], .q-dialog button', { hasText: c.texts.campaignUi.campaign.form.systemChange }).first().click(); await c.wait(g, 1500); await c.save(g, 'system-picker');
  });

  shot('table-gm', async () => { await sky(inn, 'rain_light', 18.6); const g = await c.gmPage(); await c.game(g); await c.parkMouse(g); await c.save(g, 'table-gm'); });
  shot('table-player', async () => { await sky(inn, 'rain_light', 18.6); const p = await c.playerPage(); await c.game(p); await c.select(p, ...LYRA); await c.parkMouse(p); await c.save(p, 'table-player'); });
  // The same moment for both, without the interface: the slider of the home page.
  shot('compare', async () => {
    await sky(inn, 'none', 20.5);
    for (const [name, page] of [['compare-gm', await c.gmPage()], ['compare-player', await c.playerPage()]]) {
      await c.game(page); await button(page, ui.zoom.fit).click(); await c.wait(page, 3000); await page.keyboard.press('h'); await c.parkMouse(page); await c.wait(page, 1500);
      await c.save(page, name, page, { clip: { x: 320, y: 190, width: 960, height: 640 } }); await page.keyboard.press('h');
    }
  });
  shot('token-menu', async () => {
    const p = await c.playerPage(); if (!p.url().includes('/game/')) await c.game(p);
    await c.select(p, ...LYRA, 'right'); await c.wait(p, 500); const at = await c.point(p, LYRA[0] + 0.5, LYRA[1] + 0.5);
    await c.save(p, 'token-menu', p, { clip: { x: at.x - 260, y: at.y - 200, width: 520, height: 400 } }); await p.keyboard.press('Escape');
  });
  shot('chat', async () => { const p = await c.playerPage(); if (!p.url().includes('/game/')) await c.game(p); await c.panel(p, ui.toolbar.chat); await c.parkMouse(p); await c.save(p, 'chat', p, SIDE); });
  shot('quick-bar', async () => {
    const p = await c.playerPage(); await c.game(p); await c.select(p, ...LYRA); await c.parkMouse(p); await c.wait(p, 800);
    await c.save(p, 'quick-bar', p, { clip: { x: 270, y: 600, width: 1130, height: 300 } });
    await p.locator('.qb-edit').click(); await c.wait(p, 900); await c.save(p, 'quick-bar-edit'); await p.keyboard.press('Escape');
  });
  shot('sheet', async () => {
    const p = await c.playerPage(); await c.game(p); await c.select(p, ...LYRA);
    await p.locator('.sg-tokenbar').getByRole('button', { name: tokens.tokenBar.sheet }).click(); await c.wait(p, 1500);
    const dialog = p.locator('.dnd-sheet').last(); await c.save(p, 'sheet');
    for (const [name, i] of [['sheet-inventory', 1], ['sheet-notes', 2]]) { await p.locator('[role="tablist"]:has(+ *) [role="tab"], [role="tab"]').filter({ hasText: name === 'sheet-inventory' ? tokens.tokenBar.inventory : 'Notes' }).last().click(); await c.wait(p, 800); await c.save(p, name); void dialog; void i; }
  });

  for (const [name, label] of [['actors', P.actors], ['pins', P.pins], ['journal', P.journal], ['maps', P.scenes], ['encounters', P.encounter], ['music', P.playlist], ['rules', P.rules]])
    shot(`panel-${name}`, async () => { const g = await gmGame(); await c.panel(g, label); await c.parkMouse(g); await c.wait(g, 400); await c.save(g, name, g, SIDE); });

  shot('character-config', async () => {
    const g = await gmGame(); await c.panel(g, P.actors);
    await g.locator('.ar', { hasText: 'Brom' }).dblclick(); await c.wait(g, 1500);
    await g.getByRole('tab', { name: character.character.configDialog.tabs.appearance }).click(); await c.wait(g, 700); await c.save(g, 'character-appearance');
    await g.getByRole('tab', { name: character.character.configDialog.tabs.light }).click(); await c.wait(g, 700); await c.save(g, 'character-light');
    await g.keyboard.press('Escape'); await c.wait(g, 600);
  });
  shot('settings', async () => {
    const g = await gmGame(); await button(g, ui.toolbar.settings).click(); await c.wait(g, 900);
    await g.getByRole('tab', { name: settings.campaignSettings.tabs.players }).click(); await c.wait(g, 700); await c.save(g, 'campaign-players');
    await g.keyboard.press('Escape'); await c.wait(g, 500);
  });
  shot('shortcuts', async () => { const g = await gmGame(); await button(g, ui.shortcuts.title).click(); await c.wait(g, 700); await c.save(g, 'shortcuts'); await g.keyboard.press('Escape'); await c.wait(g, 400); });

  // The GM's tools
  shot('prepare', async () => {
    const g = await gmGame(); await g.keyboard.press('Escape'); await g.locator('.sg-panel-head button').last().click().catch(() => {});
    await g.keyboard.press('2'); await c.wait(g, 900);
    await button(g, ui.toolDock.tooltipWalls).click(); await c.wait(g, 700); await c.save(g, 'tool-walls', g, { clip: { x: 0, y: 52, width: 760, height: 620 } });
    await button(g, ui.toolDock.tooltipLights).click(); await c.wait(g, 700); await c.save(g, 'tool-lights', g, { clip: { x: 0, y: 52, width: 760, height: 620 } });
    const at = await c.point(g, ...AT.hearth); await g.mouse.dblclick(at.x, at.y); await c.wait(g, 1000); await c.save(g, 'light-dialog');
    await g.keyboard.press('Escape'); await c.wait(g, 500); await g.keyboard.press('Escape'); await g.keyboard.press('1'); await c.wait(g, 500);
  });
  shot('sky', async () => {
    const g = await gmGame(); await button(g, ui.toolbar.sky).click(); await c.wait(g, 900); await c.save(g, 'sky', g, { clip: { x: 900, y: 0, width: 700, height: 760 } }); await g.keyboard.press('Escape');
  });
  shot('weather', async () => {
    const g = await gmGame(); await g.keyboard.press('Escape'); await g.locator('.sg-panel-head button').last().click({ timeout: 1500 }).catch(() => {});
    // The icons of the lights off, to see the light itself.
    await g.keyboard.press('2'); await button(g, ui.toolDock.tooltipLights).click(); await c.wait(g, 500);
    await g.locator('.sg-switch-row', { hasText: ui.toolDock.lightShowIcons }).locator('.sg-switch, [role="switch"]').first().click(); await g.keyboard.press('Escape'); await g.keyboard.press('1');
    await g.keyboard.press('h'); await c.parkMouse(g);
    const view = { clip: { x: 320, y: 80, width: 960, height: 640 } };
    for (const [name, weather, time, extra] of [['day', 'none', 13, { cloudDensity: 0.45 }], ['sunset', 'none', 19.2], ['night', 'none', 23.5], ['storm', 'storm', 21, { weatherIntensity: 1 }], ['snow', 'snow', 10, { weatherIntensity: 0.9 }], ['fog', 'fog', 7]]) {
      await sky(inn, weather, time, extra); await c.wait(g, 5000); await c.save(g, `sky-${name}`, g, view);
    }
    await sky(inn, 'rain_light', 18.6); await g.keyboard.press('h'); await c.wait(g, 500);
  });

  // Combat in the crypt
  shot('combat', async () => {
    const heroes = await gm.get(`/token/all/stage/${inn.id}`);
    for (const [name, [x, y]] of Object.entries(TOKENS_AT.crypt.heroes)) {
      const t = heroes.find((k) => k.character.name === name);
      if (t) await gm.post(`/token/${t.character.id}/${crypt.id}`, { positionX: x * CELL, positionY: y * CELL, rotation: 0 });
    }
    await gm.post(`/map/stage/${crypt.id}/activate`);
    let session = await gm.get(`/campaign/${c.campaign}/combat`).catch(() => null);
    if (!session?.id) session = await gm.post(`/campaign/${c.campaign}/combat`, { mapStageId: crypt.id });
    for (const t of await gm.get(`/token/all/stage/${crypt.id}`)) await gm.post(`/campaign/${c.campaign}/combat/${session.id}/join`, { tokenId: t.id }).catch(() => {});
    const now = (await gm.get(`/campaign/${c.campaign}/combat`));
    const boss = now?.participants?.find((x) => x.name === c.T.names.king);
    if (boss) await gm.post(`/campaign/${c.campaign}/combat/${session.id}/hp`, { participantIds: [boss.id], amount: 24, kind: 'damage' }).catch((e) => console.log(e.message));
    const g = await c.gmPage(); await c.game(g); await c.panel(g, P.combat); await c.parkMouse(g); await c.wait(g, 1500); await c.save(g, 'combat');
    await c.save(g, 'combat-panel', g, SIDE);
    const p = await c.playerPage(); await c.game(p); await c.parkMouse(p); await c.save(p, 'combat-player');
  });

  // A player aims at a skeleton: the panel on the right, the sheet with its target on the left.
  shot('combat-target', async () => {
    const p = await c.playerPage(); await c.game(p);
    await c.select(p, ...TOKENS_AT.crypt.heroes.Lyra); await p.locator('.sg-tokenbar').getByRole('button', { name: tokens.tokenBar.sheet }).click(); await c.wait(p, 1500);
    await c.panel(p, P.combat);
    const row = p.locator('li.cr', { hasText: c.T.names.skeleton }).first();
    await row.locator('.cr-act--target').click(); await c.parkMouse(p); await c.wait(p, 600); await c.save(p, 'combat-target');
  });

  // Phones
  const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
  shot('phone', async () => {
    const p = await c.open(theo, { width: 390, height: 844 }, phone); await p.goto(`/#/game/${c.campaign}/mobile`); await c.wait(p, 4500); await c.save(p, 'phone-sheet');
    await p.context().close();
    const g = await c.open(gm, { width: 390, height: 844 }, phone); await g.goto(`/#/game/${c.campaign}/mobile`); await c.wait(g, 4500); await c.save(g, 'phone-gm'); await g.context().close();
  });

  // Accounts
  shot('admin', async () => {
    const a = await c.open(c.users.admin); await a.goto('/#/admin'); await c.wait(a, 2500); await c.save(a, 'admin');
    await a.goto('/#/admin?tab=conditions'); await c.wait(a, 1500); await c.save(a, 'conditions'); await a.context().close();
  });
  shot('profile', async () => {
    const g = await c.gmPage(); await g.goto('/#/campaign'); await c.wait(g, 1200); await g.locator('.rail-profile').click();
    await g.getByRole('tab', { name: account.profile.tabStorage }).click(); await c.wait(g, 1200); await c.save(g, 'storage'); await g.keyboard.press('Escape');
  });
};
