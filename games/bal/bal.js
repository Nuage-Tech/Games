/* Bal masqué : deux clans et des solitaires se cachent sous les masques. Le serveur arbitre tout (server/src/jeux/bal.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,sel=null,mode="",card="",flipped=false,lastLog=0,lastKnow=0,queue=[],showing=0,sheetOf=null,from=0;
const plural=(n,a,b)=>`${n} ${n>1?b||a+"s":a}`,fel=n=>plural(n,"fêlure");
/* Espace insécable avant « : ; ! ? », pour ne jamais commencer une ligne par un signe */
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html;return true}};
const send=m=>{NG.tap(10);room.send(Object.assign({p:g.phase,r:g.step},m))};
const N=i=>`<b>${esc(P[i])}</b>`,me=i=>i===s.me,Who=i=>me(i)?"<b>Tu</b>":N(i),v=(i,tu,il)=>me(i)?tu:il,to=i=>me(i)?"toi":N(i),de=i=>/^[aeiouyhàâéèêëîïôöùûü]/i.test(P[i])?`d’${N(i)}`:`de ${N(i)}`,of=i=>me(i)?"ton masque":`le masque ${de(i)}`;
const up=()=>P.flatMap((_,i)=>g.broken[i]?[]:[i]),clanOf=i=>g.seen[i]?GUESTS[g.seen[i]].c:"";
const TO={boudoir:"au Boudoir",vestiaire:"au Vestiaire",bal:"à la Salle de bal",jardin:"au Jardin d’hiver",terrasse:"sur la Terrasse",miroirs:"à la Galerie des miroirs"};
const low=k=>GUESTS[k].n.replace(/^L/,"l"),obj=k=>`<b>${ITEM[k].n}</b>`,mineTurn=()=>g.turn===s.me,here=()=>g.rooms[g.pos[g.turn]];

/* ---------- Carnet : soupçons gardés sur ce téléphone, partie par partie ---------- */
const notes=()=>{const n=NG.store.get("bal.carnet",null);return n&&n.gid===s.gid?n.m:{}};
const note=(i,c)=>{const m=notes();if(c)m[i]=c;else delete m[i];NG.store.set("bal.carnet",{gid:s.gid,m})};

/* ---------- Récit ---------- */
function tell(e){
  const {a,b,d}=e,fix=x=>x<0?`${fel(-x)} en moins`:x>0?fel(x):"sans effet";
  switch(e.k){
    case "round":return d?`<b>${e.last?"Dernier tour avant l’aube.":"Minuit a sonné."}</b> Ceux qui sont encore masqués se fêlent de ${d} au début de leur tour.`:e.soon?"<b>Minuit approche.</b> Au prochain tour de table, ceux qui sont encore masqués se fêleront.":"";
    case "toll":return `Minuit : ${of(b)} se fêle de ${d}.`;
    case "move":return `${Who(a)} ${v(a,"vas","va")} ${TO[g.rooms[e.r]]}.`;
    case "away":return `${N(a)} est absent : on passe son tour.`;
    case "nothing":return `${Who(a)} ne ${v(a,"fais","fait")} rien dans la salle.`;
    case "item":return e.item?`${Who(a)} ${v(a,"prends","prend")} un objet : ${obj(e.item)}.`:"Il n’y a plus un seul objet.";
    case "steal":return `${Who(a)} ${v(a,"dérobes","dérobe")} à ${to(b)} : ${obj(e.item)}.`;
    case "mend":return `${Who(a)} ${v(a,"répares","répare")} ${a===b?v(a,"ton masque","son propre masque"):of(b)} : ${d?fix(d):"il était intact"}.`;
    case "pot":return `Un pot de fleurs tombe de la Terrasse sur ${to(b)} : ${d?fix(d):"la cape protège"}.`;
    case "letter":return `Billet ${me(a)?"de toi":de(a)} pour ${to(b)} : ${e.item?`${v(b,"tu donnes","il coûte")} ${obj(e.item)}`:d?fix(d):"rien ne se passe"}.`;
    case "duel":return `Duel ${me(a)?"de toi":de(a)} contre ${to(b)} : ${GEST[e.x].n}${e.foil?`, bien contrée. ${e.back?`${me(a)?"Ton masque":N(a)} se fêle de 1.`:"Sans dégât."}`:`. ${e.d?`${me(b)?"Ton masque":N(b)} se fêle de ${e.d}.`:"L’éventail protège."}`}${e.item?` ${Who(a)} ${v(a,"gagnes","gagne")} ${obj(e.item)}.`:""}`;
    case "broken":return `<b>${me(b)?"Ton masque":"Le masque "+NG.de(esc(P[b]))} se brise.</b> C’était ${low(e.char)}${e.by>=0&&e.loot.length?` ; ses objets vont à ${to(e.by)}`:""}.`;
    case "colle":return `La colle d’or sauve ${of(b)}, à un éclat près.`;
    case "open":return `<b>${me(a)?"Tu tombes":esc(P[a])+" tombe"} le masque :</b> ${me(a)?"tu es":"c’est"} ${low(e.char)}, ${CLAN[GUESTS[e.char].c].un}.`;
    case "power":return g.seen[a]==="horloger"?`${Who(a)} ${v(a,"arrêtes","arrête")} le temps : personne ne peut ${me(a)?"te":"le"} viser jusqu’à son prochain tour.`:`${GUESTS[g.seen[a]].n} agit sur ${of(b)} : ${fix(d)}.`;
    case "throw":return `De la loge, ${me(a)?"<b>tu</b>":N(a)} ${v(a,"lances","lance")} ${e.v>0?"une rose":"un citron"} à ${to(b)} : ${d?fix(d):"sans effet"}.`;
    case "surprise":return `Surprise pour ${to(a)} : ${SURPRISE[e.s].n.replace(/ ?!$/,"")}. ${e.item?`${obj(e.item)}.`:SURPRISE[e.s].d}`;
    case "gone":return `${N(a)} quitte le bal. C’était ${low(e.char)}.`;
  }
  return "";
}
function fact(k){
  if(k.k==="valet")return `Le valet t’a soufflé que ${N(k.b)} est <b>${CLAN[k.clan].un}</b>.`;
  const l=LETTER[k.card];
  return k.k==="sent"?`${N(k.b)} ${k.yes?"est bien":"n’est pas"} ${/masque/.test(l.w)?"sous ":""}<b>${l.w}</b>, selon ton billet.`:`Un billet ${de(k.b)} demandait si tu es <b>${l.w.replace("un masque","un invité au masque")}</b> : ${k.yes?"oui":"non"}.`;
}

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.step].join(),fresh=id!==seen,first=st.fresh||!s||s.gid!==st.gid;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(first){flipped=false;lastLog=g.log.length?g.log[g.log.length-1].id:0;lastKnow=g.know.length;queue=[];hush();from=0;close()}
  if(fresh){sel=null;mode="";card="";if($("sheet").dataset.k==="choice"||$("sheet").dataset.k==="letter")close()}
  if(fresh&&(g.phase==="move"||g.phase==="loge"))from=Math.max(0,(g.log.filter(e=>e.k==="round"||e.k==="toll").pop()||{id:0}).id-1,...g.log.filter(e=>e.k==="move"&&e.id<=lastLog).map(e=>e.id));
  endAt=Date.now()+g.left;clearInterval(clock);tickClock();if(g.phase!=="end"&&!g.paused)clock=setInterval(tickClock,250);
  $("pause").classList.toggle("hide",!g.paused);
  $("title").textContent=g.phase==="role"||g.phase==="end"?"Bal masqué":g.toll?(g.round===g.dawn-1?"Dernier tour":"Minuit a sonné"):`Tour ${g.round}, minuit au ${g.night}e`;
  if(g.phase==="role")brief();else if(g.phase==="end"){news(first);end(fresh)}
  else{
    if(fresh&&!first&&mineTurn()&&(g.phase==="move"||g.phase==="loge")){NG.beep(660,.15);setTimeout(()=>NG.beep(880,.2),140);NG.tap(60)}
    play();duel(fresh);news(first);letter();
    if(fresh&&g.phase==="act"&&mineTurn())choose();
  }
  if(!fresh&&sel!==null&&(mode||g.phase!=="move")&&!can().includes(sel)){sel=null;if(g.phase!=="end"&&g.phase!=="role")play()}
  if($("sheet").dataset.k==="reveal"&&!g.canOpen)close();
  if(sheetOf!==null&&!$("sheet").classList.contains("hide")){if(sheetOf===s.me)mine();else guest(sheetOf)}
}
let beeped=false;
function tickClock(){
  const i=$("info");if(!g||g.phase==="end"||g.phase==="rest"||g.phase==="hit"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000)),t=NG.mmss(n);NG.text(i,t);i.classList.toggle("late",n<=10);
  const c=$("duel").querySelector(".ct");if(c)NG.text(c,t);
  if(n<=8&&!beeped&&g.wait.includes(s.me)){beeped=true;NG.beep(520,.12);NG.tap(40)}if(n>8)beeped=false;
}

