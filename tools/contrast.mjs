// Vérifie les contrastes WCAG 2.2 des rôles sémantiques définis dans src/styles/tokens.css,
// pour le thème clair et le thème sombre. Code de sortie 1 si une paire échoue.
// Usage : npm run contrast
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function block(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Bloc introuvable : ${selector}`);
  const end = css.indexOf('\n}', start);
  const vars = {};
  for (const m of css.slice(start, end).matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}

const light = block(':root');
const themes = { clair: light, sombre: { ...light, ...block('[data-theme="dark"]') } };

function resolve(vars, name, depth = 0) {
  const v = vars[name];
  if (v === undefined) throw new Error(`Variable inconnue : --${name}`);
  const ref = v.match(/^var\(--([\w-]+)\)$/);
  if (ref && depth < 10) return resolve(vars, ref[1], depth + 1);
  if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`--${name} n'est pas une couleur hex : ${v}`);
  return v;
}

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const BG = ['bg-page', 'bg-surface', 'bg-surface-soft'];
// [premier plan, arrière-plan(s), seuil, description]
const PAIRS = [
  ['fg-primary', [...BG, 'bg-brand-soft'], 4.5, 'Texte principal'],
  ['fg-secondary', BG, 4.5, 'Texte secondaire'],
  ['fg-link', BG, 4.5, 'Liens'],
  ['fg-accent', BG, 4.5, 'Texte d’accent (prix)'],
  ['fg-inverse', ['bg-inverse'], 4.5, 'Texte sur fond inversé'],
  ['on-action-primary', ['action-primary', 'action-primary-hover'], 4.5, 'Bouton principal'],
  ['action-secondary', BG, 4.5, 'Bouton secondaire'],
  ['on-highlight', ['highlight'], 4.5, 'Badge mis en avant'],
  ['success', [...BG, 'success-soft'], 4.5, 'Succès'],
  ['danger', [...BG, 'danger-soft'], 4.5, 'Erreur'],
  ['warning', [...BG, 'warning-soft'], 4.5, 'Alerte'],
  ['info', [...BG, 'info-soft'], 4.5, 'Information'],
  ['brand-soft-fg', ['brand-soft-bg'], 4.5, 'Badge de marque'],
  ['fg-footer', ['bg-footer'], 4.5, 'Texte du pied de page'],
  ['fg-footer-muted', ['bg-footer'], 4.5, 'Texte secondaire du pied de page'],
  ['chart-1', ['bg-surface'], 3, 'Colonnes de graphique (non textuel)'],
  ['border-strong', BG, 3, 'Bordure des champs (non textuel)'],
  ['focus-ring', BG, 3, 'Anneau de focus (non textuel)'],
];

let failures = 0;
for (const [theme, vars] of Object.entries(themes)) {
  console.log(`\n── Thème ${theme} ${'─'.repeat(50)}`);
  for (const [fg, bgs, min, label] of PAIRS) {
    const results = bgs.map((bg) => {
      const r = ratio(resolve(vars, fg), resolve(vars, bg));
      const ok = r >= min;
      if (!ok) failures++;
      return `${ok ? '✓' : '✗'} ${bg} ${r.toFixed(2)}`;
    });
    console.log(`${label.padEnd(34)} (≥ ${min})  ${results.join('   ')}`);
  }
}
console.log(failures ? `\n✗ ${failures} paire(s) sous le seuil WCAG AA` : '\n✓ Toutes les paires respectent WCAG 2.2 AA');
process.exit(failures ? 1 : 0);
