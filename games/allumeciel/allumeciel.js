/* Allume-ciel : chacun voit les étoiles des autres, jamais les siennes. Le serveur arbitre tout (server/src/jeux/allumeciel.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,lastEv=0,lastGid="",sel=null,aim=null,hit=[],sent=false,glow=0;
/* sel : { to, h }, une étoile choisie (to = moi ou un autre). aim : { c, s } une place, { v } une étoile allumée, { c } une constellation */
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1"),pl=(n,a)=>`${n} ${a}${n>1?"s":""}`,face=i=>NG.avatar(P[i],i),ABC="ABCD";
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const rank=h=>h?`${h+1}e`:"1re",list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" et "+a[a.length-1];
const theDe=n=>n.replace(/^La |^Le |^Les /,x=>({"La ":"de la ","Le ":"du ","Les ":"des "})[x]),de=n=>/^L[ae]s? /.test(n)?theDe(n):NG.de(n),dans=n=>"dans "+n.replace(/^L/,"l");
const all=r=>r.length===1&&r[0][0]===1&&r[0][1]===60,one=([a,b])=>a===b?`${a}`:`${a}–${b}`;
/** Ce qu'on sait d'une étoile, en court : « ? », « 12–30 », « 34 » */
const known=r=>all(r)?"?":r.length<3?r.map(one).join(r.length>1?" ou ":""):`${r[0][0]}–${r[r.length-1][1]}`;
const range=([lo,hi])=>lo>hi?"aucun nombre ne va ici":lo===hi?`il faut le ${lo}`:`il faut entre ${lo} et ${hi}`;
/** Une étoile dont on sait cela va-t-elle entre lo et hi ? 2 sûr, 1 peut-être, 0 non */
const fits=(r,[lo,hi])=>r.every(([a,b])=>a>=lo&&b<=hi)?2:r.some(([a,b])=>b>=lo&&a<=hi)?1:0;
const free=(c,v)=>c.at.some((x,i)=>!x&&v>=c.ok[i][0]&&v<=c.ok[i][1]);

