/* Matriochka (ancien Gobe-nuages, dont il garde l'adresse et les statistiques) : morpion où les grandes poupées recouvrent les petites. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","play"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]],SIZE=["petite taille","taille moyenne","grande taille"];
let P=[],board=[],hand=[],turn=0,first=0,sel=null,over=true,seen={},moves=0,gulps=[0,0],total=[0,0],pair="";
/* sel : {o: joueur, s: taille, from: case du plateau ou -1 pour la réserve} */
NG.playerSetup({players:P,min:2,max:2,duo:true});

/* Deux familles : la babouchka en foulard fleuri, le boyard en chapka et moustache. La silhouette et le visage les distinguent autant que la couleur. */
const INK="#1a0d0a",petals=(x,y,r,c)=>[0,72,144,216,288].map(a=>`<circle cx="${x}" cy="${y-r}" r="${r*.72}" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join("")+`<circle cx="${x}" cy="${y}" r="${r*.55}" fill="#ffc93c"/>`;
const BODY="M31 103C13 92 13 64 29 51 22 40 24 5 54 5s32 35 25 46c16 13 16 41-2 52z";
const DOLL=[
  `<path d="${BODY}" fill="#e02b2f"/><path d="M22 66q32 18 64 0 4 16-3 29-29 10-58 0-7-13-3-29z" fill="#fff1d0"/>${petals(54,84,8,"#e02b2f")}<path d="M36 80q-7 4-6 12M72 80q7 4 6 12" fill="none" stroke="#1f8a4c" stroke-width="4" stroke-linecap="round"/>
   <circle cx="54" cy="32" r="18" fill="#ffe0bd"/><path d="M36 32a18 18 0 0136 0q-13-2-18-12-5 10-18 12z" fill="#7a3b14"/><path d="M54 53l-13 9 4-13zM54 53l13 9-4-13z" fill="#ffc93c" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/><circle cx="54" cy="53" r="4" fill="#ffc93c" stroke="${INK}" stroke-width="2.500"/>
   <g fill="#ffc93c"><circle cx="34" cy="16" r="2.600"/><circle cx="46" cy="10" r="2.600"/><circle cx="62" cy="10" r="2.600"/><circle cx="74" cy="16" r="2.600"/></g><circle cx="47" cy="35" r="2.800" fill="${INK}"/><circle cx="61" cy="35" r="2.800" fill="${INK}"/><circle cx="42" cy="41" r="3.600" fill="#ff8f8f"/><circle cx="66" cy="41" r="3.600" fill="#ff8f8f"/><path d="M50 42q4 4 8 0" fill="none" stroke="#c4142a" stroke-width="3" stroke-linecap="round"/>`,
  `<path d="${BODY}" fill="#1f63c9"/><path d="M54 56v44" stroke="#ffc93c" stroke-width="7"/><path d="M19 78q35 13 70 0" fill="none" stroke="#ffc93c" stroke-width="6"/><g fill="#fff1d0"><path d="M33 58l5 7-5 7-5-7zM75 58l5 7-5 7-5-7zM36 88l4 5-4 5-4-5zM72 88l4 5-4 5-4-5z"/></g>
   <circle cx="54" cy="34" r="18" fill="#ffd3a8"/><path d="M29 28Q24 2 54 2t25 26q-4 4-7 1-18-5-36 0-3 3-7-1z" fill="#8a5a34" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M29 27q-4 16 5 20 5-8 3-19zM79 27q4 16-5 20-5-8-3-19z" fill="#a87246" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M54 8l6 7-6 7-6-7z" fill="#e02b2f" stroke="#ffc93c" stroke-width="2.500" stroke-linejoin="round"/>
   <path d="M43 32l7 2M65 32l-7 2" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="47" cy="37" r="2.600" fill="${INK}"/><circle cx="61" cy="37" r="2.600" fill="${INK}"/><path d="M54 42q-5-3-9 1-3 4-8 2 5 8 17 3 12 5 17-3-5 2-8-2-4-4-9-1z" fill="#4a2410"/>`];
const doll=(o,s)=>`<svg class="cl s${s}" viewBox="0 0 108 108" aria-hidden="true">${DOLL[o]}<path d="${BODY}" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/></svg>`,KIND=["Babouchka","Boyard"];
const topOf=c=>board[c][board[c].length-1];
const lineOf=o=>LINES.find(l=>l.every(c=>{const t=topOf(c);return t&&t.o===o}));
const fits=c=>{const t=topOf(c);return sel&&c!==sel.from&&(!t||t.s<sel.s)};

function drawTray(o){
  const n=s=>hand[o][s];
  $("t"+o).innerHTML=`<div class="me${turn===o&&!over?" on":""}">${NG.avatar(P[o])}<span>${esc(P[o])}<small>${total[o]} victoire${total[o]>1?"s":""}</small></span></div><div class="stock">`+
    [0,1,2].map(s=>`<button type="button" class="pc${sel&&sel.o===o&&sel.from<0&&sel.s===s?" sel":""}" data-o="${o}" data-s="${s}" ${turn!==o||over||!n(s)?"disabled":""} aria-label="${KIND[o]}, ${SIZE[s]}, reste ${n(s)}">${n(s)?doll(o,s):""}<i>${n(s)}</i></button>`).join("")+`</div>`;
}
function draw(){
  drawTray(0);drawTray(1);
  const win=over?lineOf(0)||lineOf(1):null;
  $("board").innerHTML=board.map((st,c)=>{
    const t=topOf(c),mine=t&&t.o===turn&&!over;
    return `<button type="button" class="cell${sel&&fits(c)?" ok":""}${sel&&sel.from===c?" sel":""}${win&&win.includes(c)?" win":""}" data-c="${c}" aria-label="Case ${c+1}, ${t?`${KIND[t.o]}, ${SIZE[t.s]}, à ${esc(P[t.o])}`:"vide"}">${t?doll(t.o,t.s):""}</button>`;
  }).join("");
}
function say(t){$("turn").textContent=t}
function newGame(){
  board=Array.from({length:9},()=>[]);hand=[[2,2,2],[2,2,2]];sel=null;over=false;seen={};moves=0;gulps=[0,0];turn=first;first=1-first;
  $("after").classList.add("hide");$("info").textContent="";draw();say(`À ${P[turn]} de jouer`);show("play");NG.mesure.debut(2);
}
/* Pose la pièce choisie. Le coup terminé, un alignement découvert chez l'adversaire lui donne la victoire. */
function place(c){
  if(!fits(c)){NG.beep(180,.12);say("Il faut une case vide, ou une poupée plus petite à recouvrir");return false}
  const gulp=board[c].length>0;
  if(sel.from>=0)board[sel.from].pop();else hand[sel.o][sel.s]--;
  board[c].push({o:sel.o,s:sel.s});sel=null;moves++;if(gulp)gulps[turn]++;
  NG.tap(gulp?30:12);NG.beep(gulp?220:520,.14);
  const w=lineOf(1-turn)?1-turn:lineOf(turn)?turn:-1,key=turn+JSON.stringify(board);
  seen[key]=(seen[key]||0)+1;
  if(w>=0)finish(w);else if(seen[key]>=3)finish(-1);
  else{turn=1-turn;draw();say(`${gulp?"Toc, recouverte ! ":""}À ${P[turn]} de jouer`)}
  const el=$("board").children[c].querySelector("svg");
  if(el)NG.fx(el,gulp?[{transform:"translateY(-60%)"},{transform:"scale(1.08,.9)",offset:.6},{transform:"scale(.97,1.04)",offset:.8},{transform:"none"}]:[{transform:"translateY(-26px)",opacity:0},{transform:"none",opacity:1}],gulp?380:240);
  return true;
}
function finish(w){
  over=true;if(w>=0)total[w]++;
  NG.saveGame("gobenuages",{[P[0]]:w===0?1:0,[P[1]]:w===1?1:0},{[P[0]]:{gobes:gulps[0],coups:Math.ceil(moves/2)},[P[1]]:{gobes:gulps[1],coups:Math.ceil(moves/2)}});
  draw();const gift=w>=0&&w!==turn;
  say(w<0?"Trois fois la même position : match nul":gift?`${P[turn]} a découvert l’alignement de ${P[w]} !`:`${P[w]} aligne trois poupées !`);
  $("after").classList.remove("hide");if(w>=0)NG.confetti(w?["#1f63c9","#ffc93c","#fff1d0"]:["#e02b2f","#ffc93c","#fff1d0"]);
  NG.announce($("turn").textContent);NG.mesure.fin();
}
/* Choisir une pièce, dans la réserve ou sur le plateau */
function pick(o,s,from){
  if(over||o!==turn)return false;
  sel={o,s,from};NG.tap(8);draw();say("Où la poses-tu ? Choisis une case");return true;
}
let drag=null,skip=false;
$("play").addEventListener("click",e=>{
  if(skip){skip=false;return}
  const pc=e.target.closest(".pc"),ce=e.target.closest(".cell");
  if(pc&&!pc.disabled){
    const s=+pc.dataset.s,same=sel&&sel.from<0&&sel.s===s;
    if(same){sel=null;draw();say(`À ${P[turn]} de jouer`)}else pick(+pc.dataset.o,s,-1);
    const f=$("t"+turn).querySelector(`[data-s="${s}"]`);if(f)f.focus({preventScroll:true});
  }else if(ce&&!over){
    const c=+ce.dataset.c,t=topOf(c);
    if(sel&&sel.from===c){sel=null;draw();say(`À ${P[turn]} de jouer`)}
    else if(sel&&fits(c))place(c);
    else if(t&&t.o===turn)pick(t.o,t.s,c);
    else if(sel)place(c);
    const f=$("board").children[c];if(f)f.focus({preventScroll:true});
  }
});
/* Glisser-déposer : la pièce suit le doigt dès qu'il a bougé de quelques pixels */
$("play").addEventListener("pointerdown",e=>{
  skip=false;if(over||e.button)return;
  const pc=e.target.closest(".pc"),ce=e.target.closest(".cell");let p=null;
  if(pc&&!pc.disabled)p={o:+pc.dataset.o,s:+pc.dataset.s,from:-1};
  else if(ce){const t=topOf(+ce.dataset.c);if(t&&t.o===turn)p={o:t.o,s:t.s,from:+ce.dataset.c}}
  if(p)drag={p,x:e.clientX,y:e.clientY,id:e.pointerId,g:null};
});
addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.g){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9)return;
    /* déplacer une poupée du plateau montrerait ce qu'elle cache : on ne l'estompe qu'à moitié, sans rien révéler */
    pick(drag.p.o,drag.p.s,drag.p.from);
    const w=$("board").children[0].offsetWidth;drag.g=document.createElement("div");drag.g.className="ghost";
    drag.g.style.width=w+"px";drag.g.style.height=w+"px";drag.g.innerHTML=doll(drag.p.o,drag.p.s);document.body.appendChild(drag.g);
  }
  drag.g.style.transform=`translate(${e.clientX}px,${e.clientY}px) translate(-50%,-62%)`;
  const c=under(e);$("board").querySelectorAll(".cell").forEach((x,i)=>x.classList.toggle("over",i===c&&fits(c)));
});
function under(e){const el=document.elementFromPoint(e.clientX,e.clientY),c=el&&el.closest(".cell");return c?+c.dataset.c:-1}
function drop(e){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;if(!d.g)return;
  d.g.remove();skip=true;setTimeout(()=>{skip=false},60);
  const c=e.type==="pointerup"?under(e):-1;
  if(c>=0&&c!==d.p.from&&place(c))return;
  sel=null;draw();if(c<0||c===d.p.from)say(`À ${P[turn]} de jouer`);
}
addEventListener("pointerup",drop);addEventListener("pointercancel",drop);
$("start").onclick=()=>{if(pair!==P.join("|")){total=[0,0];pair=P.join("|");first=Math.random()<.5?0:1}newGame()};
$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.panel({rules:{
    but:"Aligner trois de tes poupées.",
    pas:[
      ["","À ton tour, pose une poupée de ta réserve ou déplace une poupée déjà posée : touche-la puis touche une case, ou fais-la glisser."],
      ["","Une poupée recouvre toute poupée plus petite qu’elle, y compris les tiennes."]
    ],
    plus:[
      ["Attention","Si tu déplaces une poupée et que tu découvres un alignement adverse, c’est perdu, sauf si tu le recouvres aussitôt. Retiens ce qui se cache dessous !"]
    ]
  }});
