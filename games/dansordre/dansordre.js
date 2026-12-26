let Q = [];  /* chargé depuis data/dansordre.json */
let P=[],order=[],qi=0,pi=0,scores={},round={},cur,arr=[],timer,ROUNDS=5,stats={};
const $=id=>document.getElementById(id);
const show=id=>["setup","pass","play","reveal","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const esc=NuageGames.esc;
function fmt(v){return cur.format==="year"?String(v):v.toLocaleString("fr-FR")+(cur.unit?" "+cur.unit:"")}
NuageGames.playerSetup({players:P,min:1,max:6,onAdd:p=>scores[p]=0});

function newGame(){
  ROUNDS=Math.min(NuageGames.opt("rounds",5),Q.length);
  P.forEach(p=>scores[p]=0);stats={};
  order=NuageGames.shuffle(Q.map((_,i)=>i)).slice(0,ROUNDS);
  qi=0;nextRound();
}
function nextRound(){
  cur=Q[order[qi]];pi=0;round={};
  $("info").textContent="Manche "+(qi+1)+"/"+ROUNDS;
  turn();
}
function turn(){
  if(P.length===1){begin();return}
  $("pav").innerHTML=NuageGames.avatar(P[pi]);$("pname").textContent=P[pi];show("pass");
}
$("ready").onclick=begin;
function begin(){
  /* mélange, en évitant de commencer dans le bon ordre */
  do{arr=NuageGames.shuffle(cur.items.slice())}while(arr.every((x,i)=>x===cur.sorted[i]));
  $("theme").textContent=cur.title+(P.length>1?" · "+P[pi]:"");
  $("crit").textContent="Classe ces éléments "+cur.order+".";
  render();show("play");
  NuageGames.announce($("crit").textContent);
  const lim=NuageGames.opt("time",30);clearInterval(timer);
  if(lim>0){
    const end=Date.now()+lim*1000;NuageGames.keepAwake(true);tick(end);
    timer=setInterval(()=>{if(!tick(end)){clearInterval(timer);NuageGames.signal("Temps écoulé !");validate()}},250);
  }
  $("tb").parentNode.classList.toggle("hide",!(lim>0));
}
function tick(end){
  const r=Math.max(0,Math.ceil((end-Date.now())/1000));
  $("time").textContent=r+" s";$("tb").style.transform="scaleX("+r/NuageGames.opt("time",30)+")";$("tb").parentNode.classList.toggle("low",r<=5);return r>0;
}
function render(f,btn){
  $("list").innerHTML=arr.map((it,i)=>
    `<li data-i="${i}" class="k${cur.items.indexOf(it)%5}"><span class="rk" aria-hidden="true">${i+1}</span><span class="nm">${esc(it.name)}</span><span class="mv">`+
    `<button class="alt" data-m="-1" aria-label="Monter ${esc(it.name)}"${i===0?" disabled":""}>▲</button>`+
    `<button class="alt" data-m="1" aria-label="Descendre ${esc(it.name)}"${i===arr.length-1?" disabled":""}>▼</button></span></li>`).join("");
  if(f!==undefined){
    const li=$("list").children[f];let b=li.querySelector('[data-m="'+btn+'"]');
    if(b.disabled)b=li.querySelector('[data-m]:not(:disabled)');b.focus();
  }
}
function move(i,d){
  const j=i+d;if(j<0||j>=arr.length)return;
  const t=arr[i];arr[i]=arr[j];arr[j]=t;render(j,String(d));
  NuageGames.announce(t.name+", position "+(j+1)+" sur "+arr.length);
}
$("list").onclick=e=>{
  const b=e.target.closest("button[data-m]");if(!b)return;
  move(+b.closest("li").dataset.i,+b.dataset.m);
};
$("list").onkeydown=e=>{
  const li=e.target.closest("li");if(!li)return;
  if(e.key==="ArrowUp"){e.preventDefault();move(+li.dataset.i,-1)}
  else if(e.key==="ArrowDown"){e.preventDefault();move(+li.dataset.i,1)}
};
/* Glisser un bloc avec le doigt ou la souris : les autres s'écartent pour montrer où il va se poser.
   Les emplacements sont mesurés au départ, ce qui marche aussi sur deux colonnes (téléphone en paysage). */
let drag=null;
$("list").onpointerdown=e=>{
  const li=e.target.closest("li");if(!li||drag||e.button||e.target.closest("button"))return;
  const all=[...$("list").children];
  drag={id:e.pointerId,i:+li.dataset.i,to:+li.dataset.i,x:e.clientX,y:e.clientY,li,all,box:all.map(x=>({x:x.offsetLeft,y:x.offsetTop}))};
  li.classList.add("held");$("list").setPointerCapture(e.pointerId);NuageGames.tap(10);
};
$("list").onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const {i,box,all,li}=drag,dx=e.clientX-drag.x,dy=e.clientY-drag.y,x=box[i].x+dx,y=box[i].y+dy;
  li.style.transform=`translate(${dx}px,${dy}px) scale(1.03)`;
  let to=0;box.forEach((b,k)=>{if(Math.hypot(b.x-x,b.y-y)<Math.hypot(box[to].x-x,box[to].y-y))to=k});
  if(to===drag.to)return;drag.to=to;NuageGames.tap(6);
  all.forEach((el,k)=>{
    if(k===i)return;
    const n=k>i&&k<=to?k-1:k<i&&k>=to?k+1:k;
    el.style.transform=n===k?"":`translate(${box[n].x-box[k].x}px,${box[n].y-box[k].y}px)`;
  });
};
function drop(){
  if(!drag)return;const {i,to}=drag;drag=null;
  const it=arr.splice(i,1)[0];arr.splice(to,0,it);render();
  if(i!==to)NuageGames.announce(it.name+", position "+(to+1)+" sur "+arr.length);
}
$("list").onpointerup=$("list").onpointercancel=e=>{if(drag&&e.pointerId===drag.id)drop()};
$("ok").onclick=validate;
function validate(){
  clearInterval(timer);NuageGames.keepAwake(false);drop();NuageGames.tap(12);
  const pts=arr.filter((it,i)=>it===cur.sorted[i]).length;
  round[P[pi]]=pts;scores[P[pi]]+=pts;
  stats[P[pi]]=NuageGames.tally(stats[P[pi]],{m:1,sur:cur.sorted.length,parfait:pts===cur.sorted.length?1:0});pi++;
  if(pi<P.length)turn();else reveal();
}
function reveal(){
  $("good").innerHTML=cur.sorted.map((it,i)=>`<li class="k${cur.items.indexOf(it)%5}" style="animation-delay:${i*130}ms"><span class="rk" aria-hidden="true">${i+1}</span><span class="nm">${esc(it.name)}</span><span class="vl">${esc(fmt(it.value))}</span></li>`).join("");
  const best=Math.max.apply(null,P.map(p=>round[p]));
  $("rows").innerHTML=P.map(p=>`<div class="rw ${P.length>1&&round[p]===best&&best?'top':''}">${NuageGames.avatar(p)}<span class="n">${esc(p)}</span><span class="v">${round[p]} / ${cur.sorted.length}</span></div>`).join("");
  $("next").textContent=qi+1<ROUNDS?"Manche suivante":"Voir le résultat final";
  show("reveal");
  NuageGames.announce("Bon ordre : "+cur.sorted.map(it=>it.name+", "+fmt(it.value)).join(" ; "));
}
$("next").onclick=()=>{qi++;if(qi<ROUNDS)nextRound();else finish()};
function finish(){
  NuageGames.saveGame("dansordre",Object.fromEntries(P.map(p=>[p,scores[p]])),stats);
  const rk=P.slice().sort((a,b)=>scores[b]-scores[a]),top=scores[rk[0]],max=ROUNDS*5;
  $("rank").innerHTML=rk.map(p=>`<div class="rw ${P.length>1&&scores[p]===top?'top':''}">${NuageGames.avatar(p)}<span class="n">${esc(p)}</span><span class="v">${scores[p]} / ${max}</span></div>`).join("");
  $("info").textContent="";show("end");if(P.length>1||top>=max/2)NuageGames.confetti(["#12805a","#ffc83d","#ff9e80","#8ec5ff"]);
}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{show("setup");$("info").textContent=""};

NuageGames.panel({
  rules:'Chaque manche donne un critère et cinq éléments mélangés. À ton tour, classe-les en faisant glisser les blocs, ou avec les boutons ▲ Monter et ▼ Descendre (et les flèches du clavier), puis valide. Un point par élément bien placé. À plusieurs, on se passe le téléphone ; le meilleur total gagne.',
  options:[
    {id:'rounds',label:'Nombre de manches',def:5,choices:[[3,'3 manches'],[5,'5 manches'],[8,'8 manches']]},
    {id:'time',label:'Temps par joueur',def:30,choices:[[20,'20 secondes'],[30,'30 secondes'],[45,'45 secondes'],[60,'60 secondes'],[0,'Sans limite']]}
  ]
});
NuageGames.boot('data/dansordre.json', function(d){
  Q = d.items.map(function(s){
    const items=s.items.map(function(i){return {name:i.name,value:i.value}});
    return {title:s.title,order:s.order,unit:s.unit,format:s.format,items:items,sorted:items.slice().sort(function(a,b){return a.value-b.value})};
  });
});
