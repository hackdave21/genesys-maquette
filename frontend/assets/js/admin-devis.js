/* ==========================================================================
   GENESYS — administration : demandes de devis (admin/devis.html)
   - Filtres par statut (compteurs calculés) et recherche par client ou service.
   - Sélection d'une demande (clic sur la ligne, ou bouton au clavier) :
     détail en panneau sur grand écran, en tiroir sur les écrans plus petits.
   - Actions réelles : répondre par e-mail, écrire sur WhatsApp, changer le statut
     (enregistré dans le navigateur, comme les autres données de l'admin ;
     confirmation demandée avant de refuser).
   ========================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'genesys_devis_statuts';
  var LABELS = { Nouveau: 'Nouveau', 'Envoyé': 'Devis envoyé', 'Accepté': 'Accepté', 'Refusé': 'Refusé' };
  var BADGES = { Nouveau: 'badge-info', 'Envoyé': 'badge-warning', 'Accepté': 'badge-success', 'Refusé': 'badge-danger' };

  var tbody = document.querySelector('[data-devis-rows]');
  if (!tbody) return;
  var rows = Array.prototype.slice.call(tbody.querySelectorAll('.devis-row'));
  var filters = document.querySelector('[data-devis-filters]');
  var search = document.querySelector('[data-devis-search]');
  var counter = document.querySelector('[data-devis-count]');
  var empty = document.querySelector('[data-devis-empty]');
  var detail = document.getElementById('devis-detail');
  var slot = document.querySelector('[data-devis-detail-slot]');
  var drawer = document.getElementById('devis-drawer');
  var confirmDialog = document.getElementById('devis-confirm');
  var statusSelect = document.getElementById('det-status-select');
  var wide = window.matchMedia('(min-width: 1280px)');
  var state = { status: 'all', query: '' };
  var current = null;

  /* --- Statuts enregistrés ---------------------------------------------- */
  function saved() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { return {}; }
  }
  function save(name, status) {
    var all = saved();
    all[name] = status;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(all)); } catch (e) { /* stockage indisponible */ }
  }

  function badge(status) {
    var span = document.createElement('span');
    span.className = 'badge ' + (BADGES[status] || 'badge-info');
    span.textContent = LABELS[status] || status;
    return span;
  }

  function renderRowStatus(row) {
    var cell = row.querySelector('[data-status-cell]');
    cell.replaceChildren(badge(row.dataset.status));
  }

  /* --- Filtres et recherche --------------------------------------------- */
  function updateCounts() {
    filters.querySelectorAll('.chip').forEach(function (chip) {
      var v = chip.dataset.value;
      var n = v === 'all' ? rows.length : rows.filter(function (r) { return r.dataset.status === v; }).length;
      chip.querySelector('[data-count]').textContent = '(' + n + ')';
    });
  }

  function matches(row) {
    var okStatus = state.status === 'all' || row.dataset.status === state.status;
    var q = state.query;
    var okQuery = !q || (row.dataset.name + ' ' + row.dataset.company + ' ' + row.dataset.service).toLowerCase().indexOf(q) > -1;
    return okStatus && okQuery;
  }

  function apply() {
    var shown = 0;
    rows.forEach(function (row) {
      var ok = matches(row);
      row.hidden = !ok;
      if (ok) shown++;
    });
    counter.textContent = shown === rows.length
      ? rows.length + ' demandes'
      : shown + (shown > 1 ? ' demandes affichées' : ' demande affichée') + ' sur ' + rows.length;
    empty.hidden = shown > 0;
  }

  filters.addEventListener('genesys:chipchange', function (e) {
    state.status = e.detail.value;
    apply();
  });

  search.addEventListener('input', function () {
    state.query = search.value.trim().toLowerCase();
    apply();
  });

  document.querySelector('[data-devis-reset]').addEventListener('click', function () {
    state = { status: 'all', query: '' };
    search.value = '';
    filters.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.value === 'all')); });
    apply();
    search.focus();
  });

  /* --- Détail ------------------------------------------------------------ */
  function setText(id, value) {
    document.getElementById(id).textContent = value;
  }

  function fill(row) {
    var d = row.dataset;
    setText('det-title', d.name);
    setText('det-name', d.name);
    setText('det-company', d.company || 'Non spécifié');
    setText('det-email', d.email);
    setText('det-phone', d.phone || 'Non spécifié');
    setText('det-type', d.service);
    setText('det-budget', d.budget);
    setText('det-msg', d.message);
    setText('det-date', 'Reçue le ' + d.date);
    document.getElementById('det-status').replaceChildren(badge(d.status));
    statusSelect.value = d.status;

    document.getElementById('det-email-link').href = 'mailto:' + d.email +
      '?subject=' + encodeURIComponent('Votre demande de devis : ' + d.service) +
      '&body=' + encodeURIComponent('Bonjour,\n\nMerci pour votre demande concernant « ' + d.service + ' ».\n\n');
    var wa = document.getElementById('det-whatsapp');
    var digits = (d.phone || '').replace(/\D/g, '');
    wa.hidden = !digits;
    if (digits) wa.href = 'https://wa.me/' + digits;
  }

  function placeDetail() {
    if (wide.matches) {
      if (drawer.open) drawer.close();
      if (detail.parentElement !== slot) slot.appendChild(detail);
    } else if (detail.parentElement !== drawer) {
      drawer.appendChild(detail);
    }
  }

  function select(row, open) {
    rows.forEach(function (r) { r.removeAttribute('aria-current'); });
    row.setAttribute('aria-current', 'true');
    current = row;
    fill(row);
    if (!open) return;
    placeDetail();
    if (wide.matches) detail.focus({ preventScroll: true });   // déjà visible : pas de défilement
    else if (!drawer.open) drawer.showModal();
  }

  tbody.addEventListener('click', function (e) {
    var row = e.target.closest('.devis-row');
    if (row) select(row, true);
  });

  wide.addEventListener('change', function () {
    placeDetail();
    if (wide.matches && !current) select(rows[0], false);
  });

  /* --- Changement de statut ---------------------------------------------- */
  function setStatus(status) {
    current.dataset.status = status;
    renderRowStatus(current);
    document.getElementById('det-status').replaceChildren(badge(status));
    save(current.dataset.name, status);
    updateCounts();
    apply();
    window.GenesysUI.toast('Statut mis à jour : ' + LABELS[status] + '.', { type: 'success' });
  }

  statusSelect.addEventListener('change', function () {
    var next = statusSelect.value;
    if (next !== 'Refusé') { setStatus(next); return; }
    confirmDialog.returnValue = '';
    confirmDialog.showModal();
  });

  confirmDialog.addEventListener('close', function () {
    if (confirmDialog.returnValue === 'confirmer') setStatus('Refusé');
    else statusSelect.value = current.dataset.status;   // annulation : valeur précédente
  });

  /* --- Initialisation ---------------------------------------------------- */
  var stored = saved();
  rows.forEach(function (row) {
    if (stored[row.dataset.name] && LABELS[stored[row.dataset.name]]) row.dataset.status = stored[row.dataset.name];
    renderRowStatus(row);
  });
  updateCounts();
  apply();
  placeDetail();
  // Présélection seulement quand le panneau de détail est visible (grand écran)
  if (wide.matches) select(rows[0], false);
})();
