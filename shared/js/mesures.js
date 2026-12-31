/*
 * Nuage Games - comptage anonyme des parties, note des joueurs et envoi des parties d'un code joueur.
 * À charger juste après common.js. Le serveur (server/src/registre.js) ne reçoit aucun prénom ni identifiant avec le comptage.
 * Le début et la fin d'une partie se lisent sur les écrans : #setup ou #home = départ, #end, #over ou #win = fin, le reste = partie en cours.
 * Un jeu dont les écrans ne suivent pas cette règle appelle NG.mesure.debut(n) et NG.mesure.fin(), ou figure dans SANS_FIN.
 */
(function (w) {
  'use strict';
  const NG = w.NuageGames, d = document, jeu = location.pathname.split('/').pop().replace(/\.html$/, '');
  /* Même adresse que dans salon.js. En local ou piloté par un robot, rien ne part, sauf vers un serveur d'essai choisi. */
  const REAL = 'https://nuage-games-salons.nuage-games.workers.dev';
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  NG.registreURL = local ? NG.store.get('salon.serveur', '') : navigator.webdriver ? '' : REAL;
  /** Envoi au serveur : rend { status, data } ; status 0 = pas de réponse. */
  NG.registre = function (path, body) {
    if (!NG.registreURL) return Promise.resolve({ status: 0, data: {} });
    const stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 20000);
    return fetch(NG.registreURL + path, { method: 'POST', body: JSON.stringify(body), signal: stop.signal })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (x) { return { status: r.status, data: x }; }); }, function () { return { status: 0, data: {} }; })
      .finally(function () { clearTimeout(t); });
  };

  /* ---------- File d'attente : gardée sans connexion, envoyée à la prochaine occasion ---------- */
  let busy = false;
  const day = function () { return new Date().toISOString().slice(0, 10); };
  /* i : numéro d'envoi tiré au hasard, pour qu'un envoi coupé puis répété ne compte pas deux fois. Il ne sert qu'une fois. */
  function push(e) { e.i = Array.from(crypto.getRandomValues(new Uint8Array(6)), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); const q = NG.store.get('envoi', []); q.push(e); NG.store.set('envoi', q.slice(-100)); }
  function flush() {
    const q = NG.store.get('envoi', []).slice(0, 50);
    if (busy || !q.length || !NG.registreURL) return;
    busy = true;
    NG.registre('/mesures', q).then(function (r) {
      busy = false;
      if (r.status !== 200 && r.status !== 400) return;      /* on réessaiera */
      NG.store.set('envoi', NG.store.get('envoi', []).slice(q.length));
      flush();
    });
  }
  w.addEventListener('online', flush);

  /* ---------- Partie en cours ---------- */
  /* Jeux sans écran de fin, ou à manches libres : la partie compte comme terminée après tant de manches. */
  const SANS_FIN = { bombe: 1, intrus: 1, quidenous: 3, lelien: 3, pref: 5, cheveux: 5 };
  /* Où proposer la note quand le jeu n'a pas d'écran de fin (pref : seulement dans « ? ») */
  const OU = { quidenous: '#setup', cheveux: '#themes', lelien: '#after', gobenuages: '#after', quiz: '.victory', pref: '' };
  let p = null, last = 0, room = null, players = 0;           /* p = { t, n, r: manches, ok: comptée terminée, muet } */
  const count = function (quoi, x) { if (!p.muet && NG.store.get('mesure', true)) push(Object.assign({ quoi: quoi, jeu: jeu, jour: day() }, x)); };
  function debut(n) {
    if (n) p = null;      /* appel du jeu lui-même : toujours une nouvelle partie */
    if (p) return;
    p = { t: Date.now(), r: 0, ok: false, muet: !!room && !room.rec };
    if (n) players = n;
    /* même partie retrouvée après un rechargement : déjà comptée */
    const old = NG.store.get('encours', null);
    if (room && old && old.id === room.id) { p.t = old.t; p.ok = !!old.ok; return; }
    NG.store.set('encours', room ? { id: room.id, t: p.t } : null);
    count('lancee'); flush();
  }
  function finie() {
    p.ok = true; if (room) NG.store.set('encours', { id: room.id, t: p.t, ok: 1 });
    count('finie', players > 0 && players < 21 ? { n: players } : {});
    const f = NG.store.get('finies', {}); f[jeu] = (f[jeu] || 0) + 1; NG.store.set('finies', f);
  }
  function duree() { const s = Math.round((Date.now() - p.t) / 1000); if (s > 4 && s < 3 * 3600) count('duree', { s: s }); }
  function fin(n) {
    if (n) players = n;
    /* fin sans début : partie reprise d'un autre jour, sa durée est inconnue */
    if (!p) { p = { t: 0, r: 0, ok: false, muet: !!room && !room.rec }; }
    if (!p.ok) { finie(); if (p.t) duree(); }
    p = null; flush(); setTimeout(note, 0);
    if (NG.codes) NG.codes.envoyer();
  }
  /** Retour au départ, ou page quittée. */
  function stop(leaving) { if (p && SANS_FIN[jeu] && p.ok) duree(); p = null; if (!leaving) flush(); }
  function manche() {
    const k = SANS_FIN[jeu]; if (!k || Date.now() - last < 100) return;      /* une manche enregistre chaque joueur, coup sur coup */
    last = Date.now();
    if (!p) debut();
    if (++p.r >= k && !p.ok) finie();
    flush(); if (p.ok) setTimeout(note, 0);
    if (NG.codes) NG.codes.envoyer();
  }

  const plateau = d.querySelector('body>#board');
  const seen = function (e) { return e && !e.closest('.hide'); };
  function ecran() {
    if (jeu === 'cheveux') return seen(d.querySelector('#game.on')) ? 'jeu' : 'depart';
    if (seen(plateau)) return 'jeu';      /* le téléphone posé au milieu : le jeu annonce lui-même la fin */
    const has = function (s) { return Array.from(d.querySelectorAll(s)).some(seen); };
    if (has('section#setup,section#home,section.salon')) return 'depart';
    if (has('section#end,div#end,section#over,section#win') && !seen(d.getElementById('nextturn'))) return 'fin';
    return 'jeu';
  }
  let was = 'depart';
  function look() {
    const e = ecran(); if (e === was) return; was = e;
    if (e === 'depart') { stop(); players = 0; if (OU[jeu]) note(); }
    else if (SANS_FIN[jeu]) { if (e === 'jeu') debut(); else manche(); }
    else if (e === 'jeu') debut();
    else if (p) fin();
  }
  if (d.querySelector('section#setup,section#home')) setTimeout(function () {
    const o = new MutationObserver(look), k = { attributes: true, attributeFilter: ['class'] };
    o.observe(d.querySelector('main'), Object.assign({ subtree: true, childList: true }, k)); if (plateau) o.observe(plateau, k); look();
  }, 0);
  w.addEventListener('pagehide', function () { if (p && SANS_FIN[jeu]) stop(true); });      /* envoyé par la prochaine page */
  NG.mesure = {
    debut: debut, fin: fin, manche: manche,
    /** Nombre de joueurs de la partie, donné par la saisie des joueurs, le salon ou les scores. */
    joueurs: function (n) { players = n; },
    /** Partie d'un salon : { id, rec } ; seul le téléphone du créateur (rec) compte. null = hors salon. */
    salon: function (s) { room = s; }
  };

  /* ---------- La note : cinq étoiles, dans l'écran de fin puis dans « ? » ---------- */
  const mine = function () { return (NG.store.get('notes', {})[jeu] || {}).n || 0; };
  const MOTS = ['', 'Pas du tout', 'Pas trop', 'Ça va', 'J’aime bien', 'J’adore'];
  /** Étoiles à poser dans une page, à l'abri du style des jeux. */
  NG.etoiles = function (label) {
    const host = d.createElement('div'), root = host.attachShadow({ mode: 'open' });
    host.style.cssText = 'display:block;flex:none;width:100%;margin:12px auto';
    root.innerHTML = '<style>:host{color:inherit}*{box-sizing:border-box}.b{padding:12px 8px 10px;border:2px solid;border-color:color-mix(in srgb,currentColor 28%,transparent);border-radius:20px;text-align:center;font:500 1rem/1.3 Rubik,system-ui,sans-serif}' +
      'b{font-weight:800}.s{display:flex;justify-content:center;margin:4px 0 2px}button{width:48px;height:48px;padding:5px;border:0;border-radius:12px;background:none;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
      'svg{display:block;width:100%;height:100%;fill:transparent;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round;transition:transform .12s}.on svg{fill:#ffc400}button:active svg{transform:scale(1.2)}button:focus-visible{outline:3px solid;outline-offset:-2px}p{margin:0;min-height:1.3em;font-size:.95rem}' +
      '@media(prefers-reduced-motion:reduce){svg{transition:none}}</style><div class="b" role="group"><b></b><div class="s">' +
      [1, 2, 3, 4, 5].map(function (k) { return '<button type="button" data-k="' + k + '" aria-label="' + k + ' sur 5, ' + MOTS[k] + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600l2.900 6 6.500.900-4.700 4.600 1.100 6.500-5.800-3.100-5.800 3.100 1.100-6.500L2.600 9.500l6.500-.900z"/></svg></button>'; }).join('') + '</div><p role="status"></p></div>';
    root.querySelector('b').textContent = label; root.querySelector('.b').setAttribute('aria-label', label);
    const draw = function () {
      const n = mine();
      root.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.k <= n); b.setAttribute('aria-pressed', +b.dataset.k === n); });
      root.querySelector('p').textContent = n ? MOTS[n] + '. Merci !' : 'Touche une étoile.';
    };
    host.addEventListener('ng-note', draw);
    root.addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      const k = +b.dataset.k, before = mine(); if (k === before) return;
      const all = NG.store.get('notes', {}); all[jeu] = { n: k }; NG.store.set('notes', all);
      push({ quoi: 'note', jeu: jeu, jour: day(), note: k, avant: before }); flush(); NG.tap(12);
      d.querySelectorAll('[data-etoiles]').forEach(function (x) { x.dispatchEvent(new Event('ng-note')); });
    });
    host.addEventListener('keydown', function (e) { e.stopPropagation(); });       /* les raccourcis clavier du jeu ne réagissent pas */
    host.dataset.etoiles = ''; draw(); return host;
  };
  let box = null;
  /** Propose la note en bas de l'écran de fin, tant que ce téléphone n'a pas répondu, trois fois au plus. */
  function note() {
    if (OU[jeu] === '' || !((NG.store.get('finies', {})[jeu]) > 0)) return;
    const at = OU[jeu] ? d.querySelector(OU[jeu]) : Array.from(d.querySelectorAll('section#end,div#end,section#over,section#win')).find(seen);
    if (!at) return;
    if (box && box.isConnected && (at.contains(box) || box.nextElementSibling === at)) { if (mine()) box.remove(); return; }      /* le merci reste jusqu'à la manche suivante */
    const n = NG.store.get('demandes', {}), k = n[jeu] || 0;
    if (mine() || k > 2) { if (box) box.remove(); return; }
    n[jeu] = k + 1; NG.store.set('demandes', n);
    box = box || NG.etoiles('Ce jeu te plaît ?');
    if (at.classList.contains('actions')) {      /* boutons de fin de manche, accrochés en bas : la note se place au-dessus et part avec eux */
      at.before(box);
      if (!box.suit) { box.suit = new MutationObserver(function () { if (!seen(at)) box.remove(); }); box.suit.observe(at, { attributes: true, attributeFilter: ['class'] }); }
      return;
    }
    const acts = at.querySelector('.actions:not(.hide)'); if (acts) acts.before(box); else at.appendChild(box);
  }

  /* ---------- Code joueur : le reste n'est chargé que si ce téléphone en garde un ---------- */
  if (!NG.codes && Object.keys(NG.store.get('codes', {})).length) { const s = d.createElement('script'); s.src = 'shared/js/codes.js'; d.head.appendChild(s); }
  flush();
})(window);
