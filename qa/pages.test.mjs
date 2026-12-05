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
const clippedButtons = (page) => page.evaluate(() => [...document.querySelectorAll('main .btn')].filter((b) => {
  if (!b.offsetParent) return false;
  const r = b.getBoundingClientRect();
  if (b.scrollWidth > b.clientWidth + 1) return true;
  // Dans un carrousel, les cartes hors écran restent atteignables par défilement
  if (!b.closest('.scroller') && (r.right > innerWidth + 1 || r.left < -1)) return true;
  for (let p = b.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX !== 'visible' && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll') {
      const pr = p.getBoundingClientRect();
      if (r.right > pr.right + 1 || r.left < pr.left - 1) return true;
    }
  }
  return false;
}).map((b) => b.textContent.trim()));

async function fillValid(page) {
  await page.fill('#nom', 'Kofi Adzoa');
  await page.fill('#email', 'kofi@entreprise.com');
  await page.fill('#entreprise', 'Ecobank');
  await page.selectOption('#type', 'creative');
  await page.click('label.chip:has-text("150 000 à 400 000")');
  await page.fill('#message', 'Spot de 30 secondes pour le lancement.');
}

// --- Accueil -------------------------------------------------------------
await test('Accueil : un seul h1, hiérarchie de titres continue', 'index.html', async (page) => {
  const levels = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => +h.tagName[1]));
  assert.equal(levels.filter((l) => l === 1).length, 1);
  levels.forEach((l, i) => i && assert.ok(l - levels[i - 1] <= 1, `saut de niveau h${levels[i - 1]} → h${l}`));
});

await test('Accueil : chaque offre mène au devis pré-rempli ou à son détail', 'index.html', async (page) => {
  const hrefs = await page.locator('.card-pack a.btn').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  assert.deepEqual(hrefs, ['contact.html?pack=pme', 'services.html#unite', 'services.html#abonnements', 'services.html#campagnes']);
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
  assert.deepEqual(await clippedButtons(page), [], 'boutons rognés');
  const [cta, media] = await page.evaluate(() => [
    document.querySelector('.hero-actions').getBoundingClientRect().top,
    document.querySelector('.hero-media').getBoundingClientRect().top,
  ]);
  assert.ok(cta < media, 'les boutons doivent précéder la vidéo');
  assert.ok(cta < 760, 'boutons visibles sans défiler');
}, { width: 360, height: 760 });

// --- Contact -------------------------------------------------------------
await test('Contact : pré-remplissage depuis ?pack=growth', 'contact.html?pack=growth', async (page) => {
  assert.equal(await page.inputValue('#type'), 'growth');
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
  for (const s of ['Nom : Kofi Adzoa', 'Entreprise : Ecobank', 'Type de projet : Vidéo Creative', 'Budget estimé : 150 000 à 400 000 FCFA', 'Spot de 30 secondes']) {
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
  assert.equal(payload.type, 'creative');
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
  assert.deepEqual(await clippedButtons(page), [], 'boutons rognés');
  const [form, aside] = await page.evaluate(() => [
    document.getElementById('devis-form').getBoundingClientRect().top,
    document.querySelector('main aside').getBoundingClientRect().top,
  ]);
  assert.ok(form < aside);
}, { width: 360, height: 760 });

// --- Offres --------------------------------------------------------------
await test('Offres : chaque bouton d’offre pré-remplit une option existante du devis', 'services.html', async (page) => {
  const presets = await page.locator('main a[href*="contact.html?pack="]').evaluateAll((as) => as.map((a) => new URL(a.href).searchParams.get('pack')));
  assert.deepEqual(presets, ['pme', 'essential', 'creative', 'cinematic', 'starter', 'growth', 'business', 'strategie', 'lancement', 'corporate']);
  await page.goto(`${server.url}/contact.html`);
  const options = await page.locator('#type option').evaluateAll((os) => os.map((o) => o.value));
  for (const p of presets) assert.ok(options.includes(p), `option « ${p} » absente du formulaire de devis`);
});

await test('Offres : un seul h1, hiérarchie continue, prix tous affichés', 'services.html', async (page) => {
  const levels = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => +h.tagName[1]));
  assert.equal(levels.filter((l) => l === 1).length, 1);
  levels.forEach((l, i) => i && assert.ok(l - levels[i - 1] <= 1, `saut h${levels[i - 1]} → h${l}`));
  const prices = await page.locator('.pack-price').allTextContents();
  assert.equal(prices.length, 8);
  assert.equal(await page.locator('#panel-fcfa tbody tr').count(), 5);
});

