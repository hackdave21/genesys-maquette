// Tests fonctionnels des pages publiques migrées.
// Usage : npm run test:pages
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { start } from './server.mjs';

const server = await start(4176);
const browser = await chromium.launch();
const results = [];

async function test(name, path, fn, viewport = { width: 1280, height: 860 }, options = {}) {
  const ctx = await browser.newContext({ viewport, colorScheme: 'light', ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && !r.url().includes('/api/') && errors.push(`${r.status()} ${r.url()}`));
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

async function fillValid(page) {
  await page.fill('#nom', 'Kofi Adzoa');
  await page.fill('#email', 'kofi@entreprise.tg');
  await page.fill('#entreprise', 'Ecobank Togo');
  await page.selectOption('#type', 'spot');
  await page.click('label.chip:has-text("150 000 à 350 000")');
  await page.fill('#message', 'Spot de 30 secondes pour le lancement.');
}

// --- Accueil -------------------------------------------------------------
await test('Accueil : un seul h1, hiérarchie de titres continue', 'index.html', async (page) => {
  const levels = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => +h.tagName[1]));
  assert.equal(levels.filter((l) => l === 1).length, 1);
  levels.forEach((l, i) => i && assert.ok(l - levels[i - 1] <= 1, `saut de niveau h${levels[i - 1]} → h${l}`));
});

await test('Accueil : chaque pack mène au devis pré-rempli', 'index.html', async (page) => {
  const hrefs = await page.locator('.card-pack a.btn').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  assert.deepEqual(hrefs, ['contact.html?pack=bronze', 'contact.html?pack=silver', 'contact.html?pack=gold', 'contact.html?pack=performance']);
});

await test('Accueil : arc du hero tracé une seule fois, instantané en mouvement réduit', 'index.html', async (page) => {
  const anim = await page.locator('.hero-arc .arc-main').evaluate((p) => {
    const cs = getComputedStyle(p);
    return { duration: parseFloat(cs.animationDuration), iterations: cs.animationIterationCount };
  });
  assert.ok(anim.duration < 0.01, `durée ${anim.duration}s`);
  assert.equal(anim.iterations, '1');
}, { width: 1280, height: 860 }, { reducedMotion: 'reduce' });

await test('Accueil mobile : titre et appels à l’action avant la vidéo, sans débordement', 'index.html', async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const [cta, media] = await page.evaluate(() => [
    document.querySelector('.hero-actions').getBoundingClientRect().top,
    document.querySelector('.hero-media').getBoundingClientRect().top,
  ]);
  assert.ok(cta < media, 'les boutons doivent précéder la vidéo');
  assert.ok(cta < 760, 'boutons visibles sans défiler');
}, { width: 360, height: 760 });

// --- Contact -------------------------------------------------------------
await test('Contact : pré-remplissage depuis ?pack=silver', 'contact.html?pack=silver', async (page) => {
  assert.equal(await page.inputValue('#type'), 'silver');
});

await test('Contact : paramètre inconnu ignoré', 'contact.html?pack=inexistant', async (page) => {
  assert.equal(await page.inputValue('#type'), '');
});

await test('Contact : envoi vide → 3 champs à corriger, focus sur le nom', 'contact.html', async (page) => {
  await page.click('#devis-form [type="submit"]');
  assert.match(await page.textContent('[data-form-summary]'), /^3 champs sont à corriger/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nom');
  assert.equal(await page.isVisible('#devis-envoi'), false, 'aucun faux succès');
});

await test('Contact sans serveur : demande rédigée, envoi WhatsApp et e-mail', 'contact.html', async (page) => {
  await fillValid(page);
  await page.click('#devis-form [type="submit"]');
  assert.equal(await page.isVisible('#devis-form'), false);
  assert.equal(await page.isVisible('#devis-envoi'), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'devis-envoi', 'focus sur l’étape finale');
  const wa = decodeURIComponent(await attr(page, '#envoi-whatsapp', 'href'));
  assert.ok(wa.startsWith('https://wa.me/22893791188?text='));
  for (const s of ['Nom : Kofi Adzoa', 'Entreprise : Ecobank Togo', 'Type de projet : Spot publicitaire', 'Budget estimé : 150 000 à 350 000 FCFA', 'Spot de 30 secondes']) {
    assert.ok(wa.includes(s), `message WhatsApp sans « ${s} »`);
  }
  const mail = decodeURIComponent(await attr(page, '#envoi-email', 'href'));
  assert.match(mail, /^mailto:thierryamenyah1@gmail\.com\?subject=Demande de devis : Kofi Adzoa&body=Bonjour Genesys/);
});

await test('Contact : « Modifier ma demande » rend le formulaire intact', 'contact.html', async (page) => {
  await fillValid(page);
  await page.click('#devis-form [type="submit"]');
  await page.click('#envoi-modifier');
  assert.equal(await page.isVisible('#devis-form'), true);
  assert.equal(await page.inputValue('#nom'), 'Kofi Adzoa');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nom');
});

await test('Contact avec serveur : succès réel après réponse 200', 'contact.html', async (page) => {
  let payload;
  await page.route('**/api/devis', async (r) => { payload = JSON.parse(r.request().postData()); await r.fulfill({ status: 200, body: '{}' }); });
  await page.evaluate(() => { document.getElementById('devis-form').dataset.endpoint = '/api/devis'; });
  await fillValid(page);
  await page.click('#devis-form [type="submit"]');
  await page.waitForSelector('#devis-succes:not([hidden])');
  assert.equal(payload.nom, 'Kofi Adzoa');
  assert.equal(payload.type, 'spot');
});

await test('Contact avec serveur : erreur 500 → message, données conservées', 'contact.html', async (page) => {
  await page.route('**/api/devis', (r) => r.fulfill({ status: 500, body: '' }));
  await page.evaluate(() => { document.getElementById('devis-form').dataset.endpoint = '/api/devis'; });
  await fillValid(page);
  await page.click('#devis-form [type="submit"]');
  await page.waitForSelector('.toast-error');
  assert.equal(await page.isVisible('#devis-form'), true);
  assert.equal(await page.isVisible('#devis-succes'), false);
  assert.equal(await page.inputValue('#nom'), 'Kofi Adzoa');
  assert.equal(await attr(page, '#devis-form [type="submit"]', 'aria-busy'), null);
});

await test('Contact mobile : formulaire avant les coordonnées, sans débordement', 'contact.html', async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const [form, aside] = await page.evaluate(() => [
    document.getElementById('devis-form').getBoundingClientRect().top,
    document.querySelector('main aside').getBoundingClientRect().top,
  ]);
  assert.ok(form < aside);
}, { width: 360, height: 760 });