/* ---------- Invitation ---------- */
/** Carte d'identité : clan, but et pouvoir. */
function idCard(k,tag,extra){
  const x=GUESTS[k];
  return `<${tag} class="id ${x.c}" ${extra||""}>${crest(x.c)}<b>${x.n}</b><small>${CLAN[x.c].un}, masque de ${x.hp} éclats</small><p><b>Ton but :</b> ${x.goal||CLAN[x.c].goal}${g.ward!==undefined?` Ton protégé est ${N(g.ward)}.`:""}<br><b>Pouvoir :</b> ${x.p}</p></${tag}>`;
}
function brief(){
  const f=$("flip"),i=s.me;f.className=flipped?`id ${GUESTS[g.char].c}`:"flip";
  put(f,flipped?idCard(g.char,"div").replace(/^<div[^>]*>|<\/div>$/g,""):`${mask(i,0)}<strong>Ton invitation secrète</strong>Cache ton écran, puis touche pour la lire.`);
  const [l,c,x]=g.mix;
  put($("how"),[
    [`<span class="pic">${crest("L")}</span>`,`<b>${plural(l,"Lion")}, ${plural(c,"Corbeau","Corbeaux")}${x?`, ${plural(x,"solitaire")}`:""}.</b> Chaque clan veut briser les masques de l’autre, mais personne ne sait qui est qui.`],
    [`<span class="pic">${scene("boudoir")}</span>`,"<b>À ton tour, change de salle</b> et profite d’elle. Le Boudoir sert à démasquer les autres sans qu’ils puissent mentir… sauf un."],
    [`<span class="pic">${art(2)}</span>`,"<b>Puis défie quelqu’un de ton étage</b>, si tu veux. Trois gestes au choix : s’il devine le tien, il le contre."],
    [`<span class="pic">${mask(i,6,{broken:true})}</span>`,"<b>Un masque trop fêlé se brise</b> et dévoile l’identité. Tu continues alors depuis la loge, et ton clan peut encore gagner."]
  ].map(([a,b])=>`<li>${a}<span>${b}</span></li>`).join(""));
  const b=$("ready"),ok=g.wait.includes(i);b.disabled=!flipped||!ok;
  const on=s.players.flatMap((p,j)=>p.off||g.gone[j]?[]:[j]);
  b.textContent=!ok?`On attend les autres (${on.filter(j=>!g.wait.includes(j)).length} sur ${on.length})`:flipped?"J’entre au bal":"Lis d’abord ton invitation";show("brief");
}
$("flip").onclick=()=>{flipped=!flipped;NG.tap(12);brief();NG.fx($("flip"),[{transform:"rotateY(80deg)"},{transform:"none"}],260)};
$("ready").onclick=()=>send({t:"ready"});

