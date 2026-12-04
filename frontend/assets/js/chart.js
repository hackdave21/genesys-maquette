/* ==========================================================================
   GENESYS — info-bulle des graphiques en colonnes (.chart)
   Chaque colonne (.chart-col, focusable) porte data-label et data-value.
   L'info-bulle apparaît au survol et au focus clavier ; les mêmes valeurs
   restent lisibles sans survol dans le tableau associé.
   ========================================================================== */
(function () {
  'use strict';

  document.querySelectorAll('.chart').forEach(function (chart) {
    var tip = document.createElement('div');
    tip.className = 'chart-tooltip';
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    var value = document.createElement('strong');
    var label = document.createElement('span');
    tip.append(value, label);
    chart.appendChild(tip);

    function show(col) {
      value.textContent = col.dataset.value;   // textContent : données non fiables
      label.textContent = col.dataset.label;
      var c = chart.getBoundingClientRect();
      var bar = (col.querySelector('.chart-bar') || col).getBoundingClientRect();
      tip.style.left = (bar.left + bar.width / 2 - c.left) + 'px';
      tip.style.top = (bar.top - c.top) + 'px';
      tip.hidden = false;
    }
    function hide() { tip.hidden = true; }

    chart.querySelectorAll('.chart-col').forEach(function (col) {
      col.addEventListener('pointerenter', function () { show(col); });
      col.addEventListener('pointerleave', hide);
      col.addEventListener('focus', function () { show(col); });
      col.addEventListener('blur', hide);
    });
    chart.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  });
})();
