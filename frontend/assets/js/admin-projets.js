/* ==========================================================================
   GENESYS — administration : projets (admin/projets.html)
   Une seule source de données pour les deux vues (kanban et liste), ce qui
   supprime l'ancienne incohérence (la liste n'affichait que 5 projets sur 8).
   - Recherche par nom ou type, appliquée aux deux vues.
   - Choix de la vue mémorisé dans le navigateur.
   ========================================================================== */
(function () {
  'use strict';

  var ICONS = '../assets/icons/sprite.svg#';
  var STAGES = [
    { id: 'scripting', label: 'Scripting', icon: 'file-text' },
    { id: 'tournage', label: 'Tournage', icon: 'video' },
    { id: 'montage', label: 'Montage', icon: 'clapperboard' },
    { id: 'termine', label: 'Terminé', icon: 'circle-check' },
  ];
  var PRIORITIES = {
    urgent: ['Urgent', 'badge-danger'],
    moyen: ['Moyen', 'badge-warning'],
    bas: ['Bas', 'badge-info'],
    livre: ['Livré', 'badge-success'],
  };
  var PROJECTS = [
    { name: 'Spot Ecobank Togo', type: 'Spot publicitaire', stage: 'scripting', progress: 20, priority: 'urgent', team: ['TA', 'AK'], deadline: '10 juin 2026' },
    { name: 'Reels Le Belvédère', type: 'Reels', stage: 'scripting', progress: 10, priority: 'moyen', team: ['TA'], deadline: '' },
    { name: 'Mariage Kokou & Afi', type: 'Événement', stage: 'tournage', progress: 50, priority: 'urgent', team: ['KD', 'EY'], deadline: '15 juin 2026' },
    { name: 'Spot Hôtel Sarakawa', type: 'Spot publicitaire', stage: 'tournage', progress: 40, priority: 'bas', team: ['TA', 'KD'], deadline: '28 juin 2026' },
    { name: 'Motion GIZ Togo', type: 'Motion design', stage: 'montage', progress: 80, priority: 'urgent', team: ['AK'], deadline: '12 juin 2026' },
    { name: 'Aftermovie Togo Fashion', type: 'Spot publicitaire', stage: 'montage', progress: 70, priority: 'moyen', team: ['AK', 'EY'], deadline: '' },
    { name: 'Reels Teranga Burger', type: 'Reels', stage: 'termine', progress: 100, priority: 'livre', team: ['TA'], deadline: '28 mai 2026' },
    { name: 'Spot Moov Africa', type: 'Spot publicitaire', stage: 'termine', progress: 100, priority: 'livre', team: ['TA', 'AK'], deadline: '' },
  ];
  var VIEW_KEY = 'genesys_projets_vue';

  var board = document.getElementById('kanban-view');
  var listView = document.getElementById('list-view');
  var tbody = document.querySelector('[data-projets-rows]');
  var search = document.querySelector('[data-projets-search]');
  var counter = document.querySelector('[data-projets-count]');
  var empty = document.querySelector('[data-projets-empty]');
  if (!board || !tbody) return;

  /* --- Petits constructeurs (textContent : pas d'injection HTML) -------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(name, className) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    if (className) svg.setAttribute('class', className);
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', ICONS + name);
    svg.appendChild(use);
    return svg;
  }
  function priority(p) {
    return el('span', 'badge ' + PRIORITIES[p.priority][1], PRIORITIES[p.priority][0]);
  }
  function team(p) {
    var wrap = el('span', 'avatar-stack');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', 'Équipe : ' + p.team.join(', '));
    p.team.forEach(function (initials) {
      var a = el('span', 'avatar avatar-sm', initials);
      a.setAttribute('aria-hidden', 'true');
      wrap.appendChild(a);
    });
    return wrap;
  }
  // compact : dans la liste, l'en-tête de colonne dit déjà « Progression »
  function progress(p, compact) {
    var wrap = el('div', 'grid gap-1.5');
    var head = el('div', 'flex justify-between text-small');
    head.append(el('span', compact ? 'sr-only' : 'text-secondary', 'Progression'), el('span', 'font-medium', p.progress + ' %'));
    var bar = el('div', 'progress' + (p.progress === 100 ? ' is-done' : ''));
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(p.progress));
    bar.setAttribute('aria-label', 'Progression de ' + p.name);
    var fill = el('span');
    fill.style.width = p.progress + '%';
    bar.appendChild(fill);
    wrap.append(head, bar);
    return wrap;
  }
  function deadline(p) {
    return p.deadline || 'Non définie';
  }

  /* --- Kanban ------------------------------------------------------------ */
  var columns = {};
  STAGES.forEach(function (stage) {
    var col = el('section', 'kanban-col');
    var title = el('h2', 'kanban-col-title');
    title.id = 'col-' + stage.id;
    title.append(icon(stage.icon), document.createTextNode(stage.label + ' '));
    var count = el('span', 'badge');
    title.appendChild(count);
    col.setAttribute('aria-labelledby', title.id);
    var list = el('ul', 'kanban-cards');
    list.setAttribute('role', 'list');
    var none = el('p', 'kanban-empty', 'Aucun projet');
    none.hidden = true;
    col.append(title, list, none);
    board.appendChild(col);
    columns[stage.id] = { list: list, count: count, none: none };
  });

  PROJECTS.forEach(function (p) {
    var li = el('li', 'card kanban-card' + (p.stage === 'termine' ? ' is-done' : ''));
    li.dataset.search = (p.name + ' ' + p.type).toLowerCase();
    var top = el('div', 'flex items-start justify-between gap-2');
    top.append(el('span', 'badge badge-brand', p.type), priority(p));
    var foot = el('div', 'flex items-center justify-between gap-2 text-small');
    var date = el('span', 'flex items-center gap-1.5 text-secondary');
    date.append(icon('calendar', 'size-4'), document.createTextNode(deadline(p)));
    foot.append(team(p), date);
    li.append(top, el('h3', 'kanban-card-title', p.name), progress(p), foot);
    columns[p.stage].list.appendChild(li);
  });

  /* --- Liste --------------------------------------------------------------- */
  var stageLabel = {};
  STAGES.forEach(function (s) { stageLabel[s.id] = s.label; });
  PROJECTS.forEach(function (p) {
    var tr = el('tr');
    tr.dataset.search = (p.name + ' ' + p.type).toLowerCase();
    var name = el('td');
    name.setAttribute('data-label', 'Projet');
    name.append(el('span', 'project-name block font-medium', p.name), el('span', 'block text-small text-secondary', p.type));
    var cells = [
      name,
      ['Étape', el('span', '', stageLabel[p.stage])],
      ['Progression', progress(p, true)],
      ['Équipe', team(p)],
      ['Priorité', priority(p)],
      ['Échéance', el('span', '', deadline(p))],
    ];
    cells.forEach(function (c) {
      if (c.nodeType) { tr.appendChild(c); return; }
      var td = el('td');
      td.setAttribute('data-label', c[0]);
      td.appendChild(c[1]);
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });

  /* --- Recherche ------------------------------------------------------------ */
  function apply() {
    var q = search.value.trim().toLowerCase();
    var shown = 0;
    Object.keys(columns).forEach(function (id) {
      var c = columns[id];
      var n = 0;
      Array.prototype.forEach.call(c.list.children, function (li) {
        var ok = !q || li.dataset.search.indexOf(q) > -1;
        li.hidden = !ok;
        if (ok) n++;
      });
      c.count.textContent = String(n);
      c.none.hidden = n > 0;
      shown += n;
    });
    Array.prototype.forEach.call(tbody.children, function (tr) {
      tr.hidden = !(!q || tr.dataset.search.indexOf(q) > -1);
    });
    counter.textContent = shown === PROJECTS.length
      ? PROJECTS.length + ' projets'
      : shown + (shown > 1 ? ' projets affichés' : ' projet affiché') + ' sur ' + PROJECTS.length;
    empty.hidden = shown > 0;
  }
  search.addEventListener('input', apply);
  document.querySelector('[data-projets-reset]').addEventListener('click', function () {
    search.value = '';
    apply();
    search.focus();
  });

  /* --- Bascule de vue ------------------------------------------------------- */
  function setView(view, persist) {
    var isList = view === 'list';
    board.hidden = isList;
    listView.hidden = !isList;
    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.view === view));
    });
    if (persist) {
      try { localStorage.setItem(VIEW_KEY, view); } catch (e) { /* stockage indisponible */ }
    }
  }
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () { setView(b.dataset.view, true); });
  });

  var savedView = 'kanban';
  try { savedView = localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'kanban'; } catch (e) { /* défaut */ }
  setView(savedView, false);
  apply();
})();