/* ---------- Dessins ---------- */
const RAY="M0-19L4.500-13.500 11-15.500 11-9 17.500-7 14.500 0 17.500 7 11 9 11 15.500 4.500 13.500 0 19-4.500 13.500-11 15.500-11 9-17.500 7-14.500 0-17.500-7-11-9-11-15.500-4.500-13.500z";
const COMET=cls=>`<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="M3 4l10 7M2 11l9 3M9 2l6 8" stroke="#a9c6ea" stroke-width="2.200" stroke-linecap="round"/><circle cx="16" cy="16" r="5.500" fill="#ffc857"/></svg>`;
function tile(c,k,o){
  const lines=c.l.map(([a,b])=>{const [x,y]=c.p[a],[X,Y]=c.p[b],d=Math.hypot(X-x,Y-y),u=(X-x)/d,v=(Y-y)/d,m=.5,cx=x+(X-x)*m,cy=y+(Y-y)*m,r=x=>x.toFixed(1);
    return `<path class="link" d="M${r(x+u*15)} ${r(y+v*15)}L${r(X-u*15)} ${r(Y-v*15)}"/><path class="tip" d="M${r(cx+u*4.5)} ${r(cy+v*4.5)}L${r(cx-u*4-v*4.6)} ${r(cy-v*4+u*4.6)}L${r(cx-u*4+v*4.6)} ${r(cy-v*4-u*4.6)}z"/>`}).join("");
  const stars=c.p.map(([x,y],i)=>{const v=c.at[i],cls=o.star?o.star(c,k,i,v):"",up=o.up&&o.up.c===k&&o.up.s===i;
    return `<g class="star ${cls} ${up?"up":""}" data-c="${k}" data-s="${i}" transform="translate(${x} ${y})" ${o.tap?`role="button" tabindex="0" aria-label="${v?`Étoile ${v}`:`Place libre, ${range(c.ok[i])}`}, ${esc(c.n)}"`:""}><circle r="17.500" class="halo"/>${v||up?`<path class="l" d="${RAY}"/><text y="5.500">${up?o.up.v||"?":v}</text>`:`<circle r="13.500" class="e"/>`}</g>`}).join("");
  /* le nom se place dans le coin le plus vide */
  const nm=c.n.replace(/^L[ae]s? /,""),w=24+nm.length*6.3,gap=([,x,y])=>Math.min(...c.p.map(([a,b])=>Math.hypot(Math.max(x-a,0,a-x-w),Math.max(y-b,0,b-y-15)))),q=[["",3,120],["r",167-w,120],["t",3,3],["r t",167-w,3]].sort((a,b)=>gap(b)-gap(a))[0][0];
  return `<div class="tile ${q} ${c.done?"done":""} ${o.tile?o.tile(c,k):""}" data-k="${k}"><svg class="map" viewBox="0 0 170 138">${lines}${stars}</svg><span class="nm"><i class="ltr" style="font-style:normal">${ABC[k]}</i>${esc(nm)}</span></div>`;
}
const tags=x=>x.to.length?`<span class="tags">${x.to.map(k=>`<i class="ltr" style="font-style:normal">${ABC[k]}</i>`).join("")}</span>`:"";
const mini=(inner)=>`<svg viewBox="0 0 76 54" aria-hidden="true">${inner}</svg>`,dot=(x,y,t,on)=>on?`<g transform="translate(${x} ${y}) scale(.68)"><path d="${RAY}" fill="#fdf6e3"/><text y="6" text-anchor="middle" font-family="Rubik" font-weight="800" font-size="16" fill="#0d2a50">${t}</text></g>`:`<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#a9c6ea" stroke-width="2" stroke-dasharray="4 3"/>`;
$("how").innerHTML=[
  [mini(`<rect x="8" y="9" width="26" height="36" rx="6" fill="#fdf6e3"/><text x="21" y="34" text-anchor="middle" font-family="Rubik" font-weight="800" font-size="17" fill="#0d2a50">34</text><rect x="42" y="9" width="26" height="36" rx="6" fill="#2a6bb5" stroke="#a9c6ea" stroke-width="2"/><text x="55" y="34" text-anchor="middle" font-family="Rubik" font-weight="800" font-size="19" fill="#fdf6e3">?</text>`),"Vous voyez les étoiles des autres, numérotées de 1 à 60, mais jamais les vôtres."],
  [mini(`<path d="M14 40L38 18 62 34" stroke="#a9c6ea" stroke-width="2" fill="none"/>${dot(14,40,12,1)}${dot(38,18)}${dot(62,34,45,1)}`),"Dans chaque constellation, les nombres grandissent dans le sens des flèches."],
  [mini(`<path d="M0 54V40q38-22 76 0v14z" fill="#d9607a"/><circle cx="38" cy="38" r="11" fill="#ffb26b"/><path d="M38 21v-8M22 27l-6-6M54 27l6-6" stroke="#ffb26b" stroke-width="3" stroke-linecap="round"/>`),"Allumer ou aider prend un tour, et la nuit est courte. Ne dites jamais un nombre à voix haute !"]
].map(([a,b])=>`<li>${a}<span>${nb(b)}</span></li>`).join("");

/* ---------- Réception de l'état ---------- */
function onState(st){
  const old=g,first=st.fresh||st.gid!==lastGid;s=st;g=s.g;P=s.players.map(p=>p.name);sent=false;
  if(first){lastGid=s.gid;lastEv=g.ev.length?g.ev[g.ev.length-1].id:0;sel=aim=null;hit=[];glow=0}
  const fresh=g.ev.filter(e=>e.id>lastEv);if(g.ev.length)lastEv=g.ev[g.ev.length-1].id;
  /* un choix en cours survit au tour des autres, sauf si l'étoile choisie a bougé */
  if(!first&&fresh.length){aim=null;if(fresh.some(e=>e.k!=="monte"&&e.k!=="part"))sel=null}
  document.body.style.setProperty("--dawn",g.result==="aube"?1:Math.max(0,1-g.left/g.night-.35).toFixed(2));
  $("pause").classList.toggle("hide",!g.paused||g.phase==="end");
  if(g.phase==="end")return end(!old||old.phase!=="end"||first);
  if(!first)fresh.forEach(react);
  if((!old||old.phase==="end"||old.turn!==g.turn||first)&&g.turn===s.me&&g.phase==="turn"){NG.beep(660,.12);NG.tap(35)}
  play();
}
function react(e){
  hit=[];glow=0;
  if(e.k==="compare"||e.k==="montre"){if(e.to===s.me){NG.beep(880,.15);NG.tap(50)}hit=e.k==="montre"?[[e.to,e.h]]:Array.from({length:e.n},(_,h)=>[e.to,h])}
  if(e.k==="allume"){glow=e.v;NG.beep(740,.2)}
  if(e.k==="rate"){NG.beep(170,.4);NG.tap(140);$("sky").classList.remove("shake");void $("sky").offsetWidth;$("sky").classList.add("shake")}
  if(e.k==="comete"){NG.beep(420,.2);NG.tap(60)}
  if(e.k==="finie"){NG.beep(980,.3);NG.confetti(["#ffc857","#fdf6e3","#a9c6ea"],26,star)}
}
const star=c=>`<svg width="20" height="20" viewBox="-19 -19 38 38"><path d="${RAY}" fill="${c}"/></svg>`;

