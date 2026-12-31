/* Le Casse : un cambrioleur à l'intérieur, les autres le guident. Le serveur arbitre tout (server/src/jeux/casse.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,lastEv=0,tab="",sel=-1,run=false,dial=[],toastT=0;
const face=i=>NG.avatar(P[i],i),plural=(n,a,b)=>`${n} ${n>1?b||a+"s":a}`,nb=t=>t.replace(/ ([:;!?»€])/g,"\u00a0$1");
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const send=m=>{NG.tap(10);room.send(Object.assign({p:g.phase,k:g.night,q:g.q},m))};
const euros=k=>`${k?k.toLocaleString("fr-FR")+"\u202f000":"0"} €`,cap=t=>t[0].toUpperCase()+t.slice(1);
const DIR=["Nord","Est","Sud","Ouest"],TO=["au nord","à l’est","au sud","à l’ouest"],name=(c,w)=>"ABCDE"[c%w]+((c/w|0)+1);
const side=(m,c,d)=>{const x=c%m.w,y=c/m.w|0;return d===0?(y?c-m.w:-1):d===1?(x<m.w-1?c+1:-1):d===2?(y<m.h-1?c+m.w:-1):x?c-1:-1};
const list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" et "+a[a.length-1];

/* ---------- Dessins ---------- */
const F='fill="currentColor"',ico=(d,at)=>`<svg class="i" viewBox="0 0 64 64" aria-hidden="true" ${at||""}>${d}</svg>`;
/* Décors, dans l'ordre de BATIMENTS (server/src/jeux/casse-batiments.js) : nom pour l'Architecte, dessin pour tous */
const DECOR={
  musee:[["cheval en bronze",'<path d="M12 58h40M20 58V42q-5-2-5-9 0-7 9-7h11l6-14 3 3 9 7-3 6-7-1-3 9v22M28 58V44h8v14M15 32q-6 2-5 12"/>'],
    ["sarcophage",'<path d="M32 5q11 0 11 12l7 10-7 31H21l-7-31 7-10Q21 5 32 5z"/><circle cx="32" cy="17" r="6"/><path d="M19 34h26M21 43h22M22 51h20"/>'],
    ["grand vase",'<path d="M24 6h16M27 6q0 9-7 14-7 8-1 20 5 9 7 18h12q2-9 7-18 6-12-1-20-7-5-7-14M20 20q-10-1-8 8 1 5 6 5M44 20q10-1 8 8-1 5-6 5M18 32h28"/>'],
    ["crâne de dinosaure",'<path d="M6 30Q8 12 28 12h20q10 2 10 14v8H40l-4 6H22Q8 40 6 30zM40 34l3 6 3-6 3 6 3-6 3 6M22 40v10h32l-4-5"/><circle cx="24" cy="24" r="5"/>'],
    ["armure",'<path d="M22 22V12q0-7 10-7t10 7v10H22zM22 14h20M32 14v8M12 58V34q0-10 10-10h20q8 0 8 8M20 34v24h24V34M20 44h24M54 14v44M49 20l5-12 5 12z"/>'],
    ["buste en marbre",'<path d="M21 20q0-14 11-14t11 14q0 6-4 10v6q15 2 15 12H10q0-10 15-12v-6q-4-4-4-10zM21 48v10h22V48M14 58h36M28 21h.5M37 21h.5M30 29h5"/>'],
    ["globe terrestre",'<circle cx="30" cy="26" r="17"/><path d="M13 26h34M30 9q-10 17 0 34M30 9q10 17 0 34M46 7q14 16 0 34-14 13-31 5M32 50v8M20 58h24"/>']],
  casino:[["roulette",'<circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="15"/><circle cx="32" cy="32" r="4"/><path d="M32 7v10M32 47v10M7 32h10M47 32h10M14 14l7 7M43 43l7 7M50 14l-7 7M21 43l-7 7"/>'],
    ["machine à sous",`<path d="M10 58V14q0-8 8-8h20q8 0 8 8v44zM10 18h36M16 26h24v14H16zM24 26v14M32 26v14M18 50h20M46 36h9V20"/><circle cx="55" cy="16" r="4" ${F}/>`],
    ["piano",'<path d="M8 56V12h48v44M8 30h48v11H8zM16 30v6M24 30v6M32 30v6M40 30v6M48 30v6M24 18h16v12M15 41v15M49 41v15"/>'],
    ["bar à cocktails",'<path d="M12 12h40L32 34zM32 34v18M20 54h24M22 22h20"/><circle cx="46" cy="10" r="5"/>'],
    ["table de cartes",`<path d="M8 17l22-6 9 36-22 6zM33 12l19 3-5 37-8-1"/><path d="M23 24q8 4 3 13-9-3-3-13z" ${F}/>`],
    ["grand lustre",'<path d="M32 4v12M20 16h24l8 14H12zM12 30q2 14 20 14t20-14M32 44v8M20 38v12M44 38v12M12 30v8M52 30v8"/><circle cx="32" cy="56" r="3"/>'],
    ["aquarium",`<path d="M8 12h48v40H8zM8 21q6-4 12 0t12 0 12 0 12 0M4 58h56M24 36q9-10 18 0-9 10-18 0zM24 36l-8-6v12z"/><circle cx="36" cy="34" r="1.500" ${F}/>`]],
  banque:[["plante verte",'<path d="M20 42h24l-4 16H24zM32 42V22M32 32Q14 32 12 14q20 0 20 18M32 26Q34 8 54 8q0 18-22 18"/>'],
    ["grande horloge",`<path d="M18 26V14q0-9 14-9t14 9v12M18 26h28v30H18zM14 58h36M32 32v12M32 13v4l3 2"/><circle cx="32" cy="17" r="8"/><circle cx="32" cy="47" r="3.500" ${F}/>`],
    ["lampe de bureau",'<path d="M10 28q0-16 22-16t22 16zM32 28v22M18 56q2-6 14-6t14 6zM45 28v10M32 12V6"/>'],
    ["balance",'<path d="M32 8v46M20 56h24M11 16h42M11 16L4 36h14zM53 16l-7 20h14zM4 36q7 9 14 0M46 36q7 9 14 0"/>'],
    ["cochon géant",`<path d="M10 32q2-16 22-16 8 0 13 4l7-5v9q4 4 5 9h4v9h-6q-3 5-7 7v7h-9v-5H27v5h-9v-7q-8-6-8-17zM25 23h12M9 28q-5-2-3-8"/><circle cx="46" cy="30" r="2" ${F}/>`],
    ["tableau",'<path d="M6 12h52v42H6zM13 19h38v28H13zM13 42l11-13 8 9 6-6 13 12M22 12L32 4l10 8"/><circle cx="42" cy="26" r="3"/>'],
    ["canapé",'<path d="M14 30V20q0-6 6-6h24q6 0 6 6v10M8 30q6 0 6 8h36q0-8 6-8 5 0 5 6v14H3V36q0-6 5-6zM32 14v24M10 50v6M54 50v6"/>']]
};
const eyes=(a,b,y)=>`<circle cx="${a}" cy="${y}" r="2.500" ${F}/><circle cx="${b}" cy="${y}" r="2.500" ${F}/>`;
const ANIMAL=[["hibou",'<path d="M16 10l7 7q9-3 18 0l7-7v28q0 18-16 18T16 38zM30 34l2 5 2-5M25 46q7 5 14 0"/><circle cx="25" cy="27" r="5"/><circle cx="39" cy="27" r="5"/>'],
  ["chat",`<path d="M12 9l10 9q10-3 20 0l10-9v27q0 16-20 18-20-2-20-18zM29 37h6l-3 4zM32 41v4M6 36l12 2M58 36l-12 2"/>${eyes(24,40,30)}`],
  ["poisson",`<path d="M6 32q15-21 36-6l14-10v32L42 38Q21 53 6 32zM30 23q5 9 0 18"/><circle cx="19" cy="29" r="2.500" ${F}/>`],
  ["serpent",`<path d="M44 12q-24-8-24 6 0 10 13 10t13 10q0 14-17 14-15 0-17-11M44 12q9-3 11 3-2 6-11 4-5-3 0-7zM55 15h6"/>`],
  ["lapin",`<path d="M25 26Q14 4 22 5q7 1 7 19M39 26Q50 4 42 5q-7 1-7 19M32 24q17 0 17 17 0 16-17 16T15 41q0-17 17-17zM30 45h4l-2 3z"/>${eyes(25,39,38)}`],
  ["escargot",'<path d="M4 56h44q10 0 10-11V30M50 34V20M58 30l3-10M50 34q0 8-6 10"/><circle cx="26" cy="37" r="19"/><path d="M26 46q-9 0-9-9 1-8 9-8 7 1 7 8-1 5-7 4"/>']];
