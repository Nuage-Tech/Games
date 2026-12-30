/* Coupe-circuit : des câbles, une pince et des menteurs. Le serveur arbitre tout (server/src/jeux/coupecircuit.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
const SHOW=5500,BITE=1300;   /* durée de l'écran de coupe, et moment où la pince se referme */
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,beeped=0,timers=[],say={live:0,trap:false},peeked=false,open=-1;
const face=i=>NG.avatar(P[i],i),plural=(n,a)=>`${n} ${n>1?a+"s":a}`,later=(f,ms)=>timers.push(setTimeout(f,Math.max(0,ms)));
const send=m=>{NG.tap(10);room.send(Object.assign({r:g.round,c:g.cuts},m))};
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const NAME=["Inerte","Actif","Piégé"],CLS=["dead","live","trap"];
/* Même ordre que les visages de NG.avatar : les câbles portent la couleur de leur propriétaire, sur tous les téléphones */
const GAINE=["#2f6fed","#e5484d","#12805a","#8e44ec","#d9480f","#0e7c86","#c2256b","#8a5a00"];

/* ---------- Dessins ---------- */
const SIGN=['<path d="M-7 0H7"/>','<path d="M3-11L-7 2h6l-3 9L7-3H1z" fill="currentColor"/>','<path d="M0-9L10 9H-10zM0-3v5M0 6v.1"/>'];
const sign=(k,x,y,z)=>`<g class="sg" transform="translate(${x||0} ${y||0}) scale(${z||1})" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${SIGN[k]}</g>`;
const tag=(k,t)=>`<span class="tag ${CLS[k]}"><svg viewBox="-13 -13 26 26" aria-hidden="true">${sign(k)}</svg>${t}</span>`;
/** Un câble entre deux bornes. v : null intact, 0 à 2 une fois coupé ; known : sorte connue de son propriétaire. */
function wire(i,k,v,known){
  const c=GAINE[i%8],b=k%2?7:-7,cut=v!==null&&v!==undefined,p=(d,w,col)=>`<path d="${d}" stroke="${col}" stroke-width="${w}"/>`,
    line=d=>p(d,13,"#12211c")+p(d,8,c)+p(d,2,"rgba(255,255,255,.5)");
  return `<svg class="wire ${cut?"cut "+CLS[v]:""}" viewBox="0 0 40 110" aria-hidden="true"><g fill="none" stroke-linecap="butt">${
    cut?`<g class="t">${line(`M20 12Q${20+b} 26 ${20-b/2} 40`)}</g><g class="b">${line(`M20 98Q${20-b} 86 ${20+b/2} 72`)}</g>`:line(`M20 12C${20+b*1.6} 40 ${20-b*1.6} 70 20 98`)}</g>
    ${[[12,1],[98,0]].map(([y])=>`<rect x="8" y="${y-9}" width="24" height="18" rx="4" fill="#12211c"/><circle cx="20" cy="${y}" r="5.500" fill="#d9b45a"/><path d="M16.500 ${y+2}l7-4" stroke="#12211c" stroke-width="2"/>`).join("")}
    ${cut?`<circle class="disc" cx="20" cy="56" r="15"/>${sign(v,20,56,.95)}`:known!==undefined?`<circle class="disc ${CLS[known]}" cx="20" cy="56" r="15"/><g class="${CLS[known]}">${sign(known,20,56,.95)}</g>`:""}</svg>`;
}
/** L'Ampérion : un voyant par câble actif à trouver, et l'aiguille monte à chaque coupe. */
function machine(){
  const n=g.n,all=n*g.rounds,done=g.log.length,a=-100+200*done/all,boom=g.phase==="end"&&g.result==="piege",off=g.phase==="end"&&g.result==="stop";
  const w=n>6?25:n>5?29:34,x0=218-(n-1)*w/2;
  return `<svg viewBox="0 0 340 84" class="${boom?"dark":off?"calm":""}" role="img" aria-label="${plural(g.live,"câble")} ${g.live>1?"actifs coupés":"actif coupé"} sur ${n}">
    <rect x="2" y="2" width="336" height="80" rx="14" fill="#12211c"/><rect x="7" y="7" width="326" height="70" rx="10" fill="none" stroke="#3b5149" stroke-width="2"/>
    <circle cx="54" cy="42" r="31" fill="#f6f1e1"/><path d="M36 60A25 25 0 0136 24" fill="none" stroke="#1c7a55" stroke-width="6"/><path d="M36 24A25 25 0 0172 24" fill="none" stroke="#f0a400" stroke-width="6"/><path d="M72 24A25 25 0 0172 60" fill="none" stroke="#d3261a" stroke-width="6"/>
    <g style="transform:rotate(${off?-130:boom?130:a}deg);transform-origin:54px 42px;transition:transform .8s"><path d="M54 48L51 40l3-20 3 20z" fill="#12211c"/></g><circle cx="54" cy="42" r="5" fill="#12211c"/>
    ${Array.from({length:n},(_,i)=>`<circle cx="${(x0+i*w).toFixed(1)}" cy="31" r="${w*.38}" class="lamp ${i<g.live&&!boom?"on":""}"/>`).join("")}
    <text x="218" y="64" text-anchor="middle">${g.phase==="end"||g.cuts===n?`${g.live} SUR ${n}`:`TOUR ${g.round+1}, ${n-g.cuts>1?`ENCORE ${n-g.cuts} COUPES`:"DERNIÈRE COUPE"}`}</text></svg>`;
}
const drawMachine=()=>document.querySelectorAll(".machine").forEach(m=>put(m,machine()));

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.round,st.g.cuts].join(),fresh=id!==seen;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];beeped=0;["box","own"].forEach(i=>$(i).classList.add("hide"));open=-1;
    if(g.phase!=="show")$("snip").classList.add("hide");
    if(g.phase==="look"){say={live:0,trap:false};peeked=s.fresh&&!!g.said;$("book").classList.add("hide")}}
  endAt=Date.now()+g.left;clearInterval(clock);
  $("pause").classList.toggle("hide",!g.paused);
  ({role,look,cut,show:reveal,end})[g.phase](fresh);
  tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,250);
  if(open>=0)box();
  if(!$("book").classList.contains("hide"))book();
}
function tick(){
  const i=$("info");if(!g||g.phase==="end"||g.phase==="show"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000)),late=n<=10,mine=g.phase==="cut"?g.who===s.me:!g.done[s.me];
  i.textContent=`${n/60|0}:${String(n%60).padStart(2,"0")}`;i.classList.toggle("late",late);
  if(late&&n&&mine&&beeped!==n){beeped=n;NG.beep(n%2?420:500,.06)}
}
const present=()=>s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]);
const waiting=()=>{const on=present();return `On attend les autres (${on.filter(i=>g.done[i]).length} sur ${on.length})`};
const spies=()=>{const [a,b]=g.range;return a===b?plural(a,"saboteur"):`${a} ou ${b} saboteurs`};
const camp=v=>v?"Saboteur":"Technicien";

