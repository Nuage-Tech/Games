let W = [];  /* chargé depuis data/intrus.json : [{text, near}] */
let P=[],word,intr,idx,first,session=NuageGames.session("intrus");
const $=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(net&&!same)scrollTo(0,0)};
/* net : dernier état reçu du salon quand chacun a son téléphone, sinon null. Le serveur arbitre alors toute la partie. */
let net=null,room=null;
const face=p=>net?NuageGames.avatar(p,P.indexOf(p)):NuageGames.avatar(p);
NuageGames.playerSetup({players:P,min:3});
function newGame(){
  word=W[Math.floor(Math.random()*W.length)];intr=Math.floor(Math.random()*P.length);
  first=P[Math.floor(Math.random()*P.length)];idx=0;turn();
}
/* Dossier fermé, ou ouvert sur le mot du joueur */
function seal(on){$("sealed").classList.toggle("hide",!on);$("word").classList.toggle("hide",on);$("show").classList.toggle("held",!on)}
const lineup=win=>P.map(p=>`<span class="${p===win?"it":""}">${NuageGames.avatar(p)}<small>${NuageGames.esc(p)}</small></span>`).join("");
/* Trois dossiers : l'intrus et deux innocents tirés au sort, à des places tirées au sort */
function files(){
  let o=0;
  return NuageGames.shuffle([intr,...NuageGames.shuffle(P.map((_,i)=>i).filter(i=>i!==intr)).slice(0,2)]).map(i=>{
    const spy=i===intr;
    return `<div class="file ${spy?"it":""}" style="--o:${spy?2:o++}"><div class="in">${face(P[i])}<small>${NuageGames.esc(P[i])}</small><em>${spy?"Intrus":"Innocent"}</em></div><div class="cover" aria-hidden="true">?</div></div>`;
  }).join("");
}
function turn(){
  show("pass");$("pname").textContent=P[idx];$("pav").innerHTML=NuageGames.avatar(P[idx]);seal(true);$("hidebtn").disabled=true;
  $("step").textContent=(idx+1)+"/"+P.length;
}
$("start").onclick=()=>{session.end();newGame()};$("again").onclick=()=>net?room.send({t:"next",r:net.g.r}):newGame();
$("menu").onclick=()=>{if(net)return net.me===net.host?room.send({t:"stop",r:net.g.r}):room.leave();show("setup");$("step").textContent=""};
/* Le dossier reste ouvert tant que le doigt (ou Entrée / Espace) est maintenu, et se referme dès qu'on relâche */
const isOpen=()=>$("show").classList.contains("held");
function closeFile(){if(isOpen())seal(true)}
function openFile(){
  if(isOpen())return;
  const isI=net?net.g.spy:idx===intr,near=net?net.g.mot:word.near;
  $("w").textContent=isI?"L’intrus, c’est toi":net?net.g.mot:word.text;$("w").classList.toggle("long",$("w").textContent.split(/[ -]/).some(x=>x.length>9));
  /* même mise en page pour tous : de loin, rien ne trahit l'intrus */
  $("near").classList.toggle("ghost",!isI);$("nw").textContent=isI?near:"";
  seal(false);NuageGames.tap(12);$("hidebtn").disabled=!!net&&net.g.done[net.me];
}
$("show").onpointerdown=e=>{if(e.button)return;$("show").setPointerCapture(e.pointerId);openFile()};
["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>$("show").addEventListener(t,closeFile));
$("show").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openFile()}};
$("show").onkeyup=closeFile;
$("pass").oncontextmenu=e=>e.preventDefault();
addEventListener("visibilitychange",closeFile);
/* lecteurs d'écran : l'appui simulé n'a pas de durée, il ouvre puis referme */
$("show").onclick=e=>{if(e.detail===0&&!e.pointerType)isOpen()?closeFile():openFile()};
$("hidebtn").onclick=()=>{closeFile();if(net)return room.send({t:"ready",r:net.g.r});idx++;if(idx<P.length)turn();else{show("talk");$("first").textContent=first;$("line").innerHTML=lineup(first);$("step").textContent=""}};
$("reveal").onclick=()=>{show("end");$("who").textContent=P[intr];$("files").innerHTML=files();$("rw").textContent=word.text;$("rn").textContent=word.near;
  $("out").classList.remove("hide");$("saved").textContent=""};
