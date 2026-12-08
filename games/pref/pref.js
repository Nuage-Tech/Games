let Q = [];
const $ = id => document.getElementById(id);
const stage = $('stage'), main = $('main'), A = $('a'), B = $('b'), next = $('next');
let deck = [], i = 0, locked = false, timer = null, idleTimer = null, strikeTimer = null;

const shuffle = NuageGames.shuffle;
function start(){deck = shuffle(Q.map(q=>q.slice())); i = 0; show()}

function show(){
  clearTimeout(timer); clearTimeout(strikeTimer); clearTimeout(idleTimer);
  if(i >= deck.length){ i = 0; shuffle(deck) }
  const [x,y] = deck[i];
  A.firstElementChild.textContent = x;
  B.firstElementChild.textContent = y;
  A.className = B.className = 'opt';
  main.classList.remove('locked');
  // la balance revient à l'équilibre puis reprend son balancement
  if(stage.classList.contains('idle')){ /* déjà en idle */ }
  else{
    stage.style.setProperty('--ang','0deg');
    idleTimer = setTimeout(()=>{ stage.style.removeProperty('--ang'); stage.classList.add('idle') }, 1100);
  }
  locked = false; next.disabled = true;
  $('count').textContent = (i+1) + ' / ' + deck.length;
  $('prog').style.width = ((i+1)/deck.length*100) + '%';
}

/* ---------- éclairs ---------- */
const fx = $('fx'), ctx = fx.getContext('2d');
let bolts = [], flash = 0, raf = null;
function bolt(x0,y0,x1,y1,w){
  const pts=[[x0,y0]], n=14;
  for(let k=1;k<n;k++){
    const t=k/n, off=(Math.random()-.5)*80*(1-Math.abs(t-.5)*.6);
    pts.push([x0+(x1-x0)*t+off, y0+(y1-y0)*t+(Math.random()-.5)*20]);
  }
  pts.push([x1,y1]);
  return {pts,w,life:1};
}
function lightning(el){
  const dpr = devicePixelRatio||1, W = innerWidth, H = innerHeight;
  fx.width = W*dpr; fx.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width/2, cy = r.top + r.height/2;
  bolts = [];
  for(let k=0;k<7;k++){
    const sx = cx + (Math.random()-.5)*W*.35;
    const b = bolt(sx, 0, cx+(Math.random()-.5)*r.width*.6, cy+(Math.random()-.5)*r.height*.4, 3+Math.random()*3);
    bolts.push(b);
    if(Math.random()<.6){
      const p = b.pts[5+Math.floor(Math.random()*4)];
      bolts.push(bolt(p[0],p[1],p[0]+(Math.random()-.5)*300,p[1]+100+Math.random()*160,2));
    }
  }
  flash = 1;
  stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
  setTimeout(()=>stage.classList.remove('shake'),450);
  cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
}
function draw(){
  const w=innerWidth,h=innerHeight;
  ctx.clearRect(0,0,w,h);
  if(flash>0){ctx.fillStyle=`rgba(255,255,255,${flash*.55})`;ctx.fillRect(0,0,w,h);flash-=.08}
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const b of bolts){
    const a = b.life*(Math.random()<.25?.4:1);
    ctx.beginPath();b.pts.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
    ctx.shadowColor='#bde3ff';ctx.shadowBlur=25;
    ctx.strokeStyle=`rgba(150,200,255,${a})`;ctx.lineWidth=b.w*2.2;ctx.stroke();
    ctx.shadowBlur=8;ctx.strokeStyle=`rgba(255,255,255,${a})`;ctx.lineWidth=b.w*.8;ctx.stroke();
    b.life-=.03;
  }
  bolts = bolts.filter(b=>b.life>0);
  if(bolts.length||flash>0) raf=requestAnimationFrame(draw);
  else ctx.clearRect(0,0,w,h);
}

/* ---------- choix ---------- */
function choose(side){
  if(locked || !deck.length) return; locked = true;
  clearTimeout(idleTimer);
  // fige l'angle courant puis fait pencher la balance côté choisi (le côté choisi descend)
  const cur = getComputedStyle(stage).getPropertyValue('--ang').trim() || '0deg';
  stage.classList.remove('idle');
  stage.style.setProperty('--ang', cur);
  void stage.offsetWidth;
  stage.style.setProperty('--ang', side==='a' ? '-13deg' : '13deg');

  const chosen = side==='a' ? A : B, other = side==='a' ? B : A;
  chosen.classList.add('chosen'); other.classList.add('other');
  main.classList.add('locked');
  next.disabled = false;
  strikeTimer = setTimeout(()=>lightning(chosen), 280);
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
NuageGames.panel({rules:'Deux propositions s\u2019affichent : touche celle que tu préfères (ou utilise les flèches gauche et droite). La balance penche, puis la question suivante arrive après 2 secondes (Entrée ou Espace pour passer plus vite).'});
/* Chargement des questions depuis data/pref.json puis démarrage */
NuageGames.loadJSON('data/pref.json').then(d => {
  if(!d || !Array.isArray(d.questions) || !d.questions.length) throw new Error('Fichier de questions vide ou invalide');
  Q = d.questions.map(q => [q.a, q.b]);
  start();
}).catch(err => NuageGames.showError('Impossible de charger les questions.', err));