/* ---------- Secrets : visibles seulement pendant l'appui ---------- */
const inside=()=>{const [z,a,t]=g.mine,l=[...Array(a).fill(1),...Array(t).fill(2),...Array(z).fill(0)];
  return `<span class="wires own">${l.map((v,k)=>wire(s.me,k,null,v)).join("")}</span><b>${l.length?`${a?plural(a,"actif"):"Aucun actif"}${t?" et le câble piégé !":""}`:"Plus aucun câble"}</b><small>Ton camp : ${camp(g.sab).toLowerCase()}</small>`};
const badge=()=>`<svg class="badge" viewBox="0 0 80 80" aria-hidden="true">${g.sab?'<circle cx="40" cy="40" r="34" fill="#d3261a"/><path d="M22 34q9-7 16 2-8 7-16-2zM58 34q-9-7-16 2 8 7 16-2z" fill="#fff"/><path d="M24 54q16 12 32 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M14 24l20 5M66 24l-20 5" stroke="#fff" stroke-width="5" stroke-linecap="round"/>':'<circle cx="40" cy="40" r="34" fill="#f0a400"/><path d="M50 18a14 14 0 00-17 18L18 51a7 7 0 0010 10l15-15a14 14 0 0018-17l-9 8-8-2-2-8z" fill="#12211c"/>'}</svg>`;
const HOLD={
  rhold:()=>`${badge()}<b>${camp(g.sab)}</b>${g.sab?"Empêche les autres de finir : mens sur tes câbles, ou fais couper le câble piégé. Tu ne sais pas qui est avec toi.":"Coupez tous les câbles actifs, sans toucher au câble piégé. Dis la vérité, et cherche qui ment."}`,
  lhold:inside,ohold:inside
};
function peek(id,on){
  const el=$(id);el.classList.toggle("held",on);
  put(el,on?HOLD[id]():`<svg class="eye" viewBox="0 0 48 32" aria-hidden="true"><path d="M3 16Q24-9 45 16 24 41 3 16z" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="24" cy="16" r="6" fill="currentColor"/></svg>Maintiens pour voir ${id==="rhold"?"ton camp":"tes câbles"}, sans rien montrer aux autres`);
  if(on&&id!=="ohold"&&!peeked){peeked=true;if(g.phase==="look")form();else ready()}
}
Object.keys(HOLD).forEach(id=>{
  const el=$(id),f=on=>{if(g)peek(id,on)};
  el.addEventListener("pointerdown",e=>{if(e.button)return;try{el.setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}f(true)});
  ["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>el.addEventListener(t,()=>f(false)));
  el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)f(true)}});el.addEventListener("keyup",()=>f(false));
  el.addEventListener("contextmenu",e=>e.preventDefault());
});

