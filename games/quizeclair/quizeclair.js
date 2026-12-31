/* Le Quiz éclair : tout le monde répond en même temps. Le serveur arbitre tout (server/src/jeux/quizeclair.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
const ASK=15000,BLUR=3000;
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,beeped=0,timers=[],kind="flou";
const face=i=>NG.avatar(P[i],i),plural=(n,a)=>`${n} ${Math.abs(n)>1?a+"s":a}`,later=(f,ms)=>timers.push(setTimeout(f,Math.max(0,ms)));
const send=m=>{NG.tap(10);room.send(Object.assign({n:g.no},m))};
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1").replace(/« /g,"«\u00a0"),signed=n=>n>0?"+"+n:n<0?"−"+-n:"0",num=n=>n<0?"−"+-n:""+n;
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const ICON=["🌍","🏛️","🎬","🎵","⚽","🔬","🐘","🍽️","💻","📚","🎮","📖","🇫🇷"];
const KIND={flou:["Brouiller","Réponses illisibles pendant 3 secondes"],melange:["Mélanger","Ses réponses changent de place"]};
/* Une étoile d'explosion, légèrement irrégulière */
const STAR=`<svg class="star" viewBox="0 0 122 100" preserveAspectRatio="none" aria-hidden="true">${[["#111",0,1],["#ff5a6e",-2,.96],["#ffd21f",-2,.82]].map(([c,d,k])=>`<polygon fill="${c}" points="${Array.from({length:32},(_,i)=>{const a=i*Math.PI/16,r=(i%2?.78:[1,.93,.98,.9][i/2%4])*k;return `${(61+d*.6+58*r*Math.cos(a)).toFixed(1)},${(50+d*.6+47*r*Math.sin(a)).toFixed(1)}`}).join(" ")}"/>`).join("")}</svg>`;

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.no].join(),fresh=id!==seen;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];$("sab").classList.add("hide");beeped=0}
  endAt=Date.now()+g.left;clearInterval(clock);
  $("pause").classList.toggle("hide",!g.paused);
  document.querySelectorAll(".step").forEach(e=>{e.textContent=`Question ${g.no+1} sur ${g.n}`+(g.phase==="ask"?` · ${g.name}`:"")});
  ({bet,ask,show:reveal,end})[g.phase](fresh);
  tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,200);
  if(!$("sab").classList.contains("hide"))picker();
}
function tick(){
  const i=$("info");if(!g||g.phase==="end"||g.phase==="show"){i.textContent="";if(g&&g.phase==="show")nextLabel();return}
  const ms=Math.max(0,endAt-Date.now()),n=Math.ceil(ms/1000),late=n<=5;NG.text(i,n);i.classList.toggle("late",late);
  if(g.phase==="ask"){const b=$("abar");b.style.transform=`scaleX(${Math.min(1,ms/ASK)})`;b.classList.toggle("late",late);if(late&&n&&beeped!==n&&g.mine===null){beeped=n;NG.beep(520,.07)}}
}
const present=()=>s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]);
const count=()=>{const on=present();return `${on.filter(i=>g.done[i]).length} sur ${on.length}`};

/* ---------- Mise et sabotage ---------- */
function bet(fresh){
  put($("btheme"),`${STAR}${NG.icon(ICON[g.theme])}<b>${esc(g.name)}</b>`);
  $("blast").classList.toggle("hide",!g.last);
  const k=g.last?2:1,on=g.bet!==null,b=$("bsab");
  put($("dbl"),`Double<small>Juste : ×2<br>Sinon : −${50*k}</small>`);put($("one"),"Normal<small>Sinon : 0</small>");
  [$("dbl"),$("one")].forEach(x=>{x.disabled=on;x.classList.toggle("kept",g.bet===+x.dataset.v)});
  b.classList.toggle("on",!!g.sab);b.disabled=!g.sabs;
  put(b,g.sab?`${KIND[g.sab.k][0]} ${esc(P[g.sab.to])} : c’est prévu (changer)`:g.sabs?`Saboter quelqu’un (reste ${g.sabs})`:"Plus de sabotage");
  $("bnote").textContent=nb(on?`Mise enregistrée. ${count()} ont misé.`:"Mise secrète jusqu’au résultat.");
  if(fresh&&!s.fresh){NG.fx($("btheme"),[{transform:"scale(.3) rotate(-14deg)",opacity:0},{transform:"scale(1.07) rotate(2deg)",opacity:1,offset:.7},{transform:"none"}],480);NG.beep(g.last?330:440,.12)}
  show("bet");
}
$("bbtns").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled)send({t:"bet",v:+b.dataset.v})};
function picker(){
  if(g.phase!=="bet"){$("sab").classList.add("hide");return}
  put($("skind"),Object.keys(KIND).map(k=>`<button type="button" role="radio" aria-checked="${k===kind}" data-k="${k}">${KIND[k][0]}<small>${KIND[k][1]}</small></button>`).join(""));
  put($("swho"),P.map((p,i)=>{if(i===s.me||g.gone[i])return"";const t=g.taken.includes(i);return `<button type="button" data-v="${i}" ${t||s.players[i].off?"disabled":""}>${face(i)}<span>${esc(p)}<small>${t?"déjà visé":s.players[i].off?"absent":plural(g.score[i],"pt").replace("-","−")}</small></span></button>`}).join(""));
  $("sclose").textContent=g.sab?"Ne plus saboter":"Fermer";
}
$("bsab").onclick=()=>{if(g.sab)kind=g.sab.k;picker();$("sab").classList.remove("hide")};
$("skind").onclick=e=>{const b=e.target.closest("button");if(b){kind=b.dataset.k;NG.tap(6);picker()}};
$("swho").onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled)return;send({t:"sab",to:+b.dataset.v,k:kind});$("sab").classList.add("hide")};
$("sclose").onclick=()=>{if(g&&g.sab)send({t:"sab",to:null});$("sab").classList.add("hide")};
$("sab").addEventListener("click",e=>{if(e.target===$("sab"))$("sab").classList.add("hide")});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("sab").classList.add("hide")});

