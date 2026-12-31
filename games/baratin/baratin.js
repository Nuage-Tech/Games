let D=[];  /* chargé depuis data/baratin.json : [{word, grammar, definition}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(net&&!same)scrollTo(0,0)};
/* net : dernier état reçu du salon quand chacun a son téléphone, sinon null. Le serveur arbitre alors toute la partie. */
let net=null,room=null;
const face=p=>net?NG.avatar(p,P.indexOf(p)):NG.avatar(p);
let P=[],deck=[],cur=null,no=0,rounds=3,who=0,mode="",fakes=[],list=[],votes=[],pick=-1,score={},stats={},order=[];
NG.playerSetup({players:P,min:3,max:8});
const TRUE=2,FOOL=1;   /* points : trouver la vraie définition, piéger un joueur */
/* même présentation pour toutes les définitions : majuscule au début, pas de point final */
const tidy=s=>{s=s.replace(/\s+/g," ").trim().replace(/[.\s]+$/,"");return s.charAt(0).toUpperCase()+s.slice(1)};
const norm=s=>s.normalize("NFD").replace(/[^a-zA-Z]/g,"").toLowerCase();
function entry(k){$("w"+k).textContent=cur.word;$("w"+k).classList.toggle("long",cur.word.length>13);$("g"+k).textContent=cur.grammar}

function draw(){if(!deck.length)deck=NG.shuffle(D.slice());cur=deck.pop()}
function round(){
  draw();fakes=[];votes=[];$("info").textContent=`Mot ${no+1}/${rounds}`;
  order=P.map((_,i)=>P[(i+no)%P.length]);entry(1);show("word");
}
$("other").onclick=()=>{draw();entry(1);NG.fx($("w1").parentNode,[{transform:"translateX(30px)",opacity:0},{transform:"none",opacity:1}],220)};
$("write").onclick=()=>{who=0;mode="write";handoff()};
function handoff(){
  $("pav").innerHTML=NG.avatar(order[who]);$("pname").textContent=order[who];
  $("phow").textContent=mode==="write"?`Prends le téléphone et invente une définition de « ${cur.word} ».`:"Prends le téléphone et vote en secret.";show("pass");
}
$("ready").onclick=()=>mode==="write"?write():vote();

/* ---------- Inventer ---------- */
function write(){
  $("known").classList.add("hide");
  entry(2);$("flabel").textContent=`${order[who]}, ta fausse définition :`;$("def").value="";$("err").textContent="";count();show("fake");$("def").focus();
}
function count(){$("cnt").textContent=`${$("def").value.length}/110`}
$("def").oninput=()=>{count();$("err").textContent=""};
$("def").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("save").click()}};
const NO={court:"Écris au moins quelques mots.",vraie:"C’est la vraie définition ! Invente autre chose.",pris:"Quelqu’un a déjà écrit la même chose. Change un peu."};
$("save").onclick=()=>{
  const t=tidy($("def").value),n=norm(t);
  if(n.length<3){$("err").textContent=NO.court;$("def").focus();return}
  if(net){NG.tap(12);return room.send({t:"def",w:net.g.w,d:t})}
  if(n===norm(cur.definition)){$("err").textContent=NO.vraie;return}
  if(fakes.some(f=>norm(f.t)===n)){$("err").textContent=NO.pris;return}
  $("def").blur();fakes.push({t,by:order[who]});NG.tap(12);
  if(++who<order.length)handoff();else reading();
};

/* ---------- Lire, puis voter ---------- */
const L="ABCDEFGHI";
function reading(){
  list=NG.shuffle([{t:tidy(cur.definition),by:null},...fakes]);entry(3);
  $("rhow").textContent="Lisez toutes les définitions à voix haute, sans rire.";
  $("defs").innerHTML=list.map((d,i)=>`<div class="df"><b>${L[i]}</b><span>${esc(d.t)}</span></div>`).join("");
  $("act").textContent="Passer au vote";$("act").disabled=false;$("act").onclick=()=>{who=0;mode="vote";handoff()};show("read");
}
function vote(){
  pick=-1;const me=order[who];entry(3);$("rhow").textContent=`${me}, laquelle est la vraie ?`;
  $("defs").innerHTML=list.map((d,i)=>`<button type="button" class="df" data-i="${i}" ${d.by===me?"disabled":""} aria-pressed="false"><b>${L[i]}</b><span>${esc(d.t)}${d.by===me?"<small>C’est la tienne</small>":""}</span></button>`).join("");
  $("act").textContent="Voter";$("act").disabled=true;show("read");scrollTo(0,0);
  $("act").onclick=()=>{votes.push({by:me,i:pick});NG.tap(12);if(++who<order.length)handoff();else truth()};
}
$("defs").onclick=e=>{
  const b=e.target.closest("button.df");if(!b)return;pick=+b.dataset.i;NG.tap(8);
  $("defs").querySelectorAll(".df").forEach(x=>x.setAttribute("aria-pressed",x===b));$("act").disabled=false;
};

