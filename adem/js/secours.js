/* =========================================================
   Chargé avant le reste, en JavaScript tout simple.
   1. le compteur de l'intro avance dès la première seconde
   2. version simple : si la 3D ne peut pas démarrer (vieux téléphone,
      3D coupée, réseau perdu), la page devient un portfolio classique
   ========================================================= */
(function () {
  var d = document, h = d.documentElement, racine = h.dataset.racine === undefined ? '../' : h.dataset.racine, fait = false, v = 0;
  var num = d.querySelector('.intro__num');
  window.__compte = setInterval(function () { if (!num.isConnected) return clearInterval(window.__compte); v += (34 - v) * .045; num.textContent = Math.round(v); num.style.transform = 'translateX(' + v / 100 * (innerWidth - num.offsetWidth - num.offsetLeft * 2) + 'px)'; }, 120);

  /* « Passer » touché avant la fin du chargement : on s'en souvient */
  d.querySelector('.intro__skip').addEventListener('click', function () { window.__passer = true; this.textContent = 'Un instant…'; });

  function sur(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function image(src, alt, l, t) { return '<img src="' + racine + src + '" alt="' + sur(alt) + '" loading="lazy"' + (l ? ' width="' + l + '" height="' + t + '"' : '') + '>'; }
  window.__secours = function () {
    if (fait) return; fait = true; window.__pause = true; clearInterval(window.__compte);
    h.classList.remove('js'); h.classList.add('simple'); d.body.classList.remove('fige'); d.body.classList.add('jour');
    d.querySelectorAll('#intro,#plus,#galerie,dialog').forEach(function (e) { e.remove(); });
    d.getElementById('projets').style.height = 'auto'; d.getElementById('projets').innerHTML = '<h2 class="t1">Les projets</h2>' + window.PROJETS.map(function (p) {
      return '<article class="simple__p">' + image(p.image, p.titre, p.haut ? 800 : 1200, p.haut ? 1200 : 800) + '<div><p class="kick">' + sur(p.type) + ' · ' + p.annee + '</p><h3 class="t2">' + sur(p.titre) + '</h3><p>' + sur(p.description) + '</p></div>'
        + '<div class="simple__g">' + (p.galerie || []).map(function (m) { return image(m.image, m.legende || p.titre); }).join('') + '</div></article>';
    }).join('');
    d.querySelectorAll('a[href="#galerie"]').forEach(function (a) { a.href = '#projets'; });
    import(new URL('js/reglages.js', d.baseURI).href).then(function (m) {
      var e = m.CONTACT.email, cv = m.CONTACT.cv; if (!e) return; d.getElementById('reseaux').innerHTML = '<a href="mailto:' + sur(e) + '">' + sur(e) + '</a>' + (cv ? '<a href="' + sur(cv) + '" target="_blank" rel="noopener">Mon CV</a>' : '');
      d.getElementById('ecrire').addEventListener('click', function () { location.href = 'mailto:' + e; });
    });
  };
  /* un fichier du site qui ne se charge pas, ou que le navigateur ne comprend pas */
  addEventListener('error', function (e) {
    if (window.__demarre) return; var t = e.target;
    if ((t && t.tagName === 'SCRIPT') || (!t.tagName && /\/(js|vendor)\//.test(e.filename || ''))) window.__secours();
  }, true);
})();
