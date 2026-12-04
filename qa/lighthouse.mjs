// Audit Lighthouse des pages publiques, en conditions mobiles simulées
// (4G lente, processeur ralenti). Seuils du plan : Performance ≥ 90,
// Accessibilité ≥ 95, Bonnes pratiques ≥ 95, SEO ≥ 95 (pages indexables).
// Usage : npm run lighthouse      Code de sortie 1 si un seuil n'est pas atteint.
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import { start } from './server.mjs';

const PAGES = [
  ['index.html', true], ['services.html', true], ['portfolio.html', true], ['about.html', true],
  ['contact.html', true], ['login.html', false], ['register.html', false],
];
const MIN = { performance: 90, accessibility: 95, 'best-practices': 95, seo: 95 };

const server = await start(4182);
// Navigateur lancé par Playwright avec un port de débogage, auquel Lighthouse se connecte
// (chrome-launcher échoue à démarrer Chromium sous Windows : « spawn UNKNOWN »)
const PORT = 9333;
const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });

let failures = 0;
console.log('Page'.padEnd(18) + 'Perf  A11y  Prat.  SEO   LCP     CLS    TBT');
for (const [page, indexable] of PAGES) {
  const { lhr } = await lighthouse(`${server.url}/${page}`, {
    port: PORT,
    output: 'json',
    logLevel: 'error',
    onlyCategories: Object.keys(MIN),
  });
  const score = (k) => Math.round(lhr.categories[k].score * 100);
  const audit = (k) => lhr.audits[k].displayValue || '';
  const row = Object.keys(MIN).map((k) => {
    // SEO non exigé sur les pages volontairement non indexées (noindex)
    const required = k !== 'seo' || indexable;
    const ok = !required || score(k) >= MIN[k];
    if (!ok) failures++;
    return `${String(score(k)).padStart(3)}${ok ? ' ' : '✗'} `;
  }).join(' ');
  console.log(page.padEnd(18) + row + ' ' + audit('largest-contentful-paint').padEnd(8) + audit('cumulative-layout-shift').padEnd(7) + audit('total-blocking-time'));
  // Détail des audits en échec pour les catégories sous le seuil
  for (const k of Object.keys(MIN)) {
    if (score(k) >= MIN[k] || (k === 'seo' && !indexable)) continue;
    const refs = lhr.categories[k].auditRefs.filter((r) => r.weight > 0 && lhr.audits[r.id].score !== null && lhr.audits[r.id].score < 0.9);
    for (const r of refs.slice(0, 5)) console.log(`    ${k} : ${lhr.audits[r.id].title} ${lhr.audits[r.id].displayValue || ''}`);
  }
}

await browser.close();
server.close();
console.log(failures ? `\n✗ ${failures} score(s) sous le seuil` : '\n✓ Tous les seuils Lighthouse sont atteints');
process.exit(failures ? 1 : 0);
