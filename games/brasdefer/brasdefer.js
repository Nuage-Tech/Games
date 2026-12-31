/* Bras de fer : tir à la corde aux mises secrètes. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","pass","bid","pull","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const GOAL=3;                     /* crans à gagner */
let P=[],force=[0,0],bids=[],rope=0,turn=0,lead=0,who=0,hist=[],stats={},over=false,run=0;
const START=()=>NG.opt("bras.force",50);
NG.playerSetup({players:P,min:2,max:2,duo:true});

/* ---------- La scène : deux hercules de foire et leur corde ---------- */
const INK="#1d2b3a",SIDE=["#d62828","#1d4e89"];
/* un hercule tourné vers la droite ; le second est son reflet */
const man=(c,cls)=>`<g class="man ${cls}"><path d="M-14 0l-16 40M8 0l-10 40" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M-26-46q16-10 34 0L6 6h-26z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-20-20h30M-18-6h26" stroke="#fff" stroke-width="5"/><path d="M-14-38L34-24M2-38l36 14" stroke="#f3b98c" stroke-width="12" stroke-linecap="round"/><circle cx="-8" cy="-66" r="19" fill="#f3b98c" stroke="${INK}" stroke-width="4"/><path d="M-26-70q2-20 20-18 14 2 15 14-18-4-35 4z" fill="${INK}"/><path d="M-6-58q8-5 14 1 6-3 9 2-6 5-11 2-7 4-12-5z" fill="${INK}"/><circle cx="4" cy="-68" r="2.600" fill="${INK}"/></g>`;
function scene(){
  let marks="";
  for(let k=-GOAL;k<=GOAL;k++){const x=180+k*30;marks+=`<path d="M${x} 141v${Math.abs(k)===GOAL?18:10}" stroke="${k===-GOAL?SIDE[0]:k===GOAL?SIDE[1]:INK}" stroke-width="${Math.abs(k)===GOAL?8:4}" stroke-linecap="round"/>`}
  return `<svg viewBox="-20 0 400 164"><path d="M-20 141h400" stroke="${INK}" stroke-width="5"/>${marks}<g class="team" style="transform:translateX(${rope*30}px)"><path d="M98 78H262" stroke="#a8692b" stroke-width="8"/><path d="M98 78H262" stroke="#e8b06a" stroke-width="3" stroke-dasharray="7 7"/><path d="M180 72v54l22-12-22-12" fill="#ffd23f" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><g transform="translate(66 101)">${man(SIDE[0],"a")}</g><g transform="translate(294 101) scale(-1 1)">${man(SIDE[1],"b")}</g></g></svg>`;
}
function move(el){el.querySelector(".team").style.transform=`translateX(${rope*30}px)`}

/* ---------- Mise secrète ---------- */
function handoff(){
  /* sans énergie, il n'y a rien à choisir */
  if(!force[who]){bids[who]=0;return after()}
  $("pav").innerHTML=NG.avatar(P[who]);$("pname").textContent=P[who];
  $("phow").textContent=`Prends le téléphone et mise en secret. ${P[1-who]} ne regarde pas !`;show("pass");
}
/* haltère : les disques s'ajoutent avec la mise */
function bell(v){
  const n=Math.min(6,Math.ceil(v/Math.max(1,START()/12))),d=[];
  for(let i=0;i<n;i++){const h=34+(n-i)*9;d.push(`<rect x="${112-i*13}" y="${60-h/2}" width="11" height="${h}" rx="4" fill="${i%2?"#ffd23f":SIDE[who]}" stroke="${INK}" stroke-width="3.500"/><rect x="${197+i*13}" y="${60-h/2}" width="11" height="${h}" rx="4" fill="${i%2?"#ffd23f":SIDE[who]}" stroke="${INK}" stroke-width="3.500"/>`)}
  return `<svg viewBox="0 0 320 120"><path d="M20 60h280" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>${d.join("")}</svg>`;
}
function setBid(v){
  const r=$("rng");v=Math.max(+r.min,Math.min(+r.max,v));r.value=v;$("v").textContent=v;
  r.style.setProperty("--p",r.max===r.min?1:(v-r.min)/(r.max-r.min));$("bell").innerHTML=bell(v);
  $("left").textContent=`Il te restera ${force[who]-v} kg pour la suite`;
}
$("ready").onclick=()=>{
  document.body.dataset.side=who;
  $("who").innerHTML=`${NG.avatar(P[who])}<div><b>${esc(P[who])}</b><span>${force[who]} kg d’énergie</span></div>`;
  $("mini").innerHTML=scene();
  $("bhow").textContent=`${P[1-who]} a encore ${force[1-who]} kg. La mise la plus forte gagne un cran.`;
  const r=$("rng");r.min=1;r.max=force[who];setBid(Math.max(1,Math.round(force[who]/5)));show("bid");
};
$("rng").oninput=()=>{NG.tap(5);setBid(+$("rng").value)};
$("minus").onclick=()=>setBid(+$("rng").value-1);$("plus").onclick=()=>setBid(+$("rng").value+1);
$("ok").onclick=()=>{NG.tap(12);bids[who]=+$("rng").value;after()};
function after(){if(who===lead){who=1-who;handoff()}else pull()}

