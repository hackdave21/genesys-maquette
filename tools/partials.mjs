// Blocs communs (en-tête, pied de page, navigation admin…) : source unique dans src/partials/.
// Dans une page, un bloc est délimité par deux commentaires :
//     <!-- @partial site-header -->  …contenu généré…  <!-- @end site-header -->
// `npm run partials` réécrit le contenu entre les marqueurs ;
// `npm run partials -- --check` échoue si une page n'est pas à jour (contrôle avant commit).
//
// Remplacements appliqués au partial :
//   {{root}}          chemin relatif vers frontend/ ("" pour une page à la racine, "../" dans admin/)
//   data-nav="x.html" le lien reçoit aria-current="page" si la page courante est x.html
//   data-nav-group="a.html b.html" + aria-controls="id" : sous-menu ouvert si la page courante en fait partie
// Page courante = nom du fichier, sauf <body data-nav-page="x.html"> (gabarits).
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, resolve, relative, sep, basename } from 'node:path';

const root = resolve('frontend');
const partialsDir = resolve('src/partials');
const check = process.argv.includes('--check');

const partials = {};
for (const f of (await readdir(partialsDir)).filter((n) => n.endsWith('.html'))) {
  partials[f.slice(0, -5)] = (await readFile(join(partialsDir, f), 'utf8')).replace(/\r\n/g, '\n').trim();
}

async function htmlFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory() && !['assets'].includes(e.name)) out.push(...(await htmlFiles(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function render(name, file, indent, page) {
  const depth = relative(root, file).split(sep).length - 1;
  let html = partials[name].replaceAll('{{root}}', '../'.repeat(depth));

  // Lien actif
  html = html.replace(/<a\b([^>]*?)\sdata-nav="([^"]+)"([^>]*)>/g, (m, before, target, after) =>
    target === page ? `<a${before} data-nav="${target}" aria-current="page"${after}>` : m);

  // Sous-menu contenant la page courante : bouton déplié et panneau visible
  const openIds = [];
  html = html.replace(/<button\b[^>]*\sdata-nav-group="([^"]+)"[^>]*>/g, (m, group) => {
    if (!group.split(/\s+/).includes(page)) return m;
    const id = (m.match(/aria-controls="([^"]+)"/) || [])[1];
    if (id) openIds.push(id);
    return m.replace('aria-expanded="false"', 'aria-expanded="true"');
  });
  for (const id of openIds) {
    html = html.replace(new RegExp(`(<[a-z]+\\b[^>]*\\sid="${id}"[^>]*?)\\s+hidden(?=[\\s>])`), '$1');
  }
  return html.split('\n').map((l) => (l ? indent + l : l)).join('\n');
}

const MARKER = /^([ \t]*)<!-- @partial ([\w-]+) -->[\s\S]*?<!-- @end \2 -->/gm;
let outdated = 0;
let updated = 0;
let pagesWithPartials = 0;

for (const file of await htmlFiles(root)) {
  const src = await readFile(file, 'utf8');
  if (!src.includes('<!-- @partial ')) continue;
  pagesWithPartials++;
  // Page courante : nom du fichier, ou <body data-nav-page="x.html"> (gabarits de démonstration)
  const page = (src.match(/<body[^>]*\sdata-nav-page="([^"]+)"/) || [])[1] || basename(file);
  // Fins de ligne : on conserve celles du fichier (CRLF sous Windows avec core.autocrlf)
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const nextLf = src.replace(/\r\n/g, '\n').replace(MARKER, (m, indent, name) => {
    if (!partials[name]) throw new Error(`${relative(root, file)} : partial inconnu « ${name} »`);
    return `${indent}<!-- @partial ${name} -->\n${render(name, file, indent, page)}\n${indent}<!-- @end ${name} -->`;
  });
  const next = eol === '\n' ? nextLf : nextLf.replace(/\n/g, eol);
  if (next !== src) {
    if (check) {
      outdated++;
      console.log(`✗ ${relative(root, file)} n'est pas à jour (npm run partials)`);
    } else {
      await writeFile(file, next);
      updated++;
      console.log(`↻ ${relative(root, file)}`);
    }
  }
}

if (check) {
  console.log(outdated ? `\n✗ ${outdated} page(s) à régénérer` : `✓ Blocs communs à jour sur ${pagesWithPartials} page(s)`);
  process.exit(outdated ? 1 : 0);
}
console.log(`✓ ${updated} page(s) mise(s) à jour sur ${pagesWithPartials}`);
