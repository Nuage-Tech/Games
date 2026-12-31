/* Pare-feu : des fichiers, un virus et des taupes. Le serveur arbitre tout (server/src/jeux/coupecircuit.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
const SHOW=7000,BITE=1900;   /* durée de l'écran d'ouverture, et moment où le contenu apparaît */
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,beeped=0,timers=[],peeked=false,open=null,pickV=-1;
const face=i=>NG.avatar(P[i],i),plural=(n,a)=>`${n} ${n>1?a+"s":a}`,later=(f,ms)=>timers.push(setTimeout(f,Math.max(0,ms)));
const send=m=>{NG.tap(10);room.send(Object.assign({c:g.cycle},m))};
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const NAME=["Vide","Fragment","Virus"],CLS=["void","code","virus"],at=x=>x.to===s.me?`ton fichier ${x.k+1}`:`le fichier ${x.k+1} ${NG.de(P[x.to])}`,At=x=>{const t=at(x);return t[0].toUpperCase()+t.slice(1)};

/* ---------- Dessins ---------- */
const SIGN=['<path d="M-7 0H7"/>','<path d="M-3-9q-5 0-5 4 0 5-4 5 4 0 4 5 0 4 5 4M3-9q5 0 5 4 0 5 4 5-4 0-4 5 0 4-5 4"/>','<circle r="5.500" fill="currentColor"/><path d="M0-6v-5M0 6v5M-6 0h-5M6 0h5M-4-4l-4-4M4-4l4-4M-4 4l-4 4M4 4l4 4"/>'];
const sign=(k,x,y,z)=>`<g transform="translate(${x||0} ${y||0}) scale(${z||1})" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${SIGN[k]}</g>`;
const svg=k=>`<svg viewBox="-14 -14 28 28" aria-hidden="true">${sign(k)}</svg>`;
const tag=(k,t)=>`<span class="tag ${CLS[k]}">${svg(k)}${t===undefined?NAME[k]:t}</span>`;
/** Un fichier : v est null s'il est fermé. */
const file=(k,v)=>`<svg class="file ${v===null?"":CLS[v]}" viewBox="0 0 40 48" aria-hidden="true"><path class="sheet-p" d="M3 3h23l11 11v31H3z"/><path class="fold" d="M26 3v11h11"/>${v===null?`<text x="19" y="37" text-anchor="middle">${k+1}</text>`:sign(v,20,29,1.05)}</svg>`;
/** En haut : le code d'arrêt à compléter, et le pare-feu, une rangée de briques par virus encore permis. */
const HEX=["7F","A3","0E","C9","5B"];
function core(){
  const n=g.need,w=36,x0=8;
  return `<svg viewBox="0 0 340 86" role="img" aria-label="${plural(g.code,"fragment")} sur ${n}, pare-feu : ${plural(g.wall,"couche")} sur ${g.walls}">
    <text x="8" y="16">CODE D’ARRÊT</text>${Array.from({length:n},(_,i)=>`<g class="slot ${i<g.code?"on":""}"><rect x="${x0+i*w}" y="24" width="32" height="34" rx="3"/><text x="${x0+i*w+16}" y="49" text-anchor="middle">${i<g.code?HEX[i]:"··"}</text></g>`).join("")}
    <text x="8" y="80">CYCLE ${Math.max(1,g.cycle+1)} SUR ${g.cycles}</text><text x="332" y="16" text-anchor="end">PARE-FEU</text>
    ${Array.from({length:g.walls},(_,r)=>{const up=r>=g.walls-g.wall,y=22+r*14;return `<g class="wall ${up?"":"down"}">${[0,1,2,3,4].map(b=>{const o=r%2?-13:0,a=Math.max(212,212+o+b*26),z=Math.min(332,212+o+b*26+24);return z>a?`<rect x="${a}" y="${y}" width="${z-a}" height="12" rx="2"/>`:""}).join("")}</g>`}).join("")}
    <text x="332" y="80" text-anchor="end">${g.wall?plural(g.wall,"COUCHE").replace("COUCHEs","COUCHES"):"DÉTRUIT"}</text></svg>`;
}
const drawCore=()=>document.querySelectorAll(".core").forEach(m=>put(m,core()));

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.cycle].join(),fresh=id!==seen;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];beeped=0;["box","con"].forEach(i=>$(i).classList.add("hide"));open=null;
    if(g.phase!=="open")$("crack").classList.add("hide");
    if(g.phase==="scan"){peeked=false;pickV=-1;$("book").classList.add("hide")}}
  endAt=Date.now()+g.left;clearInterval(clock);
  $("pause").classList.toggle("hide",!g.paused);
  ({role,scan,vote,open:reveal,end})[g.phase](fresh);
  tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,250);
  if(open)box();
  if(!$("book").classList.contains("hide"))book();
}
function tick(){
  const i=$("info");if(!g||g.phase==="end"||g.phase==="open"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000)),late=n<=10;
  NG.text(i,NG.mmss(n));i.classList.toggle("late",late);
  if(late&&n&&!g.done[s.me]&&beeped!==n){beeped=n;NG.beep(n%2?420:500,.06)}
}
const present=()=>s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]);
const waiting=()=>{const on=present();return `On attend les autres (${on.filter(i=>g.done[i]).length} sur ${on.length})`};
const camp=v=>v?"Taupe":"Hacker",names=l=>l.map(i=>i===s.me?"toi":esc(P[i])).join(", ").replace(/, ([^,]*)$/," et $1");

