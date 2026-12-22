import { test, expect, type Page } from '@playwright/test';
import { LoginPage } from '../pageObjects/LoginPage';

const login = async (page: Page, email: string, password: string) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(email, password);
  await expect(page).toHaveURL(/dashboard/);
};
const inDays = (count: number) => new Date(Date.now() + count * 86_400_000).toISOString().slice(0, 10);

test('un voyageur ajoute, modifie et supprime un voyage', async ({ page }) => {
  await login(page, 'alice@example.com', 'alice123');
  await page.getByRole('link', { name: 'Voyages', exact: true }).click();

  await page.getByLabel('Ville').fill('warsaw');
  await page.getByLabel('Arrivée').fill(inDays(200));
  await page.getByLabel('Départ').fill(inDays(204));
  await page.getByRole('button', { name: 'Ajouter ce voyage' }).click();

  await expect(page.getByRole('heading', { name: 'Varsovie' })).toBeVisible(); // nom normalisé
  await page.getByText('Modifier la ville ou les dates').click();
  await page.getByLabel('Ville').fill('Budapest');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await page.getByRole('link', { name: /Budapest/ }).click();
  await expect(page.getByRole('heading', { name: 'Budapest' })).toBeVisible();
  await page.getByRole('button', { name: 'Supprimer ce voyage' }).click();
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page).toHaveURL(/voyages$/);
  await expect(page.getByRole('button', { name: 'Ajouter ce voyage' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Budapest/ })).toHaveCount(0);
});

test('un local se met en pause', async ({ page }) => {
  await login(page, 'karim@example.com', 'karim123');
  await page.getByRole('link', { name: 'Disponibilités', exact: true }).click();
  await page.getByLabel(/Me proposer/).uncheck();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Vos disponibilités sont enregistrées.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Me proposer/)).not.toBeChecked();
});