/* Issue de la manche, déclarée par les joueurs : facultative, elle ne sert qu'aux statistiques */
function outcome(won){
  P.forEach((p,i)=>{const spy=i===intr;session.add(p,{m:1,d:1,v:spy===won?1:0,intrus:spy?1:0,bluff:spy&&won?1:0})});
  $("out").classList.add("hide");NuageGames.confetti(["#b5162b","#f2b84b","#efe0be"]);$("saved").textContent=won?"Victoire de l’intrus enregistrée.":"Victoire du groupe enregistrée.";
}
$("wonI").onclick=()=>outcome(true);$("wonG").onclick=()=>outcome(false);
NuageGames.panel({rules:{
    but:"Démasquer l’intrus. Lui doit bluffer pour s’en sortir.",
    pas:[
      ["Le mot secret","Chaque joueur découvre en secret le même mot en maintenant le doigt sur le dossier, sauf l’intrus : il sait qu’il est l’intrus et reçoit seulement un mot proche."],
      ["Les indices","À tour de rôle, chacun donne un indice ; l’intrus bluffe."],
      ["L’accusation","Le groupe désigne l’intrus."]
    ],
    plus:[
      ["Chacun son téléphone","Ton dossier reste sous tes yeux pendant tout le tour de table, puis vous votez en secret. L’intrus n’est démasqué que s’il a, seul, le plus de voix ; il a alors une minute pour deviner le mot."],
      ["Les points","3 pour l’intrus qui s’en sort, 2 s’il est démasqué mais devine le mot. Pour les autres, 1 par vote juste, et 1 si le groupe gagne."]
    ]
  }});

