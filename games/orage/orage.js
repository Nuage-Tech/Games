/* Ne réveille pas le dragon (ancien Jusqu'à l'orage, dont il garde l'adresse, les réglages et les statistiques) : voler des trésors et s'arrêter à temps. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","play","score","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
let P=[],T=[],deck=[],used=[],total={},stats={},first=0,run=0,round_=0,sure={};
const GOAL=()=>NG.opt("orage.goal",200),SEVEN=7,GIFT=15;
/* T : état de chacun pour la manche {p, n: numéros, plus: coffres, x2: miroir, para: berceuse, st: "in"|"safe"|"frozen"|"hit"} */
NG.playerSetup({players:P,min:2,max:8});
const wait=ms=>new Promise(r=>setTimeout(r,NG.calm()?Math.min(ms,500):ms));

/* ---------- Le paquet : le numéro 12 y est douze fois, le 11 onze fois… et trois sortes de cartes spéciales ---------- */
function pack(){
  const d=[{n:0}];for(let n=1;n<=12;n++)for(let k=0;k<n;k++)d.push({n});
  [2,4,6,8,10].forEach(v=>d.push({plus:v}));d.push({x2:1});
  for(let k=0;k<3;k++)d.push({s:"gel"},{s:"rafale"},{s:"para"});
  return NG.shuffle(d);
}
function pull(){if(!deck.length){deck=used.length?NG.shuffle(used):pack();used=[]}return deck.pop()}
const worth=t=>t.st==="hit"?0:t.n.reduce((a,b)=>a+b,0)*(t.x2?2:1)+t.plus.reduce((a,b)=>a+b,0)+(t.n.length>=SEVEN?GIFT:0);
/* part des cartes restantes qui réveilleraient le dragon */
const risk=t=>{const d=deck.length?deck:used;return d.length?d.filter(c=>t.n.includes(c.n)).length/d.length:0};

