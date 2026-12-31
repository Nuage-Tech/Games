/* Duel éclair : micro-épreuves en écran partagé, téléphone posé à plat. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));$("arena").classList.toggle("hide",id!=="arena")};
const rnd=(a,b)=>a+Math.random()*(b-a),int=(a,b)=>Math.floor(rnd(a,b+1)),pickOne=a=>a[int(0,a.length-1)];
let P=[],score=[0,0],bag=[],game=null,phase="",ok=[false,false],timers=[],raf=0,tapFn=null,stats={},last="";
const goal=()=>NG.opt("duel.goal",5),half=k=>$("h"+k);
NG.playerSetup({players:P,min:2,max:2,duo:true});

/* ---------- Outils des épreuves : tout ce qui est programmé s'arrête avec l'épreuve ---------- */
const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
const loop=fn=>{(function f(t){raf=requestAnimationFrame(f);fn(t)})(performance.now())};
function stop(){timers.forEach(clearTimeout);timers=[];cancelAnimationFrame(raf);tapFn=null}
const both=html=>[0,1].forEach(k=>half(k).innerHTML=typeof html==="function"?html(k):html);
const each=(q,fn)=>[0,1].forEach(k=>half(k).querySelectorAll(q).forEach(e=>fn(e,k)));

/* ---------- Dessins ---------- */
const W='stroke="#12121c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const face=(sad)=>`<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M15 50a13 13 0 01-1-26 18 18 0 0134-4 15 15 0 011 30z" fill="#fff" ${W}/><circle cx="25" cy="33" r="3" fill="#12121c"/><circle cx="39" cy="33" r="3" fill="#12121c"/><path d="${sad?"M26 44q6-6 12 0":"M26 40q6 6 12 0"}" fill="none" ${W} stroke-width="4"/></svg>`;
const FORMS={ROND:'<circle cx="50" cy="50" r="36"/>',"CARRÉ":'<rect x="16" y="16" width="68" height="68" rx="6"/>',TRIANGLE:'<path d="M50 12l42 74H8z"/>',"ÉTOILE":'<path d="M50 8l12 28 31 3-23 20 7 30-27-16-27 16 7-30L7 39l31-3z"/>'};
const ICON={
  signal:'<path d="M13.500 2.500L5 13.500h6l-1 8 8.500-11h-6z"/>',count:'<path d="M9 4L7 20M17 4l-2 16M4 9h17M3 15h17"/>',
  odd:'<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>',gauge:'<path d="M3 18a9 9 0 0118 0M12 18l4-7"/>',
  hammer:'<path d="M5 4h9l4 4-3 3-3-2H5zM10 9L8 21"/>',match:'<circle cx="7.500" cy="8" r="4.500"/><path d="M14 12.500h7v7h-7zM5 17l3 3 5-5"/>'
};