/* ---------- Secrets : visibles seulement pendant l'appui ---------- */
const badge=(mole=g.mole)=>`<svg class="badge" viewBox="0 0 80 80" aria-hidden="true">${mole?'<path d="M10 62q0-40 30-44 30 4 30 44z" fill="#ff4a67"/><circle cx="29" cy="40" r="4" fill="#06120c"/><circle cx="51" cy="40" r="4" fill="#06120c"/><ellipse cx="40" cy="49" rx="8" ry="6" fill="#ffd0d8"/><path d="M4 64q8-12 16 0M60 64q8-12 16 0" fill="#ffd0d8"/><path d="M4 66h72" stroke="#ff4a67" stroke-width="5" stroke-linecap="round"/>':'<path d="M14 18h52v36H14z" fill="none" stroke="#4dff9a" stroke-width="6" stroke-linejoin="round"/><path d="M24 30l8 7-8 7M38 45h14M30 68h20M40 55v12" fill="none" stroke="#4dff9a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'}</svg>`;
const canHit=()=>g.canTaint&&g.scan&&g.scan.v!==2&&g.said===null;
const HOLD={
  rhold:()=>`${badge()}<b>${camp(g.mole)}</b>${g.mole?`${g.mates.length?`Avec toi : ${names(g.mates)}. `:"Tu es seule. "}Fais ouvrir des virus. Tes rapports peuvent mentir, et une fois dans la partie, tu peux infecter un fichier.`:`Trouvez et ouvrez ${g.need} fragments. Tes rapports sont ta meilleure arme : dis ce que tu vois, et cherche qui ment.`}`,
  phold:()=>`<span class="big-file">${file(g.scan.k,g.scan.v)}</span><b>${["Fichier vide","Fragment du code","Virus !"][g.scan.v]}</b>`,
  chold:()=>g.mole?`<b>Infection</b>${g.taint?"Prête : ce fichier deviendra un virus à la fin du scan. « Exécuter » l’annule.":canHit()?"« Exécuter » change ce fichier en virus, à la fin du scan. Une seule fois dans la partie.":g.canTaint?"Impossible ici : il faut un fichier sain, avant d’avoir publié ton rapport.":"Tu as déjà utilisé ton infection."}`:"<b>Accès refusé</b>Tu es hacker : ce bouton ne fait rien. Appuie quand même de temps en temps, pour semer le doute."
};
const WHAT={rhold:"ton camp",phold:"ce que contient ce fichier",chold:"la console"};
function peek(id,on){
  const el=$(id);el.classList.toggle("held",on);
  put(el,on?HOLD[id]():`<svg class="eye" viewBox="0 0 48 32" aria-hidden="true"><path d="M3 16Q24-9 45 16 24 41 3 16z" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="24" cy="16" r="6" fill="currentColor"/></svg>Maintiens pour voir ${WHAT[id]}, sans rien montrer aux autres`);
  if(on&&id!=="chold"&&!peeked){peeked=true;if(g.phase==="scan")form();else ready()}
}
Object.keys(HOLD).forEach(id=>{
  const el=$(id),f=on=>{if(g&&(id==="rhold"||g.phase==="scan"&&g.scan))peek(id,on)};
  el.addEventListener("pointerdown",e=>{if(e.button)return;try{el.setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}f(true)});
  ["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>el.addEventListener(t,()=>f(false)));
  el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)f(true)}});el.addEventListener("keyup",()=>f(false));
  el.addEventListener("contextmenu",e=>e.preventDefault());
});

