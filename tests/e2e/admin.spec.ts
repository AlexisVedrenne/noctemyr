// The administration ("Le Seuil"): one page with tabs. The super-admin sees accounts
// (with the invitations on their way), conditions and game systems; an admin only
// the conditions.
import { test, expect } from './fixtures/test';
import { unique } from './fixtures/data';

test('super-admin: tabs with counts, accounts searched, old links open their tab', async ({ admin }) => {
  await admin.goto('/#/admin');
  await expect(admin.getByRole('heading', { level: 1, name: 'Administration' })).toBeVisible();
  const accountsTab = admin.getByRole('tab', { name: /Comptes/ });
  await expect(accountsTab).toHaveAttribute('aria-selected', 'true');
  await expect(admin.getByRole('tab', { name: /Conditions/ })).toBeVisible();
  await expect(admin.getByRole('tab', { name: /Systèmes de jeu/ })).toBeVisible();

  // The other test accounts are listed, the search narrows and says when nothing matches.
  await expect(admin.getByRole('button', { name: 'Modifier e2e-mj' })).toBeVisible();
  const search = admin.getByRole('textbox', { name: 'Rechercher (pseudo, nom, email)' });
  await search.fill('e2e-joueur');
  await expect(admin.getByRole('button', { name: 'Modifier e2e-joueur' })).toBeVisible();
  await expect(admin.getByRole('button', { name: 'Modifier e2e-mj' })).toHaveCount(0);
  await search.fill('zzz introuvable');
  await expect(admin.getByText('Aucun compte ne correspond.')).toBeVisible();
  await admin.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(admin.getByRole('button', { name: 'Modifier e2e-mj' })).toBeVisible();

  // The edit window opens on the account, Escape closes it.
  await admin.getByRole('button', { name: 'Modifier e2e-mj' }).click();
  const edit = admin.getByRole('dialog', { name: 'e2e-mj' });
  await expect(edit).toBeVisible();
  await expect(edit.getByRole('radio', { name: /Administrateur/ })).toHaveAttribute('aria-checked', 'true');
  await admin.keyboard.press('Escape');
  await expect(edit).toHaveCount(0);

  // An old address opens its tab.
  await admin.goto('/#/admin/game-systems');
  await expect(admin.getByRole('tab', { name: /Systèmes de jeu/ })).toHaveAttribute('aria-selected', 'true');
  await expect(admin.getByRole('heading', { level: 3, name: 'D20 Express' })).toBeVisible();

  // Each system ships its docs with its code: logo, summary and rules in the window.
  await admin.getByRole('button', { name: 'Documentation de Vestigia' }).click();
  const docs = admin.getByRole('dialog', { name: 'Vestigia' });
  await expect(docs.locator('.system-info-logo')).toBeVisible();
  await expect(docs.getByRole('heading', { level: 2, name: '5. Paliers de difficulté' })).toBeVisible();
  await expect(docs.locator('.system-info-rules table').first()).toBeVisible();
  await admin.keyboard.press('Escape');
  await expect(docs).toHaveCount(0);
});

test('super-admin: an invitation created shows as pending, then revoked', async ({ admin }) => {
  const email = `${unique('invite').replace(/\s+/g, '-').toLowerCase()}@test.local`;
  await admin.goto('/#/admin');
  await admin.getByRole('button', { name: 'Inviter' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Nouvelle invitation' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: /Email de la personne/ }).fill(email);
  await dialog.getByRole('radio', { name: /3 jours/ }).click();
  await dialog.getByRole('button', { name: 'Créer et envoyer' }).click();
  // No mail can leave in the tests: the link is shown anyway.
  const done = admin.getByRole('dialog', { name: 'Invitation créée' });
  await expect(done.getByRole('textbox', { name: "Lien d'inscription" })).toHaveValue(/register\?token=/);
  await done.getByRole('button', { name: 'Fermer' }).last().click();

  const pending = admin.getByRole('region', { name: /En attente/ });
  await expect(pending.getByText(email)).toBeVisible();
  await admin.getByRole('button', { name: `Retirer l'invitation (${email})` }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Retirer' }).click();
  await expect(admin.getByText(email)).toHaveCount(0);
});

test('super-admin: a condition created from its tab, then deleted', async ({ admin }) => {
  const name = unique('Brûlure');
  await admin.goto('/#/admin?tab=conditions');
  await expect(admin.getByRole('tab', { name: /Conditions/ })).toHaveAttribute('aria-selected', 'true');
  await admin.getByRole('button', { name: 'Nouvelle condition' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Nouvelle condition' });
  await dialog.getByRole('textbox', { name: 'Nom *' }).fill(name);
  await dialog.getByRole('radio', { name: 'mdi-fire' }).click();
  await dialog.getByRole('button', { name: 'Sauvegarder' }).click();
  await expect(dialog).toHaveCount(0);

  await expect(admin.getByRole('heading', { level: 3, name })).toBeVisible();
  await admin.getByRole('button', { name: `Supprimer ${name}` }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Supprimer la condition' }).click();
  await expect(admin.getByRole('heading', { level: 3, name })).toHaveCount(0);
});

test('super-admin in English: the starting conditions are translated, a renamed one keeps its name', async ({ admin }) => {
  await admin.goto('/#/admin?tab=conditions');
  const title = (name: string) => admin.getByRole('heading', { level: 3, name, exact: true });
  await expect(title('Empoisonné')).toBeVisible();
  await admin.evaluate(() => localStorage.setItem('noctaris_locale', 'en'));
  await admin.reload();
  await expect(title('Poisoned')).toBeVisible();
  await expect(title('Empoisonné')).toHaveCount(0);

  const rename = async (from: string, to: string) => {
    await admin.getByRole('button', { name: `Edit ${from}` }).click();
    const name = admin.getByRole('dialog').getByRole('textbox', { name: 'Name *' });
    await expect(name).toHaveValue(from);
    await name.fill(to);
    await admin.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(admin.getByRole('dialog')).toHaveCount(0);
  };
  // Saved with its name untouched: still the stored French one underneath, so still translated.
  await rename('Poisoned', 'Poisoned');
  await expect(title('Poisoned')).toBeVisible();
  await rename('Poisoned', 'Venom');
  await expect(title('Venom')).toBeVisible();
  // Back to the starting name, for the other tests.
  await rename('Venom', 'Empoisonné');
  await expect(title('Poisoned')).toBeVisible();
  await admin.evaluate(() => localStorage.setItem('noctaris_locale', 'fr'));
  await admin.reload();
  await expect(title('Empoisonné')).toBeVisible();
});

test('admin (not super): conditions only, other addresses lead there', async ({ gm }) => {
  await gm.goto('/#/admin/users');
  await expect(gm).toHaveURL(/#\/admin\?tab=conditions/);
  await expect(gm.getByRole('heading', { level: 1, name: 'Conditions' })).toBeVisible();
  await expect(gm.getByRole('tab')).toHaveCount(0);
  await expect(gm.getByRole('button', { name: 'Nouvelle condition' })).toBeVisible();
  await expect(gm.getByRole('button', { name: 'Inviter' })).toHaveCount(0);
});
