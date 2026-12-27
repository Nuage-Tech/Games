let Q = [], theme = 'normal';
const $ = id => document.getElementById(id);
const stage = $('stage'), main = $('main'), A = $('a'), B = $('b'), next = $('next');
let deck = [], i = 0, locked = false, timer = null, idleTimer = null;

const session = NuageGames.session('pref');
const who = NuageGames.who([document.querySelector('[data-who]')], {label:'Qui répond ?'});
const shuffle = NuageGames.shuffle;
function start(){deck = shuffle(Q.filter(q=>q.theme===theme).map(q=>[q.a,q.b])); i = 0; show()}

/* Résumé du thème et du joueur, visible quand le panneau est fermé */
const THEMES = {normal:'Normal', adultes:'Adultes', enfants:'Enfants'};
function label(){ $('sum').textContent = THEMES[theme] + (who.name() ? ', ' + who.name() + ' répond' : ', choisir qui répond') }
$('set').addEventListener('click', () => setTimeout(label));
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
  main.classList.remove('locked');document.body.classList.remove('to-a','to-b');label();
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
  if(locked || !deck.length) return; locked = true;
  session.add(who.name(), {m:1});
  clearTimeout(idleTimer);
  // fige l'angle courant puis fait pencher la balance côté choisi (le côté choisi descend)
  const cur = getComputedStyle(stage).getPropertyValue('--ang').trim() || '0deg';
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
NuageGames.panel({rules:'Choisis un thème : Normal, Adultes (questions coquines, entre adultes) ou Enfants.\nDeux propositions s\u2019affichent : touche celle que tu préfères (ou utilise les flèches gauche et droite). La balance penche, puis la question suivante arrive après 2 secondes (Entrée ou Espace pour passer plus vite).'});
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