/* ---------- Camp ---------- */
function ready(){const b=$("rready"),me=g.done[s.me];b.disabled=me||!peeked;b.textContent=me?waiting():peeked?"C’est vu":"Regarde d’abord ton camp"}
function role(fresh){
  if(fresh){peeked=false;peek("rhold",false);
    $("rnote").textContent=nb(`Une machine s’emballe dans le laboratoire. Il y a ${spies()} parmi vous.`);
    put($("rkey"),`<li>${tag(1,"Actif")}<span>${g.n} en tout. Coupez-les tous pour arrêter la machine.</span></li><li>${tag(0,"Inerte")}<span>Rien ne se passe, mais une coupe est perdue.</span></li><li>${tag(2,"Piégé")}<span>Un seul. S’il est coupé, les saboteurs gagnent.</span></li>`)}
  ready();show("role");
}
$("rready").onclick=()=>send({t:"ready"});

/* ---------- Ses câbles et l'annonce ---------- */
const cap=()=>Math.min(g.hand,g.n-g.live);
function look(fresh){
  if(fresh){peek("lhold",false);$("ltitle").innerHTML=`Tour ${g.round+1} sur ${g.rounds} <small>${g.round?"Tout a été rebranché : ":""}${g.hand} câbles chacun, ${plural(g.n-g.live,"actif")} à trouver</small>`;if(!s.fresh&&g.round)NG.beep(330,.15)}
  form();show("look");
}
function form(){
  const d=g.said,v=d||say,max=cap();
  $("lnum").textContent=v.live;$("lword").textContent=v.live>1?"câbles actifs":"câble actif";
  $("less").disabled=!!d||!peeked||!v.live;$("more").disabled=!!d||!peeked||v.live>=max||v.live+v.trap>=g.hand;
  const t=$("ltrap");t.disabled=!!d||!peeked||(!v.trap&&v.live>=g.hand);t.setAttribute("aria-checked",v.trap);put(t,`${tag(2,"J’ai le câble piégé")}<i>${v.trap?"Oui":"Non"}</i>`);
  $("lgo").disabled=!!d||!peeked;$("lgo").textContent=d?"Annoncé":"Annoncer";
  $("lnote").textContent=nb(d?waiting()+". Les annonces s’afficheront toutes ensemble.":peeked?"Tu peux mentir. Tes câbles seront ensuite mélangés : tu ne sauras plus lequel est lequel.":"Regarde d’abord tes câbles.");
}
$("less").onclick=()=>{say.live--;NG.tap(6);form()};$("more").onclick=()=>{say.live++;NG.tap(6);form()};$("ltrap").onclick=()=>{say.trap=!say.trap;NG.tap(6);form()};
$("lgo").onclick=()=>send({t:"say",live:say.live,trap:say.trap});

