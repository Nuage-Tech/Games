let D=[];  /* chargé depuis data/longueur.json : [{left, right}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","pass","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
let P=[],deck=[],sc=null,target=50,val=50,turn=0,step="",teams=[[],[]],pts=[0,0],lead=[0,0],side=0,first=0,rounds=0,stats={},hist=[];
const TEAM=["Équipe Orange","Équipe Turquoise"],GOAL=10;
const N=()=>NG.opt("longueur.n",6),band=()=>NG.opt("longueur.w",7);   /* demi-largeur de la zone à 4 points : un tiers de band */
const mode=NG.modes($("mode"),{id:"longueur.mode",def:"coop",choices:[
  ["coop","Ensemble","Chacun fait deviner à tour de rôle, vous marquez pour le groupe."],
  ["equipes","Deux équipes","À partir de 4 joueurs. La première équipe à 10 points gagne."]
],onChange:drawTeams});
const team=()=>mode.value()==="equipes";
NG.playerSetup({players:P,min:2,max:12});

/* ---------- Équipes : tirées au sort, mélangeables ---------- */
function split(){const o=NG.shuffle(P.slice()),h=Math.ceil(o.length/2);teams=[o.slice(0,h),o.slice(h)]}
function drawTeams(){
  const on=team();$("teams").classList.toggle("hide",!on);if(!on){$("start").disabled=P.length<2;return}
  if(teams.flat().slice().sort().join("|")!==P.slice().sort().join("|"))split();
  $("start").disabled=P.length<4;
  $("teams").innerHTML=P.length<4?'<p class="note">Il faut au moins 4 joueurs pour faire deux équipes.</p>':
    teams.map((t,i)=>`<div class="tm t${i}"><b>${TEAM[i]}</b><span>${t.map(esc).join(", ")}</span></div>`).join("")+'<button type="button" class="alt" id="mix">Mélanger les équipes</button>';
  if($("mix"))$("mix").onclick=()=>{split();drawTeams()};
}
new MutationObserver(drawTeams).observe($("chips"),{childList:true});

/* ---------- Cadran : 0 à gauche, 100 à droite ---------- */
const CX=160,CY=168,RR=146,pt=(v,r)=>{const a=Math.PI*(1-v/100);return [CX+Math.cos(a)*r,CY-Math.sin(a)*r]};
const slice=(a,b,c)=>{a=Math.max(0,a);b=Math.min(100,b);if(b<=a)return"";const [x,y]=pt(a,RR),[u,w]=pt(b,RR);return `<path d="M${CX} ${CY}L${x} ${y}A${RR} ${RR} 0 0 1 ${u} ${w}Z" fill="${c}"/>`};
/* zones : 4 points au centre, puis 3 et 2 */
function zones(){
  const w=band(),z=(k,n)=>{const [x,y]=pt(target+k,RR-36);return target+k<2||target+k>98?"":`<text x="${x}" y="${y+6}" text-anchor="middle">${n}</text>`};
  return `<g class="tgt">${slice(target-w*5/3,target+w*5/3,"#ffc857")}${slice(target-w,target+w,"#2ec4b6")}${slice(target-w/3,target+w/3,"#e4002b")}${z(0,4)}${z(-w*2/3,3)}${z(w*2/3,3)}${z(-w*4/3,2)}${z(w*4/3,2)}</g>`;
}
function drawDial(open){
  let t="";for(let k=0;k<=20;k++){const [a,b]=pt(k*5,RR-3),[c,d]=pt(k*5,RR-(k%5?12:20));t+=`<path d="M${a} ${b}L${c} ${d}"/>`}
  const p=$("dial");p.classList.toggle("open",open);
  p.innerHTML=`<path d="M${CX-RR-8} ${CY+8}V${CY}a${RR+8} ${RR+8} 0 01${2*RR+16} 0v8z" fill="#2b1408"/><path d="M${CX-RR} ${CY}a${RR} ${RR} 0 01${2*RR} 0z" fill="#fff4dc"/>${open?zones():""}<g stroke="#2b1408" stroke-width="3" stroke-linecap="round">${t}</g>${step==="clue"?"":`<g id="needle"><path d="M${CX} ${CY}V${CY-RR+14}" stroke="#2b1408" stroke-width="7" stroke-linecap="round"/><circle cx="${CX}" cy="${CY-RR+22}" r="11" fill="#e4002b" stroke="#2b1408" stroke-width="4"/></g>`}<circle cx="${CX}" cy="${CY}" r="24" fill="#2b1408"/><circle cx="${CX}" cy="${CY}" r="13" fill="#f47b20"/>`;
  setVal(val);
}
function setVal(v){
  val=Math.max(0,Math.min(100,v));const n=$("dial").querySelector("#needle");
  if(n)n.setAttribute("transform",`rotate(${val*1.8-90} ${CX} ${CY})`);$("dial").setAttribute("aria-valuenow",Math.round(val));
}
let held=false,notch=-1;
function aim(e){
  const r=$("dial").getBoundingClientRect(),k=320/r.width,x=(e.clientX-r.left)*k-CX,y=Math.max(0,CY-(e.clientY-r.top)*k);
  if(Math.hypot(x,y)<8)return;setVal(100-Math.atan2(y,x)/Math.PI*100);const c=Math.round(val/5);if(c!==notch){notch=c;NG.tap(5)}
}
$("dial").onpointerdown=e=>{if(step!=="guess")return;held=true;$("dial").setPointerCapture(e.pointerId);aim(e)};
$("dial").onpointermove=e=>{if(held)aim(e)};
$("dial").onpointerup=$("dial").onpointercancel=()=>{held=false};
$("dial").onkeydown=e=>{const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];if(d&&step==="guess"){e.preventDefault();setVal(val+d)}};

