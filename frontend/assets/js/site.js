/* ==========================================================================
   GENESYS — comportements du site public (en-tête, menu mobile)
   L'ouverture / fermeture du menu et la touche Échap sont gérées par ui.js
   (data-disclosure). Ce fichier ajoute :
   - le focus sur le premier lien à l'ouverture ;
   - la fermeture après un clic sur un lien et au passage en affichage large.
   ========================================================================== */
(function () {
  'use strict';

  var toggle = document.querySelector('.menu-toggle[aria-controls="site-menu"]');
  var menu = document.getElementById('site-menu');
  if (!toggle || !menu) return;

  function close() {
    if (toggle.getAttribute('aria-expanded') === 'true') window.GenesysUI.setExpanded(toggle, false);
  }

  document.addEventListener('genesys:disclosure', function (e) {
    if (e.detail.target !== menu) return;
    toggle.setAttribute('aria-label', e.detail.open ? 'Fermer le menu' : 'Menu');
    if (e.detail.open) {
      var first = menu.querySelector('a');
      if (first) first.focus();
    }
  });

  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) close();
  });

  window.matchMedia('(min-width: 1024px)').addEventListener('change', function (e) {
    if (e.matches) close();
  });
})();