/* ---------- Camp ---------- */
function ready(){const b=$("rready"),me=g.done[s.me];b.disabled=me||!peeked;b.textContent=me?waiting():peeked?"C’est vu":"Regarde d’abord"}
function role(fresh){
  if(fresh){peeked=false;peek("rhold",false);
    $("rnote").textContent=nb(`Un virus attaque votre réseau. ${g.moles>1?`${g.moles} taupes se cachent`:"Une taupe se cache"} parmi vous.`);
    put($("rkey"),`<li>${tag(1)}<span>${g.stock[0]} cachés. Il en faut ${g.need} pour gagner.</span></li><li>${tag(0)}<span>Rien dedans : un cycle perdu, sur ${g.cycles}.</span></li><li>${tag(2)}<span>${g.stock[1]} cachés. ${["","","Deux","Trois"][g.walls]} ouverts, et le pare-feu tombe.</span></li>`)}
  ready();show("role");
}
$("rready").onclick=()=>send({t:"ready"});

/* ---------- Le réseau : un poste par joueur ---------- */
/** Rapports déposés sur un fichier, comptés par sorte : fragment, virus, vide. */
const marks=f=>[1,2,0].map(v=>{const n=f.notes.filter(x=>x.v===v).length;return n?`<i class="mk ${CLS[v]}">${svg(v)}${n}</i>`:""}).join("");
const canPick=(i,k)=>!g.files[i][k].open&&(g.phase==="scan"?!g.scan&&i!==s.me:g.phase==="vote"&&!g.mine);
function desk(el){
  const hot=g.mine||g.scan;
  put(el,P.map((p,i)=>`<div class="post ${i===s.me?"me ":""}${g.gone[i]||s.players[i].off?"away":""}"><div class="who">${face(i)}<b>${i===s.me?"Toi":esc(p)}</b>${g.done&&g.done[i]?'<span class="ok" aria-label="a terminé">✓</span>':""}</div><div class="files">${g.files[i].map((f,k)=>`<button type="button" data-i="${i}" data-k="${k}" class="${f.open?"open ":""}${canPick(i,k)?"can ":""}${hot&&hot.to===i&&hot.k===k?"hot":""}" aria-label="Fichier ${k+1} ${esc(NG.de(p))}${f.v===null?"":", "+NAME[f.v].toLowerCase()}, ${plural(f.notes.length,"rapport")}">${file(k,f.v)}<span class="mks">${marks(f)}</span></button>`).join("")}</div></div>`).join(""));
  el.dataset.n=g.n;
}
const pickFile=e=>{const b=e.target.closest("[data-k]");if(!b)return;open={to:+b.dataset.i,k:+b.dataset.k};box();$("box").classList.remove("hide");$("box").firstElementChild.scrollTop=0};
$("desk").onclick=$("edesk").onclick=pickFile;
function box(){
  const f=g.files[open.to][open.k],can=canPick(open.to,open.k),mine=g.phase==="scan"&&open.to===s.me;
  put($("ftitle"),esc(At(open)));put($("ffile"),file(open.k,f.v));
  put($("fnotes"),(f.notes.length?f.notes.map(x=>`<div class="line">${face(x.by)}<span><b>${esc(P[x.by])}</b><small>cycle ${x.c+1}</small></span>${tag(x.v)}</div>`).join(""):'<p class="note">Aucun rapport sur ce fichier.</p>')+(mine?'<p class="note">Tu ne peux pas scanner ton propre poste : ce sont les autres qui te diront ce qu’il contient.</p>':""));
  $("fgo").classList.toggle("hide",!can);$("fgo").textContent=g.phase==="scan"?"Scanner":"Voter pour l’ouvrir";
}
$("fgo").onclick=()=>{send({t:g.phase==="scan"?"scan":"vote",to:open.to,k:open.k});open=null;$("box").classList.add("hide")};
$("fclose").onclick=()=>{open=null;$("box").classList.add("hide")};

