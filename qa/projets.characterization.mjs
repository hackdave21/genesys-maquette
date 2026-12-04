// Tests de caractérisation de admin/projets.html : décrivent le comportement
// existant (kanban à 4 colonnes, bascule vers la vue Liste) et doivent passer
// AVANT et APRÈS la migration. Lancés seuls : node qa/projets.characterization.mjs
import assert from 'node:assert/strict';

export const COLONNES = [
  ['Scripting', ['Spot Ecobank Togo', 'Reels Le Belvédère']],
  ['Tournage', ['Mariage Kokou & Afi', 'Spot Hôtel Sarakawa']],
  ['Montage', ['Motion GIZ Togo', 'Aftermovie Togo Fashion']],
  ['Terminé', ['Reels Teranga Burger', 'Spot Moov Africa']],
];

// Sélecteurs communs à l'ancienne page et à la nouvelle
const COLUMN = '#kanban-view > *';
const COLUMN_TITLE = ':is(span.font-jakarta, .kanban-col-title)';
const CARD_TITLE = ':is(p.text-sm.font-semibold, .kanban-card-title)';
const LIST_NAME = '#list-view :is(p.text-sm.font-semibold, .project-name)';
const norm = (s) => s.replace(/\s+/g, ' ').trim();

export const characterization = [
  ['Projets : 4 colonnes et leurs cartes, dans l’ordre', async (page) => {
    const cols = page.locator(COLUMN);
    assert.equal(await cols.count(), 4);
    for (let i = 0; i < 4; i++) {
      const [title, cards] = COLONNES[i];
      assert.match(norm(await cols.nth(i).locator(COLUMN_TITLE).first().textContent()), new RegExp('^' + title));
      assert.deepEqual((await cols.nth(i).locator(CARD_TITLE).allTextContents()).map(norm), cards);
    }
  }],
  ['Projets : bascule vers la vue Liste puis retour au kanban', async (page) => {
    assert.equal(await page.isVisible('#list-view'), false);
    await page.click('#btn-list');
    assert.equal(await page.isVisible('#list-view'), true);
    // Ancienne page : sur grand écran, le kanban restait visible sous la liste
    // (md:grid l'emportait sur hidden). Vérifié dans les tests de la nouvelle page.
    const names = (await page.locator(LIST_NAME).allTextContents()).map(norm);
    for (const n of ['Reels Teranga Burger', 'Spot Ecobank Togo', 'Mariage Kokou & Afi', 'Motion GIZ Togo', 'Spot Hôtel Sarakawa']) {
      assert.ok(names.includes(n), `« ${n} » absent de la liste`);
    }
    await page.click('#btn-kanban');
    assert.equal(await page.isVisible('#kanban-view'), true);
    assert.equal(await page.isVisible('#list-view'), false);
  }],
];

const { pathToFileURL } = await import('node:url');
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import('playwright');
  const { start } = await import('./server.mjs');
  const server = await start(4179);
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of characterization) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${server.url}/admin/projets.html`, { waitUntil: 'networkidle' });
    try { await fn(page); console.log(`✓ ${name}`); } catch (e) { failed++; console.log(`✗ ${name}\n    → ${e.message.split('\n').slice(0, 4).join(' | ')}`); }
    await page.close();
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
}
