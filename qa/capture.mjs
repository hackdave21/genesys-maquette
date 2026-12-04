// Capture visuelle + texte des pages du frontend.
// Usage : node qa/capture.mjs <baseline|current> [filtre]
//   baseline : référence de l'existant (avant refonte)
//   current  : état actuel, à comparer avec la référence
import { chromium } from 'playwright';
import { mkdir, writeFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const target = process.argv[2] ?? 'current';
const filter = process.argv[3] ?? '';
const root = resolve('frontend');
const outDir = resolve('qa', target);

const VIEWPORTS = [
  { name: 'mobile', width: 360, height: 780 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const pages = [
  ...(await readdir(root)).filter((f) => f.endsWith('.html')),
  ...(await readdir(join(root, 'admin'))).filter((f) => f.endsWith('.html')).map((f) => `admin/${f}`),
].filter((p) => p.includes(filter));

await mkdir(join(outDir, 'screens'), { recursive: true });
await mkdir(join(outDir, 'text'), { recursive: true });

const browser = await chromium.launch();
const report = [];

for (const page of pages) {
  for (const theme of ['light', 'dark']) {
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: theme,
        reducedMotion: 'reduce',
      });
      // Thème actuel : localStorage "theme" ; thème cible : data-theme (géré par theme.js)
      await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
      const tab = await ctx.newPage();
      const errors = [];
      tab.on('pageerror', (e) => errors.push(e.message));
      await tab.goto(pathToFileURL(join(root, page)).href, { waitUntil: 'networkidle' });
      await tab.waitForTimeout(400);
      const slug = `${page.replace('/', '__').replace('.html', '')}--${theme}--${vp.name}`;
      await tab.screenshot({ path: join(outDir, 'screens', `${slug}.png`), fullPage: true });
      if (vp.name === 'desktop') {
        const text = await tab.evaluate(() => document.body.innerText.replace(/\s+\n/g, '\n').trim());
        const links = await tab.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
        await writeFile(
          join(outDir, 'text', `${page.replace('/', '__').replace('.html', '')}--${theme}.json`),
          JSON.stringify({ page, theme, title: await tab.title(), links, text }, null, 2),
        );
      }
      report.push({ page, theme, viewport: vp.name, errors });
      await ctx.close();
    }
  }
  console.log(`✓ ${page}`);
}

await browser.close();
await writeFile(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
const withErrors = report.filter((r) => r.errors.length);
console.log(`${report.length} captures dans qa/${target}/ — ${withErrors.length} avec erreurs JS`);
