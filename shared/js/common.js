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
   *           max (12 par défaut), onAdd(nom) appelé après chaque ajout,
   *           duo : jeu à deux ; la paire est mémorisée à part, sans toucher au dernier groupe.
   * Les joueurs sont enregistrés sur l'appareil : le dernier groupe est repris d'office, quel que soit le jeu,
   * et les autres joueurs connus sont proposés sous le formulaire.
   */
  NG.playerSetup = function (o) {
    const $ = function (id) { return document.getElementById(id); };
    const max = o.max || 12;
    const saved = document.createElement('div');
    saved.className = 'ng-saved'; $('chips').after(saved);
    playerCss();
    /* Accessibilité : champ étiqueté, pastilles atteignables et activables au clavier */
    $('name').setAttribute('aria-label', 'Prénom du joueur');
    function chips() {
      $('chips').innerHTML = o.players.map(function (p, i) {
        return '<span data-i="' + i + '" role="button" tabindex="0" aria-label="Retirer ' + NG.esc(p) + '">' + NG.avatar(p) + NG.esc(p) + ' <i class="x" aria-hidden="true">✕</i></span>';
      }).join('');
      $('start').disabled = o.players.length < o.min;
      const others = NG.roster().filter(function (p) { return !has(p.n); });
      saved.innerHTML = others.length && o.players.length < max
        ? '<p>Joueurs enregistrés</p>' + others.map(function (p) { return '<button type="button" data-n="' + NG.esc(p.n) + '">' + NG.avatar(p.n) + '＋ ' + NG.esc(p.n) + '</button>'; }).join('')
        : '';
    }
    const has = function (n) { return o.players.some(function (p) { return same(p, n); }); };
    function add(n) {
      if (!n || o.players.length >= max || has(n)) return;
      n = NG.addPlayer(n);
      o.players.push(n);
      if (o.onAdd) o.onAdd(n);
      chips();
    }
    saved.onclick = function (e) { const b = e.target.closest('button'); if (b) add(b.dataset.n); };
    $('chips').onkeydown = function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.i !== undefined) {
        e.preventDefault(); e.target.click();
      }
    };
    $('f').onsubmit = function (e) {
      e.preventDefault();
      add($('name').value.trim());
      $('name').value = '';
      $('name').focus();
    };
    $('chips').onclick = function (e) {
      const s = e.target.closest('[data-i]'), i = s ? s.dataset.i : undefined;
      if (i !== undefined) { o.players.splice(+i, 1); chips(); }
    };
    $('start').addEventListener('click', function () { if (NG.mesure) NG.mesure.joueurs(o.players.length); if (o.duo) NG.store.set('duo', o.players.slice()); else NG.setGroup(o.players); });
    (o.duo && NG.store.get('duo', []).length ? NG.store.get('duo', []) : NG.group()).slice(0, max).forEach(add);
    chips();
  };
  /* ------------------------------------------------------------------ */
  /* Préférences (localStorage, avec repli silencieux si indisponible)   */
  /* ------------------------------------------------------------------ */
  NG.store = {
    get: function (k, d) {
      try { const v = localStorage.getItem('ng.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem('ng.' + k, JSON.stringify(v)); } catch (e) { /* ignoré */ } }
  };

  /* ------------------------------------------------------------------ */
  /* Joueurs enregistrés et statistiques (sur cet appareil uniquement)   */
  /* ------------------------------------------------------------------ */
  /* ng.players : [{ n: nom, t: dernière utilisation }]   ng.group : noms du dernier groupe
     ng.log     : [{ id, g: jeu, t: date, p: { nom: mesures }, x: mesures sans joueur }], une entrée par partie.
     Mesures : nombres additionnés d'une partie à l'autre. Préfixe ^ = on garde le maximum ; « ok@Films » = détail par thème. */
  const MAX_LOG = 3000;
  const same = function (a, b) { return a.toLowerCase() === b.toLowerCase(); };
  const anon = function (n) { return !n || /^joueur \d+$/i.test(n); };   /* noms par défaut : jamais enregistrés */
  /** Joueurs connus, du plus récent au plus ancien. */
  NG.roster = function () { return NG.store.get('players', []).slice().sort(function (a, b) { return b.t - a.t; }); };
  /** Enregistre un joueur (ou met à jour sa date) et renvoie son nom tel qu'il est déjà connu. */
  NG.addPlayer = function (n) {
    n = String(n).trim().slice(0, 16);
    if (anon(n)) return n;
    const all = NG.store.get('players', []), p = all.find(function (x) { return same(x.n, n); });
    if (p) p.t = Date.now(); else all.push({ n: n, t: Date.now() });
    NG.store.set('players', all);
    return p ? p.n : n;
  };
  /* Avatar : un visage et une couleur par joueur, les mêmes dans tous les jeux. La couleur (c) est enregistrée avec le joueur. */
  const FACES = ['#2f6fed', '#e5484d', '#12805a', '#8e44ec', '#d9480f', '#0e7c86', '#c2256b', '#8a5a00', '#3b3b98', '#5b6475'];
  const EYES = ['<circle cx="22" cy="28" r="4"/><circle cx="42" cy="28" r="4"/>',
    '<path d="M17 30q5-8 10 0M37 30q5-8 10 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    '<circle cx="22" cy="28" r="4"/><path d="M37 28h10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'];
  const MOUTHS = ['<path d="M20 40q12 13 24 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    '<path d="M20 39h24q-2 13-12 13T20 39z"/>', '<path d="M23 43q9 6 19-3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    '<circle cx="32" cy="44" r="5"/>'];
  /** Numéro de visage d'un joueur : le premier libre au premier affichage, puis toujours le même. */
  function faceOf(n) {
    const all = NG.store.get('players', []), p = all.find(function (x) { return same(x.n, n); });
    if (!p) return String(n).split('').reduce(function (a, c) { return a + c.charCodeAt(0); }, 0) % 120;
    if (!Number.isInteger(p.c) || p.c < 0) {
      const used = all.map(function (x) { return x.c; });
      let k = 0; while (used.includes(k)) k++;
      p.c = k; NG.store.set('players', all);
    }
    return p.c;
  }
  NG.color = function (n) { return FACES[faceOf(n) % FACES.length]; };
  /** k : numéro de visage imposé, pour montrer le même sur tous les téléphones d'un salon. */
  NG.avatar = function (n, k) {
    if (k === undefined) k = faceOf(n);
    return '<i class="ng-av" aria-hidden="true"><svg viewBox="0 0 64 64" fill="#fff"><circle cx="32" cy="32" r="30" fill="' + FACES[k % FACES.length] + '" stroke="#fff" stroke-width="4"/>' +
      EYES[k % EYES.length] + MOUTHS[(k + (k / 12 | 0)) % MOUTHS.length] + '</svg></i>';
  };
  NG.group = function () { return NG.store.get('group', []); };
  NG.setGroup = function (names) { NG.store.set('group', names.filter(function (n) { return !anon(n); })); };
  /** Ajoute les mesures m à l'objet a (créé au besoin) et le renvoie. */
  NG.tally = function (a, m) {
    a = a || {};
    Object.keys(m).forEach(function (k) { a[k] = k[0] === '^' ? Math.max(a[k] || 0, m[k]) : (a[k] || 0) + m[k]; });
    return a;
  };
  /* L'historique peut peser des centaines de Ko et une manche l'écrit une fois par joueur : on garde sa dernière version
     lue, et on ne la relit en entier que si le texte enregistré a changé (autre onglet, sauvegarde rouverte, code joueur). */
  let logRaw = null, logDoc = null;
  function readLog() {
    let raw = null;
    try { raw = localStorage.getItem('ng.log'); } catch (e) { /* ignoré */ }
    return raw !== null && raw === logRaw ? logDoc : NG.store.get('log', []);
  }
  function writeLog(log) {
    logDoc = log.slice(-MAX_LOG); logRaw = JSON.stringify(logDoc);
    try { localStorage.setItem('ng.log', logRaw); } catch (e) { logRaw = null; /* plein ou indisponible : rien n'est gardé */ }
  }
  /**
   * Partie en cours d'enregistrement pour un jeu. L'entrée est créée au premier add(), puis complétée.
   * add(nom, mesures) : nom vide = mesure sans joueur. end() : le prochain add() ouvrira une nouvelle partie.
   */
  NG.session = function (game) {
    let id = null;
    return {
      add: function (name, m) {
        if (NG.mesure) NG.mesure.manche();
        /* NG.partage, posé par salon.js : { id } commun aux téléphones du salon ; { seul } n'enregistre que ce joueur */
        const at = NG.partage;
        if (at && at.seul && !same(at.seul, String(name || ''))) return;
        const log = readLog();
        let e = id && log.find(function (x) { return x.id === id; });
        if (!e) {
          id = at ? at.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
          e = { id: id, g: game, t: Date.now(), p: {} }; log.push(e);
        }
        if (anon(name)) e.x = NG.tally(e.x, m);
        else { name = NG.addPlayer(name); e.p[name] = NG.tally(e.p[name], m); }
        writeLog(log);
        /* joueur relié à un code : cette partie reste à envoyer (codes.js) */
        const codes = NG.store.get('codes', {}), c = !anon(name) && codes[name];
        if (c && !c.todo.includes(id)) { c.todo.push(id); NG.store.set('codes', codes); }
      },
      end: function () { id = null; }
    };
  };
  /**
   * Enregistre une partie terminée. scores : { nom: points }, extra : { nom: mesures }.
   * À plusieurs, d = partie disputée et v = victoire (partagée en cas d'égalité, aucune si tout le monde est à égalité).
   */
  NG.saveGame = function (game, scores, extra) {
    const s = NG.session(game), names = Object.keys(scores), vals = names.map(function (n) { return scores[n]; });
    if (NG.mesure) NG.mesure.joueurs(names.length);
    const top = Math.max.apply(null, vals), draw = vals.every(function (v) { return v === top; });
    names.forEach(function (n) {
      const m = NG.tally({ pts: scores[n] }, extra && extra[n] || {});
      if (names.length > 1) { m.d = 1; m.v = !draw && scores[n] === top ? 1 : 0; }
      s.add(n, m);
    });
  };

  let cssDone = false, modesCss = null;
  NG.playerCss = playerCss;
  function playerCss() {
    if (cssDone) return; cssDone = true;
    const css = document.createElement('style');
    css.textContent =
      '.ng-saved p{margin:14px 0 6px;font-size:.95rem;opacity:.85}' +
      '.ng-saved button,.ng-who button{display:inline-flex;align-items:center;gap:8px;font:700 1rem/1.2 Rubik,system-ui,sans-serif!important;min-height:44px!important;margin:3px!important;padding:4px 14px 4px 5px!important;' +
      'border-radius:999px!important;background:var(--chip,rgba(127,127,127,.25))!important;color:inherit!important;border:2px solid transparent;cursor:pointer;width:auto!important;box-shadow:none!important}' +
      '.ng-av{flex:none;display:inline-block;width:2.2em;height:2.2em;vertical-align:middle}.ng-av svg{display:block;width:100%;height:100%}' +
      '.ng-saved .ng-av,.ng-who .ng-av{width:34px;height:34px}' +
      '.ng-who{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0;margin:12px auto;font:600 1rem Rubik,system-ui,sans-serif}' +
      '.ng-who>span{width:100%;margin-bottom:4px}' +
      '.ng-who button[data-add]{padding:4px 15px!important}' +
      '.ng-who button[aria-pressed=true]{border-color:currentColor;background:transparent!important}' +
      '.ng-who form{display:flex;align-items:center}.ng-who form button{padding:4px 15px!important}' +
      '.ng-who input{font:600 16px Rubik,system-ui,sans-serif;width:130px;min-height:44px;padding:8px 14px;border-radius:999px;border:2px solid currentColor;background:transparent;color:inherit}';
    document.head.appendChild(css);
  }
  /**
   * Choix du joueur dans les jeux sans liste de joueurs : pastilles des joueurs connus, et « ＋ » pour en ajouter un.
   * els : conteneurs où l'afficher. o.label : texte devant. o.keep : false pour ne pas reprendre le dernier choix.
   * o.many : plusieurs joueurs à la fois, repris du dernier groupe commun aux jeux. o.onChange() : après chaque choix.
   * Renvoie { name(), names(), clear() } ; name() est vide si personne n'est choisi (la partie compte alors sans joueur).
   */
  NG.who = function (els, o) {
    o = o || {};
    const known = function (n) { return NG.roster().some(function (p) { return p.n === n; }); };
    let cur = (o.many ? NG.group() : o.keep === false ? [] : [NG.store.get('who', '')]).filter(known), adding = null;
    playerCss();
    function draw() {
      const g = NG.group(), r = NG.roster().map(function (p) { return p.n; });
      /* le dernier groupe d'abord ; huit pastilles au plus, sauf si davantage de joueurs sont choisis */
      const list = r.filter(function (n) { return g.includes(n); }).concat(r.filter(function (n) { return !g.includes(n); })).slice(0, 8);
      cur.forEach(function (n) {
        if (list.includes(n)) return;
        const k = list.length < 8 ? -1 : list.map(function (x) { return cur.includes(x); }).lastIndexOf(false);
        if (k < 0) list.push(n); else list[k] = n;
      });
      list.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
      els.forEach(function (el) {
        el.className = 'ng-who'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', o.label || 'Qui joue ?');
        el.innerHTML = '<span>' + NG.esc(o.label || 'Qui joue ?') + '</span>' + list.map(function (n) {
          return '<button type="button" data-n="' + NG.esc(n) + '" aria-pressed="' + cur.includes(n) + '">' + NG.avatar(n) + NG.esc(n) + '</button>';
        }).join('') + (adding === el
          ? '<form><input maxlength="16" placeholder="Prénom" aria-label="Prénom du joueur" autocomplete="off"><button>OK</button></form>'
          : '<button type="button" data-add aria-label="Ajouter un joueur">＋' + (list.length ? '' : ' Ajouter un joueur') + '</button>');
      });
    }
    /* touche un joueur : le choisit, ou le retire s'il l'était déjà */
    function pick(n) {
      const on = cur.includes(n);
      cur = o.many ? (on ? cur.filter(function (x) { return x !== n; }) : cur.concat(n)) : on ? [] : [n];
      if (o.many) NG.setGroup(cur); else if (o.keep !== false) NG.store.set('who', cur[0] || '');
      draw(); if (o.onChange) o.onChange();
    }
    els.forEach(function (el) {
      el.onclick = function (e) {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.add !== undefined) { adding = el; draw(); el.querySelector('input').focus(); }
        else if (b.dataset.n) { const n = b.dataset.n; pick(n); const f = Array.from(el.querySelectorAll('button')).find(function (x) { return x.dataset.n === n; }); if (f) f.focus(); }
      };
      el.onsubmit = function (e) {
        e.preventDefault();
        const v = el.querySelector('input').value.trim(); adding = null;
        const n = anon(v) ? '' : NG.addPlayer(v);
        if (!n || cur.includes(n)) draw(); else pick(n);
      };
      /* les raccourcis clavier du jeu ne doivent pas réagir à la saisie */
      el.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Escape' && adding) { adding = null; draw(); } };
    });
    draw();
    return { name: function () { return cur[0] || ''; }, names: function () { return cur.slice(); }, clear: function () { cur = []; draw(); } };
  };

  /**
   * Choix d'un mode ou d'un thème : boutons côte à côte, un seul actif, avec une ligne d'explication dessous.
   * o.id : réglage mémorisé (absent = jamais mémorisé). o.choices : [[valeur, libellé, explication], …].
   * o.keep(valeur) : renvoie false pour ne pas mémoriser cette valeur. o.onChange(valeur). Renvoie { value() }.
   */
  NG.modes = function (el, o) {
    const known = function (v) { return o.choices.some(function (c) { return c[0] === v; }); };
    let cur = o.id ? NG.opt(o.id, o.def) : o.def;
    if (!known(cur)) cur = o.def;
    if (!modesCss) {
      modesCss = document.createElement('style');
      modesCss.textContent =
        '.ng-modes{margin:0 auto 14px;font:700 1rem/1.3 Rubik,system-ui,sans-serif;text-align:center;width:100%}' +
        '.ng-modes div{display:flex;gap:4px;padding:5px;border-radius:18px;background:var(--chip,rgba(127,127,127,.25))}' +
        '.ng-modes button{flex:1;font:inherit!important;min-height:48px;margin:0!important;padding:6px 8px!important;border:0;border-radius:14px!important;cursor:pointer;' +
        'background:transparent!important;color:inherit!important;box-shadow:none!important}' +
        '.ng-modes button[aria-checked=true]{background:var(--hot,#ffc400)!important;color:var(--hot-ink,#1b1b3a)!important}' +
        '.ng-modes small{display:block;width:max-content;margin:3px auto 1px;padding:1px 9px;border:1.5px solid;border-radius:99px;font-size:.74rem;line-height:1.35}' +
        '.ng-modes p{margin:10px 0 0;font-weight:500;font-size:1rem;opacity:.86}.ng-modes p:empty{display:none}';
      document.head.appendChild(modesCss);
    }
    el.className = 'ng-modes';
    const box = document.createElement('div'), note = document.createElement('p');
    box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', o.label || 'Mode de jeu');
    el.appendChild(box); el.appendChild(note);
    const btns = o.choices.map(function (c) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = c[1] + ' ';
      if (c[3]) { const tag = document.createElement('small'); tag.textContent = c[3]; b.appendChild(tag); }
      b.setAttribute('role', 'radio');
      b.onclick = function () { pick(c[0]); };
      box.appendChild(b); return b;
    });
    function draw() {
      btns.forEach(function (b, i) {
        const on = o.choices[i][0] === cur;
        b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
        if (on) note.textContent = o.choices[i][2] || '';
      });
    }
    function pick(v) {
      if (v === cur) return;
      cur = v; draw();
      if (o.id && !(o.keep && o.keep(v) === false)) NG.store.set('opt.' + o.id, v);
      if (o.onChange) o.onChange(v);
    }
    box.onkeydown = function (e) {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const n = (btns.indexOf(document.activeElement) + d + btns.length) % btns.length;
      pick(o.choices[n][0]); btns[n].focus();
    };
    draw();
    return { value: function () { return cur; } };
  };

  /** Son et vibration activés ? (réglage commun, vrai par défaut) */
  NG.soundOn = function () { return NG.store.get('sound', true) !== false; };
  /** Valeur d'un réglage propre à un jeu (voir NG.panel). */
  NG.opt = function (id, def) { return NG.store.get('opt.' + id, def); };
  function applyBig() { document.documentElement.classList.toggle('ng-big', !!NG.store.get('big', false)); }
  applyBig();

  /* ------------------------------------------------------------------ */
  /* Son, vibration, annonce vocale, veille d'écran                      */
  /* ------------------------------------------------------------------ */
  let audioCtx;
  /** Bip court (fréquence en Hz, durée en s). Sans effet si le son est coupé. */
  NG.beep = function (f, d) {
    if (!NG.soundOn()) return;
    try {
      audioCtx = audioCtx || new (w.AudioContext || w.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.15, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + d);
      o.start(); o.stop(audioCtx.currentTime + d);
    } catch (e) { /* audio indisponible : ignoré */ }
  };
  let live;
  /** Annonce un texte aux lecteurs d'écran (zone aria-live invisible). */
  NG.announce = function (text) {
    if (!live) {
      live = document.createElement('div');
      live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
      live.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden';
      document.body.appendChild(live);
    }
    live.textContent = ''; setTimeout(function () { live.textContent = text; }, 30);
  };
  /** Signal de fin de chrono : bandeau visible, annonce, double bip et vibration (si autorisés). */
  NG.signal = function (text) {
    const b = document.createElement('div');
    b.textContent = text; b.setAttribute('aria-hidden', 'true');
    b.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:95;padding:10px 20px;' +
      'border-radius:18px;background:#1b1b3a;color:#fff;font:800 1.15rem Rubik,system-ui,sans-serif;border:3px solid #fff;white-space:nowrap;pointer-events:none';
    document.body.appendChild(b);
    setTimeout(function () { b.remove(); }, 1800);
    NG.announce(text);
    NG.beep(880, 0.15); setTimeout(function () { NG.beep(660, 0.25); }, 200);
    if (NG.soundOn() && navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) { /* ignoré */ } }
  };
  /* ------------------------------------------------------------------ */
  /* Chronos : ils passent 4 à 20 fois par seconde, la page ne doit bouger que si le texte change */
  /* ------------------------------------------------------------------ */
  /** Écrit un texte seulement s'il est différent : sinon le navigateur recalcule la page pour rien. */
  NG.text = function (el, t) { t = String(t); if (el.textContent !== t) el.textContent = t; };
  /** Secondes entières en « m:ss ». */
  NG.mmss = function (n) { return (n / 60 | 0) + ':' + String(n % 60).padStart(2, '0'); };
  /* ------------------------------------------------------------------ */
  /* Effets (tous ignorés si le téléphone demande moins d'animations)    */
  /* ------------------------------------------------------------------ */
  const calm = w.matchMedia('(prefers-reduced-motion:reduce)');
  NG.calm = function () { return calm.matches; };
  /** Anime un élément (Web Animations) : renvoie l'animation, ou null si les animations sont réduites. */
  NG.fx = function (el, frames, ms, easing) {
    return calm.matches || !el || !el.animate ? null : el.animate(frames, { duration: ms, easing: easing || 'ease-out' });
  };
  /** Petite vibration liée à un geste (Android ; sans effet sur iPhone). */
  NG.tap = function (ms) { if (NG.soundOn() && navigator.vibrate) { try { navigator.vibrate(ms || 8); } catch (e) { /* ignoré */ } } };
  /** Gerbe de confettis aux couleurs du jeu, retirée toute seule. draw(couleur) : dessin SVG à la place du rectangle. */
  NG.confetti = function (colors, n, draw) {
    if (calm.matches) return;
    const box = document.createElement('div'); box.className = 'ng-conf'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;inset:0;z-index:80;pointer-events:none;overflow:hidden';
    document.body.appendChild(box);
    for (let i = 0; i < (n || 44); i++) {
      const e = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 260;
      e.style.cssText = 'position:absolute;left:50%;top:40%;width:12px;height:18px;border-radius:3px;background:' + colors[i % colors.length];
      if (draw) { e.style.background = 'none'; e.style.width = e.style.height = 'auto'; e.innerHTML = draw(colors[i % colors.length]); }
      box.appendChild(e);
      const x = Math.cos(a) * d, y = Math.sin(a) * d - 120, t = Math.random() * 900 - 450;
      e.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1 },
        { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + t + 'deg)', opacity: 1, offset: .35, easing: 'ease-in' },
        { transform: 'translate(' + x * 1.25 + 'px,' + (y + 620) + 'px) rotate(' + t * 3 + 'deg)', opacity: 0 }],
      { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
    }
    setTimeout(function () { box.remove(); }, 2100);
  };
  /** Fait défiler un nombre jusqu'à sa valeur. show(v) écrit la valeur ; la dernière est toujours exacte. */
  NG.roll = function (from, to, ms, show) {
    if (calm.matches) { show(to); return; }
    const t0 = performance.now();
    (function step(now) {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      show(k === 1 ? to : from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  };
  /**
   * Bouton « quitter » des jeux où le téléphone est posé à plat : un premier toucher demande confirmation,
   * un second dans les deux secondes appelle fn(). Un doigt posé par mégarde n'arrête donc pas la partie.
   */
  NG.quit = function (btn, fn) {
    let t = 0;
    const label = btn.getAttribute('aria-label'), off = function () { clearTimeout(t); t = 0; btn.classList.remove('sure'); btn.setAttribute('aria-label', label); };
    btn.onclick = function () {
      if (t) { off(); fn(); return; }
      btn.classList.add('sure'); btn.setAttribute('aria-label', 'Toucher encore pour quitter'); t = setTimeout(off, 2000);
    };
  };
  let lock = null, wantLock = false;
  function takeLock() {
    if (!wantLock || lock || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      lock = l; l.addEventListener('release', function () { lock = null; });
    }).catch(function () { /* refusé : ignoré */ });
  }
  /** Empêche (true) ou autorise (false) la mise en veille de l'écran pendant une manche. */
  NG.keepAwake = function (on) {
    wantLock = !!on;
    if (on) takeLock(); else if (lock) { lock.release().catch(function () {}); lock = null; }
  };
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') takeLock(); });

  /* ------------------------------------------------------------------ */
  /* Panneau « Aide et réglages » (bouton ? de l'en-tête)                    */
  /* ------------------------------------------------------------------ */
  /**
   * o.rules   : texte des règles (quelques lignes)
   * o.options : [{ id, label, choices: [[valeur, libellé], …], def }] réglages propres au jeu
   * o.onChange: appelé après un changement de réglage (id, valeur)
   */
  NG.panel = function (o) {
    o = o || {};
    const css = document.createElement('style');
    css.textContent =
      '.ng-ov{position:fixed;inset:0;z-index:96;background:rgba(8,6,20,.72);display:flex;align-items:flex-end;justify-content:center}' +
      '.ng-ov[hidden]{display:none}' +
      '.ng-box{max-width:560px;width:100%;max-height:92vh;overflow:auto;background:#fff;color:#1b1b3a;border-radius:28px 28px 0 0;padding:24px 20px 26px;' +
      'font:500 16px/1.5 Rubik,system-ui,sans-serif;text-align:left;animation:ng-up .22s ease-out}' +
      '@keyframes ng-up{from{transform:translateY(60px);opacity:0}}' +
      '@media (min-width:700px) and (min-height:521px){.ng-ov{align-items:center}.ng-box{border-radius:28px}}' +
      '.ng-box h2{font:400 1.6rem/1.1 "Bagel Fat One",Rubik,sans-serif;margin:0 0 12px;color:#2b2bd6}.ng-box p{margin:0 0 14px;white-space:pre-line}' +
      '.ng-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0;min-height:48px;font-weight:700}' +
      '.ng-row select{font:600 1rem Rubik,sans-serif;padding:8px 10px;border-radius:12px;background:#eaf4ff;color:#1b1b3a;border:2px solid #1b1b3a;min-height:48px;max-width:58%}' +
      '.ng-row input[type=checkbox]{width:28px;height:28px;accent-color:#2b2bd6}' +
      '.ng-box a{color:#2b2bd6;font-weight:700;display:inline-block;padding:12px 0}' +
      '.ng-box :focus-visible{outline:3px solid #1b1b3a;outline-offset:2px}' +
      '.ng-say{display:block;width:100%;margin:0;padding:10px;min-height:52px;border:3px solid #2b2bd6;border-radius:18px;background:#fff;color:#2b2bd6;font:800 1.05rem Rubik,sans-serif;cursor:pointer;box-shadow:none}' +
      '.ng-close{display:block;width:100%;margin:10px 0 0;padding:12px;min-height:60px;border:0;border-radius:18px;background:#2b2bd6;color:#fff;font:800 1.1rem Rubik,sans-serif;cursor:pointer;box-shadow:0 6px 0 #17178a}' +
      '.ng-close:active{transform:translateY(5px);box-shadow:0 1px 0 #17178a}' +
      'html.ng-big{font-size:125%}';
    document.head.appendChild(css);

    const ov = document.createElement('div');
    ov.className = 'ng-ov'; ov.hidden = true;
    ov.innerHTML = '<div class="ng-box" role="dialog" aria-modal="true" aria-labelledby="ng-t"><h2 id="ng-t">Aide et réglages</h2><p id="ng-rules"></p><div id="ng-opts"></div></div>';
    const box = ov.firstChild;
    box.querySelector('#ng-rules').textContent = o.rules || '';
    const opts = box.querySelector('#ng-opts');
    function row(label, control) {
      const r = document.createElement('label'); r.className = 'ng-row';
      const s = document.createElement('span'); s.textContent = label;
      r.appendChild(s); r.appendChild(control); opts.appendChild(r);
    }
    (o.options || []).forEach(function (op) {
      const sel = document.createElement('select');
      op.choices.forEach(function (c) {
        const e = document.createElement('option'); e.value = String(c[0]); e.textContent = c[1]; sel.appendChild(e);
      });
      const cur = NG.opt(op.id, op.def);
      sel.value = String(cur);
      if (sel.value !== String(cur)) sel.value = String(op.def);
      sel.onchange = function () {
        const raw = sel.value, v = isNaN(+raw) ? raw : +raw;
        NG.store.set('opt.' + op.id, v);
        if (o.onChange) o.onChange(op.id, v);
      };
      row(op.label, sel);
    });
    const snd = document.createElement('input'); snd.type = 'checkbox'; snd.checked = NG.soundOn();
    snd.onchange = function () { NG.store.set('sound', snd.checked); };
    row('Son et vibration', snd);
    const big = document.createElement('input'); big.type = 'checkbox'; big.checked = !!NG.store.get('big', false);
    big.onchange = function () { NG.store.set('big', big.checked); applyBig(); };
    row('Grands caractères', big);
    if (NG.etoiles) box.appendChild(NG.etoiles('Ta note pour ce jeu'));
    const st = document.createElement('a'); st.href = 'statistiques.html'; st.textContent = 'Voir les statistiques';
    box.appendChild(st);
    if (NG.avis) {
      const av = document.createElement('button'); av.type = 'button'; av.className = 'ng-say'; av.textContent = 'Une idée, un bug ?';
      av.onclick = function () { closeP(); NG.avis(); };
      box.appendChild(av);
    }
    const close = document.createElement('button'); close.type = 'button'; close.className = 'ng-close'; close.textContent = 'Fermer';
    box.appendChild(close);

    const fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'ng-fab'; fab.textContent = '?';
    fab.setAttribute('aria-label', 'Aide et réglages'); fab.setAttribute('aria-haspopup', 'dialog');
    function openP() { ov.hidden = false; close.focus(); }
    function closeP() { ov.hidden = true; fab.focus(); }
    fab.onclick = openP; close.onclick = closeP;
    ov.onclick = function (e) { if (e.target === ov) closeP(); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) closeP(); });
    (document.querySelector('header') || document.body).appendChild(fab); document.body.appendChild(ov);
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
      'max-width:min(90vw,520px);padding:20px 24px;border-radius:24px;background:#fff;color:#1b1b3a;' +
      'border:4px solid #c4142a;font:16px/1.5 Rubik,system-ui,sans-serif;text-align:center';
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
