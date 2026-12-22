import { test, expect } from '@playwright/test';

test('inscription, onboarding complet puis session conservée', async ({ page, context }) => {
  await page.goto('/register');
  await page.fill('#name', 'Léa Martin');
  await page.fill('#email', `lea-${Date.now()}@example.com`);
  await page.fill('#password', 'motdepasse1');
  await page.fill('#confirm', 'motdepasse1');
  await page.check('#consent');
  await page.click('button[type="submit"]');

  await expect(page).toHaveURL(/etape-1/);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page).toHaveURL(/etape-2/);
  await page.getByText('Street art', { exact: true }).click();
  await page.getByText('Gastronomie', { exact: true }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page).toHaveURL(/etape-3/);
  for (const choice of ['Soirée', 'Repas', 'Petit groupe']) await page.getByText(choice, { exact: true }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page).toHaveURL(/etape-4/);
  await page.fill('#bio', 'J’aime le street art.');
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page).toHaveURL(/dashboard/);

  await page.reload();
  await expect(page.getByText('Confirmez votre adresse')).toBeVisible();
  const session = (await context.cookies()).find((cookie) => cookie.name === 'swp_refresh');
  expect(session?.httpOnly).toBe(true);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);

  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page).toHaveURL(/login/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
});
