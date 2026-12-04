# GENESYS — Plan de refonte du design

> Version 1.0 · 4 décembre 2026
> Périmètre : `genesys-maquette/frontend` (7 pages publiques + 8 pages d'administration)
> Sources : `medias/Charte Graphique_Genesys.pdf`, `medias/Logo_Genesys-0[1-8].png`, `medias/Logo_Genesys_Symbole-0[1-2].png`, `C:\font\gotham\font`
> Statut : analyse et planification uniquement, aucun fichier du frontend n'a été modifié.

**Décisions validées avec le client**

| Sujet | Décision |
|---|---|
| Typographie | Gotham (fichiers fournis dans `C:\font\gotham\font`), avec repli sur Montserrat |
| Stack | HTML statique conservé + **Tailwind CLI avec étape de build** (fin du CDN) |
| Thème | **Clair par défaut**, sombre en option, respect de `prefers-color-scheme` ; l'admin passe aussi aux deux thèmes |
| Périmètre et ordre | **Site public d'abord**, back-office ensuite |

**Outils utilisés pour cette analyse** : skill `frontend-design` (direction artistique et garde-fous anti-« template ») ; PyMuPDF (extraction du texte, des polices et des couleurs réelles du PDF de la charte) ; Pillow (planche contact des logos) ; un script Python de calcul des contrastes WCAG ; grep/awk pour les mesures sur le code ; le navigateur intégré (qui a mis en évidence la dépendance au CDN, voir §1.2).

---

## Sommaire

1. [Audit de l'existant](#1-audit-de-lexistant)
2. [Direction design et design system](#2-direction-design-et-design-system)
3. [Expérience utilisateur](#3-expérience-utilisateur)
4. [Plan d'implémentation](#4-plan-dimplémentation)
5. [Stratégie anti-régression](#5-stratégie-anti-régression)
6. [Checklist QA finale](#6-checklist-qa-finale)
7. [Récapitulatif des priorités](#7-récapitulatif-des-priorités)
8. [Points ouverts](#8-points-ouverts)

---

## 1. Audit de l'existant

### 1.1 Charte graphique (`medias/`)

La charte tient sur **une seule planche PDF** : logo principal, déclinaisons, palette, typographie, concept de marque, motif de fond et mises en situation (merch).

#### Palette officielle

| Nom (charte) | Hex annoncé | Hex réellement utilisé dans le PDF | Rôle observé |
|---|---|---|---|
| Bleu Nuit Tech | `#0B1F33` | `#0B1F33` / `#0A1F33` | Couleur dominante : logo, fond du bandeau final |
| Bleu Électrique | `#146EF5` | `#136DF5` | Swoosh « Terre » et flèche du logo couleur |
| Orange Tech | `#F47A21` | `#F47920` | Déclinaison orange, merch, symbole |
| Orange Ambre | `#FFB547` | `#FFB546` | Flèche du symbole orange |
| Ivoire Sable | `#EDD9C5` | `#ECD9C5` | Déclinaison claire, motif de fond |
| Noir graphite | `#111315` | `#111314` | Logo monochrome |

> ⚠️ **Incohérence mineure** : les valeurs annoncées et celles tracées dans le PDF diffèrent d'une unité. **Proposition** : retenir les valeurs annoncées (`#146EF5`, `#F47A21`…) comme référence unique.

#### Typographie

- **Gotham** : Black, Bold, Medium, Book, Light et BookItalic sont utilisés dans le PDF. C'est la police de marque.
- **Autography** (script) : présentée uniquement pour le mot « Genesys ». Aucune règle d'usage n'est donnée.
- Le PDF utilise aussi ponctuellement Funnel Sans et Cairo, sans que la charte les mentionne : on les ignore.
- Le slogan « LA CRÉATIVITÉ QUI CONVERTIT » est composé en capitales très espacées, en italique Book.

#### Logo

Concept de la charte : **Terre** (tech et vision), **Découpe** (impact), **Flèche** (croissance), **G** (nom).

| Fichier | Variante | Fond d'usage |
|---|---|---|
| `Logo_Genesys-01.png` | Horizontal, couleur (Nuit + Bleu) | Clair (**variante principale**) |
| `Logo_Genesys-02.png` | Vertical, couleur | Clair |
| `Logo_Genesys-03.png` / `-04.png` | Horizontal / vertical, orange + ambre | Clair ou Nuit |
| `Logo_Genesys-05.png` / `-06.png` | Horizontal / vertical, graphite monochrome | Clair, impression |
| `Logo_Genesys-07.png` / `-08.png` | Horizontal / vertical, blanc + ivoire | **Sombre** (thème sombre) |
| `Logo_Genesys_Symbole-01.png` | Symbole seul, Nuit + Bleu | Favicon, avatar |
| `Logo_Genesys_Symbole-02.png` | Symbole seul, orange | Favicon alternatif, chatbot |
| `Logo_Genesys.ai` | Source vectorielle | Pour exporter les SVG |

Tous les PNG font **5692 × 3200 px avec une très large marge transparente** : inutilisables tels quels sur le web (le logo n'occupe qu'environ 30 % du cadre).

**Motif de fond** : répétition du symbole en ivoire très clair, avec quelques symboles en couleur pleine (Nuit, Orange). C'est un élément identitaire fort, réutilisable.

**Ton visuel** : tech, ambitieux, chaleureux. Le bleu nuit porte le sérieux, l'orange l'énergie créative. Les formes sont rondes et en mouvement (orbite et découpe autour du G).

#### Ce qui manque dans la charte (et propositions)

| Manque | Risque | Proposition |
|---|---|---|
| Zone de protection du logo | Logo collé à d'autres éléments | Marge minimale **= hauteur de la « flèche » du symbole** (≈ 25 % de la hauteur du symbole) sur les 4 côtés |
| Tailles minimales | Slogan illisible, symbole flou | Horizontal : **≥ 120 px de large** (slogan masqué sous 160 px) ; symbole seul : **≥ 24 px** ; favicon : symbole simplifié |
| Usages interdits | Déformations, recolorations (le site actuel applique `invert + hue-rotate`) | Interdire étirement, recoloration par filtre, ombre portée, fond chargé sans cartouche |
| Gris et neutres | Gris codés en dur et incohérents (aujourd'hui 20+ gris arbitraires) | Échelle de neutres teintée Bleu Nuit (§2.2) |
| Couleurs sémantiques (succès, erreur, alerte) | Le vert `#00A86B` et le rouge actuels sont hors charte | Dérivées harmonisées avec la palette (§2.2) |
| Accessibilité des couleurs | **Blanc sur Orange Tech = 2,74:1 (échec AA)** | Texte Bleu Nuit sur fond orange (6,08:1) ; orange foncé pour le texte orange sur fond clair |
| Échelle typographique web, interlignage | Hiérarchie arbitraire | Échelle modulaire (§2.3) |
| Usage d'Autography | Abus de script = perte de lisibilité | Réservée au logo et à **un seul** accent éditorial (ex. signature « À propos »), jamais pour du texte d'interface |
| Mode sombre | Aucune règle | Sombre bâti sur Bleu Nuit Tech, pas sur du noir (§2.2) |
| Iconographie | Aucune règle | Lucide (déjà en place), trait 1,75 px, coins arrondis, cohérent avec la rondeur du logo |

### 1.2 Frontend (`genesys-maquette/frontend`)

#### Stack technique

| Élément | Constat |
|---|---|
| Framework | Aucun : **15 fichiers HTML statiques** indépendants (~416 Ko au total) |
| CSS | **Tailwind via `cdn.tailwindcss.com`** (compilation JIT dans le navigateur, déconseillée en production par Tailwind lui-même). Config `tailwind.config` **dupliquée dans les 15 pages** |
| Icônes | `unpkg.com/lucide@latest`, **version non figée**, rendu côté client via `lucide.createIcons()` |
| Polices | Google Fonts Plus Jakarta Sans (+ Caveat sur l'accueil) |
| JS | Inline dans chaque page (thème, menu mobile, chatbot dupliqués) + `admin/assets/admin-common.js` (données fictives en localStorage, sidebar, toasts) |
| Données | Aucune API (`fetch` absent). Formulaires simulés (redirections, faux message de succès). Les données saisies dans l'admin (localStorage) **ne sont pas lues par le site public** |
| Versioning | Dépôt git présent dans `genesys-maquette/` |

> **Constat vérifié** : ouverte sans réseau dans le navigateur intégré, la page d'accueil s'affiche **sans aucun style** (logo pleine largeur, liens bruts). Tout le rendu dépend du CDN chargé au runtime : risque de FOUC, coût de performance et fragilité sur les connexions mobiles lentes (cible : Lomé, Togo).

#### Pages et écrans

| Zone | Page | Sections principales |
|---|---|---|
| Public | `index.html` | Hero + showreel factice + stats, portfolio (3 cartes), packs (4), méthodologie (4 étapes), témoignage, bandeau CTA, footer |
| Public | `services.html` | Hero, packs mensuels (Bronze, Silver, Gold, Performance), one-shot (Souvenir, Prestige, Royal) |
| Public | `portfolio.html` | Hero, filtres (6 catégories), projet mis en avant, grille |
| Public | `about.html` | Hero, valeurs, ADN, clients |
| Public | `contact.html` | Hero, formulaire de devis, infos de contact, CTA WhatsApp, réseaux |
| Public | `login.html`, `register.html` | Carte de connexion / inscription client (simulées) |
| Admin | `admin/login.html` | Connexion administrateur |
| Admin | `admin/dashboard.html` | KPI, graphique, activité récente, tableau |
| Admin | `admin/devis.html` | Liste filtrable + pagination + panneau de détail |
| Admin | `admin/projets.html` | Kanban (Scripting, Tournage, Montage) |
| Admin | `admin/temoignages-*.html`, `admin/videos-*.html` | Formulaires d'ajout, listes, tiroirs d'édition, lightbox vidéo |

#### Composants récurrents (tous copiés-collés, aucun composant partagé)

Navbar + menu mobile, footer, widget chatbot (présent sur les 7 pages publiques), cartes projet, cartes pack, badges, boutons (≥ 4 variantes ad hoc), champs de formulaire, pastilles de filtre, sidebar admin, KPI, tableaux, tiroirs, modale lightbox, toasts.

#### Tokens existants

Un seul jeu, **hors nouvelle charte** : `brand.orange #FF6B2B`, `brand.gold #C5A572`, `brand.green #00A86B`, `brand.dark #0D0D0D`. Aucun token d'espacement, de rayon, d'ombre ou de motion.

#### Dette visuelle mesurée

| Indicateur | Mesure | Impact |
|---|---|---|
| Couleurs hex arbitraires (`[#xxx]`) | **1 593 occurrences**, 34 valeurs distinctes (`#888` ×276, `#555` ×187, `#666` ×176, `#0d0d0d` ×158…) | Aucun pilotage central possible |
| Tailles de texte arbitraires | **201** (`text-[10px]` ×140, `[9px]` ×31, `[8px]` ×21) | Texte illisible sur mobile, sous le seuil de confort |
| Rayons | 7 variantes mélangées sans logique (`rounded`, `-md`, `-lg`, `-xl`, `-2xl`, `-full`, `-tl`) | Rendu incohérent |
| Classes contradictoires | ex. `hover:text-gray-900 dark:text-white` (le `dark:` s'applique hors survol), `bg-gray-50 dark:bg-white/80 dark:bg-[#0d0d0d]/80` | États de survol cassés en sombre |
| **Bug de lisibilité** | Champs du formulaire de contact : `placeholder:text-gray-400 dark:text-[#444]`, ce qui donne une **saisie en `#444` sur `#0d0d0d` en sombre** (≈ 2:1) | Le texte saisi est presque invisible |
| Bouton principal | `bg-brand-orange text-gray-900 dark:text-white` : texte foncé en clair et blanc en sombre sur le même orange | Incohérence, et échec AA en sombre (2,84:1) |
| Bandeau CTA | `text-orange-200` sur orange = **2,1:1** | Échec AA |
| Admin | Sidebar avec intitulés `text-[9px] text-[#333]` sur `#0d0d0d` = **1,54:1** ; admin uniquement sombre (0 classe `dark:`) | Illisible, pas de mode clair |
| Logo | Ancien logo (orange carré « ENESYS ») **différent de la nouvelle identité**, recoloré en sombre par `invert + hue-rotate` | Hors charte |
| Liens morts | 18 `href="#"` | Impasses de navigation |
| Coquilles d'interface | Footer « Portfolio / Portfolio », lien Contact commenté dans la nav | Finition |

#### Accessibilité (mesures)

| Critère | Constat |
|---|---|
| Labels | Contact : 7 `<label>`, **0 associé** (`for`) ; login/register : 0 associé ; admin : partiellement associés |
| Formulaires | Contact **sans `<form>`**, aucune validation, succès affiché sans condition |
| Focus | **Aucun style `focus-visible`** dans le projet ; `outline-none` sur les champs |
| ARIA | Aucun `aria-expanded` sur le burger ni sur les sous-menus, aucun `role="dialog"`, aucun `aria-live` (toasts) |
| Mouvement | Aucune prise en compte de `prefers-reduced-motion` ; pulsation infinie sur le chatbot |
| Contrastes (sombre actuel) | `#555` sur `#050505` = 2,73:1 ; `#444` sur `#080808` = 2,06:1 ; `#666` sur `#0d0d0d` = 3,38:1, tous **sous 4,5:1** |
| Tactile | Bouton « play » des cartes visible **uniquement au survol**, donc invisible sur mobile |
| Cartes | `cursor-pointer` sur des `<div>` non cliquables au clavier |

---

## 2. Direction design et design system

### 2.1 Intention

**« Studio lumineux »** : une interface claire, chaleureuse et calme, où la vidéo des clients est le seul élément spectaculaire. Le Bleu Nuit structure, l'orange déclenche l'action, le bleu électrique guide l'interaction, l'ivoire adoucit.

**Signature unique** (où l'on dépense l'audace) : **la « découpe » orbitale du logo**, cet arc qui entoure le G, reprise comme élément graphique :
- un arc qui cadre la vidéo du hero et le visuel « À propos » ;
- la ligne de progression de la méthodologie ;
- l'indicateur d'onglet ou de filtre actif (soulignement courbe).

Tout le reste reste sobre : pas de dégradés décoratifs, pas de halos flous, pas de grille de points.

**Revue contre les réflexes génériques (skill frontend-design)** : ce qu'on change par rapport à l'existant

| Réflexe actuel | Décision |
|---|---|
| Fond quasi noir + accent vif unique | Fond clair ivoire/blanc, sombre en **Bleu Nuit** (fidèle à la charte) |
| Sur-titres en CAPITALES espacées partout (`tracking-widest uppercase`) | Supprimés. Hiérarchie portée par la taille et la graisse. Les capitales espacées restent **réservées au slogan** (usage de la charte) |
| Numéros décoratifs 01/02/03 | Conservés **uniquement** pour la méthodologie (vraie séquence) |
| Toutes les cartes identiques, même rayon, même bordure | Hiérarchie de rayons et de surfaces (§2.4) : la vidéo a un traitement propre, les packs un autre |
| Halos flous, `blur-3xl`, dégradés d'ambiance | Supprimés au profit du motif G de la charte, très discret, sur 1 à 2 sections maximum |
| Survol `translateY` sur toutes les cartes | Réservé aux éléments réellement cliquables, avec retour discret |

### 2.2 Couleurs : tokens

Les tokens sont déclarés en **variables CSS** (thème clair et sombre) et exposés à Tailwind (v4, directive `@theme`).

#### Primitives (charte + dérivées)

| Token | Hex | Origine |
|---|---|---|
| `--nuit-900` | `#0B1F33` | Charte : Bleu Nuit Tech |
| `--nuit-800` | `#10263D` | Dérivée (surface sombre) |
| `--nuit-700` | `#1A3350` | Dérivée (surface sombre élevée, bordure) |
| `--slate-600` | `#5B6B7D` | Dérivée : texte secondaire clair |
| `--slate-300` | `#9AA8B8` | Dérivée : texte secondaire sombre |
| `--bleu-500` | `#146EF5` | Charte : Bleu Électrique |
| `--bleu-600` | `#0F5BD1` | Dérivée : liens sur fond clair |
| `--bleu-300` | `#5B9BFF` | Dérivée : liens et focus en sombre |
| `--orange-500` | `#F47A21` | Charte : Orange Tech |
| `--orange-600` | `#E06A12` | Dérivée : survol du bouton |
| `--orange-700` | `#A84A0C` | Dérivée : **texte** orange sur fond clair (ajusté en phase 1 : `#B8520E` échouait sur Ivoire-100) |
| `--ambre-400` | `#FFB547` | Charte : Orange Ambre |
| `--ivoire-300` | `#EDD9C5` | Charte : Ivoire Sable |
| `--ivoire-100` | `#F7EFE6` | Dérivée : surface douce |
| `--ivoire-50` | `#FBF8F4` | Dérivée : fond de page clair |
| `--graphite-950` | `#111315` | Charte : Noir graphite |
| `--success` / `--danger` / `--warning` | clair : `#1A7A4C` / `#B42318` / `#8A5A00` ; sombre : `#4CC38A` / `#FF7A70` / `#FFB547` | Hors charte, validés en phase 1 |
| `--border-strong` (champs) | clair : `#7D8896` ; sombre : `#64809F` | Dérivée, ≥ 3:1 sur tous les fonds |

#### Rôles sémantiques

| Rôle | Clair | Sombre |
|---|---|---|
| `bg-page` | `ivoire-50` | `nuit-900` |
| `bg-surface` (cartes) | `#FFFFFF` | `nuit-800` |
| `bg-surface-soft` (sections alternées) | `ivoire-100` | `#0E2338` |
| `bg-brand-soft` (motif, encarts) | `ivoire-300` | `nuit-700` |
| `text-primary` | `nuit-900` | `#F5EEE6` |
| `text-secondary` | `slate-600` | `slate-300` |
| `border-default` | `#E7DED3` | `nuit-700` |
| `action-primary` (bouton) | fond `orange-500`, **texte `nuit-900`** | identique |
| `action-primary-hover` | `orange-600` | `#FF8A3D` |
| `action-secondary` | bordure `nuit-900`, texte `nuit-900` | bordure `#F5EEE6` |
| `link` | `bleu-600` | `bleu-300` |
| `focus-ring` | `bleu-500`, 2 px + offset 2 px | `bleu-300` |
| `accent-text` (prix, chiffres) | `orange-700` | `orange-500` |
| `highlight` (étoiles, « Populaire ») | `ambre-400`, texte `nuit-900` | identique |

#### Contrastes vérifiés (WCAG 2.2)

| Paire | Ratio | Verdict |
|---|---|---|
| Nuit `#0B1F33` sur Ivoire-50 | 15,5:1 | AAA |
| Nuit sur Orange Tech (bouton principal) | **6,08:1** | AA (AAA en grand) |
| Blanc sur Orange Tech | 2,74:1 | ❌ **à proscrire** |
| Orange-700 `#A84A0C` sur blanc / Ivoire-50 / Ivoire-100 | 5,75 / 5,43 / 5,05:1 | AA |
| Orange Tech sur Nuit (sombre) | 6,08:1 | AA |
| Bleu-600 `#0F5BD1` sur Ivoire-50 | 5,68:1 | AA |
| Bleu Électrique sur blanc | 4,59:1 | AA (juste) ; utiliser `bleu-600` pour le texte |
| Bleu-300 `#5B9BFF` sur Nuit | 6,02:1 | AA |
| Slate-600 sur blanc / Ivoire-50 | 5,46 / 5,08:1 | AA |
| Slate-300 sur Nuit | 6,89:1 | AA |
| Ivoire `#EDD9C5` sur Nuit | 12,2:1 | AAA |
| Nuit sur Ambre | 9,5:1 | AAA |

### 2.3 Typographie

**Gotham**, auto-hébergée en WOFF2, avec seulement 4 fichiers chargés :

| Graisse | Fichier | Usage |
|---|---|---|
| 400 Book | `Gotham-Book.woff2` (32 Ko) | Texte courant (préchargé) |
| 400 italic | `Gotham-BookItalic.woff2` (35 Ko) | Citations, témoignages, slogan |
| 500 Medium | `Gotham-Medium.woff2` (32 Ko) | Libellés, boutons, navigation |
| 700 Bold | `Gotham-Bold.woff2` (30 Ko) | Titres (préchargé) |

- Pile de repli : `"Gotham", "Montserrat", system-ui, sans-serif`, avec `font-display: swap` et `size-adjust` pour limiter le décalage de mise en page.
- **Black et Ultra ne sont pas utilisés** : trop lourds pour une interface « soft ». Bold suffit pour les titres.
- Gotham est large : on resserre légèrement les grands titres (`letter-spacing: -0.01em` à `-0.02em`) et on garde le texte courant à 0.
- ⚠️ **Licence** : le dossier `C:\font\gotham\font` contient les fichiers (`.woff2`, `.woff`, `.ttf`, `.eot`) mais **aucun fichier de licence**. Une licence *web* Hoefler&Co (ou Monotype) est nécessaire pour publier ces fichiers en ligne. À confirmer avant la mise en production ; Montserrat sert de repli immédiat sans changer le code (simple changement de token).

**Échelle (ratio 1,25, fluide avec `clamp()`)**

| Token | Mobile → Desktop | Graisse | Interligne | Usage |
|---|---|---|---|---|
| `display` | 40 → 61 px | Bold | 1,05 | H1 du hero |
| `h1` | 32 → 49 px | Bold | 1,1 | H1 des pages internes |
| `h2` | 26 → 39 px | Bold | 1,15 | Titres de section |
| `h3` | 20 → 25 px | Bold | 1,25 | Titres de carte |
| `lead` | 18 → 20 px | Book | 1,55 | Chapeaux |
| `body` | 16 px | Book | 1,6 | Texte courant |
| `small` | 14 px | Book / Medium | 1,5 | Métadonnées, aide de champ |
| `caption` | 13 px | Medium | 1,4 | **Minimum absolu** (fin des 8 à 11 px) |

- Longueur de ligne : `max-width: 65ch` pour le texte courant.
- Phrases en minuscules (sentence case) pour titres, boutons et libellés.

### 2.4 Espacements, rayons, ombres, motion

**Espacements** : base 4 px (échelle Tailwind conservée). Rythme vertical des sections : `py-16` mobile, `py-24` desktop, `py-32` pour le hero. Gouttières de grille : 24 px mobile, 32 px desktop. Conteneur : `max-w-7xl` (1280 px) avec padding latéral de 20 px, puis 32 px.

**Rayons** (hiérarchie inspirée de la rondeur du logo)

| Token | Valeur | Usage |
|---|---|---|
| `radius-sm` | 8 px | Badges, pastilles, tags |
| `radius-md` | 12 px | Champs, boutons |
| `radius-lg` | 20 px | Cartes |
| `radius-xl` | 28 px | Médias (vidéo du hero, encarts), modales |
| `radius-full` | 9999 px | Avatars, boutons icônes, filtres |

**Ombres** (teintées Bleu Nuit, jamais noires ; en sombre, on remplace l'ombre par un éclaircissement de surface et une bordure)

| Token | Valeur |
|---|---|
| `shadow-xs` | `0 1px 2px rgb(11 31 51 / .06)` |
| `shadow-sm` | `0 2px 8px rgb(11 31 51 / .06), 0 1px 2px rgb(11 31 51 / .04)` |
| `shadow-md` | `0 8px 24px rgb(11 31 51 / .08)` |
| `shadow-lg` | `0 20px 48px rgb(11 31 51 / .12)` (modales, menus) |

**Motion**

| Token | Valeur | Usage |
|---|---|---|
| `duration-fast` | 120 ms | Survol, couleur |
| `duration-base` | 200 ms | Boutons, champs, filtres |
| `duration-slow` | 320 ms | Tiroirs, modales, menu mobile |
| `ease-out` | `cubic-bezier(.2,.8,.2,1)` | Entrées |
| `ease-in` | `cubic-bezier(.4,0,1,1)` | Sorties |

Règles : on anime uniquement `opacity`, `transform` et les couleurs. **Un seul moment orchestré** : le tracé de l'arc « découpe » autour de la vidéo du hero au chargement. Aucune entrée animée section par section. `prefers-reduced-motion` : pas de déplacement, fondus de 0 à 120 ms maximum. Suppression de la pulsation infinie du chatbot.

### 2.5 Logo : intégration web

| Contexte | Variante | Format |
|---|---|---|
| Navbar en clair | Horizontal couleur (01), slogan masqué | SVG exporté du `.ai`, hauteur 32 px |
| Navbar en sombre | Horizontal blanc/ivoire (07) | SVG, bascule via `<picture>` ou deux `<img>` selon le thème (**fin de `invert + hue-rotate`**) |
| Footer | Horizontal avec slogan | SVG, ≥ 160 px de large |
| Favicon | Symbole (Symbole-01) | `favicon.svg` + `favicon.ico` 32 px + `apple-touch-icon.png` 180 px |
| Chatbot, avatar | Symbole orange (Symbole-02) | SVG |
| Admin | Symbole + « Admin » | SVG |

À produire : **export SVG recadré** depuis `Logo_Genesys.ai` (ou recadrage des PNG au plus juste, en solution de repli).

### 2.6 Composants de base

| Composant | Variantes | États obligatoires | Notes |
|---|---|---|---|
| **Bouton** | primaire (orange, texte Nuit), secondaire (contour), tertiaire (lien), icône, WhatsApp | repos, survol, focus-visible, actif, désactivé, chargement | Hauteur 44 px (md) / 52 px (lg) ; libellés d'action explicites (« Envoyer ma demande ») ; pas de flèche décorative ajoutée |
| **Champ** (input, textarea, select) | standard, avec icône, avec aide | repos, focus, rempli, erreur, désactivé | `<label for>` toujours visible, aide et erreur liées par `aria-describedby`, hauteur 48 px |
| **Choix** (pastilles budget, filtres) | radio-pastille, onglet-filtre | sélectionné (`aria-pressed` ou `radiogroup`) | Remplace les `<button onclick>` actuels |
| **Carte projet** | standard, mise en avant | survol, focus | Toute la carte est un lien (`<a>`) ; bouton play **toujours visible** ; résultat (ex. +40 % de leads) mis en avant |
| **Carte pack** | standard, recommandée (« Populaire »), signature (Performance) | — | Prix en `orange-700` ; métallisés bronze/silver/gold remplacés par un code charte (voir §3.2) |
| **Badge / tag** | neutre, marque, succès, info | — | 13 px minimum |
| **Navigation** | navbar desktop, menu mobile plein écran, sidebar admin | lien actif, `aria-current="page"` | Menu mobile : `aria-expanded`, piège du focus, fermeture avec Échap |
| **Tableau** (admin) | dense, confortable | tri, survol de ligne, sélection | Sur mobile, bascule en liste de cartes |
| **Modale / tiroir** | modale centrée, tiroir latéral | ouverture/fermeture animées | `<dialog>` natif, focus piégé et restitué, Échap |
| **Toast** | succès, erreur, info | — | `aria-live="polite"`, durée 5 s, bouton de fermeture |
| **États vides** | liste vide, recherche sans résultat | — | Message + action (« Ajouter une vidéo ») |
| **États d'erreur** | champ, page, réseau | — | Explique quoi faire, sans s'excuser |
| **Chargement** | skeleton (cartes, tableaux), spinner de bouton | — | Skeletons aux dimensions finales (pas de saut de mise en page) |
| **Lecteur vidéo** | vignette + play, lightbox | lecture, pause | Vignette `poster`, chargement différé de l'iframe (YouTube nocookie au clic) |

---

## 3. Expérience utilisateur

### 3.1 Cible et parcours clés

Cible déduite du contenu : **dirigeants de PME et responsables marketing au Togo** (prix en FCFA, WhatsApp, Lomé), majoritairement sur **mobile Android**, avec des connexions parfois lentes. Plus l'**équipe interne** GENESYS pour l'admin.

| # | Parcours | Étapes actuelles | Frictions |
|---|---|---|---|
| P1 | **Découvrir puis demander un devis** (parcours de conversion n°1) | Accueil → Portfolio/Services → Contact → formulaire | Contact absent de la nav (commenté) ; formulaire sans validation ; succès factice ; champ illisible en sombre ; aucune présélection du pack choisi |
| P2 | **Évaluer les tarifs** | Accueil → Services | 7 offres présentées avec des codes couleur métallisés hors charte ; pas de comparaison claire ; micro-textes à 10 px |
| P3 | **Voir des réalisations** | Portfolio → filtre → vidéo | Pas de vraie vidéo ; play invisible sur mobile ; cartes non cliquables au clavier |
| P4 | **Contact rapide WhatsApp** | Bandeau CTA / contact | Bon point de départ, mais bouton peu contrasté et présent seulement en bas de page |
| P5 | **Admin : traiter un devis** | Login → Devis → détail | Texte minuscule, contrastes faibles, admin uniquement sombre, pas de feedback accessible |
| P6 | **Admin : publier une vidéo ou un témoignage** | Ajouter → Liste | Données non reliées au site public (hors design, à signaler à l'équipe back) |

### 3.2 Améliorations proposées

**Navigation**
- Nav publique : Accueil, Réalisations, Offres, À propos, Contact, plus le bouton principal « Demander un devis ». « Connexion » passe en lien secondaire (voir §8 : à quoi sert l'espace client ?).
- Mobile : menu plein écran avec liens de 48 px et CTA en bas ; **bouton WhatsApp collant** en bas d'écran sur mobile, qui remplace la bulle du chatbot factice tant qu'il n'est pas branché.
- Lien d'évitement « Aller au contenu ».

**Lisibilité**
- Texte courant à 16 px minimum, métadonnées à 13 px minimum.
- Suppression des sur-titres en capitales ; titres en phrases courtes.
- Packs : codes couleur **charte** au lieu de bronze, silver et gold (`ivoire` → `bleu` → `nuit` → `orange` pour Performance, la signature), avec le nom du pack écrit en clair.

**Feedback**
- Formulaire : validation à la sortie du champ, messages d'erreur précis (« Entrez une adresse e-mail valide, par ex. nom@entreprise.tg »), bouton en état de chargement, message de succès **seulement** après réponse réelle, avec rappel du délai (24 h) et lien WhatsApp.
- Pré-remplissage du type de projet depuis les cartes pack (`contact.html?pack=silver`).
- Toasts accessibles dans l'admin, confirmation avant suppression.

**Formulaires**
- `<form>` natif, `<label for>`, `autocomplete` (`name`, `email`, `tel`, `organization`), `inputmode="tel"`, champs obligatoires signalés en texte (« obligatoire ») et pas seulement par un astérisque.
- Budget sous forme de `radiogroup` accessible.

**Responsive (mobile first)**
- Points de rupture : 640 / 768 / 1024 / 1280 px. Conception à 360 px de large d'abord.
- Hero mobile : titre, puis CTA, puis vidéo (la vidéo ne repousse pas le CTA sous la ligne de flottaison).
- Packs : carrousel horizontal avec défilement accrochant (`scroll-snap`) sur mobile, grille à partir de `lg`.
- Admin : sidebar repliable, tableaux en cartes sur mobile.

**Performance perçue**
- CSS compilé et purgé (≈ 15 à 30 Ko au lieu du JIT runtime).
- Polices WOFF2 préchargées (2 fichiers critiques).
- Icônes Lucide en sprite SVG ou version figée (plus de `@latest`).
- Images : WebP/AVIF, `loading="lazy"`, `width`/`height` explicites, `poster` pour les vidéos, iframes chargées au clic.
- Script anti-flash de thème en ligne dans le `<head>`.

### 3.3 Accessibilité : objectif WCAG 2.2 AA

| Exigence | Mise en œuvre |
|---|---|
| Contrastes | Tokens validés (§2.2) ; texte ≥ 4,5:1, grands textes et composants d'interface ≥ 3:1 |
| Focus visible | Anneau `bleu-500` 2 px + décalage 2 px sur **tous** les éléments interactifs (`:focus-visible`) ; fin de `outline-none` |
| Clavier | Ordre logique, menus, modales et tiroirs utilisables au clavier, Échap ferme, focus restitué |
| Labels | Tous les champs étiquetés ; boutons icônes avec `aria-label` |
| Cibles tactiles | ≥ 44 × 44 px (WCAG 2.5.8 : ≥ 24 px, mais on vise 44) |
| Mouvement | `prefers-reduced-motion` respecté |
| Sémantique | Landmarks (`header`, `nav`, `main`, `footer`), un seul `h1` par page, hiérarchie de titres continue, `aria-current` |
| Médias | `alt` pertinent, sous-titres pour les vidéos (recommandé) |
| Langue | `lang="fr"` (déjà présent) |

---

## 4. Plan d'implémentation

> Estimations en **jours-personne (j/p)** pour un développeur front confirmé. Total indicatif : **≈ 28 à 36 j/p**.

### Vue d'ensemble

| Phase | Contenu | Dépend de | Effort | Priorité |
|---|---|---|---|---|
| 0 | Outillage, référence visuelle, assets de marque | — | 2–3 j/p | Must |
| 1 | Fondations : tokens, typographie, thème clair/sombre | 0 | 3–4 j/p | Must |
| 2 | Composants de base | 1 | 5–6 j/p | Must |
| 3 | Layouts partagés (nav, footer, sidebar, conteneurs) | 2 | 2–3 j/p | Must |
| 4 | Pages publiques, par priorité | 3 | 8–10 j/p | Must / Should |
| 5 | Back-office | 3 (+ composants tableau, tiroir) | 6–8 j/p | Should |
| 6 | Finitions, accessibilité, performance, QA | 4, 5 | 2–3 j/p | Must |

### Phase 0 : Outillage et référence (Must)

| Tâche | Fichiers |
|---|---|
| Créer une branche `refonte-design` dans `genesys-maquette/.git` | — |
| **Capturer la référence visuelle** de l'existant (avec réseau, CDN actif) : captures pleine page des 15 pages en 360, 768 et 1440 px, en clair et en sombre (Playwright) | `qa/baseline/*` |
| Initialiser npm + Tailwind v4 CLI (`@tailwindcss/cli`), scripts `dev` (watch) et `build` (minifié) | `package.json`, `src/styles/app.css` → `assets/css/app.css` |
| Copier les WOFF2 Gotham (Book, BookItalic, Medium, Bold) | `assets/fonts/gotham/` |
| Exporter les logos SVG recadrés + favicons | `assets/brand/logo-horizontal.svg`, `logo-horizontal-light.svg`, `symbol.svg`, `symbol-orange.svg`, `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` |
| Figer Lucide (version précise) ou générer un sprite des ~45 icônes utilisées | `assets/icons/sprite.svg` |

- **Risques** : licence Gotham (repli Montserrat) ; absence d'export SVG (repli : PNG recadrés en 2x).
- **Validation** : `npm run build` produit `app.css` ; captures de référence archivées ; logos nets à 1x, 2x et 3x.

### Phase 1 : Fondations (Must)

| Tâche | Fichiers |
|---|---|
| Déclarer primitives + rôles sémantiques (clair et sombre) en variables CSS | `src/styles/tokens.css` |
| Exposer à Tailwind via `@theme` : `colors`, `fontFamily`, `fontSize` (échelle fluide), `radius`, `shadow`, `ease`, `duration` | `src/styles/app.css` |
| `@font-face` Gotham + repli Montserrat avec `size-adjust` | `src/styles/fonts.css` |
| Base : `html` (couleurs, police, `scroll-behavior` conditionné au mouvement), `:focus-visible`, `prefers-reduced-motion`, sélection de texte, lien d'évitement | `src/styles/base.css` |
| Thème : `data-theme="light|dark"` + préférence système + script anti-flash en ligne + bascule | `assets/js/theme.js` |
| JS partagé (menu, thème) extrait des pages | `assets/js/site.js` |
| Page de démonstration des tokens (couleurs, typo, rayons, ombres) | `styleguide.html` (hors navigation) |

- **Risques** : collision entre les classes Tailwind par défaut et les nouveaux noms → nommer les rôles explicitement (`bg-page`, `text-secondary`…).
- **Validation** : styleguide conforme en clair et en sombre ; contrastes recalculés automatiquement (script) ≥ AA ; pas de flash de thème au rechargement.

### Phase 2 : Composants de base (Must)

Implémentés en classes de composants Tailwind (`@layer components` : `.btn`, `.btn-primary`, `.field`, `.card`, `.badge`, `.chip`…) pour éviter de répéter 15 classes par élément, et documentés dans `styleguide.html` avec leur HTML de référence.

| Lot | Composants | Fichiers |
|---|---|---|
| 2a | Bouton (toutes variantes et états), lien, badge, chip/filtre, avatar | `src/styles/components/buttons.css`, `badges.css` |
| 2b | Champs, select, textarea, radio-pastilles, messages d'aide et d'erreur, validation JS | `components/forms.css`, `assets/js/forms.js` |
| 2c | Cartes (projet, pack, témoignage, KPI), lecteur vidéo (vignette + lightbox) | `components/cards.css`, `assets/js/video.js` |
| 2d | Modale/tiroir (`<dialog>`), toast, états vide, erreur et chargement (skeleton) | `components/overlays.css`, `feedback.css`, `assets/js/ui.js` |
| 2e | Tableau responsive, pagination (pour l'admin, peut glisser en phase 5) | `components/table.css` |

- **Risques** : sur-ingénierie → se limiter aux variantes réellement utilisées dans les pages.
- **Validation** : chaque composant présente tous ses états dans le styleguide ; navigation clavier complète ; contrôle axe-core sans violation.

### Phase 3 : Layouts partagés (Must)

| Tâche | Fichiers |
|---|---|
| Header public (logo selon le thème, nav, CTA, bascule de thème, menu mobile accessible) | Bloc HTML de référence, reporté dans chaque page |
| Footer public (logo + slogan, nav, contact, réseaux) ; correction de « Portfolio / Portfolio » | idem |
| Barre WhatsApp collante sur mobile ; décision sur le chatbot (§8) | idem |
| Shell admin : sidebar (clair/sombre, repliable), barre supérieure, zone de contenu | `admin/*` |
| Conteneurs et rythme de section (`.container`, `.section`, `.section-soft`) | `components/layout.css` |

> HTML statique sans moteur de templates : les blocs header/footer/sidebar restent dupliqués. **Mitigation** : une source de référence unique (`src/partials/*.html`) et un script de vérification qui compare les blocs entre pages. Une inclusion au build (ex. `posthtml-include`) est une option *nice-to-have* si la duplication devient pénible.

- **Validation** : header et footer identiques sur les 7 pages (diff) ; menu mobile utilisable au clavier et au lecteur d'écran.

### Phase 4 : Pages publiques (Must / Should)

Ordre selon l'impact sur la conversion. Pour chaque page : retirer le CDN et la config inline, lier `app.css`, remplacer les hex arbitraires par des tokens, appliquer les composants, revoir les textes d'interface.

| Ordre | Page | Points spécifiques | Effort | Priorité |
|---|---|---|---|---|
| 4.1 | `index.html` | Hero avec arc « découpe » autour du showreel ; stats intégrées sobrement ; 3 projets ; aperçu des offres ; méthodologie (seule séquence numérotée) ; témoignage ; CTA final sur fond Nuit avec bouton orange | 2 j/p | Must |
| 4.2 | `contact.html` | Vrai `<form>`, validation, `radiogroup` budget, pré-remplissage `?pack=`, états envoi/succès/erreur, WhatsApp en alternative visible | 1,5 j/p | Must |
| 4.3 | `services.html` | Packs mensuels + one-shot avec nouveau code couleur, comparaison claire, CTA par pack vers le contact pré-rempli, carrousel mobile | 1,5 j/p | Must |
| 4.4 | `portfolio.html` | Filtres accessibles (onglets ou pastilles avec soulignement « découpe »), cartes-liens, lightbox, état « aucun résultat » | 1,5 j/p | Must |
| 4.5 | `about.html` | Motif G de la charte en fond de section, accent Autography unique, logos clients | 1 j/p | Should |
| 4.6 | `login.html`, `register.html` | Mise en page centrée, logo symbole, labels, messages d'erreur, afficher/masquer le mot de passe | 1 j/p | Should |

- **Risques** : régressions de contenu lors de la réécriture du markup → contrôle par diff de texte (le contenu textuel ne doit changer que là où c'est voulu).
- **Validation par page** : comparaison avec la référence (structure et contenu conservés) ; Lighthouse mobile Accessibilité ≥ 95, Performance ≥ 90 ; axe-core sans violation ; 360/768/1440 en clair et en sombre.

### Phase 5 : Back-office (Should)

| Ordre | Page | Points spécifiques | Effort |
|---|---|---|---|
| 5.1 | Shell + `admin/login.html` | Sidebar claire par défaut, intitulés lisibles, `aria-expanded` sur les sous-menus | 1 j/p |
| 5.2 | `admin/dashboard.html` | KPI, graphique (couleurs de série issues de la charte : bleu, orange, ambre, nuit), activité | 1 j/p |
| 5.3 | `admin/devis.html` | Tableau responsive, filtres, panneau de détail en tiroir accessible, statuts en badges | 1,5 j/p |
| 5.4 | `admin/videos-*.html` | Formulaire, grille, tiroir d'édition, lightbox en `<dialog>` | 1,5 j/p |
| 5.5 | `admin/temoignages-*.html` | Formulaire, liste, tiroir | 1 j/p |
| 5.6 | `admin/projets.html` | Kanban lisible, colonnes défilantes sur mobile | 1 j/p |
| 5.7 | `admin-common.js` | Toasts en `aria-live`, classes d'état actif basées sur les tokens (fin des `bg-[#141414]` injectés en JS) | 0,5 j/p |

- **Validation** : mêmes critères que la phase 4 ; parcours P5 et P6 réalisables entièrement au clavier.

### Phase 6 : Finitions (Must)

- Suppression de toute référence restante à `cdn.tailwindcss.com`, `lucide@latest`, Google Fonts et à l'ancien logo.
- Remplacement des liens `href="#"` (18) : vraie destination, ou élément masqué/désactivé avec explication.
- Optimisation des images (WebP/AVIF, dimensions).
- Métadonnées : favicons, `theme-color` (clair `#FBF8F4`, sombre `#0B1F33`), Open Graph avec visuel de marque.
- Passe de rédaction des textes d'interface (verbes d'action, cohérence « Demander un devis » / « Demande envoyée »).
- QA complète (§6).

---

## 5. Stratégie anti-régression

1. **Couches dans l'ordre** : tokens, puis composants, puis layouts, puis pages. Aucune page n'est touchée avant que tokens et composants soient validés dans le styleguide.
2. **Coexistence contrôlée** : tant qu'une page n'est pas migrée, elle garde le CDN et fonctionne comme avant. Migration **une page = un commit** (ou une PR), donc réversible individuellement.
3. **Référence visuelle** : captures Playwright de l'existant (phase 0), comparées à chaque page migrée. L'objectif n'est pas l'identité de pixels (le design change) mais de vérifier que **rien n'a disparu** (sections, liens, contenus).
4. **Contrôle du contenu** : extraction du texte visible avant et après (script) pour détecter les pertes involontaires.
5. **Garde-fous automatiques** (script `npm run lint:design`) :
   - aucune couleur hex arbitraire `[#…]` dans les pages migrées ;
   - aucune taille `text-[<13px]` ;
   - pas de `outline-none` sans remplacement `focus-visible` ;
   - aucune référence au CDN dans les pages migrées.
6. **Tests d'accessibilité** : axe-core (via Playwright) sur chaque page migrée, dans les deux thèmes.
7. **Flag de thème** : le sombre reste opérationnel tout au long de la migration ; chaque page est validée dans les deux thèmes avant d'être fusionnée.

---

## 6. Checklist QA finale

### Cohérence visuelle
- [ ] Seules les couleurs de la charte et leurs dérivées documentées sont utilisées (0 hex arbitraire)
- [ ] Gotham chargée partout, repli Montserrat testé (police bloquée)
- [ ] Échelle typographique respectée, aucun texte sous 13 px
- [ ] Rayons conformes à la hiérarchie (sm, md, lg, xl, full)
- [ ] Nouveau logo partout (navbar, footer, favicon, admin, chatbot), variante correcte selon le thème, zone de protection respectée
- [ ] Capitales espacées réservées au slogan
- [ ] Clair et sombre cohérents sur les 15 pages

### Responsive
- [ ] 360, 390, 768, 1024, 1280, 1440 et 1920 px sans débordement horizontal
- [ ] Menu mobile, barre WhatsApp collante, carrousel de packs, tableaux admin en cartes
- [ ] Cibles tactiles ≥ 44 px, play des vidéos visible sans survol
- [ ] Orientation paysage mobile

### Accessibilité (WCAG 2.2 AA)
- [ ] axe-core : 0 violation (clair et sombre)
- [ ] Parcours P1 à P6 réalisables au clavier seul, focus toujours visible
- [ ] Lecteur d'écran (NVDA + Chrome, TalkBack + Chrome Android) : landmarks, titres, labels, annonces des toasts et des erreurs
- [ ] Zoom 200 % et texte agrandi sans perte de contenu
- [ ] `prefers-reduced-motion` respecté
- [ ] Contrastes vérifiés sur les états survol, désactivé et erreur

### Performance (mobile, réseau 4G lent simulé)
- [ ] Lighthouse Performance ≥ 90, Accessibilité ≥ 95, Bonnes pratiques ≥ 95, SEO ≥ 95
- [ ] LCP < 2,5 s, CLS < 0,1, INP < 200 ms
- [ ] CSS < 40 Ko (gzip), 2 polices préchargées, aucun script bloquant tiers
- [ ] Site lisible même si le JS échoue (contenu et liens accessibles)
- [ ] Aucune dépendance runtime à un CDN pour le style

### Cross-navigateurs
- [ ] Chrome et Edge (Windows), Firefox, Safari macOS
- [ ] Chrome Android (appareil d'entrée de gamme), Safari iOS
- [ ] `<dialog>`, `:focus-visible`, `clamp()` et `scroll-snap` vérifiés sur ces cibles

### Fonctionnel
- [ ] Formulaires : validation, erreurs, succès, pré-remplissage `?pack=`
- [ ] Bascule de thème persistante, sans flash
- [ ] Aucun lien `href="#"` restant, aucun 404 interne
- [ ] Liens WhatsApp, e-mail et réseaux corrects

---

## 7. Récapitulatif des priorités

| Priorité | Éléments |
|---|---|
| **Must** | Build Tailwind (fin du CDN) · tokens charte clair/sombre · Gotham auto-hébergée · nouveau logo SVG + favicons · composants bouton/champ/carte/nav/modale/toast/états · focus visible + labels + contrastes AA · correction des bugs (saisie illisible, blanc sur orange, classes contradictoires) · pages Accueil, Contact, Services, Portfolio · QA finale |
| **Should** | Pages À propos, Connexion/Inscription · refonte complète du back-office en clair/sombre · pré-remplissage du devis depuis les packs · barre WhatsApp mobile · sprite d'icônes · garde-fous `lint:design` automatisés |
| **Nice-to-have** | Inclusions HTML au build (fin de la duplication header/footer) · tracé animé de l'arc « découpe » dans le hero · motif G animé très lentement (désactivé en mouvement réduit) · sous-titres vidéo · styleguide publié pour l'équipe · Open Graph par page |

---

## 8. Points ouverts

Ces points n'empêchent pas de démarrer les phases 0 à 3, mais doivent être tranchés avant les phases 4 et 5.

| # | Question | Impact | Proposition par défaut |
|---|---|---|---|
| 1 | **Licence web Gotham** : le dossier fourni ne contient pas de licence. Disposez-vous d'une licence *webfont* ? | Publication légale de la police | Démarrer avec Gotham en local ; mettre en production avec Montserrat si la licence n'est pas confirmée |
| 2 | **Export SVG du logo** depuis `Logo_Genesys.ai` : qui le fournit ? | Netteté et poids du logo | Le designer de la charte ; à défaut, PNG recadrés en 2x |
| 3 | **Espace client** (`login.html` / `register.html`) : quelle fonction réelle (suivi de projet, factures, livrables) ? | Place dans la navigation, contenu des pages | Lien secondaire dans la nav tant que la fonction n'est pas définie |
| 4 | **Chatbot** : sera-t-il branché à un vrai service ? | Aujourd'hui factice sur les 7 pages publiques | Le masquer et le remplacer par l'accès direct WhatsApp jusqu'à son branchement |
| 5 | **Vidéos réelles** (showreel, portfolio) : hébergement YouTube, Vimeo ou fichiers ? | Lecteur, performance | YouTube nocookie, chargé au clic, avec vignette locale |
| 6 | **Coordonnées** : l'adresse Gmail personnelle du footer doit-elle être remplacée par une adresse au domaine GENESYS ? | Crédibilité | Adresse de contact générique au domaine de l'agence |
| 7 | **Liaison admin et site public** (données en localStorage non lues par le site) | Hors design, mais conditionne les états vides et de chargement | À traiter avec l'équipe back ; le design prévoit déjà ces états |

---

## Journal d'avancement

### Phase 0 — terminée le 4 décembre 2026 (branche `refonte-design`)

| Livrable | Emplacement | Notes |
|---|---|---|
| Outillage npm (versions figées) | `package.json`, `package-lock.json` | Tailwind 4.3.5, Playwright 1.65.2, Lucide 1.87.0 |
| Build CSS | `src/styles/app.css` → `frontend/assets/css/app.css` | `npm run build` (minifié) / `npm run dev` (watch). `--watch=always` est nécessaire hors terminal interactif |
| Référence visuelle | `qa/baseline/` | 90 captures (15 pages × 3 largeurs × 2 thèmes) + texte et liens de chaque page. Captures hors git (régénérables depuis `main` avec `npm run baseline`) |
| Polices Gotham | `frontend/assets/fonts/gotham/` + `src/styles/fonts.css` | Book, BookItalic, Medium, Bold (129 Ko). Couverture du français complète. ⚠️ Licence web à confirmer avant tout déploiement |
| Logos SVG | `frontend/assets/brand/` | Vectorisés depuis `Logo_Genesys.ai` (texte converti en tracés) : 8 variantes, 2 versions compactes sans slogan, 4 symboles |
| Favicons et partage | `frontend/assets/brand/` | `favicon.svg` (s'adapte au thème de l'onglet), `favicon.ico`, `apple-touch-icon.png`, `icon-192/512.png`, `og-default.png` |
| Icônes | `frontend/assets/icons/sprite.svg` (12 Ko, 61 icônes) + `frontend/assets/vendor/lucide-1.87.0.min.js` (521 Ko, transitoire) | `npm run icons` régénère le sprite d'après les icônes réellement utilisées |

Le Netlify actuel publie `frontend/` sans commande de build : le CSS compilé doit donc être commité. Aucune page HTML n'a été modifiée.

### Phase 1 — terminée le 4 décembre 2026

| Livrable | Emplacement | Notes |
|---|---|---|
| Tokens (primitives + rôles clair/sombre) | `src/styles/tokens.css` | Les pages n'utilisent que les rôles. Valeur exacte de chaque rôle : voir `styleguide.html` |
| Thème Tailwind | `src/styles/app.css` (`@theme inline`) | Palettes, tailles, rayons et ombres par défaut **désactivés** : seules les valeurs de la charte existent (`bg-page`, `text-secondary`, `text-h2`, `rounded-lg`, `shadow-md`…). Variante `dark:` pilotée par `data-theme` |
| Polices | `src/styles/fonts.css`, `frontend/assets/fonts/montserrat/` | Gotham (local) + repli Montserrat auto-hébergé (OFL, 4 fichiers, 75 Ko), testé avec Gotham bloqué |
| Styles de base | `src/styles/base.css` | Focus visible global, mouvement réduit, sélection, placeholder, lien d'évitement `.skip-link` |
| Thème clair/sombre | `frontend/assets/js/theme.js` | Script en ligne anti-flash (à copier dans le `<head>`), bascule `[data-theme-toggle]` accessible, suit le système sans choix explicite, met à jour `theme-color`. Clé `theme` conservée |
| Contrôle des contrastes | `tools/contrast.mjs` (`npm run contrast`) | 80 vérifications WCAG 2.2 AA (40 par thème), toutes conformes ; code de sortie 1 en cas d'échec |
| Styleguide | `frontend/styleguide.html` (non indexée, hors navigation) | Palette, rôles, combinaisons, échelle typographique, rayons, ombres, mouvement, focus, logos |

### Phase 2 — terminée le 4 décembre 2026

| Livrable | Emplacement | Notes |
|---|---|---|
| Boutons, liens, badges, pastilles, onglets | `src/styles/components/buttons.css` | Variantes primaire, secondaire, fantôme, inversée, WhatsApp (texte Bleu Nuit : 8,4:1), danger ; tailles sm/md/lg ; état chargement (`aria-busy`) ; onglets avec l'arc « découpe » (décoratif, l'état actif est aussi porté par la graisse) |
| Formulaires | `src/styles/components/forms.css` + `frontend/assets/js/forms.js` | Champs 48 px, select, groupe de choix en pastilles radio, mot de passe affichable, recherche ; validation à la sortie du champ, résumé d'erreurs, focus sur la 1re erreur, événement `genesys:submit` |
| Cartes et médias | `src/styles/components/cards.css` + `frontend/assets/js/video.js` | Carte cliquable par son titre (pas de `div onclick`), bouton lecture toujours visible, offre, témoignage, statistique, avatar ; vidéo en modale chargée au clic (youtube-nocookie) |
| Modale, tiroir, notifications | `src/styles/components/overlays.css` + `frontend/assets/js/ui.js` | `<dialog>` natif ; notifications en popover, insérées dans la modale ouverte pour rester visibles, cliquables et annoncées |
| Retours d'état | `src/styles/components/feedback.css` | Alertes, états vides, skeletons, spinner |
| Tableau et pagination | `src/styles/components/table.css` | Lignes empilées en cartes sous 768 px (`data-label`) |
| Styleguide des composants | `frontend/styleguide-composants.html` | Tous les composants et leurs états, en contenu réel |
| Contrôles automatisés | `qa/a11y.mjs`, `qa/components.test.mjs`, `tools/lint-design.mjs`, `qa/server.mjs` | `npm run check` = build + contrastes + lint design + axe-core (WCAG 2.2 AA, 2 thèmes × 2 tailles) + 14 tests d'interaction et de clavier |

Défauts trouvés et corrigés par les tests pendant cette phase : libellé du bouton en chargement masqué aux lecteurs d'écran, touche Échap inopérante quand le focus était dans l'iframe vidéo, notifications masquées et rendues inertes par une modale ouverte, champs étirés dans le tiroir, icônes du sprite non stylées via `<use>`.

### Phase 3 — terminée le 4 décembre 2026

| Livrable | Emplacement | Notes |
|---|---|---|
| Blocs communs à source unique | `src/partials/*.html` + `tools/partials.mjs` (`npm run partials`) | `head`, `site-header`, `site-footer`, `mobile-cta`, `site-scripts`, `admin-sidebar`, `admin-topbar`, `admin-scripts`. Insérés entre `<!-- @partial nom -->` et `<!-- @end nom -->` ; lien actif (`aria-current`) et sous-menu ouvert calculés par page ; `--check` intégré à `npm run check` |
| Styles de layout | `src/styles/components/layout.css` | Conteneur, sections, en-tête collant, menu mobile plein écran, barre WhatsApp mobile, pied de page sombre (symbole en filigrane), structure admin |
| En-tête public | partial `site-header` | Réalisations, Offres, À propos, Contact ; **Connexion en lien secondaire** (« Espace client » dans le menu mobile) ; bascule de thème ; « Demander un devis » ; page active soulignée par l'arc « découpe » |
| Menu mobile | partial `site-header` + `frontend/assets/js/site.js` | Focus sur le premier lien, Échap, fermeture au clic et au passage en grand écran, page figée derrière |
| Barre de contact mobile | partial `mobile-cta` | WhatsApp + devis, **remplace le chatbot factice** (décision du 4 décembre 2026) ; masquée sur grand écran et menu ouvert ; place réservée en bas de page |
| Pied de page | partial `site-footer` | Liens réseaux sans paramètres de suivi, téléphone cliquable, icônes Instagram/TikTok/WhatsApp maison (`src/icons/`) |
| Administration | partials `admin-sidebar`, `admin-topbar` + `frontend/assets/js/admin.js` | Barre latérale groupée, sous-menus accessibles, « Clients » et « Réglages » désactivés avec mention « Bientôt » (plus de `href="#"`), tiroir de navigation sur mobile |
| Gabarits | `frontend/gabarit.html`, `frontend/admin/gabarit.html` | Squelettes à recopier pour les phases 4 et 5 (non indexés) |
| Tests | `qa/layout.test.mjs` (`npm run test:layout`) | 8 tests : navigation, page active, lien d'évitement, thème, menu mobile, couverture d'écran, boutons non tronqués, bas de page non masqué, cibles tactiles, admin desktop et mobile, identifiants uniques |

Défauts trouvés et corrigés pendant la phase : menu mobile limité à la hauteur de l'en-tête (effet du `backdrop-filter`), bouton « Demander un devis » tronqué à 360 px, lien du logo trop petit (32 px), lien d'évitement de l'admin mal placé, barre mobile hors zone de repère.

### Phase 4 — terminée le 4 décembre 2026

| Page | Statut | Points notables |
|---|---|---|
| `index.html` (accueil) | ✅ migrée le 4 décembre 2026 | Hero : titre, appels à l'action, chiffres clés en ligne sobre ; showreel encadré par l'arc « découpe » (seule animation orchestrée du site, tracée une fois, instantanée en mouvement réduit). Réalisations en cartes cliquables, 4 packs avec lien vers le devis pré-rempli (`contact.html?pack=…`), méthode en 4 étapes numérotées, témoignage, bandeau final devis + WhatsApp. Styles : `src/styles/pages/home.css` |
| `contact.html` | ✅ migrée le 4 décembre 2026 | Vrai formulaire validé (`forms.js`), budget en pastilles radio, type de projet pré-rempli par `?pack=`. **Envoi sans faux succès** (`assets/js/contact.js`) : avec `data-endpoint`, envoi JSON au serveur (chargement, succès, erreur avec données conservées) ; sans serveur, la demande rédigée est envoyée en un clic par WhatsApp ou e-mail. Coordonnées, horaires et réseaux en colonne latérale (sous le formulaire sur mobile). L'option « Pack PME Visibilité », absente des offres publiées, est remplacée par les 4 packs réels |
| `services.html` (offres) | ✅ migrée le 4 décembre 2026 | Navigation interne par ancres (abonnements, services ponctuels, événements, FAQ). 4 abonnements et 3 packs événementiels en **carrousel défilant sur mobile** (accessible au clavier), en grille sur grand écran ; chaque offre pré-remplit le devis (options Souvenir, Prestige, Royal, audit et formation ajoutées au formulaire). Tableau des services ponctuels empilé sur mobile. FAQ en accordéon natif (`<details>`). Nouveaux composants : `src/styles/components/disclosure.css` (accordéon, carrousel, ancres) et `.badge-row` |
| `portfolio.html` (réalisations) | ✅ migrée le 4 décembre 2026 | Chiffres clés, showreel à la une renvoyant vers les vraies vidéos Instagram et TikTok (pas de bouton lecture factice), filtres par catégorie (`assets/js/portfolio.js`) : **compteurs calculés** (l'ancien « Tous 24 » pour 6 projets est supprimé), annonce du nombre de résultats, filtre mémorisé dans l'adresse (`?categorie=reels`), état vide avec retour à tous les projets. Bouton factice « Charger plus de projets » retiré. Ligne de chiffres renommée `.stat-row` et corrigée (`<dt>` avant `<dd>`) |
| `about.html` (à propos) | ✅ migrée le 4 décembre 2026 | **Motif de fond de la charte** (trame de symboles G ivoire, un Bleu Nuit, un orange) à côté du titre, valeurs en cartes avec icônes, cinq principes de l'ADN en liste éditoriale **sans numérotation** (ce n'est pas une séquence), clients en tuiles typographiques en attendant les logos. Noms des principes et chiffres conservés tels quels. Autography non utilisée : la police n'est pas fournie (seulement son aperçu dans la charte). Styles : `src/styles/pages/about.css` |
| `login.html`, `register.html` | ✅ migrées le 4 décembre 2026 | Mise en page dédiée (`src/styles/pages/auth.css`, partials `auth-topbar`, `auth-aside`, `auth-scripts`) : panneau de marque à gauche sur grand écran, formulaire seul sur mobile. Champs étiquetés, mot de passe affichable, confirmation vérifiée, conditions obligatoires. **Pas de faux succès** (`assets/js/auth.js`) : sans serveur, un message indique que l'espace client n'est pas encore ouvert et propose WhatsApp ou le contact ; avec `data-endpoint`, gestion des réponses 200 (redirection), 401 (identifiants incorrects) et 409 (compte existant). « Mot de passe oublié ? » mène à WhatsApp au lieu de `#` |

Outils ajoutés : `qa/content-diff.mjs` (`npm run content-diff -- page.html`) compare le texte et les liens d'une page migrée avec la référence ; `qa/pages.test.mjs` (`npm run test:pages`, 12 tests) couvre l'accueil et le parcours de devis complet. L'outil de partials conserve désormais les fins de ligne de chaque fichier (CRLF sous Windows).

**Incohérences relevées dans le contenu d'origine (conservées telles quelles, à arbitrer par Genesys)** :
- la FAQ des offres cite un « Pack Découverte » qui n'existe dans aucune offre ;
- la formation vaut 250 000 FCFA la journée dans le tableau des services ponctuels, mais 150 000 FCFA par personne dans la FAQ ;
- le pack mis en avant diffère : Silver (« le plus choisi ») sur l'accueil, Gold (« le plus complet ») sur la page Offres.

**Fichiers Gotham défectueux** : l'espace insécable (U+00A0) y est large de 25 em, ce qui étirait les montants (« 150 000 FCFA » sur 789 px). Ce caractère est exclu de Gotham par `unicode-range` et pris dans Montserrat. Des fichiers officiels corrigeraient le problème à la source ; c'est un indice supplémentaire que la copie fournie n'est pas une version sous licence. Les montants des pages migrées utilisent désormais des espaces insécables pour ne plus se couper en fin de ligne.

**Correctif transverse** : la validation à la sortie d'un champ insérait un message d'erreur qui décalait le bouton d'envoi sous le pointeur ; le clic tombait à côté et le formulaire n'était pas soumis. `forms.js` suspend désormais cette validation quand on appuie sur le bouton d'envoi (test de non-régression ajouté).

**Pages légales manquantes** : l'inscription demande d'accepter des conditions d'utilisation et une politique de confidentialité qui n'existent pas (les anciens liens pointaient vers `#`). Le texte est conservé sans lien, en attendant ces pages.

**Nettoyage pour la phase 6** : `assets/logo.PNG`, `assets/favicon.PNG` et `assets/chatbot.png` ne sont plus utilisés par les pages publiques ; l'admin utilise encore ses propres copies dans `admin/assets/` jusqu'à la phase 5.

Contenus en attente : vraies vidéos et vignettes (le bouton lecture du hero mène pour l'instant aux réalisations ; les cartes affichent une vignette aux couleurs de la charte), adresse e-mail professionnelle, adresse du serveur de réception des devis (`data-endpoint`).

### Phase 5 — terminée le 4 décembre 2026

| Page | Statut | Points notables |
|---|---|---|
| `admin/login.html` | ✅ migrée le 4 décembre 2026 | Carte centrée, champs étiquetés, mot de passe affichable. **Avertissement « version de démonstration »** : la saisie complète ouvre le tableau de bord sans vérifier les identifiants (`data-demo-redirect`), comme avant, mais c'est désormais annoncé. **À remplacer par une vraie authentification avant toute mise en ligne.** Lien mort « Mot de passe oublié ? » retiré |
| `admin/dashboard.html` | ✅ migrée le 4 décembre 2026 | 4 indicateurs, **graphique en colonnes accessible** (composant `chart.css` + `assets/js/chart.js`, règles du skill dataviz : couleur `--chart-1` validée ≥ 3:1 en clair et en sombre, une seule étiquette directe, info-bulle au survol et au clavier, tableau des valeurs, hauteurs exactes), activité récente, derniers devis. Éléments factices retirés : cloche de notifications, bouton « Tout voir », champ de recherche non relié |
| `admin/devis.html` | ✅ migrée le 4 décembre 2026 | **Tests de caractérisation** écrits et validés sur l'ancienne page avant migration (`qa/devis.characterization.mjs` : liste, filtres, détail), toujours verts après. Filtres avec compteurs calculés, **recherche reliée** (client, entreprise, service), état vide. Lignes cliquables et nom en bouton (accessible au clavier). Détail en panneau sur grand écran, en tiroir ailleurs. **Actions réelles** à la place de boutons inertes : réponse par e-mail préremplie, WhatsApp si un numéro existe, changement de statut enregistré dans le navigateur avec confirmation avant refus (`assets/js/admin-devis.js`). Pagination factice (« 1 à 6 sur 12 ») et compteur « Tous 12 » retirés. Le bouton « Établir et envoyer le devis » est remplacé par ces actions : aucun outil de création de devis n'existe |
| `admin/projets.html` | ✅ migrée le 4 décembre 2026 | Caractérisation validée avant migration (`qa/projets.characterization.mjs`). Kanban à 4 colonnes (Scripting, Tournage, Montage, Terminé), défilant au clavier sur mobile, et vue Liste générés **depuis une seule source de données** (`assets/js/admin-projets.js`) : la liste affiche désormais les 8 projets (l'ancienne n'en montrait que 5), échéances inconnues « Non définie ». **Défaut corrigé** : sur grand écran, l'ancienne vue Liste s'affichait par-dessus le kanban au lieu de le remplacer. Recherche reliée sur les deux vues, compteurs par colonne, choix de vue mémorisé, progression en `progressbar` accessible. Boutons inertes « Nouveau projet » et « Ajouter une carte » retirés (aucune fonction de création) |
| `admin/temoignages-*.html` | ✅ migrées le 4 décembre 2026 | Caractérisation des deux pages validée avant migration (`qa/temoignages.characterization.mjs` : liste, filtres, recherche, bascule de statut, modification, suppression, ajout, champs obligatoires). Nouveau module **`assets/js/admin-data.js`** : mêmes données par défaut et mêmes clés que `admin-common.js` (données partagées avec les pages vidéos non migrées), initialisées au chargement comme avant. **Faille corrigée** : l'ancienne liste insérait nom et message en `innerHTML` (un témoignage contenant du code était exécuté) ; tout passe désormais par `textContent`. **Défaut corrigé** : tri des identifiants comme du texte, un nouveau témoignage n'arrivait pas en tête. Ajout validé (`forms.js`) avec notification sur la liste, modification en tiroir `<dialog>` validé, suppression confirmée avec le nom du client, bascule du statut qui garde le focus, compteurs par statut, état vide, cartes sur mobile (`assets/js/admin-temoignages.js`) |
| `admin/videos-*.html` | ✅ migrées le 4 décembre 2026 | Caractérisation validée avant migration (`qa/videos.characterization.mjs`). **Défaut majeur corrigé : l'ajout de vidéo n'a jamais fonctionné** (le code lisait une case `#featured` absente de la page et plantait à l'enregistrement). Mêmes failles que les témoignages corrigées (`innerHTML`, tri des identifiants). Lien YouTube/Vimeo validé par `forms.js` (attribut `pattern`), aperçu dans un **cadre réservé** (son apparition décalait la case et le bouton d'envoi sous le pointeur), image de plus de 5 Mo refusée avec un message précis, **stockage plein signalé** au lieu d'un échec silencieux, lecture via `video.js` (youtube-nocookie), étoile de mise en avant au clavier avec état annoncé, modification en tiroir validé, suppression confirmée (`assets/js/admin-videos.js`) |

Tests : `qa/admin.test.mjs` (`npm run test:admin`), intégré à `npm run check`. Correctifs transverses : badges à largeur naturelle dans les tableaux empilés ; `content-diff` compare les liens résolus.

### Phase 6 — terminée le 4 décembre 2026

**Nettoyage**
- Supprimés : `admin/assets/` (dont `admin-common.js`, ancien logo et favicon), `assets/logo.PNG`, `assets/favicon.PNG`, `assets/chatbot.png`, `assets/vendor/lucide-1.87.0.min.js` (512 Ko). Paquet `lucide` désinstallé ; `tools/icons.mjs` ne recopie plus de script.
- Conservées : les variantes du logo (verticale, monochrome, orange) du kit de marque, même si aucune page ne les utilise encore.
- Ajouté : `frontend/manifest.webmanifest` (icônes 192 et 512 px), référencé par toutes les pages.

**Performance** : police de secours ajustée aux mesures de Gotham (`"Gotham fallback"` : Arial à 110,7 % / 105,3 % en gras, hauteurs de ligne alignées). Le décalage de mise en page au chargement de la page Offres passe de 0,115 à 0.

**Accessibilité (refonte et zoom)** : à 320 px de large, les boutons du bandeau final et le formulaire de devis débordaient, ainsi que l'en-tête des pages de connexion. Corrigé : un bouton n'est jamais plus large que son conteneur et passe à la ligne sous 400 px ; les champs (dont les listes déroulantes, qui prenaient la largeur de leur plus longue option) peuvent rétrécir ; le libellé « Retour à l'accueil » est réservé aux lecteurs d'écran sous 640 px.

**Résultats de la QA finale**

| Contrôle | Outil | Résultat |
|---|---|---|
| Lighthouse mobile (4G lente simulée), 7 pages publiques | `npm run lighthouse` | Performance 99 à 100, Accessibilité 100, Bonnes pratiques 100, SEO 100 (63 sur connexion et inscription, volontairement non indexées). LCP 1,2 s, CLS 0 |
| axe-core WCAG 2.2 AA, 19 pages × 2 thèmes × 2 tailles | `npm run a11y` | 0 violation |
| Contrastes des tokens (clair et sombre) | `npm run contrast` | Tous conformes |
| Tests fonctionnels (composants, layouts, pages, admin) | `npm run test:*` | 112 tests réussis, dont 32 tests de caractérisation de l'existant |
| Chromium et WebKit (Safari), 15 pages à 1280 et 375 px | `npm run test:final` | Sans erreur ni débordement, bascule de thème fonctionnelle |
| Firefox | `npm run test:final` | **Non testé** : le navigateur ne démarre pas sur ce poste (« spawn UNKNOWN », exécutable vraisemblablement bloqué). À vérifier à la main |
| Refonte à 320 et 640 px (zoom 400 % et 200 %), WCAG 1.4.10 | `npm run test:final` | Conforme après correctifs |
| Espacement de texte augmenté, WCAG 1.4.12 | `npm run test:final` | Conforme après correctifs |
| Contraste élevé de Windows | `npm run test:final` | Focus visible, aucune erreur |
| Sans JavaScript | `npm run test:final` | Pages publiques lisibles et navigables |
| Métadonnées | `npm run test:final` | lang, titres uniques, descriptions, un seul h1, manifeste |

`npm run check` enchaîne désormais l'ensemble de ces contrôles, sauf Lighthouse (lancé séparément, plus long).

**Hors de portée des tests automatisés, à faire par une personne**
- Lecteurs d'écran réels (NVDA sur Windows, TalkBack sur Android) sur le parcours de devis et l'admin.
- Firefox, et un vrai téléphone Android d'entrée de gamme sur réseau mobile.

**Décisions et contenus en attente (récapitulatif)**
1. **Licence web Gotham** à confirmer avant toute mise en ligne (fichiers exclus de git ; la copie fournie a de plus un glyphe défectueux).
2. **`netlify.toml`** supprimé dans le commit `b75519d` : à rétablir si le site est déployé sur Netlify (dossier publié `frontend/`, redirection `/admin`).
3. **Authentification réelle de l'admin** : la connexion actuelle est une démonstration sans vérification.
4. **Serveur de réception** des devis et des comptes clients (`data-endpoint`), et rôle de l'espace client.
5. **Contenus** : vraies vidéos et miniatures, logos clients, adresse e-mail professionnelle, pages légales (conditions d'utilisation, confidentialité).
6. **Incohérences de contenu** à arbitrer (Pack Découverte, prix de la formation, pack mis en avant).
7. **Adresse du site** : nécessaire pour rendre absolues les images de partage (`og:image`) et ajouter les liens canoniques.
8. Les pages de référence (`styleguide*.html`, `gabarit.html`, `admin/gabarit.html`) sont publiées mais non indexées ; à retirer du déploiement si souhaité.

### Mise à jour de la police Gotham — 4 décembre 2026

Nouveaux fichiers fournis dans `police-gotham/` (HTF Gotham 001.000, TTF/OTF de bureau), convertis en WOFF2 pour les 4 graisses utilisées (71 Ko au lieu de 129 Ko) :
- **espace insécable correcte** (0,3 em) : le contournement `unicode-range` des anciens fichiers est retiré ;
- **métriques verticales réparées** : la table `hhea` des TTF valait zéro (lue par macOS et iOS, le texte y aurait été mal placé) ; reprise des valeurs Windows, comme le fait l'OTF de la même famille ;
- **caractère € absent** de cette version : il est pris automatiquement dans Montserrat (page Offres, données de l'admin) ;
- police de secours recalculée (hauteurs 81,9 / 14,7 % et 88,5 / 16,4 % en gras) : CLS toujours à 0, Lighthouse 100 partout.

Le dossier ne contient toujours **aucun fichier de licence** : les fichiers restent exclus de git. Sans eux, le site déployé s'affiche en Montserrat.