const HANDLE=[["volant",'<circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="5"/><path d="M32 12v15M32 37v15M12 32h15M37 32h15"/>'],
  ["étoile",'<path d="M32 8l7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 26l17-2z"/>'],["levier",`<circle cx="20" cy="44" r="10"/><path d="M27 37L50 14"/><circle cx="50" cy="14" r="6" ${F}/>`]];
const FLOOR=[["parquet","#d99a4e"],["carrelage","#fff6e0"],["tapis rouge","#e0603f"]];
const floorArt=(f,w,h)=>f===0?`<path d="${[1,2,3].map(i=>`M0 ${h*i/4}h${w}`).join("")}M${w*.3} 0v${h/4}M${w*.65} ${h/4}v${h/4}M${w*.2} ${h/2}v${h/4}M${w*.75} ${h*.75}v${h/4}" stroke="#a5682a" stroke-width="1.500" fill="none"/>`:
  f===1?`<path d="M0 0h${w/4}v${h/2}H0zM${w/2} 0h${w/4}v${h/2}h-${w/4}zM${w/4} ${h/2}h${w/4}v${h/2}h-${w/4}zM${w*.75} ${h/2}h${w/4}v${h/2}h-${w/4}z" fill="#c9bda4"/>`:
  `<rect x="${w*.09}" y="${h*.09}" width="${w*.82}" height="${h*.82}" fill="none" stroke="#a02c10" stroke-width="2.500"/>`;
const SAFE='<rect x="8" y="10" width="48" height="42" rx="6"/><circle cx="32" cy="31" r="10"/><path d="M32 21v5M32 36v5M22 31h5M37 31h5M16 52v5M48 52v5"/>',STAR=`<path d="M32 6l8 17 19 2-14 13 4 19-17-10-17 10 4-19L5 25l19-2z" ${F}/>`;
const CAM=on=>`<path d="M8 20l34-9 5 19-34 9zM47 18l10-3 3 11-10 3M20 37v13H8M8 42v14" ${on?'fill="#ff4a22"':""}/>`,EXIT='<path d="M16 58V8h32v50M8 58h48M26 32h22M40 24l9 8-9 8"/>';
const FRONT={musee:'<path d="M60 58L160 18l100 40z" fill="#fbeecf"/><path d="M66 64h188v8H66zM76 78h16v44H76zM112 78h16v44h-16zM152 78h16v44h-16zM192 78h16v44h-16zM228 78h16v44h-16zM56 126h208v10H56z" fill="#fbeecf"/>',
  casino:'<path d="M70 136V62h180v74z" fill="#fbeecf"/><path d="M50 40h220v30H50z" fill="#ffc21a"/><path d="M70 55h180" stroke="#1a1410" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 20"/><path d="M146 136v-34q14-18 28 0v34z" fill="#1a1410"/><path d="M160 6l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z" fill="#ffc21a"/><path d="M90 86h30v22H90zM200 86h30v22h-30z" fill="#1a1410"/>',
  banque:'<path d="M76 136V34h168v102z" fill="#fbeecf"/><path d="M64 24h192v12H64z" fill="#fbeecf"/><circle cx="160" cy="92" r="30" fill="#1a1410"/><circle cx="160" cy="92" r="19" fill="none" stroke="#ffc21a" stroke-width="6"/><path d="M160 66v52M134 92h52" stroke="#ffc21a" stroke-width="5"/><path d="M90 48h20v18H90zM150 44h20v12h-20zM210 48h20v18h-20zM90 84h20v18H90zM210 84h20v18h-20z" fill="#1a1410"/>'};
