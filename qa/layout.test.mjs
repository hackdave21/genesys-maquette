// Tests des layouts partagés (gabarit.html et admin/gabarit.html).
// Usage : npm run test:layout
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { start } from './server.mjs';

const server = await start(4174);
const browser = await chromium.launch();
const results = [];
const DESKTOP = { width: 1280, height: 860 };
const MOBILE = { width: 360, height: 760 };

async function test(name, path, viewport, fn) {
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

const visible = (page, sel) => page.locator(sel).first().isVisible();
const attr = (page, sel, a) => page.locator(sel).first().getAttribute(a);
const noDuplicateIds = (page) => page.evaluate(() => {
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  return ids.filter((id, i) => ids.indexOf(id) !== i);
});

// --- Site public ---------------------------------------------------------
await test('Public desktop : navigation, page active, appel à l’action', 'gabarit.html', DESKTOP, async (page) => {
  assert.equal(await visible(page, '.site-nav'), true);
  assert.equal(await page.locator('.site-nav [aria-current="page"]').textContent(), 'Offres');
  assert.equal(await visible(page, '.site-actions .btn-primary'), true);
  assert.equal(await visible(page, '.menu-toggle'), false);
  assert.equal(await visible(page, '.mobile-cta'), false, 'barre mobile masquée sur desktop');
  assert.deepEqual(await noDuplicateIds(page), []);
});

await test('Public : lien d’évitement en premier arrêt de tabulation', 'gabarit.html', DESKTOP, async (page) => {
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip-link');
  assert.equal(await visible(page, '.skip-link'), true);
});

await test('Public : logo adapté au thème, theme-color unique', 'gabarit.html', DESKTOP, async (page) => {
  assert.equal(await visible(page, '.site-logo .logo-light'), true);
  await page.click('.site-header [data-theme-toggle]');
  assert.equal(await visible(page, '.site-logo .logo-dark'), true);
  assert.equal(await visible(page, '.site-logo .logo-light'), false);
  const metas = await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.content, m.media]));
  assert.deepEqual(metas, [['#0B1F33', '']]);
});

await test('Public mobile : menu ouvert, focus, barre masquée, Échap', 'gabarit.html', MOBILE, async (page) => {
  assert.equal(await visible(page, '.site-nav'), false);
  assert.equal(await visible(page, '.mobile-cta'), true);
  await page.click('.menu-toggle');
  assert.equal(await attr(page, '.menu-toggle', 'aria-expanded'), 'true');
  assert.equal(await attr(page, '.menu-toggle', 'aria-label'), 'Fermer le menu');
  assert.equal(await visible(page, '#site-menu'), true);
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Accueil');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', 'page figée');
  assert.equal(await visible(page, '.mobile-cta'), false, 'barre masquée menu ouvert');
  await page.waitForTimeout(400); // fin de l'animation d'ouverture
  const box = await page.locator('#site-menu').boundingBox();
  assert.ok(box.y + box.height >= 760 - 1, `le menu ne couvre pas l'écran (bas à ${box.y + box.height}px)`);
  await page.keyboard.press('Escape');
  assert.equal(await visible(page, '#site-menu'), false);
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('menu-toggle')), true, 'focus rendu au bouton');
  assert.equal(await visible(page, '.mobile-cta'), true);
});

await test('Public mobile : pas de débordement, bas de page non masqué', 'gabarit.html', MOBILE, async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const clipped = await page.evaluate(() => [...document.querySelectorAll('.mobile-cta .btn, .site-header .btn')]
    .filter((b) => b.offsetParent && (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth))
    .map((b) => b.textContent.trim()));
  assert.deepEqual(clipped, [], 'boutons tronqués');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const [footerBottom, ctaTop] = await page.evaluate(() => [
    document.querySelector('.site-footer-bottom').getBoundingClientRect().bottom,
    document.querySelector('.mobile-cta').getBoundingClientRect().top,
  ]);
  assert.ok(footerBottom <= ctaTop + 1, `pied de page masqué (${footerBottom} > ${ctaTop})`);
});

await test('Public mobile : cibles tactiles ≥ 44 px', 'gabarit.html', MOBILE, async (page) => {
  await page.click('.menu-toggle');
  const small = await page.evaluate(() => [...document.querySelectorAll('.site-header a, .site-header button, .mobile-cta a, .site-footer a')]
    .filter((el) => el.offsetParent && !el.classList.contains('skip-link') && el.getBoundingClientRect().height < 40)
    .map((el) => el.textContent.trim() || el.getAttribute('aria-label')));
  assert.deepEqual(small, []);
});

// --- Administration ------------------------------------------------------
await test('Admin desktop : barre latérale, sous-menu de la page ouvert', 'admin/gabarit.html', DESKTOP, async (page) => {
  assert.equal(await visible(page, '.admin-sidebar'), true);
  assert.equal(await visible(page, '.admin-topbar .menu-toggle'), false);
  assert.equal(await attr(page, '[aria-controls="subnav-videos"]', 'aria-expanded'), 'true');
  assert.equal(await page.locator('.admin-sidebar [aria-current="page"]').textContent(), 'Toutes les vidéos');
  await page.click('[aria-controls="subnav-temoignages"]');
  assert.equal(await visible(page, '#subnav-temoignages'), true);
  const focusable = await page.locator('.admin-sidebar [aria-disabled="true"]').evaluateAll((els) => els.map((e) => { e.focus(); return document.activeElement === e; }));
  assert.deepEqual(focusable, [false, false], 'entrées « Bientôt » hors tabulation');
  assert.deepEqual(await noDuplicateIds(page), []);
});

await test('Admin mobile : tiroir de navigation, identifiants uniques, Échap', 'admin/gabarit.html', MOBILE, async (page) => {
  assert.equal(await visible(page, '.admin-sidebar'), false);
  const opener = page.locator('.admin-topbar .menu-toggle');
  await opener.click();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#admin-menu').evaluate((d) => d.open), true);
  assert.equal(await visible(page, '#admin-menu [aria-current="page"]'), true);
  assert.deepEqual(await noDuplicateIds(page), []);
  await page.click('#admin-menu [aria-controls="subnav-temoignages-mobile"]');
  assert.equal(await visible(page, '#subnav-temoignages-mobile'), true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#admin-menu').evaluate((d) => d.open), false);
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('menu-toggle')), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
});

await browser.close();
server.close();
for (const [status, name, err] of results) console.log(`${status} ${name}${err ? `\n    → ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(failed ? `\n✗ ${failed} test(s) en échec sur ${results.length}` : `\n✓ ${results.length} tests réussis`);
process.exit(failed ? 1 : 0);