/* ---------- La pince ---------- */
const said=c=>!c?'<span class="mute">n’a rien annoncé</span>':`<span class="says">${c.live?plural(c.live,"actif"):"0 actif"}</span>${c.trap?' <span class="says bad">+ piégé</span>':""}`;
const canCut=i=>g.phase==="cut"&&g.who===s.me&&i!==s.me&&g.boxes[i].some(v=>v===null);
function cut(fresh){
  const me=g.who===s.me;drawMachine();
  put($("ctitle"),me?"À toi de couper !":`${esc(P[g.who])} tient la pince`);
  $("cnote").textContent=nb(g.aim?`${me?"Tu vises":P[g.who]+" vise"} un câble ${g.aim.to===s.me?"à toi":"chez "+P[g.aim.to]}.`:me?"Choisis quelqu’un, puis un de ses câbles.":"Discutez : qui a dit la vérité ?");
  put($("desk"),P.map((p,i)=>`<button type="button" data-i="${i}" class="${i===s.me?"me ":""}${g.gone[i]||s.players[i].off?"away ":""}${g.who===i?"has ":""}${g.aim&&g.aim.to===i?"aimed ":""}${canCut(i)?"can":""}"><span class="who">${face(i)}<span class="nm">${i===s.me?"Toi":esc(p)}<small>${g.gone[i]?"a quitté, ":""}${said(g.claim[i])}</small></span></span><span class="wires">${g.boxes[i].map((v,k)=>`<i class="${g.aim&&g.aim.to===i&&g.aim.k===k?"aim":""}">${wire(i,k,v)}</i>`).join("")}</span></button>`).join(""));
  $("desk").dataset.n=g.n;show("cut");
  if(fresh&&me&&!s.fresh){NG.beep(780,.12);NG.tap(60)}
}
$("desk").onclick=e=>{const b=e.target.closest("[data-i]");if(!b)return;open=+b.dataset.i;box();$("box").classList.remove("hide");$("box").firstElementChild.scrollTop=0};
$("cmine").onclick=()=>{peek("ohold",false);$("own").classList.remove("hide")};$("oclose").onclick=()=>$("own").classList.add("hide");
/** Ce qu'une personne a annoncé, et ce qu'on a trouvé chez elle, tour par tour. */
const found=(i,r)=>{const l=g.log.filter(x=>x.r===r&&x.to===i);return l.length?l.map(x=>tag(x.v,NAME[x.v])).join(""):'<span class="mute">rien de coupé</span>'};
const claims=()=>g.claim&&g.phase!=="end"?[...g.past,g.claim]:g.past;
function box(){
  const i=open,can=canCut(i),a=can&&g.aim&&g.aim.to===i?g.aim.k:-1;
  put($("btitle"),i===s.me?"Tes câbles, vus par les autres":`Chez ${esc(P[i])}`);put($("bsaid"),`${i===s.me?"Tu as annoncé":"Annonce"} : ${said(g.claim[i])}`);
  put($("bwires"),g.boxes[i].map((v,k)=>`<button type="button" data-k="${k}" class="${a===k?"aim":""}" ${can&&v===null?"":"disabled"} aria-label="Câble ${k+1}${v===null?"":", "+NAME[v].toLowerCase()}" ${can?`aria-pressed="${a===k}"`:""}>${wire(i,k,v)}</button>`).join(""));
  put($("bpast"),claims().map((c,r)=>`<div class="line"><b>Tour ${r+1}</b><span>${said(c[i])}</span><span class="fd">${found(i,r)}</span></div>`).join(""));
  $("bcut").classList.toggle("hide",!can);$("bcut").disabled=a<0;$("bcut").textContent=a<0?"Choisis un câble":"Couper";
}
$("bwires").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled)send({t:"aim",to:open,k:+b.dataset.k})};
$("bcut").onclick=()=>{if(g.aim)send({t:"cut",to:g.aim.to,k:g.aim.k})};
function shut(){if(g&&g.phase==="cut"&&g.who===s.me&&g.aim)send({t:"aim",to:null});open=-1;$("box").classList.add("hide")}
$("bclose").onclick=shut;