/* ---------- Palais et invités ---------- */
/** Invités que l'on peut désigner en ce moment. */
function can(){
  if(!mineTurn()||g.paused)return [];
  const free=up().filter(i=>i!==s.me&&!g.guard[i]);
  if(mode==="power")return g.char==="dogaresse"?up():free;
  if(g.phase==="duel")return g.aim;if(g.phase==="loge")return up();
  if(g.phase==="act")return here()==="jardin"?up():here()==="terrasse"||(here()==="boudoir"&&card)?free:[];
  return [];
}
function play(){
  show("play");
  const old={};$("house").querySelectorAll("[data-g]").forEach(e=>old[e.dataset.g]=e.getBoundingClientRect());
  const moving=g.phase==="move"&&mineTurn()&&!mode,l=can(),alive=up();
  $("house").classList.toggle("pick",moving);
  const R=g.rooms.map((r,k)=>{
    const who=alive.filter(i=>g.pos[i]===k),t=who.length>5?32:who.length>3?36:44,ok=moving&&g.offer.includes(k);
    return `<button type="button" class="room ${ok?"can":""} ${ok&&sel===k?"sel":""}" data-r="${k}" ${ok?"":"disabled"} aria-label="${ROOM[r].n}, étage ${3-(k>>1)}${who.length?" : "+esc(who.map(i=>P[i]).join(", ")):""}">${scene(r)}<span class="crowd" style="--t:${t}px">${who.map(i=>`<i data-g="${i}" class="${i===g.turn?"now":""}">${mask(i,g.cracks[i])}</i>`).join("")}</span><span class="nm">${ROOM[r].n.replace(/^(Le|La) /,"")}</span></button>`}).join("");
  if(put($("house"),ROOF+R+WATER))$("house").querySelectorAll("[data-g]").forEach(e=>{
    const o=old[e.dataset.g],r=e.getBoundingClientRect();if(!o||Math.hypot(o.left-r.left,o.top-r.top)<30)return;
    const c=e.cloneNode(true);c.style.cssText=`position:fixed;z-index:30;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;pointer-events:none`;c.firstElementChild.style.cssText=`width:${r.height}px;height:${r.height}px`;c.className="";
    const f=NG.fx(document.body.appendChild(c),[{transform:`translate(${o.left-r.left}px,${o.top-r.top}px)`},{transform:`translate(${(o.left-r.left)/2}px,${(o.top-r.top)/2-26}px) scale(1.25)`},{transform:"none"}],620,"ease-in-out");
    if(!f)return c.remove();e.style.visibility="hidden";f.onfinish=f.oncancel=()=>{c.remove();e.style.visibility=""};
  });
  const m=notes();$("guests").classList.toggle("pick",l.length>0);
  put($("guests"),P.map((p,i)=>{
    const c=i===s.me?"":clanOf(i),may=c||i===s.me?"":m[i],n=g.items[i].length,hp=i===s.me?`<small>/${GUESTS[g.char].hp}</small>`:SHARD;
    return `<button type="button" class="guest ${i===s.me?"me":""} ${i===g.turn?"turn":""} ${g.broken[i]?"out":""} ${g.gone[i]?"off":""} ${l.includes(i)?"can":""} ${l.includes(i)&&sel===i?"sel":""}" data-i="${i}" aria-label="${esc(p)}, ${g.broken[i]?"masque brisé":fel(g.cracks[i])}${n?", "+plural(n,"objet"):""}${c?", "+CLAN[c].un:may?", noté "+CLAN[may].un:""}">${mask(i,g.cracks[i],{broken:!!g.broken[i]})}<span class="v">${g.broken[i]?"":`<span>${g.cracks[i]}${hp}</span>`}${n?`<span class="it">+${n}</span>`:""}${c||may?crest(c||may).replace('class="crest"',`class="crest ${c?"":"may"}"`):""}</span><span class="n">${i===s.me?"Toi":esc(p)}</span></button>`}).join(""));
  desk(l);
}
$("house").onclick=e=>{const b=e.target.closest(".can");if(!b)return;sel=+b.dataset.r;NG.tap(8);play()};
$("guests").onclick=e=>{const b=e.target.closest("[data-i]");if(!b)return;const i=+b.dataset.i;NG.tap(8);if(can().includes(i)){sel=sel===i?null:i;play()}else if(i===s.me)mine();else guest(i)};

