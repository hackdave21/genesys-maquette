/* ==========================================================================
   GENESYS — validation des formulaires
   --------------------------------------------------------------------------
   <form data-validate> … </form>
   - Valide chaque champ à la sortie (blur), puis en direct tant qu'il est en erreur.
   - À l'envoi : affiche toutes les erreurs, place le focus sur la première,
     met à jour le résumé [data-form-summary] s'il existe.
   - Si tout est valide, déclenche l'événement annulable "genesys:submit" :
       form.addEventListener('genesys:submit', (e) => {
         e.preventDefault();                 // la page prend la main
         GenesysForms.setBusy(form, true);   // bouton en chargement
         …
       });
     Sans écouteur qui l'annule, le formulaire est envoyé normalement.
   Messages personnalisables : data-msg-required, data-msg-invalid.
   Mot de passe : <button type="button" class="input-action" data-password-toggle>
   ========================================================================== */
(function () {
  'use strict';

  var MESSAGES = {
    required: 'Ce champ est obligatoire.',
    choice: 'Choisissez une option.',
    checkbox: 'Cochez cette case pour continuer.',
    email: 'Entrez une adresse e-mail valide, par exemple nom@entreprise.com.',
    tel: 'Entrez un numéro valide, par exemple +228 90 00 00 00.',
    url: 'Entrez une adresse web complète, par exemple https://exemple.com.',
    minlength: function (n) { return 'Saisissez au moins ' + n + ' caractères.'; },
    pattern: 'Le format saisi n’est pas valide.',
    match: 'Les deux valeurs ne correspondent pas.'
  };

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var TEL_RE = /^\+?[\d\s().-]{8,20}$/;

  function controlsOf(form) {
    return Array.prototype.filter.call(form.elements, function (el) {
      return /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) &&
        !el.disabled && el.type !== 'hidden' && el.type !== 'submit' && el.type !== 'button';
    });
  }

  // Pour un groupe radio, on travaille sur le premier bouton du groupe
  function groupLead(el) {
    if (el.type !== 'radio' || !el.name) return el;
    return el.form.querySelector('input[type="radio"][name="' + CSS.escape(el.name) + '"]');
  }

  function validate(el) {
    var value = el.value.trim();
    var msg = function (key, fallback) { return el.dataset[key] || fallback; };

    if (el.type === 'radio') {
      var group = el.form.querySelectorAll('input[type="radio"][name="' + CSS.escape(el.name) + '"]');
      var required = Array.prototype.some.call(group, function (r) { return r.required; });
      var checked = Array.prototype.some.call(group, function (r) { return r.checked; });
      return required && !checked ? msg('msgRequired', MESSAGES.choice) : '';
    }
    if (el.type === 'checkbox') {
      return el.required && !el.checked ? msg('msgRequired', MESSAGES.checkbox) : '';
    }
    if (el.required && !value) {
      return msg('msgRequired', el.tagName === 'SELECT' ? MESSAGES.choice : MESSAGES.required);
    }
    if (!value) return '';
    if (el.type === 'email' && !EMAIL_RE.test(value)) return msg('msgInvalid', MESSAGES.email);
    if (el.type === 'tel' && (!TEL_RE.test(value) || value.replace(/\D/g, '').length < 8)) return msg('msgInvalid', MESSAGES.tel);
    if (el.type === 'url') {
      try { new URL(value); } catch (e) { return msg('msgInvalid', MESSAGES.url); }
    }
    if (el.minLength > 0 && value.length < el.minLength) return msg('msgInvalid', MESSAGES.minlength(el.minLength));
    if (el.pattern && !new RegExp('^(?:' + el.pattern + ')$').test(value)) return msg('msgInvalid', MESSAGES.pattern);
    if (el.dataset.match) {
      var other = document.getElementById(el.dataset.match);
      if (other && other.value !== el.value) return msg('msgInvalid', MESSAGES.match);
    }
    return '';
  }

  // Où insérer le message : après le conteneur du champ (groupe, select) ou en fin de fieldset
  function errorAnchor(el) {
    if (el.type === 'radio') return el.closest('fieldset') || el.parentElement;
    return el.closest('.input-group, .select-wrap, .input-icon, .check') || el;
  }

  function errorElement(el, create) {
    var id = (el.id || el.name) + '-error';
    var node = document.getElementById(id);
    if (!node && create) {
      node = document.createElement('p');
      node.id = id;
      node.className = 'field-error';
      node.hidden = true;
      var anchor = errorAnchor(el);
      if (el.type === 'radio') anchor.appendChild(node);
      else anchor.insertAdjacentElement('afterend', node);
    }
    return node;
  }

  function setDescribedBy(el, id, add) {
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    var i = ids.indexOf(id);
    if (add && i < 0) ids.push(id);
    if (!add && i > -1) ids.splice(i, 1);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  }

  function showResult(el, message) {
    el = groupLead(el);
    var targets = el.type === 'radio'
      ? el.form.querySelectorAll('input[type="radio"][name="' + CSS.escape(el.name) + '"]')
      : [el];
    var node = errorElement(el, !!message);
    Array.prototype.forEach.call(targets, function (t) {
      if (message) t.setAttribute('aria-invalid', 'true');
      else t.removeAttribute('aria-invalid');
      if (node) setDescribedBy(t, node.id, !!message);
    });
    if (node) {
      node.textContent = message;
      node.hidden = !message;
    }
    return !message;
  }

  function check(el) {
    return showResult(el, validate(groupLead(el)));
  }

  function setBusy(form, busy) {
    var btn = form.querySelector('[type="submit"]');
    if (!btn) return;
    btn.disabled = busy;
    if (busy) btn.setAttribute('aria-busy', 'true');
    else btn.removeAttribute('aria-busy');
  }

  function init(form) {
    if (form.dataset.validateReady) return;
    form.dataset.validateReady = 'true';
    form.noValidate = true;

    // Appui sur le bouton d'envoi : on suspend la validation à la sortie du champ.
    // Sinon le message d'erreur inséré décale le bouton sous le pointeur et le clic
    // tombe à côté (l'envoi ne part pas). L'envoi valide de toute façon tout le formulaire.
    var submitting = false;
    form.addEventListener('pointerdown', function (e) {
      if (!e.target.closest('[type="submit"]')) return;
      submitting = true;
      setTimeout(function () { submitting = false; }, 600);
    });

    form.addEventListener('focusout', function (e) {
      var el = e.target;
      if (!el.matches || !el.matches('input, select, textarea')) return;
      if (submitting || (e.relatedTarget && e.relatedTarget.type === 'submit' && e.relatedTarget.form === form)) return;
      // Groupe radio : on attend que le focus quitte tout le groupe
      if (el.type === 'radio' && e.relatedTarget && e.relatedTarget.name === el.name) return;
      if (el.value || el.dataset.touched || el.type === 'checkbox') {
        el.dataset.touched = 'true';
        check(el);
      }
    });

    form.addEventListener('input', function (e) {
      var el = e.target;
      if (groupLead(el).getAttribute('aria-invalid') === 'true') check(el);
      // Re-vérifie la confirmation quand le champ d'origine change
      var dependent = form.querySelector('[data-match="' + el.id + '"]');
      if (dependent && dependent.dataset.touched) check(dependent);
    });

    form.addEventListener('change', function (e) {
      var el = e.target;
      if (el.type === 'radio' || el.type === 'checkbox' || el.tagName === 'SELECT') {
        el.dataset.touched = 'true';
        check(el);
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var seen = {};
      var invalid = controlsOf(form).filter(function (el) {
        var lead = groupLead(el);
        var key = lead.type === 'radio' ? 'radio:' + lead.name : lead.id || lead.name;
        if (seen[key]) return false;
        seen[key] = true;
        lead.dataset.touched = 'true';
        return !check(lead);
      });

      var summary = form.querySelector('[data-form-summary]');
      if (invalid.length) {
        if (summary) {
          summary.textContent = invalid.length === 1
            ? 'Un champ est à corriger avant l’envoi.'
            : invalid.length + ' champs sont à corriger avant l’envoi.';
          summary.hidden = false;
          summary.setAttribute('role', 'alert');
        }
        invalid[0].focus();
        return;
      }
      if (summary) summary.hidden = true;

      var event = new CustomEvent('genesys:submit', { cancelable: true, detail: { data: new FormData(form) } });
      if (form.dispatchEvent(event)) form.submit();
    });
  }

  // Afficher / masquer le mot de passe
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-password-toggle]');
    if (!btn) return;
    var input = btn.parentElement.querySelector('input');
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    btn.querySelectorAll('[data-icon-show]').forEach(function (i) { i.hidden = show; });
    btn.querySelectorAll('[data-icon-hide]').forEach(function (i) { i.hidden = !show; });
  });

  function initAll(root) {
    (root || document).querySelectorAll('form[data-validate]').forEach(init);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initAll(); });
  else initAll();

  window.GenesysForms = { init: init, initAll: initAll, validate: check, setBusy: setBusy };
})();
