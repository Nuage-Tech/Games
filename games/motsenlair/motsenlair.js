/* Mots en l'air : chacun complète la phrase (data/motsenlair.json, lu par le serveur), puis accroche ses pinces aux réponses. Le serveur arbitre (server/src/jeux/motsenlair.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id),PEGS=3;
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,beeped=0,auto=false,timers=[],pins=[];
const face=i=>NG.avatar(P[i],s.solo?undefined:i),pl=(n,a)=>`${n} ${a}${Math.abs(n)>1?"s":""}`,later=(f,ms)=>timers.push(setTimeout(f,ms));
const send=m=>{NG.tap(10);room.send(Object.assign({r:g.r},m))};
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};

/* ---------- Dessins : pinces, linge, cour ---------- */
const PEG='<svg class="peg" viewBox="0 0 16 38" aria-hidden="true"><path d="M2 3q0-2 2-2h2.500v36H4.500q-1.500 0-1.700-2zM14 3q0-2-2-2H9.500v36h2q1.500 0 1.700-2z" fill="#d8402b"/><path d="M6.500 1h3v36h-3z" fill="#8e2012"/><path d="M1.500 14h13v4h-13z" fill="#ffe9a8"/></svg>';
/* Chaque pièce : contour étiré à la taille du texte, puis un détail (rayures, ourlet) */
const CUT={
  tee:['M30 3Q50 17 70 3L99 21 91 44 84 40V97H16V40L9 44 1 21Z','M16 90H84'],
  tank:['M27 3H37Q38 30 50 30 62 30 63 3H73Q72 32 88 37V97H12V37Q28 32 27 3Z','M12 90H88'],
  slip:['M3 5H97L95 58Q68 66 61 97H39Q32 66 5 58Z','M3 13H97'],
  towel:['M3 4H97V97H3Z','M3 12H97M3 17H97M3 85H97M3 90H97'],
  sheet:['M1 4H99V93Q87 99 74 94T50 95 25 94 1 95Z','M1 11H99']
};
const TINT=[["#fff","#d8402b"],["#ffd3c4","#c93420"],["#cfe8f7","#2a6f9e"],["#d6edcf","#1f6b52"],["#fff","#2a6f9e"],["#f7d3e4","#a83a70"],["#fff0b8","#b07a00"],["#e2daf6","#6a4bb0"]];
/* La coupe dépend de la longueur du texte et de sa place sur la corde, jamais de l'auteur */
const cut=(t,k)=>t.length<=12?["slip","tank","tee"][k%3]:t.length<=26?["tee","tank","towel"][k%3]:["towel","sheet"][k%2];
const cloth=(t,k)=>{const c=cut(t,k),[a,b]=TINT[k%TINT.length];return `<span class="cloth ${c}${t.length>38?" long":""}" style="--k:${k%5}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${CUT[c][0]}" fill="${a}" stroke="#17392f" stroke-width="2.500" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="${CUT[c][1]}" stroke="${b}" stroke-width="4" fill="none" vector-effect="non-scaling-stroke"/></svg><b lang="fr">${esc(t)}</b></span>`};
const YARD=`<svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMid slice"><path fill="#f2b84b" d="M0 0h400v190H0z"/><path fill="#f7ca67" d="M0 0h400v16H0zM0 150h400v8H0z"/><path fill="#e3a233" d="M40 60h34v7H40zM330 128h30v7h-30zM176 14h30v6h-30zM210 164h34v7h-34z"/>${[34,304].map(x=>`<path fill="#fffdf3" d="M${x-6} 18h74v92h-74z"/><path fill="#17392f" d="M${x} 24h62v80H${x}z"/><path fill="#1f6b52" d="M${x-28} 24h30v80h-30zM${x+60} 24h30v80h-30z"/><path stroke="#154c3a" stroke-width="3" d="M${x-24} 36h22M${x-24} 48h22M${x-24} 60h22M${x-24} 72h22M${x-24} 84h22M${x+64} 36h22M${x+64} 48h22M${x+64} 60h22M${x+64} 72h22M${x+64} 84h22"/>`).join("")}<g><path fill="#c96a3a" d="M320 92h30l-4 18h-22z"/><path fill="#3f9a5f" d="M322 92q-6-16 4-22 2 10 8 14 0-16 8-20 4 12-2 20 8-8 14-6-2 12-12 14z"/><circle cx="326" cy="72" r="5" fill="#d8402b"/><circle cx="343" cy="66" r="5" fill="#d8402b"/></g><path d="M-4 66Q200 104 404 62" fill="none" stroke="#17392f" stroke-width="3"/><g stroke="#17392f" stroke-width="3" stroke-linejoin="round"><g class="sw"><path fill="#fff" d="M114 82q14 10 28 2l18 14-10 16-8-5v52h-34v-54l-8 4-6-18z"/><path fill="none" stroke="#d8402b" stroke-width="5" d="M110 122h30M110 134h30"/></g><g class="sw b"><path fill="#cfe8f7" d="M178 86h50l-2 26q-14 4-17 20h-12q-4-16-17-20z"/></g><g class="sw c"><path fill="#ffd3c4" d="M250 84h20v38q0 6 8 9l12 5q8 6 0 14-12 6-24 0l-10-6q-6-4-6-12z"/><path fill="none" stroke="#c93420" stroke-width="5" d="M251 96h18M251 107h18"/></g></g><g fill="#d8402b">${[[118,76],[140,79],[184,79],[220,80],[254,77],[266,76]].map(([x,y])=>`<path d="M${x-3} ${y}h7v17h-7z"/>`).join("")}</g></svg>`;
document.querySelectorAll(".yard").forEach(e=>{e.innerHTML=YARD});