/* ---------- Dessins ---------- */
/* Un trésor par numéro : caillou, couronne, perles, gemmes, puis pièces, les plus fréquentes. [forme, couleur, couleur du centre] */
const INK="#2a1838",GEM=[["rock","#a9a3b5","#cfcad8"],["crown","#ffc21f","#ffe48a"],["pearl","#e9e4f5","#fff"],["pearl","#ffb3c7","#ffe3ea"],["cut","#35c7e8","#c5f3fd"],["cut","#ff9330","#ffddb0"],["cut","#a86bf0","#e6d2ff"],["oct","#2fb866","#c4f3d3"],["oct","#3f7bf2","#cddcff"],["oct","#f03e54","#ffd0d5"],["coin","#d9824a","#f7c9a4"],["coin","#b9c4d2","#eaf0f6"],["coin","#ffbe2e","#ffeaa3"]];
const SHAPE={
  rock:(a,b)=>`<path d="M14 58q-4-26 18-36 28-16 52 0 20 14 16 36-4 20-42 20T14 58z" fill="${a}"/><path d="M28 54q-2-18 14-24 16-8 32 0 12 8 10 22-4 14-28 14T28 54z" fill="${b}" stroke="none"/>`,
  crown:(a,b)=>`<path d="M12 78V22l22 16L56 8l22 30 22-16v56z" fill="${a}"/><path d="M22 70V42l14 6 20-22 20 22 14-6v28z" fill="${b}" stroke="none"/><circle cx="56" cy="9" r="6" fill="#f03e54"/><circle cx="12" cy="21" r="5" fill="#35c7e8"/><circle cx="100" cy="21" r="5" fill="#35c7e8"/>`,
  pearl:(a,b)=>`<circle cx="56" cy="45" r="37" fill="${a}"/><circle cx="54" cy="43" r="27" fill="${b}" stroke="none"/><path d="M28 34q6-12 18-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  cut:(a,b)=>`<path d="M30 8h52l24 27-50 50L6 35z" fill="${a}"/><path d="M6 35h16M90 35h16M30 8l8 9M82 8l-8 9M56 85v-10" stroke-width="3"/><path d="M38 17h36l16 18-34 38-34-38z" fill="${b}" stroke="none"/>`,
  oct:(a,b)=>`<path d="M34 7h44l22 21v34L78 83H34L12 62V28z" fill="${a}"/><path d="M34 7l6 12M78 7l-6 12M12 28l13 6M100 28l-13 6M12 62l13-6M100 62l-13-6M34 83l6-12M78 83l-6-12" stroke-width="3"/><path d="M40 19h32l15 15v22L72 71H40L25 56V34z" fill="${b}" stroke="none"/>`,
  coin:(a,b)=>`<circle cx="56" cy="45" r="38" fill="${a}"/><circle cx="56" cy="45" r="28" fill="${b}" stroke-width="2.500" stroke-dasharray="3 4"/>`
};
const disc=(c,d)=>`<circle cx="37" cy="37" r="33" fill="${c}" stroke="${INK}" stroke-width="4"/>${d}`;
const ICON={
  gel:disc("#cfe6ff",`<path d="M20 60V34q0-18 17-18t17 18v26z" fill="#7a4a25" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M27 58V36q0-12 10-12v34z" fill="#ffe48a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="46" cy="42" r="3" fill="#ffe48a"/>`),
  rafale:disc("#ffe0b0",`<g fill="#ffbe2e" stroke="${INK}" stroke-width="3.500"><circle cx="24" cy="22" r="9"/><circle cx="42" cy="34" r="10"/><circle cx="28" cy="50" r="9"/></g><path d="M52 14v10M58 26v14M48 54l6 6 7-8" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`),
  para:disc("#e6d2ff",`<path d="M29 50V22l24-6v28" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M29 30l24-6" stroke="${INK}" stroke-width="5"/><ellipse cx="23" cy="51" rx="8" ry="6" fill="#a86bf0" stroke="${INK}" stroke-width="3.500"/><ellipse cx="47" cy="45" rx="8" ry="6" fill="#a86bf0" stroke="${INK}" stroke-width="3.500"/>`)
};
const NAME={gel:"Passage secret",rafale:"Avalanche",para:"Berceuse"};
const CHEST=`<path d="M6 34V24Q6 8 22 8h30q16 0 16 16v10z" fill="#a8602c"/><path d="M6 34h62v30H6z" fill="#8a4a1e"/><path d="M14 30h46v28H14z" fill="#ffeaa3"/>`,MIRROR=`<path d="M31 56h12v16H31z" fill="#ffbe2e"/><circle cx="37" cy="32" r="29" fill="#ffbe2e"/><circle cx="37" cy="32" r="21" fill="#d9f6ff"/>`;
function face(c,cls){
  if(c.n!==undefined){const [k,a,b]=GEM[c.n];return `<div class="cd ${cls||""}" role="img" aria-label="Trésor ${c.n}"><svg viewBox="0 0 112 90" aria-hidden="true" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round">${SHAPE[k](a,b)}</svg><b${k==="crown"?' class="low"':""}>${c.n}</b></div>`}
  if(c.s)return `<div class="cd sp ${cls||""}" role="img" aria-label="${NAME[c.s]}"><svg viewBox="0 0 74 74" aria-hidden="true">${ICON[c.s]}</svg></div>`;
  return `<div class="cd sun ${c.x2?"x2":""} ${cls||""}" role="img" aria-label="${c.x2?"Miroir magique, fois deux":"Coffre, plus "+c.plus}"><svg viewBox="0 0 74 74" aria-hidden="true" stroke="${INK}" stroke-width="4" stroke-linejoin="round">${c.x2?MIRROR:CHEST}</svg><b>${c.x2?"×2":"+"+c.plus}</b></div>`;
}
const LABEL={safe:"à l’abri",frozen:"échappé",hit:"grillé"};
function draw(k,extra){
  const t=T[k];document.documentElement.style.setProperty("--k",t.st==="hit"?1:Math.min(1,risk(t)*1.9).toFixed(2));
  $("team").innerHTML=T.map((x,i)=>`<div class="pl ${i===k?"on":""} ${x.st==="in"?"":"out"}">${NG.avatar(x.p)}<span>${esc(x.p)}</span><b>${total[x.p]}${x.st==="in"?worth(x)?` +${worth(x)}`:"":""}</b>${x.st==="in"?"":`<i>${LABEL[x.st]}${x.st==="hit"?"":" +"+worth(x)}</i>`}</div>`).join("");
  const on=$("team").children[k];if(on&&$("team").scrollWidth>$("team").clientWidth)$("team").scrollTo({left:on.offsetLeft-60,behavior:"smooth"});
  $("who").innerHTML=NG.avatar(t.p)+`<span>${esc(t.p)}</span>`;$("tot").innerHTML=`${worth(t)} <small>pt${worth(t)>1?"s":""}</small>`;
  const all=[...t.n.map(n=>({n})),...t.plus.map(plus=>({plus})),...(t.x2?[{x2:1}]:[]),...(t.para?[{s:"para"}]:[])];
  $("cards").classList.toggle("many",all.length+(extra?1:0)>8);
  $("cards").innerHTML=(all.map(c=>face(c,extra&&extra.twin===c.n&&c.n!==undefined?"twin":"")).join("")+(extra&&extra.c?face(extra.c,"last"):""))||'<p class="empty">Les mains vides, pour l’instant</p>';
}
const say=t=>{$("say").textContent=t};
function buttons(on,t){
  $("acts").classList.toggle("hide",!on);if(!on)return;
  $("stop").classList.toggle("hide",!t.n.length&&!t.plus.length&&!t.x2);
  $("stop").textContent=`À l’abri avec ${worth(t)}`;$("more").textContent=t.n.length||t.plus.length||t.x2?"Encore !":"Tendre la main";
}
/* attend un des deux boutons */
let answer=null;
const ask=()=>new Promise(r=>{answer=r});
$("more").onclick=()=>{if(answer){const a=answer;answer=null;a(true)}};
$("stop").onclick=()=>{if(answer){const a=answer;answer=null;a(false)}};
/* choix d'un joueur encore dehors ; tout seul, on subit sa propre carte */
function target(k,text,ok){
  const l=T.map((t,i)=>i).filter(i=>T[i].st==="in"&&(!ok||ok(T[i])));
  if(l.length<2)return Promise.resolve(l.length?l[0]:-1);
  say(text);$("picks").classList.remove("hide");buttons(false);
  $("picks").innerHTML=l.map(i=>`<button type="button" data-i="${i}">${NG.avatar(T[i].p)}${i===k?"Moi":esc(T[i].p)}</button>`).join("");
  return new Promise(r=>{$("picks").onclick=e=>{const b=e.target.closest("button");if(!b)return;$("picks").classList.add("hide");NG.tap(10);r(+b.dataset.i)}});
}