const btn=(k,t,cls,off)=>`<button type="button" data-k="${k}" class="${cls||""}" ${off?"disabled":""}>${t}</button>`;
function desk(l){
  let h="",t="",k="";const t0=g.turn,who=t0===s.me,name=sel!==null?esc(P[sel]):"",item=x=>g.items[s.me].includes(x);
  if(who&&mode==="power"){
    h=GUESTS[g.char].use;t=`<p>${g.char==="dogaresse"?"Touche l’invité dont tu répares le masque de 4. Tu peux te choisir.":"Touche l’invité dont tu fêles le masque de 3."}</p>`;
    k=btn("power",sel!==null?(sel===s.me?"Pour toi":`Viser ${name}`):"Choisis un invité","",sel===null)+btn("back","Annuler","alt small");
  }else if(who&&g.phase==="move"){
    const r=sel!==null&&g.rooms[sel],near=r?up().filter(i=>i!==s.me&&g.pos[i]>>1===sel>>1):[];
    h=r?ROOM[r].n:"À toi de jouer";t=r?`<p>${ROOM[r].d}. À l’étage : ${near.length?near.map(N).join(", "):"personne"}.</p>`:"<p>Choisis une salle éclairée. Ensuite, tu pourras défier quelqu’un de l’étage.</p>";
    k=btn("go",r?`Aller ${TO[r]}`:"Touche une salle","",!r);
  }else if(who&&g.phase==="act"){
    const r=here();h=ROOM[r].n;
    if(r==="jardin"){t="<p>De qui répares-tu le masque de 2 ? Tu peux te choisir. Attention, tout le monde le verra.</p>";k=btn("aim",sel!==null?(sel===s.me?"Réparer le mien":`Réparer ${name}`):"Choisis un invité","",sel===null)+btn("pass","Passer","alt small")}
    else if(r==="terrasse"){t="<p>Sur qui fais-tu tomber un pot de fleurs ? Son masque se fêle de 2.</p>";k=btn("aim",sel!==null?`Viser ${name}`:"Choisis un invité","",sel===null)+btn("pass","Passer","alt small")}
    else if(r==="boudoir"&&card){t=`<p>« ${LETTER[card].t} » À qui l’envoies-tu ?</p>`;k=btn("aim",sel!==null?`Envoyer à ${name}`:"Choisis un invité","",sel===null)+btn("choose","Changer","alt small")}
    else{t="<p>Fais ton choix.</p>";k=btn("choose","Voir le choix")}
  }else if(who&&g.phase==="duel"){
    h=l.length?"Un duel ?":"Personne à défier";const more=1*item("canne")+(g.items[s.me].filter(x=>x==="canne").length>1);
    t=l.length?`<p>Touche ton adversaire${l.some(i=>g.pos[i]>>1!==g.pos[s.me]>>1)?"":", à ton étage"}. S’il contre, ${item("gant")?"ton gant te protège":"ton masque se fêle"}.${more?` Canne-épée : ${more} de plus.`:""}</p>`:"<p>Tu peux encore te servir de ta carte.</p>";
    k=(l.length?btn("duel",sel!==null?`Défier ${name}`:"Choisis un invité","",sel===null):"")+btn("pass","Finir","alt"+(l.length?" small":""));
  }else if(who&&g.phase==="loge"){
    h="Tu joues depuis la loge";const n=g.char==="revenant"?2:1;t=`<p>${sel!==null?`Pour ${sel===s.me?"toi":N(sel)} : une rose répare ${n}, un citron fêle de ${n}.`:"Choisis un invité, puis lance-lui une rose ou un citron."}</p>`;
    k=btn("rose",`${art("rose")} Rose`,"",sel===null)+btn("citron",`${art("citron")} Citron`,"",sel===null)+btn("pass","Passer","alt small");
  }else{
    h=g.phase==="rest"?"Fin du tour":g.phase==="letter"?(me(g.mail.a)?`${P[g.mail.b]} lit ton billet…`:`${P[g.mail.b]} lit un billet…`):who?"Ton tour":g.phase==="loge"?`${P[t0]}, depuis la loge`:`Tour ${NG.de(P[t0])}`;
    t=last(6)||`<p>${esc(P[t0])} choisit une salle.</p>`;
  }
  const h2=nb(h);if($("head").textContent!==h2)$("head").textContent=h2;
  $("reveal").classList.toggle("hide",!g.canOpen);const go=g.canUse;$("mine").classList.toggle("go",!!(who&&go&&(g.phase==="move"||g.phase==="duel")));
  if(put($("say"),t))$("say").scrollTop=k?0:1e6;put($("keys"),k);
}
/** Ce qui s'est passé pendant ce tour, ou la dernière chose arrivée. */
function last(n){const all=g.log.map(e=>[e.id,tell(e)]).filter(x=>x[1]),now=all.filter(x=>x[0]>from),l=(now.length&&n>1?now:all).slice(-n);return l.map(x=>`<p>${x[1]}</p>`).join("")}
$("mine").onclick=()=>mine();$("reveal").onclick=()=>reveal();
/** Tomber le masque : le pouvoir, le risque, puis la confirmation. Possible à tout moment, même en plein duel. */
function reveal(){
  if(!g.canOpen)return;sheetOf=null;
  open_("reveal","Tomber le masque ?",`<p class="note" style="margin-bottom:10px">Tout le monde saura qui tu es, jusqu’à la fin. En échange, ${g.char==="faussaire"||g.char==="revenant"?"":"ton pouvoir s’active et "}minuit ne te fêle plus.${g.char==="faussaire"?" Mais tu ne pourras plus mentir aux billets.":g.char==="revenant"?" Mais tu as besoin que ton masque se brise vite.":""}</p>${idCard(g.char,"div")}`,
    `<div class="pair wide">${btn("open","Oui, je me révèle","sure")}${btn("close","Pas encore","alt")}</div>`);
}
$("keys").onclick=e=>{
  const b=e.target.closest("button[data-k]");if(!b||b.disabled)return;
  ({go:()=>send({t:"go",room:sel}),aim:()=>send({t:"aim",b:sel,...(card?{card}:{})}),duel:()=>send({t:"duel",b:sel}),pass:()=>send({t:"pass"}),rose:()=>send({t:"throw",v:1,b:sel}),citron:()=>send({t:"throw",v:-1,b:sel}),
    power:()=>{send({t:"power",b:sel});mode="";sel=null},back:()=>{mode="";sel=null;play()},choose:()=>choose()})[b.dataset.k]();
};

