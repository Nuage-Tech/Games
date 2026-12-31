/* L'Enquête : chacun son dossier, un voleur parmi vous. Le serveur arbitre tout (server/src/jeux/enquete.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,shownN=0,acc={},tab="pistes",timers=[];
const face=i=>NG.avatar(P[i],i),plural=(n,a,b)=>`${n} ${n>1?b||a+"s":a}`,later=(f,ms)=>timers.push(setTimeout(f,ms));
const send=m=>{NG.tap(10);room.send(Object.assign({p:g.phase,r:g.round},m))};
/* Espace insécable avant « : ; ! ? », pour ne jamais commencer une ligne par un signe */
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
/* Textes du serveur : {p3} devient le prénom du joueur à la place 3 */
const tx=t=>esc(t).replace(/\{p(\d)\}/g,(_,i)=>`<b>${esc(P[i]||"?")}</b>`);
const A=()=>g.aff,H=h=>A().heures[h],R=r=>A().lieux[r],names=l=>l.map(i=>esc(P[i])).join(l.length>2?", ":" et ");

/* ---------- Dessins des lieux ---------- */
const ico=d=>`<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const PIC={
  suite:'<path d="M8 50V20M8 40h48v10M56 40V32q0-6-6-6H26v14"/><circle cx="17" cy="32" r="5"/><path d="M32 8l6 5-6 7-6-7z" fill="currentColor"/>',
  bar:'<path d="M12 12h40L32 34zM32 34v18M20 54h24M22 22h20"/><circle cx="46" cy="10" r="5"/>',
  cuisine:'<path d="M12 28h40v16q0 10-10 10H22q-10 0-10-10zM5 34h7M52 34h7M22 18q-3-4 0-8M32 18q-3-4 0-8M42 18q-3-4 0-8"/>',
  biblio:'<path d="M10 10h12v44H10zM22 14h10v40H22zM34 16l10-3 10 39-10 3zM10 20h12M22 24h10"/>',
  serre:'<path d="M32 56V30M32 36Q14 36 12 16q18 0 20 20zM32 30q0-18 20-22 2 20-20 22zM20 56h24"/>',
  linge:'<rect x="10" y="8" width="44" height="48" rx="6"/><circle cx="32" cy="36" r="13"/><path d="M18 16h8M23 38q5-5 9 0t9 0"/>',
  hall:'<path d="M12 46h40q0-20-20-20T12 46zM6 54h52M32 26v-7M27 16h10"/>',
  cabine:'<circle cx="32" cy="32" r="23"/><circle cx="32" cy="32" r="14"/><path d="M19 35q6-5 13 0t13 0M32 9v5M32 50v5M9 32h5M50 32h5"/>',
  pont:'<path d="M6 40h52l-8 16H14zM18 40V26h28v14M26 26V12h10v14M6 60q6-4 13 0t13 0 13 0 13 0"/>',
  machines:'<circle cx="32" cy="32" r="9"/><path d="M32 8v10M32 46v10M8 32h10M46 32h10M15 15l7 7M42 42l7 7M49 15l-7 7M22 42l-7 7"/>',
  bal:'<path d="M24 46V14l26-6v32"/><circle cx="17" cy="46" r="7" fill="currentColor"/><circle cx="43" cy="40" r="7" fill="currentColor"/>',
  radio:'<path d="M32 56V28M22 56h20"/><circle cx="32" cy="22" r="5" fill="currentColor"/><path d="M20 34q-8-12 0-24M44 34q8-12 0-24M12 40Q-1 22 12 4M52 40q13-18 0-36"/>',
  cale:'<rect x="6" y="30" width="24" height="24"/><rect x="34" y="30" width="24" height="24"/><rect x="20" y="6" width="24" height="24"/><path d="M6 42h24M34 42h24M20 18h24"/>',
  resto:'<path d="M18 8v48M10 8v12q0 8 8 8t8-8V8M44 56V8q-10 6-10 24h10"/>',
  loge:'<rect x="14" y="8" width="36" height="40" rx="18"/><path d="M8 56h48M32 48v8M24 22l6 6M34 18l8 8"/>',
  scene:'<path d="M6 8h52M8 8q2 24-2 40 12-6 14-40M56 8q-2 24 2 40-12-6-14-40M6 56h52"/>',
  fosse:'<path d="M36 6l-2 24M30 8h12M32 26q-10 0-9 8 1 5-2 7-5 5-1 12 5 6 13 4 9-2 9-12 0-5 3-9 2-7-5-9"/><circle cx="31" cy="42" r="4"/>',
  costumes:'<path d="M32 18v-4q6 0 6-5t-6-5-6 5M32 18l24 20q2 4-3 4H11q-5 0-3-4zM18 42v14h28V42"/>',
  balcon:'<path d="M6 26h52M10 26v28M22 26v28M32 26v28M42 26v28M54 26v28M6 54h52M20 16q12-12 24 0"/>',
  grenier:'<path d="M6 30L32 8l26 22M12 26v30h40V26"/><path d="M26 56V42h12v14"/><circle cx="32" cy="29" r="5"/>',
  foyer:'<path d="M8 36v-6q0-6 6-6h36q6 0 6 6v6M8 36q8 0 8 8h32q0-8 8-8v18H8zM32 24v20"/>'
};
const KIND={heure:"Heure",methode:"Méthode",cache:"Cachette",signe:"Signe",secret:"Secret",temoin:"Témoin",rien:"Fausse piste"};

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.round].join(),fresh=id!==seen,first=st.fresh;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];["pick","flash"].forEach(i=>$(i).classList.add("hide"));if(g.phase==="accuse")acc=g.acc||{}}
  if(first)shownN=g.shown.length;
  endAt=Date.now()+g.left;clearInterval(clock);tickClock();if(g.phase!=="end"&&!g.paused)clock=setInterval(tickClock,250);
  $("pause").classList.toggle("hide",!g.paused);
  ({dossier,search,talk,vote,ask,accuse,end})[g.phase](fresh);
  if(g.shown.length>shownN&&g.phase==="talk")flash(g.shown[g.shown.length-1]);
  shownN=g.shown.length;
  if(!$("book").classList.contains("hide"))book();
  if(!$("pick").classList.contains("hide"))g.canShow?picker():$("pick").classList.add("hide");
}
let beeped=false;
function tickClock(){
  const i=$("info");if(!g||g.phase==="end"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000));NG.text(i,NG.mmss(n));i.classList.toggle("late",n<=15);
  if(n<=15&&!beeped&&g.phase!=="ask"){beeped=true;NG.beep(520,.12);NG.tap(40)}if(n>15)beeped=false;
}
const present=()=>s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]);
const waiting=l=>{const on=present();return `On attend les autres (${on.filter(i=>l[i]).length} sur ${on.length})`};
const clue=(c,extra)=>`<div class="clue k-${c.k}"><span class="tag">${KIND[c.k]}</span><p>${tx(c.t)}</p><small>${tx(c.m)}</small>${extra||""}</div>`;
const planRow=(h,r,met,cls)=>`<li class="${cls||""}"><b>${H(h)}</b>${ico(PIC[R(r).id])}<span>${esc(R(r).n)}<small>${met.length?`avec ${names(met)}`:"sans croiser personne"}</small></span></li>`;
/* La soirée à raconter : le voleur y voit son faux emploi du temps, pour que son écran ressemble à celui des autres */
const evening=()=>g.plan.map((x,h)=>g.thief&&h===g.hour?planRow(h,g.cover,[]):planRow(h,x.room,x.met)).join("");
const secretLine=()=>`${esc(g.secret.t)} `+(g.secret.out?"Raté : tout le monde le sait maintenant.":g.secret.safe?"Tu as mis la preuve à l’abri. Bravo !":g.secret.room<0?"Heureusement, il n’en reste aucune preuve. Tu peux t’en servir comme excuse.":`La preuve est cachée ${esc(R(g.secret.room).a)} : va la récupérer si tu veux garder tes 2 points.`);
const sign=i=>g.signs[i].map(x=>`<i>${esc(x)}</i>`).join("");

/* ---------- Dossier ---------- */
function dossier(fresh){
  $("dtitle").textContent=A().titre;$("dintro").textContent=nb(A().intro);
  put($("dme"),`${face(s.me)}<div><b>${esc(g.roles[s.me])}</b><span class="signs">${sign(s.me)}</span></div>`);
  if(fresh)peek(false);
  put($("dplan"),evening());$("dsecret").textContent=nb(secretLine());
  const b=$("dready"),mine=g.ready[s.me];b.disabled=mine;b.textContent=mine?waiting(g.ready):"J’ai lu mon dossier";
  show("dossier");
}
function peek(on){
  $("dhold").classList.toggle("held",on);
  $("dtext").innerHTML=!on?"Maintiens pour voir ton rôle, sans le montrer":!g.thief?"<b>Innocent</b>Dis la vérité sur ta soirée et tes indices. Tu peux aussi te taire.":
    `<b>C’est toi, le voleur !</b>À ${H(g.hour)}, tu étais ${esc(R(0).a)}. Méthode : ${esc(A().methodes[g.method].toLowerCase())}. Cachette : ${esc(A().caches[g.hide].toLowerCase())}. Tu as le droit de mentir. La soirée ci-dessous contient déjà un faux lieu pour ${H(g.hour)}.`;
}
function holder(el,f){
  el.addEventListener("pointerdown",e=>{if(e.button)return;try{el.setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}f(true)});
  ["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>el.addEventListener(t,()=>f(false)));
  el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)f(true)}});el.addEventListener("keyup",()=>f(false));
  el.addEventListener("contextmenu",e=>e.preventDefault());
}
holder($("dhold"),on=>{if(g)peek(on)});
$("dready").onclick=()=>send({t:"ready"});

/* ---------- Fouille ---------- */
function search(){
  $("stitle").innerHTML=`Où fouilles-tu ? <small>Manche ${g.round+1} sur ${g.rounds}</small>`;
  const mine=g.pick;
  $("snote").textContent=nb(mine!==null?waiting(g.done)+".":"Tu y trouveras un indice, que personne d’autre ne verra. Ensuite, tout le monde saura où tu as fouillé.");
  put($("rooms"),A().lieux.map((l,r)=>`<button type="button" data-v="${r}" class="${r?"":"scene"} ${mine===r?"on":""}" ${mine!==null?"disabled":""}>${ico(PIC[l.id])}<span>${esc(l.n)}<small>${g.rest[r]?plural(g.rest[r],"indice"):"plus rien"}</small></span></button>`).join(""));
  show("search");
}
$("rooms").onclick=e=>{const b=e.target.closest("button");if(b)send({t:"search",v:+b.dataset.v})};

/* ---------- Discussion ---------- */
const where=c=>`<small class="from">Trouvé ${esc(R(c.room).a)}, manche ${c.round+1}</small>`;
function trail(l){const by={};l.forEach((r,i)=>{if(r!==null)(by[r]=by[r]||[]).push(i)});return Object.keys(by).map(r=>`<li>${ico(PIC[R(r).id])}<span>${esc(R(r).n)}<small>${names(by[r])}</small></span></li>`).join("")}
function talk(fresh){
  const now=g.mine.find(c=>c.round===g.round),me=g.ready[s.me];
  $("ttitle").innerHTML=`Discutez ! <small>Manche ${g.round+1} sur ${g.rounds}</small>`;
  put($("tnew"),!now?"":`<h3>Ce que tu viens de trouver</h3><div class="clues">${clue(now,now.shown?'<small class="from">Montré à tous</small>':now.stray?`<small class="from">Il ne restait rien là-bas : tu l’as trouvé ${esc(R(now.room).a)}</small>`:"")}</div>`);
  put($("tshown"),g.shown.length?g.shown.slice().reverse().map(shownCard).join(""):'<p class="note left">Rien pour l’instant. Raconter un indice ne prouve rien, le montrer est plus convaincant… mais le voleur peut en montrer un faux.</p>');
  put($("ttrail"),trail(g.trail[g.round]));
  $("tshow").disabled=!g.canShow;$("tshow").textContent=g.canShow?"Montrer un indice":"Indice déjà montré";
  put($("tdone"),me?`Attendre encore`:"J’ai fini");$("tdone").setAttribute("aria-pressed",me);
  const n=present().filter(i=>g.ready[i]).length;if(n)$("ttitle").querySelector("small").textContent+=`, ${n} sur ${present().length} ont fini`;
  if(fresh&&now&&!s.fresh){NG.fx($("tnew"),[{transform:"scale(.8) rotate(-3deg)",opacity:0},{transform:"none",opacity:1}],420);NG.beep(660,.1)}
  show("talk");
}
const shownCard=c=>clue(c,`<small class="from">${face(c.by)}Montré par ${esc(P[c.by])}, trouvé ${esc(R(c.room).a)}</small>`);
$("tdone").onclick=()=>send({t:"ready"});
function flash(c){
  const f=$("flash");f.innerHTML=`<div>${face(c.by)}<h2>${esc(P[c.by])} montre un indice</h2><div class="clues">${clue(c)}</div></div>`;f.classList.remove("hide");NG.beep(740,.12);NG.tap(30);later(()=>f.classList.add("hide"),6000);
}
$("flash").onclick=()=>$("flash").classList.add("hide");
/* Même écran pour tous ; le voleur trouve en plus ses faux indices en bas de la liste */
let armed="";
function picker(){
  const card=(c,k,v)=>clue(c,`<button type="button" class="give" data-k="${k}" data-v="${v}">${armed===k+v?"Confirmer":"Montrer"}</button>`),own=g.mine.filter(c=>!c.shown);
  put($("plist"),(own.map(c=>card(c,"c",c.id)).join("")||'<p class="note">Tu as déjà montré tous tes indices.</p>')+
    (g.thief&&g.fakes.length?`<h3>Faux indices</h3><p class="note left">Un seul dans la partie, et personne ne verra la différence.</p>${g.fakes.map((c,i)=>card(c,"f",i)).join("")}`:""));
}
$("tshow").onclick=()=>{armed="";picker();$("pick").classList.remove("hide")};
$("pclose").onclick=()=>$("pick").classList.add("hide");
$("plist").onclick=e=>{const b=e.target.closest(".give");if(!b)return;const k=b.dataset.k+b.dataset.v;if(armed!==k){armed=k;NG.tap(8);picker();return}send(b.dataset.k==="f"?{t:"show",fake:true,v:+b.dataset.v}:{t:"show",v:+b.dataset.v});$("pick").classList.add("hide")};

/* ---------- Interrogatoire ---------- */
const suspects=(on,off,role)=>P.map((p,i)=>i===s.me||g.gone[i]?"":`<button type="button" ${role?`role="radio" aria-checked="${on===i}"`:""} data-v="${i}" class="${on===i?"on":""}" ${off||(!role&&s.players[i].off)?"disabled":""}>${face(i)}<span>${esc(p)}<small>${esc(g.roles[i])}</small></span></button>`).join("");
function vote(){
  $("vnote").textContent=nb(g.pick===null?"La personne la plus citée devra répondre à une question tirée au sort. En cas d’égalité, le hasard décide.":waiting(g.done)+".");
  put($("who"),suspects(g.pick,g.pick!==null));show("vote");
}
$("who").onclick=e=>{const b=e.target.closest("button");if(b)send({t:"vote",v:+b.dataset.v})};
function ask(fresh){
  const me=g.target===s.me,p=esc(P[g.target]);
  $("atitle").innerHTML=me?"À toi de répondre":`${p} répond`;put($("aface"),`${face(g.target)}<b>${esc(g.roles[g.target])}</b><span class="signs">${sign(g.target)}</span>`);
  $("aq").textContent=nb(g.silent?me?"Tu refuses de répondre.":`${P[g.target]} refuse de répondre.`:g.q);
  $("anote").textContent=nb(me?g.silent?"":"Réponds à voix haute. "+(g.thief?"Tu as le droit de mentir.":"Tu dois dire la vérité, ou refuser."):"Écoutez bien, et comparez avec vos soirées.");
  put($("atruth"),me&&!g.silent?`<h3>Ta soirée</h3><ul class="plan">${evening()}</ul>`:"");
  $("abtns").classList.toggle("hide",!me||g.silent);$("abook").classList.toggle("hide",me&&!g.silent);
  $("amute").disabled=!g.canRefuse;$("amute").textContent=g.canRefuse?"Je refuse de répondre":"Tu as déjà refusé une fois";
  if(fresh)NG.beep(me?880:440,.2);show("ask");
}
$("asaid").onclick=()=>send({t:"said"});$("amute").onclick=()=>send({t:"mute"});

/* ---------- Accusation ---------- */
function accuse(){
  const done=!!g.acc,o=(l,k)=>l.map((x,i)=>`<button type="button" role="radio" data-k="${k}" data-v="${i}" aria-checked="${acc[k]===i}" class="${struck(k+i)?"struck":""}" ${done?"disabled":""}>${esc(x)}</button>`).join("");
  $("cnote").textContent=g.thief?"Fais semblant : ta réponse ne compte pas":"Personne ne la verra avant la fin";
  put($("cwho"),suspects(acc.who,done,true));put($("chow"),o(A().methodes,"m"));put($("chide"),o(A().caches,"c"));
  const miss=acc.who===undefined?"Choisis un suspect":acc.m===undefined?"Choisis une méthode":acc.c===undefined?"Choisis une cachette":"";
  $("cast").disabled=done||!!miss;$("cast").textContent=done?waiting(g.done):miss||`Accuser ${P[acc.who]}`;show("accuse");
}
$("accuse").addEventListener("click",e=>{const b=e.target.closest("[role=radio]");if(!b||b.disabled)return;acc[b.dataset.k||"who"]=+b.dataset.v;NG.tap(6);accuse()});
$("cast").onclick=()=>send({t:"accuse",who:acc.who,m:acc.m,c:acc.c});

/* ---------- Carnet ---------- */
/* Ce qu'on raye reste sur ce téléphone */
let marks=null;
const loadMarks=()=>{if(!marks||marks.gid!==s.gid){marks=NG.store.get("enquete.carnet",null);if(!marks||marks.gid!==s.gid)marks={gid:s.gid,x:{}}}return marks.x};
const struck=k=>!!loadMarks()[k];
const TABS=[["pistes","Pistes"],["indices","Indices"],["soiree","Ma soirée"]];
function book(){
  put($("ktabs"),TABS.map(([k,n])=>`<button type="button" role="tab" aria-selected="${k===tab}" data-k="${k}">${n}</button>`).join(""));
  const item=(k,html)=>`<button type="button" class="${struck(k)?"struck":""}" aria-pressed="${struck(k)}" data-x="${k}">${html}</button>`,opt=(l,k)=>`<div class="opts">${l.map((x,i)=>item(k+i,esc(x))).join("")}</div>`;
  put($("kbody"),tab==="pistes"?`<p class="note">Touche une piste pour la rayer.</p><h3>Suspects</h3><div class="sus">${P.map((p,i)=>item("s"+i,`${face(i)}<span>${esc(p)}${i===s.me?" (toi)":""}<small>${esc(g.roles[i])}</small><span class="signs">${sign(i)}</span></span>`)).join("")}</div><h3>Heure</h3>${opt(A().heures,"h")}<h3>Méthode</h3>${opt(A().methodes,"m")}<h3>Cachette</h3>${opt(A().caches,"c")}`:
    tab==="indices"?`<h3>Les tiens</h3><div class="clues">${g.mine.length?g.mine.map(c=>clue(c,where(c))).join(""):'<p class="note left">Aucun pour l’instant.</p>'}</div><h3>Montrés à tous</h3><div class="clues">${g.shown.length?g.shown.map(shownCard).join(""):'<p class="note left">Aucun pour l’instant.</p>'}</div>${g.trail.map((t,r)=>`<h3>Fouilles, manche ${r+1}</h3><ul class="trail">${trail(t)}</ul>`).join("")}`:
    `<ul class="plan">${evening()}</ul><h3>Ton secret</h3><p class="note left">${esc(secretLine())}</p>`+g.open.map((o,i)=>o?`<h3>La soirée de ${esc(P[i])}, qui a quitté la partie</h3><ul class="plan">${o.map((r,h)=>planRow(h,r,[]).replace("sans croiser personne","")).join("")}</ul>`:"").join(""));
}
document.querySelectorAll(".book").forEach(b=>b.onclick=()=>{book();$("book").classList.remove("hide");$("book").firstElementChild.scrollTop=0});
$("ktabs").onclick=e=>{const b=e.target.closest("button");if(b){tab=b.dataset.k;book()}};
$("kbody").onclick=e=>{const b=e.target.closest("[data-x]");if(!b)return;const x=loadMarks(),k=b.dataset.x;if(x[k])delete x[k];else x[k]=1;NG.store.set("enquete.carnet",marks);NG.tap(6);book();if(g.phase==="accuse")accuse()};
$("kclose").onclick=()=>$("book").classList.add("hide");
["book","pick"].forEach(i=>$(i).addEventListener("click",e=>{if(e.target===$(i))$(i).classList.add("hide")}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")["book","pick","flash"].forEach(i=>$(i).classList.add("hide"))});
NG.quit($("kquit"),()=>{$("book").classList.add("hide");room.leave()});

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host,w=g.who;
  $("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;$("book").classList.add("hide");
  const stop=g.result==="arret";
  $("etitle").textContent=nb(stop?"L’enquête s’arrête là":g.free?"Le voleur s’est échappé !":"Le voleur est démasqué !");
  $("ewho").innerHTML=`${face(w)}<div><b>${esc(P[w])}</b><small>${esc(g.roles[w])}</small></div>`;
  $("etext").textContent=nb(`${stop?"Il manque trop de monde pour continuer. ":""}À ${H(g.hour)}, ${P[w]} était ${R(0).a} et a volé ${A().objet}. Méthode : ${A().methodes[g.method].toLowerCase()}. Cachette : ${A().caches[g.hide].toLowerCase()}.`);
  const o=P.map((_,i)=>i).sort((a,b)=>g.pts[b]-g.pts[a]),top=g.pts[o[0]];
  const line=i=>g.gone[i]?"a quitté la partie":i===w?g.free?"La majorité s’est trompée":"La majorité l’a démasqué":!g.acc[i]?"n’a accusé personne":[[g.acc[i].who===w,esc(P[g.acc[i].who])],[g.acc[i].m===g.method,"méthode"],[g.acc[i].c===g.hide,"cachette"],[!g.truth[i].out,g.truth[i].out?"secret dévoilé":"secret gardé"]].map(([ok,t])=>`<i class="${ok?"ok":"ko"}">${ok?"✓":"✗"} ${t}</i>`).join("");
  $("rank").innerHTML=stop?"":o.map(i=>`<div class="rw ${top&&g.pts[i]===top?"top":""}">${face(i)}<span class="n">${esc(P[i])}<small>${line(i)}</small></span><span class="v">${plural(g.pts[i],"pt")}</span></div>`).join("");
  $("enight").innerHTML=g.plans.map((p,h)=>{const by={};p.forEach((r,i)=>(by[r]=by[r]||[]).push(i));
    return `<div class="hour ${h===g.hour?"theft":""}"><b>${H(h)}</b><div>${Object.keys(by).map(r=>`<span class="${+r?"":"scene"}">${ico(PIC[R(r).id])}<em>${esc(R(r).n)}</em>${by[r].map(face).join("")}</span>`).join("")}</div>${h===g.hour?`<p>Alibi soufflé au voleur : être ${esc(R(g.cover).a)}, où il n’y avait personne.</p>`:""}</div>`}).join("");
  const f=g.shown.find(c=>c.fake);
  $("efake").innerHTML=f?clue(f,`<small class="from">${face(f.by)}Montré par ${esc(P[f.by])}, manche ${f.round+1}</small>`):`<p class="note left">${esc(P[w])} n’en a montré aucun.</p>`;
  $("esec").innerHTML=g.truth.map((x,i)=>`<li>${face(i)}<span>${tx(x.t)}<small>${i===w?"Le voleur aussi avait un secret":x.out?"Dévoilé":"Bien gardé"}</small></span></li>`).join("");
  show("end");
  if(!s.fresh){NG.fx($("ewho"),[{transform:"scale(.4) rotate(-12deg)",opacity:0},{transform:"scale(1.08)",opacity:1,offset:.7},{transform:"none"}],700);if(!stop&&!g.free)NG.confetti(["#2450d8","#f3bd4e","#fff3ea","#c43d6b"])}
  if(!stop&&room.once(s.gid)){save()}
}
function save(){
  NG.saveGame("enquete",Object.fromEntries(P.map((p,i)=>[p,g.pts[i]])),Object.fromEntries(P.map((p,i)=>[p,i===g.who?{voleur:1,vvol:g.free?1:0}:{accuse:1,juste:g.acc[i]&&g.acc[i].who===g.who?1:0,garde:g.truth[i].out?0:1}])));
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const CASES=[[-1,"Au hasard"],[0,"Le Grand Hôtel"],[1,"Le paquebot"],[2,"Le théâtre"]],TIME={3:25,4:30,6:35};
const opts=()=>({aff:NG.opt("enquete.aff",-1),talk:NG.opt("enquete.talk",4)});
room=NG.salon({
  game:"enquete",min:4,only:true,setup:$("setup"),show,options:opts,
  describe:o=>`${o.aff<0?"Affaire au hasard":CASES[o.aff+1][1]}, discussions de ${o.talk} minutes, environ ${TIME[o.talk]} minutes de jeu. 4 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";acc={};$("info").textContent="";["book","pick","flash","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Un vol a eu lieu, et le voleur est l’un de vous. Trouvez qui, comment, et où l’objet est caché.",
    pas:[
      ["Ton personnage","Chacun reçoit un personnage avec trois signes visibles de tous, sa soirée heure par heure, et un secret gênant. Le voleur était seul sur le lieu du vol."],
      ["Trois manches","Chacun fouille un lieu et y trouve un indice, on discute, puis on vote pour interroger quelqu’un. Tu peux montrer un indice à tous par manche."],
      ["Vérité ou mensonge","Les innocents disent la vérité, mais peuvent se taire. Le voleur ment autant qu’il veut et peut montrer un faux indice, une seule fois."]
    ],
    plus:[
      ["Ton secret","Il est caché quelque part : si tu fouilles au bon endroit, tu le récupères."],
      ["Les points","Points des innocents : 3 pour le bon voleur, 1 pour la méthode, 1 pour la cachette, 2 si ton secret n’a pas été montré. Le voleur en gagne 6 si la majorité des innocents se trompe."]
    ]
  },
  options:[{id:"enquete.aff",label:"Affaire",def:-1,choices:CASES},{id:"enquete.talk",label:"Discussion",def:4,choices:[[3,"Courte, 3 min"],[4,"Normale, 4 min"],[6,"Longue, 6 min"]]}],
  onChange:()=>{if(room)room.sync()}
});