/* ---------- Une carte ---------- */
function drop(){const e=$("cards").querySelector(".last")||$("cards").lastElementChild;NG.fx(e,[{transform:"translateY(-120px) rotate(-14deg) scale(1.3)",opacity:0},{transform:"translateY(6px) rotate(2deg)",opacity:1,offset:.75},{transform:"none"}],380)}
/* Retourne une carte pour le joueur k. later : cartes à résoudre après une avalanche. Renvoie faux si la manche doit s'arrêter là pour lui. */
async function flip(k,id,later){
  const t=T[k],c=pull();buttons(false);
  if(c.n!==undefined){
    if(t.n.includes(c.n)){
      draw(k,{c,twin:c.n});drop();
      if(t.para){t.para=false;used.push(c,{s:"para"});say(`Un deuxième ${c.n} ! La berceuse le rendort.`);NG.beep(520,.2);NG.tap(30);await wait(1700);if(id!==run)return false;draw(k);return true}
      roar();t.st="hit";used.push(c);stats[t.p]=NG.tally(stats[t.p],{foudre:1});say(`Un deuxième ${c.n} : le dragon se réveille !`);
      await wait(700);if(id!==run)return false;draw(k,{c,twin:c.n});await wait(1700);return false;
    }
    t.n.push(c.n);draw(k,null);NG.fx($("cards").children[t.n.length-1],[{transform:"translateY(-120px) rotate(-14deg) scale(1.3)",opacity:0},{transform:"translateY(6px)",opacity:1,offset:.75},{transform:"none"}],380);
    NG.beep(300+c.n*35,.12);NG.tap(10);say(t.n.length===SEVEN-1?"Plus qu’un trésor différent pour remplir ton sac !":risk(t)>.35?"Il remue une paupière…":"");
    if(t.n.length>=SEVEN){stats[t.p]=NG.tally(stats[t.p],{arc:1});say(`Sept trésors différents, ton sac est plein : ${GIFT} points de plus, la manche s’arrête !`);NG.confetti(["#f03e54","#ffbe2e","#2fb866","#35c7e8","#a86bf0"]);NG.beep(880,.3);await wait(2400);return false}
    await wait(520);return id===run;
  }
  if(c.plus||c.x2){if(c.plus)t.plus.push(c.plus);else t.x2=true;draw(k);NG.beep(700,.15);say(c.x2?"Miroir magique : tes trésors comptent double !":`Un coffre : ${c.plus} points de plus.`);await wait(900);return id===run}
  draw(k,{c});drop();NG.beep(420,.2);
  if(later&&c.s!=="para"){later.push(c.s);used.push(c);say(`${NAME[c.s]}, après l’avalanche.`);await wait(1100);return id===run}
  return special(k,c.s,id,c);
}
async function special(k,s,id,c){
  if(s==="para"){
    if(!T[k].para){T[k].para=true;say("Une berceuse ! Elle te sauvera d’un doublon.");await wait(1200);if(id===run)draw(k);return id===run}
    say("Tu as déjà une berceuse.");await wait(900);if(id!==run)return false;
    const free=x=>!x.para,i=T.some((x,j)=>j!==k&&x.st==="in"&&!x.para)?await target(k,"Une deuxième berceuse : à qui la donnes-tu ?",free):-1;
    if(id!==run)return false;
    if(i>=0){T[i].para=true;say(`${T[i].p} reçoit ta berceuse.`)}else{used.push(c);say("Plus personne à protéger.")}
    await wait(1100);if(id===run)draw(k);return id===run;
  }
  if(c)used.push(c);
  if(s==="gel"){
    const i=await target(k,"Passage secret : qui s’échappe là, avec ses points ?");if(id!==run)return false;if(i<0)return true;
    T[i].st="frozen";NG.beep(1300,.3);say(i===k?"Échappé ! Tes points sont à l’abri.":`${T[i].p} s’échappe, avec ${worth(T[i])} points.`);draw(k);await wait(1500);return id===run&&i!==k;
  }
  const i=await target(k,"Avalanche : qui vole trois trésors d’affilée ?");if(id!==run)return false;if(i<0)return true;
  const later=[];draw(i);say(`Avalanche sur ${T[i].p} !`);await wait(1000);
  for(let q=0;q<3&&id===run&&T[i].st==="in"&&T[i].n.length<SEVEN;q++)if(!await flip(i,id,later))break;
  if(id!==run)return false;
  if(T[i].st==="in"&&T[i].n.length<SEVEN)for(const x of later){draw(i);if(!await special(i,x,id)||T[i].st!=="in")break}
  if(id!==run)return false;
  if(i!==k&&T[k].st==="in"&&!over()){draw(k);say("");await wait(400)}
  return id===run&&T[k].st==="in"&&!over();
}
function roar(){
  NG.beep(70,.7);later_(()=>NG.beep(50,.8),160);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate([200,80,300]);if(NG.calm())return;
  const f=document.createElement("div");f.className="flash";const b=document.createElement("div");b.className="fire";b.style.top=$("dragon").getBoundingClientRect().bottom-30+"px";
  b.innerHTML='<svg viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true"><path d="M170 0h60q90 60 150 190 30 90-10 170-20-50-50-60 0 60-40 100-10-60-50-80-10 50-50 80-20-50-40-80-40 20-50 70-50-40-40-100-30 20-40 60Q-20 270 20 180 80 60 170 0z" fill="#ff5a1f"/><path d="M180 0h40q70 80 110 180 20 60 0 110-20-30-50-40-10 50-40 80-20-50-40-60-20 20-40 60-30-30-40-80-30 10-50 40-20-60 0-110Q110 80 180 0z" fill="#ffb01f"/><path d="M190 0h20q40 90 60 160 10 50-10 80-30-30-60-30t-60 30q-20-30-10-80 20-70 60-160z" fill="#fff3a8"/></svg>';
  document.body.append(f,b);NG.fx(f,[{opacity:0},{opacity:.75,offset:.15},{opacity:.3,offset:.4},{opacity:.55,offset:.55},{opacity:0}],900);
  NG.fx(b.firstChild,[{transform:"scale(.2,.05)",opacity:1},{transform:"scale(1,1)",opacity:1,offset:.25},{transform:"scale(.94,.92)",opacity:1,offset:.45},{transform:"scale(1.04,1.05)",opacity:1,offset:.65},{transform:"scale(1.1,.9)",opacity:0}],1000);
  setTimeout(()=>{f.remove();b.remove()},980);NG.fx($("dragon").firstChild,[{transform:"scale(1)"},{transform:"scale(1.18)",offset:.25},{transform:"scale(1.12)",offset:.7},{transform:"none"}],1000);NG.fx($("cards"),[{transform:"translateX(-9px)"},{transform:"translateX(9px)"},{transform:"translateX(-6px)"},{transform:"none"}],420);
}
const later_=(f,ms)=>setTimeout(f,ms);

