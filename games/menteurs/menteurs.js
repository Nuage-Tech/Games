/* Les Dés menteurs : surenchérir sur les dés de toute la table. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","turn","show","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));scrollTo(0,0)};
let P=[],dice=[],left=[],turn=0,bid=null,q=1,f=2,stats={},timers=[],outs=[];
const START=()=>NG.opt("menteurs.n",5),JOKER=()=>NG.opt("menteurs.joker",1);
NG.playerSetup({players:P,min:2,max:6});

/* ---------- Dés : le 1 est une tête de mort, joker par défaut ---------- */
const DOT={1:[[50,50]],2:[[28,28],[72,72]],3:[[26,26],[50,50],[74,74]],4:[[28,28],[72,28],[28,72],[72,72]],5:[[26,26],[74,26],[50,50],[26,74],[74,74]],6:[[28,24],[72,24],[28,50],[72,50],[28,76],[72,76]]};
function die(v){
  const skull=v===1&&JOKER();
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="5" y="8" width="90" height="89" rx="20" fill="#2e120a"/><rect x="5" y="4" width="90" height="88" rx="20" fill="${skull?"#c9252b":"#fff8e6"}" stroke="#2e120a" stroke-width="6"/>${skull?'<path d="M26 45q0-25 24-25t24 25q0 11-9 16v13H35V61q-9-5-9-16z" fill="#fff8e6"/><circle cx="40" cy="46" r="7" fill="#c9252b"/><circle cx="60" cy="46" r="7" fill="#c9252b"/><path d="M45 74v-9M55 74v-9" stroke="#c9252b" stroke-width="4"/>':DOT[v].map(([x,y])=>`<circle cx="${x}" cy="${y-2}" r="9.500" fill="#2e120a"/>`).join("")}</svg>`;
}
const box=(v,c)=>`<span class="die ${c||""}" data-v="${v}">${die(v)}</span>`;
const total=()=>left.reduce((a,b)=>a+b,0),alive=()=>P.map((_,i)=>i).filter(i=>left[i]>0);
const lowest=()=>JOKER()?2:1,nxt=i=>{do i=(i+1)%P.length;while(!left[i]);return i};
/* une annonce doit monter : plus de dés, ou autant de dés d'une valeur plus haute */
const higher=(n,v)=>!bid?n>=1:n>bid.q||(n===bid.q&&v>bid.f);
const maxed=()=>bid&&bid.q===total()&&bid.f===6;

function deal(first){
  dice=left.map(n=>Array.from({length:n},()=>1+Math.floor(Math.random()*6)).sort((a,b)=>a-b));bid=null;turn=first;
  $("info").textContent=`${total()} dés en jeu`;play();
}
function play(){
  /* proposition de départ : la plus petite surenchère possible */
  if(!bid){q=1;f=lowest()}else if(bid.f<6){q=bid.q;f=bid.f+1}else{q=Math.min(total(),bid.q+1);f=bid.q<total()?lowest():6}
  $("crew").innerHTML=P.map((p,i)=>`<div class="cm ${i===turn?"on":""} ${left[i]?"":"dead"}">${NG.avatar(p)}<span>${esc(p)}</span><i role="img" aria-label="${left[i]} dé${left[i]>1?"s":""}">${"<u></u>".repeat(left[i])||"–"}</i></div>`).join("");
  $("last").innerHTML=bid?`<span>${esc(P[bid.by])} annonce au moins</span><span class="w">${bid.q} × ${die(bid.f)}</span>`:`<span>Première annonce : combien de dés identiques sur toute la table ?</span>`;
  $("me").innerHTML=`${NG.avatar(P[turn])}À toi, ${esc(P[turn])}`;hide_();$("liar").classList.toggle("hide",!bid);$("make").classList.toggle("hide",!!maxed());$("say").classList.toggle("hide",!!maxed());
  faces();ready();show("turn");
}
function faces(){$("faces").innerHTML=[1,2,3,4,5,6].filter(v=>v>=lowest()).map(v=>`<button type="button" role="radio" data-v="${v}" aria-checked="${v===f}" aria-label="${v}">${die(v)}</button>`).join("")}
function ready(){
  const ok=higher(q,f);$("q").textContent=`${q} dé${q>1?"s":""}`;$("less").disabled=q<=1||(bid&&q<=bid.q);$("plus").disabled=q>=total();
  $("say").disabled=!ok;$("say").textContent=ok?`J’annonce ${q} × ${f}`:"Trop bas";
}
$("faces").onclick=e=>{const b=e.target.closest("button");if(!b)return;f=+b.dataset.v;NG.tap(6);faces();ready()};
$("less").onclick=()=>{q--;NG.tap(6);ready()};$("plus").onclick=()=>{q++;NG.tap(6);ready()};

/* Les dés ne se montrent que pendant l'appui */
function peek(on){
  $("hold").classList.toggle("held",on);if(!on)return hide_();
  $("tray").innerHTML=dice[turn].map(v=>box(v)).join("");$("tray").setAttribute("aria-label","Tes dés : "+dice[turn].join(", "));NG.tap(10);
}
function hide_(){$("tray").innerHTML=(dice[turn]||[]).map(()=>'<span class="die"><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="8" y="8" width="84" height="84" rx="20" fill="#13462f" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-dasharray="14 10"/></svg></span>').join("");$("tray").removeAttribute("aria-label")}
$("hold").onpointerdown=e=>{if(e.button)return;try{$("hold").setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}peek(true)};
["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>$("hold").addEventListener(t,()=>peek(false)));
$("hold").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)peek(true)}};$("hold").onkeyup=()=>peek(false);
$("hold").onclick=e=>{if(e.detail===0&&!e.pointerType)peek(!$("hold").classList.contains("held"))};
$("turn").oncontextmenu=e=>e.preventDefault();