/* ---------- La phrase, selon son type ---------- */
/* a : réponse à mettre dans le trou, ou rien */
function ask(c,a){
  let [x,y]=esc(c.text).split("___");
  if(a&&/[.!?…]$/.test(a)&&y.startsWith("."))y=y.slice(1);
  const hole=a?`<mark>${esc(a)}</mark>`:'<i class="hole" role="img" aria-label="à compléter"></i>',t=x+hole+y;
  if(c.kind==="replique")return `<div class="talk"><p><small>${esc(c.who)}</small>${esc(c.line)}</p><p class="you"><small>${esc(c.by)}</small>${t}</p></div>`;
  if(c.kind==="annonce")return `<div class="notice"><strong>${esc(c.title)}</strong><p>${t}</p></div>`;
  return `<p class="say">${t}</p>`;
}

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.r,st.me,st.gate].join(),fresh=id!==seen;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];beeped=0;auto=false}
  endAt=Date.now()+g.left;clearInterval(clock);$("pause").classList.toggle("hide",!g.paused);
  document.querySelectorAll(".step").forEach(e=>put(e,`<span>Lessive ${g.no+1} sur ${g.n}${g.last?' <em>Grand vent, points doublés</em>':""}</span><span>${s.me<0?"":pl(g.score[s.me],"point")}</span>`));
  if(g.card)document.querySelectorAll(".ask").forEach(e=>put(e,ask(g.card)));
  ({write,vote,show:reveal,end})[g.phase](fresh);
  tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,200);
}
function tick(){
  const i=$("info");if(!g||g.phase==="end"){i.textContent="";return}
  const ms=Math.max(0,endAt-Date.now()),n=Math.ceil(ms/1000),mine=g.phase==="write"?g.mine!==null:g.phase==="vote"?!!g.pins:true;
  if(g.phase==="show"){i.textContent="";nextLabel(n);return}
  if(g.left===null){i.textContent="";return}
  NG.text(i,n);i.classList.toggle("late",n<=10);
  if(n&&n<=5&&!mine&&beeped!==n){beeped=n;NG.beep(420,.07)}
  /* temps presque écoulé : ce qui est déjà tapé ou accroché part tout seul */
  if(!mine&&!auto&&ms<900){auto=true;if(g.phase==="write"&&$("win").value.trim())answer();if(g.phase==="vote"&&used())send({t:"pins",d:pins})}
}
const awayOf=i=>g.away[i]||s.players[i].off;
const crew=()=>P.map((p,i)=>g.gone[i]?"":`<span class="${g.done[i]?"ok":awayOf(i)?"away":""}">${face(i)}<small>${esc(p)}</small><i>${g.done[i]?"Prêt":awayOf(i)?"Absent":"…"}</i></span>`).join("");
function waiting(title,note,text){
  put($("vcloth"),text?`<div class="spot">${cloth(text,s.me)}</div>`:"");$("vcloth").classList.toggle("hide",!text);
  put($("vtitle"),title);put($("vnote"),note);put($("vcrew"),crew());show("wait");
}