/* ---------- Une manche : chacun son tour, une carte à la fois ---------- */
const over=()=>T.some(t=>t.n.length>=SEVEN&&t.st==="in")||T.every(t=>t.st!=="in");
async function round(){
  const id=++run;round_++;$("info").textContent=`Manche ${round_}`;$("picks").classList.add("hide");
  T=P.map(p=>({p,n:[],plus:[],x2:false,para:false,st:"in"}));show("play");
  let k=first;
  while(id===run&&!over()){
    const t=T[k];
    if(t.st==="in"){
      draw(k);const none=!t.n.length&&!t.plus.length&&!t.x2;buttons(true,t);
      say(none?`À toi, ${t.p}`:NG.opt("orage.risk",0)?`Risque de réveil : ${Math.round(risk(t)*100)} %`:"Encore un trésor, ou tu te mets à l’abri ?");
      const go=await ask();if(id!==run)return;
      if(go){await flip(k,id);if(id!==run)return}
      else{t.st="safe";stats[t.p]=NG.tally(stats[t.p],{abri:1});NG.beep(600,.15);NG.tap(12);draw(k);buttons(false);say(`${t.p} met ${worth(t)} points à l’abri.`);await wait(1000);if(id!==run)return}
    }
    k=(k+1)%P.length;
  }
  if(id===run)results();
}
function results(){
  const won={};T.forEach(t=>{won[t.p]=worth(t);total[t.p]+=won[t.p];stats[t.p]=NG.tally(stats[t.p],{m:1,"^manche":won[t.p]});t.n.forEach(n=>used.push({n}));t.plus.forEach(plus=>used.push({plus}));if(t.x2)used.push({x2:1});if(t.para)used.push({s:"para"})});
  document.documentElement.style.setProperty("--k",0);first=(first+1)%P.length;
  const r=P.slice().sort((a,b)=>total[b]-total[a]),best=total[r[0]];
  if(best>=GOAL()&&(r.length<2||total[r[1]]<best))return finish(r);
  $("stitle").textContent=best>=GOAL()?"Égalité en tête : encore une manche !":T.every(t=>t.st==="hit")?"Tout le monde est grillé":"Le butin du jour";
  $("srank").innerHTML=r.map(p=>`<div class="rw ${total[p]===best&&best?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${won[p]?`+${won[p]} cette manche`:"Grillé, rien cette manche"}</small></span><span class="v">${total[p]} pt${total[p]>1?"s":""}</span></div>`).join("");show("score");
}
function finish(r){
  NG.saveGame("orage",total,stats);$("info").textContent="";const w=r[0];
  $("etitle").textContent=`${w} vide la grotte`;
  $("rank").innerHTML=r.map(p=>{const s=stats[p]||{};return `<div class="rw ${p===w?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${s.foudre?`Grillé ${s.foudre} fois`:"Jamais grillé"}, meilleure manche ${s["^manche"]||0}</small></span><span class="v">${total[p]} pts</span></div>`}).join("");
  show("end");NG.confetti(["#ffbe2e","#fff3c4","#2fb866","#f03e54"]);
}
function newGame(){total=Object.fromEntries(P.map(p=>[p,0]));stats={};deck=pack();used=[];round_=0;first=Math.floor(Math.random()*P.length);round()}
$("start").onclick=newGame;$("again").onclick=newGame;$("next").onclick=round;
$("menu").onclick=()=>show("setup");
NG.panel({
  rules:{
    but:"Voler le plus de trésors sans réveiller le dragon.",
    pas:[
      ["","Le téléphone reste au centre. À ton tour, vole un trésor ou mets tes points à l’abri."],
      ["","Si tu voles un numéro que tu as déjà, le dragon se réveille et tu perds tout pour cette manche."]
    ],
    plus:[
      ["Les numéros","Plus un numéro est grand, plus il est fréquent : le 12 y est douze fois, le 1 une seule."],
      ["Sept numéros différents","15 points de plus, et la manche s’arrête."],
      ["Les cartes spéciales","• Berceuse : te sauve d’un doublon.\n• Passage secret : un joueur s’arrête avec ses points.\n• Avalanche : un joueur vole trois trésors d’affilée.\n• Les coffres ajoutent des points, le miroir double tes trésors."]
    ]
  },
  options:[{id:"orage.goal",label:"Points pour gagner",def:200,choices:[[100,"100 points"],[150,"150 points"],[200,"200 points"]]},{id:"orage.risk",label:"Afficher le risque de réveil",def:0,choices:[[0,"Non"],[1,"Oui"]]}]
});