await test('Offres mobile : carrousels défilants, focusables, sans débordement de page', 'services.html', async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await clippedButtons(page), [], 'boutons rognés');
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
  assert.equal(await page.locator('#complementaires .table-stack td >> nth=0').evaluate((td) => getComputedStyle(td).display), 'grid');
}, { width: 360, height: 760 });

await test('Offres desktop : grilles sans défilement horizontal', 'services.html', async (page) => {
  const scrollable = await page.locator('.scroller').evaluateAll((els) => els.map((e) => e.scrollWidth > e.clientWidth + 1));
  assert.deepEqual(scrollable, [false, false]);
  assert.equal(await page.isVisible('.scroller-hint'), false);
  assert.deepEqual(await page.locator('main .table-wrap').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length), 0, 'tableau qui déborde');
  // Espace insécable : largeur normale (les fichiers Gotham fournis ont un glyphe U+00A0 de 25 em)
  const w = await page.evaluate(() => {
    const el = document.createElement('span'); el.textContent = '150 000 FCFA'; el.style.cssText = 'font-size:16px;white-space:nowrap';
    document.body.append(el); const width = el.getBoundingClientRect().width; el.remove(); return width;
  });
  assert.ok(w < 160, `« 150 000 FCFA » mesure ${Math.round(w)} px`);
}, { width: 1440, height: 900 });

await test('Offres : FAQ au clavier et ancres sous l’en-tête collant', 'services.html', async (page) => {
  const summary = page.locator('#faq summary').first();
  await summary.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#faq details').first().evaluate((d) => d.open), true);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#faq details').first().evaluate((d) => d.open), false);
  await page.click('.page-nav a[href="#campagnes"]');
  await page.waitForTimeout(800);
  const [titleTop, headerBottom] = await page.evaluate(() => [
    document.getElementById('titre-campagnes').getBoundingClientRect().top,
    document.querySelector('.site-header').getBoundingClientRect().bottom,
  ]);
  assert.ok(titleTop >= headerBottom, `titre masqué par l’en-tête (${titleTop} < ${headerBottom})`);
});

// --- Réalisations --------------------------------------------------------
const visibleProjects = (page) => page.locator('[data-portfolio-grid] > li:not([hidden]) .card-title').allTextContents();

await test('Réalisations : compteurs calculés d’après les projets', 'portfolio.html', async (page) => {
  const counts = await page.locator('[data-portfolio-filters] .chip').evaluateAll((cs) => cs.map((c) => [c.dataset.value, c.querySelector('[data-count]').textContent]));
  assert.deepEqual(counts, [['all', '(6)'], ['spot', '(2)'], ['reels', '(1)'], ['corporate', '(1)'], ['event', '(1)'], ['motion', '(1)']]);
  assert.equal(await page.textContent('[data-portfolio-count]'), '6 réalisations');
});

await test('Réalisations : filtre, annonce, adresse partageable', 'portfolio.html', async (page) => {
  await page.click('[data-value="spot"]');
  assert.deepEqual(await visibleProjects(page), ['Ecobank', 'Moov Africa']);
  assert.equal(await page.textContent('[data-portfolio-count]'), '2 réalisations dans cette catégorie');
  assert.equal(await attr(page, '[data-portfolio-count]', 'aria-live'), 'polite');
  assert.equal(await attr(page, '[data-value="spot"]', 'aria-pressed'), 'true');
  assert.equal(new URL(page.url()).searchParams.get('categorie'), 'spot');
  await page.click('[data-value="all"]');
  assert.equal((await visibleProjects(page)).length, 6);
  assert.equal(new URL(page.url()).searchParams.has('categorie'), false);
});

