// Tests fonctionnels des pages d'administration migrées.
// Usage : npm run test:admin
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { start } from './server.mjs';

const server = await start(4177);
const browser = await chromium.launch();
const results = [];

async function test(name, path, fn, viewport = { width: 1280, height: 860 }) {
  const ctx = await browser.newContext({ viewport, colorScheme: 'light' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`${server.url}/${path}`, { waitUntil: 'networkidle' });
  try {
    await fn(page);
    assert.deepEqual(errors, [], 'erreurs JS ou ressources manquantes');
    results.push(['✓', name]);
  } catch (e) {
    results.push(['✗', name, e.message.split('\n').filter((l) => l.trim()).slice(0, 6).join(' | ')]);
  }
  await ctx.close();
}

const attr = (page, sel, a) => page.locator(sel).first().getAttribute(a);
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

// --- Connexion admin -----------------------------------------------------
await test('Connexion admin : avertissement de démonstration visible', 'admin/login.html', async (page) => {
  assert.match(await page.textContent('.alert-warning'), /Version de démonstration/);
});

await test('Connexion admin : champs vides → erreurs, pas de redirection', 'admin/login.html', async (page) => {
  await page.click('form [type="submit"]');
  assert.match(await page.textContent('[data-form-summary]'), /^2 champs sont à corriger/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'identifiant');
  assert.match(page.url(), /admin\/login\.html$/);
});

await test('Connexion admin : saisie complète → tableau de bord', 'admin/login.html', async (page) => {
  await page.fill('#identifiant', 'thierry.a');
  await page.fill('#mdp', 'demo');
  await Promise.all([page.waitForURL(/admin\/dashboard\.html$/), page.click('form [type="submit"]')]);
});

// --- Tableau de bord -----------------------------------------------------
await test('Tableau de bord : page active dans la navigation, 4 indicateurs', 'admin/dashboard.html', async (page) => {
  assert.equal((await page.locator('.admin-sidebar [aria-current="page"]').textContent()).trim(), 'Tableau de bord');
  assert.equal(await page.locator('.stat').count(), 4);
  assert.equal(await page.locator('main h1').count(), 1);
});

await test('Graphique : colonnes focusables, info-bulle au clavier, Échap la masque', 'admin/dashboard.html', async (page) => {
  const cols = page.locator('.chart-col');
  assert.equal(await cols.count(), 6);
  assert.equal(await page.locator('.chart-value').count(), 1, 'une seule étiquette directe');
  await cols.nth(5).focus();
  const tip = page.locator('.chart-tooltip');
  assert.equal(await tip.isVisible(), true);
  assert.equal(await tip.locator('strong').textContent(), '1 100 000 FCFA');
  assert.equal(await tip.locator('span').textContent(), 'Juin 2026');
  await page.keyboard.press('Escape');
  assert.equal(await tip.isVisible(), false);
  assert.match(await attr(page, '.chart-col >> nth=0', 'aria-label'), /Janvier 2026 : 400 000 FCFA/);
});

await test('Graphique : survol d’une colonne, hauteur proportionnelle', 'admin/dashboard.html', async (page) => {
  await page.hover('.chart-col >> nth=2');
  assert.equal(await page.locator('.chart-tooltip strong').textContent(), '800 000 FCFA');
  const [jan, juin, plot] = await page.evaluate(() => [
    document.querySelectorAll('.chart-bar')[0].getBoundingClientRect().height,
    document.querySelectorAll('.chart-bar')[5].getBoundingClientRect().height,
    document.querySelector('.chart-plot').getBoundingClientRect().height,
  ]);
  assert.ok(Math.abs(juin / jan - 1100 / 400) < 0.05, `rapport des hauteurs ${juin / jan}`);
  assert.ok(Math.abs(juin / plot - 1100 / 1200) < 0.02);
});

await test('Graphique : valeurs disponibles en tableau, sans survol', 'admin/dashboard.html', async (page) => {
  await page.click('.chart-table-toggle summary');
  assert.equal(await page.locator('.chart-table-toggle tbody tr').count(), 6);
  assert.match(await page.locator('.chart-table-toggle tbody tr >> nth=5').textContent(), /Juin\s*1\s*100\s*000\s*FCFA/);
});

await test('Tableau de bord mobile : sans débordement, tableau empilé, tiroir de navigation', 'admin/dashboard.html', async (page) => {
  assert.equal(await noOverflow(page), true);
  assert.equal(await page.locator('.table-stack td >> nth=0').evaluate((td) => getComputedStyle(td).display), 'grid');
  const badges = await page.locator('.table-stack .badge').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().width));
  assert.ok(badges.every((w) => w < 160), `badges étirés : ${badges.map(Math.round).join(', ')}`);
  await page.click('.admin-topbar .menu-toggle');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#admin-menu [aria-current="page"]').isVisible(), true);
}, { width: 360, height: 760 });

await browser.close();
server.close();
for (const [status, name, err] of results) console.log(`${status} ${name}${err ? `\n    → ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(failed ? `\n✗ ${failed} test(s) en échec sur ${results.length}` : `\n✓ ${results.length} tests réussis`);
process.exit(failed ? 1 : 0);
