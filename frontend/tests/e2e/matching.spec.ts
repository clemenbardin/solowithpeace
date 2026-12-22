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

// À lancer sur une base fraîchement alimentée : une même personne ne peut être recontactée avant 7 jours.
test('une voyageuse contacte une locale, qui accepte, puis elles échangent', async ({ browser }) => {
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
  await alice.getByRole('link', { name: 'Écrire à Amina' }).click();
  await alice.getByLabel('Votre message').fill('Bonjour Amina, un café samedi ?');
  await alice.getByRole('button', { name: 'Envoyer' }).click();

  await amina.goto('/dashboard');
  await amina.getByRole('link', { name: 'Lire' }).click();
  await expect(amina.getByText('Bonjour Amina, un café samedi ?')).toBeVisible();
  await expect(alice.getByText('· Lu')).toBeVisible();

  // Les deux sont connectées : la réponse arrive sans recharger la page.
  await amina.getByLabel('Votre message').pressSequentially('Avec plaisir !');
  await expect(alice.getByText('Amina écrit…')).toBeVisible();
  await amina.getByLabel('Votre message').press('Enter');
  await expect(alice.getByText('Avec plaisir !')).toBeVisible();
});
