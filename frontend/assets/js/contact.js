/* ==========================================================================
   GENESYS — formulaire de demande de devis (contact.html)
   - Pré-remplit le type de projet depuis l'adresse : contact.html?pack=silver
   - Envoi :
     · si le formulaire porte data-endpoint="https://…", la demande est envoyée
       en JSON à cette adresse (états chargement / succès / erreur) ;
     · sinon (pas de serveur), la demande rédigée est proposée à l'envoi par
       WhatsApp ou par e-mail : aucun faux message de succès.
   ========================================================================== */
(function () {
  'use strict';

  var form = document.getElementById('devis-form');
  if (!form) return;

  var WHATSAPP = '22893791188';
  var EMAIL = 'thierryamenyah1@gmail.com';
  var panelSend = document.getElementById('devis-envoi');
  var panelSuccess = document.getElementById('devis-succes');

  // Pré-remplissage depuis ?pack= ou ?type=
  var params = new URLSearchParams(window.location.search);
  var preset = params.get('pack') || params.get('type');
  var select = form.querySelector('#type');
  if (preset && select && select.querySelector('option[value="' + CSS.escape(preset) + '"]')) {
    select.value = preset;
  }

  function summary(data) {
    var type = select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : '';
    var lines = [
      'Bonjour Genesys, je souhaite recevoir un devis.',
      '',
      'Nom : ' + data.get('nom'),
      data.get('entreprise') ? 'Entreprise : ' + data.get('entreprise') : null,
      'E-mail : ' + data.get('email'),
      data.get('tel') ? 'Téléphone : ' + data.get('tel') : null,
      'Type de projet : ' + type,
      data.get('budget') ? 'Budget estimé : ' + data.get('budget') : null,
    ];
    if (data.get('message')) lines.push('', 'Mon projet :', data.get('message'));
    return lines.filter(function (l) { return l !== null; }).join('\n');
  }

  function show(panel) {
    form.hidden = true;
    panel.hidden = false;
    panel.focus();
    panel.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  form.addEventListener('genesys:submit', function (e) {
    e.preventDefault();
    var data = e.detail.data;
    var endpoint = form.dataset.endpoint;

    if (!endpoint) {
      var text = summary(data);
      document.getElementById('envoi-whatsapp').href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(text);
      document.getElementById('envoi-email').href = 'mailto:' + EMAIL +
        '?subject=' + encodeURIComponent('Demande de devis : ' + data.get('nom')) +
        '&body=' + encodeURIComponent(text);
      show(panelSend);
      return;
    }

    window.GenesysForms.setBusy(form, true);
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(Object.fromEntries(data)),
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        show(panelSuccess);
      })
      .catch(function () {
        window.GenesysUI.toast('L’envoi n’a pas abouti. Vos réponses sont conservées : réessayez, ou écrivez-nous sur WhatsApp.', { type: 'error', duration: 0 });
      })
      .finally(function () {
        window.GenesysForms.setBusy(form, false);
      });
  });

  document.getElementById('envoi-modifier').addEventListener('click', function () {
    panelSend.hidden = true;
    form.hidden = false;
    form.querySelector('#nom').focus();
  });
})();
