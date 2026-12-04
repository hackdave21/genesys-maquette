/* ==========================================================================
   GENESYS — gestion du thème clair / sombre
   --------------------------------------------------------------------------
   1. Dans le <head> de chaque page, AVANT la feuille de style, ce script
      en ligne fixe le thème sans flash (ne pas le déplacer dans ce fichier) :

   <script>(function(){var d=document.documentElement,t;try{t=localStorage.getItem('theme')}catch(e){}if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.dataset.theme=t})()</script>

   2. En fin de <body> : <script src="assets/js/theme.js" defer></script>

   3. Bouton de bascule (n'importe où dans la page) :
      <button type="button" data-theme-toggle>…</button>
      Le script gère aria-pressed et le libellé accessible.

   Règle : sans choix explicite, le site suit le réglage du système.
   Clé de stockage : "theme" (identique à l'ancien site, pour garder le choix).
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var STORAGE_KEY = 'theme';
  var THEME_COLORS = { light: '#FBF8F4', dark: '#0B1F33' };
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  function storedTheme() {
    try {
      var t = localStorage.getItem(STORAGE_KEY);
      return t === 'light' || t === 'dark' ? t : null;
    } catch (e) {
      return null;
    }
  }

  function currentTheme() {
    return root.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function syncUi(theme) {
    // Le <head> déclare une couleur par préférence système ; une fois le thème connu,
    // une seule balise sans condition suffit (sinon un choix manuel serait ignoré).
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    var meta = metas[0];
    for (var i = 1; i < metas.length; i++) metas[i].remove();
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.removeAttribute('media');
    meta.content = THEME_COLORS[theme];

    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      var isDark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Activer le thème clair' : 'Activer le thème sombre');
      btn.setAttribute('title', isDark ? 'Thème clair' : 'Thème sombre');
    });
  }

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch (e) {
        /* stockage indisponible (navigation privée) : le choix vaut pour la page */
      }
    }
    syncUi(theme);
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
  }

  // Le script en ligne a déjà fixé data-theme ; filet de sécurité s'il manque
  if (root.dataset.theme !== 'light' && root.dataset.theme !== 'dark') {
    root.dataset.theme = storedTheme() || (systemDark.matches ? 'dark' : 'light');
  }
  syncUi(currentTheme());

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-theme-toggle]');
    if (!btn) return;
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
  });

  // Suivre le système tant que l'utilisateur n'a pas fait de choix
  systemDark.addEventListener('change', function (event) {
    if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light', false);
  });

  window.GenesysTheme = { get: currentTheme, set: function (t) { applyTheme(t, true); } };
})();
