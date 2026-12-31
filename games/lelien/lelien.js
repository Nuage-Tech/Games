let D = [];  /* chargé depuis data/lelien.json */
let order=[],p=0,clue=0,score=0,round=1,done=false;
const session=NuageGames.session("lelien");
const who=NuageGames.who([...document.querySelectorAll("[data-who]")],{label:"Qui a trouvé ?",keep:false});
const $=id=>document.getElementById(id);
const shuffle = NuageGames.shuffle;
function load(){
  if(p>=order.length){order=shuffle(D.map((_,k)=>k));p=0}
  const d=D[order[p]];clue=0;done=false;
  $("clues").innerHTML=d[1].map(()=>`<div class="clue"><span>?</span></div>`).join("");
  ["reveal","after","verdict"].forEach(x=>$(x).classList.add("hide"));$("ctrl").classList.remove("hide");
  $("sky").classList.remove("lit");$("rule").classList.toggle("hide",round>1);
  $("rd").textContent=round;who.clear();nextClue();
}
function pts(){return Math.max(1,5-clue)}
function nextClue(){
  const d=D[order[p]];
  if(clue>=4)return;
  const el=$("clues").children[clue];el.firstChild.textContent=d[1][clue];el.classList.add("on");clue++;
  const v=pts(),stars=[...$("node").children];
  stars.forEach((s,k)=>s.classList.toggle("off",k>=v));$("node").setAttribute("aria-label","Valeur : "+v+" point"+(v>1?"s":""));
  if(clue>1)NuageGames.fx(stars[v],[{transform:"scale(1.9) rotate(40deg)",background:"#fff"},{transform:"none",background:"#33438a"}],450);
  if(clue>=4)$("next").classList.add("hide");else $("next").classList.remove("hide");
}
$("next").onclick=nextClue;
/* Les fils se tendent entre les indices : tous sont montrés, sans changer les points de la manche */
function light(){const d=D[order[p]];[...$("clues").children].forEach((c,i)=>{c.firstChild.textContent=d[1][i];c.classList.add("on")});$("sky").classList.add("lit")}
$("show").onclick=()=>{light();$("ans").textContent=D[order[p]][2];$("ctrl").classList.add("hide");$("reveal").classList.remove("hide")};
function end(win){
  if(win)session.add(who.name(),{pts:clue>=4?1:5-clue,ok:1,eclair:clue===1?1:0});else session.add("",{ko:1});
  if(win){score+=clue>=4?1:5-clue;$("sc").textContent=score}
  $("reveal").classList.add("hide");$("after").classList.remove("hide");
  const n=clue>=4?1:5-clue;
  $("verdict").innerHTML=`<b>${NuageGames.esc(D[order[p]][2])}</b>`+(win?`<span class="stars" aria-label="${n} point${n>1?"s":""}">${"<i>★</i>".repeat(n)+"<i class=off>★</i>".repeat(4-n)}</span>`:"");
  $("verdict").classList.remove("hide");if(win)NuageGames.confetti(["#ffc94d","#9db2ff","#fff"],n*12);
}
$("won").onclick=()=>end(true);$("lost").onclick=()=>end(false);
$("newr").onclick=()=>{p++;round++;load()};
NuageGames.panel({rules:{
    but:"Trouver le point commun de quatre indices cachés.",
    pas:[
      ["","Révélez les indices un par un."],
      ["","Moins il en faut, plus la manche rapporte de points : 4 points avec un seul indice, 1 point avec les quatre."]
    ]
  }});
NuageGames.boot('data/lelien.json', function(d){ D = d.items.map(function(i){return [i.title,i.clues,i.answer]}); order=shuffle(D.map((_,k)=>k));load(); });
