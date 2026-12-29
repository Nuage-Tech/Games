/* La Guerre des nuages : des ordres secrets, révélés en même temps. Le serveur arbitre tout (server/src/jeux/nuages.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,timers=[],sel=null,ask=null,note="",picks=[],film=false,peer=-1,read={};
const later=(f,ms)=>timers.push(setTimeout(f,ms)),plural=(n,a,b)=>`${n} ${n>1?b||a+"s":a}`;
const send=m=>{NG.tap(10);room.send(Object.assign({p:g.phase,r:g.turn},m))};
/* Espace insécable avant « : ; ! ? », pour ne jamais commencer une ligne par un signe */
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const N=c=>`<b>${esc(g.names[c])}</b>`,isMine=c=>g.fleet[c]===s.me;

/* ---------- Pavillons : une couleur et un signe par joueur, lisibles sans les couleurs ---------- */
const COL=["#2a5bff","#d81f35","#0b7f47","#8b35e8","#e06a00","#20242e"],PALE=["#bcd0ff","#ffc0c7","#b2e6ca","#dfc6ff","#ffd6a3","#aab1bf"];
const SIGN=['<circle r="5.500"/>','<path d="M0-7l2 4.700 5.100.400-3.900 3.300 1.200 5L0 3.800l-4.400 2.600 1.200-5-3.900-3.300 5.100-.400z"/>','<path d="M0-6.500L6.800 5H-6.800z"/>','<path d="M-2.300-6.500h4.600v4.200h4.200v4.600H2.300v4.200h-4.600V2.300h-4.200v-4.600h4.200z"/>','<path d="M0-7l6 7-6 7-6-7z"/>','<path d="M3-6.500A6.800 6.800 0 103 6.500 7.500 7.500 0 013-6.500z"/>'];
const pav=i=>`<i class="pav" aria-hidden="true"><svg viewBox="-12 -12 24 24"><circle r="11" fill="${COL[i]}"/><g fill="#fff" transform="scale(1.050)">${SIGN[i]}</g></svg></i>`;
const who=i=>`${pav(i)} <b>${esc(P[i])}</b>`,Who=i=>i===s.me?`${pav(i)} <b>Toi</b>`:who(i);

/* ---------- Dessin de la carte ---------- */
const PUFF="M-19 13a9.500 9.500 0 01-2-18.500A10.500 10.500 0 01-7-13.500a12.500 12.500 0 0119 2A10 10 0 0122-5a9.500 9.500 0 01-3 18z";
const BOLT='<path d="M2-9L-6 2h5l-2 8L7-2H1.500L5-9z" fill="#ffe11a" stroke="#161a24" stroke-width="1.800" stroke-linejoin="round"/>',BOLTS=`<svg class="bolt" viewBox="-8 -11 17 23" role="img" aria-label="éclair">${BOLT}</svg>`;
const ship=(i,x)=>`<g class="ship" ${x||""}><path d="M-17-9l-6-5v14l6-4M-8 6h15l-3 5H-5z" fill="#161a24" stroke="#161a24" stroke-width="2" stroke-linejoin="round"/><ellipse cy="-3" rx="19" ry="10.500" fill="${COL[i]}" stroke="#161a24" stroke-width="2"/><g fill="#fff" transform="translate(1 -3) scale(.950)">${SIGN[i]}</g></g>`;
let shape="p";
/** Garde la disposition où les nuages sont les plus grands. */
const fit=(w,h)=>{const k=x=>{const c=CARTES[x][P.length];return Math.min(w/c.w,h/c.h)};shape=["p","m","l"].reduce((a,b)=>k(b)>k(a)?b:a)};
const plan=()=>CARTES[shape][P.length];
const spot=c=>plan().at[c];
/** Un trait entre deux nuages, raccourci aux deux bouts. */
function seg(a,b,ra,rb){const [x,y]=spot(a),[u,v]=spot(b),d=Math.hypot(u-x,v-y)||1,i=(u-x)/d,j=(v-y)/d;return [x+i*ra,y+j*ra,u-i*rb,v-j*rb].map(z=>+z.toFixed(1))}
function order(f){
  if(f.k==="h")return "";
  const [x,y,u,v]=seg(f.c,f.to,20,f.k==="m"?17:20),i=f.by,a=Math.atan2(v-y,u-x)*180/Math.PI,line=(c,w,d)=>`<path d="M${x} ${y}L${u} ${v}" stroke="${c}" stroke-width="${w}" ${d?`stroke-dasharray="${d}"`:""} stroke-linecap="round"/>`;
  const head=f.k==="m"?`<path d="M7 0L-6-8v16z" fill="${COL[i]}" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" paint-order="stroke" transform="translate(${u} ${v}) rotate(${a})"/>`:
    `<g transform="translate(${(x+u)/2} ${(y+v)/2})"><circle r="8" fill="${f.cut?"#fff":COL[i]}" stroke="${f.cut?COL[i]:"#fff"}" stroke-width="2"/><path d="${f.cut?"M-3-3l6 6M3-3l-6 6":"M0-4v8M-4 0h8"}" stroke="${f.cut?COL[i]:"#fff"}" stroke-width="2.500" stroke-linecap="round"/></g>`;
  return `<g class="o" data-o="${f.c}" ${f.cut?'opacity=".75"':""}>${line("#fff",f.k==="m"?10:8)}${line(COL[i],f.k==="m"?5.5:3.5,f.k==="m"?"":"1 7")}${head}</g>`;
}
/**
 * o.own, o.fleet : état à montrer. o.orders : ordres à tracer. o.can, o.sel, o.todo : nuages à mettre en avant. o.force : { nuage: force }. o.tap : la carte se touche.
 */