/* ---------- On tire ---------- */
const card=k=>`<div class="bd s${k}">${NG.avatar(P[k])}<span>${esc(P[k])}</span><b data-k="${k}">0</b><small>reste ${force[k]-bids[k]} kg</small></div>`;
function pull(){
  document.body.dataset.side="";
  const [a,b]=bids,d=a===b?0:a>b?-1:1,mine=++run;
  $("pt").textContent="Ho… hisse !";$("scene").innerHTML=scene();$("bids").innerHTML=card(0)+card(1);$("bids").className="bids";
  $("say").textContent="";$("next").disabled=true;show("pull");$("scene").classList.add("strain");
  $("bids").querySelectorAll("b").forEach((e,k)=>NG.roll(0,bids[k],1200,v=>e.textContent=Math.round(v)));
  const t=NG.calm()?300:1350;
  if(!NG.calm())for(let i=0;i<6;i++)setTimeout(()=>{if(mine===run)NG.beep(180+i*30,.07)},i*200);
  setTimeout(()=>{
    if(mine!==run)return;
    $("scene").classList.remove("strain");
    [0,1].forEach(k=>{force[k]-=bids[k];stats[P[k]]=NG.tally(stats[P[k]],{tours:1,crans:(d===-1&&!k)||(d===1&&k)?1:0,energie:bids[k]})});
    rope+=d;hist.push([a,b]);move($("scene"));turn++;lead=1-lead;
    const w=d<0?0:1;
    if(d){$("bids").classList.add("w"+w);NG.tap(25);NG.beep(620,.18)}else NG.beep(240,.25);
    over=Math.abs(rope)===GOAL||(!force[0]&&!force[1]);
    const gap=Math.abs(a-b);
    $("pt").textContent=d?`${P[w]} gagne un cran`:"Égalité !";
    $("say").textContent=!d?"La corde ne bouge pas, et l’énergie est perdue.":gap===1?"D’un tout petit kilo !":gap>=15?`${gap} kg de trop : ça se paiera plus tard.`:rope===0?"La corde revient au centre.":"";
    $("next").textContent=over?"Voir le résultat":"Tour suivant";$("next").disabled=false;NG.announce($("pt").textContent);
  },t);
}
function nextTurn(){$("info").textContent="Tour "+(turn+1);bids=[];who=lead;handoff()}
$("next").onclick=()=>over?finish():nextTurn();
function finish(){
  const d=rope<0?0:rope>0?1:-1;
  NG.saveGame("brasdefer",{[P[0]]:Math.max(0,-rope),[P[1]]:Math.max(0,rope)},stats);
  $("etitle").textContent=d<0?"La corde a tenu : match nul !":Math.abs(rope)===GOAL?`${P[d]} remporte la corde !`:`${P[d]} gagne, à bout de forces !`;
  $("rank").innerHTML=(d===1?[1,0]:[0,1]).map(k=>`<div class="rw ${k===d?"top":""}">${NG.avatar(P[k])}<span class="n">${esc(P[k])}<small>mises : ${hist.map(h=>h[k]).join(", ")}</small></span><span class="v">reste ${force[k]} kg</span></div>`).join("");
  $("info").textContent="";show("end");if(d>=0)NG.confetti(["#d62828","#1d4e89","#ffd23f","#fff"]);
}
function newGame(){force=[START(),START()];rope=0;turn=0;lead=Math.random()<.5?0:1;hist=[];stats={};over=false;nextTurn()}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{$("info").textContent="";show("setup")};
NG.panel({
  rules:{
    but:"Être le premier à gagner trois crans d’avance.",
    pas:[
      ["","À chaque tour, chacun mise en secret une partie de son énergie."],
      ["","La mise la plus forte tire la corde d’un cran, mais les deux mises sont perdues. En cas d’égalité, la corde ne bouge pas."]
    ],
    plus:[
      ["Plus d’énergie","Si vous n’avez plus d’énergie, la corde désigne le vainqueur."]
    ]
  },
  options:[{id:"bras.force",label:"Énergie de départ",def:50,choices:[[30,"30 kg"],[50,"50 kg"],[100,"100 kg"]]}]
});
