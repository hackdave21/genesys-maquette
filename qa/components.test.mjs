// Tests d'interaction et de clavier des composants (styleguide-composants.html).
// Usage : npm run test:components
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { start } from './server.mjs';

const server = await start();
const browser = await chromium.launch();
const results = [];

async function test(name, fn, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, colorScheme: 'light' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}/styleguide-composants.html`, { waitUntil: 'networkidle' });
  try {
    await fn(page);
    assert.deepEqual(errors, [], 'erreurs JS');
    results.push(['✓', name]);
  } catch (e) {
    results.push(['✗', name, e.message.split('\n')[0]]);
  }
  await ctx.close();
}

const attr = (page, sel, name) => page.locator(sel).getAttribute(name);
const focusedId = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent.trim());

await test('Filtres : sélection unique et annonce', async (page) => {
  await page.click('[data-value="reels"]');
  assert.equal(await attr(page, '[data-value="reels"]', 'aria-pressed'), 'true');
  assert.equal(await attr(page, '[data-value="all"]', 'aria-pressed'), 'false');
  assert.match(await page.textContent('[data-chip-output]'), /Reels et TikTok/);
});

await test('Onglets : flèches, Fin, panneaux et tabulation unique', async (page) => {
  assert.equal(await attr(page, '#tab-oneshot', 'tabindex'), '-1');
  await page.focus('#tab-mensuel');
  await page.keyboard.press('ArrowRight');
  assert.equal(await focusedId(page), 'tab-oneshot');
  assert.equal(await attr(page, '#tab-oneshot', 'aria-selected'), 'true');
  assert.equal(await page.isVisible('#panel-oneshot'), true);
  assert.equal(await page.isVisible('#panel-mensuel'), false);
  await page.keyboard.press('End');
  assert.equal(await focusedId(page), 'tab-event');
  await page.keyboard.press('ArrowRight');
  assert.equal(await focusedId(page), 'tab-mensuel', 'retour au début');
});

await test('Formulaire vide : résumé, erreurs liées, focus sur le 1er champ', async (page) => {
  await page.click('#demo-form [type="submit"]');
  const summary = page.locator('[data-form-summary]');
  assert.equal(await summary.isVisible(), true);
  assert.match(await summary.textContent(), /^6 champs sont à corriger/);
  assert.equal(await summary.getAttribute('role'), 'alert');
  assert.equal(await focusedId(page), 'nom');
  assert.equal(await attr(page, '#nom', 'aria-invalid'), 'true');
  assert.match(await attr(page, '#nom', 'aria-describedby'), /nom-error/);
  assert.equal(await page.textContent('#nom-error'), 'Ce champ est obligatoire.');
  assert.equal(await page.textContent('#type-error'), 'Choisissez une option.');
  assert.equal(await page.textContent('#budget-error'), 'Choisissez une option.');
  assert.equal(await attr(page, 'input[name="budget"] >> nth=2', 'aria-invalid'), 'true', 'tout le groupe radio est marqué');
});

await test('Formulaire : e-mail invalide à la sortie du champ, correction en direct', async (page) => {
  await page.fill('#email', 'kofi@entreprise');
  await page.keyboard.press('Tab');
  assert.match(await page.textContent('#email-error'), /adresse e-mail valide/);
  await page.fill('#email', 'kofi@entreprise.com');
  assert.equal(await page.isVisible('#email-error'), false);
  assert.equal(await attr(page, '#email', 'aria-invalid'), null);
  assert.doesNotMatch((await attr(page, '#email', 'aria-describedby')) ?? '', /email-error/);
});

await test('Formulaire : clic sur Envoyer juste après une saisie invalide, l’envoi a bien lieu', async (page) => {
  // Régression : le message inséré à la sortie du champ décalait le bouton et le clic tombait à côté
  await page.fill('#email', 'invalide');
  await page.click('#demo-form [type="submit"]');
  assert.equal(await page.isVisible('[data-form-summary]'), true, 'le formulaire n’a pas été soumis');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nom');
});

await test('Formulaire : aide conservée + erreur sur le téléphone', async (page) => {
  await page.fill('#tel', '12');
  await page.keyboard.press('Tab');
  assert.equal(await attr(page, '#tel', 'aria-describedby'), 'tel-hint tel-error');
});

await test('Formulaire valide : bouton en chargement puis notification', async (page) => {
  await page.fill('#nom', 'Kofi Adzoa');
  await page.fill('#email', 'kofi@entreprise.com');
  await page.selectOption('#type', 'Spot publicitaire');
  await page.click('label.chip:has-text("150 000 à 350 000")');
  assert.equal(await page.isChecked('input[value="150-350"]'), true);
  await page.fill('#mdp', 'motdepasse1');
  await page.check('input[name="rgpd"]');
  await page.click('#demo-form [type="submit"]');
  assert.equal(await attr(page, '#demo-form [type="submit"]', 'aria-busy'), 'true');
  assert.equal(await page.locator('#demo-form [type="submit"]').isDisabled(), true);
  await page.waitForSelector('.toast-success');
  assert.equal(await attr(page, '.toast-region', 'aria-live'), 'polite');
  assert.equal(await attr(page, '#demo-form [type="submit"]', 'aria-busy'), null);
});

await test('Mot de passe : afficher / masquer', async (page) => {
  await page.click('[data-password-toggle]');
  assert.equal(await attr(page, '#mdp', 'type'), 'text');
  assert.equal(await attr(page, '[data-password-toggle]', 'aria-pressed'), 'true');
  assert.equal(await attr(page, '[data-password-toggle]', 'aria-label'), 'Masquer le mot de passe');
});

await test('Modale : focus à l’intérieur, Échap ferme et rend le focus', async (page) => {
  const opener = page.locator('[data-dialog-open="demo-modal"]');
  await opener.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#demo-modal').evaluate((d) => d.open), true);
  assert.equal(await page.evaluate(() => document.getElementById('demo-modal').contains(document.activeElement)), true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#demo-modal').evaluate((d) => d.open), false);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.dialogOpen), 'demo-modal');
});

await test('Modale : clic sur le fond ferme', async (page) => {
  await page.click('[data-dialog-open="demo-modal"]');
  await page.waitForTimeout(400);
  await page.mouse.click(10, 10);
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#demo-modal').evaluate((d) => d.open), false);
});

await test('Tiroir : ouverture, enregistrement, notification', async (page) => {
  await page.click('[data-dialog-open="demo-drawer"]');
  await page.waitForTimeout(400);
  assert.equal(await page.isVisible('#d-nom'), true);
  await page.click('#demo-drawer .btn-primary');
  await page.waitForSelector('.toast-success:has-text("Témoignage enregistré")');
  assert.equal(await page.locator('#demo-drawer').evaluate((d) => d.open), false);
});

await test('Notification visible et cliquable au-dessus d’un tiroir ouvert', async (page) => {
  await page.click('[data-dialog-open="demo-drawer"]');
  await page.waitForTimeout(400);
  await page.evaluate(() => GenesysUI.toast('Enregistrement impossible.', { type: 'error' }));
  await page.waitForSelector('.toast-error');
  const onTop = await page.evaluate(() => {
    const t = document.querySelector('.toast-error .toast-close').getBoundingClientRect();
    return !!document.elementFromPoint(t.x + t.width / 2, t.y + t.height / 2)?.closest('.toast-error');
  });
  assert.equal(onTop, true, 'le toast est masqué par le tiroir');
  await page.click('.toast-error .toast-close');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.toast-error').count(), 0);
  assert.equal(await page.locator('#demo-drawer').evaluate((d) => d.open), true, 'le tiroir reste ouvert');
});

await test('Vidéo : iframe youtube-nocookie au clic, retirée à la fermeture', async (page) => {
  assert.equal(await page.locator('iframe').count(), 0, 'aucune iframe avant le clic');
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
  await page.click('[data-video]');
  const src = await page.locator('.modal-video iframe').getAttribute('src');
  assert.match(src, /^https:\/\/www\.youtube-nocookie\.com\/embed\/aqz-KE-bpKQ/);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.modal-video iframe').count(), 0);
});

await test('Mobile 360 px : tableau empilé, cibles tactiles, pas de débordement', async (page) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(overflow, false, 'débordement horizontal');
  assert.equal(await page.locator('.table-stack td >> nth=0').evaluate((td) => getComputedStyle(td).display), 'grid');
  const small = await page.evaluate(() => [...document.querySelectorAll('main .btn:not(.btn-sm), main .chip, main .play-button')]
    .filter((el) => el.offsetParent && el.getBoundingClientRect().height < 44).map((el) => el.textContent.trim() || el.getAttribute('aria-label')));
  assert.deepEqual(small, [], 'cibles < 44 px');
}, { width: 360, height: 780 });

await test('Thème sombre : bascule et icônes du sprite visibles', async (page) => {
  await page.click('[data-theme-toggle]');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  const iconSize = await page.locator('.btn-primary.btn-lg svg').boundingBox();
  assert.ok(iconSize.width >= 19 && iconSize.width <= 21, 'icône 20 px');
  const stroke = await page.locator('.btn-primary.btn-lg svg').evaluate((s) => getComputedStyle(s).stroke);
  assert.notEqual(stroke, 'none', 'trait appliqué via base.css');
});

await browser.close();
server.close();
for (const [status, name, err] of results) console.log(`${status} ${name}${err ? `\n    → ${err}` : ''}`);
const failed = results.filter((r) => r[0] === '✗').length;
console.log(failed ? `\n✗ ${failed} test(s) en échec sur ${results.length}` : `\n✓ ${results.length} tests réussis`);
process.exit(failed ? 1 : 0);