/* ---------- La vérité : les inventions tombent une à une, puis la vraie apparaît à la place gardée en tête ---------- */
function truth(){
  const gain={};P.forEach(p=>gain[p]=0);
  votes.forEach(v=>{
    const d=list[v.i];stats[v.by]=NG.tally(stats[v.by],{votes:1,trouve:d.by?0:1});
    if(!d.by)gain[v.by]+=TRUE;else{gain[d.by]+=FOOL;stats[d.by]=NG.tally(stats[d.by],{pieges:1})}
  });
  P.forEach(p=>score[p]+=gain[p]);
  no++;tell(gain);$("next").textContent=no<rounds?"Mot suivant":"Voir le résultat";
}
function tell(gain){
  entry(4);  const seq=list.map((d,i)=>({...d,i,v:votes.filter(x=>x.i===i).map(x=>x.by)})).sort((a,b)=>!!a.by-!!b.by||a.v.length-b.v.length);
  const gap=NG.calm()?0:650;
  $("shown").innerHTML=seq.map((d,k)=>`<div class="df ${d.by?"lie":"real"}" style="--t:${(k||seq.length)*gap-gap+250}ms"><b>${L[d.i]}</b><span>${esc(d.t)}<small>${d.by?`Inventée par ${esc(d.by)}`:"La vraie définition"}</small></span><span class="vs" aria-label="${d.v.length?"Votes : "+d.v.map(esc).join(", "):"Aucun vote"}">${d.v.map(face).join("")}</span></div>`).join("");
  $("gains").innerHTML=P.filter(p=>gain[p]).sort((a,b)=>gain[b]-gain[a]).map(p=>`<span>${face(p)}${esc(p)} <b>+${gain[p]}</b></span>`).join("")||"<p class='note'>Personne ne marque !</p>";
  $("gains").style.setProperty("--t",seq.length*gap+200+"ms");
  show("truth");scrollTo(0,0);
  /* à beaucoup de joueurs, la liste dépasse l'écran : on descend jusqu'aux gains quand ils apparaissent */
  const at=no;setTimeout(()=>{if(no===at&&!$("truth").classList.contains("hide"))$("gains").scrollIntoView({block:"nearest",behavior:NG.calm()?"auto":"smooth"})},seq.length*gap+500);
  setTimeout(()=>NG.beep(740,.25),seq.length*gap);NG.announce(`La vraie définition : ${cur.definition}`);
}
$("next").onclick=()=>net?room.send({t:"next",w:net.g.w}):no<rounds?round():finish();
function finish(){
  NG.saveGame("baratin",score,stats);podium();
}
function podium(){
  const r=P.slice().sort((a,b)=>score[b]-score[a]),top=score[r[0]],w=r.filter(p=>score[p]===top);
  $("etitle").textContent=w.length>1?"Égalité entre beaux parleurs":`${w[0]} ment comme personne`;
  $("rank").innerHTML=r.map(p=>`<div class="rw ${score[p]===top?"top":""}">${face(p)}<span class="n">${esc(p)}<small>${(stats[p]||{}).pieges||0} piégé${(stats[p]||{}).pieges>1?"s":""}, ${(stats[p]||{}).trouve||0} bonne${(stats[p]||{}).trouve>1?"s":""} réponse${(stats[p]||{}).trouve>1?"s":""}</small></span><span class="v">${score[p]} pt${score[p]>1?"s":""}</span></div>`).join("");
  $("info").textContent="";show("end");NG.confetti(["#1a1a1a","#e6ff3d","#c8102e","#fff"]);
}
function newGame(){no=0;rounds=NG.opt("baratin.n",3);score=Object.fromEntries(P.map(p=>[p,0]));stats={};NG.shuffle(P);round()}
$("start").onclick=newGame;$("again").onclick=()=>net?room.send({t:"again"}):newGame();