$("say").onclick=()=>{
  if(!higher(q,f))return;bid={q,f,by:turn};stats[P[turn]]=NG.tally(stats[P[turn]],{annonces:1});NG.tap(12);NG.beep(400,.1);turn=nxt(turn);play();
  NG.fx($("last"),[{transform:"scale(1.25)",opacity:0},{transform:"none",opacity:1}],260);
};
/* ---------- « Menteur ! » : on soulève tous les gobelets et on compte ---------- */
$("liar").onclick=()=>{
  const by=turn,b=bid,hit=v=>v===b.f||(JOKER()&&v===1),n=dice.flat().filter(hit).length,lied=n<b.q,loser=lied?b.by:by;
  stats[P[by]]=NG.tally(stats[P[by]],{accuse:1,juste:lied?1:0});stats[P[b.by]]=NG.tally(stats[P[b.by]],{pris:lied?1:0});
  $("shq").innerHTML=`${esc(P[by])} ne croit pas ${esc(P[b.by])} <small>Annonce : au moins ${b.q} dé${b.q>1?"s":""} de ${b.f}${JOKER()?", têtes de mort comprises":""}</small>`;
  $("table").innerHTML=alive().map(i=>`<div class="tb"><span class="nm">${NG.avatar(P[i])}<span>${esc(P[i])}</span></span><span class="ds" aria-label="${dice[i].join(", ")}">${dice[i].map(v=>box(v)).join("")}</span></div>`).join("");
  $("cnt").textContent="0";$("ver").textContent="";$("snext").disabled=true;$("snext").textContent="Rejeter les dés";show("show");NG.beep(140,.3);
  const hits=[...$("table").querySelectorAll(".die")].filter(d=>hit(+d.dataset.v)),gap=NG.calm()?60:Math.min(420,2600/Math.max(1,hits.length));
  hits.forEach((d,i)=>timers.push(setTimeout(()=>{d.classList.add("hit");$("cnt").textContent=i+1;NG.beep(300+i*45,.1);NG.tap(8)},700+i*gap)));
  timers.push(setTimeout(()=>{
    left[loser]--;const dead=!left[loser];if(dead)outs.push(loser);
    $("cnt").textContent=`${n} sur ${b.q}`;$("ver").textContent=`${lied?`${P[b.by]} a menti !`:`${P[b.by]} disait vrai !`} ${P[loser]} perd un dé${dead?" et quitte la table":""}.`;
    if(NG.soundOn()&&navigator.vibrate)navigator.vibrate(lied?[60,40,160]:80);NG.beep(lied?620:200,.35);
    const l=alive();$("snext").disabled=false;if(l.length<2)$("snext").textContent="Voir le capitaine";
    $("snext").onclick=()=>l.length<2?finish(l[0]):deal(dead?nxt(loser):loser);
  },1000+hits.length*gap));
};
function finish(w){
  NG.saveGame("menteurs",Object.fromEntries(P.map((p,i)=>[p,left[i]])),stats);$("info").textContent="";
  const r=[w,...outs.slice().reverse()];$("etitle").textContent=`${P[w]} est le roi des menteurs`;
  $("rank").innerHTML=r.map((i,k)=>{const s=stats[P[i]]||{};return `<div class="rw ${k?"":"top"}">${NG.avatar(P[i])}<span class="n">${esc(P[i])}<small>${s.juste||0} menteur${(s.juste||0)>1?"s":""} démasqué${(s.juste||0)>1?"s":""}, pris ${s.pris||0} fois</small></span><span class="v">${k?`${k+1}e`:`${left[i]} dé${left[i]>1?"s":""}`}</span></div>`}).join("");
  show("end");NG.confetti(["#f2a81d","#c9252b","#fff8e6","#1f6b4a"]);
}
function newGame(){timers.forEach(clearTimeout);timers=[];left=P.map(START);stats={};outs=[];deal(Math.floor(Math.random()*P.length))}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.panel({
  rules:"Chacun a ses dés cachés. À ton tour, maintiens le doigt pour voir les tiens, puis annonce combien de dés d’une valeur il y a sur toute la table, par exemple « cinq 4 ». Chaque annonce doit monter : plus de dés, ou autant de dés d’une valeur plus haute.\nTu ne crois pas l’annonce précédente ? Crie « menteur ! ». On compte tous les dés : s’il y en a assez, tu perds un dé ; sinon, c’est le menteur qui en perd un. Le dernier à avoir des dés gagne.\nLes têtes de mort remplacent n’importe quelle valeur.",
  options:[{id:"menteurs.n",label:"Dés par joueur",def:5,choices:[[3,"3 dés"],[4,"4 dés"],[5,"5 dés"]]},{id:"menteurs.joker",label:"Têtes de mort jokers",def:1,choices:[[1,"Oui"],[0,"Non, un 1 vaut 1"]]}]
});