/* ---------- Écrire ---------- */
function write(fresh){
  if(g.mine!==null){waiting(g.mine?"C’est étendu !":"Tu passes ton tour","On attend les autres.",g.mine);return}
  if(fresh){$("win").value="";$("werr").textContent="";left();if(!s.fresh){NG.beep(523,.15);NG.fx(document.querySelector("#write .ask"),[{transform:"translateY(-20px) rotate(-2deg)",opacity:0},{transform:"none",opacity:1}],380)}}
  put($("wtag"),`<small>Ton mot à placer</small><b>${esc(g.word)}</b><em>+2 points</em>`);
  $("other").classList.toggle("hide",!g.swaps);
  show("write");
}
const left=()=>{$("wcount").textContent=`${$("win").value.length} / 60`};
const answer=()=>send({t:"ans",d:$("win").value});
$("win").oninput=()=>{$("werr").textContent="";left()};
$("win").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();$("wform").requestSubmit()}};
$("wform").onsubmit=e=>{e.preventDefault();answer()};
$("dry").onclick=()=>send({t:"dry"});$("other").onclick=()=>send({t:"other"});

/* ---------- Accrocher ses pinces ---------- */
const used=()=>pins.reduce((a,b)=>a+b,0);
function vote(fresh){
  if(g.pins){waiting("Tes pinces sont accrochées","On attend les autres.","");return}
  if(fresh||pins.length!==g.list.length){pins=g.list.map(()=>0);
    if(!s.fresh)NG.beep(659,.18)}
  put($("vlist"),g.list.map((t,k)=>`<button type="button" class="spot ${k===g.own?"own":""}" data-k="${k}" ${k===g.own||s.gate?"disabled":""}><span class="pegs"></span>${cloth(t,k)}${k===g.own?"<small>Ta réponse</small>":""}</button>`).join(""));
  drawPins();show("vote");
  if(fresh&&!s.fresh)[...$("vlist").children].forEach((e,k)=>NG.fx(e.querySelector(".cloth"),[{transform:"translateX(90px) rotate(9deg)",opacity:0},{transform:"rotate(-5deg)",opacity:1,offset:.6},{transform:"none"}],520+k*140));
}
function drawPins(){
  if(s.gate){put($("tray"),"Lisez-les à voix haute !");$("undo").classList.add("hide");$("pin").disabled=false;$("pin").textContent="Passer au vote";return}
  const n=PEGS-used();
  [...$("vlist").children].forEach((e,k)=>{put(e.querySelector(".pegs"),PEG.repeat(pins[k]));e.classList.toggle("on",pins[k]>0);if(k!==g.own)e.setAttribute("aria-label",`${g.list[k]}, ${pl(pins[k],"pince")}`)});
  put($("tray"),n?`${PEG.repeat(n)} ${n===PEGS?`${g.cap<PEGS?"2 au plus par réponse":"Touche la réponse"}`:`encore ${n}`}`:"Tout est accroché");
  $("undo").classList.toggle("hide",!used());
  const b=$("pin");b.disabled=n>0;b.textContent=n?`Accroche tes ${PEGS} pinces`:"C’est mon choix";
}
$("vlist").onclick=e=>{
  const b=e.target.closest("button");if(!b||b.disabled)return;const k=+b.dataset.k;
  if(pins[k]>=g.cap)pins[k]=0;else if(used()<PEGS)pins[k]++;else{NG.fx($("tray"),[{transform:"translateX(-6px)"},{transform:"translateX(6px)"},{transform:"none"}],200);return}
  NG.tap(15);NG.beep(pins[k]?740:300,.05);drawPins();NG.fx(b.querySelector(".cloth"),[{transform:"rotate(3deg)"},{transform:"rotate(-2deg)"},{transform:"none"}],320);
};
$("undo").onclick=()=>{pins=pins.map(()=>0);drawPins()};
$("pin").onclick=()=>s.gate?room.pass():send({t:"pins",d:pins});

