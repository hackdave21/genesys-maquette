// Tests de caractérisation de admin/devis.html : décrivent le comportement
// existant (filtres par statut, affichage du détail d'une demande) et doivent
// passer AVANT et APRÈS la migration. Lancés seuls : node qa/devis.characterization.mjs
// Exportés pour être réutilisés par qa/admin.test.mjs.
import assert from 'node:assert/strict';

export const DEVIS = [
  ['Hotel Sarakawa', 'Hôtel Sarakawa Lomé', 'contact@sarakawa.tg', '+228 90 12 34 56', 'Couverture Galas & Fêtes', 'Nouveau', '25 mai 2026'],
  ['NGO Espoir Togo', 'ONG Espoir Togo', 'contact@espoir-togo.org', '+228 91 23 45 67', 'Film Institutionnel 3 min', 'Envoyé', '24 mai 2026'],
  ['Le Belvédère', 'Le Belvédère Lomé', 'belvedere@togo.net', '+228 92 34 56 78', 'Pack 4 Reels Promotion', 'Accepté', '23 mai 2026'],
  ['Kofi Mensah', 'Cabinet Mensah', 'kofi.mensah@gmail.com', '', 'Spot Publicitaire TV', 'Refusé', '20 mai 2026'],
  ['Abla Création', 'Abla Mode', 'abla@creation.tg', '', 'Vidéo de Défilé', 'Accepté', '18 mai 2026'],
  ['Ecobank Bénin', 'Ecobank Bénin', 'benin.marketing@ecobank.com', '', '3 Vidéos Institutionnelles', 'Envoyé', '15 mai 2026'],
];

const norm = (s) => s.replace(/\s+/g, ' ').trim();
// Boutons de filtre : ancienne page (.f-pill) et nouvelle (pastilles du groupe de filtres)
const FILTERS = 'button.f-pill, [data-devis-filters] .chip';
const visibleClients = (page) => page.locator('tr.devis-row:visible td:first-child').allTextContents().then((a) => a.map(norm));

export const characterization = [
  ['Devis : 6 demandes listées dans l’ordre', async (page) => {
    assert.deepEqual(await visibleClients(page), DEVIS.map((d) => d[0]));
  }],
  ['Devis : filtres par statut', async (page) => {
    const expect = { Nouveau: 1, Envoyé: 2, Accepté: 2, Refusé: 1 };
    const labels = { Nouveau: /^\s*Nouveau/i, Envoyé: /Devis envoy/i, Accepté: /^\s*Accept/i, Refusé: /^\s*Refus/i };
    for (const [status, n] of Object.entries(expect)) {
      await page.locator(FILTERS, { hasText: labels[status] }).first().click();
      const shown = await visibleClients(page);
      assert.equal(shown.length, n, `filtre ${status}`);
      assert.deepEqual(shown, DEVIS.filter((d) => d[5] === status).map((d) => d[0]));
    }
    await page.locator(FILTERS, { hasText: /^\s*Tous/i }).first().click();
    assert.equal((await visibleClients(page)).length, 6);
  }],
  ['Devis : sélection d’une demande → détail complet', async (page) => {
    for (const d of [DEVIS[3], DEVIS[1]]) {
      // dispatchEvent : sur l'ancienne page, un fond invisible intercepte le 2e clic
      await page.locator(`tr.devis-row:has-text("${d[0]}") td:first-child`).dispatchEvent('click');
      await page.waitForTimeout(350);
      const text = async (id) => norm(await page.locator(`#${id}`).textContent());
      assert.equal(await text('det-name'), d[0]);
      assert.equal(await text('det-company'), d[1]);
      assert.equal(await text('det-email'), d[2]);
      assert.equal(await text('det-phone'), d[3] || 'Non spécifié');
      assert.equal(await text('det-type'), d[4]);
      assert.match(await text('det-status'), new RegExp(d[5].slice(0, 5), 'i'));
      assert.match(await text('det-date'), new RegExp(d[6]));
    }
  }],
];

// Exécution autonome (avant migration)
const { pathToFileURL } = await import('node:url');
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import('playwright');
  const { start } = await import('./server.mjs');
  const server = await start(4178);
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of characterization) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${server.url}/admin/devis.html`, { waitUntil: 'networkidle' });
    try { await fn(page); console.log(`✓ ${name}`); } catch (e) { failed++; console.log(`✗ ${name}\n    → ${e.message.split('\n').slice(0, 4).join(' | ')}`); }
    await page.close();
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
}
