let E = [];  /* chargé depuis data/frise.json */
let P=[],pool=[],fi=0,scores={},cards=[],pick=[],FR=10;
const $=id=>document.getElementById(id);
const show=id=>["setup","play","reveal","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const esc=NuageGames.esc;
const yr=y=>y<0?(-y)+" av. J.-C.":String(y);
NuageGames.playerSetup({players:P,min:1,max:6,onAdd:p=>scores[p]=0});

function newGame(){
  FR=Math.min(NuageGames.opt("frises",10),Math.floor(E.length/4));
  P.forEach(p=>scores[p]=0);
  pool=NuageGames.shuffle(E.slice());fi=0;nextFrise();
}
/* Tire 4 événements dont les dates sont espacées d'au moins 10 ans (pour qu'il n'y ait pas d'ambiguïté) */
function draw(){
  const out=[];
  for(let k=0;k<pool.length&&out.length<4;k++){
    if(out.every(o=>Math.abs(o.year-pool[k].year)>=10))out.push(pool[k]);
  }
  while(out.length<4)out.push(pool.find(x=>out.indexOf(x)<0));
  out.forEach(o=>pool.splice(pool.indexOf(o),1));
  if(pool.length<4)pool=NuageGames.shuffle(E.slice().filter(x=>out.indexOf(x)<0));
  return out;
}
function nextFrise(){
  cards=NuageGames.shuffle(draw());pick=[];
  $("info").textContent="Frise "+(fi+1)+"/"+FR;
  $("who").textContent="À toi, "+P[fi%P.length]+" !";
  render();show("play");
  NuageGames.announce("Frise "+(fi+1)+". "+$("who").textContent);
}
function render(){
  $("cards").innerHTML=cards.map((c,i)=>{
    const n=pick.indexOf(i)+1;
    return `<button class="c ${n?'on':''}" data-i="${i}"${n?` aria-label="${esc(c.text)}, choisie en position ${n}"`:''}>${n?`<span class="n">${n}</span>`:''}${esc(c.text)}</button>`;
  }).join("");
  $("ok").disabled=pick.length<4;$("undo").disabled=!pick.length;
}
$("cards").onclick=e=>{
  const b=e.target.closest("button.c");if(!b)return;
  const i=+b.dataset.i;if(pick.indexOf(i)>=0||pick.length>=4)return;
  pick.push(i);render();
  NuageGames.announce("Position "+pick.length+" : "+cards[i].text);
};
$("undo").onclick=()=>{pick.pop();render()};
$("ok").onclick=()=>{
  const truth=cards.map((c,i)=>i).sort((a,b)=>cards[a].year-cards[b].year);  /* indices dans l'ordre chronologique */
  const p=P[fi%P.length];let good=0;
  $("res").innerHTML=truth.map((ci,rank)=>{
    const ok=pick[rank]===ci;if(ok)good++;
    return `<li class="${ok?'ok':'ko'}"><div class="t"><span>${ok?'✔':'✘'} ${esc(cards[ci].text)}</span><span class="y">${yr(cards[ci].year)}</span></div><div class="e">${esc(cards[ci].explanation)}</div></li>`;
  }).join("");
  const bonus=good===4?2:0;scores[p]+=good+bonus;
  $("verdict").textContent=(good===4?"🎉 Frise parfaite ! ":"")+good+" carte"+(good>1?"s":"")+" bien placée"+(good>1?"s":"")+(bonus?" +"+bonus+" de bonus":"")+" pour "+p;
  $("next").textContent=fi+1<FR?"Frise suivante →":"Voir le résultat final";
  show("reveal");NuageGames.announce($("verdict").textContent);
};
$("next").onclick=()=>{fi++;if(fi<FR)nextFrise();else finish()};
function finish(){
  const rk=P.slice().sort((a,b)=>scores[b]-scores[a]),top=scores[rk[0]];
  $("rank").innerHTML=rk.map(p=>`<div class="rk ${P.length>1&&scores[p]===top?'first':''}"><span>${P.length>1&&scores[p]===top?'👑 ':''}${esc(p)}</span><span>${scores[p]} pt${scores[p]>1?'s':''}</span></div>`).join("");
  const key="frise.best."+FR,best=NuageGames.store.get(key,0);
  if(top>best){NuageGames.store.set(key,top);$("rec").textContent="🏆 Nouveau record sur cet appareil : "+top+" points (pour "+FR+" frises).";}
  else $("rec").textContent="Record sur cet appareil : "+best+" points (pour "+FR+" frises).";
  $("info").textContent="";show("end");
}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{show("setup");$("info").textContent=""};

NuageGames.panel({
  rules:'Quatre événements, inventions ou œuvres s’affichent. Touche-les du plus ancien au plus récent, puis valide : le téléphone révèle les dates et une explication. Un point par carte bien placée, +2 de bonus pour une frise parfaite. Chaque frise est jouée par un joueur différent, à tour de rôle.',
  options:[{id:'frises',label:'Nombre de frises',def:10,choices:[[5,'5 frises'],[10,'10 frises'],[15,'15 frises']]}]
});
NuageGames.boot('data/frise.json', function(d){ E = d.items.map(function(i){return {text:i.text,year:i.year,explanation:i.explanation}}); });