/* ---------- Volets ---------- */
function open_(kind,title,body,keys){const x=$("sheet");x.dataset.k=kind;x.classList.remove("hide");put($("stitle"),title);const top=put($("sbody"),body);put($("skeys"),keys||"");if(top&&kind!=="mine"&&kind!=="guest")x.firstChild.scrollTop=0}
function close(){$("sheet").classList.add("hide");$("sheet").dataset.k="";sheetOf=null}
const itemRow=(k,tag,extra)=>`<${tag||"div"} ${extra||""}>${art(k)}<b>${ITEM[k].n}</b><small>${ITEM[k].d}</small></${tag||"div"}>`;
function choose(){
  const r=here();sheetOf=null;
  if(r==="boudoir"&&g.hand)open_("choice","Quel billet envoies-tu ?",`<p class="note">Son destinataire le lira en secret. Toi seul sauras s’il tombe juste.</p><div class="lot" style="margin-top:12px">${g.hand.map(c=>`<button type="button" class="bill" data-card="${c}"><b>« ${LETTER[c].t} »</b>Vise <b style="display:inline;font:inherit;font-weight:800">${LETTER[c].w}</b> : si c’est vrai, ${LETTER[c].e}.</button>`).join("")}</div>`,btn("pass","Ne rien envoyer","alt"));
  else if(r==="vestiaire"&&g.hand)open_("choice",g.hand.length>1?"Prends un objet":"Le dernier objet",`<div class="lot">${g.hand.map((x,k)=>itemRow(x,"button",`type="button" data-take="${k}"`)).join("")}</div>`);
  else if(r==="miroirs")open_("choice","Que dérobes-tu ?",`<div class="lot">${up().filter(i=>i!==s.me).flatMap(i=>g.items[i].map(x=>`<button type="button" data-b="${i}" data-item="${x}">${art(x)}<b>${ITEM[x].n}, à ${esc(P[i])}</b><small>${ITEM[x].d}</small></button>`)).join("")||'<p class="note">Plus personne n’a d’objet.</p>'}</div>`,btn("pass","Ne rien dérober","alt"));
}
function mine(){
  sheetOf=s.me;const x=GUESTS[g.char],w=g.char==="horloger"||mineTurn()&&(g.phase==="move"||g.phase==="duel"),n=x.hp-g.cracks[s.me];
  const act=g.canUse&&w?btn("use",x.use):g.canOpen?btn("reveal","Tomber le masque"):"";
  open_("mine","Ma carte",idCard(g.char,"div")+`<p class="note">${g.broken[s.me]?"Ton masque est brisé. Tu joues depuis la loge.":`Il reste ${plural(n,"éclat")} à ton masque. ${g.seen[s.me]?"Tout le monde connaît ton identité.":"Personne ne connaît ton identité."}${g.canUse&&!w?" Tu pourras utiliser ton pouvoir à ton tour.":""}`}</p>
    ${g.items[s.me].length?`<h3>Mes objets</h3><div class="lot">${g.items[s.me].map(k=>itemRow(k)).join("")}</div>`:""}
    ${g.know.length?`<h3>Ce que je sais</h3><div class="known">${g.know.slice().reverse().map(k=>`<p>${fact(k)}</p>`).join("")}</div>`:""}
    <h3>Tous les invités possibles</h3>${cast(Object.keys(GUESTS))}${btn("tout","Voir leurs buts et leurs pouvoirs","alt")}<h3>Tout ce qui s’est passé</h3><div class="known">${g.log.slice().reverse().map(tell).filter(Boolean).map(t=>`<p>${t}</p>`).join("")||"<p>Le bal commence à peine.</p>"}</div><button type="button" class="alt leave" data-k="quit"><span class="q1">Quitter le bal</span><span class="q2">Vraiment quitter ?</span></button>`,
    act?`<div class="pair wide">${act}${btn("close","Fermer","alt")}</div>`:btn("close","Fermer","alt"));
}
const cast=l=>`<div class="cast">${l.map(k=>`<span class="${GUESTS[k].c}">${crest(GUESTS[k].c)}${GUESTS[k].n}<em>${GUESTS[k].hp}</em></span>`).join("")}</div>`;
function guest(i){
  sheetOf=i;const c=g.seen[i],m=notes()[i]||"",facts=g.know.filter(k=>k.b===i&&k.k!=="got").reverse(),others=g.seen.filter((x,j)=>x&&j!==i);
  const may=Object.keys(GUESTS).filter(k=>k!==g.char&&!others.includes(k)&&GUESTS[k].hp>g.cracks[i]&&(!m||GUESTS[k].c===m)&&(GUESTS[k].c!=="S"||g.mix[2]));
  open_("guest",`${mask(i,g.cracks[i],{broken:!!g.broken[i]})}${esc(P[i])}`,`<p class="note">${g.broken[i]?"Masque brisé.":`${g.cracks[i]?fel(g.cracks[i])+" sur son masque.":"Masque intact."} ${ROOM[g.rooms[g.pos[i]]].n}.${g.guard[i]?" On ne peut pas le viser pour l’instant.":""}`}</p>
    ${c?`<h3>Son identité</h3>${idCard(c,"div").replace("Ton but :","Son but :").replace(/ Ton protégé est .*?<br>/,"<br>")}`:
    `<h3>Mon carnet : je crois que c’est…</h3><div class="marks" role="radiogroup" aria-label="Mon soupçon">${["L","C","S",""].filter(k=>k!=="S"||g.mix[2]).map(k=>`<button type="button" role="radio" aria-checked="${k===m}" data-mark="${k}">${k?crest(k)+CLAN[k].un:"<i>?</i>Je ne sais pas"}</button>`).join("")}</div>`}
    ${facts.length?`<h3>Ce que je sais</h3><div class="known">${facts.map(k=>`<p>${fact(k)}</p>`).join("")}</div>`:""}
    ${g.items[i].length?`<h3>Ses objets</h3><div class="lot">${g.items[i].map(k=>itemRow(k)).join("")}</div>`:""}
    ${c?"":`<h3>Qui cela peut être</h3><p class="note" style="text-align:left;margin-bottom:7px">Le chiffre donne les éclats du masque : il est forcément plus grand que ses fêlures.</p>${cast(may)}`}`,btn("close","Fermer","alt"));
}
$("sheet").onclick=e=>{
  const k=$("sheet").dataset.k;if(e.target===$("sheet")){if(k!=="letter")close();return}
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;NG.tap(8);
  if(d.mark!==undefined){note(sheetOf,d.mark);guest(sheetOf);play();return}
  if(d.card){card=d.card;sel=null;close();play();return}
  if(d.take!==undefined){send({t:"take",k:+d.take});close();return}
  if(d.item){send({t:"aim",b:+d.b,item:d.item});close();return}
  if(d.k==="reveal"){reveal();return}
  if(d.k==="open"||d.k==="quit"){
    if(!b.classList.contains("sure")){b.classList.add("sure");setTimeout(()=>b.classList.remove("sure"),2600);return}
    close();if(d.k==="quit")room.leave();else send({t:"open"});return;
  }
  ({close,tout:()=>aide.open("roles"),pass:()=>{send({t:"pass"});close()},read:()=>{send({t:"read"});close()},yes:()=>{send({t:"read",v:true});close()},no:()=>{send({t:"read",v:false});close()},
    use:()=>{close();if(g.char==="dogaresse"||g.char==="apothicaire"){mode="power";sel=null;play()}else send({t:"power"})}})[d.k]?.();
};
document.addEventListener("keydown",e=>{if(e.key!=="Escape"||!g)return;if(showing)hush(true);else if(!$("sheet").classList.contains("hide")){if($("sheet").dataset.k!=="letter")close()}else if(sel!==null||mode){sel=null;mode="";play()}});
/** Le billet que je viens de recevoir. */
function letter(){
  if(g.phase!=="letter"||g.mail.b!==s.me)return;
  if($("sheet").dataset.k==="letter")return;
  const l=LETTER[g.mail.card],{yes,lie}=g.mail;NG.beep(740,.2);NG.tap(40);sheetOf=null;
  open_("letter",`Un billet ${NG.de(esc(P[g.mail.a]))}`,`<div class="letter"><q>${l.t}</q>Vise <b>${l.w}</b> : si c’est vrai, ${l.e.replace("son masque","ton masque").replace("il te donne un objet, ou se fêle de 1 s’il n’en a pas","tu donnes un objet, ou ton masque se fêle de 1 si tu n’en as pas").replace(/^il se fêle/,"ton masque se fêle")}.</div>
    <p class="verdict">${lie?"Faussaire, tu réponds ce que tu veux.":yes?"C’est vrai : le billet fait effet.":"C’est faux : rien ne se passe."}</p><p class="note">${lie?`En vérité, la réponse serait « ${yes?"oui":"non"} ».`:`${esc(P[g.mail.a])} le saura, mais pas les autres.`}</p>`,
    lie?`<div class="pair">${btn("yes","C’est vrai")}${btn("no","C’est faux","alt")}</div>`:btn("read","J’ai lu"));
}