/* ---------- Scan et rapport ---------- */
function scan(fresh){
  if(g.scan&&g.said===null){
    if($("rep").classList.contains("hide"))peek("phold",false);
    put($("ptitle"),esc(At(g.scan)));form();show("rep");
    if(!$("con").classList.contains("hide"))$("cgo").disabled=false;
    return;
  }
  $("con").classList.add("hide");drawCore();
  put($("btitle"),g.scan?"Rapport envoyé":"Scanne un fichier");
  $("bnote").textContent=nb(g.scan?waiting()+". Les rapports s’afficheront ensemble.":"Choisis-le sur un autre poste que le tien. Toi seul verras son contenu.");
  desk($("desk"));show("board");
  if(fresh&&!s.fresh)NG.beep(620,.08);
}
function form(){
  put($("pkind"),[1,0,2].map(v=>`<button type="button" role="radio" data-v="${v}" class="${CLS[v]}" aria-checked="${pickV===v}" ${peeked?"":"disabled"}>${svg(v)}${NAME[v]}</button>`).join(""));
  $("pnote").textContent=nb(peeked?"Ton nom sera inscrit sur ce fichier. Tu peux mentir.":"Regarde d’abord le contenu.");
  $("pgo").disabled=pickV<0;$("pgo").textContent="Publier";
}
$("pkind").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled){pickV=+b.dataset.v;NG.tap(6);form()}};
$("pgo").onclick=()=>send({t:"say",v:pickV});
$("pcon").onclick=()=>{peek("chold",false);$("cgo").disabled=false;$("con").classList.remove("hide")};
/* Même geste et même réaction pour tout le monde : rien à l'écran ne trahit une taupe */
$("cgo").onclick=()=>{if(canHit())send({t:"taint",on:!g.taint});else NG.tap(10);$("con").classList.add("hide")};
$("cclose").onclick=()=>$("con").classList.add("hide");

/* ---------- Vote ---------- */
function vote(fresh){
  drawCore();
  put($("btitle"),g.mine?"Vote enregistré":"Quel fichier ouvrir ?");
  $("bnote").textContent=nb(g.mine?`Tu as choisi ${at(g.mine)}. ${waiting()}.`:"Comparez vos rapports à voix haute, puis touche un fichier. Les votes restent secrets.");
  desk($("desk"));show("board");
  if(fresh&&!s.fresh){NG.beep(780,.1);NG.tap(40)}
}

/* ---------- Ouverture ---------- */
const noise=()=>Array.from({length:4},()=>Array.from({length:6},()=>"0123456789ABCDEF"[Math.random()*16|0]+"0123456789ABCDEF"[Math.random()*16|0]).join(" ")).join("<br>");
function reveal(fresh){
  if(!fresh)return;
  const l=g.last,past=SHOW-g.left,o=$("crack");open=null;$("book").classList.add("hide");drawCore();desk($("desk"));show("board");o.classList.remove("hide");
  if(l.v===null){o.className="crack void";o.innerHTML=nb("<h2>Aucun vote</h2><p>Rien ne s’ouvre : le cycle est perdu.</p>");return}
  const f=g.files[l.to][l.k],fans=g.votes[g.cycle].flatMap((v,i)=>v&&v.to===l.to&&v.k===l.k?[i]:[]),by=v=>f.notes.filter(x=>x.v===v).map(x=>x.by).filter((x,i,a)=>a.indexOf(x)===i);
  const done=()=>{
    const left=g.need-g.code;o.className="crack "+CLS[l.v];
    o.innerHTML=nb(`<div class="big-file">${file(l.k,l.v)}</div><h2>${["Vide…","Fragment trouvé !","Virus !"][l.v]}</h2><p>${l.v===1?left?`Encore ${plural(left,"fragment")} à trouver.`:"Le code d’arrêt est complet !":l.v===2?g.wall?`Le pare-feu perd une couche. Il en reste ${g.wall}.`:"Le pare-feu s’effondre.":"Un cycle pour rien."}</p>${f.notes.length?`<div class="told">${[1,0,2].filter(v=>by(v).length).map(v=>`<p>${tag(v)} selon ${names(by(v))}</p>`).join("")}</div>`:"<p>Personne ne l’avait scanné.</p>"}`);
  };
  if(past>BITE||s.fresh){done();return}
  o.className="crack";
  o.innerHTML=nb(`<div class="hexa" aria-hidden="true">${noise()}</div><h2>${esc(At(l))}</h2><p>${plural(l.n,"vote")} : ${names(fans)}.${l.tie?" Égalité, le hasard a tranché.":""}</p>`);
  const h=o.firstElementChild;if(!NG.calm())for(let t=90;t<BITE-past;t+=90)later(()=>{h.innerHTML=noise()},t);
  [0,450,900,1350].forEach((t,i)=>later(()=>NG.beep(260+i*50,.07),t));
  later(()=>{done();NG.tap(l.v?40:20);if(l.v===1){NG.beep(880,.14);later(()=>NG.beep(1320,.2),120)}else if(l.v){NG.beep(110,.8);NG.tap(300)}else NG.beep(200,.2)},BITE-past);
}