/* ---------- Les six épreuves : start() prépare, win(k, pourquoi) termine ---------- */
const GAMES={
  signal:{name:"Au signal",how:"Touche seulement quand « TOUCHE » s’affiche.",start(){
    let live=0;const put=(t,c)=>both(`<div class="word ${c}">${t}</div>`),wrong=NG.shuffle(["MOUCHE","LOUCHE","BOUCHE","DOUCHE","SOUCHE"]);
    put("Attends…","wait");
    let n=int(0,3);
    const step=()=>{
      if(n--){put(wrong.pop(),"trap");NG.beep(330,.06);later(()=>{put("Attends…","wait");later(step,rnd(500,1500))},700)}
      else{live=performance.now();put("TOUCHE","go");NG.beep(880,.12)}
    };
    later(step,rnd(1300,3000));
    tapFn=k=>live?win(k,`${Math.round(performance.now()-live)} millisecondes`):win(1-k,`${P[k]} a touché trop tôt`);
  }},
  count:{name:"Compte-nuages",how:"Combien de nuages ? Une seule réponse possible.",start(){
    const n=int(6,13),spots=NG.shuffle(Array.from({length:20},(_,i)=>i)).slice(0,n).map(i=>[10+(i%5)*20+rnd(-3.5,3.5),14+(i/5|0)*24+rnd(-4,4)]);
    const c=NG.shuffle([[n-1,n,n+1],[n-2,n-1,n],[n,n+1,n+2]][int(0,2)].slice());
    both(`<div class="sky">${spots.map(([x,y])=>`<i style="left:${x}%;top:${y}%">${face()}</i>`).join("")}</div><div class="keys">${c.map(v=>`<button type="button" data-v="${v}">${v}</button>`).join("")}</div>`);
    tapFn=(k,b)=>{if(!b)return;+b.dataset.v===n?win(k,`Il y en avait ${n}`):win(1-k,`${P[k]} a mal compté : il y en avait ${n}`)};
  }},
  odd:{name:"Le grognon",how:"Trouve le nuage de mauvaise humeur.",start(){
    const bad=[int(0,19),int(0,19)];
    both(k=>`<div class="grid">${Array.from({length:20},(_,i)=>`<button type="button" data-v="${i}" aria-label="Nuage ${i+1}">${face(i===bad[k])}</button>`).join("")}</div>`);
    const lock=[0,0];
    tapFn=(k,b)=>{
      if(!b||performance.now()<lock[k])return;
      if(+b.dataset.v===bad[k])return win(k,"Bien vu");
      lock[k]=performance.now()+1200;half(k).classList.add("lock");NG.beep(160,.15);later(()=>half(k).classList.remove("lock"),1200);
    };
  }},
  gauge:{name:"Pile au milieu",how:"Arrête ta flèche au plus près du centre.",start(){
    const t0=performance.now(),sp=rnd(1000,1350),at=[null,null];
    both('<div class="gauge"><b></b><i></i></div><p class="tip">Touche pour arrêter</p>');
    const pos=t=>{const x=((t-t0)/sp)%2;return x<1?x:2-x};
    const put=(k,v)=>half(k).querySelector(".gauge i").style.left=v*100+"%";
    const end=()=>{const e=at.map(v=>v===null?1:Math.abs(v-.5));if(Math.abs(e[0]-e[1])<.004)return tie("Exactement pareil");const w=e[0]<e[1]?0:1;win(w,at[1-w]===null?`${P[1-w]} n’a pas arrêté sa flèche`:"La flèche la plus proche du centre")};
    loop(t=>{[0,1].forEach(k=>{if(at[k]===null)put(k,pos(t))})});
    later(end,9000);
    tapFn=k=>{if(at[k]!==null)return;at[k]=pos(performance.now());put(k,at[k]);half(k).querySelector(".tip").textContent="Arrêtée !";half(k).classList.add("held");NG.tap(15);if(at[1-k]!==null){stop();later(end,700)}};
  }},
  hammer:{name:"Tambour",how:"Tape 30 fois, le plus vite possible.",start(){
    const n=[0,0],N=30;both(`<div class="fillup"></div><div class="big">${N}</div>`);
    tapFn=k=>{n[k]++;half(k).querySelector(".big").textContent=N-n[k];half(k).querySelector(".fillup").style.transform=`scaleY(${n[k]/N})`;NG.tap(5);if(n[k]>=N)win(k,`Avec ${N-n[1-k]} coup${N-n[1-k]>1?"s":""} d’avance`)};
  }},
  match:{name:"Mot et dessin",how:"Touche quand le mot correspond au dessin.",start(){
    const K=Object.keys(FORMS);let good=false,since=0,n=0,prev="";
    const step=()=>{
      let w,f;do{w=pickOne(K);f=n>=2&&Math.random()<.38||n>8?w:pickOne(K.filter(x=>x!==w))}while(w+f===prev);
      prev=w+f;good=w===f;since=performance.now();n++;
      both(`<div class="pair"><svg viewBox="0 0 100 100" aria-hidden="true">${FORMS[f]}</svg><span>${w}</span></div>`);NG.beep(440,.04);later(step,1250);
    };
    step();
    /* un doigt parti juste avant le changement d'image n'est pas compté */
    tapFn=k=>{const dt=performance.now()-since;if(good)win(k,`${Math.round(dt)} millisecondes`);else if(dt>220)win(1-k,`${P[k]} s’est trompé de forme`)};
  }}
};

