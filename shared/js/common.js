/*
 * Nuage Games - fonctions communes aux jeux.
 * Aucune dépendance. Exposé via l'objet global unique `NuageGames`.
 * Chemins : relatifs à la page HTML qui charge le script (compatible GitHub Pages
 * dans un sous-dossier, par exemple https://<user>.github.io/<repo>/pref.html).
 */
(function (w) {
  'use strict';
  const NG = (w.NuageGames = w.NuageGames || {});

  /** Charge un fichier JSON via HTTP. Rejette si le statut n'est pas 2xx. */
  NG.loadJSON = function (url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' pour ' + url);
      return r.json();
    });
  };

  /**
   * Charge data/<jeu>.json (liste "items" par défaut, ou la clé listKey) puis appelle onData(doc).
   * La page reste invisible pendant le chargement (quelques millisecondes) pour qu'aucun bouton
   * ne soit utilisable avant que les données soient prêtes ; elle est toujours réaffichée ensuite.
   */
  NG.boot = function (url, onData, listKey) {
    const key = listKey || 'items';
    const root = document.documentElement;
    root.style.visibility = 'hidden';
    return NG.loadJSON(url)
      .then(function (d) {
        if (!d || !Array.isArray(d[key]) || !d[key].length) throw new Error('Fichier de données vide ou invalide : ' + url);
        onData(d);
      })
      .catch(function (err) { NG.showError('Impossible de charger les contenus du jeu.', err); })
      .then(function () { root.style.visibility = ''; });
  };

  /** Échappe le HTML (pour insérer un texte saisi par l'utilisateur dans innerHTML). */
  NG.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /** Mélange un tableau sur place (Fisher-Yates) et le renvoie. */
  NG.shuffle = function (a) {
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      const tmp = a[k]; a[k] = a[j]; a[j] = tmp;
    }
    return a;
  };

  /**
   * Saisie des joueurs (formulaire + pastilles cliquables pour retirer un joueur).
   * Attend dans la page : un formulaire #f, un champ #name, un conteneur #chips et un bouton #start.
   * options : players (tableau modifié sur place), min (joueurs requis pour activer #start),
   *           max (12 par défaut), onAdd(nom) appelé après chaque ajout.
   */
  NG.playerSetup = function (o) {
    const $ = function (id) { return document.getElementById(id); };
    const max = o.max || 12;
    function chips() {
      $('chips').innerHTML = o.players.map(function (p, i) {
        return '<span data-i="' + i + '">' + NG.esc(p) + ' ✕</span>';
      }).join('');
      $('start').disabled = o.players.length < o.min;
    }
    $('f').onsubmit = function (e) {
      e.preventDefault();
      const v = $('name').value.trim();
      if (v && o.players.length < max && !o.players.includes(v)) {
        o.players.push(v);
        if (o.onAdd) o.onAdd(v);
        chips();
      }
      $('name').value = '';
      $('name').focus();
    };
    $('chips').onclick = function (e) {
      const i = e.target.dataset.i;
      if (i !== undefined) { o.players.splice(+i, 1); chips(); }
    };
  };
  /**
   * Affiche une erreur lisible à l'écran (au lieu d'une page vide) et la journalise.
   * Cas typique : page ouverte en double-clic (file://) où fetch() est bloqué.
   */
  NG.showError = function (message, err) {
    if (err) console.error('[Nuage Games]', message, err);
    const box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100;' +
      'max-width:min(90vw,520px);padding:20px 24px;border-radius:18px;background:#2a1030;color:#fff;' +
      'border:2px solid #ff5d8f;font:16px/1.5 system-ui,sans-serif;text-align:center';
    const t = document.createElement('div');
    t.textContent = message;
    t.style.fontWeight = '800';
    const h = document.createElement('div');
    h.style.cssText = 'opacity:.8;font-size:.9rem;margin-top:8px';
    h.textContent = location.protocol === 'file:'
      ? 'La page est ouverte en local (file://). Lancez tools/serve.ps1 puis ouvrez http://localhost:8080/.'
      : 'Rechargez la page ou revenez plus tard.';
    box.appendChild(t);
    box.appendChild(h);
    document.body.appendChild(box);
  };
})(window);
