/* Les Dés menteurs : surenchérir sur les dés de toute la table. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id;const same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same||!room)scrollTo(0,0)};
let P=[],dice=[],left=[],turn=0,bid=null,q=1,f=2,stats={},timers=[],outs=[];
/* net : dernier état reçu du salon quand chacun a son téléphone, sinon null. Le serveur arbitre alors toute la partie. */
let net=null,room=null,key="",skipT=0,full=5;   /* full : dés de chacun au départ, à ne pas dépasser */
const START=()=>NG.opt("menteurs.n",5),JOKER=()=>net?net.opts.joker:NG.opt("menteurs.joker",1);
const me=()=>net?net.me:turn,face=i=>net?NG.avatar(P[i],i):NG.avatar(P[i]);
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
  /* proposition de départ : la plus petite surenchère possible ; un choix en cours survit à une mise à jour du salon */
  const k=net&&[net.gid,net.g.round,turn,bid&&bid.q,bid&&bid.f].join(),same=k&&k===key,my=me()===turn,out=net&&!left[me()];key=k;
  if(same){/* rien de neuf pour ce tour */}else if(!bid){q=1;f=lowest()}else if(bid.f<6){q=bid.q;f=bid.f+1}else{q=Math.min(total(),bid.q+1);f=bid.q<total()?lowest():6}
  $("crew").innerHTML=P.map((p,i)=>`<div class="cm ${i===turn?"on":""} ${left[i]?"":"dead"} ${net&&net.players[i].off?"away":""}">${face(i)}<span>${esc(p)}</span><i role="img" aria-label="${left[i]} dé${left[i]>1?"s":""}">${"<u></u>".repeat(left[i])||"–"}</i></div>`).join("");
  $("last").innerHTML=bid?`<span>${esc(P[bid.by])} annonce au moins</span><span class="w">${bid.q} × ${die(bid.f)}</span>`:`<span>Première annonce : combien de dés identiques sur toute la table ?</span>`;
  $("me").innerHTML=!net?`${face(turn)}À toi, ${esc(P[turn])}`:out?"Tu regardes la fin":my?`${face(turn)}À toi de parler`:`${face(net.me)}Tes dés`;
  if(net)$("tray").innerHTML=out?"":dice[net.me].map(v=>box(v)).join(""),$("tray").setAttribute("aria-label","Tes dés : "+dice[net.me].join(", "));else hide_();
  $("hold").classList.toggle("hide",!!net);$("tray").classList.toggle("hide",!!out);
  $("liar").classList.toggle("hide",!bid);$("pile").classList.toggle("hide",!bid||left[turn]>=full);$("make").classList.toggle("hide",!my||!!maxed());$("say").classList.toggle("hide",!!maxed());$("acts").classList.toggle("hide",!my);
  waiting(my);faces();ready();show("turn");
}
/* En salon : qui on attend, et la possibilité de continuer sans un joueur parti depuis plus d'une minute */
function waiting(my){
  clearTimeout(skipT);$("skipbox").classList.add("hide");$("wait").classList.toggle("hide",!net||my);if(!net||my)return;
  const p=net.players[turn],n=turn;$("wait").textContent=p.off?`${P[n]} n’est plus connecté. Sa place est gardée.`:`${P[n]} réfléchit…`;
  if(p.off)skipT=setTimeout(()=>{$("skip").textContent=`Continuer sans ${P[n]}`;$("skip").onclick=()=>room.send({t:"skip",i:n});$("skipbox").classList.remove("hide")},Math.max(0,net.patience-p.off)+300);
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
  if(!higher(q,f))return;if(net){NG.tap(12);return room.send({t:"bid",q,f})}bid={q,f,by:turn};stats[P[turn]]=NG.tally(stats[P[turn]],{annonces:1});NG.tap(12);NG.beep(400,.1);turn=nxt(turn);play();bump();
};
function bump(){NG.fx($("last"),[{transform:"scale(1.25)",opacity:0},{transform:"none",opacity:1}],260)}
/* ---------- « Menteur ! » : on soulève tous les gobelets et on compte ---------- */
$("liar").onclick=()=>{
  if(net)return room.send({t:"liar"});
  const by=turn,b=bid,n=dice.flat().filter(v=>hits(v,b)).length,lied=n<b.q,loser=lied?b.by:by;
  stats[P[by]]=NG.tally(stats[P[by]],{accuse:1,juste:lied?1:0});stats[P[b.by]]=NG.tally(stats[P[b.by]],{pris:lied?1:0});
  reveal({by,bid:b,n,lied,loser,dead:left[loser]===1},alive(),()=>settle(loser,-1));
};
/* ---------- « Pile-poil ! » : compte exact, on regagne un dé perdu ; sinon on en perd un autre ---------- */
$("pile").onclick=()=>{
  if(net)return room.send({t:"pile"});
  const by=turn,b=bid,n=dice.flat().filter(v=>hits(v,b)).length,exact=n===b.q;
  stats[P[by]]=NG.tally(stats[P[by]],{pile:1,poil:exact?1:0});
  reveal({pile:true,by,bid:b,n,exact,loser:exact?null:by,dead:!exact&&left[by]===1},alive(),()=>settle(by,exact?1:-1));
};
/* fin d'une révélation : le joueur i gagne ou perd un dé, puis relance */
function settle(i,d){
  left[i]+=d;const dead=!left[i],l=alive();if(dead)outs.push(i);
  $("snext").disabled=false;$("snext").onclick=()=>l.length<2?finish(l[0]):deal(dead?nxt(i):i);
}
const hits=(v,b)=>v===b.f||(JOKER()&&v===1);
/* r = {by, bid, n, lied, loser, dead} ou, pour « Pile-poil ! », {pile, by, bid, n, exact, loser, dead} ; seats : joueurs qui avaient des dés, done : appelé quand le compte est fini */
function reveal(r,seats,done){
  const b=r.bid,last=r.dead&&seats.length<3;
  $("shq").innerHTML=`${r.pile?`${esc(P[r.by])} dit « Pile-poil ! »`:`${esc(P[r.by])} ne croit pas ${esc(P[b.by])}`} <small>Annonce${r.pile?` de ${esc(P[b.by])}`:""} : au moins ${b.q} dé${b.q>1?"s":""} de ${b.f}${JOKER()?", têtes de mort comprises":""}</small>`;
  $("table").innerHTML=seats.map(i=>`<div class="tb"><span class="nm">${face(i)}<span>${esc(P[i])}</span></span><span class="ds" aria-label="${dice[i].join(", ")}">${dice[i].map(v=>box(v)).join("")}</span></div>`).join("");
  $("cnt").textContent="0";$("ver").textContent="";$("snext").disabled=true;$("snext").textContent="Rejeter les dés";show("show");NG.beep(140,.3);
  const on=[...$("table").querySelectorAll(".die")].filter(d=>hits(+d.dataset.v,b)),gap=NG.calm()?60:Math.min(420,2600/Math.max(1,on.length));
  on.forEach((d,i)=>timers.push(setTimeout(()=>{d.classList.add("hit");$("cnt").textContent=i+1;NG.beep(300+i*45,.1);NG.tap(8)},700+i*gap)));
  timers.push(setTimeout(()=>{
    $("cnt").textContent=`${r.n} sur ${b.q}`;$("ver").textContent=r.exact?`Pile-poil ! ${P[r.by]} regagne un dé.`:`${r.pile?"Raté, le compte n’y est pas !":r.lied?`${P[b.by]} a menti !`:`${P[b.by]} disait vrai !`} ${P[r.loser]} perd un dé${r.dead?" et quitte la table":""}.`;
    if(NG.soundOn()&&navigator.vibrate)navigator.vibrate(r.lied||r.exact?[60,40,160]:80);NG.beep(r.exact?880:r.lied?620:200,.35);
    if(last)$("snext").textContent="Voir le capitaine";
    done();
  },1000+on.length*gap));
}
function finish(w){
  save();podium([w,...outs.slice().reverse()]);
}
function save(){NG.saveGame("menteurs",Object.fromEntries(P.map((p,i)=>[p,left[i]])),stats)}
function podium(r){
  const w=r[0];$("info").textContent="";$("etitle").textContent=`${P[w]} est le roi des menteurs`;
  $("rank").innerHTML=r.map((i,k)=>{const s=stats[P[i]]||{};return `<div class="rw ${k?"":"top"}">${face(i)}<span class="n">${esc(P[i])}<small>${s.juste||0} menteur${(s.juste||0)>1?"s":""} démasqué${(s.juste||0)>1?"s":""}, pris ${s.pris||0} fois</small></span><span class="v">${k?`${k+1}e`:`${left[i]} dé${left[i]>1?"s":""}`}</span></div>`}).join("");
  show("end");NG.confetti(["#f2a81d","#c9252b","#fff8e6","#1f6b4a"]);
}
const stopTimers=()=>{timers.forEach(clearTimeout);timers=[];clearTimeout(skipT)};
function newGame(){stopTimers();full=START();left=P.map(()=>full);stats={};outs=[];deal(Math.floor(Math.random()*P.length))}
$("start").onclick=newGame;$("again").onclick=()=>net?room.send({t:"again"}):newGame();$("menu").onclick=()=>net?room.leave():show("setup");

