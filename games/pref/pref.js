let Q = [], theme = 'normal';
const $ = id => document.getElementById(id);
const stage = $('stage'), main = $('main'), A = $('a'), B = $('b'), next = $('next'), BEAM = $('beam');
let deck = [], i = 0, locked = false, timer = null, idleTimer = null;

const session = NuageGames.session('pref');
const who = NuageGames.who([document.querySelector('[data-who]')], {label:'Qui joue ?', many:true, onChange:() => { changed = true; label() }});
const shuffle = NuageGames.shuffle;
function start(){deck = shuffle(Q.filter(q=>q.theme===theme).map(q=>[q.a,q.b])); i = 0; show()}

/* Joueur tiré au sort à chaque question : tout le monde passe une fois, dans un ordre au hasard, avant un nouveau tour.
   À trois joueurs ou plus, jamais deux questions de suite pour la même personne. */
let turn = '', bag = [], changed = false, rollTimer = null;
function draw(){
  const all = who.names(), last = turn;
  if(changed){ bag = []; changed = false }
  if(!bag.length){
    bag = shuffle(all.slice());
    if(all.length > 2 && bag[bag.length-1] === last) bag.unshift(bag.pop());
  }
  turn = bag.pop() || '';
  label();
  if(turn && all.length > 1){ NuageGames.announce(turn + ' répond'); if(!NuageGames.calm()) roll(all) }
}
/* Les prénoms défilent un court instant avant de s'arrêter sur le joueur tiré */
function roll(all){
  let n = 6;
  (function step(){
    if(!n--){ label(); NuageGames.fx($('sum'), [{transform:'scale(1.18)'},{transform:'none'}], 260); return }
    pill(all[n % all.length]);
    rollTimer = setTimeout(step, 70);
  })();
}
/* Les joueurs ont changé : nouveau tirage à la fermeture du panneau, sauf si la question a déjà sa réponse */
$('set').addEventListener('toggle', () => { if(!$('set').open && changed && !locked) draw() });

/* Résumé du joueur et du thème, visible quand le panneau est fermé */
const THEMES = {normal:'Normal', adultes:'Adultes', enfants:'Enfants'};
function pill(name){ $('sum').innerHTML = NuageGames.avatar(name) + '<b>' + NuageGames.esc(name) + ' répond</b> <small>' + THEMES[theme] + '</small>' }
function label(){
  clearTimeout(rollTimer);
  const n = who.names().length;
  if(n && changed) $('sum').textContent = n + (n > 1 ? ' joueurs, tirage au sort' : ' joueur');
  else if(turn) pill(turn);
  else $('sum').textContent = THEMES[theme] + ', choisir les joueurs';
}
document.addEventListener('click', e => { if($('set').open && e.isTrusted && !e.target.closest('#set') && document.contains(e.target)) $('set').open = false });

/* Expression du personnage ; vide = au repos */
let faces = [];
function face(f){ if(f) stage.dataset.face = f; else { faces.forEach(clearTimeout); delete stage.dataset.face } }

function show(){
  face('');
  clearTimeout(timer); clearTimeout(idleTimer);
  if(i >= deck.length){ i = 0; shuffle(deck) }
  const [x,y] = deck[i];
  A.firstElementChild.textContent = x;
  B.firstElementChild.textContent = y;
  A.className = B.className = 'opt';
  main.classList.remove('locked');document.body.classList.remove('to-a','to-b');draw();
  // la balance revient à l'équilibre puis reprend son balancement
  if(stage.classList.contains('idle')){ /* déjà en idle */ }
  else{
    stage.style.setProperty('--ang','0deg');
    idleTimer = setTimeout(()=>{ stage.style.removeProperty('--ang'); stage.classList.add('idle') }, 1100);
  }
  locked = false; next.disabled = true;
  $('count').textContent = (i+1) + ' / ' + deck.length;
  $('prog').style.transform = 'scaleX(' + (i+1)/deck.length + ')';
}

/* ---------- choix ---------- */
function choose(side){
  if(locked || !deck.length) return;
  if(changed){ $('set').open = false; return }   /* on attend le tirage avant d'accepter une réponse */
  locked = true;
  session.add(turn, {m:1});
  clearTimeout(idleTimer);
  // fige l'angle courant puis fait pencher la balance côté choisi (le côté choisi descend)
  const m = new DOMMatrix(getComputedStyle(BEAM).transform), cur = Math.atan2(m.b, m.a) * 180 / Math.PI + 'deg';
  stage.classList.remove('idle');
  stage.style.setProperty('--ang', cur);
  void stage.offsetWidth;
  stage.style.setProperty('--ang', side==='a' ? '-13deg' : '13deg');

  const chosen = side==='a' ? A : B, other = side==='a' ? B : A;
  chosen.classList.add('chosen'); other.classList.add('other');
  main.classList.add('locked');document.body.classList.add('to-'+side);NuageGames.tap(15);
  face('wow'); faces = [setTimeout(face, 350, 'push'), setTimeout(face, 1200, 'relief')];
  next.disabled = false;
  timer = setTimeout(() => next.click(), 2000);
}
A.onclick = () => choose('a');
B.onclick = () => choose('b');
next.onclick = () => { i++; show() };
$('shuffle').onclick = start;
document.addEventListener('keydown', e => {
  if(e.key==='ArrowLeft') choose('a');
  else if(e.key==='ArrowRight') choose('b');
  else if((e.key==='Enter'||e.key===' ') && locked){ e.preventDefault(); next.click() }
});
NuageGames.panel({rules:{
    but:"Choisir entre deux propositions celle que tu préfères.",
    pas:[
      ["Le thème","Normal, Adultes (questions coquines, entre adultes) ou Enfants."],
      ["Les joueurs","Ajoute-les : à chaque question, la personne qui répond est tirée au sort, et tout le monde passe avant de recommencer."],
      ["Le choix","Deux propositions s’affichent : touche celle que tu préfères. La balance penche, puis la question suivante arrive après 2 secondes."]
    ],
    plus:[
      ["Au clavier","Flèches gauche et droite pour choisir, Entrée ou Espace pour passer plus vite."]
    ]
  }});
/* Chargement des questions depuis data/pref.json puis démarrage */
NuageGames.loadJSON('data/pref.json').then(d => {
  if(!d || !Array.isArray(d.questions) || !d.questions.length) throw new Error('Fichier de questions vide ou invalide');
  Q = d.questions.map(q => ({theme:q.category, a:q.a, b:q.b}));
  /* « Adultes » n'est jamais mémorisé : la page ne se rouvre pas dessus par surprise */
  theme = NuageGames.modes($('mode'), {id:'preftheme', def:'normal', label:'Thème', keep:v => v !== 'adultes',
    choices:[['normal','Normal'],['adultes','Adultes'],['enfants','Enfants']],
    onChange:v => { theme = v; start() }}).value();
  start();
}).catch(err => NuageGames.showError('Impossible de charger les questions.', err));
