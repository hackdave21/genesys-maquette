// Recense les icônes Lucide utilisées dans frontend/ et génère :
//  - frontend/assets/icons/sprite.svg : sprite limité aux icônes utilisées (<use href="sprite.svg#nom">)
//  - frontend/assets/vendor/lucide-<version>.min.js : script figé (remplace unpkg.com/lucide@latest)
// Usage : npm run icons
import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { existsSync } from 'node:fs';

const root = resolve('frontend');
const iconsDir = resolve('node_modules/lucide-static/icons');
const version = JSON.parse(await readFile(resolve('node_modules/lucide/package.json'), 'utf8')).version;

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory() && !['vendor', 'icons', 'fonts', 'brand', 'css'].includes(e.name)) out.push(...(await walk(p)));
    else if (/\.(html|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

const available = new Set((await readdir(iconsDir)).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)));
const used = new Map(); // nom -> nb d'occurrences
const missing = new Set();

for (const file of await walk(root)) {
  const src = await readFile(file, 'utf8');
  // 1) attributs data-lucide="nom"
  for (const m of src.matchAll(/data-lucide=["']([a-z0-9-]+)["']/g)) used.set(m[1], (used.get(m[1]) ?? 0) + 1);
  // 1 bis) références au sprite : <use href="assets/icons/sprite.svg#nom">
  for (const m of src.matchAll(/sprite\.svg#([a-z0-9-]+)/g)) used.set(m[1], (used.get(m[1]) ?? 0) + 1);
  // 1 ter) appels icon('nom') dans les scripts qui génèrent du HTML
  for (const m of src.matchAll(/\bicon\(\s*['"]([a-z0-9-]+)['"]/g)) used.set(m[1], (used.get(m[1]) ?? 0) + 1);
  // 2) noms passés dynamiquement en JS (ex. icon = 'check-circle', setAttribute('data-lucide', 'x'))
  for (const m of src.matchAll(/(?:icon\s*[:=]\s*|data-lucide['"]?\s*,\s*)['"]([a-z0-9-]+)['"]/g)) used.set(m[1], (used.get(m[1]) ?? 0) + 1);
}

// Icônes maison (réseaux sociaux absents de Lucide) : src/icons/*.svg
const customDir = resolve('src/icons');
const custom = new Set(existsSync(customDir) ? (await readdir(customDir)).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)) : []);

const symbols = [];
for (const name of [...used.keys()].sort()) {
  const file = custom.has(name) ? join(customDir, `${name}.svg`) : join(iconsDir, `${name}.svg`);
  if (!custom.has(name) && (!available.has(name) || !existsSync(file))) { missing.add(name); continue; }
  const svg = await readFile(file, 'utf8');
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  symbols.push(`<symbol id="${name}" viewBox="0 0 24 24">${inner.replace(/\s*\n\s*/g, '')}</symbol>`);
}

await mkdir(join(root, 'assets/icons'), { recursive: true });
await mkdir(join(root, 'assets/vendor'), { recursive: true });
await writeFile(
  join(root, 'assets/icons/sprite.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg">\n<!-- Lucide ${version} (ISC) — généré par tools/icons.mjs. Style des traits : src/styles/base.css -->\n${symbols.join('\n')}\n</svg>\n`,
);
await copyFile(resolve('node_modules/lucide/dist/umd/lucide.min.js'), join(root, `assets/vendor/lucide-${version}.min.js`));

console.log(`Lucide ${version} : ${symbols.length} icônes dans le sprite`);
if (missing.size) console.log(`⚠ Introuvables dans cette version : ${[...missing].join(', ')}`);
