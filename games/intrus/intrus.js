let W = [];  /* chargé depuis data/intrus.json : [{text, near}] */
let P=[],word,intr,idx,first,session=NuageGames.session("intrus");
const $=id=>document.getElementById(id);
const show=id=>["setup","pass","talk","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
NuageGames.playerSetup({players:P,min:3});
function newGame(){
  word=W[Math.floor(Math.random()*W.length)];intr=Math.floor(Math.random()*P.length);
  first=P[Math.floor(Math.random()*P.length)];idx=0;turn();
}
/* Dossier fermé, ou ouvert sur le mot du joueur */
function seal(on){$("sealed").classList.toggle("hide",!on);$("word").classList.toggle("hide",on);$("show").classList.toggle("held",!on);$("show").textContent=on?"Maintiens pour lire":"Relâche pour cacher"}
const lineup=win=>P.map(p=>`<span class="${p===win?"it":""}">${NuageGames.avatar(p)}<small>${NuageGames.esc(p)}</small></span>`).join("");
/* Trois dossiers : l'intrus et deux innocents tirés au sort, à des places tirées au sort */
function files(){
  let o=0;
  return NuageGames.shuffle([intr,...NuageGames.shuffle(P.map((_,i)=>i).filter(i=>i!==intr)).slice(0,2)]).map(i=>{
    const spy=i===intr;
    return `<div class="file ${spy?"it":""}" style="--o:${spy?2:o++}"><div class="in">${NuageGames.avatar(P[i])}<small>${NuageGames.esc(P[i])}</small><em>${spy?"Intrus":"Innocent"}</em></div><div class="cover" aria-hidden="true">?</div></div>`;
  }).join("");
}
function turn(){
  show("pass");$("pname").textContent=P[idx];$("pav").innerHTML=NuageGames.avatar(P[idx]);seal(true);$("hidebtn").disabled=true;
  $("step").textContent=(idx+1)+"/"+P.length;
}
$("start").onclick=()=>{session.end();newGame()};$("again").onclick=newGame;
$("menu").onclick=()=>{show("setup");$("step").textContent=""};
/* Le dossier reste ouvert tant que le doigt (ou Entrée / Espace) est maintenu, et se referme dès qu'on relâche */
const isOpen=()=>$("show").classList.contains("held");
function closeFile(){if(isOpen())seal(true)}
function openFile(){
  if(isOpen())return;
  const isI=idx===intr;
  $("w").textContent=isI?"L’intrus, c’est toi":word.text;$("w").classList.toggle("long",$("w").textContent.split(/[ -]/).some(x=>x.length>9));
  /* même mise en page pour tous : de loin, rien ne trahit l'intrus */
  $("near").classList.toggle("ghost",!isI);$("nw").textContent=isI?word.near:"";
  seal(false);NuageGames.tap(12);$("hidebtn").disabled=false;
}
$("show").onpointerdown=e=>{if(e.button)return;$("show").setPointerCapture(e.pointerId);openFile()};
["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>$("show").addEventListener(t,closeFile));
$("show").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openFile()}};
$("show").onkeyup=closeFile;
$("pass").oncontextmenu=e=>e.preventDefault();
addEventListener("visibilitychange",closeFile);
/* lecteurs d'écran : l'appui simulé n'a pas de durée, il ouvre puis referme */
$("show").onclick=e=>{if(e.detail===0&&!e.pointerType)isOpen()?closeFile():openFile()};
$("hidebtn").onclick=()=>{closeFile();idx++;if(idx<P.length)turn();else{show("talk");$("first").textContent=first;$("line").innerHTML=lineup(first);$("step").textContent=""}};
$("reveal").onclick=()=>{show("end");$("who").textContent=P[intr];$("files").innerHTML=files();$("rw").textContent=word.text;$("rn").textContent=word.near;
  $("out").classList.remove("hide");$("saved").textContent=""};
/* Issue de la manche, déclarée par les joueurs : facultative, elle ne sert qu'aux statistiques */
function outcome(won){
  P.forEach((p,i)=>{const spy=i===intr;session.add(p,{m:1,d:1,v:spy===won?1:0,intrus:spy?1:0,bluff:spy&&won?1:0})});
  $("out").classList.add("hide");NuageGames.confetti(["#b5162b","#f2b84b","#efe0be"]);$("saved").textContent=won?"Victoire de l’intrus enregistrée.":"Victoire du groupe enregistrée.";
}
$("wonI").onclick=()=>outcome(true);$("wonG").onclick=()=>outcome(false);
NuageGames.panel({rules:'Chaque joueur découvre en secret le même mot en maintenant le doigt sur le bouton, sauf l\u2019intrus : il sait qu\u2019il est l\u2019intrus et reçoit seulement un mot proche. À tour de rôle, chacun donne un indice ; l\u2019intrus bluffe. Puis le groupe désigne l\u2019intrus.'});
NuageGames.boot('data/intrus.json', function(d){ W = d.items });
