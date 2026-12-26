let W = [];  /* chargé depuis data/intrus.json : [{text, near}] */
let P=[],word,intr,idx,first,session=NuageGames.session("intrus");
const $=id=>document.getElementById(id);
const show=id=>["setup","pass","talk","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
NuageGames.playerSetup({players:P,min:3});
function newGame(){
  word=W[Math.floor(Math.random()*W.length)];intr=Math.floor(Math.random()*P.length);
  first=P[Math.floor(Math.random()*P.length)];idx=0;turn();
}
function turn(){
  show("pass");$("pname").textContent=P[idx];$("show").classList.remove("hide");$("word").classList.add("hide");
  $("step").textContent=(idx+1)+"/"+P.length;
}
$("start").onclick=()=>{session.end();newGame()};$("again").onclick=newGame;
$("menu").onclick=()=>{show("setup");$("step").textContent=""};
$("show").onclick=()=>{
  const isI=idx===intr;
  $("w").textContent=isI?"🕵️ Tu es l'intrus !":word.text;$("w").className="big"+(isI?" intrus":"");
  $("near").classList.toggle("hide",!isI);$("nw").textContent=isI?word.near:"";
  $("show").classList.add("hide");$("word").classList.remove("hide");
};
$("hidebtn").onclick=()=>{idx++;if(idx<P.length)turn();else{show("talk");$("first").textContent=first;$("step").textContent=""}};
$("reveal").onclick=()=>{show("end");$("who").textContent=P[intr];$("rw").textContent=word.text;$("rn").textContent=word.near;
  $("out").classList.remove("hide");$("saved").textContent=""};
/* Issue de la manche, déclarée par les joueurs : facultative, elle ne sert qu'aux statistiques */
function outcome(won){
  P.forEach((p,i)=>{const spy=i===intr;session.add(p,{m:1,d:1,v:spy===won?1:0,intrus:spy?1:0,bluff:spy&&won?1:0})});
  $("out").classList.add("hide");$("saved").textContent=won?"🕵️ Victoire de l'intrus enregistrée.":"👥 Victoire du groupe enregistrée.";
}
$("wonI").onclick=()=>outcome(true);$("wonG").onclick=()=>outcome(false);
NuageGames.panel({rules:'Chaque joueur découvre en secret le même mot, sauf l\u2019intrus : il sait qu\u2019il est l\u2019intrus et reçoit seulement un mot proche. À tour de rôle, chacun donne un indice ; l\u2019intrus bluffe. Puis le groupe désigne l\u2019intrus.'});
NuageGames.boot('data/intrus.json', function(d){ W = d.items });