/* ---------- La coupe ---------- */
const PLIERS='<svg class="pliers" viewBox="0 0 120 120" aria-hidden="true"><g class="j1"><path d="M60 60L12 40q-8-14 4-20l50 26z" fill="#c9d3cf" stroke="#12211c" stroke-width="5" stroke-linejoin="round"/><path d="M58 56q26 8 54 40l-10 10Q76 80 54 68z" fill="#d3261a" stroke="#12211c" stroke-width="5" stroke-linejoin="round"/></g><g class="j2"><path d="M60 60L40 12Q26 4 20 16l26 50z" fill="#c9d3cf" stroke="#12211c" stroke-width="5" stroke-linejoin="round"/><path d="M56 58q8 26 40 54l10-10Q80 76 68 54z" fill="#d3261a" stroke="#12211c" stroke-width="5" stroke-linejoin="round"/></g><circle cx="59" cy="59" r="7" fill="#d9b45a" stroke="#12211c" stroke-width="4"/></svg>';
function reveal(fresh){
  if(!fresh)return;
  const l=g.last,past=SHOW-g.left,o=$("snip"),bite=()=>{
    const left=g.n-g.live,over=l.v===2||!left||(g.cuts===g.n&&g.round===g.rounds-1);
    o.className="snip "+CLS[l.v];
    o.innerHTML=nb(`<div class="stage">${wire(l.to,l.k,l.v)}${l.v?'<svg class="burst" viewBox="-50 -50 100 100" aria-hidden="true"><polygon points="'+Array.from({length:24},(_,i)=>{const a=i*Math.PI/12,r=i%2?22:[48,40,45][i/2%3];return `${(r*Math.cos(a)).toFixed(1)},${(r*Math.sin(a)).toFixed(1)}`}).join(" ")+'"/></svg>':""}</div><h2>${["Inerte…","Actif !","Piégé !"][l.v]}</h2><p>${l.v===2?"Tout le laboratoire disjoncte.":l.v?left?`Encore ${plural(left,"câble")} ${left>1?"actifs":"actif"} à trouver.`:"C’était le dernier !":"Une coupe pour rien."}</p>${over?"":`<p>${g.cuts===g.n?"Fin du tour : on rebranche tout.":`La pince passe à ${l.to===s.me?"toi":esc(P[l.to])}.`}</p>`}`);
  };
  open=-1;drawMachine();o.classList.remove("hide");show("cut");
  if(past>BITE||s.fresh){bite();return}
  o.className="snip";
  o.innerHTML=nb(`<div class="stage">${wire(l.to,l.k,null)}${PLIERS}</div><h2>${l.by===s.me?"Tu coupes":esc(P[l.by])+" coupe"} chez ${l.to===s.me?"toi":esc(P[l.to])}</h2>${l.auto?"<p>Le temps est écoulé.</p>":""}`);
  NG.beep(240,.1);later(()=>NG.beep(300,.1),450);later(()=>NG.beep(360,.1),900);
  later(()=>{bite();NG.tap(l.v?[40]:20);if(l.v===1){NG.beep(880,.14);later(()=>NG.beep(1320,.2),120)}else if(l.v){NG.beep(90,.9);NG.tap(400)}else NG.beep(170,.2)},BITE-past);
}

