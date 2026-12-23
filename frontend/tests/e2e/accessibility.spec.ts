import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { LoginPage } from '../pageObjects/LoginPage';

// CDC §5.3 : WCAG 2.1 AA.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const PAGES = {
  visiteur: { login: null, paths: ['/', '/login', '/register', '/mot-de-passe-oublie', '/confidentialite', '/mentions-legales', '/aide', '/maintenance'] },
  voyageuse: { login: ['lea@example.com', 'lea123'], paths: ['/dashboard', '/voyages', '/contacts', '/parametres', '/signalements', '/onboarding/etape-2'] },
  administrateur: { login: ['admin@admin.com', 'admin'], paths: ['/dashboard', '/admin', '/admin/moderation', '/admin/feature-flags'] },
};

for (const [who, { login, paths }] of Object.entries(PAGES)) {
  test(`pages accessibles : ${who}`, async ({ page }) => {
    test.slow();
    if (login) {
      const loginPage = new LoginPage(page);
      await loginPage.goto();
      await loginPage.login(login[0], login[1]);
      await expect(page).toHaveURL(/dashboard/);
    }
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('nextjs-portal').analyze();
      const summary = violations.map(({ id, nodes }) => `${path} ${id} : ${nodes.map(({ html }) => html.slice(0, 160)).join(' | ')}`);
      expect.soft(summary).toEqual([]);
    }
  });
}
