import { test, expect } from '@playwright/test';
import { LoginPage } from '../pageObjects/LoginPage';

test('un membre supprime son compte et ne peut plus se connecter', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.fill('#name', 'Zoé Test');
  await page.fill('#email', email);
  await page.fill('#password', 'motdepasse');
  await page.fill('#confirm', 'motdepasse');
  await page.check('#consent');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/onboarding\/etape-1/);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await expect(page).toHaveURL(/etape-2/);
  await page.getByText('Tech', { exact: true }).click();
  await page.getByRole('button', { name: /Continuer/ }).click();
  await expect(page).toHaveURL(/etape-3/);
  for (const choice of ['Soirée', 'Repas', 'En duo']) await page.getByText(choice, { exact: true }).click();
  await page.getByRole('button', { name: /Continuer/ }).click();
  await expect(page).toHaveURL(/etape-4/);
  await page.getByRole('button', { name: /Terminer/ }).click();
  await expect(page).toHaveURL(/dashboard/);

  await page.getByRole('link', { name: 'Paramètres' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger mes données' }).click();
  expect((await download).suggestedFilename()).toBe('solowithpeace-mes-donnees.json');

  await page.getByRole('button', { name: 'Supprimer mon compte' }).click();
  await page.getByLabel('Votre mot de passe').fill('motdepasse');
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(page.getByRole('heading', { name: 'Votre compte est supprimé' })).toBeVisible();

  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(email, 'motdepasse');
  await expect(page.getByText('Email ou mot de passe incorrect')).toBeVisible();
});