/* ---------- Qui a écrit quoi ---------- */
const order=()=>P.map((_,i)=>i).sort((a,b)=>g.score[b]-g.score[a]);
const count=()=>{const on=P.map((_,i)=>i).filter(i=>!awayOf(i));return `${on.filter(i=>g.done[i]).length} sur ${on.length}`};
function nextLabel(n){const b=$("snext"),me=g.done[s.me];b.disabled=me;NG.text(b,me?`On attend (${count()})`:`${g.last?"Voir le résultat":"Phrase suivante"}${s.solo?"":` (${n})`}`)}
function reveal(fresh){
  const top=g.list[0]?.pts||0;
  put($("slist"),g.list.length?g.list.map((c,k)=>`<div class="spot ${c.pts&&c.pts===top?"best":""}"><span class="pegs">${PEG.repeat(Math.min(c.n,4))}${c.n>4?`<b>${c.n}</b>`:""}</span>${cloth(c.t,c.k)}<p class="by">${face(c.by)}<b>${esc(P[c.by])}</b><em>+${c.pts}</em></p>${c.word?`<p class="bonus">« ${esc(c.w)} » ${c.n?"placé":"placé, mais sans pince"}</p>`:""}${c.from.length?`<p class="from"><span>Pinces de</span>${c.from.map(i=>`<span title="${esc(P[i])}">${face(i)}</span>`).join("")}</p>`:""}</div>`).join(""):'<p class="note">Rien sur la corde : tout le monde a séché.</p>');
  put($("srank"),order().map(i=>`<div class="rw ${i===s.me?"me":""} ${g.gone[i]?"out":""}">${face(i)}<span class="n">${esc(P[i])}</span><span class="v">${g.gain[i]?`<small>+${g.gain[i]}</small> `:""}${g.score[i]}</span></div>`).join(""));
  show("show");
  if(!fresh||s.fresh)return;
  [...$("slist").querySelectorAll(".pegs")].forEach((e,k)=>NG.fx(e,[{transform:"translateY(-40px)",opacity:0},{transform:"translateY(4px)",opacity:1,offset:.75},{transform:"none"}],380+k*110));
  NG.beep(g.gain[s.me]?784:392,.2);if(g.gain[s.me]&&g.gain[s.me]===top){later(()=>NG.beep(988,.25),160);NG.tap(40)}
}
$("snext").onclick=()=>send({t:"next"});

