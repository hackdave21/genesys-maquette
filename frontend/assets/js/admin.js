/* ==========================================================================
   GENESYS — structure de l'administration
   - Sur mobile, la navigation de la barre latérale est recopiée dans le tiroir
     #admin-menu (identifiants suffixés pour rester uniques).
   - Le tiroir se ferme après un clic sur un lien et au passage en affichage large.
   Les sous-menus utilisent data-disclosure (ui.js).
   ========================================================================== */
(function () {
  'use strict';

  var source = document.querySelector('.admin-sidebar');
  var dialog = document.getElementById('admin-menu');
  var slot = dialog && dialog.querySelector('[data-admin-nav-mobile]');
  if (!source || !slot) return;

  var nav = source.querySelector('.admin-nav').cloneNode(true);
  var footer = source.querySelector('.admin-nav-footer');
  if (footer) nav.appendChild(footer.cloneNode(true));
  nav.setAttribute('aria-label', 'Administration (menu mobile)');

  nav.querySelectorAll('[id]').forEach(function (el) { el.id += '-mobile'; });
  nav.querySelectorAll('[aria-controls]').forEach(function (el) {
    el.setAttribute('aria-controls', el.getAttribute('aria-controls') + '-mobile');
  });
  slot.replaceWith(nav);

  dialog.addEventListener('click', function (e) {
    if (e.target.closest('a[href]')) dialog.close();
  });

  window.matchMedia('(min-width: 1024px)').addEventListener('change', function (e) {
    if (e.matches && dialog.open) dialog.close();
  });
})();