/* ---------- Chacun son téléphone : le serveur envoie l'état, ce téléphone l'affiche ---------- */
const endLabels=(a,b)=>{$("again").textContent=a;$("menu").textContent=b};
let shown="";
function onState(s){
  const g=s.g,was=net,old=turn,oldBid=bid;net=s;P.splice(0,P.length,...s.players.map(p=>p.name));left=g.left;turn=g.turn;bid=g.bid;full=s.opts.n;
  dice=g.dice||P.map((_,i)=>i===s.me?g.mine:[]);
  const id=[s.gid,g.round,g.phase].join(),again=id===shown;shown=id;
  if(g.phase==="turn"){
    if(!again)stopTimers();
    $("info").textContent=`${total()} dés en jeu`;play();
    if(again&&bid&&(!oldBid||oldBid.q!==bid.q||oldBid.f!==bid.f)){bump();NG.beep(400,.1)}
    if(turn===s.me&&(!again||old!==turn))NG.tap(40);
  }else if(g.phase==="show"){
    if(again)return;
    stopTimers();
    /* les dés dévoilés sont ceux d'avant le résultat : la table garde le joueur qui vient de perdre son dernier dé */
    const t=Date.now()+g.wait;
    reveal(g.rev,P.map((_,i)=>i).filter(i=>dice[i].length),()=>{
      timers.push(setTimeout(()=>{$("snext").disabled=false},Math.max(0,t-Date.now())+150));$("snext").onclick=()=>room.send({t:"next"});
    });
  }else{
    const boss=s.me===s.host;endLabels(boss?"Nouvelle partie":`On attend ${P[s.host]}`,"Quitter");$("again").disabled=!boss;
    if(again&&was)return;
    stopTimers();stats=Object.fromEntries(P.map((p,i)=>[p,g.st[i]]));podium(g.rank);
    /* une seule sauvegarde par partie, sur le téléphone qui l'a créée */
    if(room.once(s.gid)){save()}
  }
}
/* réglages et joueurs de ce téléphone, remis en place en quittant le salon */
let table=null;
room=NG.salon({
  game:"menteurs",best:"salon",min:2,setup:$("setup"),show,
  options:()=>({n:NG.opt("menteurs.n",5),joker:NG.opt("menteurs.joker",1)}),
  describe:o=>`${o.n} dés par joueur, ${o.joker?"les têtes de mort sont des jokers":"un 1 vaut 1"}. 2 à 6 joueurs.`,
  onState:s=>{if(!table)table=P.slice();onState(s)},
  onLeave:()=>{stopTimers();if(table)P.splice(0,P.length,...table);table=null;net=null;shown=key="";$("info").textContent="";$("again").disabled=false;endLabels("Rejouer","Changer les joueurs")}
});
NG.panel({
  rules:{
    but:"Être le dernier à avoir des dés.",
    pas:[
      ["Annonce","Chacun a ses dés cachés. À ton tour, maintiens le doigt pour voir les tiens, puis annonce combien de dés d’une valeur il y a sur toute la table, par exemple « cinq 4 »."],
      ["Monte","Chaque annonce doit monter : plus de dés, ou autant de dés d’une valeur plus haute."],
      ["Crie « menteur ! »","Tu ne crois pas l’annonce précédente ? On compte tous les dés : s’il y en a assez, tu perds un dé ; sinon, c’est le menteur qui en perd un."]
    ],
    plus:[
      ["Dire « pile-poil ! »","Tu as déjà perdu un dé et tu penses que l’annonce est exacte ? Si le compte est juste, au dé près, tu regagnes un dé ; sinon, tu en perds un."],
      ["Les têtes de mort","Elles remplacent n’importe quelle valeur."]
    ]
  },
  options:[{id:"menteurs.n",label:"Dés par joueur",def:5,choices:[[3,"3 dés"],[4,"4 dés"],[5,"5 dés"]]},{id:"menteurs.joker",label:"Têtes de mort jokers",def:1,choices:[[1,"Oui"],[0,"Non, un 1 vaut 1"]]}],
  onChange:()=>{if(room)room.sync()}
});