const front=id=>`<svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="266" cy="38" r="22" fill="#ffc21a"/><path d="M-20 140L110 0h120l110 140z" fill="#d23c1b"/>${FRONT[id]}</svg>`;

/* ---------- Rôles ---------- */
const ROLE={
  b:["Cambrioleur",'<path d="M12 28q0-20 20-20t20 20M8 28h48v12q-10 6-20-2h-8q-10 8-20 2zM16 44q2 14 16 14t16-14"/><path d="M18 33h8M38 33h8"/>',"Tu es à l’intérieur, et tu ne vois que ta salle. Décris-la aux autres, puis suis leurs conseils.","Courir : la première salle ne coûte pas de pas"],
  a:["Architecte",'<path d="M8 10h48v44H8zM30 10v16M30 38v16M8 32h12M44 32h12M30 32h2"/>',"Tu as le plan. Trouve où est le Cambrioleur d’après ce qu’il décrit, puis guide-le vers le coffre et une sortie.","Ouvrir un passage secret dans un mur"],
  g:["Guetteur",'<circle cx="18" cy="42" r="12"/><circle cx="46" cy="42" r="12"/><path d="M8 36l8-24h8l4 26M56 36l-8-24h-8l-4 26M28 38q4-4 8 0"/>',"Tu vois les gardes et leur prochain déplacement. Préviens les autres, salle par salle.","Retenir un garde pendant un pas"],
  p:["Perceur",'<path d="M14 6h36v52H14zM22 6v52M30 18h12M30 28h12M30 38h8"/>',"Tu vois les caméras, et tu as le carnet des codes. Fais-toi décrire le coffre pour trouver la bonne page.","Couper une caméra pour toute la nuit"]
};
const roleOf=r=>ROLE[r[0]];

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.night].join(),fresh=id!==seen,first=st.fresh;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){sel=-1;run=false;tab="";$("vault").classList.add("hide");say("");lastEv=g.ev?g.ev.id:0}
  endAt=Date.now()+g.left;clearInterval(clock);tickClock();if(g.phase!=="end"&&!g.paused)clock=setInterval(tickClock,250);
  $("pause").classList.toggle("hide",!g.paused||g.phase==="end");
  if(g.paused)$("ptext").textContent=g.wait.length?`On attend ${list(g.wait.map(i=>P[i]))}. Sans nouvelles dans 30 secondes, quelqu’un d’autre reprendra son rôle.`:"La partie reprend dès que quelqu’un revient.";
  ({brief,night,report,end})[g.phase](fresh,first);
}
let beeped=false;
function tickClock(){
  const i=$("info");if(!g||g.phase==="end"){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000)),late=g.phase==="night"&&n<=60;NG.text(i,NG.mmss(n));i.classList.toggle("late",late);
  if(late&&!beeped){beeped=true;NG.beep(520,.15);NG.tap(60)}if(!late)beeped=false;
}
function readyBtn(sec,text){
  const b=$(sec).querySelector(".ready"),on=s.players.flatMap((p,i)=>p.off||g.gone[i]?[]:[i]),mine=g.ready[s.me];
  b.disabled=mine;b.textContent=mine?`On attend les autres (${on.filter(i=>g.ready[i]).length} sur ${on.length})`:text;b.onclick=()=>send({t:"ready"});
}
document.querySelectorAll(".leave").forEach(b=>NG.quit(b,()=>room.leave()));

/* ---------- Avant la nuit ---------- */
function brief(){
  $("btitle").innerHTML=`${esc(g.lieu.n)} <small>Nuit ${g.night+1} sur ${g.nights}${g.night?`, butin : ${euros(g.total)}`:""}</small>`;put($("bfront"),front(g.lieu.id));
  const duo="b1"in g.cast;
  put($("broles"),g.mine.map(r=>{const [n,d,t,k]=roleOf(r);return `<div class="role">${ico(d)}<div><b>${n}</b><p>${t}</p><small><strong>Coup de pouce, 2 fois :</strong> ${k[0].toLowerCase()+k.slice(1)}.</small></div></div>`}).join(""));
  put($("bcrew"),Object.keys(g.cast).map(r=>g.cast[r]===undefined||g.cast[r]===s.me?"":`<li>${face(g.cast[r])}<span>${esc(P[g.cast[r]])}<small>${roleOf(r)[0]}</small></span></li>`).join(""));
  $("bnote").textContent=nb(`Ne montrez jamais vos écrans ! Vous avez ${g.steps} pas et ${g.minutes.toLocaleString("fr-FR")} minutes. À la ${g.max>3?"quatrième":"troisième"} alarme, la nuit est perdue.${duo?" Les deux Cambrioleurs jouent chacun leur tour, et ouvrent le coffre ensemble.":""}`);
  readyBtn("brief","Je suis prêt");show("brief");
}

