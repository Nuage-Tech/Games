/* Les Mousses de l'espace : tout l'équipage joue en même temps. Le serveur arbitre tout (server/src/jeux/mousses.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
const HOME=12,CAKE=12,STEP=2300;   /* STEP : durée d'une étape de la nuit */
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,beeped=false,toastT=0,lastEv=0,sel=HOME,timers=[],lastMe=-1,ang=[],film=-1;
const face=i=>NG.avatar(P[i],s.solo?undefined:i),nb=t=>t.replace(/ ([:;!?»€])/g,"\u00a0$1"),sum=m=>m[0]+m[1]+m[2],later=(f,ms)=>timers.push(setTimeout(f,ms));
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const send=m=>{NG.tap(10);room.send(Object.assign({p:g.phase,d:g.day,k:s.me<0?0:g.ships[s.me].k},m))};
const range=n=>Array.from({length:n},(_,i)=>i);
const SP=[["Goulue","Goulues"],["Bondissante","Bondissantes"],["Collante","Collantes"]],many=(n,k)=>`${n} ${SP[k][n>1?1:0]}`,plural=(n,a)=>`${n} ${n>1?a+"s":a}`,list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" et "+a[a.length-1];
const pname=p=>p===HOME?"Douillette":PLANET[p][0],cost=n=>n?`<span class="cost">${n}${BOLT}</span>`:"<small>gratuit</small>";
$("trio").innerHTML=[0,1,2].map(k=>mousse(k)).join("");

/* ---------- La carte, comme sur le serveur ---------- */
const orbit=p=>p/4|0,sector=(p,t)=>(p%4+t[orbit(p)])%4,at=(o,k,t)=>o*4+(k-t[o]+8)%4;
function near(p){
  if(p===HOME)return[0,1,2,3];const t=g.turn,o=orbit(p),k=sector(p,t),l=[at(o,(k+1)%4,t),at(o,(k+3)%4,t),o?at(o-1,k,t):HOME];if(o<2)l.push(at(o+1,k,t));return l;
}
function dist(from){const d=Array(13).fill(-1),q=[from];d[from]=0;for(const p of q)near(p).forEach(x=>{if(d[x]<0){d[x]=d[p]+1;q.push(x)}});return d}
const appetite=m=>m[0]*(g.mood==="fringale"?3:2)+m[1]+m[2],dying=p=>{const x=g.planets[p];return g.phase==="day"&&x.food>0&&!x.calm&&appetite(x.m)>=x.food};

