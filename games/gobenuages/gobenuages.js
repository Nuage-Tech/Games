/* Gobe-nuages : morpion où les gros nuages avalent les petits. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","play"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]],SIZE=["petit","moyen","grand"];
let P=[],board=[],hand=[],turn=0,first=0,sel=null,over=true,seen={},moves=0,gulps=[0,0],total=[0,0],pair="";
/* sel : {o: joueur, s: taille, from: case du plateau ou -1 pour la réserve} */
NG.playerSetup({players:P,min:2,max:2,duo:true});

/* Nuage blanc souriant, ou nuage d'orage grognon : la forme et le visage les distinguent autant que la couleur */
function cloud(o,s,open){
  const face=o?`<path d="M34 44l12 6M74 44l-12 6" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><circle cx="42" cy="56" r="4.500" fill="#fff"/><circle cx="66" cy="56" r="4.500" fill="#fff"/><path d="M46 70q8-7 16 0" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/>`
    :`<circle cx="42" cy="52" r="4.500" fill="#2b1b63"/><circle cx="66" cy="52" r="4.500" fill="#2b1b63"/><path d="M44 63q10 10 20 0" fill="none" stroke="#2b1b63" stroke-width="4.500" stroke-linecap="round"/><circle cx="33" cy="62" r="4.500" fill="#ff9fb2"/><circle cx="75" cy="62" r="4.500" fill="#ff9fb2"/>`;
  const bolt=o?`<path d="M58 80l-13 15h9l-4 12 15-17h-9l5-10z" fill="#ffd23f" stroke="#1a0f45" stroke-width="3" stroke-linejoin="round"/>`:"";
  return `<svg class="cl s${s}${open?" open":""}" viewBox="0 0 108 108" aria-hidden="true">${bolt}<path d="M28 84a20 20 0 01-4-39 26 26 0 0149-9 24 24 0 0111 48z" fill="${o?"#4a3a8c":"#fff"}" stroke="${o?"#1a0f45":"#2b1b63"}" stroke-width="5" stroke-linejoin="round"/>${face}</svg>`;
}
const topOf=c=>board[c][board[c].length-1];
const lineOf=o=>LINES.find(l=>l.every(c=>{const t=topOf(c);return t&&t.o===o}));
const fits=c=>{const t=topOf(c);return sel&&c!==sel.from&&(!t||t.s<sel.s)};

function drawTray(o){
  const n=s=>hand[o][s];
  $("t"+o).innerHTML=`<div class="me${turn===o&&!over?" on":""}">${NG.avatar(P[o])}<span>${esc(P[o])}<small>${total[o]} victoire${total[o]>1?"s":""}</small></span></div><div class="stock">`+
    [0,1,2].map(s=>`<button type="button" class="pc${sel&&sel.o===o&&sel.from<0&&sel.s===s?" sel":""}" data-o="${o}" data-s="${s}" ${turn!==o||over||!n(s)?"disabled":""} aria-label="${o?"Orage":"Nuage"} ${SIZE[s]}, reste ${n(s)}">${n(s)?cloud(o,s):""}<i>${n(s)}</i></button>`).join("")+`</div>`;
}
function draw(){
  drawTray(0);drawTray(1);
  const win=over?lineOf(0)||lineOf(1):null;
  $("board").innerHTML=board.map((st,c)=>{
    const t=topOf(c),mine=t&&t.o===turn&&!over;
    return `<button type="button" class="cell${sel&&fits(c)?" ok":""}${sel&&sel.from===c?" sel":""}${win&&win.includes(c)?" win":""}" data-c="${c}" aria-label="Case ${c+1}, ${t?`${t.o?"orage":"nuage"} ${SIZE[t.s]} de ${esc(P[t.o])}`:"vide"}">${t?cloud(t.o,t.s):""}</button>`;
  }).join("");
}
function say(t){$("turn").textContent=t}
function newGame(){
  board=Array.from({length:9},()=>[]);hand=[[2,2,2],[2,2,2]];sel=null;over=false;seen={};moves=0;gulps=[0,0];turn=first;first=1-first;
  $("after").classList.add("hide");$("info").textContent="";draw();say(`À ${P[turn]} de jouer`);show("play");
}
/* Pose la pièce choisie. Le coup terminé, un alignement découvert chez l'adversaire lui donne la victoire. */
function place(c){
  if(!fits(c)){NG.beep(180,.12);say("Il faut une case vide, ou un nuage plus petit à gober");return false}
  const gulp=board[c].length>0;
  if(sel.from>=0)board[sel.from].pop();else hand[sel.o][sel.s]--;
  board[c].push({o:sel.o,s:sel.s});sel=null;moves++;if(gulp)gulps[turn]++;
  NG.tap(gulp?30:12);NG.beep(gulp?220:520,.14);
  const w=lineOf(1-turn)?1-turn:lineOf(turn)?turn:-1,key=turn+JSON.stringify(board);
  seen[key]=(seen[key]||0)+1;
  if(w>=0)finish(w);else if(seen[key]>=3)finish(-1);
  else{turn=1-turn;draw();say(`${gulp?"Gloups ! ":""}À ${P[turn]} de jouer`)}
  const el=$("board").children[c].querySelector("svg");
  if(el)NG.fx(el,gulp?[{transform:"scale(1.35)"},{transform:"scale(.86,1.1)",offset:.55},{transform:"none"}]:[{transform:"translateY(-26px)",opacity:0},{transform:"none",opacity:1}],gulp?380:240);
  return true;
}
function finish(w){
  over=true;if(w>=0)total[w]++;
  NG.saveGame("gobenuages",{[P[0]]:w===0?1:0,[P[1]]:w===1?1:0},{[P[0]]:{gobes:gulps[0],coups:Math.ceil(moves/2)},[P[1]]:{gobes:gulps[1],coups:Math.ceil(moves/2)}});
  draw();const gift=w>=0&&w!==turn;
  say(w<0?"Trois fois la même position : match nul":gift?`${P[turn]} a découvert l’alignement de ${P[w]} !`:`${P[w]} aligne trois nuages !`);
  $("after").classList.remove("hide");if(w>=0)NG.confetti(w?["#4a3a8c","#ffd23f","#ff8f6b"]:["#fff","#ffd23f","#ff9fb2"]);
  NG.announce($("turn").textContent);
}
/* Choisir une pièce, dans la réserve ou sur le plateau */
function pick(o,s,from){
  if(over||o!==turn)return false;
  sel={o,s,from};NG.tap(8);draw();say("Où souffle le vent ? Choisis une case");return true;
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
    /* déplacer un nuage du plateau montrerait ce qu'il cache : on ne l'estompe qu'à moitié, sans rien révéler */
    pick(drag.p.o,drag.p.s,drag.p.from);
    const w=$("board").children[0].offsetWidth;drag.g=document.createElement("div");drag.g.className="ghost";
    drag.g.style.width=w+"px";drag.g.style.height=w+"px";drag.g.innerHTML=cloud(drag.p.o,drag.p.s);document.body.appendChild(drag.g);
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
NG.panel({rules:"Aligne trois de tes nuages pour gagner. À ton tour, pose un nuage de ta réserve ou déplace un nuage déjà posé : touche-le puis touche une case, ou fais-le glisser.\nUn nuage gobe tout nuage plus petit que lui, y compris les tiens. Attention : si tu déplaces un nuage et que tu découvres un alignement adverse, c’est perdu, sauf si tu le recouvres aussitôt. Retiens ce qui se cache dessous !"});