await test('Réalisations : filtre lu depuis l’adresse, valeur inconnue ignorée', 'portfolio.html?categorie=reels', async (page) => {
  assert.deepEqual(await visibleProjects(page), ['Le Belvédère']);
  assert.equal(await attr(page, '[data-value="reels"]', 'aria-pressed'), 'true');
  await page.goto(`${server.url}/portfolio.html?categorie=inconnue`, { waitUntil: 'networkidle' });
  assert.equal((await visibleProjects(page)).length, 6);
});

await test('Réalisations : état vide et retour à tous les projets', 'portfolio.html', async (page) => {
  await page.evaluate(() => { document.querySelector('[data-category="motion"]').dataset.category = 'archive'; });
  await page.click('[data-value="motion"]');
  assert.equal(await page.isVisible('[data-portfolio-empty]'), true);
  assert.equal(await page.textContent('[data-portfolio-count]'), 'Aucune réalisation dans cette catégorie');
  await page.click('[data-portfolio-reset]');
  assert.equal(await page.isVisible('[data-portfolio-empty]'), false);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.value), 'all');
});

await test('Réalisations : aucun bouton factice (lecture sans vidéo, « charger plus »)', 'portfolio.html', async (page) => {
  assert.equal(await page.locator('.play-button:not([href]):not([data-video])').count(), 0);
  assert.equal(await page.getByText('Charger plus').count(), 0);
});

await test('Réalisations mobile : sans débordement, filtres utilisables', 'portfolio.html', async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await clippedButtons(page), [], 'boutons rognés');
  await page.click('[data-value="event"]');
  assert.deepEqual(await visibleProjects(page), ['Mariage de Kokou et Afi']);
}, { width: 360, height: 760 });

// --- À propos ------------------------------------------------------------
await test('À propos : un seul h1, hiérarchie continue, motif décoratif masqué', 'about.html', async (page) => {
  const levels = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map((h) => +h.tagName[1]));
  assert.equal(levels.filter((l) => l === 1).length, 1);
  levels.forEach((l, i) => i && assert.ok(l - levels[i - 1] <= 1, `saut h${levels[i - 1]} → h${l}`));
  assert.equal(await attr(page, '.brand-motif', 'aria-hidden'), 'true');
  assert.equal(await page.locator('.principle').count(), 5);
  assert.equal(await page.locator('.client-grid > li').count(), 10);
});

await test('À propos mobile : chiffres alignés, montants non coupés, sans débordement', 'about.html', async (page) => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await clippedButtons(page), [], 'boutons rognés');
  const tops = await page.locator('.stat-row dd').evaluateAll((dds) => dds.map((d) => Math.round(d.getBoundingClientRect().top)));
  assert.equal(new Set(tops).size, 1, `valeurs désalignées : ${tops.join(', ')}`);
  const broken = await page.evaluate(() => [...document.querySelectorAll('main p')].filter((p) => /d d{3}/.test(p.textContent)).map((p) => p.textContent.slice(0, 60)));
  assert.deepEqual(broken, [], 'montants avec espace sécable');
}, { width: 360, height: 760 });

// --- Connexion / inscription --------------------------------------------
await test('Connexion vide : 2 erreurs, focus sur l’e-mail, aucun message d’ouverture', 'login.html', async (page) => {
  await page.click('form [type="submit"]');
  assert.match(await page.textContent('[data-form-summary]'), /^2 champs sont à corriger/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'email');
  assert.equal(await page.isVisible('[data-auth-notice]'), false);
});

await test('Connexion sans serveur : pas de faux succès, message honnête', 'login.html', async (page) => {
  await page.fill('#email', 'kofi@entreprise.com');
  await page.fill('#mdp', 'motdepasse');
  await page.click('form [type="submit"]');
  assert.equal(await page.isVisible('[data-auth-notice]'), true);
  assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-auth-notice')), true);
  assert.match(page.url(), /login.html$/, 'aucune redirection');
});