/* ---------- Duel ---------- */
const HIT={1:"fêle de 1",2:"fêle de 2",3:"fêle de 3"};
function duel(fresh){
  const x=$("duel"),on=g.phase==="clash"||g.phase==="hit";x.classList.toggle("hide",!on);if(!on)return;
  if(fresh&&!["letter","reveal"].includes($("sheet").dataset.k))close();
  const c=g.clash,{a,b}=c,hit=g.phase==="hit",part=a===s.me||b===s.me,mineK=a===s.me?"x":"y",chosen=part&&c[mineK];
  const side=(i,k,flip)=>`<div data-s="${k}">${mask(i,g.cracks[i],{flip,broken:!!g.broken[i]})}<b>${i===s.me?"Toi":esc(P[i])}</b>${hit?art(c[k])+GEST[c[k]].n:`<small>${c.done[k==="x"?0:1]?"Prêt":"…"}</small>`}${!hit&&g.seen[i]?`<small>${GUESTS[g.seen[i]].n}</small>`:""}</div>`;
  let foot="";
  if(!hit)foot=part?`<div class="gests">${[1,2,3].map(n=>`<button type="button" data-n="${n}" class="${chosen===n?"on":""}" ${chosen?"disabled":""}>${art(n)}${GEST[n].n}<small>${a===s.me?HIT[n]:"à contrer"}</small></button>`).join("")}</div><p>${chosen?"Geste choisi. On attend l’autre.":a===s.me?"Choisis ton geste. S’il est deviné, il est contré.":"Devine son geste pour le contrer."}</p>`:"<p>Chacun choisit son geste en secret.</p>";
  else foot=`<h2>${c.foil?"Contré !":c.d?`${fel(c.d)} !`:"L’éventail protège"}</h2><p>${c.foil?(c.back?`${me(b)?"Tu as deviné":N(b)+" a deviné"}. ${me(a)?"Ton masque":"Le masque "+de(a)} se fêle de 1.`:`${me(b)?"Tu as deviné":N(b)+" a deviné"}, mais personne n’est touché.`):`${me(b)?"Tu croyais":N(b)+" croyait"} à autre chose : ${GEST[c.y].n.toLowerCase()}.`}${c.item?` ${Who(a)} ${v(a,"gagnes","gagne")} ${obj(c.item)}.`:""}</p>`;
  put(x,`${hit?"":`<h2>${me(a)?`Tu défies ${esc(P[b])}`:me(b)?`${esc(P[a])} te défie`:`${esc(P[a])} défie ${esc(P[b])}`}</h2>`}<div class="versus">${side(a,"x",false)}${side(b,"y",true)}</div>${foot}${hit?"":`<small class="ct"></small>${g.canOpen?'<button type="button" class="alt fall" data-k="reveal">Tomber le masque</button>':""}`}`);
  tickClock();
  if(fresh&&!hit){NG.beep(392,.2);if(part)NG.tap(60)}
  if(fresh&&hit){
    const k=c.foil?(c.back?"x":""):c.d?"y":"",el=k&&x.querySelector(`[data-s="${k}"] .mask`);
    x.querySelectorAll(".mask").forEach((m,i)=>NG.fx(m,[{transform:"none"},{transform:`translateX(${i?-26:26}px)`,offset:.35},{transform:"none"}],520));
    setTimeout(()=>{if(el)shake(el);NG.beep(c.foil?900:150,.25);if(part)NG.tap(80)},240);
  }
}
const shake=el=>NG.fx(el,[0,-9,8,-6,5,0].map(d=>({transform:`translateX(${d}px) rotate(${d/2}deg)`})),450);
$("duel").onclick=e=>{if(e.target.closest("[data-k=reveal]"))return reveal();const b=e.target.closest("[data-n]");if(b&&!b.disabled)send({t:"gest",v:+b.dataset.n})};

