// Tests de caractérisation des pages Témoignages (ajout et liste) : décrivent
// le comportement existant et doivent passer AVANT et APRÈS la migration.
// Données : localStorage « genesys_testimonials », réinitialisé avant chaque test.
// Lancés seuls : node qa/temoignages.characterization.mjs
import assert from 'node:assert/strict';

// Sélecteurs communs à l'ancienne page et à la nouvelle
const ROWS = '#testimonials-table-body tr';
const FILTER = 'button.f-pill, [data-temoignages-filters] .chip';
const EDIT = ':is(button[title="Modifier"], button[data-action="edit"])';
const DELETE = ':is(button[title="Supprimer"], button[data-action="delete"])';
const TOGGLE = 'td:nth-child(3) button';
const norm = (s) => s.replace(/\s+/g, ' ').trim();

export async function resetData(page) {
  await page.evaluate(() => localStorage.removeItem('genesys_testimonials'));
  await page.reload({ waitUntil: 'networkidle' });
}
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('genesys_testimonials')));
const rowNames = (page) => page.locator(`${ROWS}:visible td:first-child`).allTextContents().then((a) => a.map((t) => norm(t)));

export const liste = [
  ['Témoignages : 3 témoignages par défaut, du plus récent au plus ancien', async (page) => {
    await resetData(page);
    const names = await rowNames(page);
    assert.equal(names.length, 3);
    assert.match(names[0], /^Koffi Mensah/);
    assert.match(names[1], /^Amina Bello/);
    assert.match(names[2], /^Jean-Pierre Lawson/);
  }],
  ['Témoignages : filtres Publiés / Brouillons et recherche', async (page) => {
    await resetData(page);
    await page.locator(FILTER, { hasText: /Publi/ }).first().click();
    assert.equal((await rowNames(page)).length, 2);
    await page.locator(FILTER, { hasText: /Brouillon/ }).first().click();
    const drafts = await rowNames(page);
    assert.equal(drafts.length, 1);
    assert.match(drafts[0], /^Koffi Mensah/);
    await page.locator(FILTER, { hasText: /^\s*Tous/ }).first().click();
    await page.fill('#search-input', 'bella');
    const found = await rowNames(page);
    assert.equal(found.length, 1);
    assert.match(found[0], /^Amina Bello/);
  }],
  ['Témoignages : bascule du statut d’un clic, enregistrée', async (page) => {
    await resetData(page);
    await page.locator(`${ROWS}:has-text("Koffi Mensah") ${TOGGLE}`).click();
    const item = (await stored(page)).find((t) => t.name === 'Koffi Mensah');
    assert.equal(item.status, 'published');
  }],
  ['Témoignages : modification dans le tiroir, enregistrée', async (page) => {
    await resetData(page);
    await page.locator(`${ROWS}:has-text("Amina Bello") ${EDIT}`).click();
    await page.waitForTimeout(400);
    assert.equal(await page.inputValue('#edit-name'), 'Amina Bello');
    assert.equal(await page.inputValue('#edit-status'), 'published');
    await page.fill('#edit-company', 'Fondatrice - Bella Mode Lomé');
    await page.selectOption('#edit-status', 'draft');
    await page.click('#form-edit [type="submit"]');
    await page.waitForTimeout(400);
    const item = (await stored(page)).find((t) => t.name === 'Amina Bello');
    assert.equal(item.company, 'Fondatrice - Bella Mode Lomé');
    assert.equal(item.status, 'draft');
  }],
  ['Témoignages : suppression après confirmation', async (page) => {
    await resetData(page);
    await page.locator(`${ROWS}:has-text("Jean-Pierre Lawson") ${DELETE}`).click();
    await page.waitForTimeout(300);
    await page.click('#btn-confirm-delete');
    await page.waitForTimeout(300);
    const list = await stored(page);
    assert.equal(list.length, 2);
    assert.ok(!list.some((t) => t.name === 'Jean-Pierre Lawson'));
    assert.equal((await rowNames(page)).length, 2);
  }],
];

export const ajout = [
  ['Ajout de témoignage : enregistrement puis retour à la liste', async (page) => {
    await resetData(page);
    await page.fill('#name', 'Afi Koudjo');
    await page.fill('#company', 'Gérante - Afi Couture');
    await page.fill('#text', 'Une vidéo superbe pour le lancement de ma collection.');
    await page.selectOption('#status', 'draft');
    await Promise.all([page.waitForURL(/temoignages-liste\.html$/, { timeout: 5000 }), page.click('#form-testimonial [type="submit"]')]);
    const item = (await stored(page)).find((t) => t.name === 'Afi Koudjo');
    assert.ok(item, 'témoignage non enregistré');
    assert.equal(item.company, 'Gérante - Afi Couture');
    assert.equal(item.status, 'draft');
    // Ancienne page : tri des identifiants comme du texte, le nouveau témoignage
    // n'arrive pas en tête. Le tri du plus récent est vérifié dans les tests de la nouvelle page.
    assert.ok((await rowNames(page)).some((n) => /^Afi Koudjo/.test(n)), 'absent de la liste');
  }],
  ['Ajout de témoignage : champs obligatoires, rien n’est enregistré', async (page) => {
    await resetData(page);
    await page.click('#form-testimonial [type="submit"]');
    await page.waitForTimeout(400);
    assert.match(page.url(), /temoignages-ajouter\.html$/);
    assert.equal((await stored(page)).length, 3);
  }],
];

const { pathToFileURL } = await import('node:url');
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import('playwright');
  const { start } = await import('./server.mjs');
  const server = await start(4180);
  const browser = await chromium.launch();
  let failed = 0;
  for (const [suite, path] of [[liste, 'temoignages-liste.html'], [ajout, 'temoignages-ajouter.html']]) {
    for (const [name, fn] of suite) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`${server.url}/admin/${path}`, { waitUntil: 'networkidle' });
      try { await fn(page); console.log(`✓ ${name}`); } catch (e) { failed++; console.log(`✗ ${name}\n    → ${e.message.split('\n').slice(0, 4).join(' | ')}`); }
      await page.close();
    }
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
}
