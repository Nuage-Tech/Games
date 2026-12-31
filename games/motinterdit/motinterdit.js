let D = [];  /* chargé depuis data/motinterdit.json */
let order=[],i=0,found=0,got=[],t=30,timer,DUR=30,player="";
/* Mode Équipe : P = joueurs, side[nom] = équipe (0 ou 1), turns = ordre de passage, words[nom] = mots devinés */
let P=[],side={},turns=[],k=0,words={},team=false;
const TEAMS=["Rouges","Bleus"];
const session=NuageGames.session("motinterdit"),esc=NuageGames.esc;
const who=NuageGames.who([...document.querySelectorAll("[data-who]")],{label:"Qui fait deviner ?"});
const $=id=>document.getElementById(id);
const show=id=>["home","pass","play","end","win"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const plural=n=>n+" mot"+(n>1?"s":"");
const shuffle = NuageGames.shuffle;
function card(){
  if(i>=order.length){order=shuffle(D.map((_,k)=>k));i=0}
  const c=D[order[i]];$("w").textContent=c[0];$("forb").innerHTML=c.slice(1).map(x=>`<li>${NuageGames.esc(x)}</li>`).join("");
}
function start(){
  if(!order.length)order=shuffle(D.map((_,k)=>k));
  DUR=NuageGames.opt("duree",30);found=0;got=[];$("sc").textContent=0;player=team?turns[k]:who.name();t=DUR;show("play");card();tick();NuageGames.keepAwake(true);
  /* décompte calculé sur l'horloge (Date.now) : reste exact même si le navigateur ralentit les minuteurs */
  const end=Date.now()+DUR*1000;
  clearInterval(timer);timer=setInterval(()=>{t=Math.max(0,Math.ceil((end-Date.now())/1000));tick();if(t<=0){clearInterval(timer);finish()}},200);
}
function tick(){NuageGames.text($("t"),t);$("b").style.transform="scaleX("+t/DUR+")";document.body.classList.toggle("hurry",t<=10&&t>0)}
function finish(){
  NuageGames.keepAwake(false);NuageGames.signal("Temps écoulé !");i++;document.body.classList.remove("hurry");
  $("final").textContent=found;$("endnote").textContent=(found>1?"mots devinés":"mot deviné")+(player?" grâce à "+player:"");
  $("got").innerHTML=got.map(x=>`<li>${esc(x)}</li>`).join("");
  ["efree","again","menu"].forEach(x=>$(x).classList.toggle("hide",team));$("escore").classList.toggle("hide",!team);$("nextturn").classList.toggle("hide",!team);
  if(team){
    words[player]=(words[player]||0)+found;k++;board("escore");
    $("nextturn").textContent=k<turns.length?"Joueur suivant : "+turns[k]:"Voir le résultat final";
  }else session.end();   /* mode Libre : un tour = une partie */
  session.add(player,{m:1,mots:found,"^record":found});show("end");
}
/* La fiche suivante arrive tout de suite : l'ancienne n'est qu'une copie qui s'envole */
function fly(ok){
  const s=$("sheet");if(NuageGames.calm())return;
  const c=s.cloneNode(true),b=s.getBoundingClientRect();
  c.removeAttribute("id");c.setAttribute("aria-hidden","true");c.querySelectorAll("[id]").forEach(e=>e.removeAttribute("id"));
  c.style.cssText=`position:fixed;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;margin:0;z-index:5;pointer-events:none`;
  document.body.appendChild(c);
  c.animate([{transform:"none",opacity:1},{transform:ok?"translateY(-110vh) rotate(8deg)":"translateX(-110vw) rotate(-10deg)",opacity:1}],{duration:320,easing:"ease-in",fill:"forwards"}).onfinish=()=>c.remove();
  NuageGames.fx(s,[{transform:"scale(.92)"},{transform:"rotate(-.7deg)"}],220);
}
$("ok").onclick=()=>{fly(true);NuageGames.tap(15);found++;got.push(D[order[i]][0]);$("sc").textContent=found;i++;card()};
$("skip").onclick=()=>{fly(false);i++;card()};
$("go").onclick=start;$("again").onclick=start;$("ready").onclick=start;
$("menu").onclick=()=>show("home");

/* ---------- Mode Équipe ---------- */
const members=s=>P.filter(p=>side[p]===s);
const total=s=>members(s).reduce((a,p)=>a+(words[p]||0),0);
const board=id=>{$(id).innerHTML=TEAMS.map((n,s)=>`<div class="team t${s}"><b>${n}</b><span class="pts">${total(s)}</span></div>`).join("")};
function drawTeams(){
  P.forEach(p=>{if(side[p]===undefined)side[p]=members(0).length<=members(1).length?0:1});
  Object.keys(side).forEach(p=>{if(!P.includes(p))delete side[p]});
  $("tlist").innerHTML=TEAMS.map((n,s)=>`<div class="team t${s}"><b>${n}</b>${members(s).map(p=>`<button type="button" data-p="${esc(p)}" aria-label="${esc(p)} : passer dans l’autre équipe">${NuageGames.avatar(p)}${esc(p)}</button>`).join("")}</div>`).join("");
  const ok=members(0).length>1&&members(1).length>1;
  $("start").disabled=!ok;$("mix").classList.toggle("hide",P.length<4);
  $("tnote").textContent=ok?"Touche un prénom dans une équipe pour le changer de camp.":"Il faut au moins 2 joueurs par équipe.";
}
/* Les équipes alternent. Si l'une a moins de joueurs, certains repassent : chaque équipe joue le même nombre de tours. */
function newMatch(){
  const a=shuffle(members(0)),b=shuffle(members(1)),n=Math.max(a.length,b.length)*NuageGames.opt("passages",1),first=Math.random()<.5;
  turns=[];for(let r=0;r<n;r++){const x=a[r%a.length],y=b[r%b.length];turns.push(...(first?[x,y]:[y,x]))}
  words={};k=0;session.end();pass();
}
function pass(){
  const s=side[turns[k]];
  $("pturn").textContent="Tour "+(k+1)+" sur "+turns.length+" · "+TEAMS[s];$("pass").dataset.team=s;
  $("pav").innerHTML=NuageGames.avatar(turns[k]);$("pname").textContent=turns[k];
  $("phow").textContent="Prends le téléphone. Seule ton équipe devine : "+members(s).filter(p=>p!==turns[k]).join(", ")+".";
  $("sc").textContent=0;board("pscore");show("pass");
}
$("nextturn").onclick=()=>{if(k<turns.length)pass();else result()};
function result(){
  const a=total(0),b=total(1);
  P.forEach(p=>session.add(p,{d:1,v:a!==b&&side[p]===(a>b?0:1)?1:0}));session.end();
  $("wtitle").textContent=a===b?"Égalité !":"Victoire des "+TEAMS[a>b?0:1]+" !";
  board("wscore");
  $("wrows").innerHTML=P.slice().sort((x,y)=>(words[y]||0)-(words[x]||0)).map(p=>`<div class="rw t${side[p]}">${NuageGames.avatar(p)}<span class="n">${esc(p)}<small>${TEAMS[side[p]]}</small></span><span class="v">${plural(words[p]||0)}</span></div>`).join("");
  show("win");if(a!==b)NuageGames.confetti(a>b?["#c4142a","#ffd23f","#111"]:["#1554c0","#ffd23f","#111"]);NuageGames.announce($("wtitle").textContent);
}
$("tlist").onclick=e=>{const b=e.target.closest("button");if(b){side[b.dataset.p]=1-side[b.dataset.p];drawTeams()}};
$("mix").onclick=()=>{shuffle(P.slice()).forEach((p,n)=>side[p]=n%2);drawTeams()};
$("start").onclick=newMatch;$("replay").onclick=newMatch;
$("quit").onclick=$("wmenu").onclick=()=>{$("sc").textContent=0;show("home")};
NuageGames.playerSetup({players:P,min:4,max:12});
/* la saisie commune ne connaît que la liste des joueurs : on recalcule les équipes à chaque changement */
new MutationObserver(drawTeams).observe($("chips"),{childList:true});
drawTeams();

function setMode(m){team=m==="equipe";$("solo").classList.toggle("hide",team);$("teams").classList.toggle("hide",!team)}
setMode(NuageGames.modes($("mode"),{id:"motmode",def:"libre",onChange:setMode,choices:[
  ["libre","Libre","Une personne fait deviner autant de mots que possible, puis la partie est finie."],
  ["equipe","Équipe","Chacun fait deviner à son équipe, à tour de rôle. L’équipe qui trouve le plus de mots gagne."]
]}).value());
NuageGames.panel({
  rules:{
    but:"Faire deviner le mot affiché sans prononcer ni ce mot ni les mots interdits.",
    pas:[
      ["","Les autres devinent."],
      ["","Toi, tu valides avec « Trouvé ! » ou tu passes."]
    ],
    plus:[
      ["Mode Libre","Une seule personne fait deviner, puis la partie est finie."],
      ["Mode Équipe","Les deux équipes passent en alternance, et chacune joue le même nombre de tours."]
    ]
  },
  options:[{id:'duree',label:'Durée du tour',def:30,choices:[[20,'20 secondes'],[30,'30 secondes'],[45,'45 secondes'],[60,'60 secondes']]},
    {id:'passages',label:'Passages par joueur (Équipe)',def:1,choices:[[1,'1'],[2,'2'],[3,'3']]}],
  onChange:function(id,v){ if(id==='duree')$('dur').textContent=v; }
});
$('dur').textContent=NuageGames.opt('duree',30);
NuageGames.boot('data/motinterdit.json', function(d){ D = d.items.map(function(i){return [i.text].concat(i.forbidden)}) });