/* ---------- Dessin de la carte ---------- */
const RAD=[74,140,206],SPOTS=[[0,-37],[-23,-31],[23,-31],[-37,-12],[37,-12]],DOCK=[[-12,-42],[12,-42],[0,48],[-50,4],[50,4]];
$("space").innerHTML=`<svg viewBox="-188 -188 376 376" role="group" aria-label="Carte de l’espace"><g aria-hidden="true">${
  /* vermicelles de sucre, toujours les mêmes */
  Array.from({length:46},(_,i)=>{const a=i*2.399,r=22*Math.sqrt(i)+40,x=r*Math.cos(a),y=r*Math.sin(a);return Math.max(Math.abs(x),Math.abs(y))<186?`<path d="M-2.500 0h5" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${i*67%180})" stroke="${["#ff8fb8","#ffd84a","#7fe0c3","#fff3e2","#7cc8ff"][i%5]}" stroke-width="2.200" stroke-linecap="round" opacity=".55"/>`:""}).join("")}
  ${RAD.map(r=>`<circle r="${r}" class="orb"/>`).join("")}<path class="spoke" d="M-146-146L146 146M146-146L-146 146"/></g>
  <g class="home" data-p="12" tabindex="0" role="button"><circle class="halo" r="44"/>${DOUILLETTE}</g>
  ${PLANET.map(([n,d],p)=>`<g class="pl go" data-p="${p}" tabindex="0" role="button"><circle r="38" fill="transparent"/><g class="art">${d}${BITE.map(([x,y])=>`<circle class="bite" cx="${x}" cy="${y}" r="0"/>`).join("")}</g>${CORE}<circle class="halo" r="31"/><text class="num" y="4"></text>${mini(0,-25,21)}${mini(1,0,29)}${mini(2,25,21)}<g class="extra"></g></g>`).join("")}
  <g id="ships"></g></svg>`;
const pls=[...document.querySelectorAll(".pl")],homeEl=document.querySelector(".home");
/* L'angle d'une orbite continue de grandir ou de diminuer : la rotation prend toujours le plus court chemin */
const wind=(old,q)=>{if(old===undefined)return q;const d=((q-old)%4+4)%4;return old+(d===3?-1:d)};
const place=(r,q)=>{const a=-135+q*90;return `rotate(${a}deg) translate(${r}px) rotate(${-a}deg)`};
let shipQ=[];
/** Affiche pl = [[parts, goulues, bondissantes, collantes], …] et la rotation t. */
function draw(pl,t,live){
  ang=t.map((x,o)=>wind(ang[o],x));
  pls.forEach((e,p)=>{
    const [f,...m]=pl[p],calm=live&&g.planets[p].calm,sig=live?radar().filter(c=>c.p===p):[];
    e.style.transform=place(RAD[orbit(p)],p%4+ang[orbit(p)]);
    e.classList.toggle("dead",!f);e.classList.toggle("bad",!!live&&dying(p));e.classList.toggle("sel",!!live&&sel===p);
    e.querySelector(".num").textContent=f;e.querySelectorAll(".bite").forEach((b,i)=>b.setAttribute("r",i<g.full-f?8:0));
    e.querySelectorAll(".mm").forEach((x,k)=>{x.style.opacity=m[k]?1:0;if(m[k])x.querySelector("text").textContent=m[k]});
    put(e.querySelector(".extra"),(calm?'<text class="zz" x="23" y="-17">zzz</text>':"")+sig.map((c,i)=>comet(c.s,-24+i*48,-22,c.n)).join(""));
    e.setAttribute("aria-label",`${pname(p)}, ${f?plural(f,"part"):"planète dévorée"}${m.map((n,k)=>n?", "+many(n,k):"").join("")}`);
  });
  homeEl.classList.toggle("sel",!!live&&sel===HOME);homeEl.setAttribute("aria-label","Douillette, la maison des Mousses");
  const box=$("ships");if(box.children.length!==P.length){box.innerHTML=P.map((_,i)=>`<g class="ship go"><g class="in">${ship(i)}</g></g>`).join("");shipQ=[]}
  g.ships.forEach((x,i)=>{
    const e=box.children[i],home=x.at===HOME,mates=g.ships.flatMap((o,k)=>o.at===x.at&&!g.gone[k]?[k]:[]),[dx,dy]=(home?DOCK:SPOTS)[mates.indexOf(i)]||[0,0];
    e.classList.toggle("hide",g.gone[i]);e.classList.toggle("mine",i===s.me);
    const q=home?shipQ[i]??0:wind(shipQ[i],x.at%4+ang[orbit(x.at)]);shipQ[i]=q;
    e.style.transform=place(home?0:RAD[orbit(x.at)],q);e.firstChild.style.transform=`translate(${dx}px,${dy}px)`;
  });
}
const radar=()=>(g.sig||[]).filter(c=>g.home[c.s]<g.quota);
const raw=()=>g.planets.map(p=>[p.food,...p.m]);
function choose(p){if(!g||g.phase!=="day")return;sel=p;NG.tap(6);draw(raw(),g.turn,true);panel()}
$("space").addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(b)choose(+b.dataset.p)});
$("space").addEventListener("keydown",e=>{const b=e.target.closest("[data-p]");if(b&&(e.key==="Enter"||e.key===" ")){e.preventDefault();choose(+b.dataset.p)}});

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.day].join(),fresh=id!==seen,first=st.fresh,was=g;
  if(!was||was.n!==st.g.n||st.gid!==s.gid){ang=[];shipQ=[]}
  s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];film=-1;["morning","team"].forEach(i=>$(i).classList.add("hide"));if(first)lastEv=g.ev?g.ev.id:0}
  endAt=Date.now()+g.left;clearInterval(clock);tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,250);
  $("pause").classList.toggle("hide",!g.paused||g.phase==="end");
  ({brief,day,night,end:over})[g.phase](fresh,first,was);
  if(!$("team").classList.contains("hide"))team();
}
function tick(){
  const i=$("info");if(!g||g.phase==="end"||g.phase==="night"){i.textContent="";i.classList.remove("late");return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000)),none=g.left===null,late=!none&&g.phase==="day"&&n<=30;NG.text(i,none?"":NG.mmss(n));i.classList.toggle("late",late);
  if(late&&!beeped&&!g.ready[s.me]){beeped=true;NG.beep(520,.15);NG.tap(60)}if(!late)beeped=false;
}
const present=()=>s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]);
const waiting=()=>{const l=present().filter(i=>!g.ready[i]&&i!==s.me);return l.length?`On attend ${list(l.map(i=>P[i]))}`:"On y va"};
document.querySelectorAll(".leave").forEach(b=>NG.quit(b,()=>room.leave()));

/* ---------- Métiers ---------- */
function brief(){
  const mine=s.solo?g.jobs.every(Boolean):g.jobs[s.me],ok=g.ready[s.me],lock=who=>who>=0&&who!==s.me;
  if(s.solo)put($("brief").querySelector("h2"),`${esc(P[s.me])}, choisis ton métier <small>Touche un métier déjà pris pour en changer</small>`);
  put($("jobs"),Object.keys(JOB).map(j=>{const [n,t,d]=JOB[j],who=g.jobs.indexOf(j);return `<button type="button" data-j="${j}" aria-pressed="${who===s.me}" class="${who>=0&&who!==s.me?"taken":""}" ${ok||lock(who)&&!s.solo?"disabled":""}>${d}<span><b>${n}</b>${t}</span>${who>=0?face(who):"<span></span>"}</button>`}).join(""));
  const b=$("brief").querySelector(".ready");b.disabled=!mine||ok;b.textContent=ok?waiting():mine?"Décoller":"Choisis un métier";b.onclick=()=>{send({t:"ready"});if(s.solo)room.seat(0)};
  show("brief");
}
$("jobs").onclick=e=>{
  const b=e.target.closest("[data-j]");if(!b||b.disabled)return;
  const j=b.dataset.j,who=g.jobs.indexOf(j);
  if(s.solo&&who>=0&&who!==s.me)return room.seat(who);
  send({t:"job",j});if(s.solo){const k=g.jobs.findIndex((x,i)=>!x&&i!==s.me);if(k>=0)room.seat(k)}
};

/* ---------- Le jour ---------- */
const lostN=pl=>(pl||raw()).filter(p=>!p[0]).length;
function hud(lost){
  put($("hud"),`<button type="button" class="day" aria-label="Jour ${g.day} sur ${g.days}, météo du jour"><span>Jour ${g.day}<small>sur ${g.days}</small></span></button>${g.home.map((n,k)=>`<span class="${n>=g.quota?"ok":""}" role="img" aria-label="${SP[k][1]} rentrées : ${n} sur ${g.quota}">${mousse(k)}${n>=g.quota?"✓":`${n}/${g.quota}`}</span>`).join("")}<span class="${lost>=g.lost-1?"low":""}" role="img" aria-label="Planètes dévorées : ${lost} sur ${g.lost}"><svg viewBox="-28 -28 56 56">${CORE.replace('class="core"',"")}</svg>${lost}/${g.lost}</span>`);
}
$("hud").onclick=e=>{if(e.target.closest(".day")&&g.phase==="day")morning()};
function day(fresh,first){
  const x=g.ships[s.me];
  if(fresh||s.me!==lastMe)sel=x.at;lastMe=s.me;
  hud(lostN());draw(raw(),g.turn,true);
  put($("crew"),P.map((p,i)=>g.gone[i]?"":`<button type="button" data-i="${i}" ${s.solo?`aria-pressed="${i===s.me}"`:""} class="${g.ready[i]?"ok":""} ${s.players[i].off?"away":""}" aria-label="${esc(p)}, ${plural(g.ships[i].e,"énergie")}${g.ready[i]?", a fini":""}">${face(i)}${g.ready[i]?"✓":g.ships[i].e+BOLT}</button>`).join(""));
  const ok=g.ready[s.me],cap=g.jobs[s.me]==="demenageur"?6:3,cells=x.hold.flatMap((n,k)=>Array(n).fill(k));
  put($("me"),`<span class="en">${BOLT}${x.e}${x.free?`<small>+ ${plural(x.free,"saut")}<br>gratuit${x.free>1?"s":""}</small>`:""}</span><span class="hold ${cap>3?"big":""}" role="img" aria-label="Ta soute : ${cells.length?list(x.hold.flatMap((n,k)=>n?[many(n,k)]:[])):"vide"}">${Array.from({length:cap},(_,i)=>cells[i]===undefined?"<i></i>":`<i class="on">${mousse(cells[i])}</i>`).join("")}</span>`);
  panel();
  const b=$("done");b.className=ok?"alt":"";b.disabled=false;b.textContent=ok?"Reprendre":"J’ai fini";b.onclick=()=>send({t:"ready",v:!ok});if(s.solo)finish(b);
  show("play");
  if(fresh){if(!first)NG.beep(700,.12);morning()}else news();
}
/* Un seul téléphone : la journée finit pour tout l'équipage. Un second appui est demandé s'il reste de l'énergie. */
function finish(b){
  b.textContent="Finir";
  b.onclick=()=>{
    const left=g.ships.reduce((a,x)=>a+x.e,0);if(!left||b.classList.contains("sure"))return send({t:"ready"});
    b.classList.add("sure");b.textContent="Sûr ?";toast(`Il reste ${plural(left,"énergie")} dans l’équipage`);later(()=>{if(b.classList.contains("sure")){b.classList.remove("sure");b.textContent="Finir"}},3000);
  };
}
/* Ce que devient une planète cette nuit, d'après ce qu'on voit maintenant */
function forecast(p){
  const x=g.planets[p];if(!sum(x.m))return "Aucune Mousse ici.";if(x.calm)return "Tout le monde dort : rien ne bouge cette nuit.";
  const eat=appetite(x.m),kids=x.m.reduce((a,n,k)=>a+(n/2|0)*(g.mood==="caline"?2:1),0);
  if(!x.food)return "Il n’y a plus rien à manger ici.";
  return eat>=x.food?`<span class="warn">Dévorée cette nuit si rien ne change !</span>`:`Cette nuit : ${plural(eat,"part")} ${eat>1?"mangées":"mangée"}${kids?`, ${plural(kids,"petit")} de plus`:""}.`;
}
function panel(){
  const i=s.me,x=g.ships[i],p=sel,home=p===HOME,here=p===x.at,o=home?null:g.planets[p],job=g.jobs[i],cap=job==="demenageur"?6:3,load=sum(x.hold),space=cap-load,btn=[];
  if(g.ready[i]){put($("panel"),`<div class="where"><h3>Ta journée est finie</h3><p>${waiting()}. La nuit tombe quand tout le monde a fini.</p></div>`);return}
  const add=(cls,a,txt,no)=>btn.push(`<button type="button" class="${cls}" data-m='${JSON.stringify(a)}' ${no?"disabled":""}>${txt}</button>`),e=x.e;
  if(!here){const d=dist(x.at)[p],c=Math.max(0,d-x.free);add("main wide",{t:"go",to:p},`${home?load?"Ramener ta soute à Douillette":"Voler à Douillette":"Voler ici"} ${cost(c)}`,c>e)}
  if(here&&o){
    o.m.forEach((n,k)=>{if(n){const q=Math.min(k===2?1:2,n,Math.max(1,space));add("main",{t:"grab",s:k},`${mousse(k)}<span>Attraper ${q}</span>${cost(1)}`,!e||!space)}});
    if(o.food)add("",{t:"feed"},`<span>Cuisiner +${Math.min(CAKE-o.food,job==="cuisinier"?6:2)} parts</span>${cost(1)}`,!e||o.food>=CAKE);
    if(job==="berceur"&&o.food&&sum(o.m)&&!o.calm)add("job",{t:"sing"},`<span>Endormir la planète</span>${cost(1)}`,!e);
  }
  if(job==="flutiste"&&!here&&!home&&x.at!==HOME&&g.planets[x.at].food&&near(x.at).includes(p))o.m.forEach((n,k)=>{if(n)add("job",{t:"pipe",from:p,s:k},`${mousse(k)}<span>Attirer vers toi</span>${cost(1)}`,!e)});
  if(job==="facteur"&&here&&!home&&load)add("job",{t:"mail"},`<span>Expédier ${Math.min(2,load)} Mousse${load>1?"s":""}</span>${cost(1)}`,!e);
  if(job==="astronome"&&!home){add("job",{t:"spin",o:orbit(p),v:3},`<span>↺ Tourner l’orbite</span>${cost(1)}`,!e);add("job",{t:"spin",o:orbit(p),v:1},`<span>↻ Tourner l’orbite</span>${cost(1)}`,!e)}
  if(here&&load)g.ships.forEach((y,k)=>{if(k!==i&&!g.gone[k]&&y.at===p&&sum(y.hold)<(g.jobs[k]==="demenageur"?6:3))add("wide",{t:"give",to:k},`<span>Donner ta soute à ${esc(P[k])}</span>${cost(0)}`)});
  [...new Set(x.gifts)].forEach(k=>{
    const ok={gateau:!home&&o.food&&o.food<CAKE,bulle:!home&&o.food&&!o.calm&&sum(o.m),ver:!here,cafe:true,filet:here&&!home&&sum(o.m)&&space}[k],n=x.gifts.filter(y=>y===k).length;
    if(ok)add("gift wide",{t:"gift",g:k,...(k==="gateau"||k==="bulle"||k==="ver"?{to:p}:{})},`${GPIC}<span><b>${GIFT[k][0]}${n>1?` ×${n}`:""}</b> : ${GIFT[k][1]}</span>`);
  });
  const idle=x.gifts.length&&!btn.some(b=>b.includes("gift"))?` Cadeau en réserve : ${list([...new Set(x.gifts)].map(k=>GIFT[k][0]))}.`:"";
  put($("panel"),`<div class="where"><h3>${pname(p)}<small>${home?"la maison des Mousses":o.food?plural(o.food,"part"):"dévorée"}${here?", tu es ici":""}</small></h3><p>${home?here?"Touche une planète pour partir.":"Les Mousses de ta soute descendent dès ton arrivée.":forecast(p)+radar().filter(c=>c.p===p).map(c=>`${s.solo?"":" Ton radar :"} ${many(c.n,c.s)} en approche.`).join("")}${idle}</p></div><div class="acts">${btn.join("")}</div>`);
}
$("panel").onclick=e=>{const b=e.target.closest("[data-m]");if(!b||b.disabled)return;const m=JSON.parse(b.dataset.m);send(m);if(m.t==="go"||m.g==="ver")sel=m.to};

/* Le matin : la météo pour tous, et le radar pour soi */
function morning(){
  const [n,t,c,d]=MOOD[g.mood],others=g.eyes.filter(i=>i!==s.me).length;
  $("mtitle").textContent=`Jour ${g.day}`;
  put($("mbody"),`<div class="msg">${pic(c,d)}<span><b>${n}</b>${t}</span></div>`+g.sig.map(x=>`<div class="msg eye">${mousse(x.s)}<span><b>${s.solo?"Comète":"Ton radar"}</b>Une comète apportera ${many(x.n,x.s)} sur ${pname(x.p)} cette nuit.${s.solo?"":" Préviens les autres !"}</span></div>`).join("")+
    (others?`<p class="note">${others>1?`${others} autres comètes sont visibles`:"Une autre comète est visible"} sur d’autres radars. Demande à l’équipage.</p>`:g.eyes.length||g.sig.length||g.mood==="calme"?"":`<p class="note">Aucune comète en vue.</p>`)+(g.day===g.days?"<p><b>Dernier jour : Douillette se referme ce soir !</b></p>":""));
  $("morning").classList.remove("hide");
}
$("mgo").onclick=()=>$("morning").classList.add("hide");
function team(){
  $("tbody").innerHTML=nb(P.map((p,i)=>{const j=JOB[g.jobs[i]],x=g.ships[i],l=x.hold.flatMap((n,k)=>n?[many(n,k)]:[]);return `<div class="rw">${face(i)}<span class="n">${esc(p)}, ${j?j[0].toLowerCase():""}<small>${g.gone[i]?"a quitté la partie":`${j?j[1]:""}${g.phase==="day"?` ${plural(x.e,"énergie")}, sur ${pname(x.at)}, soute : ${l.length?list(l):"vide"}${x.gifts.length?`. Cadeaux : ${list(x.gifts.map(k=>GIFT[k][0].toLowerCase()))}`:""}.`:""}`}</small></span>${j?j[2]:""}</div>`}).join(""));
}
$("crew").onclick=e=>{const b=e.target.closest("[data-i]");if(s.solo&&b&&+b.dataset.i!==s.me)return NG.tap(8),room.seat(+b.dataset.i);team();$("team").classList.remove("hide");$("team").firstElementChild.scrollTop=0};
$("tclose").onclick=()=>$("team").classList.add("hide");
["morning","team"].forEach(i=>$(i).addEventListener("click",e=>{if(e.target===$(i))$(i).classList.add("hide")}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")["morning","team"].forEach(i=>$(i).classList.add("hide"))});

/* Ce que fait l'équipage, annoncé à tous */
function news(){
  const e=g.ev;if(!e||e.id===lastEv)return;lastEv=e.id;const me=e.i===s.me&&!s.solo,who=me?"Tu":esc(P[e.i]),v=(a,b)=>`${who} ${me?a:b}`;
  if(e.k==="maison"){
    const T=e.full.length?`${list(e.full.map(k=>SP[k][1]))} : famille au complet !`:v(`ramènes ${plural(e.n,"Mousse")}`,`ramène ${plural(e.n,"Mousse")}`)+(e.won.length?` et ${me?"reçois":"reçoit"} : ${list(e.won.map(k=>GIFT[k][0].toLowerCase()))}`:"");
    toast(T,e.full.length||(me&&e.won.length));NG.beep(880,.1);later(()=>NG.beep(1180,.14),110);if(e.full.length)NG.confetti(COLOR.concat("#fff3e2","#7fe0c3"),50);else if(me)NG.confetti(e.won.length?["#ffd84a","#ff7aa8"]:COLOR,14);return;
  }
  if(e.i===s.me)return;
  toast({vole:()=>`${who} vole vers ${pname(e.p)}`,attrape:()=>`${who} attrape ${many(e.n,e.s)}`,cuisine:()=>`${who} cuisine : +${e.n} sur ${pname(e.p)}`,donne:()=>e.to===s.me?`${who} te donne ${plural(e.n,"Mousse")}`:`${who} donne ${plural(e.n,"Mousse")} à ${esc(P[e.to])}`,berce:()=>`${who} endort ${pname(e.p)}`,tourne:()=>`${who} tourne une orbite`,flute:()=>`${who} attire ${many(e.n,e.s)} sur ${pname(e.p)}`,cadeau:()=>`${who} utilise : ${GIFT[e.g][0].toLowerCase()}`}[e.k]());
}
function toast(t,big){clearTimeout(toastT);const x=$("toast");x.innerHTML=nb(t);x.classList.toggle("big",!!big);if(t)toastT=setTimeout(()=>{x.textContent=""},big?3200:1900)}

/* ---------- La nuit : les étapes gardées par le serveur sont rejouées l'une après l'autre ---------- */
const FILM={
  soir:()=>["La nuit tombe","Tout l’équipage retient son souffle."],mange:()=>["Elles mangent…","Chaque Mousse croque une part, chaque Goulue deux ou plus."],
  fuite:x=>["Planète dévorée !",`${list(x.p.map(pname))} : il ne reste que le trognon. Ses Mousses filent chez les voisines.`],
  petits:x=>["Des petits !",`${plural(x.n,"Mousse")} de plus dans l’espace.`],cometes:x=>["Comètes !",list(x.p.map((p,i)=>`${SP[x.s[i]][1]} sur ${pname(p)}`))+"."],
  tourne:()=>["Les orbites tournent","De nouvelles routes s’ouvrent."]
};
function play(skip,then){
  const f=g.film;$("crew").innerHTML="";$("crew").src_="";put($("me"),"");$("done").className="hide";toast("");show("play");
  const step=k=>{
    if(k>=f.length){film=k;then();return}
    film=k;const x=f[k],[t,d]=FILM[x.k](x);hud(lostN(x.pl));draw(x.pl,x.turn);put($("panel"),`<div class="film"><h3>${t}</h3><p>${d}</p></div>`);
    if(x.k==="mange")[0,160,320].forEach(m=>later(()=>NG.beep(190+m/8,.07),m));if(x.k==="petits")NG.beep(990,.12);if(x.k==="fuite"){NG.beep(130,.5);NG.tap(200)}if(x.k==="cometes")NG.beep(420,.3);
    later(()=>step(k+1),k?STEP:900);
  };
  if(skip){film=f.length;then()}else step(0);
}
function night(fresh,first){
  if(fresh)return play(first,recap);
  if(film>=g.film.length)recap();
}
function recap(){
  const f=g.film,a=f[0].pl,b=raw(),diff=sum(b.reduce((t,p)=>t.map((x,k)=>x+p[k+1]),[0,0,0]))-sum(a.reduce((t,p)=>t.map((x,k)=>x+p[k+1]),[0,0,0])),fell=f.find(x=>x.k==="fuite"),risk=b.flatMap((p,i)=>p[0]&&p[1]*2+p[2]+p[3]>=p[0]?[pname(i)]:[]),ok=g.ready[s.me],b1=$("done");
  hud(lostN());draw(b,g.turn);
  put($("panel"),`<div class="film"><h3>Au petit matin</h3><ul><li>${diff>0?`<b>${plural(diff,"Mousse")}</b> de plus que hier soir.`:"Pas une Mousse de plus. Bravo !"}</li>${fell?`<li><b>${list(fell.p.map(pname))}</b> : ${fell.p.length>1?"dévorées":"dévorée"}. Vous en avez perdu ${lostN()}. À ${g.lost}, la partie est finie.</li>`:""}<li>${risk.length?`Dévorée${risk.length>1?"s":""} ce soir si rien ne change : <b>${list(risk)}</b>.`:"Aucune planète en danger immédiat."}</li></ul></div>`);
  b1.className="go-on";b1.disabled=ok;b1.textContent=ok?waiting():"Jour suivant";b1.onclick=()=>send({t:"ready"});
}

/* ---------- Fin ---------- */
const WHY={gagne:["Toutes à la maison !","Les trois familles sont au complet. Douillette ronronne."],croque:["Tout est croqué…","Trop de planètes ont été dévorées. Les Mousses n’ont même plus faim."],ferme:["Douillette s’est refermée","Le dernier jour est passé, et il manquait encore des Mousses."],arret:["La partie s’arrête là","Il n’y a plus personne à bord."]};
function over(fresh,first){
  const boss=s.me===s.host;$("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(fresh)play(first||!g.film.length,()=>finale(first));
}
function finale(first){
  const win=g.result==="gagne",[t,d]=WHY[g.result],f=v=>Object.fromEntries(P.map((p,i)=>[p,v(i)])),all=sum(g.home);
  $("etitle").innerHTML=nb(`${t} <small>${win?`En ${plural(g.day,"jour")}`:`Jour ${g.day} sur ${g.days}`}</small>`);
  $("etrio").innerHTML=g.home.map((n,k)=>`<span>${mousse(k)}${SP[k][1]}<b>${Math.min(n,g.quota)}/${g.quota}</b></span>`).join("");
  let text=d;
  if(g.result!=="arret"&&room.once(s.gid)){
    NG.saveGame("mousses",f(()=>all),f(i=>({m:1,sauves:win?1:0,ramenees:g.st[i].home,parts:g.st[i].fed})));
  }
  $("etext").textContent=nb(text);
  $("erows").innerHTML=P.map((_,i)=>i).sort((a,b)=>g.st[b].home-g.st[a].home).map(i=>`<div class="rw">${face(i)}<span class="n">${esc(P[i])}<small>${JOB[g.jobs[i]]?JOB[g.jobs[i]][0]:""}, ${plural(g.st[i].fed,"part")} ${g.st[i].fed>1?"cuisinées":"cuisinée"}</small></span><span class="v">${plural(g.st[i].home,"Mousse")}</span></div>`).join("");
  show("end");if(!first){if(win){NG.confetti(COLOR.concat("#7fe0c3","#cdb6ff"),70);NG.beep(880,.2)}else NG.beep(150,.5)}
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const LEVEL=["Tranquille","Normal","Corsé"],DAYS=[[180,"3 minutes"],[240,"4 minutes"],[420,"7 minutes"]];
room=NG.solo({
  min:2,max:5,hush:()=>{timers.forEach(clearTimeout);timers=[];clearInterval(clock);$("info").textContent=""},
  /* tout le monde autour du même écran : on choisit quel vaisseau agit, et le jour finit pour tous */
  turn:(j,{chosen})=>j.phase==="night"?{}:{i:chosen,all:range(j.n)},
  open(v,j){if(j.phase==="day"){v.sig=j.comets.map(({p,s,n})=>({p,s,n}));v.eyes=[]}},
  salon:{best:"salon",one:"Tout l’équipage autour du même écran. Une tablette, c’est encore mieux.",
  game:"mousses",min:2,setup:$("setup"),show,options:()=>({level:NG.opt("mousses.level",1),time:NG.opt("mousses.time",240)}),
  describe:o=>`Niveau ${LEVEL[o.level].toLowerCase()}, ${DAYS.find(d=>d[0]===o.time)[1]} au plus par jour. Environ 30 minutes, 2 à 5 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{timers.forEach(clearTimeout);timers=[];clearInterval(clock);s=g=null;seen="";toast("");$("info").textContent="";$("info").classList.remove("late");["morning","team","pause"].forEach(i=>$(i).classList.add("hide"))}}
});
NG.panel({
  rules:{
    but:"Les Mousses se sont échappées de Douillette, et elles mangent les planètes. Ramenez les trois familles au complet, tous ensemble.",
    pas:[
      ["Le jour","Tout l’équipage joue en même temps. Un saut vers une planète voisine, une prise ou une part de cuisine coûte une énergie. Touche une planète pour voir ce que tu peux y faire."],
      ["La soute","Elle contient trois Mousses. Elles descendent dès que tu arrives à Douillette. Deux vaisseaux au même endroit peuvent s’échanger leur soute gratuitement."],
      ["La nuit","Chaque Mousse mange une part, et une planète sans parts est dévorée. Puis chaque paire de la même espèce fait un petit : ne laissez qu’une Mousse, et elle n’en fera pas."]
    ],
    plus:[
      ["Quand c’est perdu","Si trop de planètes sont dévorées, ou si Douillette se referme après le dernier jour. Vous gagnez ou perdez ensemble."],
      ["Les trois espèces","Les Goulues mangent deux parts. Les petits des Bondissantes naissent sur la planète suivante de l’orbite, dans le sens des aiguilles d’une montre. Les Collantes s’attrapent une par une."],
      ["Les comètes","Des comètes amènent d’autres Mousses. Chacun ne voit que celles de son radar : parlez-vous !"],
      ["Les orbites tournent","À la fin de la nuit, l’orbite du centre et celle du bord tournent d’un quart de tour, en sens contraires. Les routes entre orbites changent donc chaque jour."],
      ["Cadeaux et familles","Toutes les cinq Mousses ramenées, un cadeau. Quand une famille est au complet, ses dernières Mousses rentrent toutes seules."],
      ["Avec un seul téléphone","Tout l’équipage joue autour du même écran : touche un visage pour prendre son vaisseau. Les comètes sont visibles par tous, et il n’y a pas de limite de temps."]
    ]
  },
  options:[{id:"mousses.level",label:"Niveau",def:1,choices:LEVEL.map((l,i)=>[i,l])},{id:"mousses.time",label:"Temps par jour",def:240,choices:DAYS}],
  onChange:()=>{if(room)room.sync()}
});
