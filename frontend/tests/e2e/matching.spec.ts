import { test, expect, type Browser } from '@playwright/test';
import { LoginPage } from '../pageObjects/LoginPage';

const openAs = async (browser: Browser, email: string, password: string) => {
  const page = await (await browser.newContext()).newPage();
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(email, password);
  await expect(page).toHaveURL(/dashboard/);
  return page;
};
const inDays = (count: number) => new Date(Date.now() + count * 86_400_000).toISOString().slice(0, 10);

test('une voyageuse contacte une locale, qui accepte', async ({ browser }) => {
  const alice = await openAs(browser, 'alice@example.com', 'alice123');
  await alice.goto('/voyages');
  await alice.getByLabel('Ville').fill('Barcelona');
  await alice.getByLabel('Arrivée').fill(inDays(300));
  await alice.getByLabel('Départ').fill(inDays(307));
  await alice.getByRole('button', { name: 'Ajouter ce voyage' }).click();
  await alice.getByRole('button', { name: 'Demander un contact à Amina' }).click();
  await expect(alice.getByText('Demande envoyée')).toBeVisible();

  const amina = await openAs(browser, 'amina@example.com', 'amina123');
  await amina.getByRole('link', { name: 'Répondre' }).click();
  await amina.getByRole('article', { name: 'Alice' }).getByRole('button', { name: 'Accepter' }).click();
  await expect(amina.getByRole('heading', { name: 'Contacts acceptés' })).toBeVisible();

  await alice.goto('/contacts');
  await expect(alice.getByRole('heading', { name: 'Contacts acceptés' })).toBeVisible();

  // Supprimer le voyage retire aussi le contact : le test peut être rejoué.
  await alice.goto('/voyages');
  await alice.locator('main ul a').last().click();
  await expect(alice.getByRole('heading', { name: 'Barcelone' })).toBeVisible();
  await alice.getByRole('button', { name: 'Supprimer ce voyage' }).click();
  await alice.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(alice).toHaveURL(/\/voyages$/);
});