/* ---------- Annonces en grand : masques qui tombent, surprises, secrets ---------- */
function news(first){
  const l=g.log.filter(e=>e.id>lastLog);if(g.log.length)lastLog=g.log[g.log.length-1].id;
  const k=g.know.slice(lastKnow);lastKnow=g.know.length;if(first)return;
  l.forEach(e=>{
    if(e.k==="round"&&(e.soon||e.d===1||e.last)){const c=e.soon?["Minuit approche","Au prochain tour de table, chaque invité encore masqué commencera à se fêler."]:e.last?["Dernier tour avant l’aube",`Les invités encore masqués se fêlent de ${e.d}. À la fin de ce tour, le clan qui a le plus de masques entiers gagne.`]:["Minuit a sonné","Au début de son tour, chaque invité encore masqué se fêle de 1, puis de 2, et ainsi de suite."+(g.dawn?"":" Pas d’aube : on joue jusqu’à ce qu’un objectif soit atteint.")];queue.push([5000,`${mask(s.me,g.cracks[s.me])}<h2>${c[0]}</h2><p>${c[1]}${g.canOpen?" <b>Tombe le masque pour y échapper.</b>":""}</p>`])}
    if(e.k==="surprise")queue.push([3600,`${mask(e.a,g.cracks[e.a])}<h2>${SURPRISE[e.s].n}</h2><p>${e.item?`${Who(e.a)} ${v(e.a,"gagnes","gagne")} ${obj(e.item)}.`:SURPRISE[e.s].d}</p>`]);
    if(e.k==="open"&&e.a!==s.me||e.k==="broken"){
      const i=e.k==="open"?e.a:e.b,x=GUESTS[e.char],br=e.k==="broken";
      queue.push([br?6500:4500,`${br?mask(i,g.cracks[i],{broken:true}):crest(x.c)}<h2>${me(i)?"Tu étais":esc(P[i])+(br?" était":" est")} ${low(e.char)}</h2>${br?crest(x.c):""}<p>${CLAN[x.c].un}. ${br?(me(i)?`${x.c==="S"?"":"Ton clan peut encore gagner. "}À ton tour, tu lanceras des roses ou des citrons depuis la loge.`:e.by>=0?`Masque brisé par ${to(e.by)}.`:""):x.n==="Le Faussaire"?"Il ne peut plus mentir aux billets.":x.n==="Le Revenant"?"Touche son nom pour lire son but.":"Son pouvoir est maintenant actif. Touche son nom pour le lire."}</p>`,br]);
    }
    if(e.k==="gone")queue.push([3600,`${crest(GUESTS[e.char].c)}<h2>${esc(P[e.a])} quitte le bal</h2><p>C’était ${low(e.char)}, ${CLAN[GUESTS[e.char].c].un}.</p>`]);
    if((e.k==="pot"||e.k==="power"||e.k==="throw"||e.k==="letter")&&e.d>0&&e.b===s.me){NG.beep(150,.25);NG.tap(80)}
  });
  k.forEach(x=>{if(x.k==="sent")queue.push([4500,`${mask(x.b,g.cracks[x.b])}<h2>${x.yes?"Tu as visé juste !":"Raté !"}</h2><p>${fact(x)}</p>`]);if(x.k==="valet")queue.push([6000,`${crest(x.clan)}<h2>Un secret pour toi</h2><p>${fact(x)} Les autres savent que tu as appris quelque chose, mais pas quoi.</p>`])});
  pump();
}
function pump(){
  if(showing||!queue.length||!g||g.phase==="clash"||g.phase==="hit")return;
  const [ms,html,br]=queue.shift(),x=$("show");x.src_="";put(x,html+'<p><small>Touche pour continuer</small></p>');x.classList.remove("hide");
  if(br){NG.beep(110,.5);NG.tap(120);shake(x.querySelector(".mask"))}else NG.beep(620,.18);
  NG.fx(x.querySelector("svg"),[{transform:"scale(.6)",opacity:0},{transform:"none",opacity:1}],br?0:320);
  showing=setTimeout(()=>hush(true),ms);
}
function hush(more){clearTimeout(showing);showing=0;$("show").classList.add("hide");if(more)pump();else queue=[]}
$("show").onclick=()=>hush(true);

