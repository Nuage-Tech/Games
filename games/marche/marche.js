/* Le Grand Marché : six jours pour faire fortune. Le serveur arbitre tout (server/src/jeux/marche.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,timers=[],pickd=[],ord=null,sentAt=0,known={in:0,deal:0,nope:0};
const face=i=>NG.avatar(P[i],i),later=(f,ms)=>timers.push(setTimeout(f,ms)),sum=a=>a.reduce((x,y)=>x+y,0),range=n=>Array.from({length:n},(_,i)=>i);
const send=m=>{NG.tap(10);room.send(Object.assign({p:g.phase,d:g.day},m))};
/* Espace insécable avant « : ; ! ? », pour ne jamais commencer une ligne par un signe */
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const cap=t=>t[0].toUpperCase()+t.slice(1),pc=n=>`${n} pièce${n>1?"s":""}`,unit=(x,n)=>`${n} ${g.goods[x].u[n>1?1:0]}`,sg=v=>v>0?"+"+v:v<0?"−"+-v:"0";
/* « Le thé va perdre 2 pièces » */
const eff=t=>`${cap(g.goods[t.x].le)} ${g.goods[t.x].pl?"vont":"va"} ${t.v>0?"gagner":"perdre"} ${pc(Math.abs(t.v))}`;
const fortune=()=>g.coins+sum(g.stock.map((q,x)=>q*g.price[x]));