/* ---------- Question ---------- */
const btns=()=>Array.from($("alist").children);
let fog=false;
/* Place des réponses : par la propriété order, sans toucher aux boutons, pour ne pas perdre un appui en cours */
function place(order,anim){
  const l=btns(),old=l.map(b=>[b.offsetLeft,b.offsetTop]);
  l.forEach((b,k)=>{b.style.order=order.indexOf(k)});
  if(anim)l.forEach((b,k)=>NG.fx(b,[{transform:`translate(${old[k][0]-b.offsetLeft}px,${old[k][1]-b.offsetTop}px)`},{transform:"none"}],380,"cubic-bezier(.3,1.2,.5,1)"));
}
function ask(fresh){
  if(fresh){
    const past=ASK-g.left,h=g.hit;
    $("aq").textContent=nb(g.q);
    $("alist").innerHTML=g.list.map((a,k)=>`<button type="button" class="c${g.mix.indexOf(k)}" data-v="${k}"></button>`).join("");
    place(g.mix);
    $("ahit").classList.toggle("hide",!h);if(h)$("ahit").textContent=nb(`${P[h.by]} ${h.k==="flou"?"brouille":"mélange"} tes réponses !`);
    fog=!!h&&h.k==="flou"&&past<BLUR;
    if(fog)later(()=>{fog=false;paint();NG.beep(700,.08)},BLUR-past);
    if(h&&h.k==="melange"){let o=g.mix;[1000,2200,3400,4600,5800].filter(t=>t>past).forEach(t=>later(()=>{if(g.mine!==null)return;o=turn(o);place(o,true);NG.beep(300,.05)},t-past))}
    if(!s.fresh)NG.beep(h?220:660,h?.3:.1);if(h)NG.tap(60);
  }
  paint();
  $("anote").textContent=g.mine===null?"":`Réponse envoyée. ${count()} ont répondu.`;
  show("ask");
}
/* Un cran de décalage, dans un sens au hasard, ou deux paires échangées : chaque réponse bouge à coup sûr */
const turn=o=>[[1,2,3,0],[3,0,1,2],[1,0,3,2],[2,3,0,1]][Math.random()*4|0].map(k=>o[k]);
function paint(){
  btns().forEach((b,k)=>{const t=fog?"▒▒▒▒▒▒▒▒":nb(g.list[k]);if(b.textContent!==t)b.textContent=t;b.classList.toggle("fog",fog);if(fog)b.setAttribute("aria-label","Réponse brouillée");else b.removeAttribute("aria-label");
    b.disabled=fog||g.mine!==null;b.classList.toggle("mine",g.mine===k)});
}
$("alist").onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled||g.mine!==null)return;g.mine=+b.dataset.v;paint();send({t:"ans",v:g.mine})};

