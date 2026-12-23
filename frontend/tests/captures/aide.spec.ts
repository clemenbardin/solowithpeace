import { test, type Locator, type Page } from '@playwright/test';
import { LoginPage } from '../pageObjects/LoginPage';

// Captures annotées de la page /aide. À relancer sur une base de démonstration après un changement d'interface : npm run captures
const inDays = (count: number) => new Date(Date.now() + count * 86_400_000).toISOString().slice(0, 10);

const signIn = async (page: Page, name: string) => {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(`${name}@example.com`, `${name}123`);
  await page.waitForURL(/dashboard/);
};

// `marks` : numéro de l'étape dans l'aide, élément concerné.
async function capture(page: Page, name: string, height: number, marks: [number, Locator][]) {
  await page.setViewportSize({ width: 390, height });
  await page.evaluate(() => document.querySelectorAll('[data-mark]').forEach((mark) => mark.remove()));
  for (const [step, target] of marks) {
    await target.evaluate((element, label) => {
      const { left, top } = element.getBoundingClientRect();
      const mark = document.createElement('span');
      mark.dataset.mark = '';
      mark.textContent = label;
      Object.assign(mark.style, {
        position: 'fixed', zIndex: '99', left: `${Math.max(2, left - 22)}px`, top: `${top - 20}px`, width: '28px', height: '28px', borderRadius: '50%',
        display: 'grid', placeItems: 'center', background: '#e07a00', color: '#111827', font: '700 14px sans-serif', border: '2px solid #fff',
      });
      (element.closest('dialog') ?? document.body).append(mark);
    }, String(step));
  }
  await page.screenshot({ path: `public/aide/${name}.png` });
}

test.use({ deviceScaleFactor: 2 });

test('captures de l’aide', async ({ browser }) => {
  const alice = await browser.newPage({ deviceScaleFactor: 2 });
  await alice.setViewportSize({ width: 390, height: 900 });
  await alice.goto('/register');
  await capture(alice, 'inscription', 830, [[1, alice.locator('#name')], [2, alice.locator('#consent')], [3, alice.locator('button[type="submit"]')]]);

  await signIn(alice, 'alice');
  await alice.goto('/voyages');
  const add = alice.getByRole('button', { name: 'Ajouter ce voyage' });
  await alice.getByLabel('Ville').fill('Barcelone');
  await alice.getByLabel('Arrivée').fill(inDays(300));
  await alice.getByLabel('Départ').fill(inDays(307));
  await alice.getByLabel('Départ').blur();
  await alice.setViewportSize({ width: 390, height: 640 });
  await add.scrollIntoViewIfNeeded();
  await alice.evaluate(() => window.scrollBy(0, 200));
  await capture(alice, 'voyages', 640, [[1, alice.getByLabel('Ville')], [2, alice.getByLabel('Arrivée')], [3, add]]);
  await add.click();

  const card = alice.getByRole('article', { name: 'Amina' });
  const ask = alice.getByRole('button', { name: 'Demander un contact à Amina' });
  await alice.setViewportSize({ width: 390, height: 640 });
  await card.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 40));
  await capture(alice, 'suggestions', 640, [[1, card.getByText('% compatible')], [2, card.getByText('En commun')], [3, ask]]);
  await ask.click();
  await alice.getByText('Demande envoyée').waitFor();

  const amina = await browser.newPage();
  await signIn(amina, 'amina');
  await amina.goto('/contacts');
  await amina.getByRole('article', { name: 'Alice' }).getByRole('button', { name: 'Accepter' }).click();
  await amina.getByRole('link', { name: 'Écrire à Alice' }).click();
  await alice.goto('/contacts');
  await alice.getByRole('link', { name: 'Écrire à Amina' }).click();
  const field = alice.getByLabel('Votre message');
  await field.fill('Bonjour Amina, un café samedi ?');
  await field.press('Enter');
  await amina.getByText('un café samedi').waitFor();
  await amina.getByLabel('Votre message').fill('Avec plaisir ! Vers 15 h, place de Catalogne ?');
  await amina.getByLabel('Votre message').press('Enter');
  await alice.getByText('Avec plaisir').waitFor();
  await field.fill('Parfait, à samedi !');
  await field.press('Enter');
  await alice.setViewportSize({ width: 390, height: 740 });
  const read = alice.getByText('Lu', { exact: true });
  await read.waitFor();
  await capture(alice, 'messagerie', 740, [[1, field], [2, alice.getByRole('button', { name: 'Envoyer' })], [3, read]]);

  await alice.reload();
  await alice.getByRole('button', { name: 'Signaler Amina' }).click();
  const dialog = alice.getByRole('dialog');
  await capture(alice, 'signalement', 740, [
    [2, dialog.getByLabel('Harcèlement ou menaces')], [3, dialog.getByRole('textbox')],
    [4, dialog.getByLabel(/Bloquer aussi/)], [5, dialog.getByRole('button', { name: 'Envoyer le signalement' })],
  ]);

  await alice.goto('/parametres');
  await alice.setViewportSize({ width: 390, height: 760 });
  await alice.getByRole('button', { name: 'Supprimer mon compte' }).waitFor();
  await alice.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await capture(alice, 'confidentialite', 760, [
    [2, alice.getByRole('button', { name: 'Télécharger mes données' })], [3, alice.getByRole('button', { name: 'Supprimer mon compte' })],
  ]);
});
