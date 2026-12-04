/* ==========================================================================
   GENESYS — filtres de la page Réalisations
   - Compte les projets de chaque catégorie (plus de compteur écrit à la main).
   - Filtre la grille et annonce le nombre de résultats (aria-live).
   - Mémorise le filtre dans l'adresse : portfolio.html?categorie=reels
   - Affiche un état vide si une catégorie ne contient aucun projet.
   Les pastilles utilisent data-chip-group (ui.js : aria-pressed + événement).
   ========================================================================== */
(function () {
  'use strict';

  var filters = document.querySelector('[data-portfolio-filters]');
  var grid = document.querySelector('[data-portfolio-grid]');
  if (!filters || !grid) return;

  var items = Array.prototype.slice.call(grid.children);
  var counter = document.querySelector('[data-portfolio-count]');
  var empty = document.querySelector('[data-portfolio-empty]');

  function countFor(value) {
    return value === 'all' ? items.length : items.filter(function (li) { return li.dataset.category === value; }).length;
  }

  function label(n) {
    return n === 0 ? 'Aucune réalisation' : n === 1 ? '1 réalisation' : n + ' réalisations';
  }

  // Compteurs des pastilles
  filters.querySelectorAll('.chip').forEach(function (chip) {
    var span = chip.querySelector('[data-count]');
    if (span) span.textContent = '(' + countFor(chip.dataset.value) + ')';
  });

  function apply(value, updateUrl) {
    var shown = 0;
    items.forEach(function (li) {
      var visible = value === 'all' || li.dataset.category === value;
      li.hidden = !visible;
      if (visible) shown++;
    });
    if (counter) counter.textContent = label(shown) + (value === 'all' ? '' : ' dans cette catégorie');
    if (empty) empty.hidden = shown > 0;
    filters.querySelectorAll('.chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c.dataset.value === value));
    });
    if (updateUrl) {
      var url = new URL(window.location.href);
      if (value === 'all') url.searchParams.delete('categorie');
      else url.searchParams.set('categorie', value);
      window.history.replaceState(null, '', url);
    }
  }

  filters.addEventListener('genesys:chipchange', function (e) {
    apply(e.detail.value, true);
  });

  var reset = document.querySelector('[data-portfolio-reset]');
  if (reset) reset.addEventListener('click', function () {
    apply('all', true);
    filters.querySelector('[data-value="all"]').focus();
  });

  // Filtre initial depuis l'adresse
  var initial = new URLSearchParams(window.location.search).get('categorie');
  var known = initial && filters.querySelector('.chip[data-value="' + CSS.escape(initial) + '"]');
  apply(known ? initial : 'all', false);
})();