/* ---------- La nuit ---------- */
const TABS=[["b","Salle"],["plan","Plan"],["watch","Gardes"],["cams","Caméras"],["book","Carnet"]];
function night(fresh,first){
  const left=g.steps-g.step;
  put($("hud"),`<span class="${left<=8?"low":""}"><b>${plural(left,"pas","pas")}</b>avant le jour</span><span class="lamps" role="img" aria-label="${plural(g.alarms,"alarme")} sur ${g.max}">${Array.from({length:g.max},(_,i)=>`<i class="${i<g.alarms?"on":""}"></i>`).join("")}</span><span><b>${euros(g.bag)}</b>dans le sac</span>`);
  const have=TABS.filter(([k])=>k==="b"?g.rooms.length:k==="cams"||k==="book"?g.tech:g[k]);
  if(!have.some(([k])=>k===tab))tab=have.length?have[0][0]:"";
  $("tabs").classList.toggle("hide",have.length<2);put($("tabs"),have.map(([k,n])=>`<button type="button" role="tab" aria-selected="${k===tab}" data-k="${k}">${n}</button>`).join(""));
  if($("panel").dataset.k!==tab){$("panel").dataset.k=tab;sel=-1}
  put($("panel"),({b:burglar,plan,watch,cams,book,"":()=>""})[tab]());
  if(!$("vault").classList.contains("hide")){const r=mine();if(!r||!r.safe||r.safe.open)$("vault").classList.add("hide")}
  show("night");
  if(!first)news();
}
$("tabs").onclick=e=>{const b=e.target.closest("button");if(b){tab=b.dataset.k;sel=-1;night()}};
/* Ce qui vient de se passer, annoncé à tous sans dire où */
const NEWS={garde:["Alarme ! Un garde vous a vus.",1],camera:["Alarme ! Une caméra vous a filmés.",1],faux:["Code faux : un garde accourt !",1],coffre:["Le coffre est ouvert !"],objet:["Volé"],passage:["Un passage secret s’ouvre."],retenu:["Un garde est retenu un pas."],coupe:["Une caméra est coupée."],dehors:["Un Cambrioleur est dehors."]};
function news(){
  const e=g.ev;if(!e||e.id===lastEv)return;lastEv=e.id;const n=NEWS[e.k];if(!n)return;
  say(e.k==="objet"?`${cap(e.n)} : ${euros(e.v)}`:n[0],n[1]);NG.beep(n[1]?160:760,n[1]?.35:.12);NG.tap(n[1]?120:20);
  if(e.k==="garde"||e.k==="camera")NG.fx($("night"),[{transform:"translateX(-8px)"},{transform:"translateX(8px)"},{transform:"translateX(-4px)"},{transform:"none"}],300);
  if(e.k==="coffre")NG.confetti(["#ffc21a","#fff6e0","#1a1410"],40);
}
function say(t,bad){clearTimeout(toastT);const x=$("toast");x.textContent=nb(t);x.classList.toggle("bad",!!bad);if(t)toastT=setTimeout(()=>{x.textContent=""},2600)}

