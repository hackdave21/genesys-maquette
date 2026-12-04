/* ==========================================================================
   GENESYS — connexion et création de compte (login.html, register.html)
   - Avec data-endpoint="https://…" sur le formulaire : envoi JSON au serveur,
     puis redirection (data-redirect, sinon l'accueil). Erreur 401 : message
     « identifiants incorrects » ; autre erreur : notification, saisie conservée.
   - Sans serveur (situation actuelle) : aucun faux succès. Un message indique
     que l'espace client n'est pas encore ouvert et propose WhatsApp ou le contact.
   - Maquette de l'admin : data-demo-redirect="dashboard.html" redirige après la
     validation des champs, SANS vérifier les identifiants (annoncé sur la page).
     À remplacer par une vraie authentification avant toute mise en ligne.
   ========================================================================== */
(function () {
  'use strict';

  var form = document.querySelector('form[data-auth]');
  if (!form) return;
  var notice = document.querySelector('[data-auth-notice]');

  function showSummary(text) {
    var summary = form.querySelector('[data-form-summary]');
    if (!summary) return;
    summary.textContent = text;
    summary.hidden = false;
    summary.setAttribute('role', 'alert');
  }

  form.addEventListener('genesys:submit', function (e) {
    e.preventDefault();
    var endpoint = form.dataset.endpoint;

    if (!endpoint && form.dataset.demoRedirect) {
      window.location.href = form.dataset.demoRedirect;
      return;
    }

    if (!endpoint) {
      notice.hidden = false;
      notice.focus();
      return;
    }

    var data = Object.fromEntries(e.detail.data);
    delete data.password_confirm;
    window.GenesysForms.setBusy(form, true);
    fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    })
      .then(function (res) {
        if (res.status === 401) {
          showSummary('E-mail ou mot de passe incorrect. Vérifiez votre saisie, ou utilisez « Mot de passe oublié ? ».');
          form.querySelector('#mdp').value = '';
          form.querySelector('#email').focus();
          return;
        }
        if (res.status === 409) {
          showSummary('Un compte existe déjà avec cette adresse e-mail. Connectez-vous plutôt.');
          form.querySelector('#email').focus();
          return;
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        window.location.href = form.dataset.redirect || 'index.html';
      })
      .catch(function () {
        window.GenesysUI.toast('Le serveur ne répond pas. Réessayez dans un instant.', { type: 'error', duration: 0 });
      })
      .finally(function () {
        window.GenesysForms.setBusy(form, false);
      });
  });
})();
