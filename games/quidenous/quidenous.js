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
const CROWN='<svg class="crown" viewBox="0 0 58 34" aria-hidden="true"><path d="M5 30L3 8l14 10L29 3l12 15L55 8l-2 22z" fill="#ffd23f" stroke="#1e1140" stroke-width="4" stroke-linejoin="round"/></svg>';
function show(){
  ["result","next"].forEach(x=>$(x).classList.remove("hide"));
  const max=Math.max(...Object.values(votes));
  P.forEach(p=>session.add(p,{m:1,voix:votes[p],elu:votes[p]===max?1:0}));
  const rk=P.slice().sort((a,b)=>votes[b]-votes[a]),top=rk.filter(p=>votes[p]===max),av=NuageGames.avatar,esc=NuageGames.esc;
  /* trois marches au plus ; à plus de trois ex æquo, le podium laisse place à une photo de groupe */
  const crowd=top.length>3,pod=crowd?[]:rk.filter(p=>votes[p]>0).slice(0,3),rest=crowd?rk:rk.filter(p=>!pod.includes(p));
  const step=Math.min(170,600/(rest.length||1)),at=i=>rest.length*step+(pod.length-1-i)*420,last=crowd?rest.length*step:at(0);
  /* dépouillement du dernier au premier */
  $("bars").innerHTML=rest.map((p,i)=>`<div class="rw ${votes[p]===max?"top":""}" style="--w:${votes[p]/P.length};--d:${(rest.length-1-i)*step}ms">${av(p)}<span class="n">${esc(p)}</span><span class="v">${votes[p]}</span></div>`).join("");
  const place=p=>1+pod.filter(q=>votes[q]>votes[p]).length;   /* à égalité, même marche */
  const col=(p,i)=>`<div class="pod ${votes[p]===max?"win":""}" style="--d:${at(i)}ms;--h:${[0,82,64,48][place(p)]}px"><div class="top">${votes[p]===max?CROWN:""}${av(p)}<span class="nm">${esc(p)}</span></div><div class="stair">${place(p)}<small>${votes[p]} voix</small></div></div>`;
  const cols=pod.map(col);
  $("podium").innerHTML=(cols.length>2?[cols[1],cols[0],cols[2]]:cols).join("");
  $("elu").innerHTML=crowd?`<div class="faces">${top.map(av).join("")}</div><b>Égalité !</b><span>${max} voix chacun sur ${P.length}</span>`:"";
  $("elu").style.animationDelay=last+"ms";
  NuageGames.announce(top.join(" et ")+" : "+max+" voix");
  if(!crowd)setTimeout(()=>{if(!$("result").classList.contains("hide"))NuageGames.confetti(["#ffd23f","#ff6b5e","#fff6e5"])},NuageGames.calm()?0:last+600);
}
$("next").onclick=next;
$("end").onclick=()=>{$("game").classList.add("hide");$("setup").classList.remove("hide");$("count").textContent=""};
NuageGames.panel({rules:{
    but:"Découvrir qui, dans le groupe, correspond le mieux à chaque affirmation.",
    pas:[
      ["","Une affirmation s’affiche."],
      ["","Chacun, à tour de rôle et en secret, vote pour la personne du groupe qui correspond le mieux."],
      ["","Le téléphone révèle les résultats."]
    ]
  }});
NuageGames.boot('data/quidenous.json', function(d){ S = d.items.map(function(i){return i.text}) });
