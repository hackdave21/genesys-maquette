/* ==========================================================================
   GENESYS — lecture vidéo en modale
   --------------------------------------------------------------------------
   <button type="button" class="play-button" data-video="https://www.youtube.com/watch?v=ID"
           data-video-title="Ecobank Togo, spot publicitaire" aria-label="Lire la vidéo Ecobank Togo">…</button>

   - Aucune iframe n'est chargée avant le clic (performance, pas de cookies tiers).
   - YouTube passe par youtube-nocookie.com ; Vimeo et les fichiers .mp4 sont acceptés.
   - Utilise la modale native <dialog> (Échap, focus piégé puis restitué).
   ========================================================================== */
(function () {
  'use strict';

  function embedUrl(url) {
    var yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (yt) return { type: 'iframe', src: 'https://www.youtube-nocookie.com/embed/' + yt[1] + '?autoplay=1&rel=0' };
    var vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeo) return { type: 'iframe', src: 'https://player.vimeo.com/video/' + vimeo[1] + '?autoplay=1&dnt=1' };
    return { type: 'video', src: url };
  }

  var dialog;

  function getDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'modal modal-video';
    dialog.setAttribute('aria-label', 'Lecture vidéo');
    // Le bouton Fermer est placé en premier et reçoit le focus : si le focus partait
    // dans l'iframe (autre domaine), la touche Échap ne fermerait plus la modale.
    dialog.innerHTML =
      '<button type="button" class="btn btn-icon btn-inverse modal-video-close" aria-label="Fermer la vidéo" autofocus>' +
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
      '</button>' +
      '<div class="modal-video-frame"></div>';
    document.body.appendChild(dialog);
    dialog.querySelector('.modal-video-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    // Arrête la lecture à la fermeture
    dialog.addEventListener('close', function () { dialog.querySelector('.modal-video-frame').innerHTML = ''; });
    return dialog;
  }

  function open(url, title) {
    var d = getDialog();
    var media = embedUrl(url);
    var frame = d.querySelector('.modal-video-frame');
    var el = document.createElement(media.type);
    el.src = media.src;
    if (media.type === 'iframe') {
      el.title = title || 'Vidéo';
      el.allow = 'autoplay; fullscreen; picture-in-picture';
      el.allowFullscreen = true;
    } else {
      el.controls = true;
      el.autoplay = true;
      el.playsInline = true;
    }
    frame.appendChild(el);
    d.setAttribute('aria-label', title ? 'Lecture : ' + title : 'Lecture vidéo');
    d.showModal();
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-video]');
    if (!trigger) return;
    e.preventDefault();
    open(trigger.dataset.video, trigger.dataset.videoTitle);
  });

  window.GenesysVideo = { open: open };
})();
