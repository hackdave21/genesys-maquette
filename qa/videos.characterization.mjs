// Tests de caractérisation des pages Vidéos (ajout et liste) : décrivent le
// comportement existant et doivent passer AVANT et APRÈS la migration.
// Données : localStorage « genesys_videos », réinitialisé avant chaque test.
// Lancés seuls : node qa/videos.characterization.mjs
import assert from 'node:assert/strict';

// Sélecteurs communs à l'ancienne page et à la nouvelle
const CARD = '#videos-grid .video-card';
const TITLE = `${CARD} h3`;
const FILTER = 'button.v-pill, [data-videos-filters] .chip';
const EDIT = ':is(button[title="Modifier"], button[data-action="edit"])';
const DELETE = ':is(button[title="Supprimer"], button[data-action="delete"])';
const FEATURE = ':is(button[title="Mettre en avant"], button[data-action="feature"])';
const PLAY = ':is([data-action="play"], div[onclick^="playVideo"])';
const norm = (s) => s.replace(/\s+/g, ' ').trim();

export async function resetVideos(page) {
  await page.route(/youtube(-nocookie)?\.com|vimeo\.com|unsplash\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  await page.evaluate(() => localStorage.removeItem('genesys_videos'));
  await page.reload({ waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(800);
}
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('genesys_videos')));
const titles = (page) => page.locator(`${TITLE}:visible`).allTextContents().then((a) => a.map(norm));

export const liste = [
  ['Vidéos : 4 vidéos par défaut, de la plus récente à la plus ancienne', async (page) => {
    await resetVideos(page);
    assert.deepEqual(await titles(page), [
      'Film Institutionnel - Port de Lomé',
      'Reels Teranga Burger - Promo Été',
      'Aftermovie Togo Fashion Week 2026',
      'Ecobank Togo - Spot Digital',
    ]);
  }],
  ['Vidéos : filtres par catégorie et recherche', async (page) => {
    await resetVideos(page);
    await page.locator(FILTER, { hasText: /Publicit/ }).first().click();
    assert.deepEqual(await titles(page), ['Ecobank Togo - Spot Digital']);
    await page.locator(FILTER, { hasText: /Reels/ }).first().click();
    assert.deepEqual(await titles(page), ['Reels Teranga Burger - Promo Été']);
    await page.locator(FILTER, { hasText: /^\s*Tous/ }).first().click();
    await page.fill('#search-input', 'port');
    assert.deepEqual(await titles(page), ['Film Institutionnel - Port de Lomé']);
  }],
  ['Vidéos : mise en avant d’un clic, enregistrée', async (page) => {
    await resetVideos(page);
    await page.locator(`${CARD}:has-text("Teranga") ${FEATURE}`).click();
    assert.equal((await stored(page)).find((v) => v.id === '3').featured, true);
  }],
  ['Vidéos : lecture dans un lecteur intégré', async (page) => {
    await resetVideos(page);
    await page.locator(`${CARD}:has-text("Ecobank") ${PLAY}`).click();
    const src = await page.locator('iframe[src*="/embed/dQw4w9WgXcQ"]').getAttribute('src');
    assert.match(src, /autoplay=1/);
  }],
  ['Vidéos : modification dans le tiroir, enregistrée', async (page) => {
    await resetVideos(page);
    await page.locator(`${CARD}:has-text("Port de Lomé") ${EDIT}`).click();
    await page.waitForTimeout(400);
    assert.equal(await page.inputValue('#edit-title'), 'Film Institutionnel - Port de Lomé');
    assert.equal(await page.inputValue('#edit-status'), 'archive');
    await page.fill('#edit-title', 'Film institutionnel, Port autonome de Lomé');
    await page.selectOption('#edit-status', 'visible');
    await page.click('#form-edit [type="submit"]');
    await page.waitForTimeout(400);
    const v = (await stored(page)).find((x) => x.id === '4');
    assert.equal(v.title, 'Film institutionnel, Port autonome de Lomé');
    assert.equal(v.status, 'visible');
  }],
  ['Vidéos : suppression après confirmation', async (page) => {
    await resetVideos(page);
    await page.locator(`${CARD}:has-text("Ecobank") ${DELETE}`).click();
    await page.waitForTimeout(300);
    await page.click('#btn-confirm-delete');
    await page.waitForTimeout(300);
    assert.equal((await stored(page)).length, 3);
    assert.equal((await titles(page)).length, 3);
  }],
];

export const ajout = [
  // L'enregistrement d'une vidéo plantait sur l'ancienne page (case #featured absente :
  // « Cannot read properties of null »). Ce cas est vérifié dans les tests de la nouvelle page
  // (export ajoutReussi ci-dessous), pas en caractérisation.
  ['Ajout de vidéo : lien non reconnu, rien n’est enregistré', async (page) => {
    await resetVideos(page);
    await page.fill('#title', 'Test');
    await page.fill('#url', 'https://exemple.tg/video');
    await page.click('#form-video [type="submit"]');
    await page.waitForTimeout(500);
    assert.match(page.url(), /videos-ajouter\.html$/);
    assert.equal((await stored(page)).length, 4);
  }],
];

export const ajoutReussi = [
  ['Ajout de vidéo : enregistrement puis retour à la liste', async (page) => {
    await resetVideos(page);
    await page.fill('#title', 'Aftermovie Gala Sarakawa');
    await page.selectOption('#category', 'Reels');
    await page.fill('#desc', 'Soirée de gala de fin d’année.');
    await page.fill('#url', 'https://youtu.be/aqz-KE-bpKQ');
    await page.selectOption('#status', 'archive');
    await page.check('#featured');
    await Promise.all([page.waitForURL(/videos-liste\.html$/, { timeout: 6000 }), page.click('#form-video [type="submit"]')]);
    const v = (await stored(page)).find((x) => x.title === 'Aftermovie Gala Sarakawa');
    assert.ok(v, 'vidéo non enregistrée');
    assert.equal(v.category, 'Reels');
    assert.equal(v.status, 'archive');
    assert.equal(v.featured, true);
    assert.equal(v.url, 'https://youtu.be/aqz-KE-bpKQ');
    assert.match(v.thumbnail, /^https:\/\/images\.unsplash\.com\/photo-1568901346375/, 'miniature suggérée pour la catégorie Reels');
  }],
];

const { pathToFileURL } = await import('node:url');
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import('playwright');
  const { start } = await import('./server.mjs');
  const server = await start(4181);
  const browser = await chromium.launch();
  let failed = 0;
  for (const [suite, path] of [[liste, 'videos-liste.html'], [ajout, 'videos-ajouter.html']]) {
    for (const [name, fn] of suite) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      // Délais longs : l'ancienne page charge Tailwind et Lucide depuis un CDN, de façon bloquante
      page.setDefaultTimeout(90000);
      await page.goto(`${server.url}/admin/${path}`, { waitUntil: 'load', timeout: 90000 });
      try { await fn(page); console.log(`✓ ${name}`); } catch (e) { failed++; console.log(`✗ ${name}\n    → ${e.message.split('\n').slice(0, 4).join(' | ')}`); }
      await page.close();
    }
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
}
