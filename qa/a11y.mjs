// Audit d'accessibilité axe-core (WCAG 2.2 A et AA) des pages migrées,
// en thème clair et sombre, sur mobile et desktop. Code de sortie 1 si violation.
// Usage : npm run a11y [-- page.html]
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { start, migratedPages } from './server.mjs';

const only = process.argv[2];
const pages = only ? [only] : await migratedPages();
const server = await start();
const browser = await chromium.launch();
let total = 0;

for (const page of pages) {
  for (const theme of ['light', 'dark']) {
    for (const [vp, width, height] of [['mobile', 360, 780], ['desktop', 1440, 900]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce' });
      await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
      // Hôtes externes (miniatures, lecteurs vidéo) simulés : les tests ne dépendent pas d'Internet
      await ctx.route(/unsplash.com|youtube(-nocookie)?.com|vimeo.com/, (r) => r.fulfill({ status: 200, body: '' }));
      const tab = await ctx.newPage();
      await tab.goto(`${server.url}/${page}`, { waitUntil: 'networkidle' });
      const { violations } = await new AxeBuilder({ page: tab })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      total += violations.length;
      const label = `${page} · ${theme} · ${vp}`;
      if (!violations.length) console.log(`✓ ${label}`);
      for (const v of violations) {
        console.log(`✗ ${label} — [${v.impact}] ${v.id} : ${v.help}`);
        for (const n of v.nodes.slice(0, 5)) console.log(`    ${n.target.join(' ')}\n      ${n.failureSummary.split('\n').slice(1).join(' ').trim()}`);
      }
      await ctx.close();
    }
  }
}

await browser.close();
server.close();
console.log(total ? `\n✗ ${total} violation(s)` : `\n✓ Aucune violation axe-core sur ${pages.length} page(s)`);
process.exit(total ? 1 : 0);