/* ---------- Déroulement ---------- */
const master=()=>team()?teams[side][lead[side]%teams[side].length]:P[(first+turn)%P.length];
function info(){$("info").innerHTML=team()?`<b class="c0" aria-label="Orange">${pts[0]}</b><b class="c1" aria-label="Turquoise">${pts[1]}</b>`:`${turn+1}/${rounds} · ${pts[0]} pt${pts[0]>1?"s":""}`}
function draw(){if(!deck.length)deck=NG.shuffle(D.slice());sc=deck.pop();target=4+Math.random()*92}
function round(){
  draw();info();document.body.dataset.side=team()?side:"";
  $("pav").innerHTML=NG.avatar(master());$("pname").textContent=master();
  $("phow").textContent=`${team()?TEAM[side]+". ":""}Prends l’antenne : toi seul vois la cible. Les autres ne regardent pas !`;show("pass");
}
const acts=(...b)=>{$("acts").className="actions"+(b.length>1?" two":"");$("acts").innerHTML=b.map(([t,,c],i)=>`<button type="button" class="${c||""}" data-k="${i}">${t}</button>`).join("");$("acts").querySelectorAll("button").forEach((e,i)=>e.onclick=b[i][1])};
function ends(){$("lo").textContent=sc.left;$("hi").textContent=sc.right}
$("ready").onclick=clue;
function clue(){
  step="clue";ends();drawDial(true);$("who").innerHTML=`${NG.avatar(master())}<b>${esc(master())}</b> voit la cible`;
  $("tell").textContent="Trouve une idée qui tombe pile dans la zone rouge.";
  $("how").textContent="Un seul indice : une personne, un objet, une situation… Pas de chiffre, et pas les mots de l’échelle.";
  acts(["Autre échelle",()=>{draw();clue()},"alt"],["Cacher la cible",guess]);show("play");
}
function guess(){
  step="guess";val=50;notch=-1;drawDial(false);const m=master(),g=team()?TEAM[side]:"Les autres";
  $("who").innerHTML=`${NG.avatar(m)}<b>${esc(m)}</b> donne son indice`;
  $("tell").textContent="Faites tourner l’aiguille";
  $("how").textContent=`${g} ${team()?"débat":"débattent"} et règle${team()?"":"nt"} l’aiguille. ${m} garde le silence, même du regard.`;
  acts(["Valider notre réponse",()=>team()?steal():reveal()]);
}
/* en équipes, les adversaires tentent un point : la cible est-elle plus à gauche ou plus à droite ? */
function steal(){
  step="steal";$("tell").textContent="La cible est de quel côté de l’aiguille ?";
  $("who").innerHTML=`<b>${TEAM[1-side]}</b> peut voler un point`;$("how").textContent="Si c’est le bon côté, vous marquez 1 point. Rien si l’aiguille est dans la zone rouge.";
  acts(["◀ À gauche",()=>reveal(-1)],["À droite ▶",()=>reveal(1)]);
}
function reveal(bet){
  const d=Math.abs(val-target),w=band(),p=d<=w/3?4:d<=w?3:d<=w*5/3?2:0,ok=bet&&p<4&&Math.sign(target-val)===bet,m=master();
  step="reveal";drawDial(true);NG.beep([200,0,520,660,880][p]||200,.3);NG.tap(p?25:10);
  pts[side]+=p;if(ok)pts[1-side]++;hist.push(p);
  stats[m]=NG.tally(stats[m],{indices:1,capte:p,pile:p===4?1:0});
  $("tell").textContent=["Hors zone : 0 point","","Pas loin : 2 points","Tout près : 3 points","En plein dans le mille : 4 points !"][p];
  $("who").innerHTML=`${NG.avatar(m)}<b>${esc(m)}</b> visait ici`;
  $("how").textContent=ok?`${TEAM[1-side]} avait vu juste et vole 1 point.`:bet?`${TEAM[1-side]} ne vole aucun point.`:p===4?"Vous êtes sur la même longueur d’onde.":p?"":"Ça grésille… Demandez-lui de s’expliquer !";
  if(p===4)NG.confetti(["#e4002b","#ffc857","#2ec4b6","#fff4dc"]);info();NG.announce($("tell").textContent);
  const over=team()?Math.max(...pts)>=GOAL&&pts[0]!==pts[1]:turn+1>=rounds;
  acts([over?"Voir le résultat":"Manche suivante",()=>{
    if(over)return finish();
    turn++;if(team()){lead[side]++;side=1-side}round();
  }]);
}
function finish(){
  $("info").textContent="";document.body.dataset.side="";
  if(team()){
    const w=pts[0]>pts[1]?0:1,s=NG.session("longueur");
    teams.forEach((t,i)=>t.forEach(p=>s.add(p,NG.tally({d:1,v:i===w?1:0},stats[p]||{}))));
    $("medal").innerHTML="";$("etitle").textContent=`${TEAM[w]} capte tout`;
    $("rank").innerHTML=[w,1-w].map(i=>`<div class="rw t${i}"><span class="n">${TEAM[i]}<small>${teams[i].map(esc).join(", ")}</small></span><span class="v">${pts[i]} pts</span></div>`).join("");
  }else{
    const s=NG.session("longueur"),max=rounds*4,r=pts[0]/max;P.forEach(p=>s.add(p,NG.tally({ens:1},stats[p]||{})));
    $("medal").innerHTML=`<p class="tot"><b>${pts[0]}</b> sur ${max}</p>`;
    $("etitle").textContent=r>=.85?"Télépathie totale":r>=.6?"Très bonne réception":r>=.35?"Quelques parasites":"Friture sur la ligne";
    $("rank").innerHTML=P.filter(p=>stats[p]).sort((a,b)=>stats[b].capte/stats[b].indices-stats[a].capte/stats[a].indices).map(p=>`<div class="rw">${NG.avatar(p)}<span class="n">${esc(p)}<small>${stats[p].indices} indice${stats[p].indices>1?"s":""}</small></span><span class="v">${stats[p].capte} pt${stats[p].capte>1?"s":""}</span></div>`).join("");
  }
  show("end");NG.confetti(["#f47b20","#ffc857","#2ec4b6","#fff4dc"]);
}
function newGame(){
  pts=[0,0];lead=[0,0];turn=0;stats={};hist=[];side=Math.random()<.5?0:1;first=Math.floor(Math.random()*P.length);
  if(!team())side=0;rounds=Math.max(N(),P.length>N()?P.length:0);round();
}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{$("info").textContent="";document.body.dataset.side="";show("setup");drawTeams()};
NG.panel({
  rules:{
    but:"Placer l’aiguille le plus près possible de la cible.",
    pas:[
      ["L’indice","Une échelle va d’un extrême à l’autre, par exemple de « Froid » à « Chaud ». Une personne voit la cible et donne un seul indice à voix haute."],
      ["L’aiguille","Les autres débattent et placent l’aiguille là où ils imaginent la cible."],
      ["Les points","Zone rouge : 4 points, turquoise : 3, jaune : 2."]
    ],
    plus:[
      ["En équipes","Les adversaires peuvent voler 1 point en devinant de quel côté de l’aiguille se trouve la cible."]
    ]
  },
  options:[{id:"longueur.n",label:"Manches (ensemble)",def:6,choices:[[4,"4 manches"],[6,"6 manches"],[10,"10 manches"]]},{id:"longueur.w",label:"Taille de la cible",def:7,choices:[[10,"Large"],[7,"Normale"],[5,"Étroite"]]}]
});
NG.boot("data/longueur.json",d=>{D=d.items;drawTeams()});
