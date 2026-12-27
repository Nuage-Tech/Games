let D=[];  /* chargé depuis data/baratin.json : [{word, grammar, definition}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","pass","word","fake","read","truth","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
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
  entry(2);$("flabel").textContent=`${order[who]}, ta fausse définition :`;$("def").value="";$("err").textContent="";count();show("fake");$("def").focus();
}
function count(){$("cnt").textContent=`${$("def").value.length}/110`}
$("def").oninput=()=>{count();$("err").textContent=""};
$("def").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("save").click()}};
$("save").onclick=()=>{
  const t=tidy($("def").value),n=norm(t);
  if(n.length<3){$("err").textContent="Écris au moins quelques mots.";$("def").focus();return}
  if(n===norm(cur.definition)){$("err").textContent="C’est la vraie définition ! Invente autre chose.";return}
  if(fakes.some(f=>norm(f.t)===n)){$("err").textContent="Quelqu’un a déjà écrit la même chose. Change un peu.";return}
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
  entry(4);const gain={};P.forEach(p=>gain[p]=0);
  votes.forEach(v=>{
    const d=list[v.i];stats[v.by]=NG.tally(stats[v.by],{votes:1,trouve:d.by?0:1});
    if(!d.by)gain[v.by]+=TRUE;else{gain[d.by]+=FOOL;stats[d.by]=NG.tally(stats[d.by],{pieges:1})}
  });
  P.forEach(p=>score[p]+=gain[p]);
  const seq=list.map((d,i)=>({...d,i,v:votes.filter(x=>x.i===i).map(x=>x.by)})).sort((a,b)=>!!a.by-!!b.by||a.v.length-b.v.length);
  const gap=NG.calm()?0:650;
  $("shown").innerHTML=seq.map((d,k)=>`<div class="df ${d.by?"lie":"real"}" style="--t:${(k||seq.length)*gap-gap+250}ms"><b>${L[d.i]}</b><span>${esc(d.t)}<small>${d.by?`Inventée par ${esc(d.by)}`:"La vraie définition"}</small></span><span class="vs" aria-label="${d.v.length?"Votes : "+d.v.map(esc).join(", "):"Aucun vote"}">${d.v.map(NG.avatar).join("")}</span></div>`).join("");
  $("gains").innerHTML=P.filter(p=>gain[p]).sort((a,b)=>gain[b]-gain[a]).map(p=>`<span>${NG.avatar(p)}${esc(p)} <b>+${gain[p]}</b></span>`).join("")||"<p class='note'>Personne ne marque !</p>";
  $("gains").style.setProperty("--t",seq.length*gap+200+"ms");
  no++;$("next").textContent=no<rounds?"Mot suivant":"Voir le résultat";show("truth");scrollTo(0,0);
  /* à beaucoup de joueurs, la liste dépasse l'écran : on descend jusqu'aux gains quand ils apparaissent */
  const at=no;setTimeout(()=>{if(no===at&&!$("truth").classList.contains("hide"))$("gains").scrollIntoView({block:"nearest",behavior:NG.calm()?"auto":"smooth"})},seq.length*gap+500);
  setTimeout(()=>NG.beep(740,.25),seq.length*gap);NG.announce(`La vraie définition : ${cur.definition}`);
}
$("next").onclick=()=>no<rounds?round():finish();
function finish(){
  NG.saveGame("baratin",score,stats);
  const r=P.slice().sort((a,b)=>score[b]-score[a]),top=score[r[0]],w=r.filter(p=>score[p]===top);
  $("etitle").textContent=w.length>1?"Égalité entre beaux parleurs":`${w[0]} baratine comme personne`;
  $("rank").innerHTML=r.map(p=>`<div class="rw ${score[p]===top?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${(stats[p]||{}).pieges||0} piégé${(stats[p]||{}).pieges>1?"s":""}, ${(stats[p]||{}).trouve||0} bonne${(stats[p]||{}).trouve>1?"s":""} réponse${(stats[p]||{}).trouve>1?"s":""}</small></span><span class="v">${score[p]} pt${score[p]>1?"s":""}</span></div>`).join("");
  $("info").textContent="";show("end");NG.confetti(["#1a1a1a","#e6ff3d","#c8102e","#fff"]);
}
function newGame(){no=0;rounds=NG.opt("baratin.n",3);score=Object.fromEntries(P.map(p=>[p,0]));stats={};NG.shuffle(P);round()}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{$("info").textContent="";show("setup")};
NG.panel({
  rules:"Un mot rare s’affiche. Chacun invente en secret une fausse définition, la plus crédible possible. Le jeu les mélange avec la vraie, vous les lisez à voix haute, puis chacun vote en secret.\nTrouver la vraie définition rapporte 2 points. Chaque joueur qui tombe dans ton piège te rapporte 1 point.",
  options:[{id:"baratin.n",label:"Nombre de mots",def:3,choices:[[2,"2 mots"],[3,"3 mots"],[5,"5 mots"]]}]
});
NG.boot("data/baratin.json",d=>{D=d.items});