/* ---------- Fin ---------- */
const join=l=>l.length>1?l.slice(0,-1).join(", ")+" et "+l[l.length-1]:l[0]||"";
function why(i){
  const c=g.seen[i],w=g.winners.includes(i),n=g.items[i].length;
  if(g.gone[i])return "a quitté le bal";
  return {voleuse:w?`${n} objets réunis`:`${plural(n,"objet")} sur 4`,bretteur:w?`${plural(g.killed[i],"masque brisé","masques brisés")}, le sien intact`:g.killed[i]?"son masque s’est brisé":"aucun masque brisé",entremetteuse:g.wards[i]>=0?`protégé : ${esc(P[g.wards[i]])}`:"",horloger:w?"masque entier après minuit":g.broken[i]?"son masque s’est brisé":"minuit n’a pas sonné",revenant:w?"parmi les deux premiers brisés":"pas brisé assez tôt"}[c]||(g.broken[i]?"masque brisé":"masque tenu jusqu’à la fin");
}
function end(fresh){
  const boss=s.me===s.host,w=g.winners;$("duel").classList.add("hide");
  $("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;close();
  const solo=w.filter(i=>GUESTS[g.seen[i]].c==="S");
  $("etitle").textContent=nb(g.why==="arret"?"Le bal s’arrête là":g.over==="L"?"Les Lions gagnent !":g.over==="C"?"Les Corbeaux gagnent !":g.over==="voleuse"?"La Voleuse s’enfuit avec le butin !":g.aube?"Aucun clan ne l’emporte":"Plus un seul clan debout");
  $("etext").textContent=nb(g.why==="arret"?"Il ne reste plus assez de joueurs.":`${w.includes(s.me)?"Tu as gagné. ":""}${g.over==="voleuse"?"Quatre objets réunis : le bal est fini.":g.aube?`L’aube se lève. ${g.over==="0"?"Les deux clans sont à égalité parfaite.":`Les ${CLAN[g.over].n} ont le mieux gardé leurs masques.`}`:g.over==="0"?"Les deux clans sont tombés ensemble.":`Tous les ${g.over==="L"?"Corbeaux":"Lions"} ont leur masque brisé au tour ${g.round}.`}${solo.length&&g.over!=="voleuse"?` ${join(solo.map(i=>P[i]))} ${solo.length>1?"gagnent":"gagne"} aussi en solitaire.`:""}`);
  const o=P.map((_,i)=>i).sort((a,b)=>w.includes(b)-w.includes(a)||clanOf(a).localeCompare(clanOf(b)));
  $("rank").innerHTML=o.map(i=>`<div class="rw ${w.includes(i)?"top":""}">${mask(i,g.cracks[i],{broken:!!g.broken[i]})}<span class="n">${esc(P[i])}<small>${GUESTS[g.seen[i]].n}, ${why(i)}</small></span>${w.includes(i)?'<span class="v">Gagné</span>':""}${crest(clanOf(i))}</div>`).join("");
  const best=f=>{const m=Math.max(...P.map((_,i)=>f(i))),l=P.flatMap((_,i)=>f(i)===m?[i]:[]);return m>0&&l.length===1?[l[0],m]:null},f=[];
  const a=best(i=>g.killed[i]),b=best(i=>g.stats[i].hits),c=best(i=>g.stats[i].foiled),d=best(i=>g.stats[i].letters);
  if(a)f.push(`${N(a[0])} a brisé le plus de masques : ${a[1]}.`);if(b)f.push(`${N(b[0])} a réussi le plus de duels : ${b[1]}.`);if(c)f.push(`${N(c[0])} a contré le plus de gestes : ${c[1]}.`);if(d)f.push(`${N(d[0])} a envoyé le plus de billets : ${d[1]}.`);
  $("facts").innerHTML=nb(f.map(x=>`<p>${x}</p>`).join(""));show("end");
  if(!s.fresh&&w.length)NG.confetti(w.includes(s.me)?["#ffce6b","#d6356f","#0f6654","#fff"]:["#fff","#b96a63"]);
  if(g.why!=="arret"&&room.once(s.gid)){
    const x=NG.session("bal");
    P.forEach((p,i)=>x.add(p,{d:1,v:w.includes(i)?1:0,duels:g.stats[i].duels,touches:g.stats[i].hits,contres:g.stats[i].foiled,brises:g.killed[i],seul:clanOf(i)==="S"?1:0,vseul:solo.includes(i)?1:0}));x.end();
  }
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const opts=()=>({pace:NG.opt("bal.pace",1),night:NG.opt("bal.night",6),dawn:NG.opt("bal.dawn",3)});
room=NG.salon({
  game:"bal",min:4,only:true,setup:$("setup"),show,options:opts,
  describe:o=>`Minuit sonne au tour ${o.night}, ${o.dawn===0?"sans aube":`l’aube arrive ${o.dawn||3} tours après`}, rythme ${{1.5:"tranquille",1:"normal",.7:"vif"}[o.pace]}. Environ 20 minutes à 4 joueurs, 35 minutes à 8. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{clearInterval(clock);hush();close();s=g=null;seen="";sel=null;mode=card="";$("info").textContent="";$("title").textContent="Bal masqué";["duel","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
const aide=NG.panel({
  rules:{
    but:"Les Lions veulent briser les masques de tous les Corbeaux, et l’inverse. Chaque solitaire a son propre but.",
    pas:[
      ["Choisis une salle","À ton tour, va dans une des salles proposées et profite d’elle."],
      ["Défie, si tu veux","Tu peux défier quelqu’un du même étage. L’attaquant choisit un geste (feinte 1, estocade 2, botte secrète 3), l’autre essaie de le deviner."],
      ["Le masque se fêle","Deviné, le geste est contré et l’attaquant se fêle de 1. Sinon, le masque attaqué se fêle d’autant."],
      ["Enquête","Toucher un invité ouvre sa fiche et ton carnet de soupçons."]
    ],
    plus:[
      ["Qui gagne ?","Un clan gagne ensemble, même ceux dont le masque est brisé. À l’aube, le clan qui a le plus de masques entiers gagne ; à égalité, celui dont les masques sont les moins fêlés."],
      ["Les billets du Boudoir","Le jeu répond à la place du destinataire, qui ne peut pas mentir. Seul le Faussaire répond ce qu’il veut, tant qu’il est masqué. Les autres voient l’effet, pas la question."],
      ["Tomber le masque","Quand tu veux, même pendant le tour d’un autre, avec le bouton « Me révéler ». Ton pouvoir s’active et minuit ne te fêle plus, mais tout le monde sait qui tu es."],
      ["Un masque brisé","Ton identité est dévoilée, et tes objets vont à celui qui l’a brisé. À chaque tour, tu lances depuis la loge une rose (répare 1) ou un citron (fêle de 1)."],
      ["Minuit","À partir du tour choisi, chaque invité encore masqué se fêle de 1 au début de son tour, puis de 2, et ainsi de suite. Ceux qui se sont révélés ne craignent rien."],
      ["L’aube","Deux, trois ou cinq tours de table après minuit, selon le réglage, le bal s’arrête. Sans aube, on joue jusqu’à ce qu’un clan entier ait ses masques brisés ou que la Voleuse ait quatre objets."]
    ]
  },
  /* la même liste pour tous, jamais son propre personnage : un voisin peut voir l'écran */
  roles:{label:"Invités, salles et objets",title:"Tout ce qui existe",faces:[crest("L"),crest("C"),crest("S")],tabs:[
    ["Invités",()=>[{note:"Lions, Corbeaux et solitaires : 2, 2 et 0 à quatre joueurs ; 2, 2 et 1 à cinq ; 2, 2 et 2 à six ; 3, 3 et 1 à sept ; 3, 3 et 2 à huit."},
      ...["L","C","S"].flatMap(c=>[{h:CLAN[c].n,t:CLAN[c].goal||"Chacun a son propre but."},...Object.values(GUESTS).filter(x=>x.c===c).map(x=>({a:crest(c),n:x.n,tag:`${x.hp} éclats`,t:(x.goal?`But : ${x.goal}\n`:"")+x.p}))])]],
    ["Salles",()=>[...Object.keys(ROOM).map(k=>({a:scene(k),n:ROOM[k].n,t:ROOM[k].d+"."})),{h:"Les surprises de la Salle de bal"},...Object.values(SURPRISE).map(x=>({h:x.n,t:x.d}))]],
    ["Objets",()=>Object.keys(ITEM).map(k=>({a:art(k),n:ITEM[k].n,t:ITEM[k].d}))]
  ]},
  options:[{id:"bal.night",label:"Minuit sonne",def:6,choices:[[4,"Au tour 4, plus court"],[6,"Au tour 6"],[8,"Au tour 8, plus long"]]},{id:"bal.dawn",label:"Aube, après minuit",def:3,choices:[[2,"2 tours"],[3,"3 tours"],[5,"5 tours"],[0,"Sans aube"]]},{id:"bal.pace",label:"Temps pour réfléchir",def:1,choices:[[1.5,"Tranquille"],[1,"Normal"],[.7,"Vif"]]}],
  onChange:()=>{if(room)room.sync()}
});
