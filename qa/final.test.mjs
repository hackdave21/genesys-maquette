// QA finale (phase 6) : checklist du plan, sur les 15 pages du site et de l'admin.
// - Chromium, Firefox et WebKit : chargement sans erreur, sans débordement, bascule de thème
// - Refonte à 320 px (zoom 400 %) et 640 px (zoom 200 %) : WCAG 1.4.10
// - Espacement de texte augmenté : WCAG 1.4.12
// - Contraste élevé de Windows (forced-colors) : focus toujours visible
// - Sans JavaScript : contenu et navigation des pages publiques accessibles
// - Métadonnées : lang, titre unique, description, un seul h1
// Usage : npm run test:final
import { chromium, firefox, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { start } from './server.mjs';

const PUBLIC = ['index.html', 'services.html', 'portfolio.html', 'about.html', 'contact.html', 'login.html', 'register.html'];
const ADMIN = ['login', 'dashboard', 'devis', 'projets', 'temoignages-liste', 'temoignages-ajouter', 'videos-liste', 'videos-ajouter'].map((p) => `admin/${p}.html`);
const PAGES = [...PUBLIC, ...ADMIN];

const server = await start(4184);
const results = [];
function record(name, errors) {
  results.push(errors.length ? ['✗', name, errors.slice(0, 4).join(' | ')] : ['✓', name]);
}
async function open(browser, path, options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options });
  await ctx.route(/youtube(-nocookie)?\.com|vimeo\.com|unsplash\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`JS : ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  await page.goto(`${server.url}/${path}`, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { ctx, page, errors };
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

// --- 1. Trois moteurs --------------------------------------------------------
for (const [label, engine] of [['Chromium', chromium], ['Firefox', firefox], ['WebKit (Safari)', webkit]]) {
  let browser;
  try {
    browser = await engine.launch();
  } catch (e) {
    // Moteur impossible à démarrer sur cette machine (ex. « spawn UNKNOWN » : exécutable bloqué)
    const reason = e.message.split(String.fromCharCode(10))[0];
    results.push(['–', `${label} : non testé, le navigateur ne démarre pas sur cette machine (${reason})`]);
    continue;
  }
  const problems = [];
  for (const path of PAGES) {
    for (const width of [1280, 375]) {
      const { ctx, page, errors } = await open(browser, path, { viewport: { width, height: 800 } });
      if (await overflow(page)) problems.push(`${path} déborde à ${width} px`);
      errors.forEach((e) => problems.push(`${path} : ${e}`));
      if (width === 1280) {
        const toggle = page.locator('[data-theme-toggle]:visible').first();
        if (await toggle.count()) {
          await toggle.click();
          const theme = await page.evaluate(() => document.documentElement.dataset.theme);
          if (!['light', 'dark'].includes(theme)) problems.push(`${path} : bascule de thème inopérante`);
        }
      }
      await ctx.close();
    }
  }
  await browser.close();
  record(`${label} : 15 pages à 1280 et 375 px, sans erreur ni débordement`, problems);
}

const browser = await chromium.launch();

// --- 2. Refonte à 320 et 640 px ---------------------------------------------
{
  const problems = [];
  for (const path of PAGES) {
    for (const width of [320, 640]) {
      const { ctx, page } = await open(browser, path, { viewport: { width, height: 700 } });
      if (await overflow(page)) problems.push(`${path} déborde à ${width} px`);
      await ctx.close();
    }
  }
  record('Refonte à 320 px (zoom 400 %) et 640 px (zoom 200 %), WCAG 1.4.10', problems);
}

// --- 3. Espacement de texte augmenté ----------------------------------------
{
  const problems = [];
  for (const path of PAGES) {
    const { ctx, page } = await open(browser, path, { viewport: { width: 375, height: 800 } });
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
    await page.waitForTimeout(150);
    if (await overflow(page)) problems.push(`${path} déborde`);
    const clipped = await page.evaluate(() => [...document.querySelectorAll('.btn, .chip, .nav-link')]
      .filter((b) => b.offsetParent && !b.closest('.scroller, .kanban') && b.scrollWidth > b.clientWidth + 2).map((b) => b.textContent.trim().slice(0, 30)));
    clipped.forEach((c) => problems.push(`${path} : « ${c} » tronqué`));
    await ctx.close();
  }
  record('Espacement de texte augmenté sans perte de contenu, WCAG 1.4.12', problems);
}

// --- 4. Contraste élevé (forced-colors) -------------------------------------
{
  const problems = [];
  for (const path of ['index.html', 'contact.html', 'admin/devis.html']) {
    const { ctx, page, errors } = await open(browser, path, { forcedColors: 'active' });
    errors.forEach((e) => problems.push(`${path} : ${e}`));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0; });
    if (!outline) problems.push(`${path} : focus invisible en contraste élevé`);
    await ctx.close();
  }
  record('Contraste élevé de Windows : focus visible, aucune erreur', problems);
}

// --- 5. Sans JavaScript -------------------------------------------------------
{
  const problems = [];
  for (const path of PUBLIC) {
    const { ctx, page } = await open(browser, path, { javaScriptEnabled: false });
    const h1 = await page.locator('h1').first().isVisible();
    if (!h1) problems.push(`${path} : titre invisible`);
    const links = await page.locator('footer a[href], .auth-footer, header a[href]').count();
    if (links === 0) problems.push(`${path} : aucune navigation`);
    await ctx.close();
  }
  record('Pages publiques lisibles et navigables sans JavaScript', problems);
}

// --- 6. Métadonnées ---------------------------------------------------------
{
  const problems = [];
  const titles = new Map();
  for (const path of PAGES) {
    const { ctx, page } = await open(browser, path);
    const meta = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      title: document.title,
      desc: document.querySelector('meta[name="description"]')?.content || '',
      h1: document.querySelectorAll('h1').length,
      manifest: !!document.querySelector('link[rel="manifest"]'),
      noindex: /noindex/.test(document.querySelector('meta[name="robots"]')?.content || ''),
    }));
    if (meta.lang !== 'fr') problems.push(`${path} : lang « ${meta.lang} »`);
    if (meta.h1 !== 1) problems.push(`${path} : ${meta.h1} h1`);
    if (!meta.manifest) problems.push(`${path} : manifeste absent`);
    if (!meta.noindex && meta.desc.length < 50) problems.push(`${path} : description absente ou trop courte`);
    if (titles.has(meta.title)) problems.push(`${path} : titre identique à ${titles.get(meta.title)}`);
    titles.set(meta.title, path);
    await ctx.close();
  }
  record('Métadonnées : lang, titre unique, description, un seul h1, manifeste', problems);
}

await browser.close();
server.close();
for (const [status, name, err] of results) console.log(`${status} ${name}${err ? `\n    → ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(failed ? `\n✗ ${failed} contrôle(s) en échec sur ${results.length}` : `\n✓ ${results.length} contrôles réussis`);
process.exit(failed ? 1 : 0);
