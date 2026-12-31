/*
 * Nuage Games - salons : une partie, plusieurs téléphones.
 * Entrée (créer, rejoindre), salle d'attente (QR code, joueurs) et connexion au serveur (dossier server/).
 * Le jeu ne reçoit que son état : NG.salon({ …, onState(état, envoyer) }).
 */
(function (w) {
  'use strict';
  const NG = w.NuageGames;
  /**
   * Adresse du serveur, sans barre finale : https://nuage-games-salons.<compte>.workers.dev
   * Tant qu'elle est vide, le mode « Chacun son téléphone » n'apparaît nulle part.
   */
  const SERVER = 'https://nuage-games-salons.nuage-games.workers.dev';
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  NG.salonURL = local ? NG.store.get('salon.serveur', SERVER) : SERVER;

  const WHY = {
    inconnu: 'Cette partie n’existe pas ou elle est terminée. Vérifie le code.',
    complet: 'Cette partie est complète.',
    commence: 'La partie a déjà commencé. Tu pourras entrer quand elle sera finie.',
    pris: 'Ce prénom est déjà pris dans cette partie. Choisis-en un autre.',
    prenom: 'Entre ton prénom.',
    retire: 'La personne qui mène la partie t’a retiré de la liste.',
    parti: 'La partie a continué sans toi. Tu peux rejoindre la suivante.',
    ailleurs: 'Tu joues maintenant dans une autre fenêtre.',
    reseau: 'Impossible de joindre le serveur. Vérifie ta connexion à Internet, puis réessaie.'
  };
  const FINAL = ['inconnu', 'retire', 'parti'];   /* refus après lesquels ce téléphone oublie la partie */

  /**
   * o.game, o.min     nom du jeu côté serveur, nombre de joueurs pour commencer
   * o.setup           section de départ : le choix du mode y est ajouté, le reste est caché en mode salon, sauf les éléments data-both
   * o.best            mode le plus adapté au jeu, « un » ou « salon » : la page s'ouvre dessus, avec la mention « Conseillé »
   * o.first           mode ouvert à la place du mode conseillé (facultatif)
   * o.one             phrase affichée sous « Un seul téléphone » (facultatif)
   * o.only            vrai si le jeu ne se joue qu'à plusieurs téléphones : pas de choix du mode
   * o.table           jeu de plateau : { create, join, wait }, textes des boutons d'entrée et de l'attente. Les téléphones ne sont pas
   *                   des joueurs : pas de prénom à l'entrée, le serveur nomme les places, et la salle d'attente compte des téléphones
   * o.options()       réglages choisis sur ce téléphone ; o.describe(réglages) : la phrase affichée dans la salle d'attente
   * o.show(section)   affiche une section du jeu, ou la salle d'attente
   * o.onState(état)   appelé à chaque changement pendant une partie ; état.g vient du serveur, état.fresh = premier état reçu
   * o.onReply(m)      réponse du serveur à ce seul téléphone (refus expliqué, fichier demandé)
   * o.onLeave()       le téléphone a quitté le salon
   * o.players         liste des joueurs du jeu : remplacée par ceux du salon pendant la partie, puis remise en place
   * Renvoie null si aucun serveur n'est renseigné, sinon { send, leave, state, sync, once }.
   * once(clé) : vrai une seule fois par clé, sur le téléphone du créateur ou d'un joueur qui a un code joueur ; sert à enregistrer les statistiques.
   */
  /** « de Tom », « d’Alice » */
  NG.de = function (n) { return (/^[aeiouyhàâéèêëîïôöùûü]/i.test(n) ? 'd’' : 'de ') + n; };

  /** Qui a fini, qui on attend : une pastille par joueur. done et away : un booléen par place. */
  NG.salonCrew = function (s, done, away) {
    return '<div class="await">' + s.players.map(function (p, i) {
      const out = away && away[i];
      return '<span class="' + (done[i] ? 'ok' : out ? 'away' : '') + '">' + NG.avatar(p.name, i) + '<small>' + NG.esc(p.name) + '</small><i>' + (done[i] ? 'Prêt' : out ? 'Absent' : '…') + '</i></span>';
    }).join('') + '</div>';
  };

  NG.salon = function (o) {
    if (!NG.salonURL) return null;
    const esc = NG.esc, el = function (tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
    const solo = o.only ? [] : Array.from(o.setup.children).filter(function (e) { return e.tagName !== 'H2' && !e.hasAttribute('data-both'); });

    /* ---------- Entrée ---------- */
    const modeBox = el('div'), door = el('div', 'door hide',
      '<form><label for="sname">Ton prénom</label><input type="text" id="sname" maxlength="16" autocomplete="off" placeholder="Prénom">' +
      '<div class="code-row"><label for="scode">Code de la partie</label><input type="text" id="scode" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="4 lettres"></div>' +
      '<p class="serr" role="alert"></p><div class="actions"><button type="submit" class="big-btn"></button><button type="button" class="alt"></button></div></form>');
    o.setup.querySelector('h2').after(modeBox, door);
    const form = door.firstChild, nameIn = form.querySelector('#sname'), codeIn = form.querySelector('#scode'), codeRow = form.querySelector('.code-row'),
      err = form.querySelector('.serr'), go = form.querySelector('.big-btn'), swap = form.querySelector('.alt');
    const room = el('section', 'card hide salon',
      '<div class="invite"><div class="qr" role="img" aria-label="QR code pour rejoindre la partie"></div><div><p>Scannez, ou entrez le code</p><p class="code"></p><button type="button" class="alt share">Envoyer le lien</button></div></div>' +
      '<h2 class="count"></h2><div class="chips"></div><p class="note"></p><div class="actions duo"><button type="button" class="big-btn"></button><button type="button" class="alt quit">Quitter</button></div>');
    o.setup.after(room);
    const bar = el('div', 'sbar hide'); bar.setAttribute('role', 'status'); document.body.appendChild(bar);

    let joining = false, busy = false;
    const invited = (new URLSearchParams(location.search).get('salon') || '').toUpperCase();
    const best = o.best || 'un', first = o.first || best;
    const tag = function (v) { return v === best ? 'Conseillé' : ''; };
    const mode = o.only ? null : NG.modes(modeBox, {
      def: first, choices: [['un', 'Un seul téléphone', o.one || '', tag('un')], ['salon', 'Chacun son téléphone', 'Chacun a besoin d’Internet.', tag('salon')]],
      onChange: function (v) { setMode(v === 'salon'); }
    });
    function setMode(on) { solo.forEach(function (e) { e.classList.toggle('hide', on); }); door.classList.toggle('hide', !on); err.textContent = ''; if (!on) cancel(); draw(); }
    /** Choisit le mode comme si on touchait son bouton. */
    function pick(on) { if (!o.only) modeBox.querySelectorAll('button')[on ? 1 : 0].click(); setMode(on || !!o.only); }
    /** Abandonne une connexion qui n'a pas encore abouti. */
    function cancel() { if (me && !state) { drop(); me = null; busy = false; bar.classList.add('hide'); } }
    function draw() {
      codeRow.classList.toggle('hide', !joining);
      go.textContent = busy ? 'Connexion…' : joining ? 'Rejoindre la partie' : o.table ? o.table.create : 'Créer une partie'; go.disabled = busy;
      swap.textContent = joining ? (o.table ? o.table.create : 'Créer une partie') : o.table ? o.table.join : 'Rejoindre avec un code';
    }
    nameIn.value = NG.store.get('moi', '');
    swap.onclick = function () { joining = !joining; err.textContent = ''; draw(); if (joining) codeIn.focus(); };
    if (o.table) { nameIn.hidden = true; form.querySelector('[for=sname]').hidden = true; }
    form.onsubmit = function (e) {
      e.preventDefault(); if (busy) return;
      const name = o.table ? '' : nameIn.value.trim(), code = codeIn.value.trim().toUpperCase();
      if (!name && !o.table) { err.textContent = WHY.prenom; nameIn.focus(); return; }
      if (joining && !/^[A-Z]{4}$/.test(code)) { err.textContent = 'Le code a 4 lettres.'; codeIn.focus(); return; }
      if (name) NG.store.set('moi', name); err.textContent = ''; busy = true; draw();
      if (joining) { join(code, name); return; }
      fetch(NG.salonURL + '/salons?jeu=' + o.game, { method: 'POST' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) { join(d.code, name, true); }).catch(function () { stop('reseau'); });
    };

    /* ---------- Connexion ---------- */
    /* me = { code, token, name, in } : token est secret, il rend sa place à ce téléphone après une coupure */
    let me = null, ws = null, state = null, tries = 0, retry = 0, beat = 0, heard = 0, mine = false, fresh = true, auto = false;
    const link = function () { return location.origin + location.pathname + '?salon=' + me.code; };
    function token() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
    function join(code, name, creator) { me = { code: code, token: token(), name: name, in: false }; mine = !!creator; tries = 0; fresh = true; open(); }
    function open() {
      clearTimeout(retry); clearInterval(beat);
      const s = ws = new WebSocket(NG.salonURL.replace(/^http/, 'ws') + '/salons/' + me.code);
      heard = Date.now();
      s.onopen = function () { s.send(JSON.stringify({ t: 'hello', token: me.token, name: me.name, back: me.in })); };
      s.onmessage = function (e) {
        if (s !== ws) return;
        heard = Date.now();
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (m.t === 'no') stop(m.why); else if (m.t === 'state') receive(m); else if (o.onReply && state) o.onReply(m);
      };
      s.onclose = function () { if (s === ws) lost(); };
      beat = setInterval(function () {
        if (s !== ws) return;
        /* aucun signe du serveur : la connexion est morte, même si le téléphone ne le sait pas encore */
        if (Date.now() - heard > 14000) return lost();
        if (s.readyState === 1) s.send('ping');
      }, 5000);
    }
    function drop() { clearTimeout(retry); clearInterval(beat); const s = ws; ws = null; if (s) try { s.close(); } catch (e) { /* déjà fermé */ } }
    function lost() {
      drop();
      if (!me) return;
      if (!me.in && ++tries > 2) return stop('reseau');
      if (me.in) { tries++; bar.textContent = 'Connexion perdue, on réessaie…'; bar.classList.remove('hide'); }
      retry = setTimeout(open, Math.min(5000, 400 * Math.pow(2, tries - 1)));
    }
    /* au réveil du téléphone ou au retour du réseau, on n'attend pas le prochain essai */
    function wake() {
      if (!me || document.visibilityState !== 'visible') return;
      if (!ws) open();
      else if (ws.readyState === 1) {
        const s = ws, t = Date.now(); s.send('ping');
        setTimeout(function () { if (s === ws && heard < t) { drop(); open(); } }, 2500);
      }
    }
    document.addEventListener('visibilitychange', wake); w.addEventListener('online', wake); w.addEventListener('pageshow', wake);

    function receive(m) {
      const first = !state; me.in = true; tries = 0; busy = auto = false; bar.classList.add('hide'); state = m;
      if (first) { NG.store.set('salon', Object.assign({ game: o.game, t: Date.now() }, me)); history.replaceState(null, '', link()); NG.keepAwake(true); }
      if (first && mine) send({ t: 'opts', opts: o.options() });
      mine = false; m.fresh = fresh;
      if (NG.mesure && m.g) { NG.mesure.salon({ id: m.gid, rec: m.rec }); if (!o.table) NG.mesure.joueurs(m.players.length); }
      if (m.g) { fresh = false; seat(m.players.map(function (p) { return p.name; })); o.onState(m); } else { fresh = true; lobby(m); }
    }
    let table = null;
    function seat(names) {
      if (!o.players) return;
      if (names && !table) table = o.players.slice();
      if (names || table) o.players.splice.apply(o.players, [0, o.players.length].concat(names || table));
      if (!names) table = null;
    }
    /* Le téléphone du créateur enregistre tout le monde. Les autres n'enregistrent que leur joueur, s'il a un code joueur ici. */
    function once(k) {
      if (!state || NG.store.get('salon.rec', '') === k) return false;
      const me = state.players[state.me], seul = state.rec || o.table || !me ? '' : Object.keys(NG.store.get('codes', {})).find(function (n) { return n.toLowerCase() === me.name.toLowerCase(); });
      if (!state.rec && !seul) return false;
      NG.store.set('salon.rec', k); NG.partage = { id: k, seul: seul };
      setTimeout(function () { NG.partage = null; }, 0);
      return true;
    }
    function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
    /** Fin de la connexion : retour à l'entrée, avec la raison. */
    function stop(why) {
      const code = me && me.code, quiet = auto && !invited; auto = false;
      drop(); me = null; state = null; busy = false; bar.classList.add('hide'); NG.keepAwake(false);
      if (!why || FINAL.includes(why)) NG.store.set('salon', null);
      history.replaceState(null, '', location.pathname);
      seat(null);
      if (NG.mesure) NG.mesure.salon(null);
      if (o.onLeave) o.onLeave();
      /* la partie d'hier n'existe plus : on revient simplement au choix de départ */
      if (quiet && FINAL.includes(why)) { pick(first === 'salon'); return; }
      joining = !!why && !!code; if (code) codeIn.value = why ? code : '';
      setMode(true); err.textContent = why ? WHY[why] || WHY.reseau : ''; o.show(o.setup);
    }
    function leave() { send({ t: 'leave' }); stop(); }

    /* ---------- Salle d'attente ---------- */
    let drawn = '';
    function qr(code) {
      if (drawn === code) return; drawn = code;
      const box = room.querySelector('.qr'); box.innerHTML = '';
      const paint = function () { const q = w.qrcode(0, 'M'); q.addData(link()); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); };
      if (w.qrcode) return paint();
      const s = document.createElement('script'); s.src = 'shared/js/qrcode.js'; s.onload = function () { if (me) paint(); }; s.onerror = function () { drawn = ''; }; document.head.appendChild(s);
    }
    function lobby(m) {
      const boss = m.me === m.host, n = m.players.length, lead = m.players[m.host].name;
      qr(me.code); room.querySelector('.code').textContent = me.code;
      room.querySelector('.count').innerHTML = o.table ? n + ' téléphone' + (n > 1 ? 's' : '') + ' sur ' + o.min + (boss ? '' : ' <small>' + o.table.wait + '</small>') :
        n + (n > 1 ? ' joueurs' : ' joueur') + (boss ? '' : ' <small>On attend que ' + esc(lead) + ' lance la partie</small>');
      room.querySelector('.chips').innerHTML = m.players.map(function (p, i) {
        const kick = boss && i !== m.me;
        return '<span class="' + (p.off ? 'away' : '') + '"' + (kick ? ' role="button" tabindex="0" data-i="' + i + '" aria-label="Retirer ' + esc(p.name) + '"' : '') + '>' + (o.table ? '' : NG.avatar(p.name, i)) + esc(p.name) +
          (i === m.me ? (o.table ? ' (ce téléphone)' : ' (toi)') : p.off ? ' (absent)' : '') + (kick ? ' <i class="x" aria-hidden="true">✕</i>' : '') + '</span>';
      }).join('');
      room.querySelector('.note').textContent = o.describe(m.opts);
      const b = room.querySelector('.big-btn');
      b.classList.toggle('hide', !boss); b.disabled = n < o.min; b.textContent = n < o.min ? 'On attend les autres' : 'Commencer';
      o.show(room);
    }
    room.querySelector('.big-btn').onclick = function () { NG.tap(12); send({ t: 'start' }); };
    room.querySelector('.quit').onclick = leave;
    const chips = room.querySelector('.chips');
    chips.onclick = function (e) { const s = e.target.closest('[data-i]'); if (s && state) send({ t: 'kick', i: +s.dataset.i, name: state.players[+s.dataset.i].name }); };
    chips.onkeydown = function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.i !== undefined) { e.preventDefault(); e.target.click(); } };
    room.querySelector('.share').onclick = function () {
      const b = this, url = link(), said = function (t) { b.textContent = t; setTimeout(function () { b.textContent = 'Envoyer le lien'; }, 2500); };
      if (navigator.share) navigator.share({ title: document.title, text: 'Rejoins la partie ' + me.code, url: url }).catch(function () { /* annulé */ });
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { said('Lien copié'); }, function () { said('Copie impossible'); });
      else said('Copie impossible');
    };

    /* ---------- Arrivée sur la page : retour dans sa partie, ou invitation ---------- */
    const old = NG.store.get('salon', null);
    if (old && old.game === o.game && Date.now() - old.t < 2 * 3600e3 && (!invited || invited === old.code)) {
      pick(true);
      me = { code: old.code, token: old.token, name: old.name, in: true }; busy = auto = true; draw(); open();
    } else if (/^[A-Z]{4}$/.test(invited)) {
      joining = true; codeIn.value = invited; pick(true); go.textContent = 'Rejoindre la partie ' + invited;
    } else if (o.only || first === 'salon') setMode(true);
    return { send: send, leave: leave, state: function () { return state; }, sync: function () { if (state && !state.g && state.me === state.host) send({ t: 'opts', opts: o.options() }); }, mode: mode, once: once };
  };
})(window);
