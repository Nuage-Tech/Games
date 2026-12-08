let W = [];  /* chargé depuis data/intrus.json */
let P=[],word,intr,idx,first;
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
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{show("setup");$("step").textContent=""};
$("show").onclick=()=>{
  const isI=idx===intr;
  $("w").textContent=isI?"🕵️ Tu es l'intrus !":word;$("w").className="big"+(isI?" intrus":"");
  $("show").classList.add("hide");$("word").classList.remove("hide");
};
$("hidebtn").onclick=()=>{idx++;if(idx<P.length)turn();else{show("talk");$("first").textContent=first;$("step").textContent=""}};
$("reveal").onclick=()=>{show("end");$("who").textContent=P[intr];$("rw").textContent=word};
NuageGames.panel({rules:'Chaque joueur découvre en secret le même mot, sauf l\u2019intrus qui ne le connaît pas. À tour de rôle, chacun donne un indice ; l\u2019intrus bluffe. Puis le groupe désigne l\u2019intrus.'});
NuageGames.boot('data/intrus.json', function(d){ W = d.items.map(function(i){return i.text}) });
