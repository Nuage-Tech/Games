/*
 * Nuage Games - un seul téléphone pour un jeu de salon.
 * Les règles du serveur (server/src/jeux/<jeu>.js) tournent dans la page : rien n'est écrit deux fois, et le jeu reçoit le même état qu'en salon.
 * Ce fichier ajoute la liste des joueurs, le passage du téléphone, et la partie gardée sur l'appareil.
 */
(function (w) {
  'use strict';
  const NG = w.NuageGames, ALL = -2, EACH = ['ok', 'next', 'ready'], KEEP = 2 * 3600e3;
  /**
   * NG.solo({ salon, max, … }) appelle NG.salon(salon) et renvoie le même objet, valable dans les deux modes.
   * o.salon         options de NG.salon ; o.salon.one : phrase affichée sous « Un seul téléphone »
   * o.min, o.max    joueurs sur un seul téléphone
   * o.begin(jeu, n, opts, deck)   crée la partie (facultatif) ; o.prep(partie, jeu) : retouche après chaque geste
   * o.turn(partie, { seen, chosen, rules, names })    à qui est l'écran : { i, all, key, say, more, go, who, gate, timed }
   *     i      place qui regarde ; absent : tout le monde, l'état a alors me = -2
   *     all    places pour qui une validation compte (toutes si tout le monde regarde)
   *     key    demande un passage du téléphone, une fois par clé ; say, more : texte et HTML de cet écran, go : son bouton, who : le nom affiché
   *     gate   l'écran de passage est dessiné par le jeu (état.gate), qui appelle pass()
   *     timed  la limite de temps du jeu compte ; sinon état.g.left vaut null
   * o.open(vue, partie, i)        complète ce que l'écran peut montrer
   * o.hush()        arrête l'horloge et les animations de la page, avant l'écran de passage
   * L'objet renvoyé ajoute pass() et seat(place).
   */
  NG.solo = function (o) {
    const t = o.salon, key = 'solo.' + t.game, names = [], esc = NG.esc;
    const el = function (tag, cls, html) { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
    const form = el('form', '', '<input type="text" id="name" placeholder="Prénom" maxlength="16" autocomplete="off"><button>Ajouter</button>'); form.id = 'f';
    const chips = el('div', 'chips', ''); chips.id = 'chips';
    const foot = el('div', 'actions', '<p class="serr" role="alert"></p><button type="button" class="big-btn" id="start" disabled>Commencer</button><button type="button" class="alt hide" id="resume">Reprendre la partie en cours</button>');
    t.setup.append(form, chips, el('p', 'note hint', 'Touche un prénom pour le retirer.'), foot);
    const go = foot.querySelector('#start'), back = foot.querySelector('#resume'), err = foot.querySelector('.serr');
    const cover = el('section', 'card hide handoff', '<div></div><div><h2 class="who-big"></h2><p class="note"></p><div class="more"></div></div><div class="actions"><button type="button" class="big-btn"></button></div>');
    t.setup.after(cover);
    const saved = function () { const x = NG.store.get(key, null); return x && Date.now() - x.t < KEEP ? x : null; };
    if (saved()) t.first = 'un';      /* une partie à reprendre passe avant le mode conseillé */
    const net = NG.salon(t);
    NG.playerSetup({ players: names, min: o.min, max: o.max });

    /* G : règles du jeu ; g : partie ; T : à qui est l'écran ; done : clés déjà passées ; stop : heure où le temps s'est arrêté, 0 s'il court */
    let G = null, g = null, T = null, who = [], opts = null, gid = '', done = [], chosen = 0, stop = 0, timer = 0, fresh = false;
    const range = function () { return Array.from({ length: g.n }, function (_, i) { return i; }); };
    const closed = function () { return !!(T.key && !done.includes(T.key)); };
    function load() {
      err.textContent = ''; go.disabled = back.disabled = true;
      return import('../../server/src/jeux/' + t.game + '.js').then(function (m) { G = m; }, function (e) {
        console.warn(e); err.textContent = 'Le jeu n’a pas pu se charger. Vérifie ta connexion, ou mets à jour ton navigateur.'; throw e;
      }).finally(function () { go.disabled = names.length < o.min; back.disabled = false; });
    }
    function begin(deck) {
      gid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); done = []; chosen = stop = 0; fresh = false;
      opts = G.options(t.options());
      g = o.begin ? o.begin(G, who.length, opts, deck) : G.start(who.length, opts, undefined, deck);
      NG.keepAwake(true); count(); run();
    }
    function count() { if (NG.mesure) { NG.mesure.salon({ id: gid, rec: true }); NG.mesure.joueurs(who.length); } }
    function save() { NG.store.set(key, g.phase === 'end' ? null : { t: Date.now(), g: g, who: who, opts: opts, gid: gid, done: done, chosen: chosen, stop: stop }); }
    function offer() { back.classList.toggle('hide', !saved()); }
    function resume() {
      const x = saved(); if (!x) { offer(); return; }
      g = x.g; who = x.who; opts = x.opts; gid = x.gid; chosen = x.chosen; stop = 0; fresh = true;
      done = x.done.slice(0, -1);      /* le dernier passage est redemandé : on ne sait pas qui tient le téléphone */
      if (g.until) g.until += Date.now() - (x.stop || x.t);
      NG.keepAwake(true); count(); run();
    }

    /** Après chaque geste : à qui est l'écran maintenant ? */
    function run() {
      if (!g) return;
      clearTimeout(timer);
      if (o.prep) o.prep(g, G);
      T = g.phase === 'end' ? {} : o.turn(g, { seen: function (k) { return done.includes(k); }, chosen: chosen, rules: G, names: who });
      const shut = closed();
      /* pendant le passage du téléphone, ou page cachée, le temps s'arrête */
      if (shut || document.hidden) stop = stop || Date.now();
      else if (stop) { if (g.until) g.until += Date.now() - stop; stop = 0; }
      save();
      if (shut && !T.gate) return pass();
      if (T.timed && !stop) timer = setTimeout(function () { if (g && G.tick(g)) run(); }, Math.max(20, g.until - Date.now()));
      const i = T.i === undefined ? ALL : T.i, v = JSON.parse(JSON.stringify(G.view(g, i, stop || Date.now())));
      if (!T.timed) v.left = null;
      if (o.open) o.open(v, g, i);
      const f = fresh; fresh = false;
      t.onState({ solo: true, gid: gid, me: i, host: i, rec: true, fresh: f, gate: shut ? T.gate : '', opts: opts, g: v, players: range().map(function (k) { return { name: who[k] || '', off: 0 }; }) });
    }
    function pass() {
      const name = T.who || (T.i === undefined ? 'Tout le monde' : who[T.i]), known = T.i !== undefined && !T.who, b = cover.querySelector('button');
      if (o.hush) o.hush();
      cover.children[0].innerHTML = known ? NG.avatar(name) : '';
      const h = cover.querySelector('.who-big'); h.textContent = name; h.classList.toggle('small', !known);
      cover.querySelector('.note').textContent = T.say || 'Prends le téléphone.';
      cover.querySelector('.more').innerHTML = T.more || '';
      b.textContent = T.go || 'Je suis prêt'; NG.tap(30);
      t.show(cover);
    }
    const open = function () { if (g && closed()) { done.push(T.key); run(); } };
    cover.querySelector('button').onclick = function () { NG.tap(12); open(); };
    /** Geste venu de la page. Une validation compte pour tous ceux qui regardent ; un autre geste, pour le premier qui en a le droit. */
    function send(m) {
      if (m.t === 'again') { begin(g.deck); return; }
      if (closed() && !T.gate) return;
      const l = T.i === undefined || (T.all && EACH.includes(m.t)) ? T.all || range() : [T.i];
      let say = null;
      for (const i of l) {
        const r = G.act(g, i, m);
        if (r && r.say) { say = r.say; break; }
        if (r && !EACH.includes(m.t)) break;
      }
      /* comme avec un serveur, la réponse arrive une fois le geste de la page terminé */
      const at = g;
      Promise.resolve().then(function () { if (g !== at) return; if (say) { save(); if (t.onReply) t.onReply(say); } else run(); });
    }
    function leave() {
      clearTimeout(timer); g = null; NG.store.set(key, null); NG.keepAwake(false); offer(); if (NG.mesure) NG.mesure.salon(null);
      if (t.onLeave) t.onLeave();
      t.show(t.setup);
    }
    document.addEventListener('visibilitychange', function () { if (g && g.phase !== 'end') run(); });
    go.addEventListener('click', function () { who = names.slice(); load().then(function () { begin(); }, function () { /* déjà expliqué */ }); });
    back.onclick = function () { load().then(resume, function () { /* déjà expliqué */ }); };
    offer();

    return {
      send: function (m) { if (g) send(m); else if (net) net.send(m); },
      leave: function () { if (g) leave(); else if (net) net.leave(); },
      sync: function () { if (net) net.sync(); },
      once: function (k) { if (!g) return net.once(k); if (NG.store.get('salon.rec', '') === k) return false; NG.store.set('salon.rec', k); return true; },
      pass: open,
      seat: function (i) { chosen = i; if (g) Promise.resolve().then(run); }
    };
  };
})(window);