function draw(o){
  const {w,h,at}=plan(),can=new Set(o.can||[]),todo=new Set(o.todo||[]);
  const ways=g.adj.map((l,a)=>l.filter(b=>b>a).map(b=>{const [x,y,u,v]=seg(a,b,24,24);return `<path class="way" d="M${x} ${y}L${u} ${v}"/>`}).join("")).join("");
  const cells=at.map(([x,y],c)=>{
    const w=o.own[c],f=o.fleet[c],storm=c===o.storm,cap=g.cap.indexOf(c),cls=[c===o.sel?"sel":can.has(c)?"can":o.sel!==undefined&&o.sel!==null&&o.sel>=0?"far":"",todo.has(c)?"todo":""].join(" ");
    const label=`${g.names[c]}${cap>=0?", capitale":""}${g.bolt[c]?", éclair":""}${storm?", orage":""}, ${w<0?"libre":"à "+P[w]}${f>=0?", flotte "+NG.de(P[f]):""}`;
    return `<g class="cell ${cls}" data-c="${c}" transform="translate(${x} ${y})" ${o.tap?`role="button" tabindex="0" aria-label="${esc(label)}"`:""}><rect x="-31" y="-25" width="62" height="54" fill="transparent"/>
      <ellipse class="ring" cy="-1" rx="30" ry="22"/><path class="puff" d="${PUFF}" fill="${storm?"#4d5a70":w<0?"#fff":PALE[w]}" stroke="${w<0||storm?"#161a24":COL[w]}" stroke-width="${cap>=0?3.6:2}" ${cap>=0?'transform="scale(1.080)"':""}/>
      ${storm?'<path d="M-12 15l-3 7M-2 15l-3 7M8 15l-3 7M17 14l-3 7" stroke="#2a5bff" stroke-width="2.500" stroke-linecap="round"/>':""}
      ${w>=0&&f<0?`<g transform="translate(${g.bolt[c]?6:0} 0) scale(1.050)" fill="${storm?"#fff":COL[w]}">${SIGN[w]}</g>`:""}
      <text y="26">${esc(g.names[c])}</text><g data-ship="${c}">${f>=0?ship(f):""}</g>
      ${g.bolt[c]?`<g transform="translate(${f<0&&w<0?0:-20} ${f<0&&w<0?0:-9}) scale(${f<0&&w<0?1.15:.95})">${BOLT}</g>`:""}
      ${o.force&&o.force[c]>1?`<g class="f" transform="translate(21 -14)"><circle r="9.500" fill="#ffe11a" stroke="#161a24" stroke-width="2"/><text y="5.500">${o.force[c]}</text></g>`:""}</g>`}).join("");
  return `<svg class="map" viewBox="0 0 ${w} ${h}" ${o.tap?'role="group" aria-label="Carte du ciel"':'aria-hidden="true"'}><g>${ways}</g><g>${cells}</g><g class="orders" pointer-events="none">${(o.orders||[]).map(order).join("")}</g></svg>`;
}

/* ---------- Réception de l'état ---------- */
const PHASE={brief:"Décollage",talk:"Négociation",orders:"Ordres secrets",reveal:"Révélation",build:"Renforts"};
function onState(st){
  const id=[st.gid,st.g.phase,st.g.turn].join(),fresh=id!==seen,first=st.fresh,old=s&&s.gid===st.gid?g:null;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];if(!(old&&old.phase==="talk"&&g.phase==="orders"))sel=null;ask=null;note="";picks=[];film=false;if(g.phase==="orders"||g.phase==="reveal")$("mail").classList.add("hide")}
  if(first||!old)read={};
  if(sel!==null&&!isMine(sel))sel=ask=null;
  endAt=Date.now()+g.left;clearInterval(clock);tickClock();if(g.phase!=="end"&&!g.paused)clock=setInterval(tickClock,250);
  $("title").textContent=PHASE[g.phase]||"La Guerre des nuages";
  $("pause").classList.toggle("hide",!g.paused);
  mailIn(first||!old);
  if(g.phase==="brief")brief();else if(g.phase==="end")end(fresh);else{
    if(fresh&&g.phase==="reveal"){if(first)film=true;else roll()}
    if(fresh&&!first){NG.beep({talk:520,orders:700,reveal:880,build:600}[g.phase],.2);if(g.phase!=="reveal")NG.tap(30)}
    play();
  }
  if(!$("mail").classList.contains("hide"))mail();
}
let beeped=false;
function tickClock(){
  const i=$("info");if(!g||g.phase==="end"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000));i.textContent=`${n/60|0}:${String(n%60).padStart(2,"0")}`;i.classList.toggle("late",n<=15);
  if(n<=15&&!beeped&&g.phase!=="reveal"&&g.phase!=="brief"&&!g.ready[s.me]){beeped=true;NG.beep(520,.12);NG.tap(40)}if(n>15)beeped=false;
}
const present=()=>s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]);
const waiting=()=>{const on=present();return `On attend les autres (${on.filter(i=>g.ready[i]).length} sur ${on.length})`};

/* ---------- Décollage ---------- */
const mini=d=>`<svg viewBox="0 0 84 58" aria-hidden="true">${d}</svg>`,puff=(x,y,f)=>`<path d="${PUFF}" transform="translate(${x} ${y}) scale(.850)" fill="${f||"#fff"}" stroke="#161a24" stroke-width="2"/>`,sm=(i,x,y)=>`<g transform="translate(${x} ${y}) scale(.800)">${ship(i)}</g>`;
function brief(){
  const i=s.me,other=(i+1)%P.length,arrow='<path d="M30 30h16" stroke="#161a24" stroke-width="5" stroke-linecap="round"/><path d="M54 30l-10-7v14z" fill="#161a24"/>',plus='<circle cx="42" cy="30" r="8" fill="#ffe11a" stroke="#161a24" stroke-width="2"/><path d="M42 26v8M38 30h8" stroke="#161a24" stroke-width="2.500"/>';
  $("brief").style.setProperty("--c-l",PALE[i]);
  put($("bme"),`${pav(i)}<div><b>${esc(P[i])}, voici ton pavillon</b>Ta capitale est à ${N(g.cap[i])}.</div>`);
  put($("bhow"),[
    [puff(24,28)+`<g transform="translate(24 28) scale(1.200)">${BOLT}</g>`+puff(60,30,PALE[i])+sm(i,60,29),`<b>Tiens ${g.goal} éclairs</b> à la fin d’un tour et tu gagnes. Sinon, après ${g.turns} tours, le plus d’éclairs l’emporte.`],
    [puff(20,30,PALE[i])+sm(i,20,29)+puff(66,30)+arrow,"<b>Avancer</b> vers un nuage voisin. Il reste à toi, même quand ta flotte repart."],
    [puff(20,30,PALE[i])+sm(i,20,29)+puff(65,30,PALE[other])+sm(other,65,29)+plus,"<b>Soutenir</b> une flotte voisine, la tienne ou celle d’un autre : elle gagne 1 de force."],
    [puff(42,30,PALE[other])+sm(other,42,29)+'<circle cx="66" cy="13" r="9.500" fill="#ffe11a" stroke="#161a24" stroke-width="2"/><path d="M64 10l3-2v11" fill="none" stroke="#161a24" stroke-width="2.500"/>',"<b>La plus forte prend le nuage.</b> À égalité, personne n’entre. Seul, on ne passe pas : trouve des alliés… et méfie-toi."]
  ].map(([d,t])=>`<li>${mini(d)}<span>${t}</span></li>`).join(""));
  const b=$("bready"),me=g.ready[i];b.disabled=me;b.textContent=me?waiting():"Prêt à décoller";show("brief");
}
$("bready").onclick=()=>send({t:"ready",v:true});

/* ---------- Tour de jeu ---------- */
const planning=()=>g.phase==="talk"||g.phase==="orders"&&!g.ready[s.me];
const mineAt=()=>g.fleet.flatMap((x,c)=>x===s.me?[c]:[]);
const orderText=(c,p)=>!p||p.k==="h"?`${N(c)} tient`:p.k==="s"?`${N(c)} soutient ${N(p.to)}`:`${N(c)} va à ${N(p.to)}`;
function play(){
  const n=P.length;$("score").style.setProperty("--k",n);
  put($("score"),P.map((p,i)=>`<span class="j ${i===s.me?"me":""} ${g.gone[i]?"gone":""} ${g.ready[i]&&g.phase!=="reveal"?"ok":""}">${pav(i)}<em>${esc(p)}</em><strong aria-label="${plural(score(i),"éclair")} sur ${g.goal}">${score(i)}${BOLTS}</strong></span>`).join(""));
  show("play");sky();desk();
}
/* Pendant le film, on ne dévoile pas encore le nouveau score */
const score=i=>g.phase==="reveal"&&!film?g.rep.own.filter((x,c)=>x===i&&g.bolt[c]).length:g.rank[i].e;
function sky(){
  const box=$("sky"),r=box.getBoundingClientRect();fit(r.width,r.height);
  let o={own:g.own,fleet:g.fleet,storm:g.storm,tap:true};
  if(g.phase==="reveal"){const l=g.rep.list,f={};l.forEach(x=>f[x.c]=x.s);o=film?{own:g.own,fleet:g.fleet,storm:g.storm,orders:[]}:{own:g.rep.own,fleet:g.rep.fleet,storm:g.rep.storm,orders:l,force:f}}
  else if(g.phase==="build"){o.storm=-1;if(g.at&&g.at.length&&!g.ready[s.me]){o.can=g.at.filter(c=>!picks.includes(c));o.sel=-1}const add=g.sites||picks;o.fleet=g.fleet.map((x,c)=>add.includes(c)?s.me:x)}
  else{
    o.orders=mineAt().filter(c=>g.plan[c]).map(c=>({by:s.me,c,...g.plan[c]}));
    if(planning()){if(sel!==null){o.sel=sel;o.can=g.adj[sel].filter(c=>c!==g.storm||g.fleet[c]>=0)}else o.todo=mineAt().filter(c=>!g.plan[c])}
  }
  const key=document.activeElement&&document.activeElement.closest?.(".cell")?.dataset.c;put(box,draw(o));
  if(key!==undefined&&!box.contains(document.activeElement))box.querySelector(`[data-c="${key}"]`)?.focus();
}
function tap(c){
  note="";
  if(g.phase==="build"){
    if(!g.at||!g.at.includes(c)||g.ready[s.me])return;NG.tap(8);
    if(picks.includes(c))picks=picks.filter(x=>x!==c);else{picks.push(c);if(picks.length>g.need[s.me])picks.shift()}
    return play();
  }
  if(g.phase==="reveal")return;
  NG.tap(6);
  if(planning()&&sel!==null&&c!==sel&&g.adj[sel].includes(c)){
    if(g.fleet[c]>=0)ask=c;
    else if(c===g.storm)note=`Orage sur ${N(c)} : personne n’y entre pendant ce tour.`;
    else return give("m",c);
  }else if(planning()&&sel===c)return give("h",c);
  else if(planning()&&isMine(c)){sel=c;ask=null}
  else if(sel!==null){note=`${N(c)} est trop loin de ${N(sel)}.`;ask=null}
  else note=about(c);
  sky();desk();
}
const about=c=>{const w=g.own[c],f=g.fleet[c],cap=g.cap.indexOf(c);return `${N(c)}${g.bolt[c]?` ${BOLTS}`:""} : ${cap>=0?`capitale ${NG.de(esc(P[cap]))}, `:""}${w<0?"libre":`tenu par ${w===s.me?"toi":who(w)}`}${f>=0?", avec une flotte":w>=0?", sans flotte":""}.${c===g.storm?" Orage : personne n’y entre pendant ce tour.":""}`};
function give(k,to){send({t:"order",c:sel,k,to});g.plan[sel]={k,to};sel=ask=null;play()}
$("sky").onclick=e=>{const c=e.target.closest(".cell[role]");if(c)tap(+c.dataset.c)};
$("sky").onkeydown=e=>{const c=e.target.closest(".cell[role]");if(c&&(e.key==="Enter"||e.key===" ")){e.preventDefault();tap(+c.dataset.c)}};
let sized=0;addEventListener("resize",()=>{clearTimeout(sized);sized=setTimeout(()=>{if(g&&!$("play").classList.contains("hide"))play()},120)});

const btn=(k,t,cls)=>`<button type="button" data-k="${k}" class="${cls||""}">${t}</button>`;
/* Premier tour : un pas à la fois, avec une idée concrète */
function coach(){
  const l=mineAt(),left=l.filter(c=>!g.plan[c]);
  if(!left.length)return `Ordres prêts ! Parle aux autres. Orage sur ${N(g.storm)} : personne n’y entre.`;
  for(const c of left){const t=g.adj[c].find(x=>g.bolt[x]&&g.own[x]<0&&x!==g.storm);if(t!==undefined)return `Touche ta flotte de ${N(c)}, puis ${N(t)}, un éclair ${BOLTS} libre.`}
  return `Touche ta flotte de ${N(left[0])}, puis un nuage voisin.`;
}
function desk(){
  let t="",k="";const me=s.me,n=unread(),mailB=btn("mail",`Messages${n?` <span class="dot">${n}</span>`:""}`,"alt"),l=mineAt(),turn=`Tour ${g.turn} sur ${g.turns}`;
  if(planning()&&ask!==null){
    const f=g.fleet[ask],own=f===me;
    t=`<b class="t">${esc(g.names[sel])} vers ${esc(g.names[ask])}</b>${own?"Ta propre flotte est là. Tu n’entreras que si elle part.":`${who(f)} est là. Soutenir lui donne 1 de force.`}`;
    k=(ask===g.storm?"":btn("go",own?"Avancer":"Attaquer"))+btn("help","Soutenir")+`<button type="button" data-k="back" class="alt small" aria-label="Annuler">✕</button>`;
  }else if(planning()&&sel!==null){
    t=`<b class="t">Flotte de ${esc(g.names[sel])}</b>${note||"Où va-t-elle ? Touche un nuage voisin, ou une flotte à soutenir."}`;
    k=btn("hold","Tenir sa place")+`<button type="button" data-k="back" class="alt small" aria-label="Annuler">✕</button>`;
  }else if(g.phase==="talk"){
    const st=`Orage sur ${N(g.storm)} : personne n’y entre.`;
    t=`<b class="t">${turn}</b>${note||(!l.length?`${st} Tu n’as plus de flotte, mais tu peux encore négocier.`:g.turn===1?coach():`${st} ${g.turn===g.turns?"Dernier tour !":g.renfort?"Renforts au prochain tour.":"Renforts à la fin de ce tour."}`)}`;
    k=mailB+btn("ready",g.ready[me]?waiting():"J’ai fini",g.ready[me]?"alt":"");
  }else if(g.phase==="orders"){
    t=`<b class="t">${turn}, plus un mot !</b>${note||(!l.length?"Tu n’as pas de flotte : pas d’ordre à donner.":orders(l))}`;
    k=!l.length?mailB:g.ready[me]?btn("undo","Modifier","alt")+`<button type="button" disabled>${waiting()}</button>`:mailB+btn("ready","Valider");
  }else if(g.phase==="reveal"){
    t=film?`<b class="t">Tour ${g.turn}</b><ul>${story().map(x=>`<li>${x}</li>`).join("")}</ul>`:`<b class="t">Les ordres sont dévoilés</b>Flèche : avance. Pointillés : soutien. Chiffre jaune : force.`;
    k=btn("replay","Revoir","alt small")+(g.ready[me]?`<button type="button" disabled>${waiting()}</button>`:btn("ready","Continuer"));
  }else if(g.phase==="build"){
    const need=g.need[me],names=P.flatMap((p,i)=>g.need[i]&&!g.ready[i]&&!g.gone[i]?[who(i)]:[]);
    t=need&&!g.ready[me]?`<b class="t">${g.pirate?"Retour en flotte pirate":`Place ${plural(need,"flotte")}`}</b>${g.pirate?"Tu n’as plus de flotte. Choisis un nuage libre au bord de la carte : il devient à toi.":"Touche "+(need>1?"tes nuages":"un de tes nuages")+` à éclair ${BOLTS} sans flotte.`}`:
      `<b class="t">Renforts</b>${need?"C’est noté. ":g.gone[me]?"":"Rien à placer pour toi. "}${names.length?`On attend ${names.join(", ")}.`:""}`;
    k=need&&!g.ready[me]?`<button type="button" data-k="place" ${picks.length<need?"disabled":""}>${picks.length<need?`Encore ${need-picks.length} à placer`:"Placer ici"}</button>`:mailB;
  }
  put($("say"),t);put($("keys"),k);more();
}
/* Un fondu en bas du texte quand il en reste à lire */
const more=()=>{const e=$("say");e.classList.toggle("more",e.scrollHeight-e.scrollTop>e.clientHeight+6)};
$("say").addEventListener("scroll",more);
const orders=l=>`<span class="list">${l.map(c=>`<span>${orderText(c,g.plan[c])}</span>`).join("")}</span>`;
$("keys").onclick=e=>{
  const b=e.target.closest("button[data-k]");if(!b||b.disabled)return;note="";
  ({mail:()=>{$("toast").classList.add("hide");$("mail").classList.remove("hide");mail()},ready:()=>send({t:"ready",v:g.phase==="talk"?!g.ready[s.me]:true}),undo:()=>send({t:"ready",v:false}),go:()=>give("m",ask),help:()=>give("s",ask),hold:()=>give("h",sel),
    back:()=>{sel=ask=null;play()},replay:()=>{timers.forEach(clearTimeout);timers=[];roll();play()},place:()=>send({t:"build",at:picks})})[b.dataset.k]();
};

/* ---------- Révélation ---------- */
/* 1. tous les ordres se tracent ; 2. les flottes bougent ou se heurtent ; 3. le nouveau ciel */
function roll(){
  film=false;if(NG.calm()){film=true;return}
  const l=g.rep.list,id=seen;
  later(()=>{const os=$("sky").querySelectorAll(".o");os.forEach((e,i)=>NG.fx(e,[{opacity:0},{opacity:1}],300+i*70))},0);
  later(()=>{
    NG.beep(330,.3);
    l.forEach(f=>{
      const el=$("sky").querySelector(`[data-ship="${f.c}"]`);if(!el)return;
      const [x,y]=spot(f.c),v=(c,k)=>`translate(${(spot(c)[0]-x)*k}px,${(spot(c)[1]-y)*k}px)`,run=(frames,ms)=>el.animate(frames,{duration:ms,easing:"ease-in-out",fill:"forwards"});
      el.parentNode.parentNode.appendChild(el.parentNode);   /* la flotte qui bouge passe devant les nuages */
      if(f.k==="m"&&f.ok)run([{transform:"none"},{transform:v(f.to,1)}],1500);
      else if(f.k==="m"&&f.hit<0)run([{transform:"none"},{transform:v(f.to,.42),offset:.45},{transform:v(f.to,.3),offset:.55},{transform:v(f.to,.42),offset:.65},{transform:"none"}],1700);
      if(f.hit>=0)run(f.back>=0?[{transform:"none"},{transform:"rotate(-9deg)",offset:.5},{transform:"rotate(9deg)",offset:.6},{transform:v(f.back,1)}]:[{transform:"none",opacity:1},{transform:"rotate(-9deg)",opacity:1,offset:.5},{transform:"translate(0,46px) rotate(38deg)",opacity:0}],2100);
    });
    if(l.some(f=>f.hit>=0))later(()=>{NG.beep(140,.4);NG.tap(60)},1000);
  },3200);
  later(()=>{if(seen!==id)return;film=true;play()},5700);
}
/** Le récit du tour, une ligne par combat, par prise ou par soutien entre joueurs. */
function story(){
  const r=g.rep,on={},out=[[],[],[],[]],force=(a,b)=>`${a} contre ${b}`;r.list.forEach(f=>on[f.c]=f);
  const by={};r.list.filter(f=>f.k==="m").forEach(f=>(by[f.to]=by[f.to]||[]).push(f));
  const told=new Set();
  Object.keys(by).map(Number).forEach(c=>{
    const l=by[c],win=l.find(f=>f.ok),o=on[c],prev=r.own[c];
    if(win){
      const lost=l.filter(f=>f!==win).map(f=>`${who(f.by)} (${f.s})`);
      if(o&&o.hit>=0)out[0].push(`${who(win.by)} bat ${who(o.by)} à ${N(c)}, ${force(win.s,o.s)}. ${o.back>=0?`La flotte battue recule à ${N(o.back)}.`:"Sa flotte est perdue."}`);
      else if(prev!==win.by)out[1].push(`${who(win.by)} prend ${N(c)}${g.bolt[c]?" "+BOLTS:""}${prev>=0?` à ${who(prev)}`:""}${lost.length?`, ${win.s} de force, devant ${lost.join(" et ")}`:""}.`);
      return;
    }
    l.forEach(f=>{const x=on[f.to];if(x&&x.k==="m"&&x.to===f.c&&x.by!==f.by&&!told.has(f)){told.add(f);told.add(x);if(x.s===f.s)out[0].push(`${who(f.by)} et ${who(x.by)} se heurtent de face, ${force(f.s,x.s)} : personne ne passe.`)}});
    const rest=l.filter(f=>!told.has(f));if(!rest.length)return;
    out[0].push(o&&!o.ok?`${rest.map(f=>`${who(f.by)} (${f.s})`).join(" et ")} ${rest.length>1?"n’entrent":"n’entre"} pas à ${N(c)}, ${o.by===rest[0].by&&rest.length===1?"où sa propre flotte est restée":`tenu par ${who(o.by)} (${o.s})`}.`:`Égalité à ${N(c)} entre ${rest.map(f=>`${who(f.by)} (${f.s})`).join(" et ")} : personne n’entre.`);
  });
  r.list.filter(f=>f.k==="s").forEach(f=>{const t=r.fleet[f.to];if(f.cut)out[2].push(`Le soutien de la flotte ${NG.de(esc(P[f.by]))} à ${N(f.c)} est annulé : elle était attaquée.`);else if(t!==f.by)out[2].push(`${who(f.by)} a soutenu ${who(t)} à ${N(f.to)}.`)});
  const all=out.flat().sort((a,b)=>b.includes(who(s.me))-a.includes(who(s.me)));   /* ce qui te concerne d'abord */
  return all.length?all:["Un tour calme : aucun nuage ne change de main."];
}

/* ---------- Messages secrets ---------- */
const other=l=>l.a===s.me?l.b:l.a,from=i=>(g.letters||[]).filter(l=>l.a===i&&l.b===s.me).length;
const unread=()=>P.reduce((n,_,i)=>n+Math.max(0,from(i)-(read[i]||0)),0);
let known=0;
function mailIn(first){
  const l=(g.letters||[]).filter(x=>x.b===s.me);
  if(first)P.forEach((_,i)=>read[i]=from(i));
  else if(l.length>known&&($("mail").classList.contains("hide")||l[l.length-1].a!==peer)){toast(`Message ${NG.de(P[l[l.length-1].a])}`);NG.beep(990,.12);NG.tap(30)}
  known=l.length;
}
function toast(t){const e=$("toast");e.textContent=t;e.classList.remove("hide");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add("hide"),2600)}
function mail(){
  const peers=P.flatMap((_,i)=>i===s.me||g.gone[i]?[]:[i]);if(!peers.includes(peer))peer=peers.find(i=>from(i)>(read[i]||0))??peers[0];
  read[peer]=from(peer);
  put($("mtabs"),peers.map(i=>{const n=from(i)-(read[i]||0);return `<button type="button" role="tab" aria-selected="${i===peer}" data-i="${i}">${pav(i)}<span class="n">${esc(P[i])}</span>${n>0?`<span class="dot">${n}</span>`:""}</button>`}).join(""));
  const l=g.letters.filter(x=>other(x)===peer);let turn=0;
  const html=l.map(x=>{const h=x.turn!==turn?`<small>Tour ${x.turn}</small>`:"";turn=x.turn;return `${h}<p class="${x.a===s.me?"out":""}" style="--c-l:${PALE[x.a]}">${esc(x.x)}</p>`}).join("")||`<p class="none">Personne d’autre ne verra ce que vous vous écrivez.</p>`;
  if($("mlist").src_!==nb(html)){put($("mlist"),html);$("mlist").scrollTop=1e6}
  const on=g.phase==="talk";$("mform").classList.toggle("hide",!on||!g.quota);
  $("mnote").textContent=nb(!on?"On n’écrit que pendant la négociation.":g.quota?g.quota<6?`Encore ${plural(g.quota,"message")} pour ce tour.`:"":"Tu as envoyé tous tes messages pour ce tour.");
  const f=mineAt()[0];put($("mquick"),["On fait la paix ce tour ?",...(f!==undefined?[`Soutiens ma flotte de ${g.names[f]}`]:[]),"Je te soutiens, vas-y","D’accord","Non"].map(t=>`<button type="button">${esc(t)}</button>`).join(""));
  if(g.phase!=="end"&&g.phase!=="brief")desk();
}
$("mtabs").onclick=e=>{const b=e.target.closest("button");if(b){peer=+b.dataset.i;mail()}};
$("mquick").onclick=e=>{const b=e.target.closest("button");if(b){$("mtext").value=b.textContent.replace(/\u00a0/g," ");$("mtext").focus()}};
$("mform").onsubmit=e=>{e.preventDefault();const x=$("mtext").value.trim();if(!x)return;send({t:"say",to:peer,x});$("mtext").value=""};
NG.quit($("mquit"),()=>{$("mail").classList.add("hide");room.leave()});
$("mclose").onclick=()=>$("mail").classList.add("hide");
$("mail").addEventListener("click",e=>{if(e.target===$("mail"))$("mail").classList.add("hide")});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(!$("mail").classList.contains("hide"))$("mail").classList.add("hide");else if(g&&sel!==null){sel=ask=null;play()}});

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host,w=g.winners;
  $("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;$("mail").classList.add("hide");
  const names=w.map(i=>P[i]),l=names.length>1?names.slice(0,-1).join(", ")+" et "+names[names.length-1]:names[0];
  $("etitle").textContent=nb(!w.length?"La guerre s’arrête là":w.length>1?`${l} dominent le ciel !`:w[0]===s.me?"Tu domines le ciel !":`${l} domine le ciel !`);
  $("etext").textContent=nb(!w.length?"Il ne reste plus assez de joueurs.":g.result==="eclairs"?`${plural(g.rank[w[0]].e,"éclair")} au tour ${g.turn} : la partie s’arrête.`:`${g.turns} tours sont passés. ${w.length>1?"Même nombre d’éclairs et de nuages : victoire partagée.":"Le plus d’éclairs l’emporte, puis le plus de nuages."}`);
  const o=P.map((_,i)=>i).sort((a,b)=>g.gone[a]-g.gone[b]||g.rank[b].e-g.rank[a].e||g.rank[b].c-g.rank[a].c);
  $("rank").innerHTML=o.map(i=>`<div class="rw ${w.includes(i)?"top":""}">${pav(i)}<span class="n">${esc(P[i])}<small>${g.gone[i]?"a quitté la partie":`${plural(g.rank[i].c,"nuage")}, ${plural(g.rank[i].f,"flotte")}`}</small></span><span class="v">${g.rank[i].e} ${BOLTS}</span></div>`).join("");
  const best=k=>{const m=Math.max(...g.stats.map(x=>x[k])),b=P.flatMap((_,i)=>g.stats[i][k]===m?[i]:[]);return m&&b.length===1?[b[0],m]:null},f=[];
  const a=best("taken"),h=best("help"),d=best("lost");
  if(a)f.push(`${who(a[0])} a pris le plus de nuages : ${a[1]}.`);if(h)f.push(`${who(h[0])} a le plus aidé les autres : ${plural(h[1],"soutien")}.`);if(d)f.push(`${who(d[0])} a perdu le plus de flottes : ${d[1]}.`);
  $("facts").innerHTML=nb(f.map(x=>`<p>${x}</p>`).join(""));
  fit(innerWidth,innerWidth>innerHeight?innerWidth/1.6:1e6);$("last").innerHTML=draw({own:g.own,fleet:g.fleet,storm:-1});
  show("end");
  if(!s.fresh&&w.length)NG.confetti(w.includes(s.me)?["#ffe11a",COL[s.me],"#fff"]:[COL[w[0]],"#fff"]);
  if(w.length&&room.once(s.gid)){
    const x=NG.session("nuages");
    P.forEach((p,i)=>x.add(p,{d:1,v:w.includes(i)?1:0,eclairs:g.rank[i].e,pris:g.stats[i].taken,aide:g.stats[i].help}));x.end();
  }
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const TIME={90:3,150:4.2,240:5.7},opts=()=>({talk:NG.opt("nuages.talk",150),turns:NG.opt("nuages.turns",8)});
room=NG.salon({
  game:"nuages",min:3,only:true,setup:$("setup"),show,options:opts,
  describe:o=>`${o.turns} tours, négociations de ${{90:"1 min 30",150:"2 min 30",240:"4 min"}[o.talk]}, au plus ${Math.round(TIME[o.talk]*o.turns/5)*5+5} minutes environ. 3 à 6 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";sel=ask=null;picks=[];peer=-1;$("info").textContent="";$("title").textContent="La Guerre des nuages";["mail","pause","toast"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:"Tiens six éclairs à la fin d’un tour pour gagner. Sinon, au dernier tour, le plus d’éclairs l’emporte, puis le plus de nuages.\nÀ chaque tour, on négocie à voix haute ou par messages secrets, puis chacun donne ses ordres en secret. Tout s’exécute en même temps, sans hasard. Rien n’oblige à tenir ses promesses.\nAvancer : aller sur un nuage voisin. Tenir : garder sa place. Soutenir : donner 1 de force à une flotte voisine, la tienne ou celle d’un autre.\nUne flotte vaut 1, plus 1 par soutien. La plus forte prend le nuage. À égalité, personne n’entre et le défenseur reste. Deux flottes qui s’attaquent l’une l’autre se battent de face.\nAttaquer une flotte qui soutient annule son soutien, même si l’attaque échoue.\nUne flotte battue recule sur un nuage voisin libre qui t’appartient. S’il n’y en a pas, elle est perdue.\nPersonne n’entre dans l’orage. Un tour sur deux, tu reçois des flottes, jusqu’à en avoir autant que d’éclairs. Sans flotte ni éclair libre, tu reviens en pirate au bord de la carte.",
  options:[{id:"nuages.turns",label:"Durée",def:8,choices:[[8,"8 tours"],[6,"6 tours, plus court"]]},{id:"nuages.talk",label:"Négociation",def:150,choices:[[90,"Courte, 1 min 30"],[150,"Normale, 2 min 30"],[240,"Longue, 4 min"]]}],
  onChange:()=>{if(room)room.sync()}
});