/* ---------- Fin ---------- */
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  const o=order(),top=g.score[o[0]],win=o.filter(i=>top&&!g.gone[i]&&g.score[i]===Math.max(...o.filter(k=>!g.gone[k]).map(k=>g.score[k]))),names=win.map(i=>esc(P[i]));
  put($("etitle"),!win.length?"La corde est restée vide":win.length>1?`${names.slice(0,-1).join(", ")} et ${names.at(-1)} à égalité`:win[0]===s.me?"Tu as fait rire toute la cour !":`${names[0]} a fait rire toute la cour`);
  put($("erank"),o.map(i=>{const t=g.st[i];return `<div class="rw ${win.includes(i)?"top":""} ${g.gone[i]?"out":""}">${face(i)}<span class="n">${esc(P[i])}<small>${g.gone[i]?"a quitté la partie":`${pl(t.pinces,"pince")}${t.mots?`, ${t.mots>1?`${t.mots} mots placés`:"1 mot placé"}`:""}`}</small></span><span class="v">${g.score[i]}</span></div>`}).join(""));
  $("btitle").classList.toggle("hide",!g.best.length);
  put($("best"),g.best.map(b=>`<figure>${ask(b.card,b.t)}<figcaption>${face(b.by)}${esc(P[b.by])}<span>${PEG}${b.n}</span></figcaption></figure>`).join(""));
  show("end");
  if(!s.fresh&&(win.includes(s.me)||s.solo&&win.length))NG.confetti(["#d8402b","#1f6b52","#2a6f9e","#fffdf3"],40);
  if(room.once(s.gid)){const l=NG.session("motsenlair");P.forEach((p,i)=>{const t=g.st[i];l.add(p,{m:1,d:1,v:win.includes(i)?1:0,pts:g.score[i],rep:t.rep,pinces:t.pinces,mots:t.mots})});l.end()}
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const TIME={5:10,8:16,12:24};
room=NG.solo({
  min:3,max:6,hush:()=>{clearInterval(clock);$("info").textContent=""},
  /* chacun écrit, tout le monde lit la corde, puis chacun vote */
  turn(j,{seen,rules}){
    const next=l=>l.findIndex(x=>x===null);
    if(j.phase==="write"){const i=next(j.ans);return {i,key:`e${j.no}-${i}`,say:"Prends le téléphone et complète la phrase, sans la montrer.",more:`<div class="ask">${ask(rules.view(j,-2).card)}</div>`}}
    if(j.phase!=="vote")return {};
    if(!seen(`l${j.no}`))return {key:`l${j.no}`,gate:"lire"};
    const i=next(j.pins);return {i,key:`v${j.no}-${i}`,say:"Prends le téléphone et accroche tes pinces en secret."};
  },
  salon:{best:"salon",one:"3 à 6 joueurs. On se passe le téléphone pour écrire, puis pour voter.",
  game:"motsenlair",min:3,setup:$("setup"),show,options:()=>({n:NG.opt("motsenlair.n",8),x:NG.opt("motsenlair.x",1)}),
  describe:o=>`${o.n} phrases, environ ${TIME[o.n]} minutes${o.x>1?", temps doublé":""}. 3 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onReply:m=>{if(m.t==="dit"&&g&&m.r===g.r){$("werr").textContent="Écris une réponse.";$("win").focus()}},
  onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen="";pins=[];$("info").textContent="";$("pause").classList.add("hide")}}
});
NG.panel({
  rules:{
    but:"Écrire la réponse la plus drôle, et récolter le plus de pinces.",
    pas:[
      ["Écris","Tout le monde reçoit la même phrase, réplique ou annonce à compléter, en 60 caractères au plus."],
      ["Lisez","Les réponses sèchent sur la corde, sans le nom de leur auteur. Lisez-les à voix haute !"],
      ["Vote","Accroche tes 3 pinces à tes réponses préférées, 2 au plus sur la même. Jamais sur la tienne. Chaque pince rapporte 1 point à l’auteur."]
    ],
    plus:[
      ["Le mot à placer","Tu reçois aussi un mot à placer, connu de toi seul. Si ta réponse le contient et qu’elle reçoit au moins une pince, tu gagnes 2 points de plus. Rien ne t’y oblige."],
      ["La phrase ne vous inspire pas ?","N’importe qui peut la changer pour tout le monde, une seule fois et avant la première réponse."],
      ["Pas d’idée ?","Touche « Je sèche » : tu n’écris rien, mais tu votes quand même."],
      ["La dernière phrase","Le grand vent se lève : tous les points sont doublés."],
      ["Avec un seul téléphone","Chacun écrit à son tour, vous lisez les réponses à voix haute, puis chacun vote en secret. Il n’y a pas de limite de temps."]
    ]
  },
  options:[{id:"motsenlair.n",label:"Phrases",def:8,choices:[[5,"5, partie courte"],[8,"8, normale"],[12,"12, longue"]]},{id:"motsenlair.x",label:"Temps",def:1,choices:[[1,"Normal"],[2,"Doublé"]]}],
  onChange:()=>{if(room)room.sync()}
});
