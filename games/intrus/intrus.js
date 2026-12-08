let W = [];  /* chargé depuis data/intrus.json */
let P=[],word,intr,idx,first;
const $=id=>document.getElementById(id);
const show=id=>["setup","pass","talk","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function chips(){$("chips").innerHTML=P.map((p,i)=>`<span data-i="${i}">${p} ✕</span>`).join("");$("start").disabled=P.length<3}
$("f").onsubmit=e=>{e.preventDefault();const v=$("name").value.trim();
  if(v&&P.length<12&&!P.includes(v)){P.push(v);chips()}$("name").value="";$("name").focus()};
$("chips").onclick=e=>{const i=e.target.dataset.i;if(i!==undefined){P.splice(+i,1);chips()}};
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
NuageGames.boot('data/intrus.json', function(d){ W = d.items.map(function(i){return i.text}) });
