let S = [];  /* chargé depuis data/quidenous.json */
let P=[], order=[], idx=-1, vi=0, votes={};
const $=id=>document.getElementById(id);
function chips(){
  $("chips").innerHTML=P.map((p,i)=>`<span data-i="${i}">${p} ✕</span>`).join("");
  $("start").disabled=P.length<2;
}
$("f").onsubmit=e=>{e.preventDefault();const v=$("name").value.trim();
  if(v&&P.length<12&&!P.includes(v)){P.push(v);chips()}$("name").value="";$("name").focus()};
$("chips").onclick=e=>{const i=e.target.dataset.i;if(i!==undefined){P.splice(+i,1);chips()}};
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
$("start").onclick=()=>{order=shuffle(S.map((_,i)=>i));idx=-1;$("setup").classList.add("hide");$("game").classList.remove("hide");next()};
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
  $("btns").innerHTML=P.map(p=>`<button class="pl" data-p="${p}">${p}</button>`).join("");
}
$("btns").onclick=e=>{const p=e.target.dataset.p;if(!p)return;votes[p]++;vi++;
  if(vi<P.length){$("vote").classList.add("hide");setTimeout(()=>{$("vote").classList.remove("hide");turn()},350)}else show()};
function show(){
  $("vote").classList.add("hide");$("result").classList.remove("hide");
  const max=Math.max(...Object.values(votes));
  $("bars").innerHTML=P.slice().sort((a,b)=>votes[b]-votes[a]).map(p=>
    `<div class="res ${votes[p]===max?'win':''}"><div class="n"><span>${votes[p]===max?'👑 ':''}${p}</span><span>${votes[p]}</span></div><div class="b"><i data-w="${votes[p]/P.length*100}"></i></div></div>`).join("");
  requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll(".b i").forEach(i=>i.style.width=i.dataset.w+"%")));
}
$("next").onclick=next;
$("end").onclick=()=>{$("game").classList.add("hide");$("setup").classList.remove("hide");$("count").textContent=""};
NuageGames.boot('data/quidenous.json', function(d){ S = d.items.map(function(i){return i.text}) });
