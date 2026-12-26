let D = [];  /* chargé depuis data/motinterdit.json */
let order=[],i=0,found=0,t=30,timer,DUR=30,player="";
/* Mode Équipe : P = joueurs, side[nom] = équipe (0 ou 1), turns = ordre de passage, words[nom] = mots devinés */
let P=[],side={},turns=[],k=0,words={},team=false;
const TEAMS=["🔴 Rouges","🔵 Bleus"];
const session=NuageGames.session("motinterdit"),esc=NuageGames.esc;
const who=NuageGames.who([...document.querySelectorAll("[data-who]")],{label:"Qui fait deviner ?"});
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
  DUR=NuageGames.opt("duree",30);found=0;$("sc").textContent=0;player=team?turns[k]:who.name();t=DUR;show("play");card();tick();NuageGames.keepAwake(true);
  /* décompte calculé sur l'horloge (Date.now) : reste exact même si le navigateur ralentit les minuteurs */
  const end=Date.now()+DUR*1000;
  clearInterval(timer);timer=setInterval(()=>{t=Math.max(0,Math.ceil((end-Date.now())/1000));tick();if(t<=0){clearInterval(timer);finish()}},200);
}
function tick(){$("t").textContent=t;const b=$("b");b.style.width=(t/DUR*100)+"%";b.style.background=t>10?"#4ade80":t>5?"#fbbf24":"#ef4444"}
function finish(){
  NuageGames.keepAwake(false);NuageGames.signal("Temps écoulé !");i++;
  $("final").textContent=found;$("endnote").textContent=(found>1?"mots devinés":"mot deviné")+(player?" grâce à "+player:"");
  $("efree").classList.toggle("hide",team);$("escore").classList.toggle("hide",!team);$("nextturn").classList.toggle("hide",!team);
  if(team){
    words[player]=(words[player]||0)+found;k++;board("escore");
    $("nextturn").textContent=k<turns.length?"Joueur suivant : "+turns[k]+" →":"Voir le résultat final";
  }else session.end();   /* mode Libre : un tour = une partie */
  session.add(player,{m:1,mots:found,"^record":found});show("end");
}
$("ok").onclick=()=>{found++;$("sc").textContent=found;i++;card()};
$("skip").onclick=()=>{i++;card()};
$("go").onclick=start;$("again").onclick=start;$("ready").onclick=start;
$("menu").onclick=()=>show("home");

/* ---------- Mode Équipe ---------- */
const members=s=>P.filter(p=>side[p]===s);
const total=s=>members(s).reduce((a,p)=>a+(words[p]||0),0);
const board=id=>{$(id).innerHTML=TEAMS.map((n,s)=>`<div class="team t${s}"><b>${n}</b><span class="pts">${total(s)}</span></div>`).join("")};
function drawTeams(){
  P.forEach(p=>{if(side[p]===undefined)side[p]=members(0).length<=members(1).length?0:1});
  Object.keys(side).forEach(p=>{if(!P.includes(p))delete side[p]});
  $("tlist").innerHTML=TEAMS.map((n,s)=>`<div class="team t${s}"><b>${n}</b>${members(s).map(p=>`<button type="button" data-p="${esc(p)}" aria-label="${esc(p)} : passer dans l’autre équipe">${esc(p)} ⇄</button>`).join("")}</div>`).join("");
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
  $("pturn").textContent="Tour "+(k+1)+" sur "+turns.length+" · "+TEAMS[s];
  $("pname").textContent="Au tour de "+turns[k];
  $("phow").textContent="Prends le téléphone. Seule ton équipe devine : "+members(s).filter(p=>p!==turns[k]).join(", ")+".";
  $("sc").textContent=0;board("pscore");show("pass");
}
$("nextturn").onclick=()=>{if(k<turns.length)pass();else result()};
function result(){
  const a=total(0),b=total(1);
  P.forEach(p=>session.add(p,{d:1,v:a!==b&&side[p]===(a>b?0:1)?1:0}));session.end();
  $("wtitle").textContent=a===b?"🤝 Égalité !":"🏆 Victoire des "+TEAMS[a>b?0:1]+" !";
  board("wscore");
  $("wrows").innerHTML=P.slice().sort((x,y)=>(words[y]||0)-(words[x]||0)).map(p=>`<div class="wr"><span>${TEAMS[side[p]].split(" ")[0]} ${esc(p)}</span><span>${plural(words[p]||0)}</span></div>`).join("");
  show("win");NuageGames.announce($("wtitle").textContent);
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
  ["libre","🎤 Libre","Une personne fait deviner autant de mots que possible, puis la partie est finie."],
  ["equipe","👥 Équipe","Chacun fait deviner à son équipe, à tour de rôle. L’équipe qui trouve le plus de mots gagne."]
]}).value());
NuageGames.panel({
  rules:'Fais deviner le mot affiché sans prononcer ni ce mot ni les mots interdits. Les autres devinent ; toi, tu valides avec « Trouvé ! » ou tu passes.\nMode Libre : une seule personne fait deviner, puis la partie est finie. Mode Équipe : les deux équipes passent en alternance, et chacune joue le même nombre de tours.',
  options:[{id:'duree',label:'Durée du tour',def:30,choices:[[20,'20 secondes'],[30,'30 secondes'],[45,'45 secondes'],[60,'60 secondes']]},
    {id:'passages',label:'Passages par joueur (Équipe)',def:1,choices:[[1,'1'],[2,'2'],[3,'3']]}],
  onChange:function(id,v){ if(id==='duree')$('dur').textContent=v; }
});
$('dur').textContent=NuageGames.opt('duree',30);
NuageGames.boot('data/motinterdit.json', function(d){ D = d.items.map(function(i){return [i.text].concat(i.forbidden)}) });
