/*
 * Nuage Games - code joueur : les parties d'un joueur, retrouvées sur tous ses téléphones.
 * ng.codes = { nom sur ce téléphone: { code, vu: dernier numéro reçu, todo: parties à envoyer, auto: envoi après chaque jeu, nom: pseudo changé } }
 * Chargé par la page Statistiques, par « Tes données », et par mesures.js dans les jeux si ce téléphone garde un code.
 */
(function (w) {
  'use strict';
  const NG = w.NuageGames, MAX = 3000;
  const all = function () { return NG.store.get('codes', {}); };
  /** Modifie un code en repartant de ce qui est enregistré : une partie a pu s'ajouter entre-temps. */
  const edit = function (n, f) { const c = all(); if (c[n]) { f(c[n]); NG.store.set('codes', c); } };
  const okNom = function (n) { return typeof n === 'string' && n.trim() === n && n.length > 0 && n.length <= 16 && n !== '__proto__' && !/^joueur \d+$/i.test(n); };
  const okMesures = function (m) { return !!m && typeof m === 'object' && !Array.isArray(m) && Object.keys(m).every(function (k) { return k.length < 60 && k !== '__proto__' && Number.isFinite(m[k]) && m[k] >= 0; }); };
  const why = function (r) { return ({ 404: 'inconnu', 429: 'trop' })[r.status] || (r.status ? 'panne' : 'reseau'); };
  const visage = function (n) { const p = NG.store.get('players', []).find(function (x) { return x.n === n; }); return p && Number.isInteger(p.c) ? p.c : 0; };

  /** Range les parties reçues : complète une partie connue, ou l'ajoute. */
  function ranger(n, l) {
    if (!l.length) return;
    const log = NG.store.get('log', []), by = new Map(log.map(function (e) { return [e.id, e]; }));
    l.forEach(function (x) {
      if (!x || typeof x.id !== 'string' || typeof x.g !== 'string' || !Number.isFinite(x.t) || !okMesures(x.m)) return;
      let e = by.get(x.id);
      if (!e) { e = { id: x.id, g: x.g, t: x.t, p: {} }; log.push(e); by.set(x.id, e); }
      if (!e.p[n]) e.p[n] = x.m;
    });
    log.sort(function (a, b) { return a.t - b.t; }); NG.store.set('log', log.slice(-MAX));
  }

  const running = {};
  /** Échange complet pour un joueur. Rend '' ou la raison de l'échec. */
  function sync(n) {
    if (running[n]) return running[n];
    const tour = function (left) {
      const c = all()[n]; if (!c) return Promise.resolve('inconnu');
      const ids = c.todo.slice(0, 200), log = NG.store.get('log', []), sent = {};
      const parties = log.filter(function (e) { return ids.includes(e.id) && e.p[n]; }).map(function (e) { sent[e.id] = JSON.stringify(e.p[n]); return { id: e.id, g: e.g, t: e.t, m: e.p[n] }; });
      const body = { code: c.code, vu: c.vu, parties: parties }; if (c.nom) { body.pseudo = n; body.face = visage(n); }
      return NG.registre('/joueurs', body).then(function (r) {
        if (r.status === 404) { const x = all(); delete x[n]; NG.store.set('codes', x); NG.store.set('code.perdu', n); return 'inconnu'; }
        if (r.status !== 200) return why(r);
        ranger(n, r.data.parties || []);
        const now = NG.store.get('log', []);
        edit(n, function (k) {
          k.vu = r.data.vu; k.t = Date.now(); if (body.pseudo) delete k.nom;
          /* une partie complétée pendant l'envoi repartira */
          k.todo = k.todo.filter(function (id) { const e = now.find(function (x) { return x.id === id; }); return !ids.includes(id) || (sent[id] && e && e.p[n] && JSON.stringify(e.p[n]) !== sent[id]); });
        });
        const more = r.data.suite || (all()[n] || { todo: [] }).todo.length;
        return more && left ? tour(left - 1) : '';
      });
    };
    return (running[n] = tour(40).finally(function () { delete running[n]; }));
  }
  const idsOf = function (n) { return NG.store.get('log', []).filter(function (e) { return e.p[n]; }).map(function (e) { return e.id; }); };
  const garder = function (n, code) { const c = all(); c[n] = { code: code, vu: 0, todo: idsOf(n), auto: true }; NG.store.set('codes', c); };

  NG.codes = {
    okNom: okNom, okMesures: okMesures, sync: sync,
    of: function (n) { return all()[n] || null; },
    noms: function () { return Object.keys(all()); },
    /** RVK7M4TWQ2NH → RVK7-M4TW-Q2NH */
    lisible: function (c) { return c.replace(/(.{4})(?=.)/g, '$1-'); },
    creer: function (n) {
      return NG.registre('/joueurs', { pseudo: n, face: visage(n) }).then(function (r) { if (r.status !== 200 || !r.data.code) return why(r); garder(n, r.data.code); return sync(n).then(function () { return ''; }); });
    },
    /** À qui est ce code ? Rend { pseudo, face, n } ou { error }. */
    lire: function (code) { return NG.registre('/joueurs/lire', { code: code }).then(function (r) { return r.status === 200 ? r.data : { error: why(r) }; }); },
    /** Relie ce code au joueur n de ce téléphone, créé au besoin. */
    adopter: function (n, code, face) {
      const l = NG.store.get('players', []); n = NG.addPlayer(n);
      if (!l.some(function (p) { return p.n === n; }) && Number.isInteger(face)) NG.store.set('players', NG.store.get('players', []).map(function (p) { return p.n === n ? Object.assign(p, { c: face }) : p; }));
      garder(n, code.toUpperCase().replace(/[\s-]/g, '')); return sync(n);
    },
    /** Après une partie, ou à l'ouverture des statistiques. */
    envoyer: function () { return Promise.all(Object.keys(all()).filter(function (n) { return all()[n].auto; }).map(sync)); },
    auto: function (n, on) { edit(n, function (c) { c.auto = on; }); },
    renommer: function (a, b) { const c = all(); if (c[a] && a !== b) { c[b] = Object.assign(c[a], { nom: true }); delete c[a]; NG.store.set('codes', c); } },
    oublier: function (n) { const c = all(); delete c[n]; NG.store.set('codes', c); },
    /** Parties ajoutées par un fichier : à envoyer aussi. */
    tout: function () { Object.keys(all()).forEach(function (n) { edit(n, function (c) { c.todo = idsOf(n); }); }); },
    /** Efface le code et ses parties sur le serveur ; celles de ce téléphone restent. */
    effacer: function (code) {
      code = code.toUpperCase().replace(/[\s-]/g, '');
      return NG.registre('/joueurs/effacer', { code: code }).then(function (r) {
        if (r.status !== 200 && r.status !== 404) return why(r);
        Object.keys(all()).forEach(function (n) { if (all()[n].code === code) NG.codes.oublier(n); });
        return r.status === 404 ? 'inconnu' : '';
      });
    }
  };
  if (!/^(statistiques|donnees)(\.html)?$/.test(location.pathname.split('/').pop())) NG.codes.envoyer();
})(window);