/* ---------- Déroulement ---------- */
function pips(){[0,1].forEach(k=>{$("p"+k).innerHTML=Array.from({length:goal()},(_,i)=>`<i class="${i<score[k]?"on":""}"></i>`).join("");$("p"+k).setAttribute("role","img");$("p"+k).setAttribute("aria-label",`${P[k]} : ${score[k]} sur ${goal()}`)})}
const clean=()=>[0,1].forEach(k=>half(k).className="half s"+k);
function intro(){
  stop();clean();pips();
  if(!bag.length){bag=NG.shuffle(Object.keys(GAMES));if(bag[bag.length-1]===last)bag.reverse()}
  last=bag.pop();game=GAMES[last];phase="ready";ok=[false,false];
  both(k=>`<div class="intro"><p class="nm">${NG.avatar(P[k])}${esc(P[k])}</p><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[last]}</svg><h2>${game.name}</h2><p>${game.how}</p><button type="button" class="rdy">Prêt</button></div>`);
}
function countdown(){
  phase="count";let n=3;
  const step=()=>{if(!n){phase="play";clean();game.start();return}both(`<div class="big cnt">${n}</div>`);NG.beep(500,.08);n--;later(step,NG.calm()?450:600)};
  step();
}
function win(k,why){
  if(phase!=="play")return;stop();phase="won";score[k]++;
  stats[P[k]]=NG.tally(stats[P[k]],{epreuves:1});
  NG.beep(740,.12);setTimeout(()=>NG.beep(990,.2),110);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate(60);
  pips();result(k,why);later(()=>score[k]>=goal()?finish():intro(),2300);
}
function tie(why){if(phase!=="play")return;stop();phase="won";result(-1,why);bag.push(last);later(intro,1900)}
function result(k,why){
  [0,1].forEach(i=>{half(i).className="half s"+i+(k<0?"":i===k?" won":" lost");half(i).innerHTML=`<div class="res"><h2>${k<0?"Égalité":i===k?"Gagné !":"Perdu"}</h2><p>${esc(why)}</p></div>`});
}
/* un seul écouteur par moitié : chaque doigt compte, même s'ils touchent en même temps */
[0,1].forEach(k=>{
  half(k).addEventListener("pointerdown",e=>{
    e.preventDefault();const b=e.target.closest("[data-v]");
    if(phase==="ready"){setReady(k)}
    else if(phase==="play"&&tapFn)tapFn(k,b);
  });
  /* clavier et lecteurs d'écran */
  half(k).addEventListener("click",e=>{if(e.detail)return;const b=e.target.closest("[data-v]");if(phase==="ready")setReady(k);else if(phase==="play"&&tapFn)tapFn(k,b)});
});
function setReady(k){
  if(ok[k])return;ok[k]=true;NG.tap(12);half(k).classList.add("ok");half(k).querySelector(".rdy").textContent="J’attends l’autre…";
  if(ok[0]&&ok[1]){phase="count";later(countdown,250)}
}
/* touches A (haut) et L (bas) pour jouer sur un ordinateur */
addEventListener("keydown",e=>{
  if(e.repeat||$("arena").classList.contains("hide"))return;
  const k={l:0,a:1}[e.key.toLowerCase()];if(k===undefined)return;
  if(phase==="ready")setReady(k);else if(phase==="play"&&tapFn)tapFn(k,null);
});
function finish(){
  leave();NG.saveGame("duel",{[P[0]]:score[0],[P[1]]:score[1]},stats);
  const w=score[0]>score[1]?0:1;$("etitle").textContent=`${P[w]} est plus rapide que son ombre`;
  $("rank").innerHTML=[w,1-w].map(k=>`<div class="rw ${k===w?"top":""}">${NG.avatar(P[k])}<span class="n">${esc(P[k])}</span><span class="v">${score[k]} épreuve${score[k]>1?"s":""}</span></div>`).join("");
  show("end");NG.confetti(["#ff6a1f","#1a55e8","#ffe14d","#fff"]);
}
function leave(){stop();phase="";NG.keepAwake(false)}
function newGame(){score=[0,0];stats={};bag=[];last="";show("arena");NG.keepAwake(true);intro()}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.quit($("quit"),()=>{leave();show("setup")});
$("arena").addEventListener("contextmenu",e=>e.preventDefault());
/* Safari : pas de zoom à deux doigts pendant le jeu */
$("arena").addEventListener("gesturestart",e=>e.preventDefault());
document.addEventListener("visibilitychange",()=>{if(document.hidden&&(phase==="play"||phase==="count")){bag.push(last);intro()}});
NG.panel({
  rules:{
    but:"Être le plus rapide ou le plus précis à chaque épreuve.",
    pas:[
      ["","Posez le téléphone à plat, chacun d’un côté."],
      ["","Avant chaque épreuve, touchez tous les deux votre moitié pour dire « Prêt »."],
      ["","Le plus rapide ou le plus précis marque. Une erreur peut donner le point à l’autre !"]
    ],
    plus:[
      ["Les six épreuves","Au signal, Compte-nuages, Le grognon, Pile au milieu, Tambour, Mot et dessin."]
    ]
  },
  options:[{id:"duel.goal",label:"Points pour gagner",def:5,choices:[[3,"3 points"],[5,"5 points"],[7,"7 points"]]}]
});