/* ---------- Bonne réponse et classement ---------- */
const order=()=>P.map((_,i)=>i).sort((a,b)=>g.score[b]-g.score[a]);
function nextLabel(){const b=$("snext"),me=g.done[s.me],n=Math.max(0,Math.ceil((endAt-Date.now())/1000));b.disabled=me;NG.text(b,me?`On attend (${count()})`:`${g.last?"Voir le podium":"Suite"} (${n})`)}
function reveal(fresh){
  nextLabel();
  if(!fresh)return;
  const me=s.me,v=g.gain[me],none=g.ans[me]===null;
  $("sgain").innerHTML=v>0?`<span>+${v}</span>`:v<0?`<span class="ko">−${-v}</span>`:`<span class="nil">${none?"Trop tard":"Raté"}</span>`;
  $("sq").textContent=nb(g.q);$("sgood").textContent=nb(g.list[g.good]);
  $("srank").innerHTML=order().map(i=>{
    const a=g.ans[i],ok=a===g.good,h=g.hits[i],how=[g.gone[i]?"a quitté la partie":a===null?"pas de réponse":`<span class="${ok?"ok":"ko"}">${ok?"✓":"✗"} ${esc(nb(g.list[a]))}</span>`];
    if(g.bets[i]===2)how.push("double");if(h)how.push(`${h.k==="flou"?"brouillé":"mélangé"} par ${esc(P[h.by])}`);
    return `<div class="rw ${i===me?"me":""} ${g.gone[i]?"out":""}">${face(i)}<span class="n">${esc(P[i])}<small>${how.join(", ")}</small></span><span class="v">${num(g.score[i])}<small class="${g.gain[i]<0?"ko":"ok"}">${g.gain[i]?signed(g.gain[i]):"&nbsp;"}</small></span></div>`}).join("");
  show("show");
  if(s.fresh)return;
  NG.fx($("sgain").firstChild,[{transform:"scale(.2) rotate(20deg)",opacity:0},{transform:"scale(1.18) rotate(-6deg)",opacity:1,offset:.65},{transform:"rotate(-3deg)"}],460);
  if(v>0){NG.beep(880,.12);later(()=>NG.beep(1175,.18),110);NG.tap(30)}else NG.beep(196,.3);
}
$("snext").onclick=()=>send({t:"next"});

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host;
  $("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  const o=order(),top=g.score[o[0]],win=o.filter(i=>g.score[i]===top);
  $("etitle").textContent=nb(win.length===P.length?"Égalité parfaite !":win.length>1?`Égalité : ${win.map(i=>P[i]).join(" et ")} !`:win[0]===s.me?"Tu gagnes !":`${P[win[0]]} gagne !`);
  $("erank").innerHTML=o.map(i=>{const t=g.st[i],n=t.ok+t.ko;return `<div class="rw ${g.score[i]===top?"top":i===s.me?"me":""} ${g.gone[i]?"out":""}">${face(i)}<span class="n">${esc(P[i])}<small>${g.gone[i]?"a quitté la partie":`${plural(t.ok,"bonne")} ${t.ok>1?"réponses":"réponse"} sur ${n}${t.vite?`, la plus rapide en ${(t.vite/1000).toFixed(1).replace(".",",")} s`:""}`}</small></span><span class="v">${num(g.score[i])}</span></div>`}).join("");
  show("end");
  if(!s.fresh&&win.includes(s.me)&&win.length<P.length)NG.confetti(["#ffd21f","#ff5a6e","#2fd0e6","#8ce88a","#111"]);
  if(room.once(s.gid))NG.saveGame("quizeclair",Object.fromEntries(P.map((p,i)=>[p,g.score[i]])),Object.fromEntries(P.map((p,i)=>{
    const {ok,ko,dbl,dok,sab,th}=g.st[i],m={ok,ko,dbl,dok,sab};Object.keys(th).forEach(k=>{if(th[k][0])m["ok@"+k]=th[k][0];if(th[k][1])m["ko@"+k]=th[k][1]});return [p,m]})));
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const TIME={8:6,12:9,16:12};
room=NG.salon({
  game:"quizeclair",min:3,only:true,setup:$("setup"),show,options:()=>({n:NG.opt("quizeclair.n",12)}),
  describe:o=>`${o.n} questions, environ ${TIME[o.n]} minutes. 3 à 10 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";$("info").textContent="";["sab","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Répondre juste, et vite. Tout le monde joue en même temps, chacun sur son téléphone.",
    pas:[
      ["Mise","Le thème s’affiche d’abord : mise en secret, normal ou double."],
      ["Réponds","La question arrive, pendant 15 secondes, avec quatre réponses. Une bonne réponse rapporte 100 points tout de suite, puis de moins en moins, jusqu’à 50."]
    ],
    plus:[
      ["En double","Une bonne réponse vaut deux fois plus. Une erreur, ou pas de réponse du tout, coûte 50 points."],
      ["Tes deux sabotages","Deux par partie, à lancer avant une question : brouiller les réponses de quelqu’un pendant 3 secondes, ou les mélanger sous ses yeux. Une personne ne peut être sabotée qu’une fois par question."],
      ["La dernière question","Elle compte double."]
    ]
  },
  options:[{id:"quizeclair.n",label:"Questions",def:12,choices:[[8,"8, partie courte"],[12,"12, normale"],[16,"16, longue"]]}],
  onChange:()=>{if(room)room.sync()}
});
