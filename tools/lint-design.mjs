// Garde-fous du design system sur les pages migrées (celles qui chargent assets/css/app.css).
// Les pages encore sur l'ancien CDN sont ignorées jusqu'à leur migration.
// Usage : npm run lint:design      Code de sortie 1 si une règle est enfreinte.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, migratedPages } from '../qa/server.mjs';

const RULES = [
  [/\b[\w:-]*-\[#[0-9a-f]{3,8}\]/gi, 'Couleur hex arbitraire : utiliser un rôle (bg-surface, text-secondary…)'],
  [/\btext-\[\d+(\.\d+)?px\]/g, 'Taille de texte arbitraire : utiliser l’échelle (text-caption … text-display)'],
  [/\boutline-none\b/g, 'outline-none supprime le focus visible'],
  [/cdn\.tailwindcss\.com/g, 'CDN Tailwind : la page doit utiliser assets/css/app.css'],
  [/unpkg\.com\/lucide/g, 'Lucide via CDN : utiliser le sprite assets/icons/sprite.svg'],
  [/fonts\.(googleapis|gstatic)\.com/g, 'Google Fonts : les polices sont auto-hébergées'],
  [/assets\/(logo|favicon)\.PNG/g, 'Ancien logo : utiliser assets/brand/*.svg'],
  [/<div[^>]*\sonclick=/gi, '<div onclick> : utiliser un <button> ou un <a>'],
  [/<a(?![^>]*role=)[^>]*\shref="#"[^>]*>/gi, 'Lien vide href="#" : donner une vraie destination'],
  [/<img(?![^>]*\salt=)[^>]*>/gi, 'Image sans attribut alt (alt="" si décorative)'],
  [/\b(tracking-widest|uppercase)\b/g, 'Capitales espacées : réservées au slogan du logo'],
  [/<button(?![^>]*\stype=)[^>]*>/gi, 'Bouton sans type (type="button" ou type="submit")'],
  [/style="[^"]*#[0-9a-f]{3,8}/gi, 'Couleur hex en style inline : utiliser une variable var(--…)'],
];

const pages = await migratedPages();
let count = 0;

for (const page of pages) {
  const lines = (await readFile(join(root, page), 'utf8')).split('\n');
  lines.forEach((line, i) => {
    for (const [re, message] of RULES) {
      for (const m of line.matchAll(re)) {
        count++;
        console.log(`${page}:${i + 1}  ${message}\n    ${m[0].slice(0, 100)}`);
      }
    }
  });
}

console.log(count ? `\n✗ ${count} écart(s) au design system` : `\n✓ ${pages.length} page(s) migrée(s) conformes au design system`);
process.exit(count ? 1 : 0);
