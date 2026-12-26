let S = [];  /* chargé depuis data/quidenous.json */
let P=[], order=[], idx=-1, vi=0, votes={};
const session=NuageGames.session("quidenous");
const $=id=>document.getElementById(id);
NuageGames.playerSetup({players:P,min:2});
const shuffle = NuageGames.shuffle;
$("start").onclick=()=>{session.end();order=shuffle(S.map((_,i)=>i));idx=-1;$("setup").classList.add("hide");$("game").classList.remove("hide");next()};
function next(){
  idx++;if(idx>=order.length){order=shuffle(order);idx=0}
  votes={};P.forEach(p=>votes[p]=0);vi=0;
  $("q").textContent=S[order[idx]];
  $("count").textContent="#"+(idx+1);
  $("result").classList.add("hide");$("vote").classList.remove("hide");
  turn();
}
function turn(){
  $("who").textContent=P[vi]+", vote en secret : qui de nous ?";
  $("btns").innerHTML=P.map((p,k)=>`<button class="pl" data-k="${k}">${NuageGames.esc(p)}</button>`).join("");
}
$("btns").onclick=e=>{const k=e.target.dataset.k;if(k===undefined)return;votes[P[+k]]++;vi++;
  if(vi<P.length){$("vote").classList.add("hide");setTimeout(()=>{$("vote").classList.remove("hide");turn()},350)}else show()};
function show(){
  $("vote").classList.add("hide");$("result").classList.remove("hide");
  const max=Math.max(...Object.values(votes));
  P.forEach(p=>session.add(p,{m:1,voix:votes[p],elu:votes[p]===max?1:0}));
  $("bars").innerHTML=P.slice().sort((a,b)=>votes[b]-votes[a]).map(p=>
    `<div class="res ${votes[p]===max?'win':''}"><div class="n"><span>${votes[p]===max?'👑 ':''}${NuageGames.esc(p)}</span><span>${votes[p]}</span></div><div class="b"><i data-w="${votes[p]/P.length*100}"></i></div></div>`).join("");
  requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll(".b i").forEach(i=>i.style.width=i.dataset.w+"%")));
}
$("next").onclick=next;
$("end").onclick=()=>{$("game").classList.add("hide");$("setup").classList.remove("hide");$("count").textContent=""};
NuageGames.panel({rules:'Une affirmation s\u2019affiche. Chacun, à tour de rôle et en secret, vote pour la personne du groupe qui correspond le mieux, puis le téléphone révèle les résultats.'});
NuageGames.boot('data/quidenous.json', function(d){ S = d.items.map(function(i){return i.text}) });