/* ---------- Dessins ---------- */
const ico=d=>`<svg class="ic" viewBox="0 0 64 64" aria-hidden="true" stroke="#10254d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const PIC=[
  ico('<path d="M14 30q-8 26 4 28h28q12-2 4-28z" fill="#d8a86a"/><path d="M12 30Q18 8 32 8t20 22q-20 8-40 0z" fill="#ff9d0a"/><path d="M26 18l4 4M38 16l-3 6" fill="none"/>'),
  ico('<path d="M18 14h34v30q-8 8-17 4t-17 4z" fill="#d92f62"/><path d="M18 24q17 6 34-2" fill="none"/><rect x="8" y="6" width="48" height="14" rx="7" fill="#ff7a9c"/><circle cx="15" cy="13" r="2" fill="#10254d"/>'),
  ico('<rect x="12" y="20" width="40" height="38" rx="5" fill="#3f9142"/><rect x="17" y="7" width="30" height="13" rx="4" fill="#8fce5a"/><path d="M22 48q-2-18 20-18 0 20-20 18zM22 48l10-9" fill="#fff"/>'),
  ico('<path d="M6 32Q8 8 32 8t26 24q-12 8-26 8T6 32z" fill="#b9a5ec"/><path d="M32 10v18M18 14l6 15M46 14l-6 15" fill="none"/><path d="M8 38q24 12 48 0-2 18-24 18T8 38z" fill="#8a72cf"/><circle cx="32" cy="38" r="10" fill="#fff"/>'),
  ico('<path d="M24 6h16M26 6v14Q12 28 12 42q0 16 20 16t20-16q0-14-14-22V6" fill="#7fdcea"/><path d="M13 40q19 8 38 0-1 18-19 18T13 40z" fill="#12a0b8"/><path d="M21 34q2-4 6-6" stroke="#fff" fill="none"/>')
];
const COIN='<svg class="ic" viewBox="0 0 64 64" aria-hidden="true" stroke="#10254d" stroke-width="4"><circle cx="32" cy="32" r="25" fill="#ffc31f"/><circle cx="32" cy="32" r="16" fill="none" stroke="#b56f00"/><path d="M32 24v16" stroke="#b56f00" stroke-width="5" stroke-linecap="round"/></svg>';
const AWNING=`<svg class="awning" viewBox="0 0 200 26" preserveAspectRatio="none" aria-hidden="true">${range(10).map(k=>`<path d="M${k*20} 0h20v16q-10 18-20 0z" fill="${k%2?"#ffe2b3":"#d63a26"}"/>`).join("")}</svg>`;
const flag=v=>v?`<b class="fl ${v>0?"up":"down"}"><i aria-hidden="true">${v>0?"▲":"▼"}</i>${sg(v)}</b>`:'<b class="fl">=</b>';

/* ---------- L'étal : les prix du jour et ce qu'on possède ---------- */
const coin=x=>`<span class="price" role="img" aria-label="Prix : ${pc(g.price[x])}">${g.price[x]}</span>`;
const purse=()=>`<p class="purse"><span><b>${g.coins}</b>${g.coins>1?"pièces":"pièce"}</span><span class="${sum(g.stock)>g.room?"over":""}"><b>${sum(g.stock)}/${g.room}</b>en réserve</span><span><b>${fortune()}</b>de fortune</span></p>`;
const stall=()=>AWNING+`<ul>${g.goods.map((o,x)=>`<li class="${g.stock[x]?"":"none"}"><span class="pic">${PIC[x]}${coin(x)}</span><b>${o.n}</b><small>${g.stock[x]?`${g.stock[x]} à toi`:"–"}</small></li>`).join("")}</ul>${purse()}`;

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.day].join(),fresh=id!==seen;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];$("offer").classList.add("hide");ord=null}
  endAt=Date.now()+g.left;clearInterval(clock);tickClock();if(g.phase!=="end"&&!g.paused)clock=setInterval(tickClock,250);
  $("pause").classList.toggle("hide",!g.paused);
  if(g.phase!=="order"&&g.phase!=="open"&&g.phase!=="end")put($(g.phase).querySelector(".stall"),stall());
  ({goals,rumor,trade,order,open,end})[g.phase](fresh);
  if(!$("book").classList.contains("hide"))book();
}
let beeped=false;
function tickClock(){
  const i=$("info");if(!g||g.phase==="end"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000));NG.text(i,NG.mmss(n));i.classList.toggle("late",n<=15);
  if(n<=10&&!beeped&&(g.phase==="trade"||g.phase==="order"&&!g.ready[s.me])){beeped=true;NG.beep(520,.12);NG.tap(40)}if(n>10)beeped=false;
}
const present=()=>range(P.length).filter(i=>!g.gone[i]&&!g.away[i]);
const waiting=()=>{const on=present();return `On attend les autres (${on.filter(i=>g.ready[i]).length} sur ${on.length})`};
const title=(el,t)=>put(el,`${t} <small>Jour ${g.day+1} sur ${g.days}</small>`);
let toastT=0;
function toast(html,good){const t=$("toast");t.innerHTML=nb(html);t.className="toast"+(good?" good":"");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add("hide"),3600);NG.beep(good?780:440,.12);NG.tap(25)}

/* ---------- Objectifs ---------- */
function goals(fresh){
  const mine=g.ready[s.me];if(fresh)pickd=[];
  put($("gopts"),g.goals.map((o,k)=>{const on=mine?o.on:pickd.includes(k);return `<button type="button" data-k="${k}" aria-pressed="${on}" ${mine||(!on&&pickd.length===2)?"disabled":""}><i aria-hidden="true">${on?"✓":""}</i>${esc(o.t)}</button>`}).join(""));
  const b=$("gok");b.disabled=mine||pickd.length<2;b.textContent=mine?waiting():pickd.length<2?`Encore ${2-pickd.length} à choisir`:"Garder ces deux-là";show("goals");
}
$("gopts").onclick=e=>{const b=e.target.closest("button");if(!b)return;const k=+b.dataset.k;pickd=pickd.includes(k)?pickd.filter(x=>x!==k):[...pickd,k];NG.tap(6);goals()};
$("gok").onclick=()=>send({t:"goals",v:pickd});

/* ---------- Rumeur ---------- */
const tip=()=>g.tip?`<span class="tag">Secret</span>${PIC[g.tip.x]}<p>${esc(g.tip.t)}</p><strong class="${g.tip.v>0?"up":"down"}">${eff(g.tip)}</strong>`:"";
function rumor(fresh){
  title($("rtitle"),"Ta rumeur");put($("rtip"),tip());
  const mine=g.ready[s.me];$("rok").disabled=mine;$("rok").textContent=mine?waiting():"C’est noté";
  if(fresh&&!s.fresh){known={in:0,deal:0,nope:0};NG.fx($("rtip"),[{transform:"translateY(-30px) rotate(-3deg)",opacity:0},{transform:"none",opacity:1}],420);NG.beep(600,.1)}
  show("rumor");
}
$("rok").onclick=()=>send({t:"ready"});

/* ---------- Négociation ---------- */
const goodsOf=(q,c,sign)=>{const l=q.flatMap((v,x)=>v*sign>0?[`<span>${PIC[x]}${unit(x,v*sign)}</span>`]:[]);if(c*sign>0)l.push(`<span>${COIN}${pc(c*sign)}</span>`);return l.length?l.join(""):"<span>rien</span>"};
const swap=(o,past)=>`<div class="swap"><div class="get"><small>${past?"Reçu":"Tu reçois"}</small>${goodsOf(o.q,o.c,1)}</div><div class="give"><small>${past?"Donné":"Tu donnes"}</small>${goodsOf(o.q,o.c,-1)}</div></div>`;
function trade(fresh){
  title($("ttitle"),"Négociez !");put($("ttip"),g.tip?`${PIC[g.tip.x]}<p><b>${eff(g.tip)}.</b> ${esc(g.tip.t)}</p>`:"");
  put($("inbox"),g.inbox.length?`<h3>On te propose</h3>`+g.inbox.map(o=>`<article class="deal in">${face(o.who)}<b>${esc(P[o.who])}</b>${swap(o)}<div class="btns"><button type="button" data-a="accept" data-id="${o.id}" ${o.can?"":"disabled"}>${o.can?"Accepter":"Il te manque de quoi"}</button><button type="button" class="alt" data-a="counter" data-id="${o.id}">Modifier</button><button type="button" class="alt" data-a="refuse" data-id="${o.id}">Refuser</button></div></article>`).join(""):"");
  put($("sent"),g.sent.length?`<h3>Tes offres en attente</h3>`+g.sent.map(o=>`<article class="deal">${face(o.who)}<b>${esc(P[o.who])}</b>${swap(o)}<div class="btns one"><button type="button" class="alt" data-a="cancel" data-id="${o.id}">Retirer l’offre</button></div></article>`).join(""):"");
  put($("mine"),(g.mine.length?`<h3>Tes échanges du jour</h3>`+g.mine.slice().reverse().map(o=>`<article class="deal ok">${face(o.who)}<b>${esc(P[o.who])}</b>${swap(o,true)}</article>`).join(""):"")+
    (g.pairs.length?`<h3>Affaires conclues</h3><p class="pairs">${g.pairs.map(([a,b])=>`<span>${face(a)}${face(b)}<em>${esc(P[a])} et ${esc(P[b])}</em></span>`).join("")}</p>`:g.inbox.length||g.sent.length?"":'<p class="note empty">Parlez à voix haute, puis proposez l’échange ici. Il ne compte que si l’autre accepte sur son téléphone.</p>'));
  const me=g.ready[s.me],on=present(),n=on.filter(i=>g.ready[i]).length;
  $("tdone").textContent=me?"Attendre encore":"J’ai fini";$("tdone").setAttribute("aria-pressed",me);if(n)$("ttitle").querySelector("small").textContent=`Jour ${g.day+1} sur ${g.days}, ${n} sur ${on.length} ont fini`;else $("ttitle").querySelector("small").textContent=`Jour ${g.day+1} sur ${g.days}`;
  /* nouveautés depuis le dernier état : offre reçue, offre acceptée ou refusée */
  const top=l=>Math.max(0,...l.map(o=>o.id)),now={in:top(g.inbox),deal:top(g.mine),nope:g.nope?g.nope.id:0};
  if(!s.fresh){
    const d=g.mine.find(o=>o.id===now.deal);
    if(now.deal>known.deal&&d.by)toast(`${face(d.who)}<span><b>${esc(P[d.who])}</b> accepte ton offre !</span>`,true);
    else if(now.nope>known.nope)toast(`${face(g.nope.by)}<span><b>${esc(P[g.nope.by])}</b> refuse ton offre</span>`);
    else if(now.in>known.in){const o=g.inbox.find(x=>x.id===now.in);toast(`${face(o.who)}<span><b>${esc(P[o.who])}</b> te propose un échange</span>`,true)}
  }
  known={in:Math.max(known.in,now.in),deal:Math.max(known.deal,now.deal),nope:Math.max(known.nope,now.nope)};
  if(fresh&&!s.fresh)NG.beep(700,.15);
  if(!$("offer").classList.contains("hide"))drawOffer();
  show("trade");
}
$("trade").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;const id=+b.dataset.id,a=b.dataset.a;
  if(a==="counter"){const o=g.inbox.find(x=>x.id===id);if(o)openOffer(o)}else send({t:a,id})});
$("tdone").onclick=()=>send({t:"ready"});
$("tnew").onclick=()=>openOffer();

/* Une ligne par marchandise : à gauche je donne (−), à droite je reçois (+) */
let of=null,back=null;
function openOffer(o){of=o?{to:o.who,q:o.q.slice(),c:o.c}:{to:of&&!g.gone[of.to]&&of.to<P.length&&of.to!==s.me?of.to:-1,q:[0,0,0,0,0],c:0};back=document.activeElement;$("ftitle").textContent=o?`Contre-proposition à ${P[o.who]}`:"Proposer un échange";drawOffer();$("offer").classList.remove("hide");$("offer").firstElementChild.scrollTop=0}
const closeOffer=()=>{$("offer").classList.add("hide");if(back&&back.isConnected)back.focus()};
const step=(x,v,lo,hi,name,big)=>{const b=(d,t)=>`<button type="button" data-x="${x}" data-d="${d}" aria-label="${d<0?"Moins":"Plus"} ${Math.abs(d)}, ${name}" ${v+d<lo||v+d>hi?"disabled":""}>${t}</button>`;return `<div class="step ${big?"big":""}">${big?b(-5,"−5"):""}${b(-1,"−")}<output class="${v>0?"up":v<0?"down":""}">${v?sg(v):"0"}</output>${b(1,"+")}${big?b(5,"+5"):""}</div>`};
function drawOffer(){
  if(of.to>=0&&g.gone[of.to])of.to=-1;
  of.q=of.q.map((v,x)=>Math.max(v,-g.stock[x]));of.c=Math.max(of.c,-g.coins);
  put($("fwho"),P.map((p,i)=>i===s.me||g.gone[i]?"":`<button type="button" role="radio" aria-checked="${of.to===i}" data-i="${i}">${face(i)}${esc(p)}</button>`).join(""));
  put($("flines"),g.goods.map((o,x)=>`<div class="line">${PIC[x]}<span><b>${o.n}</b><small>${g.stock[x]} à toi</small></span>${coin(x)}${step(x,of.q[x],-g.stock[x],10,o.n)}</div>`).join("")+
    `<div class="line">${COIN}<span><b>Pièces</b><small>${g.coins} à toi</small></span>${step("c",of.c,-g.coins,200,"pièces",true)}</div>`);
  const some=of.c||of.q.some(v=>v),to=of.to<0?"":P[of.to],say=(k)=>{const l=of.q.flatMap((v,x)=>v*k>0?[unit(x,v*k)]:[]);if(of.c*k>0)l.push(pc(of.c*k));return l.length?l.join(", "):"rien"};
  put($("fsum"),some?`Tu donnes <b>${say(-1)}</b> et tu reçois <b>${say(1)}</b>.`:"Une information se paie aussi : demande des pièces, sans rien donner.");
  $("fsend").disabled=!some||of.to<0;$("fsend").textContent=of.to<0?"Choisis avec qui":!some?"Compose l’échange":`Envoyer à ${to}`;
}
$("fwho").onclick=e=>{const b=e.target.closest("button");if(b){of.to=+b.dataset.i;NG.tap(6);drawOffer()}};
$("flines").onclick=e=>{const b=e.target.closest("[data-x]");if(!b)return;const x=b.dataset.x,d=+b.dataset.d;if(x==="c")of.c+=d;else of.q[x]+=d;NG.tap(6);drawOffer();refocus("flines",x,d)};
/* Au clavier, on garde le même bouton après la mise à jour */
const refocus=(box,x,d)=>{const n=$(box).querySelector(`[data-x="${x}"][data-d="${d}"]`);if(n&&!n.disabled)n.focus({preventScroll:true})};
$("fsend").onclick=()=>{send({t:"offer",to:of.to,q:of.q,c:of.c});closeOffer()};$("fclose").onclick=closeOffer;

/* ---------- Ordres secrets ---------- */
/* Même contrôle que le serveur (legal), pour griser les boutons */
function legal(q){const cost=sum(q.map((v,x)=>v*g.price[x])),buys=q.some(v=>v>0);return sum(q.map(Math.abs))<=g.max&&q.every((v,x)=>g.stock[x]+v>=0)&&(!buys||(cost<=g.coins&&sum(g.stock)+sum(q)<=g.room))}
function order(){
  const mine=g.ready[s.me];
  if(!ord||mine)ord=g.order.slice();else if(ord.join()!==g.order.join()&&Date.now()-sentAt>2000)sendOrder();   /* ordre perdu pendant une coupure */
  title($("otitle"),"Tes ordres secrets");const n=sum(ord.map(Math.abs)),all=sum(g.stock)+sum(ord),over=all-g.room,can=(x,d)=>{const q=ord.slice();q[x]+=d;return legal(q)};
  $("onote").textContent=nb(over>0?`Ta réserve déborde : vends-en encore ${over}, sinon le moins cher passe par-dessus bord.`:`Trois marchandises au plus, payées au nouveau prix. ${g.coins>1?`Tu as ${pc(g.coins)}.`:"Ta bourse est presque vide."}`);
  $("onote").classList.toggle("warn",over>0);
  put($("olines"),g.goods.map((o,x)=>{const v=ord[x],b=(d,t,l)=>`<button type="button" data-x="${x}" data-d="${d}" aria-label="${l} : ${o.n}" ${mine||!can(x,d)?"disabled":""}>${t}</button>`;
    return `<div class="line ${v?"on":""}">${PIC[x]}<span><b>${o.n}</b><small>${g.stock[x]} à toi</small></span>${coin(x)}<div class="step">${b(-1,"−","Vendre")}<output class="${v>0?"up":v<0?"down":""}">${v?`${Math.abs(v)}<small>${v>0?"acheté":"vendu"}${Math.abs(v)>1?"s":""}</small>`:"0"}</output>${b(1,"+","Acheter")}</div></div>`}).join(""));
  put($("otip"),g.tip?`${PIC[g.tip.x]}<p><b>${eff(g.tip)}.</b> ${esc(g.tip.t)}</p>`:"");
  $("ook").disabled=mine;$("ook").textContent=mine?waiting():n?`Valider (${n} sur ${g.max})`:"Ne rien faire";show("order");
}
const sendOrder=()=>{sentAt=Date.now();send({t:"order",q:ord})};
$("olines").onclick=e=>{const b=e.target.closest("button");if(!b)return;const x=+b.dataset.x,d=+b.dataset.d;ord[x]+=d;sendOrder();order();refocus("olines",x,d)};
$("ook").onclick=()=>{sendOrder();send({t:"ready"})};

/* ---------- Ouverture du marché ---------- */
function open(fresh){
  const d=g.past[g.past.length-1],me=d.me,mine=g.ready[s.me];
  title($("ntitle"),"Le marché ouvre");
  const did=me.real.flatMap((v,x)=>v?[`${v>0?"acheté":"vendu"} ${unit(x,Math.abs(v))} à ${d.price[x]}`]:[]),short=d.order[s.me].some((v,x)=>v>me.real[x]),lost=me.lost.flatMap((v,x)=>v?[unit(x,v)]:[]);
  put($("nme"),`<div class="result">${COIN}<p>${did.length?`Tu as ${did.join(", ")}.`:short?"":"Tu n’as rien acheté ni vendu."}${short?" Ta bourse était trop courte pour tout acheter.":""}${lost.length?` <b>Par-dessus bord : ${lost.join(", ")}.</b>`:""}</p><b class="big">${me.coins?sg(me.coins):"="}</b></div>${purse()}`);
  put($("news"),g.goods.map((o,x)=>{
    const who=range(P.length).filter(i=>d.know[i]===x),by=range(P.length).filter(i=>d.order[i][x]);
    return `<article>${PIC[x]}<div class="hd"><b>${o.n}</b><span class="was">${d.was[x]}</span><i aria-hidden="true">→</i><span class="price">${d.price[x]}</span>${flag(d.price[x]-d.was[x])}</div>
      <p>${esc(d.ev[x].t)} <b class="nw ${d.ev[x].v>0?"up":"down"}">${sg(d.ev[x].v)}</b></p>
      <p class="ppl">${who.length?`<span>Le savai${who.length>1?"ent":"t"} :</span>${who.map(i=>`<span class="p">${face(i)}${esc(P[i])}</span>`).join("")}`:"<span>Personne ne le savait.</span>"}</p>
      ${by.length?`<p class="ppl"><span>Ordres :</span>${by.map(i=>`<span class="p">${face(i)}${esc(P[i])} <b class="${d.order[i][x]>0?"up":"down"}">${sg(d.order[i][x])}</b></span>`).join("")}</p>`:""}</article>`}).join(""));
  $("nok").disabled=mine;$("nok").textContent=mine?waiting():g.day===g.days-1?"Voir les fortunes":"Jour suivant";show("open");
  if(fresh&&!s.fresh){NG.beep(880,.2);[...$("news").children].forEach((e,k)=>{const a=NG.fx(e,[{opacity:0,transform:"translateY(24px)"},{opacity:1,transform:"none"}],320);if(a){a.pause();e.style.opacity=0;later(()=>{e.style.opacity="";a.play();NG.beep(d.price[k]>=d.was[k]?660:330,.08)},300+k*380)}})}
}
$("nok").onclick=()=>send({t:"ready"});

/* ---------- Carnet ---------- */
const table=()=>`<table><thead><tr><th scope="col">Jour</th>${g.goods.map((o,x)=>`<th scope="col">${PIC[x]}<span class="vh">${o.n}</span></th>`).join("")}</tr></thead><tbody><tr><th scope="row">Départ</th>${g.goods.map(()=>"<td>6</td>").join("")}</tr>${g.past.map((d,k)=>`<tr><th scope="row">${k+1}</th>${d.price.map((p,x)=>`<td class="${p>d.was[x]?"up":p<d.was[x]?"down":""}">${p}<i aria-hidden="true">${p>d.was[x]?"▲":p<d.was[x]?"▼":""}</i></td>`).join("")}</tr>`).join("")}</tbody></table>`;
function book(){
  if(g.phase==="end")return;
  put($("kbody"),`<h3>Tes objectifs</h3><ul class="goals">${g.goals.filter(o=>o.on||g.phase==="goals").map(o=>`<li class="${o.ok?"ok":""}"><i aria-hidden="true">${o.ok?"✓":""}</i><span>${esc(o.t)}<small>${o.ok?"Réussi pour l’instant":"Pas encore"}, ${g.bonus} pièces à la fin</small></span></li>`).join("")}</ul>
    <h3>Les prix</h3>${table()}
    <h3>Qui savait quoi</h3>${g.past.length?g.past.map((d,k)=>[d,k]).reverse().map(([d,k])=>`<p class="day">Jour ${k+1}</p><ul class="knew">${d.know.map((x,i)=>x<0?"":`<li>${face(i)}<span><b>${esc(P[i])}</b> savait : ${g.goods[x].le} ${sg(d.ev[x].v)}</span></li>`).join("")}</ul>`).join(""):'<p class="note left">Les rumeurs de chacun sont révélées chaque soir. Tu sauras qui a menti.</p>'}`);
}
document.querySelectorAll(".book").forEach(b=>b.onclick=()=>{back=b;book();$("book").classList.remove("hide");$("book").firstElementChild.scrollTop=0});
const closeBook=()=>{$("book").classList.add("hide");if(back&&back.isConnected)back.focus()};
$("kclose").onclick=closeBook;
$("book").addEventListener("click",e=>{if(e.target===$("book"))closeBook()});$("offer").addEventListener("click",e=>{if(e.target===$("offer"))closeOffer()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("book").classList.contains("hide"))closeBook();if(!$("offer").classList.contains("hide"))closeOffer()}});
NG.quit($("kquit"),()=>{$("book").classList.add("hide");room.leave()});

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;$("book").classList.add("hide");$("offer").classList.add("hide");
  const f=g.final,w=g.wins;$("etitle").innerHTML=esc(w.length===1?`${P[w[0]]} fait fortune !`:`Égalité entre ${w.map(i=>P[i]).join(" et ")}`)+(w.length===1?`<small>${pc(f[w[0]].total)}</small>`:"");
  $("estop").classList.toggle("hide",g.result!=="arret");
  const o=range(P.length).sort((a,b)=>g.gone[a]-g.gone[b]||f[b].total-f[a].total||f[b].won-f[a].won);
  $("rank").innerHTML=nb(o.map(i=>`<div class="rw ${w.includes(i)?"top":""}">${face(i)}<div class="n"><span>${esc(P[i])}<b class="v">${f[i].total}</b></span>${g.gone[i]?"<small>a quitté la partie</small>":`<small>${pc(f[i].coins)}, ${f[i].goods} de marchandises${f[i].won?`, ${f[i].won*g.bonus} d’objectifs`:""}</small><ul class="goals">${f[i].goals.map(x=>`<li class="${x.ok?"ok":"ko"}"><i aria-hidden="true">${x.ok?"✓":"✗"}</i><span>${esc(x.t)}</span></li>`).join("")}</ul>`}</div></div>`).join(""));
  $("eprices").innerHTML=table();show("end");
  if(!s.fresh){[...$("rank").children].forEach((e,k)=>NG.fx(e,[{opacity:0,transform:"translateX(-24px)"},{opacity:1,transform:"none"}],300+k*120));if(w.includes(s.me))NG.confetti(["#ffb31a","#d63a26","#fff","#12a0b8"])}
  if(g.result!=="arret"&&room.once(s.gid))save();
}
function save(){
  const log=NG.session("marche"),all=g.wins.length===P.length;
  P.forEach((p,i)=>{if(!g.gone[i])log.add(p,{pts:g.final[i].total,"^max":g.final[i].total,d:1,v:!all&&g.wins.includes(i)?1:0,obj:g.final[i].won,objs:2,parties:1})});
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const TIME={2:25,3:30,4:35},opts=()=>({talk:NG.opt("marche.talk",3)});
room=NG.salon({
  game:"marche",min:3,only:true,setup:$("setup"),show,options:opts,
  describe:o=>`Six jours, ${o.talk} minutes de négociation par jour, environ ${TIME[o.talk]} minutes de jeu. 3 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";ord=of=null;known={in:0,deal:0,nope:0};$("info").textContent="";["book","offer","toast","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Vous êtes marchands dans un port, pendant six jours. Le plus riche à la fin gagne.",
    pas:[
      ["La nouvelle du matin","Chaque matin, une nouvelle va changer le prix de chaque marchandise, de 1 à 3 pièces. Tu n’en connais qu’une, toujours vraie : à toi de la dire, de la vendre, de la cacher ou de mentir."],
      ["On négocie","À voix haute. Un échange compte seulement quand les deux joueurs l’acceptent sur leur téléphone. Les promesses n’engagent à rien."],
      ["Tes ordres secrets","Acheter ou vendre trois marchandises au plus. Tout se paie au nouveau prix, entre 1 et 12."]
    ],
    plus:[
      ["Comment les prix bougent","Chaque achat fait monter le prix d’une pièce, chaque vente le fait baisser (à cinq joueurs ou plus, il en faut deux). Un prix très bas a plus de chances de remonter, un prix très haut de redescendre."],
      ["Dix marchandises au plus","Le soir, le surplus passe par-dessus bord, en commençant par le moins cher."],
      ["À la fin","On additionne ses pièces, ses marchandises au dernier prix et 15 pièces par objectif réussi."]
    ]
  },
  options:[{id:"marche.talk",label:"Négociation",def:3,choices:[[2,"Courte, 2 min"],[3,"Normale, 3 min"],[4,"Longue, 4 min"]]}],
  onChange:()=>{if(room)room.sync()}
});
