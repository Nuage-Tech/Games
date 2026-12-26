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
        return '<span data-i="' + i + '" role="button" tabindex="0" aria-label="Retirer ' + NG.esc(p) + '">' + NG.esc(p) + ' ✕</span>';
      }).join('');
      $('start').disabled = o.players.length < o.min;
      const others = NG.roster().filter(function (p) { return !has(p.n); });
      saved.innerHTML = others.length && o.players.length < max
        ? '<p>Joueurs enregistrés</p>' + others.map(function (p) { return '<button type="button" data-n="' + NG.esc(p.n) + '">＋ ' + NG.esc(p.n) + '</button>'; }).join('')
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
      const i = e.target.dataset.i;
      if (i !== undefined) { o.players.splice(+i, 1); chips(); }
    };
    $('start').addEventListener('click', function () { NG.setGroup(o.players); });
    NG.group().slice(0, max).forEach(add);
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
  NG.group = function () { return NG.store.get('group', []); };
  NG.setGroup = function (names) { NG.store.set('group', names.filter(function (n) { return !anon(n); })); };
  /** Ajoute les mesures m à l'objet a (créé au besoin) et le renvoie. */
  NG.tally = function (a, m) {
    a = a || {};
    Object.keys(m).forEach(function (k) { a[k] = k[0] === '^' ? Math.max(a[k] || 0, m[k]) : (a[k] || 0) + m[k]; });
    return a;
  };
  /**
   * Partie en cours d'enregistrement pour un jeu. L'entrée est créée au premier add(), puis complétée.
   * add(nom, mesures) : nom vide = mesure sans joueur. end() : le prochain add() ouvrira une nouvelle partie.
   */
  NG.session = function (game) {
    let id = null;
    return {
      add: function (name, m) {
        const log = NG.store.get('log', []);
        let e = id && log.find(function (x) { return x.id === id; });
        if (!e) {
          id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
          e = { id: id, g: game, t: Date.now(), p: {} }; log.push(e);
        }
        if (anon(name)) e.x = NG.tally(e.x, m);
        else { name = NG.addPlayer(name); e.p[name] = NG.tally(e.p[name], m); }
        NG.store.set('log', log.slice(-MAX_LOG));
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
      '.ng-saved p{margin:10px 0 2px;font-size:.9rem;opacity:.85}' +
      '.ng-saved button,.ng-who button{font:600 .95rem/1.2 system-ui,sans-serif!important;min-height:44px;margin:3px!important;padding:8px 14px!important;border-radius:999px;' +
      'background:rgba(0,0,0,.28);color:#fff;border:1px solid rgba(255,255,255,.35);cursor:pointer;width:auto;box-shadow:none}' +
      '.ng-who{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0;margin:10px auto;font:600 .95rem system-ui,sans-serif}' +
      '.ng-who>span{margin-right:6px}' +
      '.ng-who button[aria-pressed=true]{background:#fff;color:#1c1840;border-color:#fff}' +
      '.ng-who form{display:flex;align-items:center}' +
      '.ng-who input{font:16px system-ui,sans-serif;width:130px;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.5);background:rgba(0,0,0,.35);color:#fff}';
    document.head.appendChild(css);
  }
  /**
   * Choix du joueur dans les jeux sans liste de joueurs : pastilles des joueurs connus, et « ＋ » pour en ajouter un.
   * els : conteneurs où l'afficher. o.label : texte devant. o.keep : false pour ne pas reprendre le dernier choix.
   * Renvoie { name(), clear() } ; name() est vide si personne n'est choisi (la partie compte alors sans joueur).
   */
  NG.who = function (els, o) {
    o = o || {};
    let cur = o.keep === false ? '' : NG.store.get('who', ''), adding = null;
    playerCss();
    if (cur && !NG.roster().some(function (p) { return p.n === cur; })) cur = '';
    function draw() {
      const g = NG.group(), r = NG.roster().map(function (p) { return p.n; });
      /* le dernier groupe d'abord ; huit pastilles au plus */
      const list = r.filter(function (n) { return g.includes(n); }).concat(r.filter(function (n) { return !g.includes(n); })).slice(0, 8);
      if (cur && !list.includes(cur)) list[list.length - 1] = cur;
      list.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
      els.forEach(function (el) {
        el.className = 'ng-who'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', o.label || 'Qui joue ?');
        el.innerHTML = '<span>' + NG.esc(o.label || 'Qui joue ?') + '</span>' + list.map(function (n) {
          return '<button type="button" data-n="' + NG.esc(n) + '" aria-pressed="' + (n === cur) + '">' + NG.esc(n) + '</button>';
        }).join('') + (adding === el
          ? '<form><input maxlength="16" placeholder="Prénom" aria-label="Prénom du joueur" autocomplete="off"><button>OK</button></form>'
          : '<button type="button" data-add aria-label="Ajouter un joueur">＋' + (list.length ? '' : ' Ajouter un joueur') + '</button>');
      });
    }
    function pick(n) { cur = n; if (o.keep !== false) NG.store.set('who', n); draw(); }
    els.forEach(function (el) {
      el.onclick = function (e) {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.add !== undefined) { adding = el; draw(); el.querySelector('input').focus(); }
        else if (b.dataset.n) { const n = b.dataset.n; pick(n === cur ? '' : n); const f = Array.from(el.querySelectorAll('button')).find(function (x) { return x.dataset.n === n; }); if (f) f.focus(); }
      };
      el.onsubmit = function (e) {
        e.preventDefault();
        const v = el.querySelector('input').value.trim(); adding = null;
        if (anon(v)) draw(); else pick(NG.addPlayer(v));
      };
      /* les raccourcis clavier du jeu ne doivent pas réagir à la saisie */
      el.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Escape' && adding) { adding = null; draw(); } };
    });
    draw();
    return { name: function () { return cur; }, clear: function () { cur = ''; draw(); } };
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
        '.ng-modes{margin:0 auto 14px;font:600 1rem/1.3 system-ui,sans-serif;text-align:center}' +
        '.ng-modes div{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}' +
        '.ng-modes button{font:inherit!important;min-height:44px;margin:0!important;padding:8px 16px!important;border-radius:999px;cursor:pointer;' +
        'background:rgba(0,0,0,.28);color:#fff;border:1px solid rgba(255,255,255,.35);box-shadow:none}' +
        '.ng-modes button[aria-checked=true]{background:#ffb703;color:#222;border-color:#ffb703}' +
        '.ng-modes p{margin:8px 0 0;font-weight:400;font-size:.9rem;opacity:.85}.ng-modes p:empty{display:none}';
      document.head.appendChild(modesCss);
    }
    el.className = 'ng-modes';
    const box = document.createElement('div'), note = document.createElement('p');
    box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', o.label || 'Mode de jeu');
    el.appendChild(box); el.appendChild(note);
    const btns = o.choices.map(function (c) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = c[1]; b.setAttribute('role', 'radio');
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
      'border-radius:999px;background:#ffb703;color:#222;font:800 1.1rem system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)';
    document.body.appendChild(b);
    setTimeout(function () { b.remove(); }, 1800);
    NG.announce(text);
    NG.beep(880, 0.15); setTimeout(function () { NG.beep(660, 0.25); }, 200);
    if (NG.soundOn() && navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) { /* ignoré */ } }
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
  /* Panneau « Aide et réglages » (bouton ? flottant)                    */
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
      '.ng-fab{position:fixed;right:12px;bottom:12px;z-index:90;width:44px;height:44px;min-height:44px;padding:0;margin:0;border-radius:50%;' +
      'background:#ffb703;color:#222;border:0;font:800 1.3rem system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45)}' +
      '.ng-ov{position:fixed;inset:0;z-index:96;background:rgba(5,3,20,.78);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '.ng-ov[hidden]{display:none}' +
      '.ng-box{max-width:460px;width:100%;max-height:90vh;overflow:auto;background:#1c1840;color:#fff;border:1px solid rgba(255,255,255,.25);' +
      'border-radius:20px;padding:20px;font:16px/1.5 system-ui,sans-serif;text-align:left}' +
      '.ng-box h2{font-size:1.2rem;margin:0 0 8px}.ng-box p{margin:0 0 14px;opacity:.9;white-space:pre-line}' +
      '.ng-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0;min-height:44px}' +
      '.ng-row select{font:inherit;padding:8px 10px;border-radius:10px;background:#0d0b24;color:#fff;border:1px solid rgba(255,255,255,.4);min-height:44px}' +
      '.ng-row input[type=checkbox]{width:24px;height:24px}' +
      '.ng-close{display:block;width:100%;margin:14px 0 0;padding:12px;min-height:44px;border:0;border-radius:999px;background:#ffb703;color:#222;font:700 1rem system-ui,sans-serif;cursor:pointer}' +
      'html.ng-big{font-size:125%}' +
      ':focus-visible{outline:3px solid #ffb703;outline-offset:2px}';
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
    const st = document.createElement('a'); st.href = 'statistiques.html'; st.textContent = '📊 Voir les statistiques';
    st.style.cssText = 'display:inline-block;padding:12px 0;color:#ffd166;font-weight:700';
    box.appendChild(st);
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
    document.body.appendChild(fab); document.body.appendChild(ov);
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