// --- Offres --------------------------------------------------------------
await test('Offres : chaque bouton d’offre pré-remplit une option existante du devis', 'services.html', async (page) => {
  const presets = await page.locator('main a[href*="contact.html?pack="]').evaluateAll((as) => as.map((a) => new URL(a.href).searchParams.get('pack')));
  assert.deepEqual(presets, ['bronze', 'silver', 'gold', 'performance', 'souvenir', 'prestige', 'royal']);
  await page.goto(`${server.url}/contact.html`);
  const options = await page.locator('#type option').evaluateAll((os) => os.map((o) => o.value));
  for (const p of presets) assert.ok(options.includes(p), `option « ${p} » absente du formulaire de devis`);
});

await test('Offres : un seul h1, hiérarchie continue, prix tous affichés', 'services.html', async (page) => {
  const levels = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => +h.tagName[1]));
  assert.equal(levels.filter((l) => l === 1).length, 1);
  levels.forEach((l, i) => i && assert.ok(l - levels[i - 1] <= 1, `saut h${levels[i - 1]} → h${l}`));
  const prices = await page.locator('.pack-price').allTextContents();
  assert.equal(prices.length, 7);
  assert.equal(await page.locator('#ponctuels tbody tr').count(), 6);
});

await test('Offres mobile : carrousels défilants, focusables, sans débordement de page', 'services.html', async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const scrollers = await page.locator('.scroller').evaluateAll((els) => els.map((e) => ({
    scrollable: e.scrollWidth > e.clientWidth, tabindex: e.getAttribute('tabindex'), label: e.getAttribute('aria-label'),
  })));
  assert.equal(scrollers.length, 2);
  for (const s of scrollers) {
    assert.ok(s.scrollable, 'carrousel non défilant');
    assert.equal(s.tabindex, '0');
    assert.ok(s.label);
  }
  await page.focus('#abonnements .scroller');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  assert.ok(await page.locator('#abonnements .scroller').evaluate((e) => e.scrollLeft > 0), 'défilement au clavier');
  assert.equal(await page.locator('#ponctuels .table-stack td >> nth=0').evaluate((td) => getComputedStyle(td).display), 'grid');
}, { width: 360, height: 760 });

await test('Offres desktop : grilles sans défilement horizontal', 'services.html', async (page) => {
  const scrollable = await page.locator('.scroller').evaluateAll((els) => els.map((e) => e.scrollWidth > e.clientWidth + 1));
  assert.deepEqual(scrollable, [false, false]);
  assert.equal(await page.isVisible('.scroller-hint'), false);
}, { width: 1440, height: 900 });

await test('Offres : FAQ au clavier et ancres sous l’en-tête collant', 'services.html', async (page) => {
  const summary = page.locator('#faq summary').first();
  await summary.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#faq details').first().evaluate((d) => d.open), true);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#faq details').first().evaluate((d) => d.open), false);
  await page.click('.page-nav a[href="#evenements"]');
  await page.waitForTimeout(800);
  const [titleTop, headerBottom] = await page.evaluate(() => [
    document.getElementById('titre-evenements').getBoundingClientRect().top,
    document.querySelector('.site-header').getBoundingClientRect().bottom,
  ]);
  assert.ok(titleTop >= headerBottom, `titre masqué par l’en-tête (${titleTop} < ${headerBottom})`);
});

await browser.close();
server.close();
for (const [status, name, err] of results) console.log(`${status} ${name}${err ? `\n    → ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(failed ? `\n✗ ${failed} test(s) en échec sur ${results.length}` : `\n✓ ${results.length} tests réussis`);
process.exit(failed ? 1 : 0);
