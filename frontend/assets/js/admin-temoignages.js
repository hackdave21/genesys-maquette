/* ==========================================================================
   GENESYS — administration : témoignages (ajout et liste)
   Données : GenesysData (admin-data.js), clé « genesys_testimonials ».
   - Ajout : validation (forms.js), enregistrement, retour à la liste avec une
     notification (message transmis par sessionStorage).
   - Liste : filtres et recherche, bascule publié/brouillon, modification dans
     un tiroir, suppression après confirmation.
   Les textes saisis sont insérés avec textContent : un témoignage contenant du
   code n'est jamais exécuté (l'ancienne liste utilisait innerHTML).
   ========================================================================== */
(function () {
  'use strict';

  var FLASH_KEY = 'genesys_flash';
  var LABEL = { published: 'Publié', draft: 'Brouillon' };
  var data = window.GenesysData;

  function flash(message) {
    try { sessionStorage.setItem(FLASH_KEY, message); } catch (e) { /* indisponible */ }
  }
  function showFlash() {
    var msg;
    try { msg = sessionStorage.getItem(FLASH_KEY); sessionStorage.removeItem(FLASH_KEY); } catch (e) { msg = null; }
    if (msg) window.GenesysUI.toast(msg, { type: 'success' });
  }
  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  /* --- Page d'ajout -------------------------------------------------------- */
  var addForm = document.getElementById('form-testimonial');
  if (addForm) {
    addForm.addEventListener('genesys:submit', function (e) {
      e.preventDefault();
      var d = e.detail.data;
      var list = data.list('testimonials');
      list.push({
        id: data.newId(),
        name: d.get('name').trim(),
        company: d.get('company').trim() || 'Client',
        text: d.get('text').trim(),
        status: d.get('status'),
        date: today(),
      });
      data.save('testimonials', list);
      flash('Témoignage ajouté : ' + d.get('name').trim() + '.');
      window.location.href = 'temoignages-liste.html';
    });
    return;
  }

  /* --- Page liste ---------------------------------------------------------- */
  var tbody = document.getElementById('testimonials-table-body');
  if (!tbody) return;
  var filters = document.querySelector('[data-temoignages-filters]');
  var search = document.getElementById('search-input');
  var counter = document.querySelector('[data-temoignages-count]');
  var table = document.querySelector('[data-temoignages-table]');
  var empty = document.querySelector('[data-temoignages-empty]');
  var drawer = document.getElementById('edit-drawer');
  var editForm = document.getElementById('form-edit');
  var deleteModal = document.getElementById('delete-modal');
  var state = { status: 'all' };
  var pendingDelete = null;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function iconButton(action, iconName, label, id) {
    var b = el('button', 'btn btn-icon btn-ghost btn-sm');
    b.type = 'button';
    b.dataset.action = action;
    b.dataset.id = id;
    b.setAttribute('aria-label', label);
    b.title = label;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '../assets/icons/sprite.svg#' + iconName);
    svg.appendChild(use);
    b.appendChild(svg);
    return b;
  }

  function render() {
    var list = data.list('testimonials');
    var q = search.value.trim().toLowerCase();
    var counts = { all: list.length, published: 0, draft: 0 };
    list.forEach(function (t) { counts[t.status] = (counts[t.status] || 0) + 1; });
    filters.querySelectorAll('.chip').forEach(function (c) {
      c.querySelector('[data-count]').textContent = '(' + (counts[c.dataset.value] || 0) + ')';
    });

    var shown = list.filter(function (t) {
      var okStatus = state.status === 'all' || t.status === state.status;
      var okQuery = !q || (t.name + ' ' + (t.company || '')).toLowerCase().indexOf(q) > -1;
      return okStatus && okQuery;
    }).sort(data.byNewest);

    tbody.replaceChildren();
    shown.forEach(function (t) {
      var tr = el('tr');
      var client = el('td');
      client.setAttribute('data-label', 'Client');
      // Un seul bloc par cellule : en affichage empilé (mobile), la cellule est une grille à 2 colonnes
      var who = el('div');
      who.append(el('span', 'block font-medium', t.name), el('span', 'block text-small text-secondary', t.company || ''));
      client.appendChild(who);

      var quote = el('td');
      quote.setAttribute('data-label', 'Témoignage');
      quote.appendChild(el('p', 'line-clamp-2 max-w-[60ch] text-secondary', '« ' + t.text + ' »'));

      var status = el('td');
      status.setAttribute('data-label', 'Statut');
      var toggle = el('button', 'badge badge-toggle ' + (t.status === 'published' ? 'badge-success' : 'badge-warning'), LABEL[t.status] || t.status);
      toggle.type = 'button';
      toggle.dataset.action = 'toggle';
      toggle.dataset.id = t.id;
      toggle.setAttribute('aria-label', (LABEL[t.status] || t.status) + '. Passer en ' + (t.status === 'published' ? 'brouillon' : 'publié'));
      status.appendChild(toggle);

      var actions = el('td', 'whitespace-nowrap');
      actions.setAttribute('data-label', '');
      var group = el('div', 'flex gap-1');
      group.append(
        iconButton('edit', 'pencil', 'Modifier le témoignage de ' + t.name, t.id),
        iconButton('delete', 'trash-2', 'Supprimer le témoignage de ' + t.name, t.id)
      );
      actions.appendChild(group);
      tr.append(client, quote, status, actions);
      tbody.appendChild(tr);
    });

    counter.textContent = shown.length === list.length
      ? list.length + (list.length > 1 ? ' témoignages' : ' témoignage')
      : shown.length + ' sur ' + list.length + ' témoignages';
    table.hidden = shown.length === 0;
    empty.hidden = shown.length > 0;
  }

  function find(id) {
    var list = data.list('testimonials');
    return { list: list, index: list.findIndex(function (t) { return t.id === id; }) };
  }

  filters.addEventListener('genesys:chipchange', function (e) {
    state.status = e.detail.value;
    render();
  });
  search.addEventListener('input', render);

  tbody.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var found = find(btn.dataset.id);
    if (found.index < 0) return;
    var item = found.list[found.index];

    if (btn.dataset.action === 'toggle') {
      item.status = item.status === 'published' ? 'draft' : 'published';
      data.save('testimonials', found.list);
      render();
      window.GenesysUI.toast('Témoignage de ' + item.name + ' : ' + (item.status === 'published' ? 'publié' : 'passé en brouillon') + '.', { type: 'success' });
      // Garde le focus sur le bouton de la même ligne
      var again = tbody.querySelector('[data-action="toggle"][data-id="' + CSS.escape(item.id) + '"]');
      if (again) again.focus();
    }

    if (btn.dataset.action === 'edit') {
      document.getElementById('edit-id').value = item.id;
      document.getElementById('edit-name').value = item.name;
      document.getElementById('edit-company').value = item.company || '';
      document.getElementById('edit-text').value = item.text;
      document.getElementById('edit-status').value = item.status;
      drawer.showModal();
    }

    if (btn.dataset.action === 'delete') {
      pendingDelete = item.id;
      document.getElementById('delete-title').textContent = 'Supprimer le témoignage de ' + item.name + ' ?';
      deleteModal.returnValue = '';
      deleteModal.showModal();
    }
  });

  editForm.addEventListener('genesys:submit', function (e) {
    e.preventDefault();
    var d = e.detail.data;
    var found = find(document.getElementById('edit-id').value);
    if (found.index < 0) return;
    var item = found.list[found.index];
    item.name = d.get('name').trim();
    item.company = d.get('company').trim();
    item.text = d.get('text').trim();
    item.status = d.get('status');
    data.save('testimonials', found.list);
    drawer.close();
    render();
    window.GenesysUI.toast('Témoignage de ' + item.name + ' mis à jour.', { type: 'success' });
  });

  deleteModal.addEventListener('close', function () {
    if (deleteModal.returnValue !== 'confirmer' || !pendingDelete) { pendingDelete = null; return; }
    var found = find(pendingDelete);
    pendingDelete = null;
    if (found.index < 0) return;
    var removed = found.list.splice(found.index, 1)[0];
    data.save('testimonials', found.list);
    render();
    window.GenesysUI.toast('Témoignage de ' + removed.name + ' supprimé.', { type: 'success' });
    search.focus();
  });

  render();
  showFlash();
})();
