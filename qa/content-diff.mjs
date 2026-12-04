// Compare le texte visible d'une page avec la référence capturée avant la refonte
// (qa/baseline/text/<page>--light.json). Liste les phrases disparues et les liens
// retirés, pour vérifier qu'aucun contenu n'est perdu involontairement.
// Usage : npm run content-diff -- index.html
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { start } from './server.mjs';

const page = process.argv[2];
if (!page) { console.error('Usage : npm run content-diff -- page.html'); process.exit(2); }
const slug = page.replace('/', '__').replace('.html', '');
const baseline = JSON.parse(await readFile(`qa/baseline/text/${slug}--light.json`, 'utf8'));

const server = await start(4175);
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await tab.goto(`${server.url}/${page}`, { waitUntil: 'networkidle' });
// Les accordéons fermés ne comptent pas dans innerText : on les ouvre avant la mesure
await tab.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
const current = await tab.evaluate(() => ({
  text: document.body.innerText,
  links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
}));
await browser.close();
server.close();

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'«»"“”]/g, "'").replace(/\s+/g, ' ').trim();
const segments = (t) => t.split(/\n|(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 2);
const now = norm(current.text);

const missing = [...new Set(segments(baseline.text))].filter((s) => !now.includes(norm(s)));
// Adresses résolues par rapport à la page : « dashboard.html » et « ../admin/dashboard.html » sont le même lien
const linkKey = (h) => {
  try {
    const u = new URL(h, `http://site/${page}`);
    return u.host === 'site' ? u.pathname : u.href.split('?')[0];
  } catch {
    return h;
  }
};
const nowLinks = new Set(current.links.map(linkKey));
const lostLinks = [...new Set(baseline.links.map(linkKey))].filter((h) => h && h !== '#' && !nowLinks.has(h));

console.log(`── ${page} : ${missing.length} segment(s) absent(s) de la nouvelle version`);
for (const s of missing) console.log(`  − ${s}`);
console.log(`\n── Liens de la référence absents : ${lostLinks.length}`);
for (const l of lostLinks) console.log(`  − ${l}`);
console.log('\nÀ relire : chaque ligne doit correspondre à une réécriture ou une suppression voulue.');