/* Cambrioleur */
const mine=()=>g.rooms.find(r=>r.k===g.turn&&!r.out);
function sceneArt(r){
  const [n,d]=DECOR[g.lieu.id][r.d],at=(x,y,z)=>`x="${x}" y="${y}" width="${z}" height="${z}"`;
  return `<svg viewBox="0 0 320 236" role="img" aria-label="${esc([n,FLOOR[r.f][0],r.win?"une fenêtre":"pas de fenêtre",r.cam?`une caméra ${r.cam>1?"allumée":"éteinte"}`:"",r.loot?r.loot.n:"",r.rope?"ta corde":"",r.hatch?"une trappe vers la sortie":"",r.safe?"le coffre":""].filter(Boolean).join(", "))}">
  <path d="M0 0h320v160H0z" fill="#5b1d10"/><path d="M0 0h320L268 34H52zM0 0l52 34v112L0 236zM320 0l-52 34v112l52 90z" fill="#3d120a"/>
  <g><path d="M52 146h216l52 90H0z" fill="${FLOOR[r.f][1]}"/>${r.f===0?'<path d="M36 173h248M20 201h280M100 146l-14 27M190 146l6 27M130 173l-6 28M250 173l14 28M70 201l-14 35M210 201l10 35" stroke="#a5682a" stroke-width="3"/>':r.f===1?'<path d="M52 146h54l-14 30H36zM160 146h54l14 30h-68zM92 176h68v30H79zM228 176h56l18 30h-61zM20 206h59l-13 30H0zM160 206h81l13 30h-94z" fill="#b8aa8c"/>':'<path d="M72 156h176l38 68H34z" fill="none" stroke="#a02c10" stroke-width="6"/><path d="M92 168h136l22 42H70z" fill="none" stroke="#ffc21a" stroke-width="3"/>'}</g>
  <circle cx="160" cy="112" r="76" fill="#ffc21a"/><circle cx="160" cy="112" r="76" fill="none" stroke="#fff6e0" stroke-width="5" opacity=".6"/>
  <g color="#1a1410">${ico(d,at(110,60,100))}</g>
  ${r.win?'<g stroke="#1a1410" stroke-width="5"><rect x="14" y="14" width="58" height="62" fill="#3b7fc4"/><path d="M43 14v62M14 45h58"/></g><circle cx="58" cy="29" r="7" fill="#fff6e0"/>':""}
  ${r.cam?`<g color="${r.cam>1?"#fff6e0":"#a08a78"}">${ico(CAM(r.cam>1),at(252,12,56))}</g>${r.cam>1?'<circle cx="300" cy="24" r="6" fill="#ff4a22"/>':""}`:""}
  ${r.rope?'<path d="M88 0v192q0 18-16 18t-10-16 20-4" stroke="#fff6e0" stroke-width="7" fill="none" stroke-linecap="round"/>':""}
  ${r.hatch?'<g stroke="#1a1410" stroke-width="5"><path d="M18 196h70l-8 32H8z" fill="#fff6e0"/><path d="M40 196l-6 32M64 196l-6 32"/></g>':""}
  ${r.loot?`<circle cx="276" cy="194" r="30" fill="#1a1410"/><g color="#ffc21a">${ico(STAR,at(254,171,44))}</g>`:""}
  ${r.safe?`<rect x="236" y="158" width="76" height="70" rx="12" fill="#fff6e0"/><g color="#1a1410">${ico(SAFE,at(244,162,60))}</g>`:""}
  </svg>`;
}
function burglar(){
  const act=mine(),r=act||g.rooms.find(x=>!x.out);
  if(!r)return `<h2>Tu es dehors</h2><p class="note">Continue d’aider les autres à voix haute.</p>`;
  const no=!act,k=g.kits["b"+r.k]||0,sc=r.safe;if(!k)run=false;
  const doors=r.doors.map((o,d)=>o?`<button type="button" class="go go${d} ${run?"run":""}" data-go="${d}" ${no?"disabled":""}>${DIR[d]}${d===r.by?"<small>d’où tu viens</small>":""}</button>`:"").join("");
  const who=g.cast["b"+g.turn],line=no?`À ${esc(P[who])} d’avancer. En attendant, tu es caché : rien ne peut te voir.`:run?"Choisis une porte : cette salle ne coûtera pas de pas.":r.safe?sc.open?"Le coffre est vide. Il faut sortir !":sc.both?"Voilà le coffre ! Décris-le au Perceur.":"Voilà le coffre ! Il faut y être à deux.":r.rope?g.bag?"Ta corde pend ici : tu peux ressortir.":"Ta corde pend ici. Il faudra du butin pour repartir.":r.hatch?g.bag?"Une trappe mène dehors !":"Une trappe mène dehors. Il faudra du butin pour repartir.":r.loot?`Il y a ${esc(r.loot.n)} : ${euros(r.loot.v)}.`:r.cam>1?"Une caméra allumée ! Vite, ailleurs.":"Décris ce que tu vois.";
  const big=no?"":(sc&&!sc.open&&sc.both?`<button type="button" class="big" data-a="safe">Ouvrir le coffre</button>`:"")+(r.loot?`<button type="button" class="big" data-a="take">Voler ${esc(r.loot.n)}</button>`:"")+((r.rope||r.hatch)&&g.bag?`<button type="button" class="big" data-a="out">Sortir avec ${euros(g.bag)}</button>`:"");
  return `<div class="split"><div class="scene">${sceneArt(r)}${doors}</div><div><p class="say">${line}${r.mate?" Ton complice est ici.":""}</p><div class="acts">${big}<button type="button" data-a="wait" ${no?"disabled":""}>Attendre un pas</button><button type="button" class="alt" data-a="run" aria-pressed="${run}" ${no||!k?"disabled":""}>Courir (${k})</button></div></div></div>`;
}

/* Plans */
function map(m,cell,cls,over){
  const col="ABCDE".slice(0,m.w).split("");
  return `<div class="map ${cls||""}" style="--r:${(m.w+.5)/(m.h+.5)};grid-template-columns:.5fr repeat(${m.w},1fr)"><i></i>${col.map(c=>`<i>${c}</i>`).join("")}${Array.from({length:m.h},(_,y)=>`<i>${y+1}</i>${col.map((_,x)=>cell(y*m.w+x)).join("")}`).join("")}${over||""}</div>`;
}
/* Une salle vue de haut : murs pleins, portes ouvertes, fenêtre bleue */
function roomArt(m,c){
  const r=m.rooms[c],e=[[0,0,1,0],[60,0,0,1],[0,60,1,0],[0,0,0,1]];
  const wall=e.map(([x,y,h,v],d)=>{const L=n=>h*n?`h${h*n}`:`v${v*n}`,M=n=>`M${x+h*n} ${y+v*n}`;return m.doors[c]>>d&1?`${M(0)}${L(17)}${M(43)}${L(17)}`:`${M(0)}${L(60)}`}).join("");
  const w=r.win<0?"":(([x,y,h,v])=>`<path d="M${x+h*15} ${y+v*15}${h?"h30":"v30"}" stroke="#fff6e0" stroke-width="9"/><path d="M${x+h*16} ${y+v*16}${h?"h28":"v28"}" stroke="#2f77c9" stroke-width="6"/>`)(e[r.win]);
  return `<svg viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" fill="${FLOOR[r.f][1]}"/>${floorArt(r.f,60,60)}<circle cx="30" cy="30" r="20" fill="#fff" opacity=".82"/><g color="#1a1410">${ico(DECOR[g.lieu.id][r.d][1],'x="14" y="14" width="32" height="32"')}</g><path d="${wall}" fill="none" stroke="#1a1410" stroke-width="5" stroke-linecap="square"/>${w}
  ${r.loot?`<g color="#d23c1b"><circle cx="49" cy="11" r="8.500" fill="#fff"/>${ico(STAR,'x="42" y="4" width="14" height="14"')}</g>`:""}${m.safe===c?`<g color="#ffc21a"><rect x="3" y="39" width="19" height="18" rx="4" fill="#1a1410"/>${ico(SAFE,'x="4.500" y="40" width="16" height="16"')}</g>`:""}${m.exit===c?`<g color="#fff"><rect x="3" y="39" width="19" height="18" rx="4" fill="#12805a"/>${ico(EXIT,'x="4.500" y="40" width="16" height="16"')}</g>`:""}</svg>`;
}
const describe=(m,c)=>{const r=m.rooms[c],d=[0,1,2,3].filter(x=>m.doors[c]>>x&1);return `${cap(DECOR[g.lieu.id][r.d][0])}, ${FLOOR[r.f][0]}, ${r.win<0?"pas de fenêtre":"une fenêtre"}. ${d.length>1?"Portes":"Porte"} ${list(d.map(x=>TO[x]))}.${m.safe===c?" Le coffre est ici.":""}${m.exit===c?" Une trappe mène dehors.":""}${r.loot?" Un objet de valeur.":""}`};
const planMap=(m,over)=>map(m,c=>`<button type="button" class="cell ${sel===c?"sel":""}" data-c="${c}" aria-label="${name(c,m.w)}. ${esc(describe(m,c))}">${roomArt(m,c)}</button>`,"",over);
const swatch=c=>`<i style="background:${c}"></i>`;
const KEY=`<p class="key"><span><svg viewBox="0 0 64 64" class="i" style="color:#d23c1b">${STAR}</svg>objet</span><span><i style="background:#2f77c9"></i>fenêtre</span><span><i style="background:#1a1410;color:#ffc21a">${ico(SAFE)}</i>coffre</span><span><i style="background:#12805a;color:#fff">${ico(EXIT)}</i>sortie</span></p>`;
function plan(){
  const m=g.plan,k=g.kits.a,shut=sel<0?[]:[0,1,2,3].filter(d=>side(m,sel,d)>=0&&!(m.doors[sel]>>d&1));
  return `<div class="split">${planMap(m)}<div>${sel<0?`<div class="info"><span>Touche une salle pour la lire en détail. Demande au Cambrioleur ce qu’il voit : meuble, sol, fenêtre, portes.</span></div>`:`<div class="info"><span><b>${name(sel,m.w)}</b> ${describe(m,sel)}</span>${shut.length?`<small>Passage secret (${k}) :</small><div>${shut.map(d=>`<button type="button" data-wall="${d}" ${k?"":"disabled"}>vers ${name(side(m,sel,d),m.w)}</button>`).join("")}</div>`:""}</div>`}${KEY}</div></div>`;
}
const arrow=(from,to,w)=>{const dx=to%w-from%w,dy=(to/w|0)-(from/w|0);return dx>0?0:dy>0?90:dx<0?180:270};
function watch(){
  const m=g.watch,G=m.guards,k=g.kits.g;
  const cell=c=>{const on=G.flatMap((x,i)=>x.at===c?[i]:[]);return `<div class="cell ${G.some(x=>x.to===c&&x.to!==x.at)?"to":""}">${on.length?`<svg viewBox="0 0 60 60" aria-hidden="true">${on.map((i,j)=>{const x=G[i],cx=on.length>1?16+j*(28/(on.length-1)):30,mv=x.to!==x.at;return `${mv?`<g transform="translate(${cx} 30) rotate(${arrow(x.at,x.to,m.w)})"><path d="M18 -7l13 7-13 7z" fill="#d23c1b"/></g>`:""}<circle cx="${cx}" cy="30" r="14" fill="#1a1410"/><text x="${cx}" y="38" text-anchor="middle" font-size="22" fill="#ffc21a" font-family="Londrina Solid">${i+1}</text>`}).join("")}</svg>`:""}</div>`};
  const what=x=>x.s==="cherche"?"cherche partout, ne voit rien":x.s==="retenu"?"retenu, reste là au prochain pas":x.to===x.at?"reste là au prochain pas":`${x.s==="court"?"court":"va"} en ${name(x.to,m.w)} au prochain pas`;
  return `<div class="split">${map(m,cell,"blank")}<ul class="guards">${G.map((x,i)=>`<li><em>${i+1}</em><span>En ${name(x.at,m.w)}<small>${what(x)}</small></span><button type="button" data-hold="${i}" ${!k||x.s==="retenu"||x.s==="cherche"?"disabled":""}>Retenir</button></li>`).join("")}<li><span>Coups de pouce : ${k}<small>Les gardes n’avancent que quand le Cambrioleur fait un pas. Il ne faut ni les rejoindre, ni les croiser dans une porte.</small></span></li></ul></div>`;
}
function cams(){
  const m=g.tech,k=g.kits.p,at=c=>m.cams.findIndex(x=>x.at===c),st=x=>x.cut?"hors service":`${x.on?"allumée":"éteinte"}, ${x.next===x.on?"encore ":""}${x.next?"allumée":"éteinte"} au prochain pas`;
  const cell=c=>{const i=at(c),x=m.cams[i];return i<0?`<div class="cell"></div>`:`<button type="button" class="cell ${sel===c?"sel":""}" data-c="${c}" aria-label="Caméra ${name(c,m.w)}, ${st(x)}"><svg viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" fill="${x.cut?"#fff":x.next?"#ffc21a":"#cfe6c4"}"/><g color="${x.cut?"#b5a78e":"#1a1410"}">${ico(CAM(x.on&&!x.cut),'x="12" y="9" width="36" height="36"')}</g>${x.cut?'<path d="M10 10l40 40" stroke="#1a1410" stroke-width="5"/>':`<text x="30" y="56" text-anchor="middle" font-size="13" font-weight="700" fill="#1a1410">${x.next?"danger":"libre"}</text>`}</svg></button>`};
  const i=at(sel),x=m.cams[i];
  return `<div class="split">${map(m,cell,"blank")}<div class="info">${i<0?`<span><b>Danger</b> : allumée au prochain pas. <b>Libre</b> : on peut y entrer. Touche une caméra pour la couper.</span>`:`<span><b>${name(sel,m.w)}</b> Caméra ${st(x)}.</span>${x.cut?"":`<div><button type="button" data-cut="${i}" ${k?"":"disabled"}>Couper cette caméra (${k})</button></div>`}`}</div></div>`;
}
const NOTE={fenetre:"S’il y a une fenêtre dans la salle du coffre, lis le code à l’envers.",rouge:"Si le voyant du coffre est rouge, ajoute 1 au dernier chiffre (9 devient 0)."};
function book(){
  const m=g.tech;
  return `${m.notes.length?`<ol class="notes" style="list-style:none;padding:0">${m.notes.map((n,i)=>`<li>${m.notes.length>1?i?"Ensuite : ":"D’abord : ":""}${NOTE[n]}</li>`).join("")}</ol>`:`<p class="note" style="margin-bottom:10px">Fais-toi décrire le coffre : animal gravé, nombre de cadrans, poignée.</p>`}<ul class="pages">${m.pages.map(p=>`<li><div>${ico(ANIMAL[p.a][1])}${ico(HANDLE[p.h][1])}</div><small>${cap(ANIMAL[p.a][0])}, ${p.n} cadrans, ${HANDLE[p.h][0]}</small><b>${p.code.join("")}</b></li>`).join("")}</ul>`;
}
$("panel").onclick=e=>{
  const b=e.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
  if(d.c!==undefined){sel=sel===+d.c?-1:+d.c;NG.tap(6);night()}
  else if(d.wall!==undefined)send({t:"wall",c:sel,d:+d.wall});
  else if(d.hold!==undefined)send({t:"hold",v:+d.hold});
  else if(d.cut!==undefined)send({t:"cut",v:+d.cut});
  else if(d.go!==undefined){send({t:"go",d:+d.go,run});run=false}
  else if(d.a==="run"){run=!run;NG.tap(6);night()}
  else if(d.a==="safe")vault();
  else if(d.a)send({t:d.a});
};