/* ---------- La partie ---------- */
const myTurn=()=>g.phase==="turn"&&g.turn===s.me;
function play(){
  const me=s.me,mineSel=sel&&sel.to===me?g.hands[me][sel.h]:null,mate=sel&&sel.to!==me?g.hands[sel.to][sel.h]:null;
  if(sel&&!mineSel&&!mate)sel=aim=null;
  const pct=Math.min(100,100*(1-g.left/g.night));
  put($("info"),`<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="${RAY}"/></svg>${g.lit}/${g.total}`);$("info").setAttribute("aria-label",`${g.lit} étoiles allumées sur ${g.total}`);
  put($("dusk"),`<b class="${g.left<=5?"low":""}">Aube dans ${pl(g.left,"tour")}</b><span class="bar" aria-hidden="true"><i style="left:${pct.toFixed(1)}%"></i></span><span class="comets" role="img" aria-label="${pl(g.comets,"comète")}">${[0,1,2].map(k=>COMET(k<g.comets?"":"no")).join("")}</span>`);
  put($("sky"),g.sky.map((c,k)=>tile(c,k,{tap:true,up:g.up,
    star:(c,k,i,v)=>[v&&v===glow?"new":"",aim&&(aim.v?aim.v===v:aim.c===k&&aim.s===i)?"sel":"",mineSel&&myTurn()?["nope","may","sure"][fits(mineSel.can,c.ok[i])]:"",mate&&v&&myTurn()?"ref":""].join(" "),
    tile:(c,k)=>aim&&!aim.v&&aim.c===k&&aim.s===undefined?"aim":""})).join(""));
  const card=(x,i,h)=>{const m=i===me,on=sel&&sel.to===i&&sel.h===h,fly=g.up&&g.up.i===i&&g.up.h===h,k=known(x.can),two=m&&k.length>6;
    return `<button type="button" class="st ${on||fly?"sel":""} ${two?"two":""} ${hit.some(q=>q[0]===i&&q[1]===h)?"hit":""}" data-i="${i}" data-h="${h}" ${myTurn()&&!g.gone[i]?"":"disabled"} aria-label="${m?`Ton étoile ${h+1}, ${k==="?"?"inconnue":k}`:`Étoile ${x.v} ${NG.de(esc(P[i]))}, sait : ${k==="?"?"rien":k}`}">${m?`<b>${k.replace(" ou "," ou<br>")}</b>`:`<b>${x.v}</b><small>${k.replace(" ou ","<br>")}</small>`}${tags(x)}</button>`};
  const order=P.map((_,k)=>(me+k)%P.length).slice(1).filter(i=>!g.gone[i]);
  $("hands").classList.toggle("duo",order.length>2);
  put($("hands"),order.map(i=>`<div class="mate ${g.turn===i?"turn":""} ${g.away[i]?"out":""}"><div class="who">${face(i)}<span>${esc(P[i])}</span></div><div class="cards">${g.hands[i].map((x,h)=>card(x,i,h)).join("")}</div></div>`).join(""));
  put($("mine"),`<div class="cards" role="group" aria-label="Tes étoiles">${g.hands[me].map((x,h)=>card(x,me,h)).join("")}</div>`);
  desk(mineSel,mate);
  $("play").style.setProperty("--need",`${(order.length>2?136:order.length*54)+470}px`);show("play");
}
/** Le dernier événement, raconté à ce joueur. */
function tale(e){
  const n=i=>esc(P[i]),me=s.me,c=e.c===undefined?null:g.sky[e.c].n;
  switch(e.k){
    case "monte":return "";
    case "allume":return `${e.i===me?"Tu allumes":n(e.i)+" allume"} le ${e.v} ${dans(c)}${e.old?`, à la place du ${e.old}`:""}.`;
    case "finie":return `${c} brille ! Une comète de plus, et chacun découvre une de ses étoiles.`;
    case "rate":return `Le ${e.v} ${e.i===me?"":NG.de(n(e.i))+" "}s’éteint ${dans(c)} : ${e.lo>e.hi?"plus rien n’allait là":range([e.lo,e.hi]).replace("il faut","il fallait")}. L’aube avance de 3 tours.`;
    case "comete":return `${e.i===me?"Tu arrêtes":n(e.i)+" arrête"} ${e.to===me?"ta "+rank(e.h)+" étoile":"l’étoile "+NG.de(n(e.to))} ${dans(c)}. ${e.to===me?"Joue autre chose.":""}`;
    case "file":return `${e.i===me?"Tu laisses":n(e.i)+" laisse"} filer le ${e.v}.`;
    case "part":return `${n(e.i)} a quitté la partie.`;
    case "montre":return e.to===me?`${n(e.i)} te dit : ta ${rank(e.h)} étoile a sa place ${dans(c)}.`:`${e.i===me?"Tu montres":n(e.i)+" montre"} ${c.replace(/^L/,"l")} à ${n(e.to)}.`;
    case "compare":{const a=e.less,b=Array.from({length:e.n},(_,h)=>h).filter(h=>!a.includes(h));
      if(e.to!==me)return `${e.i===me?"Tu dis":n(e.i)+" dit"} à ${n(e.to)} : ${split(a.length,b.length,e.v)}.`;
      const w=(l,t)=>l.length===e.n?`toutes tes étoiles sont ${t} le ${e.v}`:`ta ${list(l.map(rank))} ${l.length>1?"sont":"est"} ${t} le ${e.v}`;
      return `${n(e.i)} te dit : ${[a.length?w(a,"avant"):"",b.length?a.length?`le reste est après`:w(b,"après"):""].filter(Boolean).join(", ")}.`}
  }
  return "";
}
const split=(a,b,v)=>!a?`tout est après le ${v}`:!b?`tout est avant le ${v}`:`${a} avant le ${v}, ${b} après`;
function desk(mine,mate){
  const e=g.ev.filter(x=>x.k!=="monte"),last=e[e.length-1],prev=e[e.length-2],btn=(a,t,cls)=>`<button type="button" class="${cls||""}" data-a="${a}">${t}</button>`;
  const hot=last&&(last.to===s.me||last.k==="rate"||last.k==="finie");
  let news=last?tale(last):"Les flèches vont du plus petit nombre au plus grand.",say="",go="",top="";
  if(last&&last.k==="finie"&&prev&&prev.k==="allume")news=`${tale(prev)} ${news}`;
  if(g.phase==="rise"){
    const u=g.up,c=g.sky[u.c],me=u.i===s.me;
    say=me?`Ton étoile monte ${dans(c.n)}…`:`${esc(P[u.i])} envoie le ${u.v} ${dans(c.n)}. ${range(c.ok[u.s]).replace(/^./,x=>x.toUpperCase())}.`;news="";
    if(g.comets){top=`<div class="fuse"><i style="animation-duration:${u.ms}ms"></i></div>`;if(!me)go=btn("stop",`Attends ! <small>(1 comète)</small>`,"stop");else say+=" Les autres peuvent encore t’arrêter."}
  }else if(!myTurn())say=`C’est au tour ${NG.de(esc(P[g.turn]))}.`;
  else if(mine){
    const k=known(mine.can);
    if(aim){const c=g.sky[aim.c],at=c.at[aim.s],f=fits(mine.can,c.ok[aim.s]);news=`Ta ${rank(sel.h)} étoile : ${k==="?"?"aucun indice":k}. Ici, ${range(c.ok[aim.s])}.`;say=f===2?"C’est sûr !":f?"C’est un pari.":"D’après tes indices, ça ne va pas.";if(at)say+=` Elle remplacerait le ${at}.`;go=btn("no","Annuler","alt")+btn("light","Allumer ici")}
    else{news=`Ta ${rank(sel.h)} étoile : ${k==="?"?"aucun indice pour le moment":k}${mine.to.length?`, a eu sa place ${list(mine.to.map(x=>dans(g.sky[x].n)))}`:""}.`;say="Touche sa place dans le ciel.";go=btn("no","Annuler","alt")+btn("drop","La laisser filer","alt")}
  }else if(mate){
    const n=esc(P[sel.to]);
    if(!aim){say=`Touche une étoile allumée pour comparer tout le jeu ${NG.de(n)}, ou une constellation pour montrer où va son ${mate.v}.`;news="";go=btn("no","Annuler","alt")}
    else if(aim.v){const H=g.hands[sel.to],a=H.filter(x=>x.v<aim.v).length;news=`Indice pour ${n} :`;say=split(a,H.length-a,aim.v).replace(/^./,x=>x.toUpperCase())+".";go=btn("no","Annuler","alt")+btn("compare","Donner l’indice")}
    else{const c=g.sky[aim.c],ok=free(c,mate.v);news=ok?`Indice pour ${n} :`:"";say=ok?`Sa ${rank(sel.h)} étoile a sa place ${dans(c.n)}.`:`Le ${mate.v} n’a pas de place libre ${dans(c.n)}.`;go=btn("no","Annuler","alt")+(ok?btn("point","Donner l’indice"):"")}
  }else say=`<b>À toi !</b> Touche une de tes étoiles pour l’allumer, ou celle d’un autre pour l’aider.`;
  put($("desk"),`${news?`<p class="last ${hot&&!sel?"hot":""}">${news}</p>`:""}<p class="say" role="status">${say}</p>${top}<div class="go">${go}</div>`);
}
/* ---------- Gestes ---------- */
const send=m=>{if(sent)return;sent=true;NG.tap(10);room.send(Object.assign({q:g.q},m));setTimeout(()=>{sent=false},1500)};
$("play").addEventListener("click",e=>{
  if(!g||g.phase==="end")return;const b=e.target.closest(".st");
  if(b){if(b.disabled)return;const to=+b.dataset.i,h=+b.dataset.h,same=sel&&sel.to===to&&sel.h===h;hit=[];sel=same?null:{to,h};aim=null;NG.tap(6);return play()}
  const a=e.target.closest("[data-a]");
  if(a){const k=a.dataset.a;
    if(k==="no"){if(aim)aim=null;else sel=null;return play()}
    if(k==="stop")return send({t:"stop"});if(!sel)return;
    if(k==="drop")return send({t:"drop",h:sel.h});if(!aim)return;
    return send(k==="light"?{t:"light",h:sel.h,c:aim.c,s:aim.s}:k==="compare"?{t:"compare",to:sel.to,v:aim.v}:{t:"point",to:sel.to,h:sel.h,c:aim.c})}
  const t=e.target.closest(".tile");if(!t||!sel||!myTurn())return;
  pickSky(+t.dataset.k,t,e);
});
/** La place la plus proche du doigt, pour ne pas exiger un geste précis. */
function pickSky(k,t,e){
  const c=g.sky[k],own=e.target.closest(".star");let i=own?+own.dataset.s:-1;
  if(i<0&&e.clientX){const m=t.querySelector("svg").getScreenCTM(),x=(e.clientX-m.e)/m.a,y=(e.clientY-m.f)/m.d,d=c.p.map(([a,b])=>Math.hypot(a-x,b-y)),n=Math.min(...d);if(n<30)i=d.indexOf(n)}
  if(sel.to===s.me){if(i<0)return;aim={c:k,s:i}}else aim=i>=0&&c.at[i]?{v:c.at[i]}:{c:k};
  NG.tap(6);play();
}
$("play").addEventListener("keydown",e=>{const x=e.target.closest(".star");if(x&&(e.key==="Enter"||e.key===" ")){e.preventDefault();x.dispatchEvent(new MouseEvent("click",{bubbles:true}))}});

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  const win=g.result==="ciel",stop=g.result==="arret",done=g.sky.filter(c=>c.done).length,key=`${s.opts.sky}-${s.opts.level}`,best=NG.store.get("allumeciel.record",{}),old=best[key],rec=win&&(old===undefined||g.left>old);
  if(rec){best[key]=g.left;NG.store.set("allumeciel.record",best)}
  put($("etitle"),stop?"La veillée s’arrête là":win?"Le ciel est allumé !":"L’aube s’est levée");
  put($("enote"),win?`Il restait ${pl(g.left,"tour")} avant l’aube. ${rec&&old!==undefined?"Nouveau record !":!rec?`Votre record : ${pl(old,"tour")}.`:""}`:`${g.lit} étoiles allumées sur ${g.total}, ${pl(done,"constellation")} terminée${done>1?"s":""}.`);
  put($("esky"),g.sky.map((c,k)=>tile(c,k,{})).join(""));
  put($("erows"),P.map((p,i)=>{const t=g.st[i];return `<div class="rw">${face(i)}<span class="n">${esc(p)}<small>${g.gone[i]?"a quitté la partie":`${pl(t.told,"indice")}${t.saved?`, ${pl(t.saved,"comète")}`:""}${t.miss?`, ${pl(t.miss,"étoile")} éteinte${t.miss>1?"s":""}`:""}`}</small></span><span class="v">${pl(t.lit,"étoile")}</span></div>`}).join(""));
  put($("info"),"");show("end");
  if(!s.fresh){NG.beep(win?880:220,.4);if(win)NG.confetti(["#ffc857","#fdf6e3","#a9c6ea","#d9607a"],50,star)}
  if(!stop&&room.once(s.gid)){const l=NG.session("allumeciel");P.forEach((p,i)=>{const t=g.st[i];l.add(p,{m:1,ciels:win?1:0,etoiles:t.lit,indices:t.told,eteintes:t.miss})});l.end()}
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const LEVEL=["longue","normale","courte"];
room=NG.salon({
  game:"allumeciel",min:2,only:true,setup:$("setup"),show,options:()=>({sky:NG.opt("allumeciel.sky",4),level:NG.opt("allumeciel.level",1)}),
  describe:o=>`${o.sky} constellations, nuit ${LEVEL[o.level]}. Environ ${o.sky>3?20:15} minutes, 2 à 5 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{s=g=null;lastGid="";sel=aim=null;put($("info"),"");$("pause").classList.add("hide");document.body.style.setProperty("--dawn",0)}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Vous jouez tous ensemble : allumez toutes les étoiles du ciel avant l’aube.",
    pas:[
      ["Les étoiles","Il y en a soixante, de 1 à 60, chacune en un seul exemplaire. Chacun voit celles des autres, jamais les siennes. Ne dites aucun nombre à voix haute."],
      ["Les constellations","Les nombres grandissent dans le sens des flèches. Il peut y avoir des trous."],
      ["À votre tour","Une seule action, qui rapproche l’aube d’un tour :\n• Allumer une de vos étoiles, sur une place libre ou à la place d’une étoile déjà allumée.\n• Comparer : le jeu dit à un joueur lesquelles de ses étoiles sont avant et après une étoile allumée.\n• Montrer : une étoile d’un joueur a sa place, en ce moment, dans une constellation.\n• Laisser filer une de vos étoiles pour en piocher une autre."]
    ],
    plus:[
      ["Une étoile mal placée","Elle s’éteint, et l’aube avance de 3 tours au lieu d’un."],
      ["Crier « Attends ! »","Quand une étoile monte, les autres ont 6 secondes pour crier « Attends ! ». Cela coûte une comète, et le joueur choisit autre chose. Vous en avez deux pour toute l’équipe."],
      ["Une constellation terminée","Elle rend une comète (trois au plus), et chacun découvre une de ses étoiles."],
      ["Les notes sous les étoiles","Sous chaque étoile, le jeu note ce que son propriétaire en sait. Les lettres A à D sont les constellations montrées."]
    ]
  },
  options:[{id:"allumeciel.sky",label:"Ciel",def:4,choices:[[3,"3 constellations"],[4,"4 constellations"]]},{id:"allumeciel.level",label:"Nuit",def:1,choices:[[0,"Longue, tranquille"],[1,"Normale"],[2,"Courte, corsée"]]}],
  onChange:()=>{if(room)room.sync()}
});