/* ---------- Chacun son téléphone : tout le monde écrit, puis vote, en même temps ---------- */
let key="";
function waiting(t,n){$("wtitle").textContent=t;$("wnote").textContent=n;$("wcrew").innerHTML=NG.salonCrew(net,net.g.done,net.g.away);show("wait")}
function onState(s){
  const g=s.g,me=s.me,boss=me===s.host,k=[s.gid,g.phase,g.no,g.w].join(),fresh=k!==key;key=k;net=s;
  cur={word:g.word,grammar:g.grammar};$("info").textContent=g.phase==="end"?"":`Mot ${g.no+1}/${g.n}`;
  if(g.phase==="write"){
    if(g.done[me])return waiting("C’est dans le dictionnaire","On vote dès que tout le monde a inventé sa définition.");
    $("known").classList.toggle("hide",g.done.some(Boolean));
    if(fresh){entry(2);$("flabel").textContent="Ta fausse définition :";$("def").value="";$("err").textContent="";count();NG.tap(40)}
    show("fake");
  }else if(g.phase==="vote"){
    if(g.done[me])return waiting("A voté !","La vérité tombe dès que tout le monde a voté.");
    if(!fresh)return;
    pick=-1;entry(3);$("rhow").textContent="Lisez-les à voix haute, puis vote : laquelle est la vraie ?";
    $("defs").innerHTML=g.list.map((t,i)=>`<button type="button" class="df" data-i="${i}" ${i===g.own?"disabled":""} aria-pressed="false"><b>${L[i]}</b><span>${esc(t)}${i===g.own?"<small>C’est la tienne</small>":""}</span></button>`).join("");
    $("act").textContent="Voter";$("act").disabled=true;$("act").onclick=()=>{NG.tap(12);room.send({t:"vote",w:net.g.w,i:pick})};show("read");NG.tap(40);
  }else if(g.phase==="truth"){
    $("next").disabled=!boss;$("next").textContent=!boss?`On attend ${P[s.host]}`:g.no<g.n-1?"Mot suivant":"Voir le résultat";
    if(!fresh)return;
    cur.definition=g.list.find(d=>d.by<0).t;list=g.list.map(d=>({t:d.t,by:d.by<0?null:P[d.by]}));votes=g.votes.flatMap((i,j)=>i===null?[]:[{by:P[j],i}]);
    tell(Object.fromEntries(P.map((p,i)=>[p,g.gain[i]])));
  }else{
    $("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;$("menu").textContent="Quitter";
    if(!fresh)return;
    score=Object.fromEntries(P.map((p,i)=>[p,g.score[i]]));stats=Object.fromEntries(P.map((p,i)=>[p,g.st[i]]));podium();
    if(room.once(s.gid))NG.saveGame("baratin",score,stats);
  }
}
$("known").onclick=()=>room.send({t:"other",w:net.g.w});
room=NG.salon({
  game:"baratin",best:"salon",min:3,setup:$("setup"),show,players:P,onState,
  onReply:m=>{if(m.t==="dit"){$("err").textContent=NO[m.why];$("def").focus()}},
  options:()=>({n:NG.opt("baratin.n",3)}),
  describe:o=>`${o.n} mots. Tout le monde écrit, puis vote, en même temps. 3 à 8 joueurs.`,
  onLeave(){net=null;key="";$("info").textContent="";$("known").classList.add("hide");$("again").disabled=$("next").disabled=false;$("again").textContent="Rejouer";$("menu").textContent="Changer les joueurs"}
});
$("menu").onclick=()=>{if(net)return room.leave();$("info").textContent="";show("setup")};
NG.panel({
  rules:{
    but:"Trouver la vraie définition, et piéger les autres avec la tienne.",
    pas:[
      ["","Un mot rare s’affiche. Chacun invente en secret une fausse définition, la plus crédible possible."],
      ["","Le jeu les mélange avec la vraie, vous les lisez à voix haute."],
      ["","Chacun vote en secret."]
    ],
    plus:[
      ["Les points","Trouver la vraie définition rapporte 2 points. Chaque joueur qui tombe dans ton piège te rapporte 1 point."]
    ]
  },
  options:[{id:"baratin.n",label:"Nombre de mots",def:3,choices:[[2,"2 mots"],[3,"3 mots"],[5,"5 mots"]]}],
  onChange:()=>{if(room)room.sync()}
});
NG.boot("data/baratin.json",d=>{D=d.items});
