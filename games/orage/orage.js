/* Jusqu'à l'orage : retourner des nuages et s'arrêter à temps. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","play","score","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
let P=[],T=[],deck=[],used=[],total={},stats={},first=0,run=0,round_=0,sure={};
const GOAL=()=>NG.opt("orage.goal",200),SEVEN=7,GIFT=15;
/* T : état de chacun pour la manche {p, n: numéros, plus: rayons, x2, para, st: "in"|"safe"|"frozen"|"hit"} */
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
/* part des cartes restantes qui feraient éclater l'orage */
const risk=t=>{const d=deck.length?deck:used;return d.length?d.filter(c=>t.n.includes(c.n)).length/d.length:0};

/* ---------- Dessins ---------- */
const HUE=["#eef6ff","#d9f0ff","#c4e8ff","#a9dcff","#8fd0ff","#9fd8c8","#b7e2a0","#ffe08a","#ffc46b","#ffa666","#ff8f7a","#f07fa0","#c98be0"];
const CLOUD='M24 74a17 17 0 01-3-33.500A24 24 0 0166 30a20 20 0 0114 2 16.500 16.500 0 0114 16.300A14 14 0 0190 74z';
const ICON={
  gel:'<circle cx="37" cy="37" r="33" fill="#bfeaff" stroke="#1c2b4a" stroke-width="4"/><path d="M37 14v46M17 25.500l40 23M57 25.500l-40 23M30 18l7 6 7-6M30 56l7-6 7 6" fill="none" stroke="#1c5fa8" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>',
  rafale:'<circle cx="37" cy="37" r="33" fill="#d8f5e3" stroke="#1c2b4a" stroke-width="4"/><path d="M14 30h28q9 0 9-7t-7-7-6 6M12 40h42q8 0 8 7t-7 7-6-5M18 50h16" fill="none" stroke="#12805a" stroke-width="5" stroke-linecap="round"/>',
  para:'<circle cx="37" cy="37" r="33" fill="#ffd9e2" stroke="#1c2b4a" stroke-width="4"/><path d="M13 37a24 24 0 0148 0q-6-6-12 0-6-6-12 0-6-6-12 0-6-6-12 0z" fill="#e8364f" stroke="#1c2b4a" stroke-width="3.500" stroke-linejoin="round"/><path d="M37 37v17q0 6 6 6t6-5" fill="none" stroke="#1c2b4a" stroke-width="4.500" stroke-linecap="round"/>'
};
const NAME={gel:"Coup de gel",rafale:"Rafale",para:"Parapluie"};
function face(c,cls){
  if(c.n!==undefined)return `<div class="cd ${cls||""}" role="img" aria-label="Nuage ${c.n}"><svg viewBox="0 0 112 88" aria-hidden="true"><path d="${CLOUD}" transform="translate(0 4)" fill="rgba(28,43,74,.35)"/><path d="${CLOUD}" fill="${HUE[c.n]}" stroke="#1c2b4a" stroke-width="4.500" stroke-linejoin="round"/></svg><b>${c.n}</b></div>`;
  if(c.s)return `<div class="cd sp ${cls||""}" role="img" aria-label="${NAME[c.s]}"><svg viewBox="0 0 74 74" aria-hidden="true">${ICON[c.s]}</svg></div>`;
  return `<div class="cd sun ${cls||""}" role="img" aria-label="Soleil ${c.x2?"fois deux":"plus "+c.plus}"><svg viewBox="0 0 74 74" aria-hidden="true"><path d="M37 0l7 13 14-6 0 15 15 1-8 13 8 13-15 1 0 15-14-6-7 14-7-14-14 6 0-15-15-1 8-13-8-13 15-1 0-15 14 6z" fill="#ffcf33" stroke="#1c2b4a" stroke-width="3.500" stroke-linejoin="round"/></svg><b>${c.x2?"×2":"+"+c.plus}</b></div>`;
}
const LABEL={safe:"à l’abri",frozen:"gelé",hit:"foudroyé"};
function draw(k,extra){
  const t=T[k];document.documentElement.style.setProperty("--k",t.st==="hit"?1:Math.min(1,risk(t)*1.9).toFixed(2));
  $("team").innerHTML=T.map((x,i)=>`<div class="pl ${i===k?"on":""} ${x.st==="in"?"":"out"}">${NG.avatar(x.p)}<span>${esc(x.p)}</span><b>${total[x.p]}${x.st==="in"?worth(x)?` +${worth(x)}`:"":""}</b>${x.st==="in"?"":`<i>${LABEL[x.st]}${x.st==="hit"?"":" +"+worth(x)}</i>`}</div>`).join("");
  const on=$("team").children[k];if(on&&$("team").scrollWidth>$("team").clientWidth)$("team").scrollTo({left:on.offsetLeft-60,behavior:"smooth"});
  $("who").innerHTML=NG.avatar(t.p)+`<span>${esc(t.p)}</span>`;$("tot").innerHTML=`${worth(t)} <small>pt${worth(t)>1?"s":""}</small>`;
  const all=[...t.n.map(n=>({n})),...t.plus.map(plus=>({plus})),...(t.x2?[{x2:1}]:[]),...(t.para?[{s:"para"}]:[])];
  $("cards").classList.toggle("many",all.length+(extra?1:0)>8);
  $("cards").innerHTML=(all.map(c=>face(c,extra&&extra.twin===c.n&&c.n!==undefined?"twin":"")).join("")+(extra&&extra.c?face(extra.c,"last"):""))||'<p class="empty">Ciel dégagé, pour l’instant</p>';
}
const say=t=>{$("say").textContent=t};
function buttons(on,t){
  $("acts").classList.toggle("hide",!on);if(!on)return;
  $("stop").classList.toggle("hide",!t.n.length&&!t.plus.length&&!t.x2);
  $("stop").textContent=`À l’abri avec ${worth(t)}`;$("more").textContent=t.n.length||t.plus.length||t.x2?"Encore !":"Lever les yeux";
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
/* Retourne une carte pour le joueur k. later : cartes à résoudre après une rafale. Renvoie faux si la manche doit s'arrêter là pour lui. */
async function flip(k,id,later){
  const t=T[k],c=pull();buttons(false);
  if(c.n!==undefined){
    if(t.n.includes(c.n)){
      draw(k,{c,twin:c.n});drop();
      if(t.para){t.para=false;used.push(c,{s:"para"});say(`Un deuxième ${c.n} ! Le parapluie te sauve.`);NG.beep(520,.2);NG.tap(30);await wait(1700);if(id!==run)return false;draw(k);return true}
      storm();t.st="hit";used.push(c);stats[t.p]=NG.tally(stats[t.p],{foudre:1});say(`Un deuxième ${c.n} : l’orage éclate !`);
      await wait(700);if(id!==run)return false;draw(k,{c,twin:c.n});await wait(1700);return false;
    }
    t.n.push(c.n);draw(k,null);NG.fx($("cards").children[t.n.length-1],[{transform:"translateY(-120px) rotate(-14deg) scale(1.3)",opacity:0},{transform:"translateY(6px)",opacity:1,offset:.75},{transform:"none"}],380);
    NG.beep(300+c.n*35,.12);NG.tap(10);say(t.n.length===SEVEN-1?"Plus qu’un nuage différent pour l’arc-en-ciel !":risk(t)>.35?"Ça gronde…":"");
    if(t.n.length>=SEVEN){stats[t.p]=NG.tally(stats[t.p],{arc:1});say(`Sept nuages différents : ${GIFT} points de plus, la manche s’arrête !`);NG.confetti(["#ff6b6b","#ffcf33","#5fd38d","#4aa8ff","#b07cff"]);NG.beep(880,.3);await wait(2400);return false}
    await wait(520);return id===run;
  }
  if(c.plus||c.x2){if(c.plus)t.plus.push(c.plus);else t.x2=true;draw(k);NG.beep(700,.15);say(c.x2?"Plein soleil : tes nuages comptent double !":`Un rayon de soleil : ${c.plus} points de plus.`);await wait(900);return id===run}
  draw(k,{c});drop();NG.beep(420,.2);
  if(later&&c.s!=="para"){later.push(c.s);used.push(c);say(`${NAME[c.s]}, après la rafale.`);await wait(1100);return id===run}
  return special(k,c.s,id,c);
}
async function special(k,s,id,c){
  if(s==="para"){
    if(!T[k].para){T[k].para=true;say("Un parapluie ! Il te sauvera d’un doublon.");await wait(1200);if(id===run)draw(k);return id===run}
    say("Tu as déjà un parapluie.");await wait(900);if(id!==run)return false;
    const free=x=>!x.para,i=T.some((x,j)=>j!==k&&x.st==="in"&&!x.para)?await target(k,"Un deuxième parapluie : à qui le donnes-tu ?",free):-1;
    if(id!==run)return false;
    if(i>=0){T[i].para=true;say(`${T[i].p} s’abrite sous ton parapluie.`)}else{used.push(c);say("Plus personne à protéger.")}
    await wait(1100);if(id===run)draw(k);return id===run;
  }
  if(c)used.push(c);
  if(s==="gel"){
    const i=await target(k,"Coup de gel : qui s’arrête là, avec ses points ?");if(id!==run)return false;if(i<0)return true;
    T[i].st="frozen";NG.beep(1300,.3);say(i===k?"Gelé ! Tes points sont à l’abri.":`${T[i].p} est gelé, avec ${worth(T[i])} points.`);draw(k);await wait(1500);return id===run&&i!==k;
  }
  const i=await target(k,"Rafale : qui retourne trois cartes d’affilée ?");if(id!==run)return false;if(i<0)return true;
  const later=[];draw(i);say(`Rafale sur ${T[i].p} !`);await wait(1000);
  for(let q=0;q<3&&id===run&&T[i].st==="in"&&T[i].n.length<SEVEN;q++)if(!await flip(i,id,later))break;
  if(id!==run)return false;
  if(T[i].st==="in"&&T[i].n.length<SEVEN)for(const x of later){draw(i);if(!await special(i,x,id)||T[i].st!=="in")break}
  if(id!==run)return false;
  if(i!==k&&T[k].st==="in"&&!over()){draw(k);say("");await wait(400)}
  return id===run&&T[k].st==="in"&&!over();
}
function storm(){
  NG.beep(70,.7);later_(()=>NG.beep(50,.8),160);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate([200,80,300]);if(NG.calm())return;
  const f=document.createElement("div");f.className="flash";const b=document.createElement("div");b.innerHTML='<svg class="bolt" viewBox="0 0 120 400" aria-hidden="true"><path d="M70 0L18 190h38L30 400l74-250H64L96 0z" fill="#ffe14d" stroke="#1c2b4a" stroke-width="7" stroke-linejoin="round"/></svg>';
  document.body.append(f,b);NG.fx(f,[{opacity:0},{opacity:.7,offset:.12},{opacity:.1,offset:.3},{opacity:.45,offset:.42},{opacity:0}],600);NG.fx(b.firstChild,[{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.7},{opacity:0}],750);
  setTimeout(()=>{f.remove();b.remove()},740);NG.fx($("cards"),[{transform:"translateX(-9px)"},{transform:"translateX(9px)"},{transform:"translateX(-6px)"},{transform:"none"}],420);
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
      say(none?`À toi, ${t.p}`:NG.opt("orage.risk",0)?`Risque d’orage : ${Math.round(risk(t)*100)} %`:"Encore un nuage, ou tu te mets à l’abri ?");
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
  $("stitle").textContent=best>=GOAL()?"Égalité en tête : encore une manche !":T.every(t=>t.st==="hit")?"Tout le monde est trempé":"Après l’averse";
  $("srank").innerHTML=r.map(p=>`<div class="rw ${total[p]===best&&best?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${won[p]?`+${won[p]} cette manche`:"Foudroyé, rien cette manche"}</small></span><span class="v">${total[p]} pt${total[p]>1?"s":""}</span></div>`).join("");show("score");
}
function finish(r){
  NG.saveGame("orage",total,stats);$("info").textContent="";const w=r[0];
  $("etitle").textContent=`${w} passe entre les gouttes`;
  $("rank").innerHTML=r.map(p=>{const s=stats[p]||{};return `<div class="rw ${p===w?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${s.foudre?`Foudroyé ${s.foudre} fois`:"Jamais foudroyé"}, meilleure manche ${s["^manche"]||0}</small></span><span class="v">${total[p]} pts</span></div>`}).join("");
  show("end");NG.confetti(["#ffcf33","#fff","#4aa8ff","#ff6b6b"]);
}
function newGame(){total=Object.fromEntries(P.map(p=>[p,0]));stats={};deck=pack();used=[];round_=0;first=Math.floor(Math.random()*P.length);round()}
$("start").onclick=newGame;$("again").onclick=newGame;$("next").onclick=round;
$("menu").onclick=()=>show("setup");
NG.panel({
  rules:"Le téléphone reste au centre. À ton tour, retourne un nuage ou mets tes points à l’abri. Si tu retournes un numéro que tu as déjà, l’orage éclate et tu perds tout pour cette manche. Plus un numéro est grand, plus il est fréquent : le 12 y est douze fois, le 1 une seule.\nSept numéros différents : 15 points de plus, et la manche s’arrête. Parapluie : te sauve d’un doublon. Coup de gel : un joueur s’arrête avec ses points. Rafale : un joueur retourne trois cartes d’affilée. Les soleils ajoutent des points, ou doublent tes nuages.",
  options:[{id:"orage.goal",label:"Points pour gagner",def:200,choices:[[100,"100 points"],[150,"150 points"],[200,"200 points"]]},{id:"orage.risk",label:"Afficher le risque d’orage",def:0,choices:[[0,"Non"],[1,"Oui"]]}]
});