/* Le coffre */
function vault(){
  const v=mine().safe;if(dial.length!==v.n||$("vault").dataset.id!==seen){dial=Array(v.n).fill(0);$("vault").dataset.id=seen}
  $("vdoor").innerHTML=`<svg viewBox="0 0 330 200" role="img" aria-label="Un coffre : ${ANIMAL[v.a][0]} gravé, ${v.n} cadrans, poignée ${HANDLE[v.h][0]}, voyant ${v.red?"rouge":"vert"}"><rect x="6" y="6" width="318" height="180" rx="22" fill="#1a1410"/><rect x="22" y="22" width="286" height="148" rx="12" fill="none" stroke="#fff6e0" stroke-width="4"/><path d="M40 186v10M290 186v10" stroke="#1a1410" stroke-width="16"/><g color="#ffc21a">${ico(ANIMAL[v.a][1],'x="114" y="42" width="102" height="102"')}</g><g color="#fff6e0">${ico(HANDLE[v.h][1],'x="34" y="58" width="72" height="72"')}</g><circle cx="262" cy="94" r="21" fill="${v.red?"#ff4a22":"#3ecf7a"}" stroke="#fff6e0" stroke-width="5"/></svg>`;
  dials();$("vault").classList.remove("hide");
}
const dials=()=>{$("vdials").innerHTML=dial.map((x,i)=>`<span><button type="button" data-i="${i}" data-n="1" aria-label="Cadran ${i+1}, plus">▲</button><b aria-live="polite">${x}</b><button type="button" data-i="${i}" data-n="9" aria-label="Cadran ${i+1}, moins">▼</button></span>`).join("")};
$("vdials").onclick=e=>{const b=e.target.closest("button");if(!b)return;const {i,n}=b.dataset;dial[i]=(dial[i]+ +n)%10;NG.tap(5);dials();$("vdials").querySelector(`[data-i="${i}"][data-n="${n}"]`).focus({preventScroll:true})};
$("vtry").onclick=()=>{send({t:"code",v:dial});$("vault").classList.add("hide")};
$("vclose").onclick=()=>$("vault").classList.add("hide");

