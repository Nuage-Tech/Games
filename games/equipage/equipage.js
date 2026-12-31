/* L'Équipage : chacun son téléphone, chacun son poste. Le serveur arbitre tout (server/src/jeux/equipage.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));document.body.classList.toggle("flying",el.id==="fly");if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",pickV=null,lastNote=0,lastOrder=0,lastEv=0,timers=[];
const face=i=>NG.avatar(P[i],i),later=(f,ms)=>timers.push(setTimeout(f,ms)),plural=(n,a,b)=>`${n} ${n>1?b||a+"s":a}`;
const send=m=>room.send(Object.assign({leg:g&&g.leg},m));
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{if(el.src_!==html){el.src_=html;el.innerHTML=html}};
/* « de Tom », « d'Alice » */
const de=n=>(/^[aeiouyhàâéèêëîïôöùûü]/i.test(n)?"d’":"de ")+n;

/* ---------- Dessins ---------- */
const SHIP='<svg viewBox="0 0 200 124"><g stroke="#16282c" stroke-width="5" stroke-linejoin="round"><path d="M20 34L4 16v56l16-14z" fill="#c8321f"/><path d="M14 46Q34 6 104 6t88 40q-18 40-88 40T14 46z" fill="#fbeed0"/><path d="M62 12Q42 46 62 80l26 5q-18-39 0-78zM118 7q18 39 0 78l28-4q18-35 0-69z" fill="#c8321f"/><path d="M76 85l6 18M138 84l-6 19" fill="none"/><path d="M66 100h82l-10 19H78z" fill="#c8702a"/><path d="M88 104h10v7H88zM106 104h10v7h-10zM124 104h10v7h-10z" fill="#ffe08a" stroke-width="3"/></g><path class="prop" d="M61 98v22" stroke="#16282c" stroke-width="6" stroke-linecap="round"/></svg>';
const ico=d=>`<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const POST={
  chaudiere:["La chaudière",'<path d="M14 26h36v26q0 6-6 6H20q-6 0-6-6zM10 26h44M24 26V14h16v12"/><path d="M32 52q-8-3-6-10 3 2 4 0 0-5 4-7 0 4 3 6 4 7-5 11z" fill="currentColor" stroke="none"/><path d="M28 7q4-4 8 0"/>'],
  gouvernail:["Le gouvernail",'<circle cx="32" cy="32" r="16"/><circle cx="32" cy="32" r="4"/><path d="M32 6v22M32 36v22M6 32h22M36 32h22M14 14l15 15M35 35l15 15M50 14L35 29M29 35L14 50"/>'],
  ballon:["Le ballon",'<path d="M8 26q6-16 24-16t24 16q-6 16-24 16T8 26zM24 11q-8 15 0 30M40 11q8 15 0 30M24 42l2 8M40 42l-2 8M22 50h20l-4 8H26z"/>'],
  cuisine:["La cuisine",'<path d="M12 28h40v18q0 10-10 10H22q-10 0-10-10zM6 34h6M52 34h6M10 28q0-8 22-8t22 8M32 20v-5"/><path d="M22 10q-3-3 0-6M42 10q-3-3 0-6"/>'],
  vigie:["La vigie",'<path d="M8 30l34-16 8 16-34 16zM42 14l6-3 8 17-6 2M8 30l-3 2 7 15 4-1M30 40l-8 18M34 38l10 20"/>'],
  soute:["La soute",'<path d="M8 22h48v32H8zM22 22v-8h20v8M8 36h48M20 22v32M44 22v32"/>'],
  radio:["La radio",'<rect x="8" y="24" width="48" height="32" rx="6"/><circle cx="22" cy="40" r="8"/><path d="M38 34h10M38 42h10M38 49h6M16 24L42 6"/>'],
  infirmerie:["L’infirmerie",'<rect x="7" y="18" width="50" height="38" rx="7"/><path d="M22 18v-8h20v8M32 28v18M23 37h18"/>']
};
const REG={
  calme:["Décollage","Ciel dégagé. Idéal pour trouver vos marques.","Annoncez fort, et dites à qui vous parlez si vous le savez.",'<circle cx="60" cy="50" r="24" fill="#ffd36b"/><path d="M120 90a20 20 0 010-40 30 30 0 0156-6 24 24 0 018 46z" fill="#fff"/>'],
  mouettes:["Le pays des mouettes","Elles adorent se poser sur les commandes.","Touche une mouette deux fois pour la chasser.",'<g fill="#fff" stroke="#16282c" stroke-width="4" stroke-linejoin="round"><path d="M20 60q24-26 40-4 16-22 40 4-22-10-40 8-18-18-40-8zM120 90q18-20 30-3 12-17 30 3-16-8-30 6-14-14-30-6zM130 40q14-16 24-2 10-14 24 2-13-6-24 5-11-11-24-5z"/></g>'],
  brume:["Le banc de brume","La vapeur couvre vos commandes.","Frotte une commande avec le doigt pour l’essuyer.",'<g fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"><path d="M20 40h110M60 64h120M24 88h90M136 88h40"/></g>'],
  baleine:["Le territoire de la baleine","La grande baleine des nuages a le sommeil léger.","Quand elle dort, plus un mot : faites des gestes !",'<path d="M20 74q8-40 70-40 50 0 66 30 10 2 24-22 14 8 6 26-10 20-30 22-20 16-66 16-62 0-70-32z" fill="#5f86c9" stroke="#16282c" stroke-width="5" stroke-linejoin="round"/><path d="M50 66q7 7 14 0" fill="none" stroke="#16282c" stroke-width="5" stroke-linecap="round"/><path d="M96 26q-8-14-20-10M96 26q6-16 18-12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'],
  orage:["Le front orageux","De grosses rafales secouent le dirigeable.","Au signal, tout le monde tient sa poignée en même temps.",'<path d="M54 74a22 22 0 01-2-44 34 34 0 0164-8 28 28 0 0122 52z" fill="#8d9bb0"/><path d="M100 60l-24 34h18l-8 24 34-38h-20l12-20z" fill="#ffd36b" stroke="#16282c" stroke-width="4" stroke-linejoin="round"/>'],
  plaques:["Les vents farceurs","Ils font tomber les plaques des commandes.","Retiens où sont tes commandes : leurs noms vont disparaître.",'<g transform="rotate(-12 100 60)"><rect x="50" y="36" width="100" height="44" rx="8" fill="#e9b44c" stroke="#16282c" stroke-width="5"/><circle cx="62" cy="58" r="4" fill="#16282c"/><path d="M80 58h52" stroke="#16282c" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 13"/></g>'],
  tempete:["La dernière tempête","Mouettes, vapeur, rafales : tout peut arriver.","Le port est juste derrière. Serrez les dents !",'<path d="M44 68a22 22 0 01-2-44 34 34 0 0164-8 28 28 0 0122 52z" fill="#5b6b85"/><path d="M86 56l-20 30h16l-8 22 30-34H88l10-18z" fill="#ffd36b" stroke="#16282c" stroke-width="4" stroke-linejoin="round"/><path d="M116 76q18-20 30-3 12-17 30 3-16-8-30 6-14-14-30-6z" fill="#fff" stroke="#16282c" stroke-width="4" stroke-linejoin="round"/>']
};
const PORT=["Port-Nuage","Saint-Cirrus","Brise-sur-Mer","Montgolfière-les-Bains","Cap Cumulus","Le Col du Zéphyr","L’Aiguille du Vent"];
const PERK={
  gaz:["Regonfler le ballon","+25 d’altitude tout de suite."],huile:["Huiler les commandes","3 secondes de plus pour chaque consigne, à la prochaine étape."],vents:["Acheter la carte des vents","La prochaine étape commence avec un quart du trajet déjà fait."],
  boite:["Ouvrir la boîte noire","Elle dit combien d’incidents de cette étape étaient des sabotages."],outils:["Remplir la caisse à outils","3 coups de clé chacun à la prochaine étape, au lieu d’un."]
};
const GULL='<svg viewBox="0 0 80 60" aria-hidden="true"><g stroke="#16282c" stroke-width="4" stroke-linejoin="round"><path d="M10 34q14-6 24-2 4-20 18-20 14 0 14 14 0 24-26 24-22 0-30-16z" fill="#fff"/><path d="M66 22l12 5-12 4z" fill="#f08a24"/><path d="M20 36q14 12 30 0" fill="#c9d3da"/><path d="M34 50v8M44 50v8" stroke="#f08a24" fill="none"/></g><circle cx="56" cy="22" r="3.500" fill="#16282c"/></svg>';

/* ---------- Réception de l'état ---------- */
function onState(st){
  const old=seen;s=st;g=s.g;P=s.players.map(p=>p.name);
  const id=[s.gid,g.phase,g.leg].join(),fresh=id!==old;seen=id;
  if(fresh){clearAll();pickV=null}
  $("info").textContent=g.phase==="end"||g.phase==="role"?"":`Étape ${g.leg+1}/${g.legs}`;
  ({role,brief,fly,report,vote,final:vote,end})[g.phase](fresh);
}
function clearAll(){timers.forEach(clearTimeout);timers=[];boardKey="";lastOrder=lastEv=0;$("book").classList.add("hide");["gust","count","pause","leak"].forEach(i=>$(i).classList.add("hide"))}

/* ---------- Avant le vol ---------- */
const post=i=>POST[g.postes[i]];
function readyBtn(sec,text){
  const b=$(sec).querySelector(".ready"),on=s.players.flatMap((p,i)=>p.off?[]:[i]),n=on.filter(i=>g.ready[i]).length,mine=g.ready[s.me];
  b.disabled=mine;b.textContent=mine?`On attend les autres (${n} sur ${on.length})`:text;b.onclick=()=>{NG.tap(12);send({t:"ready",p:g.phase})};
}
function role(fresh){
  $("rname").textContent=post(s.me)[0];
  if(fresh){$("rpost").innerHTML=ico(post(s.me)[1]);peek(false);$("rhold").classList.toggle("hide",g.solo);
    $("rnote").textContent=g.solo?"Pas de saboteur dans cette partie : vous gagnez ou vous perdez tous ensemble.":"Regarde ton rôle sans le montrer. Il y a peut-être un saboteur à bord… ou pas."}
  readyBtn("role","À mon poste !");show("role");
}
function peek(on){
  $("rhold").classList.toggle("held",on);
  $("rtext").innerHTML=!on?"Maintiens pour voir ton rôle secret":g.sabo?"<b>Saboteur</b>Fais tomber le dirigeable sans te faire prendre. Tes outils sont dans ton carnet.":"<b>Membre d’équipage</b>Amène le dirigeable à bon port, et ouvre l’œil.";
}
function holder(el,f){
  el.addEventListener("pointerdown",e=>{if(e.button)return;try{el.setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}f(true)});
  ["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>el.addEventListener(t,()=>f(false)));
  el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)f(true)}});el.addEventListener("keyup",()=>f(false));
  el.addEventListener("contextmenu",e=>e.preventDefault());
}
holder($("rhold"),peek);
function brief(fresh){
  const r=REG[g.region],v=g.verdict;
  $("bverdict").innerHTML=!v?"":`<div class="verdict">${v.who<0?"<b>Pas de majorité : personne ne va en cabine.</b>":`${face(v.who)}<b>${esc(P[v.who])} passe la prochaine étape en cabine${v.who===s.me?" (c’est toi)":""}.</b>`}<small>${v.votes.flatMap((x,i)=>x===null?[]:[`${esc(P[i])} : ${x<0?"personne":esc(P[x])}`]).join(", ")}</small></div>`;
  $("btitle").innerHTML=`${r[0]} <small>Étape ${g.leg+1} sur ${g.legs}</small>`;
  if(fresh){$("bregion").className="region r-"+g.region;$("bregion").innerHTML=`<svg viewBox="0 0 200 120" aria-hidden="true">${r[3]}</svg>`}
  $("btext").textContent=`${r[1]} ${r[2]}`;
  $("bperk").textContent=[g.perk&&g.perk!=="boite"&&g.perk!=="gaz"?`Provision : ${PERK[g.perk][0].toLowerCase()}. ${PERK[g.perk][1]}`:"",black()].filter(Boolean).join(" ");
  readyBtn("brief","Prêt à décoller");show("brief");
}
const black=()=>g.black===null||g.black===undefined?"":`La boîte noire est formelle : ${g.black?`${plural(g.black,"sabotage")} pendant la dernière étape.`:"aucun sabotage pendant la dernière étape."}`;

/* ---------- Le vol ---------- */
let boardKey="",pumps={},hum=0;
$("ship").innerHTML=SHIP;
function fly(fresh){
  const key=s.gid+g.leg;
  if(key!==boardKey){boardKey=key;build();$("sky").className="sky r-"+g.region;$("leg").textContent=`${REG[g.region][0]}, ${g.leg+1}/${g.legs}`;lastNote=g.note?g.note.s:0;if(g.wait)countdown(g.wait)}
  $("ship").style.transform=`translate(${g.prog*.01*($("sky").clientWidth-104)}px,${(1-g.alt/100)*42}px) rotate(${g.leaks?5:0}deg)`;
  $("alt").innerHTML=`<b>${g.alt}</b>altitude`;$("alt").setAttribute("aria-label",`Altitude ${g.alt} sur 100, trajet fait à ${g.prog} %`);$("alt").classList.toggle("low",g.alt<30);
  g.board.forEach((c,i)=>paint(i,c));
  drawOrder();event_();feedback();
  $("leak").classList.toggle("hide",!g.leak);tell();
  $("pause").classList.toggle("hide",!g.paused);if(!$("book").classList.contains("hide"))book();
  show("fly");
}
function countdown(ms){
  const c=$("count"),end=Date.now()+ms;c.classList.remove("hide");
  (function step(){const n=Math.ceil((end-Date.now())/1000);if(n<1||g.phase!=="fly"){c.classList.add("hide");return}
    if(n<4&&c.firstChild.textContent!==String(n)){NG.beep(440,.08);NG.fx(c.firstChild,[{transform:"scale(1.6)",opacity:0},{transform:"none",opacity:1}],260)}
    c.firstChild.textContent=n>3?"":n;later(step,100)})();
}
function bar(el,left,span){el.getAnimations().forEach(a=>a.cancel());const k=Math.min(1,left/span);el.style.transform=`scaleX(${k})`;el.animate([{transform:`scaleX(${k})`},{transform:"scaleX(0)"}],{duration:Math.max(1,left),fill:"forwards"})}
let orderEnd=0,said=null;
/* Ligne du bas : dernier message (une seconde et demie), sinon la fuite en cours */
function tell(){
  const m=said&&said.t>Date.now()?said:null,t=$("tell");
  t.textContent=m?m.text:g.leaks?`Fuite de gaz à bord${g.leaks>1?` (${g.leaks})`:""} !`:"";t.className=(m?m.good?"yes":"no":"")+(g.leak?" hide":"");
}
function drawOrder(){
  const o=g.order,t=$("order");
  if(!o){
    if(lastOrder||!$("say").textContent){lastOrder=0;$("say").textContent=g.jail===s.me?"Tu es en cabine : pas de consigne pour toi. Écoute celles des autres.":"…"}
    t.classList.add("idle");t.classList.remove("trap");return;
  }
  const end=Date.now()+o.left;
  if(o.id===lastOrder&&Math.abs(end-orderEnd)<500)return;
  orderEnd=end;bar($("bar"),o.left,o.span);
  if(o.id===lastOrder)return;
  t.querySelectorAll(".toast").forEach(x=>x.remove());lastOrder=o.id;t.classList.remove("idle");t.classList.toggle("trap",o.trap);
  $("say").innerHTML=o.trap?`<small>krrr…</small> ${esc(o.say)} <small>…krrr</small>`:esc(o.say);
  NG.fx(t,[{transform:"translateY(-14px) rotate(-1.500deg)",opacity:0},{transform:"none",opacity:1}],200);NG.tap(8);
}
const SAID={ok:["Bien reçu !",1],rate:["Trop tard…",0],piege:["C’était un piège !",0],evite:["Bien vu, c’était un piège.",1],fait:["Consigne exécutée !",1],aide:["Quelqu’un a tout réparé chez toi.",1],tenu:["Bien tenu !",1],secoue:["Le dirigeable a été secoué !",0]};
function feedback(){
  const n=g.note;if(!n||n.s===lastNote)return;lastNote=n.s;
  const [text,good]=SAID[n.k],f=document.createElement("div");
  /* jamais par-dessus une consigne à lire */
  if(g.order||g.jail===s.me||n.k==="fait"){said={text,good,t:Date.now()+1500};tell();later(()=>g&&g.phase==="fly"&&tell(),1550)}
  else{f.className="toast "+(good?"good":"bad");f.textContent=text;$("order").appendChild(f);later(()=>f.remove(),900)}
  NG.beep(good?n.k==="fait"?760:620:150,good?.09:.22);NG.tap(good?10:60);
  if(!good)NG.fx($("fly"),[{transform:"translateX(-7px)"},{transform:"translateX(7px)"},{transform:"translateX(-4px)"},{transform:"none"}],260);
}

/* Les commandes : construites une fois par étape, puis seulement mises à jour */
function build(){
  pumps={};$("board").className="board n"+g.board.length;$("say").textContent="";
  $("board").innerHTML=g.board.map((c,i)=>`<div class="ctl t-${c.t}" data-c="${i}"><span class="nm">${esc(c.n)}</span>${
    c.t==="s"?`<button type="button" role="switch" class="sw" aria-label="${esc(c.n)}"><i></i><span></span></button>`:
    c.t==="l"?`<div class="lv" role="radiogroup" aria-label="${esc(c.n)}">${[1,2,3,4].map(v=>`<button type="button" role="radio" data-v="${v}">${v}</button>`).join("")}</div>`:
    c.t==="c"?`<button type="button" class="dial" aria-label="${esc(c.n)}"><i></i><span></span></button>`:
    c.t==="p"?`<button type="button" class="push" aria-label="${esc(c.n)}"></button>`:
    `<button type="button" class="pump" aria-label="${esc(c.n)}"><i></i><b>0</b></button>`}</div>`).join("");
}
const tile=i=>$("board").children[i];
function paint(i,c){
  const t=tile(i);if(!t)return;
  if(c.t==="s"){const b=t.querySelector(".sw");b.setAttribute("aria-checked",!!c.v);b.lastChild.textContent=c.w[c.v]}
  if(c.t==="l")t.querySelectorAll(".lv button").forEach(b=>b.setAttribute("aria-checked",+b.dataset.v===c.v));
  if(c.t==="c"){const b=t.querySelector(".dial");b.firstChild.style.transform=`rotate(${(c.v-1)*55}deg)`;b.lastChild.textContent=c.w[c.v]}
  const o=t.querySelector(".out");
  if(!c.out){if(o)o.remove()}
  else if(!o||+o.dataset.id!==c.out){if(o)o.remove();cover(t,"out",`<b>En panne</b><span>Tape 5 fois</span>`,5,()=>send({t:"fix",id:c.out})).dataset.id=c.out;NG.beep(110,.25)}
}
function set(i,v){const c=g.board[i];if(c.t!=="p"&&c.t!=="m"){c.v=v;paint(i,c)}NG.tap(8);send({t:"set",c:i,v})}
$("board").addEventListener("click",e=>{
  const b=e.target.closest(".ctl button");if(!b||b.classList.contains("cover"))return;
  const t=b.closest(".ctl"),i=+t.dataset.c,c=g.board[i];
  if(c.t==="s")set(i,1-c.v);else if(c.t==="l")set(i,+b.dataset.v);else if(c.t==="c")set(i,(c.v+1)%c.w.length);
  else if(c.t==="p"){NG.fx(b,[{transform:"scale(.86)"},{transform:"none"}],180);set(i,1)}
  else{ /* pompe : le compte part quand on s'arrête */
    const p=pumps[i]=pumps[i]||{n:0};p.n++;b.lastChild.textContent=p.n;NG.tap(6);NG.fx(b.firstChild,[{transform:"translateY(9px)"},{transform:"none"}],150);
    clearTimeout(p.t);p.t=setTimeout(()=>{const n=p.n;p.n=0;b.lastChild.textContent="0";if(g&&g.phase==="fly")set(i,n)},850);
  }
});
/* Obstacle posé sur une commande : panne ou mouette, enlevé en n touches */
function cover(t,cls,html,n,done){
  const b=document.createElement("button");b.type="button";b.className="cover "+cls;b.innerHTML=html;t.appendChild(b);
  b.onclick=()=>{NG.tap(8);NG.fx(b,[{transform:"scale(.93) rotate(2deg)"},{transform:"none"}],120);const s=b.querySelector("span");if(--n>0){if(s)s.textContent=`Encore ${n}`;return}b.remove();done()};
  return b;
}
/* Vapeur : on frotte pour l'essuyer */
function steam(t){
  const b=document.createElement("button");b.type="button";b.className="cover steam";b.setAttribute("aria-label","Vapeur à essuyer");t.appendChild(b);let k=1,last=null;
  const wipe=d=>{k-=d;b.style.opacity=Math.max(.15,k);if(k<=0){b.remove();later(()=>{if(g.phase==="fly"&&g.ev&&g.ev.k==="brume"&&g.ev.left>4000&&!t.querySelector(".steam"))steam(t)},4500)}};
  b.onpointerdown=e=>{last=[e.clientX,e.clientY];try{b.setPointerCapture(e.pointerId)}catch(x){/* ignoré */}};
  b.onpointermove=e=>{if(!last)return;wipe(Math.hypot(e.clientX-last[0],e.clientY-last[1])/170);last=[e.clientX,e.clientY]};
  b.onpointerup=b.onpointercancel=()=>{last=null};b.onclick=()=>wipe(.2);
}
/* Événements de la région */
function event_(){
  const e=g.ev,id=e?e.id:0,fresh=id!==lastEv;lastEv=id;
  $("fly").classList.toggle("hush",!!e&&e.k==="baleine");$("board").classList.toggle("blank",!!e&&e.k==="plaques");
  $("gust").classList.toggle("hide",!e||e.k!=="orage");
  if(!e){$("board").querySelectorAll(".gull,.steam").forEach(x=>x.remove());if(fresh)grip(false);return}
  if(e.k==="orage"){
    $("hands").innerHTML=P.map((p,i)=>s.players[i].off?"":`<span class="${e.holds[i]?"on":""}">${face(i)}</span>`).join("");
    if(fresh){bar($("gbar"),e.left,10000);NG.tap(200);NG.beep(90,.5)}return;
  }
  if(!fresh)return;
  const tiles=[...$("board").children];
  if(e.k==="mouettes")NG.shuffle(tiles.slice()).slice(0,Math.ceil(tiles.length*.6)).forEach((t,i)=>later(()=>{if(g.ev&&g.ev.id===id){cover(t,"gull",GULL,2,()=>NG.beep(900,.08));NG.beep(1100,.07)}},i*350));
  if(e.k==="brume")tiles.forEach(steam);
  if(e.k==="baleine"){banner("Chut ! La baleine dort. Des gestes, pas un mot.",e.left)}
  if(e.k==="plaques")banner("Les plaques sont tombées !",2600);
}
function banner(text,ms){$("sky").querySelectorAll(".ban").forEach(x=>x.remove());const b=document.createElement("p");b.className="ban";b.setAttribute("role","status");b.textContent=text;$("sky").appendChild(b);NG.beep(300,.2);later(()=>b.remove(),ms)}
let gripping=false;
function grip(on){if(on===gripping)return;gripping=on;$("grip").classList.toggle("held",on);if(on)NG.tap(20);if(g&&g.ev&&g.ev.k==="orage")send({t:"hold",on})}
holder($("grip"),grip);
/* Fuite chez moi : tenir trois secondes, ou appeler un coup de clé */
holder($("leak"),on=>{clearTimeout(hum);$("leak").classList.toggle("held",on);if(on)hum=setTimeout(()=>{if(g&&g.leak)send({t:"fix",id:g.leak});NG.tap(30)},3000)});

/* ---------- Carnet : le même pour tous à première vue ---------- */
let target=null;
$("bookbtn").onclick=()=>{target=null;book();$("book").classList.remove("hide")};
$("kclose").onclick=()=>$("book").classList.add("hide");
$("book").onclick=e=>{if(e.target===$("book"))$("kclose").onclick()};
NG.quit($("kquit"),()=>{$("book").classList.add("hide");room.leave()});
function book(){
  const jail=g.jail===s.me;
  $("krole").textContent=jail?"Tu es en cabine : ton carnet est confisqué jusqu’à la prochaine escale. Continue d’exécuter les consignes des autres.":"Choisis quelqu’un, puis un outil. L’effet est immédiat.";
  put($("kwho"),jail?"":P.map((p,i)=>i===s.me&&!g.sabo||s.players[i].off?"":`<span role="radio" tabindex="0" data-i="${i}" aria-checked="${i===target}">${face(i)}${esc(p)}</span>`).join(""));
  const no=target===null,t=(k,n,d,off)=>`<button type="button" class="tool" data-k="${k}" ${no||off?"disabled":""}><b>${n}</b><small>${d}</small></button>`;
  put($("ktools"),jail?"":t("kit",`Coup de clé (${g.kits})`,"Répare toutes ses pannes et sa fuite.",!g.kits||target===s.me)+
    (g.sabo?t("panne","Panne","Bloque une de ses commandes.",!g.charge)+t("fuite","Fuite","L’altitude baisse peu à peu.",!g.charge)+t("parasite","Parasites","Sa prochaine consigne sera un piège.",!g.charge):""));
  $("kcharge").textContent=!g.sabo||jail?"":g.charge?plural(g.charge,"sabotage prêt","sabotages prêts"):`Prochain sabotage dans ${Math.ceil(g.chargeIn/1000)} s`;
}
$("kwho").onclick=e=>{const c=e.target.closest("[data-i]");if(c){target=+c.dataset.i;book()}};
$("kwho").onkeydown=e=>{if((e.key==="Enter"||e.key===" ")&&e.target.dataset.i){e.preventDefault();e.target.click()}};
$("ktools").onclick=e=>{const b=e.target.closest("button");if(!b||target===null)return;const k=b.dataset.k;send(k==="kit"?{t:"kit",i:target}:{t:"sab",k,i:target});NG.tap(10);$("book").classList.add("hide")};

/* ---------- Escale ---------- */
function journal(el){
  const L=g.log,li=(ic,t,d)=>`<li>${ic}<span>${t}${d?`<small>${d}</small>`:""}</span></li>`,n=i=>esc(P[i]);
  const out=L.filter(x=>x.k==="rate").map(x=>li(face(x.r)+face(x.p),`« ${esc(x.say)} »`,`Ratée. Lue par ${n(x.r)}, au poste ${de(n(x.p))}.`))
    .concat(L.filter(x=>x.k==="piege").map(x=>li(face(x.r)+face(x.p),`Piège : « ${esc(x.say)} »`,`Lu par ${n(x.r)}, exécuté par ${n(x.p)}.`)))
    .concat(L.filter(x=>x.k==="orage"&&x.out.length).map(x=>li(face(x.out[0]),"Rafale mal tenue",`Il manquait ${x.out.map(n).join(", ")}.`)))
    .concat(L.filter(x=>x.k==="panne"||x.k==="fuite").map(x=>li(face(x.p),`${x.k==="panne"?"Panne":"Fuite"} chez ${n(x.p)}`,"Hasard ou sabotage ? Mystère.")));
  el.innerHTML=out.join("")||"<li><span>Rien à signaler. Une étape parfaite !</span></li>";
}
const gauge=()=>`<i style="transform:scaleX(${g.alt/100})"></i><b>Altitude ${g.alt} sur 100</b>`;
function report(fresh){
  const mine=g.cap===s.me;
  $("ptitle").innerHTML=`Escale à ${PORT[(g.leg+s.gid.charCodeAt(0))%PORT.length]} <small>${plural(g.count,"consigne réussie","consignes réussies")}</small>`;
  $("pgauge").innerHTML=gauge();$("pcap").textContent=mine?"Tu es capitaine de l’escale : choisis une provision.":`${P[g.cap]} est capitaine de l’escale et choisit une provision. Donnez votre avis !`;
  put($("perks"),g.offers.map(k=>`<button type="button" class="tool" data-k="${k}" ${mine?"":"disabled"}><b>${PERK[k][0]}</b><small>${PERK[k][1]}</small></button>`).join(""));
  if(fresh)journal($("plog"));show("report");
}
$("perks").onclick=e=>{const b=e.target.closest("button");if(b){NG.tap(12);send({t:"perk",k:b.dataset.k})}};
function vote(fresh){
  const fin=g.phase==="final",voted=g.mine!==null,n=g.voted.filter(Boolean).length,all=s.players.filter(p=>!p.off).length,cited=i=>g.log.filter(x=>x.k==="rate"&&(x.r===i||x.p===i)).length;
  if(voted)pickV=g.mine;
  $("vtitle").innerHTML=fin?`${g.result==="crash"?"Le dirigeable s’est écrasé !":"Arrivés à bon port !"} <small>Dernière question : qui était le saboteur ?</small>`:"Qui passe la prochaine étape en cabine ?";
  $("vnote").textContent=fin?"Discutez, puis accusez. Il n’y avait peut-être personne.":"En cabine, on ne reçoit plus de consignes et on perd son carnet. Il faut plus de la moitié des votes.";
  $("vblack").textContent=black();
  put($("who"),P.map((p,i)=>i===s.me?"":`<button type="button" role="radio" data-v="${i}" aria-checked="${pickV===i}" ${voted?"disabled":""}>${face(i)}<span>${esc(p)}<small>${s.players[i].off?"absent":g.voted[i]?"a voté":cited(i)?`cité ${cited(i)} fois`:"jamais cité"}</small></span></button>`).join("")+
    `<button type="button" role="radio" data-v="-1" class="none" aria-checked="${pickV===-1}" ${voted?"disabled":""}><span>${fin?"Il n’y avait pas de saboteur":"Personne"}</span></button>`);
  if(fresh)journal($("vlog"));cast();
  if(voted)$("cast").textContent=`On attend les autres (${n} sur ${all})`;
  show("vote");
}
function cast(){$("cast").disabled=pickV===null||g.mine!==null;$("cast").textContent=pickV===null?"Fais ton choix":pickV<0?"Voter : personne":`Voter contre ${P[pickV]}`}
$("who").onclick=e=>{const b=e.target.closest("button");if(!b)return;pickV=+b.dataset.v;NG.tap(6);$("who").querySelectorAll("button").forEach(x=>x.setAttribute("aria-checked",x===b));$("who").src_="";cast()};
$("cast").onclick=()=>{NG.tap(12);send({t:"vote",p:g.phase,v:pickV})};

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host,up=g.result==="arrivee",sab=g.sab,none=sab<0;
  $("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  if(g.result==="arret"){$("etitle").textContent="Le vol est interrompu";$("etext").textContent="Il ne reste pas assez de joueurs pour continuer.";$("esab").innerHTML=none?"":who(sab,"était le saboteur");$("rank").innerHTML="";show("end");return}
  $("etitle").textContent=up?g.found&&!none?"L’équipage triomphe !":"L’équipage arrive à bon port !":none?"Les nuages ont gagné":`${P[sab]} a fait tomber le dirigeable !`;
  $("etext").textContent=g.solo?up?`${plural(g.legs,"étape")} sans saboteur et sans s’écraser : belle équipe.`:`Le dirigeable est tombé à l’étape ${g.leg+1} sur ${g.legs}. Vous repartez ?`:
    none?g.found?"Vous l’aviez deviné : il n’y avait aucun saboteur. Que de la maladresse.":"Il n’y avait aucun saboteur à bord. Vous vous êtes méfiés pour rien !":
    `${g.found?"La majorité l’a démasqué.":"La majorité ne l’a pas démasqué."} ${plural(g.caused,"sabotage")} en tout.`;
  $("esab").innerHTML=g.solo?"":none?"":who(sab,"était le saboteur");
  const o=P.map((_,i)=>i).sort((a,b)=>g.pts[b]-g.pts[a]||g.st[b].faites-g.st[a].faites),top=g.pts[o[0]];
  $("rank").innerHTML=o.map(i=>`<div class="rw ${top&&g.pts[i]===top?"top":""}">${face(i)}<span class="n">${esc(P[i])}<small>${plural(g.st[i].lues,"consigne")} bien transmise${g.st[i].lues>1?"s":""}, ${g.st[i].faites} exécutée${g.st[i].faites>1?"s":""}</small></span><span class="v">${plural(g.pts[i],"pt")}</span></div>`).join("");
  show("end");if(up)NG.confetti(["#e9b44c","#c8321f","#fbeed0","#2f8f8a"]);
  if(room.once(s.gid)){save(up,none)}
}
const who=(i,t)=>`${face(i)}<b>${esc(P[i])} ${t}</b>`;
function save(up,none){
  NG.saveGame("equipage",Object.fromEntries(P.map((p,i)=>[p,g.pts[i]])),Object.fromEntries(P.map((p,i)=>[p,Object.assign({lues:g.st[i].lues,faites:g.st[i].faites,vols:1,ports:up?1:0},i===g.sab?{sab:1,vsab:up?0:1}:g.solo?{}:{accuse:1,juste:g.votes[i]===g.sab?1:0})])));
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const LEGS=[[4,"Court, 4 étapes"],[5,"Normal, 5 étapes"],[7,"Long, 7 étapes"]],TIME={4:20,5:25,7:35};
const opts=()=>({legs:NG.opt("equipage.legs",5),sab:NG.opt("equipage.sab",1),hard:NG.opt("equipage.hard",1)});
room=NG.salon({
  game:"equipage",min:4,only:true,setup:$("setup"),show,options:opts,
  describe:o=>`${o.legs} étapes, environ ${TIME[o.legs]} minutes, vol ${["tranquille","normal","corsé"][o.hard]}. ${["Pas de saboteur.","Un saboteur se cache peut-être à bord.","Un saboteur se cache à bord."][o.sab]} 4 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{clearAll();s=g=null;seen="";$("info").textContent="";document.body.classList.remove("flying")}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