/* ---------- Chacun son téléphone : le mot reste dans son dossier, le vote est secret, les manches s'enchaînent ---------- */
let key="",pick=-1,timer=0;
const NG=NuageGames,esc=NG.esc;
function waiting(t,n){$("wtitle").textContent=t;$("wnote").textContent=n;$("wcrew").innerHTML=net.g.done?NG.salonCrew(net,net.g.done,net.g.away):`<div class="await"><span class="ok">${face(P[net.g.intr])}<small>${esc(P[net.g.intr])}</small></span></div>`;show("wait")}
const board=(score,gain)=>P.map((_,i)=>i).sort((a,b)=>score[b]-score[a]).map(i=>`<div class="rw ${score[i]&&score[i]===Math.max(...score)?"top":""}">${face(P[i])}<span class="n">${esc(P[i])}${gain?`<small>${net.g.votes[i]===null?"n’a pas voté":`a voté ${esc(P[net.g.votes[i]])}`}</small>`:""}</span><span class="v">${gain&&gain[i]?`+${gain[i]} · `:""}${score[i]} pt${score[i]>1?"s":""}</span></div>`).join("");
function onState(s){
  const g=s.g,me=s.me,boss=me===s.host,k=[s.gid,g.phase,g.r].join(),fresh=k!==key;key=k;net=s;
  $("pass").classList.add("net");
  if(fresh){closeFile();clearInterval(timer)}
  $("step").textContent=g.phase==="end"?"":`Manche ${g.r}`;
  if(g.phase==="talk"){
    const on=P.map((_,i)=>i).filter(i=>!g.away[i]),n=on.filter(i=>g.done[i]).length,b=$("hidebtn");
    if(fresh){$("pname").textContent=g.first===me?"Tu commences":`${P[g.first]} commence`;$("pav").innerHTML=face(P[g.first]);$("pnote").textContent="Puis un indice chacun, sans dire le mot. Votez quand tout le monde est prêt.";seal(true);b.disabled=true;NG.tap(40)}
    b.textContent=g.done[me]?`On attend les autres (${n} sur ${on.length})`:"Prêt à voter";if(g.done[me])b.disabled=true;show("pass");
  }else if(g.phase==="vote"){
    if(g.done[me])return waiting("A voté !","Le verdict tombe dès que tout le monde a voté.");
    if(!fresh)return;
    pick=-1;$("folk").innerHTML=P.map((p,i)=>i===me||g.away[i]?"":`<button type="button" class="alt" data-i="${i}" aria-pressed="false">${face(p)}<span>${esc(p)}</span></button>`).join("");$("vok").disabled=true;show("vote");NG.tap(40);
  }else if(g.phase==="guess"){
    if(!g.spy)return waiting(`${P[g.intr]} est démasqué !`,"Mais rien n’est joué : une minute pour deviner votre mot. Ne dites rien !");
    if(!fresh)return;
    $("gtext").value="";$("gtext").placeholder=`Un mot proche de « ${g.mot} »`;show("guess");NG.tap(60);
    const end=performance.now()+g.left,bar=$("gbar"),step=()=>{const r=Math.max(0,end-performance.now());bar.firstChild.style.transform=`scaleX(${Math.min(1,r/60000)})`;bar.classList.toggle("hurry",r<10000);if(!r){clearInterval(timer);guess()}};
    step();timer=setInterval(step,200);
  }else if(g.phase==="show"){
    $("again").textContent=boss?"Manche suivante":`On attend ${P[s.host]}`;$("again").disabled=!boss;$("menu").textContent=boss?"Finir la partie":"Quitter";
    if(!fresh)return;
    intr=g.intr;word={text:g.text,near:g.near};$("files").innerHTML=files();$("who").textContent=P[intr];$("rw").textContent=g.text;$("rn").textContent=g.near;
    $("saved").textContent={evade:"Personne ne l’a coincé : l’intrus gagne !",devine:`Démasqué, mais il a trouvé le mot (« ${g.said} ») : l’intrus gagne !`,groupe:g.said?`Démasqué, et « ${g.said} » n’est pas le mot : le groupe gagne !`:"Démasqué : le groupe gagne !",parti:"L’intrus a quitté la partie : manche annulée."}[g.win];
    $("out").classList.add("hide");$("tally").classList.remove("hide");$("tally").innerHTML=board(g.score,g.gain);show("end");
    if(g.win!=="parti"){
      if(room.once(s.gid+g.r)){if(g.r===1)session.end();const won=g.win!=="groupe";P.forEach((p,i)=>{const spy=i===intr;session.add(p,{m:1,d:1,v:spy===won?1:0,intrus:spy?1:0,bluff:spy&&won?1:0})})}
      setTimeout(()=>{if(key===k)NG.confetti(["#b5162b","#f2b84b","#efe0be"])},NG.calm()?0:2300);
    }
  }else{
    const top=Math.max(...g.score),w=P.filter((_,i)=>g.score[i]===top);
    $("ptitle").textContent=!top?"Affaire classée":w.length>1?"Égalité au bureau":`${w[0]} a le meilleur flair`;$("prank").innerHTML=board(g.score);
    $("pagain").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("pagain").disabled=!boss;show("podium");
  }
}
function guess(){clearInterval(timer);$("gtext").blur();room.send({t:"guess",r:net.g.r,d:$("gtext").value})}
$("gok").onclick=()=>{if($("gtext").value.trim())guess();else $("gtext").focus()};
$("gtext").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("gok").click()}};
$("folk").onclick=e=>{const b=e.target.closest("button");if(!b)return;pick=+b.dataset.i;NG.tap(8);$("folk").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));$("vok").disabled=false};
$("vok").onclick=()=>{NG.tap(12);room.send({t:"vote",r:net.g.r,i:pick})};
$("pagain").onclick=()=>room.send({t:"again"});$("pquit").onclick=()=>room.leave();
const solo=["hidebtn","again","menu","pnote"].map(i=>[$(i),$(i).textContent]);
room=NG.salon({
  game:"intrus",best:"un",min:3,setup:$("setup"),show,players:P,onState,options:()=>({}),
  describe:()=>"Chacun garde son mot sous les yeux, et le vote est secret. Les manches s’enchaînent, points à la clé. 3 à 12 joueurs.",
  onLeave(){net=null;$("pass").classList.remove("net");key="";clearInterval(timer);closeFile();solo.forEach(([e,t])=>{e.textContent=t});$("again").disabled=false;$("tally").classList.add("hide");$("saved").textContent=$("step").textContent=""}
});
NuageGames.boot('data/intrus.json', function(d){ W = d.items });