/* ---------- Bilans ---------- */
const WHY={sorti:["Vous êtes dehors !",""],alarme:["Pris la main dans le sac !","Une alarme de trop, la nuit est perdue."],jour:["Le jour se lève !","Plus un seul pas, la nuit est perdue."],temps:["Trop tard !","Le temps est écoulé, la nuit est perdue."]};
/* Le trajet de chaque cambrioleur, légèrement décalé pour rester lisible quand il repasse au même endroit */
function trailArt(m){
  const col=["#1a1410","#2f77c9"],pt=(c,i,t)=>[(c%m.w)*60+30+Math.sin(i*2.4)*9+t*6,(c/m.w|0)*60+30+Math.cos(i*2.4)*9+t*6].map(x=>x.toFixed(1)),u=100/(m.w+.5);
  return `<svg class="trail" viewBox="0 0 ${m.w*60} ${m.h*60}" style="left:${.5*u}%;width:${m.w*u}%;bottom:0" aria-hidden="true">${g.trail.map((l,t)=>`<polyline points="${l.map((x,i)=>pt(x.at,i,t)).join(" ")}" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${l.map((x,i)=>pt(x.at,i,t)).join(" ")}" fill="none" stroke="${col[t]}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pt(l[0].at,0,t)[0]}" cy="${pt(l[0].at,0,t)[1]}" r="8" fill="${col[t]}" stroke="#fff" stroke-width="3"/>`).join("")}${g.trail.map((l,t)=>l.map((x,i)=>x.alarm?`<circle cx="${pt(x.at,i,t)[0]}" cy="${pt(x.at,i,t)[1]}" r="9" fill="#ff4a22" stroke="#fff" stroke-width="3"/>`:"").join("")).join("")}</svg>`;
}
function report(fresh){
  const w=WHY[g.result],won=g.result==="sorti",h=g.haul[g.haul.length-1];sel=-1;
  $("rtitle").innerHTML=nb(`${w[0]} <small>${won?`Butin de la nuit : ${euros(h.bag)}`:h.lost?`${euros(h.lost)} envolés`:"Vous repartez les mains vides"}</small>`);
  $("rtext").textContent=nb([w[1],won&&!h.open?"Sans avoir ouvert le coffre.":"",g.got.length&&won?`Volé en chemin : ${list(g.got.map(o=>o[0]))}.`:"",`Total : ${euros(g.total)}.`].filter(Boolean).join(" "));
  put($("rplan"),planMap(g.plan,trailArt(g.plan)));
  $("rkey").textContent=`Votre trajet, depuis le gros point. ${g.alarms?"En rouge, les alarmes.":"Aucune alarme !"}`;
  readyBtn("report",g.night<g.nights-1?"Nuit suivante":"Voir le butin");show("report");
  if(fresh&&!s.fresh){NG.beep(won?760:160,.3);if(won)NG.confetti(["#ffc21a","#fff6e0","#1a1410"])}
}
const RANK=[[460,"Légendes"],[360,"As de la cambriole"],[260,"Professionnels du coffre"],[160,"Monte-en-l’air"],[80,"Pickpockets du dimanche"],[0,"Voleurs de poules"]];
const LIEUX=["Le musée","Le casino","La banque"];
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  const stop=g.result==="arret",rank=RANK.find(r=>g.total>=r[0])[1];
  $("etitle").innerHTML=nb(stop?"La bande se sépare":`${rank} ! <small>Voilà votre titre</small>`);
  $("etotal").textContent=euros(g.total);if(!s.fresh)NG.roll(0,g.total,900,v=>{$("etotal").textContent=euros(Math.round(v))});
  const up=RANK.slice().reverse().find(r=>r[0]>g.total);
  $("etext").textContent=nb(stop?"Il ne reste pas assez de monde pour continuer.":up?`Encore ${euros(up[0]-g.total)} et vous deveniez « ${up[1]} ».`:"Personne ne vous oubliera.");
  $("enights").innerHTML=g.haul.map((h,i)=>`<div class="rw"><span class="ng-ico">${i+1}</span><span class="n">${LIEUX[i]}<small>${h.why==="sorti"?h.open?"Coffre ouvert":"Coffre fermé":nb(WHY[h.why][0])}</small></span><span class="v">${euros(h.bag)}</span></div>`).join("");
  show("end");if(!s.fresh&&g.total>=160)NG.confetti(["#ffc21a","#fff6e0","#1a1410"]);
  if(!stop&&room.once(s.gid)){const f=v=>Object.fromEntries(P.map((p,i)=>[p,v(i)]));
    NG.saveGame("casse",f(()=>g.total),f(()=>({m:1,"^butin":g.total,coffres:g.haul.filter(h=>h.why==="sorti"&&h.open).length,nuits:g.haul.length,sorties:g.haul.filter(h=>h.why==="sorti").length})))}
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const LEVEL=[["Tranquille","50 pas et 10 minutes par nuit"],["Normal","40 pas et 8 minutes par nuit"],["Corsé","32 pas et 6 minutes par nuit"]];
const opts=()=>({level:NG.opt("casse.level",1)});
room=NG.salon({
  game:"casse",min:3,only:true,setup:$("setup"),show,options:opts,
  describe:o=>`Niveau ${LEVEL[o.level][0].toLowerCase()} : ${LEVEL[o.level][1]}, un peu plus à cinq. Environ 30 minutes, 3 à 5 joueurs. Réglages : bouton « ? ».`,
  onState,onLeave:()=>{clearInterval(clock);s=g=null;seen="";say("");$("info").textContent="";$("info").classList.remove("late");["vault","pause"].forEach(i=>$(i).classList.add("hide"))}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Votre bande cambriole un musée, un casino et une banque, en trois nuits. Vous gagnez ou perdez ensemble.",
    pas:[
      ["Parlez-vous !","Le Cambrioleur ne voit que sa salle. L’Architecte a le plan, le Guetteur voit les gardes, le Perceur voit les caméras et le carnet des codes. Personne ne montre son écran."],
      ["Avancez pas à pas","Rien ne bouge entre deux pas : prenez le temps de réfléchir. Marcher, attendre, voler, essayer un code ou sortir coûte un pas."],
      ["Volez, puis sortez","Le coffre rapporte 100 000 €, chaque objet de 10 000 à 40 000 €. Ressortez par la corde du départ ou par la trappe, avant la fin des pas et du temps."]
    ],
    plus:[
      ["Les alarmes","Rejoindre un garde, le croiser dans une porte ou finir son pas devant une caméra allumée déclenche une alarme. À la troisième, la nuit est perdue (à la quatrième à cinq joueurs)."],
      ["Les coups de pouce","Chaque rôle a deux coups de pouce par nuit. Les rôles tournent chaque nuit."],
      ["À trois ou à cinq joueurs","À trois, l’Architecte est aussi Perceur. À cinq, deux Cambrioleurs avancent chacun leur tour et ouvrent le coffre ensemble."]
    ]
  },
  roles:{label:"Voir les 4 rôles",faces:Object.values(ROLE).map(r=>ico(r[1])),tabs:[["Rôles",()=>[
    {note:"Le texte s’adresse à la personne qui tient le rôle. Chacun a deux coups de pouce par nuit."},
    ...Object.values(ROLE).map(r=>({a:ico(r[1]),c:"#ffc21a",n:r[0],t:`${r[2]}\nCoup de pouce : ${r[3][0].toLowerCase()+r[3].slice(1).replace(" :",",")}.`}))
  ]]]},
  options:[{id:"casse.level",label:"Niveau",def:1,choices:LEVEL.map((l,i)=>[i,l[0]])}],
  onChange:()=>{if(room)room.sync()}
});
