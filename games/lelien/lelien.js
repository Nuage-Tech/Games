let D = [];  /* chargé depuis data/lelien.json */
let order=[],p=0,clue=0,score=0,round=1,done=false;
const session=NuageGames.session("lelien");
const who=NuageGames.who([...document.querySelectorAll("[data-who]")],{label:"Qui a trouvé ?",keep:false});
const $=id=>document.getElementById(id);
const shuffle = NuageGames.shuffle;
function load(){
  if(p>=order.length){order=shuffle(D.map((_,k)=>k));p=0}
  const d=D[order[p]];clue=0;done=false;
  $("clues").innerHTML=d[1].map(()=>`<div class="clue">?</div>`).join("");
  $("reveal").classList.add("hide");$("after").classList.add("hide");$("ctrl").classList.remove("hide");
  $("rd").textContent=round;who.clear();nextClue();
}
function pts(){return Math.max(1,5-clue)}
function nextClue(){
  const d=D[order[p]];
  if(clue>=4)return;
  const el=$("clues").children[clue];el.textContent=d[1][clue];el.classList.add("on");clue++;
  $("pts").textContent=clue>=4?1:5-clue;
  if(clue>=4)$("next").classList.add("hide");else $("next").classList.remove("hide");
}
$("next").onclick=nextClue;
$("show").onclick=()=>{$("ans").textContent=D[order[p]][2];$("ctrl").classList.add("hide");$("reveal").classList.remove("hide")};
function end(win){
  if(win)session.add(who.name(),{pts:clue>=4?1:5-clue,ok:1,eclair:clue===1?1:0});else session.add("",{ko:1});
  if(win){score+=clue>=4?1:5-clue;$("sc").textContent=score}
  $("reveal").classList.add("hide");$("after").classList.remove("hide");
  const d=D[order[p]];[...$("clues").children].forEach((c,i)=>{c.textContent=d[1][i];c.classList.add("on")});
}
$("won").onclick=()=>end(true);$("lost").onclick=()=>end(false);
$("newr").onclick=()=>{p++;round++;load()};
NuageGames.panel({rules:'Quatre indices cachés ont un point commun. Révélez-les un par un : moins il en faut, plus la manche rapporte de points (4 points avec un seul indice, 1 point avec les quatre).'});
NuageGames.boot('data/lelien.json', function(d){ D = d.items.map(function(i){return [i.title,i.clues,i.answer]}); order=shuffle(D.map((_,k)=>k));load(); });
