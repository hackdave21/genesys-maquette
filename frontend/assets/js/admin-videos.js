/* ==========================================================================
   GENESYS — administration : vidéos (ajout et liste)
   Données : GenesysData (admin-data.js), clé « genesys_videos ».
   - Ajout : lien YouTube/Vimeo validé (forms.js, attribut pattern) avec aperçu,
     mise en avant, miniature importée ou suggérée selon la catégorie.
     L'ancienne page plantait à l'enregistrement (case #featured absente) :
     aucune vidéo ne pouvait être ajoutée.
   - Liste : filtres et recherche, lecture (video.js), mise en avant,
     modification en tiroir, suppression confirmée.
   Textes insérés avec textContent (l'ancienne liste utilisait innerHTML).
   ========================================================================== */
(function () {
  'use strict';

  var data = window.GenesysData;
  var FLASH_KEY = 'genesys_flash';
  var MAX_SIZE = 5 * 1024 * 1024;
  var SUGGESTED = {
    'Publicité': 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=600&auto=format&fit=crop',
    'Événement': 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=600&auto=format&fit=crop',
    Reels: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop',
    Corporate: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=600&auto=format&fit=crop',
  };

  function embedUrl(url) {
    var yt = (url || '').match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
    if (yt) return 'https://www.youtube-nocookie.com/embed/' + yt[1];
    var vimeo = (url || '').match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)([0-9]+)/i);
    if (vimeo) return 'https://player.vimeo.com/video/' + vimeo[1];
    return null;
  }

  function save(list) {
    try {
      data.save('videos', list);
      return true;
    } catch (e) {
      window.GenesysUI.toast('Enregistrement impossible : l’image est trop lourde pour le stockage du navigateur. Choisissez une image plus légère, ou gardez la miniature proposée.', { type: 'error', duration: 0 });
      return false;
    }
  }

  /* --- Page d'ajout -------------------------------------------------------- */
  var addForm = document.getElementById('form-video');
  if (addForm) {
    var category = document.getElementById('category');
    var urlInput = document.getElementById('url');
    var preview = document.querySelector('[data-video-preview]');
    var thumbPreview = document.getElementById('thumb-preview');
    var fileInput = document.getElementById('thumbnail');
    var fileError = document.getElementById('thumbnail-error');
    var uploaded = '';

    function refreshThumb() {
      thumbPreview.src = uploaded || SUGGESTED[category.value] || SUGGESTED['Publicité'];
    }
    category.addEventListener('change', refreshThumb);
    refreshThumb();

    // Aperçu chargé seulement quand le lien est reconnu (et qu'il a changé)
    var lastEmbed = '';
    function refreshPreview() {
      var src = embedUrl(urlInput.value.trim());
      if (src === lastEmbed) return;
      lastEmbed = src || '';
      var placeholder = preview.querySelector('[data-preview-empty]');
      var oldFrame = preview.querySelector('iframe');
      if (oldFrame) oldFrame.remove();
      placeholder.hidden = !!src;
      if (!src) return;
      var frame = document.createElement('iframe');
      frame.src = src;
      frame.title = 'Aperçu de la vidéo';
      frame.loading = 'lazy';
      frame.allow = 'fullscreen; picture-in-picture';
      preview.appendChild(frame);
    }
    // Mise à jour pendant la saisie (délai court), pas à la sortie du champ : l'aperçu
    // apparaissant au moment du clic décalait la case et le bouton d'envoi sous le pointeur.
    var timer;
    urlInput.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(refreshPreview, 400);
    });
    urlInput.addEventListener('change', function () {
      clearTimeout(timer);
      refreshPreview();
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files[0];
      fileError.hidden = true;
      fileInput.removeAttribute('aria-invalid');
      if (!file) { uploaded = ''; refreshThumb(); return; }
      if (file.size > MAX_SIZE) {
        fileError.textContent = 'Cette image fait ' + (file.size / 1048576).toFixed(1).replace('.', ',') + ' Mo : la limite est de 5 Mo.';
        fileError.hidden = false;
        fileInput.setAttribute('aria-invalid', 'true');
        fileInput.setAttribute('aria-describedby', 'thumbnail-hint thumbnail-error');
        fileInput.value = '';
        uploaded = '';
        refreshThumb();
        return;
      }
      var reader = new FileReader();
      reader.onload = function () { uploaded = reader.result; refreshThumb(); };
      reader.readAsDataURL(file);
    });

    addForm.addEventListener('genesys:submit', function (e) {
      e.preventDefault();
      var d = e.detail.data;
      var list = data.list('videos');
      list.push({
        id: data.newId(),
        title: d.get('title').trim(),
        category: d.get('category'),
        desc: d.get('desc').trim(),
        url: d.get('url').trim(),
        thumbnail: uploaded || SUGGESTED[d.get('category')] || SUGGESTED['Publicité'],
        status: d.get('status'),
        featured: document.getElementById('featured').checked,
        date: new Date().toISOString().slice(0, 10),
      });
      if (!save(list)) return;
      try { sessionStorage.setItem(FLASH_KEY, 'Vidéo ajoutée : ' + d.get('title').trim() + '.'); } catch (err) { /* indisponible */ }
      window.location.href = 'videos-liste.html';
    });
    return;
  }

  /* --- Page liste ---------------------------------------------------------- */
  var grid = document.getElementById('videos-grid');
  if (!grid) return;
  var filters = document.querySelector('[data-videos-filters]');
  var search = document.getElementById('search-input');
  var counter = document.querySelector('[data-videos-count]');
  var empty = document.querySelector('[data-videos-empty]');
  var drawer = document.getElementById('edit-drawer');
  var editForm = document.getElementById('form-edit');
  var deleteModal = document.getElementById('delete-modal');
  var state = { category: 'all' };
  var pendingDelete = null;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(name) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '../assets/icons/sprite.svg#' + name);
    svg.appendChild(use);
    return svg;
  }
  function actionButton(action, iconName, label, id) {
    var b = el('button', 'btn btn-icon btn-ghost btn-sm');
    b.type = 'button';
    b.dataset.action = action;
    b.dataset.id = id;
    b.setAttribute('aria-label', label);
    b.title = label;
    b.appendChild(icon(iconName));
    return b;
  }

  function render() {
    var list = data.list('videos');
    var q = search.value.trim().toLowerCase();
    filters.querySelectorAll('.chip').forEach(function (c) {
      var v = c.dataset.value;
      var n = v === 'all' ? list.length : list.filter(function (x) { return x.category === v; }).length;
      c.querySelector('[data-count]').textContent = '(' + n + ')';
    });

    var shown = list.filter(function (v) {
      var okCat = state.category === 'all' || v.category === state.category;
      var okQuery = !q || (v.title + ' ' + (v.desc || '')).toLowerCase().indexOf(q) > -1;
      return okCat && okQuery;
    }).sort(data.byNewest);

    grid.replaceChildren();
    shown.forEach(function (v) {
      var li = el('li');
      var card = el('article', 'card video-card h-full');

      var media = el('div', 'media');
      var img = el('img');
      img.src = v.thumbnail || SUGGESTED[v.category] || '';
      img.alt = '';
      img.loading = 'lazy';
      media.appendChild(img);
      media.appendChild(el('span', 'badge media-tag', v.category));
      if (embedUrl(v.url)) {
        var play = el('button', 'play-button');
        play.type = 'button';
        play.dataset.action = 'play';
        play.dataset.video = v.url;           // lecture par video.js (modale)
        play.dataset.videoTitle = v.title;
        play.setAttribute('aria-label', 'Lire la vidéo « ' + v.title + ' »');
        play.appendChild(icon('play'));
        media.appendChild(play);
      }

      var body = el('div', 'card-body');
      var head = el('div', 'flex items-start justify-between gap-2');
      head.appendChild(el('h3', 'card-title text-body', v.title));
      var star = actionButton('feature', 'star', (v.featured ? 'Retirer de la mise en avant : ' : 'Mettre en avant : ') + v.title, v.id);
      star.classList.add('feature-toggle');
      star.setAttribute('aria-pressed', String(!!v.featured));
      head.appendChild(star);

      var desc = el('p', 'line-clamp-2 text-small text-secondary', v.desc || 'Pas de description.');

      var foot = el('div', 'card-footer flex items-center justify-between gap-2 border-t border-default');
      var badges = el('div', 'badge-row');
      badges.appendChild(el('span', 'badge ' + (v.status === 'visible' ? 'badge-success' : ''), v.status === 'visible' ? 'Visible' : 'Archivée'));
      if (v.featured) badges.appendChild(el('span', 'badge badge-highlight', 'En avant'));
      var actions = el('div', 'flex gap-1');
      actions.append(
        actionButton('edit', 'pencil', 'Modifier la vidéo « ' + v.title + ' »', v.id),
        actionButton('delete', 'trash-2', 'Supprimer la vidéo « ' + v.title + ' »', v.id)
      );
      foot.append(badges, actions);

      body.append(head, desc, foot);
      card.append(media, body);
      li.appendChild(card);
      grid.appendChild(li);
    });

    counter.textContent = shown.length === list.length
      ? list.length + (list.length > 1 ? ' vidéos' : ' vidéo')
      : shown.length + ' sur ' + list.length + ' vidéos';
    grid.hidden = shown.length === 0;
    empty.hidden = shown.length > 0;
  }

  function find(id) {
    var list = data.list('videos');
    return { list: list, index: list.findIndex(function (v) { return v.id === id; }) };
  }

  filters.addEventListener('genesys:chipchange', function (e) {
    state.category = e.detail.value;
    render();
  });
  search.addEventListener('input', render);

  grid.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn || btn.dataset.action === 'play') return;   // lecture gérée par video.js
    var found = find(btn.dataset.id);
    if (found.index < 0) return;
    var v = found.list[found.index];

    if (btn.dataset.action === 'feature') {
      v.featured = !v.featured;
      if (!save(found.list)) return;
      render();
      window.GenesysUI.toast(v.featured ? '« ' + v.title + ' » est mise en avant sur la page d’accueil.' : '« ' + v.title + ' » n’est plus mise en avant.', { type: 'success' });
      var again = grid.querySelector('[data-action="feature"][data-id="' + CSS.escape(v.id) + '"]');
      if (again) again.focus();
    }

    if (btn.dataset.action === 'edit') {
      document.getElementById('edit-id').value = v.id;
      document.getElementById('edit-title').value = v.title;
      document.getElementById('edit-category').value = v.category;
      document.getElementById('edit-status').value = v.status;
      document.getElementById('edit-desc').value = v.desc || '';
      document.getElementById('edit-url').value = v.url;
      document.getElementById('edit-thumbnail').value = v.thumbnail || '';
      document.getElementById('edit-featured').checked = !!v.featured;
      drawer.showModal();
    }

    if (btn.dataset.action === 'delete') {
      pendingDelete = v.id;
      document.getElementById('delete-title').textContent = 'Supprimer « ' + v.title + ' » ?';
      deleteModal.returnValue = '';
      deleteModal.showModal();
    }
  });

  editForm.addEventListener('genesys:submit', function (e) {
    e.preventDefault();
    var d = e.detail.data;
    var found = find(document.getElementById('edit-id').value);
    if (found.index < 0) return;
    var v = found.list[found.index];
    v.title = d.get('title').trim();
    v.category = d.get('category');
    v.status = d.get('status');
    v.desc = d.get('desc').trim();
    v.url = d.get('url').trim();
    v.thumbnail = d.get('thumbnail').trim();
    v.featured = document.getElementById('edit-featured').checked;
    if (!save(found.list)) return;
    drawer.close();
    render();
    window.GenesysUI.toast('Vidéo « ' + v.title + ' » mise à jour.', { type: 'success' });
  });

  deleteModal.addEventListener('close', function () {
    if (deleteModal.returnValue !== 'confirmer' || !pendingDelete) { pendingDelete = null; return; }
    var found = find(pendingDelete);
    pendingDelete = null;
    if (found.index < 0) return;
    var removed = found.list.splice(found.index, 1)[0];
    if (!save(found.list)) return;
    render();
    window.GenesysUI.toast('Vidéo « ' + removed.title + ' » supprimée.', { type: 'success' });
    search.focus();
  });

  render();
  var msg;
  try { msg = sessionStorage.getItem(FLASH_KEY); sessionStorage.removeItem(FLASH_KEY); } catch (err) { msg = null; }
  if (msg) window.GenesysUI.toast(msg, { type: 'success' });
})();