const MASK=ico('<path d="M14 26q18-12 36 0v10q-6 10-13 4-5-4-10 0-7 6-13-4z"/><path d="M21 31h7M36 31h7"/>');
NG.panel({
  rules:{
    but:"Amenez le dirigeable à bon port sans qu’il s’écrase. Mais un saboteur se cache peut-être à bord.",
    pas:[
      ["Lis et écoute","Chacun tient un poste du dirigeable sur son téléphone. Tes consignes, elles, concernent les commandes des autres : lis-les à voix haute, et écoute celles qui sont pour toi."],
      ["Volez","Une consigne réussie fait avancer le dirigeable, une consigne ratée lui fait perdre de l’altitude. À zéro, il s’écrase."],
      ["À chaque escale","Le journal de bord dit quelles consignes ont été ratées, puis vous pouvez envoyer quelqu’un en cabine pour une étape."]
    ],
    plus:[
      ["Une consigne qui grésille (krrr…)","C’est un piège : ne la lis pas."],
      ["Pannes et fuites","Pannes : tape dessus pour réparer. Fuite : maintiens le bouton rouge, ou demande un coup de clé, dans le carnet des autres."],
      ["Le saboteur","Il peut se taire, se tromper exprès, ou provoquer des incidents depuis son carnet."],
      ["Les points","4 pour chaque membre d’équipage si vous arrivez, 2 pour une accusation finale juste. Le saboteur en gagne 6 si le dirigeable s’écrase, et 2 si la majorité ne l’a pas démasqué."]
    ]
  },
  roles:{label:"Voir les 2 rôles",faces:[ico(POST.gouvernail[1]),MASK],tabs:[["Rôles",()=>[
    {note:"Il y a peut-être un saboteur à bord… ou pas. Cela dépend aussi des réglages."},
    {a:ico(POST.gouvernail[1]),n:"Membre d’équipage",t:"Amène le dirigeable à bon port, et ouvre l’œil. Dans son carnet, un coup de clé répare toutes les pannes et la fuite de quelqu’un."},
    {a:MASK,n:"Saboteur",t:"Fait tomber le dirigeable sans se faire prendre. Il a aussi un coup de clé, et trois sabotages :\n• Panne : bloque une commande de quelqu’un.\n• Fuite : l’altitude baisse peu à peu.\n• Parasites : la prochaine consigne de quelqu’un sera un piège."}
  ]]]},
  options:[{id:"equipage.legs",label:"Durée",def:5,choices:LEGS},{id:"equipage.sab",label:"Saboteur",def:1,choices:[[1,"Peut-être"],[2,"À coup sûr"],[0,"Jamais"]]},{id:"equipage.hard",label:"Difficulté",def:1,choices:[[0,"Tranquille"],[1,"Normale"],[2,"Corsée"]]}],
  onChange:()=>{if(room)room.sync()}
});
