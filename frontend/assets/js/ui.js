/* ==========================================================================
   GENESYS — interactions d'interface partagées
   --------------------------------------------------------------------------
   Modale / tiroir (élément <dialog>) :
     <button type="button" data-dialog-open="id-du-dialog">Ouvrir</button>
     <dialog id="id-du-dialog" class="modal" aria-labelledby="…"> … <button data-dialog-close>…</button></dialog>
     Clic sur le fond = fermeture. Échap et focus : gérés nativement.

   Notifications :
     GenesysUI.toast('Vidéo publiée.', { type: 'success' })   // success | error | warning | info

   Ouverture / fermeture d'un bloc (menu mobile, accordéon) :
     <button type="button" aria-expanded="false" aria-controls="menu" data-disclosure>Menu</button>
     <div id="menu" hidden>…</div>        Échap referme et rend le focus au bouton.

   Onglets accessibles : <div class="tabs" role="tablist"> <button role="tab" aria-controls="panneau">…
     Flèches gauche/droite, Début, Fin.

   Pastilles à sélection unique : <div data-chip-group> <button class="chip" aria-pressed="true">…
     Déclenche l'événement "genesys:chipchange" (detail.value = data-value du bouton).
   ========================================================================== */
(function () {
  'use strict';

  var ICONS = {
    success: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    error: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>'
  };

  function svg(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
  }

  /* --- Dialogues -------------------------------------------------------- */
  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-dialog-open]');
    if (opener) {
      var dialog = document.getElementById(opener.dataset.dialogOpen);
      if (dialog && !dialog.open) dialog.showModal();
      return;
    }
    var closer = e.target.closest('[data-dialog-close]');
    if (closer) {
      var parent = closer.closest('dialog');
      if (parent) parent.close(closer.value || '');
      return;
    }
    // Clic sur le fond (la cible est le <dialog> lui-même, hors contenu)
    if (e.target.tagName === 'DIALOG' && e.target.open && !e.target.hasAttribute('data-dialog-static')) {
      var rect = e.target.getBoundingClientRect();
      var inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!inside) e.target.close();
    }
  });

  /* --- Notifications ---------------------------------------------------- */
  var region;
  function toastRegion() {
    if (region) return region;
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    if (typeof region.showPopover === 'function') region.setAttribute('popover', 'manual');
    document.body.appendChild(region);
    return region;
  }

  // Une modale ouverte rend inerte tout ce qui est hors d'elle (ni cliquable, ni annoncé
  // par les lecteurs d'écran). La zone est donc déplacée dans la modale la plus récente ;
  // en popover, elle reste positionnée par rapport à l'écran.
  function topModal() {
    var open = Array.prototype.filter.call(document.querySelectorAll('dialog[open]'), function (d) {
      return d.matches(':modal');
    });
    return open[open.length - 1] || null;
  }

  function placeRegion(r) {
    var host = topModal() || document.body;
    var wasOpen = r.hasAttribute('popover') && r.matches(':popover-open');
    if (r.parentElement !== host) {
      if (wasOpen) r.hidePopover();
      host.appendChild(r);
    }
    if (r.hasAttribute('popover') && r.children.length) {
      if (r.matches(':popover-open')) r.hidePopover();
      r.showPopover();
    }
  }

  // À la fermeture d'une modale, les notifications encore affichées reviennent dans la page
  document.addEventListener('close', function (e) {
    if (region && e.target.tagName === 'DIALOG' && e.target.contains(region)) {
      setTimeout(function () { placeRegion(region); }, 0);
    }
  }, true);

  function toast(message, options) {
    options = options || {};
    var type = ICONS[options.type] ? options.type : 'info';
    var duration = options.duration === undefined ? 5000 : options.duration;
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.innerHTML = svg(type) + '<p class="toast-message"></p>' +
      '<button type="button" class="toast-close" aria-label="Fermer la notification">' + svg('close') + '</button>';
    el.querySelector('.toast-message').textContent = message;

    var timer;
    function dismiss() {
      clearTimeout(timer);
      el.classList.add('is-leaving');
      setTimeout(function () {
        el.remove();
        if (region && !region.children.length && region.matches(':popover-open')) region.hidePopover();
      }, 220);
    }
    el.querySelector('.toast-close').addEventListener('click', dismiss);
    // Pas de fermeture automatique pendant le survol ou le focus (lecture)
    function arm() { if (duration) timer = setTimeout(dismiss, duration); }
    el.addEventListener('mouseenter', function () { clearTimeout(timer); });
    el.addEventListener('mouseleave', arm);
    el.addEventListener('focusin', function () { clearTimeout(timer); });
    el.addEventListener('focusout', arm);

    var r = toastRegion();
    r.appendChild(el);
    placeRegion(r);
    arm();
    return { dismiss: dismiss };
  }

  /* --- Disclosure (menu, accordéon) ------------------------------------ */
  function setExpanded(btn, open) {
    var target = document.getElementById(btn.getAttribute('aria-controls'));
    if (!target) return;
    btn.setAttribute('aria-expanded', String(open));
    target.hidden = !open;
    btn.dispatchEvent(new CustomEvent('genesys:disclosure', { bubbles: true, detail: { open: open, target: target } }));
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-disclosure]');
    if (btn) setExpanded(btn, btn.getAttribute('aria-expanded') !== 'true');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('[data-disclosure][aria-expanded="true"]').forEach(function (btn) {
      var target = document.getElementById(btn.getAttribute('aria-controls'));
      if (target && (target.contains(document.activeElement) || btn === document.activeElement)) {
        setExpanded(btn, false);
        btn.focus();
      }
    });
  });

  /* --- Onglets ---------------------------------------------------------- */
  function selectTab(tab) {
    var list = tab.closest('[role="tablist"]');
    list.querySelectorAll('[role="tab"]').forEach(function (t) {
      var selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !selected;
    });
  }

  document.addEventListener('click', function (e) {
    var tab = e.target.closest('[role="tab"]');
    if (tab) selectTab(tab);
  });

  document.addEventListener('keydown', function (e) {
    var tab = e.target.closest && e.target.closest('[role="tab"]');
    if (!tab) return;
    var tabs = Array.prototype.slice.call(tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]'));
    var i = tabs.indexOf(tab);
    var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    var target = tabs[(next + tabs.length) % tabs.length];
    selectTab(target);
    target.focus();
  });

  /* --- Pastilles à sélection unique (filtres) -------------------------- */
  document.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-chip-group] .chip[aria-pressed]');
    if (!chip) return;
    var group = chip.closest('[data-chip-group]');
    group.querySelectorAll('.chip[aria-pressed]').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c === chip));
    });
    group.dispatchEvent(new CustomEvent('genesys:chipchange', { bubbles: true, detail: { value: chip.dataset.value, chip: chip } }));
  });

  // Initialisation des onglets (un seul arrêt de tabulation par liste)
  function initTabs() {
    document.querySelectorAll('[role="tablist"]').forEach(function (list) {
      var current = list.querySelector('[role="tab"][aria-selected="true"]') || list.querySelector('[role="tab"]');
      if (current) selectTab(current);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTabs);
  else initTabs();

  window.GenesysUI = { toast: toast, setExpanded: setExpanded, selectTab: selectTab };
})();