await test('Connexion avec serveur : 401 → identifiants incorrects, 200 → redirection', 'login.html', async (page) => {
  let status = 401;
  await page.route('**/api/login', (r) => r.fulfill({ status, body: '{}' }));
  await page.evaluate(() => { const f = document.querySelector('form[data-auth]'); f.dataset.endpoint = '/api/login'; f.dataset.redirect = 'portfolio.html'; });
  await page.fill('#email', 'kofi@entreprise.com');
  await page.fill('#mdp', 'mauvais');
  await page.click('form [type="submit"]');
  await page.waitForFunction(() => !document.querySelector('[data-form-summary]').hidden);
  assert.match(await page.textContent('[data-form-summary]'), /E-mail ou mot de passe incorrect/);
  assert.equal(await page.inputValue('#mdp'), '', 'mot de passe effacé');
  status = 200;
  await page.fill('#mdp', 'bon');
  await Promise.all([page.waitForURL(/portfolio.html$/), page.click('form [type="submit"]')]);
});

await test('Inscription : confirmation différente, mot de passe trop court, conditions', 'register.html', async (page) => {
  await page.fill('#mdp', 'court');
  await page.fill('#mdp2', 'autre');
  await page.click('form [type="submit"]');
  assert.equal(await page.textContent('#mdp-error'), 'Saisissez au moins 8 caractères.');
  assert.equal(await page.textContent('#mdp2-error'), 'Les deux mots de passe ne correspondent pas.');
  assert.equal(await page.textContent('#cgu-error'), 'Cochez cette case pour continuer.');
  assert.equal(await attr(page, '#mdp', 'aria-describedby'), 'mdp-hint mdp-error');
});

await test('Inscription avec serveur : 409 → compte existant, confirmation non envoyée', 'register.html', async (page) => {
  let payload;
  await page.route('**/api/register', async (r) => { payload = JSON.parse(r.request().postData()); await r.fulfill({ status: 409, body: '{}' }); });
  await page.evaluate(() => { document.querySelector('form[data-auth]').dataset.endpoint = '/api/register'; });
  await page.fill('#nom', 'Kofi Adzoa');
  await page.fill('#email', 'kofi@entreprise.com');
  await page.fill('#tel', '+228 90 00 00 00');
  await page.fill('#mdp', 'motdepasse1');
  await page.fill('#mdp2', 'motdepasse1');
  await page.check('input[name="cgu"]');
  await page.click('form [type="submit"]');
  await page.waitForFunction(() => !document.querySelector('[data-form-summary]').hidden);
  assert.match(await page.textContent('[data-form-summary]'), /Un compte existe déjà/);
  assert.equal(payload.password_confirm, undefined);
  assert.equal(payload.email, 'kofi@entreprise.com');
});

await test('Authentification desktop : panneau de marque à gauche, un seul logo visible', 'login.html', async (page) => {
  const [aside, main] = await page.evaluate(() => [document.querySelector('.auth-aside').getBoundingClientRect().left, document.querySelector('.auth-main').getBoundingClientRect().left]);
  assert.ok(aside < main);
  assert.equal(await page.locator('.auth-topbar > .site-logo').evaluate((e) => getComputedStyle(e).visibility), 'hidden');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip-link');
}, { width: 1440, height: 900 });

await test('Authentification mobile : formulaire seul, sans débordement', 'register.html', async (page) => {
  assert.equal(await page.isVisible('.auth-aside'), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(await clippedButtons(page), [], 'boutons rognés');
}, { width: 360, height: 760 });

await browser.close();
server.close();
for (const [status, name, err] of results) console.log(`${status} ${name}${err ? `\n    → ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(failed ? `\n✗ ${failed} test(s) en échec sur ${results.length}` : `\n✓ ${results.length} tests réussis`);
process.exit(failed ? 1 : 0);