/* ---------- Journal ---------- */
function book(){
  $("knote").textContent=nb(`${g.moles>1?g.moles+" taupes":"Une taupe"} parmi vous. Au départ : ${g.stock[0]} fragments et ${g.stock[1]} virus. Un fichier sain peut avoir été infecté après un rapport honnête.`);
  const n=g.phase==="scan"?g.cycle:g.cycle+1;
  put($("kbody"),Array.from({length:Math.max(0,n)},(_,c)=>n-1-c).map(c=>{
    const o=g.log.find(x=>x.c===c&&!x.taint),v=g.votes[c];
    return `<h3>Cycle ${c+1}</h3>${v?`<p class="note sum">${o?`Ouvert : ${esc(at(o))} ${tag(o.v)}`:"Rien d’ouvert"}</p>`:""}${P.map((p,i)=>{let r="";g.files.forEach((q,to)=>q.forEach((f,k)=>{const x=f.notes.find(y=>y.by===i&&y.c===c);if(x)r=`${esc(to===s.me?"toi":P[to])} ${k+1} ${tag(x.v)}`}));
      return `<div class="line">${face(i)}<span><b>${esc(p)}</b><small>${v?v[i]?`a voté ${esc(v[i].to===s.me?"toi":P[v[i].to])} ${v[i].k+1}`:"n’a pas voté":""}</small></span><span class="fd">${r||'<span class="mute">pas de rapport</span>'}</span></div>`}).join("")}`}).join("")||'<p class="note">Rien pour l’instant : rapports et votes s’inscriront ici.</p>');
}
document.querySelectorAll(".book").forEach(b=>b.onclick=()=>{book();$("book").classList.remove("hide");$("book").firstElementChild.scrollTop=0});
$("kclose").onclick=()=>$("book").classList.add("hide");
NG.quit($("kquit"),()=>{$("book").classList.add("hide");room.leave()});
const CLOSE={box:$("fclose").onclick,con:$("cclose").onclick,book:$("kclose").onclick};
Object.keys(CLOSE).forEach(i=>$(i).addEventListener("click",e=>{if(e.target===$(i))CLOSE[i]()}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")Object.keys(CLOSE).forEach(i=>$(i).classList.contains("hide")||CLOSE[i]())});

/* ---------- Fin ---------- */
const WHY={code:"Le code d’arrêt est complet : le virus est neutralisé.",virus:"Le pare-feu est détruit : le virus a pris le réseau.",temps:"Les sept cycles sont passés : le virus s’est activé.",arret:"Il manque trop de monde pour continuer."};
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  drawCore();$("book").classList.add("hide");
  const stop=g.result==="arret",good=g.result==="code",won=i=>!stop&&g.roles[i]!==good,hits=g.log.filter(x=>x.taint);
  $("etitle").textContent=nb(stop?"La partie s’arrête là":good?"Les hackers gagnent !":g.moles>1?"Les taupes gagnent !":"La taupe gagne !");
  $("etext").textContent=nb(WHY[g.result]+hits.map(x=>` ${P[x.by]} a infecté ${at(x.taint)} au cycle ${x.c+1}.`).join(""));
  $("erank").innerHTML=P.map((_,i)=>i).sort((a,b)=>won(b)-won(a)||g.roles[b]-g.roles[a]).map(i=>{const t=g.st[i];
    return `<div class="rw ${won(i)?"top":""}">${face(i)}<span class="n">${esc(P[i])}<small>${[g.gone[i]?"a quitté la partie":"",t.lies?`${t.lies} faux ${t.lies>1?"rapports":"rapport"} sur ${t.scans}`:"aucun faux rapport",t.bad?`${plural(t.bad,"vote")} pour un virus`:""].filter(Boolean).join(", ")}</small></span><span class="camp ${g.roles[i]?"mole":""}">${camp(g.roles[i])}</span></div>`}).join("");
  desk($("edesk"));show("end");
  if(!s.fresh&&won(s.me))NG.confetti(["#4dff9a","#c9ffe0","#ff4a67","#12a05a","#fff"]);
  if(!stop&&room.once(s.gid))NG.saveGame("coupecircuit",Object.fromEntries(P.map((p,i)=>[p,won(i)?1:0])),Object.fromEntries(P.map((p,i)=>{const t=g.st[i];return [p,Object.assign({frag:t.good,votes:g.votes.filter(v=>v[i]).length,mens:t.lies},g.roles[i]?{sab:1,vsab:won(i)?1:0}:{tech:1,vtech:won(i)?1:0})]})));
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
room=NG.salon({
  game:"coupecircuit",min:4,only:true,setup:$("setup"),show,options:()=>({time:NG.opt("coupecircuit.time",75)}),
  describe:o=>`${o.time===45?"45 secondes":o.time===75?"1 min 15":"2 minutes"} au plus pour débattre à chaque cycle, environ 15 minutes de jeu. 4 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";open=null;$("info").textContent="";["box","con","book","crack","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Les hackers doivent ouvrir assez de fragments du code d’arrêt : 5, ou 4 à cinq et à huit joueurs. Les taupes, cachées parmi eux, font tout pour les tromper.",
    pas:[
      ["Les fichiers","Un virus a pénétré votre réseau. Chaque poste a quatre fichiers, qui ne changent jamais de place : fragments, virus ou vides. Tu ne connais pas les tiens."],
      ["Scanne et publie","À chaque cycle, scanne en secret un fichier d’un autre poste, puis publie un rapport à ton nom. Il peut être vrai ou faux. Tous les rapports s’affichent ensemble."],
      ["Débattez, votez","Le vote est secret. Le fichier le plus demandé s’ouvre. En cas d’égalité, le hasard choisit. Les votes sont ensuite montrés à tous."]
    ],
    plus:[
      ["Ce qu’un fichier ouvert change","Un fragment complète le code. Un virus détruit une couche du pare-feu. Un fichier vide fait perdre le cycle."],
      ["Les taupes","Entre elles, elles se connaissent. Une fois dans la partie, une taupe peut infecter le fichier qu’elle vient de scanner, avec le bouton « Console » : il devient un virus. Un rapport démenti n’est donc pas toujours un mensonge."],
      ["Quand les taupes gagnent","Si trois virus sont ouverts, ou si le code n’est pas complet après sept cycles."]
    ]
  },
  roles:{label:"Voir les 2 camps",title:"Les deux camps",faces:[badge(false),badge(true)],tabs:[["Camps",()=>[
    {a:badge(false),n:"Hacker",t:"Trouve et ouvre les fragments du code. Ses rapports sont sa meilleure arme : dire ce qu’il voit, et chercher qui ment."},
    {a:badge(true),n:"Taupe",t:"Fait ouvrir des virus. Ses rapports peuvent mentir, et une fois dans la partie, elle peut infecter le fichier qu’elle vient de scanner. Les taupes se connaissent entre elles."}
  ]]]},
  options:[{id:"coupecircuit.time",label:"Temps de débat",def:75,choices:[[45,"Court, 45 s"],[75,"Normal, 1 min 15"],[120,"Long, 2 min"]]}],
  onChange:()=>{if(room)room.sync()}
});
