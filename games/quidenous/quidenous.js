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
  ["result","next"].forEach(x=>$(x).classList.add("hide"));$("vote").classList.remove("hide");
  turn();
}
function turn(){
  $("who").innerHTML=NuageGames.avatar(P[vi])+`<span>${NuageGames.esc(P[vi])}, vote en secret</span>`;
  $("btns").className=P.length>4?"many":"";
  $("btns").innerHTML=P.map((p,k)=>`<button class="pl" data-k="${k}">${NuageGames.avatar(p)}<span>${NuageGames.esc(p)}</span></button>`).join("");
}
/* Entre deux votes, le bulletin tombe dans l'urne : le choix disparaît de l'écran avant de passer le téléphone */
$("btns").onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;const k=b.dataset.k;NuageGames.tap(12);votes[P[+k]]++;vi++;
  $("vote").classList.add("hide");$("urn").classList.remove("hide");
  setTimeout(()=>{$("urn").classList.add("hide");if($("game").classList.contains("hide"))return;if(vi<P.length){$("vote").classList.remove("hide");turn()}else show()},NuageGames.calm()?350:750)};
function show(){
  ["result","next"].forEach(x=>$(x).classList.remove("hide"));
  const max=Math.max(...Object.values(votes));
  P.forEach(p=>session.add(p,{m:1,voix:votes[p],elu:votes[p]===max?1:0}));
  const rk=P.slice().sort((a,b)=>votes[b]-votes[a]),top=rk.filter(p=>votes[p]===max),step=Math.min(170,800/rk.length);
  $("elu").innerHTML=`<div class="faces">${top.map(NuageGames.avatar).join("")}</div><b>${top.map(NuageGames.esc).join(" et ")}</b><span>${max} voix sur ${P.length}</span>`;
  $("elu").style.animationDelay=step*(rk.length-1)+"ms";
  /* dépouillement du dernier au premier */
  $("bars").innerHTML=rk.slice().map((p,i)=>`<div class="rw ${votes[p]===max?"top":""}" style="--w:${votes[p]/P.length};--d:${(rk.length-1-i)*step}ms">${NuageGames.avatar(p)}<span class="n">${NuageGames.esc(p)}</span><span class="v">${votes[p]}</span></div>`).join("");
  NuageGames.announce(top.join(" et ")+" : "+max+" voix");
  if(top.length===1)setTimeout(()=>{if(!$("result").classList.contains("hide"))NuageGames.confetti(["#ffd23f","#ff6b5e","#fff6e5"])},step*(rk.length-1)+150);
}
$("next").onclick=next;
$("end").onclick=()=>{$("game").classList.add("hide");$("setup").classList.remove("hide");$("count").textContent=""};
NuageGames.panel({rules:'Une affirmation s\u2019affiche. Chacun, à tour de rôle et en secret, vote pour la personne du groupe qui correspond le mieux, puis le téléphone révèle les résultats.'});
NuageGames.boot('data/quidenous.json', function(d){ S = d.items.map(function(i){return i.text}) });