/* ---------- Journal ---------- */
function book(){
  $("knote").textContent=nb(`${spies()} parmi vous. Un câble piégé et ${g.n} actifs au départ.`);
  const l=claims().map((c,r)=>({c,r})).reverse();
  put($("kbody"),l.map(({c,r})=>{const at=g.n-g.log.filter(x=>x.r<r&&x.v===1).length,sum=c.reduce((a,x)=>a+(x?x.live:0),0);
    return `<h3>Tour ${r+1}</h3><p class="note sum">${plural(sum,"actif")} ${sum>1?"annoncés":"annoncé"}, ${at} en jeu</p>${P.map((p,i)=>`<div class="line">${face(i)}<span class="ln"><b>${esc(p)}</b>${said(c[i])}</span><span class="fd">${found(i,r)}</span></div>`).join("")}`}).join("")||'<p class="note">Rien pour l’instant : les annonces et les coupes s’inscriront ici.</p>');
}
document.querySelectorAll(".book").forEach(b=>b.onclick=()=>{book();$("book").classList.remove("hide");$("book").firstElementChild.scrollTop=0});
$("kclose").onclick=()=>$("book").classList.add("hide");
NG.quit($("kquit"),()=>{$("book").classList.add("hide");room.leave()});
const CLOSE={box:shut,own:$("oclose").onclick,book:$("kclose").onclick};
Object.keys(CLOSE).forEach(i=>$(i).addEventListener("click",e=>{if(e.target===$(i))CLOSE[i]()}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")Object.keys(CLOSE).forEach(i=>$(i).classList.contains("hide")||CLOSE[i]())});

/* ---------- Fin ---------- */
const WHY={stop:"Tous les câbles actifs sont coupés : la machine s’arrête.",piege:"Le câble piégé a été coupé : le laboratoire est dans le noir.",temps:"Les quatre tours sont passés : la machine a trop chauffé.",arret:"Il manque trop de monde pour continuer."};
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  drawMachine();$("book").classList.add("hide");
  const stop=g.result==="arret",tech=g.result==="stop",won=i=>!stop&&g.roles[i]!==tech;
  $("etitle").textContent=nb(stop?"La partie s’arrête là":tech?"Les techniciens gagnent !":"Les saboteurs gagnent !");
  $("etext").textContent=nb(WHY[g.result]+(g.trap>=0?` Le câble piégé était ${g.trap===s.me?"chez toi":"chez "+P[g.trap]}.`:""));
  $("erank").innerHTML=P.map((_,i)=>i).sort((a,b)=>won(b)-won(a)||g.roles[b]-g.roles[a]).map(i=>{const t=g.st[i];
    return `<div class="rw ${won(i)?"top":""}">${face(i)}<span class="n">${esc(P[i])}<small>${[g.gone[i]?"a quitté la partie":"",t.cuts?`${plural(t.live,"actif")} en ${plural(t.cuts,"coupe")}`:"jamais eu la pince",t.lies?plural(t.lies,"mensonge"):"aucun mensonge"].filter(Boolean).join(", ")}</small></span><span class="role ${g.roles[i]?"sab":""}">${camp(g.roles[i])}</span></div>`}).join("");
  show("end");
  if(!s.fresh&&won(s.me))NG.confetti(["#f0a400","#f6f1e1","#1c7a55","#d3261a","#12211c"]);
  if(!stop&&room.once(s.gid))NG.saveGame("coupecircuit",Object.fromEntries(P.map((p,i)=>[p,won(i)?1:0])),Object.fromEntries(P.map((p,i)=>[p,Object.assign({coupes:g.st[i].cuts,actifs:g.st[i].live,mens:g.st[i].lies},g.roles[i]?{sab:1,vsab:won(i)?1:0}:{tech:1,vtech:won(i)?1:0})])));
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
room=NG.salon({
  game:"coupecircuit",min:4,only:true,setup:$("setup"),show,options:()=>({time:NG.opt("coupecircuit.time",75)}),
  describe:o=>`${o.time===45?"45 secondes":o.time===75?"1 min 15":"2 minutes"} au plus par coupe, environ 15 minutes de jeu. 4 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";open=-1;$("info").textContent="";["box","own","book","snip","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:"Une machine s’emballe dans le laboratoire. Les techniciens veulent couper tous les câbles actifs. Les saboteurs, cachés parmi eux, veulent les en empêcher.\nIl y a un câble actif par joueur, un seul câble piégé, et le reste est inerte. À 4 et à 7 joueurs, le nombre exact de saboteurs n’est pas connu.\nÀ chaque tour, regarde tes câbles en secret, puis annonce combien sont actifs et si tu as le câble piégé. Tu peux dire la vérité ou mentir. Toutes les annonces s’affichent ensemble.\nLa personne qui tient la pince coupe un câble chez quelqu’un d’autre, jamais chez elle. La pince passe ensuite à la personne visée.\nLe tour finit après autant de coupes que de joueurs. Les câbles restants sont mélangés et redistribués : cinq chacun, puis quatre, trois et deux.\nLes techniciens gagnent si tous les câbles actifs sont coupés. Les saboteurs gagnent si le câble piégé est coupé, ou après quatre tours.\nSi le temps est écoulé, la pince coupe le câble visé, ou un câble au hasard.",
  options:[{id:"coupecircuit.time",label:"Temps par coupe",def:75,choices:[[45,"Court, 45 s"],[75,"Normal, 1 min 15"],[120,"Long, 2 min"]]}],
  onChange:()=>{if(room)room.sync()}
});
