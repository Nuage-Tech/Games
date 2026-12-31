/*
 * Nuage Games - « Une idée, un bug ? » : le formulaire des joueurs, sur l'accueil et dans chaque jeu.
 * Le serveur (server/src/avis.js) en fait un ticket dans un dépôt GitHub privé.
 * Se suffit à lui-même : l'accueil ne charge pas common.js. Dans un jeu, à charger juste après common.js.
 * NG.avis() ouvre le formulaire ; tout élément [data-avis] aussi.
 */
(function (w) {
  'use strict';
  const NG = (w.NuageGames = w.NuageGames || {}), d = document;
  /* Même adresse que dans salon.js (vérifié par server/test/avis.test.js) */
  let SERVER = 'https://nuage-games-salons.nuage-games.workers.dev';
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) try { SERVER = JSON.parse(localStorage.getItem('ng.salon.serveur')) || SERVER; } catch (e) { /* ignoré */ }

  const WHY = {
    incomplet: 'Il manque quelque chose. Vérifie tes réponses.',
    long: 'Ton message est trop long. Raccourcis-le un peu.',
    trop: 'Beaucoup de messages sont déjà partis d’ici. Réessaie dans une heure.',
    ferme: 'Les messages ne sont pas encore ouverts. Réessaie plus tard.',
    panne: 'Ton message n’est pas parti. Réessaie dans un instant.',
    reseau: 'Impossible de joindre le serveur. Vérifie ta connexion à Internet, puis réessaie.'
  };
  const ASK = {
    bug: ['Que s’est-il passé ?', 'Ce que tu faisais, et ce que tu as vu.'],
    mieux: ['Qu’est-ce qui serait mieux ?', 'Une règle, un écran, un mot, un détail…'],
    jeu: ['Raconte ton idée de jeu', 'Le principe, à combien on joue, et comment on gagne.']
  };
  const slug = location.pathname.split('/').pop().replace(/\.html$/, ''), game = ['', 'index', 'statistiques', 'donnees', 'tableau'].includes(slug) ? '' : slug;

  /* Dernières erreurs techniques de la page : souvent la cause d'un bug */
  const errors = [];
  const note = function (t) { t = String(t || '').slice(0, 180); if (t && !errors.includes(t)) { errors.push(t); if (errors.length > 3) errors.shift(); } };
  w.addEventListener('error', function (e) { if (e.message) note(e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')'); });
  w.addEventListener('unhandledrejection', function (e) { note(e.reason && e.reason.message || e.reason); });

  let model = '';
  function context() {
    const on = Array.from(d.querySelectorAll('main>section[id],.flat[id]')).filter(function (e) { return e.offsetWidth; }).map(function (e) { return e.id; });
    return {
      ecran: (slug || 'index') + (on.length ? ', ' + on.join(' + ') : ''),
      modele: model, navigateur: navigator.userAgent,
      taille: w.innerWidth + ' × ' + w.innerHeight + (w.matchMedia('(orientation:landscape)').matches ? ', en paysage' : ', en portrait'),
      erreurs: errors.join(' ; ')
    };
  }

  /* Dans un Shadow DOM : le style des jeux n'atteint pas le formulaire, et inversement */
  const CSS = ':host{all:initial}' +
    '.ng-avis{position:fixed;inset:auto 0 0;width:100%;max-width:560px;max-height:92vh;max-height:92dvh;margin:0 auto;padding:0;border:0;border-radius:28px 28px 0 0;background:#fff;color:#1b1b3a;overflow:auto;overscroll-behavior:contain;' +
    'font:500 16px/1.45 Rubik,system-ui,sans-serif;text-align:left}' +
    '.ng-avis[open]{animation:ng-avis .22s ease-out}@keyframes ng-avis{from{transform:translateY(60px);opacity:0}}' +
    '.ng-avis::backdrop{background:rgba(8,6,20,.72)}' +
    '@media (min-width:700px) and (min-height:521px){.ng-avis{inset:0;margin:auto;height:fit-content;border-radius:28px}}' +
    '@media (prefers-reduced-motion:reduce){.ng-avis[open]{animation:none}}' +
    '.ng-avis *{box-sizing:border-box}.ng-avis [hidden]{display:none!important}' +
    '.ng-avis form,.ng-avis .ok{padding:22px 20px calc(22px + env(safe-area-inset-bottom))}' +
    '.ng-avis .hd{display:flex;align-items:center;gap:12px;margin-bottom:14px}' +
    '.ng-avis h2{flex:1;margin:0;font:400 1.6rem/1.1 "Bagel Fat One",Rubik,sans-serif;color:#2b2bd6;text-align:left}' +
    '.ng-avis button{font:800 1.1rem Rubik,sans-serif;margin:0;cursor:pointer;border:0}' +
    '.ng-avis .x{flex:none;width:44px;height:44px;min-height:44px;padding:0;border-radius:14px;background:#eaf4ff;color:#1b1b3a;box-shadow:none;transform:none!important}' +
    '.ng-avis .go{display:block;width:100%;min-height:60px;margin-top:18px;padding:12px;border-radius:18px;background:#2b2bd6;color:#fff;box-shadow:0 6px 0 #17178a}' +
    '.ng-avis .go:active{transform:translateY(5px);box-shadow:0 1px 0 #17178a}.ng-avis .go:disabled{opacity:.55}' +
    '.ng-avis fieldset{margin:0 0 16px;padding:0;border:0;min-width:0}' +
    '.ng-avis legend,.ng-avis .lb{display:block;margin:0 0 8px;padding:0;font-weight:800}.ng-avis .lb i{font-style:normal;font-weight:500;color:#565676}' +
    '.ng-avis .ch{display:grid;gap:8px}.ng-avis .ch.t{grid-template-columns:repeat(3,1fr)}' +
    '.ng-avis .ch label{position:relative;display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border-radius:16px;background:#eaf4ff;border:3px solid transparent;font-weight:700;line-height:1.2;cursor:pointer}' +
    '.ng-avis .ch.t label{flex-direction:column;justify-content:center;gap:6px;min-height:98px;padding:10px 4px;text-align:center}' +
    '.ng-avis .ch input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}' +
    '.ng-avis .ch label:has(:checked){border-color:#2b2bd6;background:#fff}' +
    '.ng-avis .ch label:has(:focus-visible){outline:3px solid #1b1b3a;outline-offset:2px}' +
    '.ng-avis .ch svg{width:34px;height:34px;flex:none}.ng-avis .dot{flex:none;width:16px;height:16px;border-radius:50%}' +
    '.ng-avis select,.ng-avis textarea,.ng-avis input[type=text]{display:block;width:100%;min-height:50px;padding:11px 14px;border:2.5px solid #1b1b3a;border-radius:16px;background:#fff;color:#1b1b3a;font:500 16px/1.4 Rubik,sans-serif;text-align:left}' +
    '.ng-avis textarea{min-height:112px;resize:vertical}.ng-avis ::placeholder{color:#565676;opacity:1}' +
    '.ng-avis .f{margin-bottom:16px}.ng-avis :focus-visible{outline:3px solid #2b2bd6;outline-offset:2px}' +
    '.ng-avis details{font-size:.95rem;color:#3d3d5c}.ng-avis summary{padding:8px 0;cursor:pointer}.ng-avis dl{margin:4px 0 0;padding:12px 14px;border-radius:14px;background:#eaf4ff;overflow-wrap:anywhere}' +
    'button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}.ng-avis dt{font-weight:800}.ng-avis dd{margin:0 0 8px}.ng-avis dd:last-child{margin:0}' +
    '.ng-avis .er{margin:14px 0 0;padding:12px 14px;border-radius:14px;background:#ffe9ec;color:#a30f22;font-weight:700}' +
    '.ng-avis .pot{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}' +
    '.ng-avis .ok{text-align:center}.ng-avis .ok h2{text-align:center;margin:6px 0 8px}.ng-avis .ok p{margin:0}.ng-avis .ok svg{width:92px;height:68px}';
  /* Lien en bas des écrans calmes : départ et fin. Pendant une partie, le formulaire est dans « ? » */
  const LINK =
    '.ng-avis-lien{display:none;flex:none;align-items:center;justify-content:center;gap:8px;width:auto;min-height:44px;margin:8px auto 0;padding:6px 16px;border:2px solid rgba(27,27,58,.25);border-radius:999px;background:#fff;color:#1b1b3a;font:700 1rem Rubik,sans-serif;box-shadow:none!important;cursor:pointer}' +
    'body:not(:has(#setup,#home,#main))>.ng-avis-lien,body:has(#setup:not(.hide),#home:not(.hide),#end:not(.hide),#over:not(.hide),#win:not(.hide),.hello)>.ng-avis-lien{display:flex}';

  const css = d.createElement('style'); css.textContent = LINK; d.head.appendChild(css);
  const pick = function (name, list, cls) {
    return '<div class="ch ' + cls + '">' + list.map(function (c) { return '<label><input type="radio" name="' + name + '" value="' + c[0] + '" required>' + c[2] + '<span>' + c[1] + '</span></label>'; }).join('') + '</div>';
  };
  const dot = function (c) { return '<i class="dot" style="background:' + c + '"></i>'; };
  const ico = function (p) { return '<svg viewBox="0 0 32 32" fill="none" stroke="#2b2bd6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };

  let dlg, form, opener;
  const $ = function (s) { return dlg.querySelector(s); };
  function build() {
    dlg = d.createElement('dialog'); dlg.className = 'ng-avis'; dlg.setAttribute('aria-labelledby', 'ng-avis-t');
    dlg.innerHTML =
      '<form><div class="hd"><h2 id="ng-avis-t">Une idée, un bug ?</h2><button type="button" class="x" data-x aria-label="Fermer">✕</button></div>' +
      '<fieldset><legend>De quoi s’agit-il ?</legend>' + pick('type', [
        ['bug', 'Un bug', ico('<path d="M10 14a6 6 0 0112 0v6a6 6 0 01-12 0zM16 14v12M12 8L9 5M20 8l3-3M10 17H4M22 17h6M10 22l-5 3M22 22l5 3"/>')],
        ['mieux', 'Une amélioration', ico('<path d="M16 4l3.500 8.500L28 16l-8.500 3.500L16 28l-3.500-8.500L4 16l8.500-3.500z"/>')],
        ['jeu', 'Un nouveau jeu', ico('<rect x="4" y="4" width="24" height="24" rx="6"/><path d="M16 11v10M11 16h10"/>')]], 't') + '</fieldset>' +
      '<div data-rest hidden>' +
      '<fieldset data-grav><legend>C’est grave ?</legend>' + pick('gravite', [
        ['bloquant', 'Je ne peux plus jouer', dot('#c4142a')], ['majeur', 'Ça gêne la partie', dot('#e07b00')], ['mineur', 'C’est un détail', dot('#12805a')]], '') + '</fieldset>' +
      '<div class="f" data-ou><label class="lb" for="ng-avis-j">À propos de</label><select id="ng-avis-j" name="jeu"></select></div>' +
      '<div class="f"><label class="lb" for="ng-avis-m"></label><textarea id="ng-avis-m" name="texte" required minlength="5" maxlength="1500"></textarea></div>' +
      '<div class="f"><label class="lb" for="ng-avis-p">Ton prénom <i>(facultatif)</i></label><input type="text" id="ng-avis-p" name="prenom" maxlength="30" autocomplete="off"></div>' +
      '<div class="pot" aria-hidden="true"><label>Ne pas remplir<input name="miel" tabindex="-1" autocomplete="off"></label></div>' +
      '<details data-tech><summary>Des infos techniques sont jointes pour aider à corriger. Voir lesquelles</summary><dl></dl></details>' +
      '<p class="er" role="alert" hidden></p><button class="go">Envoyer</button></div></form>' +
      '<div class="ok" hidden><svg viewBox="0 0 68 48" aria-hidden="true"><path d="M18 44a14 14 0 01-2-28 18 18 0 0134-3 15 15 0 012 31z" fill="#2b2bd6"/><circle cx="27" cy="27" r="3.600" fill="#fff"/><circle cx="43" cy="27" r="3.600" fill="#fff"/><path d="M27 33q8 8 16 0" stroke="#fff" stroke-width="3.200" fill="none" stroke-linecap="round"/></svg>' +
      '<h2 tabindex="-1">Merci !</h2><p>Ton message est bien arrivé.</p><button type="button" class="go" data-x>Fermer</button></div>';
    const host = d.createElement('div'), root = host.attachShadow({ mode: 'open' }), st = d.createElement('style'); st.textContent = CSS;
    root.append(st, dlg); d.body.appendChild(host); form = $('form');
    /* Dans un jeu : ce jeu, déjà choisi. Ailleurs : tous les jeux de l'accueil. */
    const list = game ? [[game, d.title.replace(/'/g, '’')]] : Array.from(d.querySelectorAll('a.game')).map(function (a) { return [a.getAttribute('href').replace('.html', ''), a.querySelector('b').textContent]; })
      .sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); });
    (game ? list.concat([['site', 'Le site en général']]) : [['site', 'Le site en général']].concat(list)).forEach(function (j) { form.elements.jeu.add(new Option(j[1], j[0])); });
    form.onchange = draw;
    form.onsubmit = function (e) { e.preventDefault(); send(); };
    dlg.onclick = function (e) { if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); };
    dlg.onkeydown = dlg.onkeyup = function (e) { e.stopPropagation(); };   /* les raccourcis clavier du jeu ne réagissent pas */
    dlg.onclose = function () { if (opener && opener.isConnected) opener.focus(); };
  }
  function draw() {
    const t = form.elements.type.value, bug = t === 'bug', c = context();
    $('[data-rest]').hidden = !t; if (!t) return;
    $('[data-grav]').hidden = $('[data-grav]').disabled = !bug;
    $('[data-ou]').hidden = t === 'jeu'; $('[data-tech]').hidden = !bug;
    $('[for=ng-avis-m]').textContent = ASK[t][0]; form.elements.texte.placeholder = ASK[t][1];
    const dl = $('dl'); dl.textContent = '';
    [['Écran en cours', c.ecran], ['Appareil', c.modele], ['Navigateur', c.navigateur], ['Taille de l’écran', c.taille], ['Erreurs techniques', c.erreurs]].forEach(function (x) {
      if (!x[1]) return;
      const a = d.createElement('dt'), b = d.createElement('dd'); a.textContent = x[0]; b.textContent = x[1]; dl.append(a, b);
    });
  }
  function fail(why) { const p = $('.er'); p.textContent = WHY[why] || WHY.panne; p.hidden = false; p.scrollIntoView({ block: 'nearest' }); }
  function send() {
    const f = form.elements, go = form.querySelector('.go'), stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 20000);
    const m = { type: f.type.value, texte: f.texte.value, prenom: f.prenom.value, miel: f.miel.value };
    if (m.type !== 'jeu') m.jeu = f.jeu.value;
    if (m.type === 'bug') { m.gravite = f.gravite.value; m.contexte = context(); }
    go.disabled = true; go.textContent = 'Envoi…'; $('.er').hidden = true;
    fetch(SERVER + '/avis', { method: 'POST', body: JSON.stringify(m), signal: stop.signal })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok && j.ok) done(); else fail(j.error); }); }, function () { fail('reseau'); })
      .then(function () { clearTimeout(t); go.disabled = false; go.textContent = 'Envoyer'; });
  }
  function done() { form.reset(); draw(); form.hidden = true; $('.ok').hidden = false; $('.ok h2').focus(); dlg.scrollTop = 0; }

  /** Ouvre le formulaire. Un message commencé puis fermé est retrouvé tel quel. */
  NG.avis = function () {
    if (!dlg) build();
    if (dlg.open) return;
    opener = d.activeElement; form.hidden = false; $('.ok').hidden = true; $('.er').hidden = true;
    draw(); dlg.showModal(); dlg.scrollTop = 0;
    const u = navigator.userAgentData;
    if (!model && u && u.getHighEntropyValues) u.getHighEntropyValues(['model', 'platformVersion']).then(function (v) { model = [v.model, v.platform, v.platformVersion].filter(Boolean).join(' '); draw(); }, function () { /* ignoré */ });
  };

  if (d.querySelector('header')) {
    const b = d.createElement('button'); b.type = 'button'; b.className = 'ng-avis-lien'; b.dataset.avis = ''; b.textContent = 'Une idée, un bug ?';
    d.body.appendChild(b);
  }
  d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-avis]')) NG.avis(); });
})(window);
