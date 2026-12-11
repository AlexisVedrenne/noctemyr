// The characters page ("Le Seuil"): the user's characters as portraits, a pill
// per world, search, and a character's page (?open=, sheet / inventory / story,
// its campaigns opening the game; Back and Escape close it).
import { test, expect } from './fixtures/test';
import { unique, type Campaign, type Character } from './fixtures/data';

let camp: Campaign;
let hero: Character;
let worldName: string;

test.beforeAll(async ({ data }) => {
  camp = await data.campaign();
  hero = await data.character(camp, unique('Héroïne'), { owner: 'player' });
  worldName = (await data.gmApi.must<{ name: string }>('GET', `/world/${camp.worldId}`)).name;
});

test('list: the player sees their character under its world, search clears', async ({ player }) => {
  await player.goto('/#/character');
  await expect(player.getByRole('heading', { level: 1, name: 'Vos personnages' })).toBeVisible();
  const portrait = player.getByRole('button', { name: `Ouvrir ${hero.name}` });
  await expect(portrait).toContainText(camp.name);

  await player.getByRole('button', { name: new RegExp(`^${worldName}`) }).click();
  await expect(portrait).toBeVisible();
  const search = player.getByRole('textbox', { name: 'Rechercher un personnage (nom, type, univers, campagne)' });
  await search.fill('zzz introuvable');
  await expect(player.getByText('Aucun personnage ne correspond.')).toBeVisible();
  await player.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(portrait).toBeVisible();
});

test('page: opened in the address, tabs, its campaign opens the game; Back and Escape close it', async ({ player }) => {
  await player.goto('/#/character');
  await player.getByRole('button', { name: `Ouvrir ${hero.name}` }).click();
  await expect(player).toHaveURL(new RegExp(`open=${hero.id}`));
  await expect(player.getByRole('heading', { level: 1, name: hero.name })).toBeVisible();
  await expect(player.getByText('Consultation seule : la fiche se modifie en partie.')).toBeVisible();
  await player.getByRole('tab', { name: /Inventaire/ }).click();
  await expect(player.getByText('Inventaire vide')).toBeVisible();
  await player.getByRole('tab', { name: /Histoire/ }).click();
  await expect(player.getByRole('button', { name: 'Écrire le premier article' })).toBeVisible();
  await expect(player.getByRole('link', { name: `Ouvrir la partie — ${camp.name}` })).toHaveAttribute('href', new RegExp(`campaign/game/${camp.id}|${camp.id}`));

  await player.goBack();
  await expect(player.getByRole('heading', { level: 1, name: hero.name })).toHaveCount(0);
  await expect(player).not.toHaveURL(/open=/);

  // Straight from a link (home's heroes): Escape closes, the list stays.
  await player.goto(`/#/character?open=${hero.id}`);
  await expect(player.getByRole('heading', { level: 1, name: hero.name })).toBeVisible();
  await player.keyboard.press('Escape');
  await expect(player.getByRole('heading', { level: 1, name: hero.name })).toHaveCount(0);
  await expect(player).not.toHaveURL(/open=/);
  await expect(player.getByRole('button', { name: `Ouvrir ${hero.name}` })).toBeVisible();
});
