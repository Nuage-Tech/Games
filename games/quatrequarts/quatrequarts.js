/* Quatre-quarts : un mot pour relier deux mots, quatre fois. Le serveur arbitre tout (server/src/jeux/quatrequarts.js) et lit data/quatrequarts.json ; cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,timers=[],at=0,sel=-1,toastT=0,draft=0,moving=false,wantNext=false;
const range=n=>Array.from({length:n},(_,i)=>i),later=(f,ms)=>timers.push(setTimeout(f,ms)),face=i=>NG.avatar(P[i],s.solo?undefined:i);
/* Espace insécable avant « : ; ! ? », pour ne jamais commencer une ligne par un signe */
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const pl=(n,w)=>`${n} ${w}${n>1?"s":""}`,de=i=>NG.de(P[i]);
/* Côtés : 0 haut, 1 droite, 2 bas, 3 gauche. La place k montre au bord ses côtés k et k-1 ; places 0 à 3 en tournant depuis le haut à gauche. */
const SIDE=["en haut","à droite","en bas","à gauche"],word=(w,r,d)=>w[(d-r+4)%4];
const SPIN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v4.500h-4.500"/></svg>';
const CHERRY='<svg class="cherry" viewBox="0 0 64 64" role="img" aria-label="Bien placée"><path d="M20 38Q24 14 48 8M46 40Q46 20 48 8" fill="none" stroke="#1d6f3a" stroke-width="5" stroke-linecap="round"/><path d="M48 8q-20-6-26 6 14 8 26-6z" fill="#3c9d57"/><circle cx="19" cy="44" r="13" fill="#d3123f"/><circle cx="45" cy="47" r="13" fill="#d3123f"/><path d="M12 41q1-5 6-6M38 44q1-5 6-6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
const CRUMB='<svg class="crumb" viewBox="0 0 64 64" role="img" aria-label="Mal placée"><circle cx="32" cy="32" r="22" fill="#a80f2c"/><path d="M23 23l18 18M41 23L23 41" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>';
const TOQUE='<path d="M20 44q-16-2-14-17T24 14q8-12 22-6 14-2 18 10 14 4 10 17-3 9-14 9v18H20z" fill="#fff" stroke="#43170f" stroke-width="5" stroke-linejoin="round"/><path d="M20 52h40M32 30v12M48 30v12" stroke="#43170f" stroke-width="4" stroke-linecap="round"/>';

/* ---------- Le gâteau ----------
   o.words, o.at, o.rot : parts, part de chaque place, quarts de tour ; o.mark(k) : dessin au centre ; o.cls(k) ; o.tap : parts touchables ; o.by : dernier joueur */
function part(o,k){
  const p=o.at[k],w=o.words[p],r=o.rot[p],t=d=>esc(word(w,r,d)),cls=`part p${k} ${o.cls?o.cls(k):""}`,tap=o.tap&&o.tap(k),
    by=o.by&&o.by.p.includes(p)?`<span class="by">${face(o.by.by)}</span>`:"",attr=`data-p="${p}" ${tap?`role="button" tabindex="0" aria-pressed="${sel===p}"`:""}`;
  if(k===4)return `<div class="${cls}" ${attr}><small>Part en trop</small>${[0,1,3,2].map(d=>`<b>${t(d)}</b>`).join("")}${by}</div>`;
  const h=k<2?0:2,v=k===0||k===3?3:1;
  return `<div class="${cls}" ${attr}><b class="h c${h} ${w[(h-r+4)%4].length>9?"wide":""}">${t(h)}</b><b class="v c${v}">${t(v)}</b><span class="in"><span>${t((h+2)%4)}</span><span>${t((v+2)%4)}</span></span>${o.mark?o.mark(k,p):""}${by}</div>`;
}
/* Étiquette vide, ou trop longue pour la taille normale */
const fit=c=>!c?"none":c.length>14?"xl":c.length>11?"long":"";
const flags=(clues,tag)=>clues.map((c,d)=>tag?tag(c,d):`<span class="flag f${d} ${fit(c)}">${c?esc(c):"sans mot"}</span>`).join("");
const cake=(o,clues,tag)=>flags(clues,tag)+range(4).map(k=>part(o,k)).join("");
const own=()=>({words:g.parts,at:[0,1,2,3],rot:[0,0,0,0]});
const pairOf=(parts,d)=>[parts[d][d],parts[(d+1)%4][d]];
/* Dans l'ordre de lecture à l'écran : de gauche à droite, de haut en bas */
const read=(parts,d)=>d>1?pairOf(parts,d).reverse():pairOf(parts,d);

/* ---------- Réception de l'état ---------- */
function onState(st){
  const g2=st.g,id=[st.gid,g2.phase,g2.round,g2.no,g2.turn,st.me].join(),fresh=id!==seen;s=st;g=g2;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];sel=-1}
  endAt=Date.now()+g.left;clearInterval(clock);tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,250);
  $("pause").classList.toggle("hide",!g.paused);NAME.textContent=g.phase==="guess"&&g.who!==s.me?`Le gâteau ${de(g.who)}`:"Quatre-quarts";NAME.classList.toggle("of",g.phase==="guess"&&g.who!==s.me);
  ({write,guess,show:result,end})[g.phase](fresh);
}
const NAME=document.querySelector("header>div");
let beeped=false;
function tick(){
  const i=$("info");if(!g||g.phase==="end"||g.phase==="show"||g.left===null){i.textContent="";return}
  const n=Math.max(0,Math.ceil((endAt-Date.now())/1000));NG.text(i,NG.mmss(n));i.classList.toggle("late",n<=20);
  if(n<=20&&!beeped){beeped=true;NG.beep(520,.12);NG.tap(40)}if(n>20)beeped=false;
}
const present=()=>range(P.length).filter(i=>!g.gone[i]&&!g.away[i]);
function toast(t){const e=$("toast");e.textContent=nb(t);e.classList.remove("hide");NG.fx(e,[{opacity:0},{opacity:1}],200);clearTimeout(toastT);toastT=setTimeout(()=>e.classList.add("hide"),3200)}

/* ---------- Écrire ses étiquettes ---------- */
const WHY={espace:"Un seul mot, sans espace.",vide:"Il faut au moins une lettre.",gateau:"Ce mot, ou un mot de la même famille, est déjà sur ton gâteau."};
function write(fresh){
  if(g.ready[s.me]){
    put($("crew"),NG.salonCrew(s,g.ready,g.away.map((a,i)=>a||g.gone[i])));put($("ocake"),cake(own(),g.clues));show("wait");return;
  }
  if(fresh){at=Math.max(0,g.clues.indexOf(""));wantNext=false;fill()}
  else if(wantNext&&g.clues[at]===$("wtext").value.trim()&&g.clues[at]){wantNext=false;NG.beep(660,.08);const k=[1,2,3].map(d=>(at+d)%4).find(d=>!g.clues[d]);if(k!==undefined)go(k);else{$("wtext").blur()}}
  drawWrite();show("write");
}
function fill(){$("wtext").value=g.clues[at];$("werr").textContent=""}
function drawWrite(){
  const n=g.clues.filter(Boolean).length,[a,b]=read(g.parts,at);
  put($("wtitle"),`Ton gâteau <small>${n<4?`${pl(n,"étiquette")} sur 4`:"Les quatre étiquettes sont prêtes"}</small>`);
  $("write").style.setProperty("--c",`var(--s${at})`);
  put($("wpair"),`<b>${esc(a)}</b><i>+</i><b>${esc(b)}</b>`);
  put($("wlabel"),`Quel mot relie les deux, ${SIDE[at]} ?`);
  $("wnext").textContent=n===4||n===3&&!g.clues[at]?"OK":"Suivant";
  put($("wcake"),cake(own(),g.clues,(c,d)=>`<button type="button" class="flag f${d} ${fit(c)} ${d===at?"on":""}" data-d="${d}" aria-label="Côté ${SIDE[d]} : ${c?esc(c):"à remplir"}">${c?esc(c):"?"}</button>`));
  $("wok").disabled=n<4;
}
const clue=()=>{clearTimeout(draft);draft=0;const v=$("wtext").value.trim();if(g&&g.phase==="write"&&v!==g.clues[at])room.send({t:"clue",r:g.round,s:at,v});return v};
function go(k){clue();at=k;fill();drawWrite();if(!matchMedia("(orientation:landscape) and (max-height:520px)").matches)$("wtext").focus({preventScroll:true});scrollTo({top:0,behavior:NG.calm()?"auto":"smooth"});NG.fx($("wpair"),[{transform:"translateX(24px)",opacity:.2},{transform:"none",opacity:1}],220)}
/* enregistré pendant la frappe : rien n'est perdu si le temps s'arrête */
$("wtext").oninput=()=>{$("werr").textContent="";wantNext=false;clearTimeout(draft);draft=setTimeout(clue,600)};
$("wform").onsubmit=e=>{e.preventDefault();const v=$("wtext").value.trim();if(!v){$("werr").textContent=WHY.vide;return}NG.tap(8);wantNext=true;if(v===g.clues[at])write(false);else clue()};
$("wcake").onclick=e=>{const b=e.target.closest("[data-d]");if(b){NG.tap(6);go(+b.dataset.d)}};
$("wok").onclick=()=>{clue();NG.tap(12);room.send({t:"ready",r:g.round,on:true})};
$("wedit").onclick=()=>{at=0;room.send({t:"ready",r:g.round,on:false});fill()};
function onReply(m){if(m.t==="refus"&&g&&g.phase==="write"&&m.s===at){wantNext=false;$("werr").textContent=WHY[m.why]||WHY.vide;g.clues[at]="";drawWrite();NG.beep(220,.15);NG.tap(30)}}

/* ---------- Reconstituer le gâteau d'un autre ---------- */
function guess(fresh){
  const mine=g.who===s.me,me=!!g.ok[s.me],n=g.ok.filter(Boolean).length,old=fresh?null:spots();
  put($("gtitle"),"C’est ton gâteau !");$("gtitle").classList.toggle("hide",!mine);
  put($("gnote"),mine?"Tu connais la réponse : ne dis rien, ne fais pas de signe. Les cerises montrent les parts justes, à toi seul.":g.turn===2?"<b>Second essai.</b> Gardez les cerises.":g.no||g.last?"":"Touche deux parts pour les échanger, ou la flèche pour en tourner une.");
  if(sel>=0&&(mine||g.lock[g.at.indexOf(sel)]))sel=-1;
  const o={words:g.words,at:g.at,rot:g.rot,by:fresh||s.solo||g.last&&g.last.by===s.me?null:g.last,tap:k=>!mine&&!g.lock[k],
    cls:k=>(k<4&&g.lock[k]?"lock ":"")+(sel===g.at[k]?"sel":""),
    mark:(k,p)=>g.lock[k]||mine&&g.good[k]?CHERRY:mine?"":`<button type="button" class="spin" data-r="${p}" aria-label="Tourner la part ${esc(word(g.words[p],g.rot[p],k<2?0:2))}">${SPIN}</button>`};
  put($("gcake"),cake(o,g.clues));put($("gtray"),g.words.length>4?part(o,4):"");
  const b=$("gok");b.classList.toggle("hide",mine);b.textContent=me?`On attend un accord (${n} sur ${g.need})`:n?`Goûter aussi (${n} sur ${g.need})`:"On goûte !";b.classList.toggle("alt",me);b.setAttribute("aria-pressed",me);
  show("guess");
  if(old)glide(old);
  if(fresh&&!s.fresh){NG.beep(g.turn===2?420:700,.15);if(g.turn===2){toast(g.first?`${pl(g.first,"part")} bien placée${g.first>1?"s":""} sur 4`:"Aucune part bien placée");document.querySelectorAll("#gcake .cherry").forEach((e,k)=>NG.fx(e,[{transform:"translateY(-60px) scale(1.6)",opacity:0},{transform:"none",opacity:1}],420+k*140,"cubic-bezier(.3,1.5,.5,1)"))}}
}
/* Une part échangée glisse de son ancienne place à la nouvelle ; une part tournée pivote */
const spots=()=>{const m={};document.querySelectorAll("#guess .part").forEach(e=>{const r=e.getBoundingClientRect();m[e.dataset.p]={x:r.left,y:r.top,w:e.querySelector("b").textContent}});return m};
function glide(old){
  document.querySelectorAll("#guess .part").forEach(e=>{const a=old[e.dataset.p],r=e.getBoundingClientRect();if(!a)return;
    const dx=a.x-r.left,dy=a.y-r.top;
    if(Math.abs(dx)+Math.abs(dy)>30)NG.fx(e,[{transform:`translate(${dx}px,${dy}px)`,zIndex:5},{transform:"none",zIndex:5}],280,"cubic-bezier(.2,.8,.3,1)");
    else if(a.w!==e.querySelector("b").textContent)NG.fx(e,[{transform:"rotate(-24deg) scale(.94)"},{transform:"none"}],240)});
}
const move=m=>room.send(Object.assign({c:g.no},m));
function touch(e){
  if(!g||g.phase!=="guess"||g.who===s.me)return;
  const r=e.target.closest("[data-r]");if(r){NG.tap(8);sel=-1;move({t:"turn",a:+r.dataset.r});return}
  const b=e.target.closest(".part[role=button]");if(!b)return;const p=+b.dataset.p;NG.tap(8);
  if(sel<0)sel=p;else if(sel===p)sel=-1;else{const a=sel;sel=-1;move({t:"swap",a,b:p})}
  guess(false);
}
[$("gcake"),$("gtray")].forEach(e=>{e.onclick=touch;e.onkeydown=k=>{if((k.key==="Enter"||k.key===" ")&&k.target.matches(".part")){const p=k.target.dataset.p;k.preventDefault();touch(k);const f=document.querySelector(`#guess .part[data-p="${p}"]`);if(f)f.focus()}}});
$("gok").onclick=()=>{NG.tap(12);move({t:"ok",v:g.ver,on:!g.ok[s.me]})};

/* ---------- Résultat ---------- */
function result(fresh){
  const r=g.res,n=r.ok.filter(Boolean).length,mine=g.ready[s.me],on=present(),first=r.pts===g.best;
  put($("rtitle"),first?"Un régal, du premier coup !":n===4?"Le gâteau est entier !":n?"Un peu bancal…":"Tout est par terre !");
  put($("rcake"),cake({words:r.parts,at:[0,1,2,3],rot:[0,0,0,0],cls:k=>r.ok[k]?"lock":"miss",mark:k=>r.ok[k]?CHERRY:CRUMB},r.clues));
  put($("rpts"),`<span class="big">+${r.pts}</span><span>${first?"4 parts justes et 2 points de bonus.":`${pl(n,"part")} juste${n>1?"s":""} sur 4.`}<br>${r.i===s.me?"À toi d’expliquer tes étiquettes.":`${esc(P[r.i])} explique ses étiquettes.`}</span>`);
  $("rok").disabled=mine;$("rok").textContent=mine?`On attend les autres (${on.filter(i=>g.ready[i]).length} sur ${on.length})`:g.next?"Gâteau suivant":"Voir le total";
  show("result");
  if(fresh&&!s.fresh){
    NG.beep(first?880:n>2?660:300,.25);if(first)NG.confetti(["#d3123f","#ffd45e","#fff","#3c9d57"]);
    [...document.querySelectorAll("#rcake .cherry,#rcake .crumb")].forEach((e,k)=>NG.fx(e,[{transform:"translateY(-50px) scale(1.5)",opacity:0},{transform:"none",opacity:1}],400+k*160,"cubic-bezier(.3,1.5,.5,1)"));
  }
}
$("rok").onclick=()=>{NG.tap(10);room.send({t:"next",c:g.no})};

/* ---------- Fin ---------- */
const LEVEL=[[.9,3,"Maison étoilée"],[.65,2,"Très bonne adresse"],[.4,1,"Pâtissiers du dimanche"],[0,0,"Four à surveiller"]];
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  const max=g.past.length*g.best,k=max?g.pts/max:0,[,n,name]=LEVEL.find(l=>k>=l[0]);
  $("etoques").innerHTML=range(3).map(i=>`<svg viewBox="0 0 80 70" class="${i<n?"":"off"}" aria-hidden="true">${TOQUE}</svg>`).join("");
  $("etitle").innerHTML=nb(max?`${name} <small>${pl(g.pts,"point")} sur ${max}, ${n?pl(n,"toque"):"aucune toque"}</small>`:"Aucun gâteau à goûter");
  $("enote").textContent=nb(g.stop?"Il manque trop de monde pour continuer. Voici les gâteaux déjà goûtés.":max?"Touche un gâteau pour revoir ses étiquettes.":"Personne n’a écrit d’étiquette à temps.");
  $("ebook").innerHTML=nb(g.past.map(p=>`<details><summary>${face(p.i)}<span>Le gâteau ${esc(de(p.i))}<small>${p.pts===g.best?"Du premier coup":`${pl(p.ok.filter(Boolean).length,"part")} juste${p.ok.filter(Boolean).length>1?"s":""} sur 4`}</small></span><b>${p.pts}</b></summary><ul>${p.clues.map((c,d)=>{const [a,b]=read(p.parts,d);return `<li><span>${esc(a)}</span><span class="flag f${d} ${fit(c)}">${c?esc(c):"sans mot"}</span><span>${esc(b)}</span></li>`}).join("")}</ul></details>`).join(""));
  show("end");
  if(!s.fresh){[...$("etoques").children].forEach((e,i)=>i<n&&NG.fx(e,[{transform:"translateY(-40px) rotate(-14deg)",opacity:0},{transform:"none",opacity:1}],350+i*200,"cubic-bezier(.3,1.5,.5,1)"));if(n>1)NG.confetti(["#d3123f","#ffd45e","#fff","#3c9d57"])}
  if(!g.stop&&max&&room.once(s.gid))save(max);
}
function save(max){
  const log=NG.session("quatrequarts");
  P.forEach((p,i)=>{if(g.gone[i])return;const own=g.past.filter(x=>x.i===i);log.add(p,{parties:1,"^part":Math.round(g.pts/max*100),gateaux:own.length,pts:own.reduce((a,x)=>a+x.pts,0),parfaits:own.filter(x=>x.pts===g.best).length})});
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const opts=()=>({rounds:NG.opt("quatrequarts.rounds",1),extra:NG.opt("quatrequarts.extra","oui")==="oui",time:NG.opt("quatrequarts.time","normal")});
room=NG.solo({
  min:3,max:6,hush:()=>{timers.forEach(clearTimeout);clearInterval(clock);$("info").textContent=""},
  /* une manche par gâteau : un seul auteur écrit, les autres sont comptés comme prêts et leur gâteau, vide, est sauté */
  begin(rules,n,o,deck){return Object.assign(rules.start(n,{...o,rounds:o.rounds*n},undefined,deck),{first:Math.floor(Math.random()*n)})},
  prep(j){if(j.phase==="write")j.ready.forEach((_,i)=>{if(i!==(j.first+j.round)%j.n)j.ready[i]=true})},
  turn(j,{names}){
    if(j.phase==="write"){const i=(j.first+j.round)%j.n;return {i,key:`e${j.round}`,timed:true,say:"Prends le téléphone et prépare ton gâteau. Les autres ne regardent pas !",go:"Au fourneau"}}
    if(j.phase!=="guess")return {};
    const who=names[j.now.i];return {all:names.map((_,i)=>i).filter(i=>i!==j.now.i),key:`r${j.past.length}`,timed:true,who:`Le gâteau ${NG.de(who)}`,say:`Posez le téléphone au milieu de la table et reconstituez-le ensemble. ${who} ne dit rien !`,go:"On commence"};
  },
  salon:{best:"salon",one:"Chacun prépare un gâteau à son tour, les autres le reconstituent ensemble.",
  game:"quatrequarts",min:3,setup:$("setup"),show,options:opts,
  describe:o=>nb(`${o.rounds===2?"Deux gâteaux":"Un gâteau"} par personne, ${o.extra?"avec une part en trop":"sans part en trop"}, temps ${o.time==="long"?"long":"normal"}. 3 à 6 joueurs. Réglages : bouton « ? ».`),
  onState,onReply,onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);clearTimeout(draft);s=g=null;seen="";sel=-1;$("info").textContent="";NAME.textContent="Quatre-quarts";NAME.className="";["toast","pause"].forEach(i=>$(i).classList.add("hide"))}}
});
NG.panel({
  rules:{
    but:"Vous jouez tous ensemble, pour le meilleur total.",
    pas:[
      ["Prépare ton gâteau","Il est coupé en quatre parts. Sur chaque côté, deux mots se touchent : trouve un seul mot qui les relie, et écris-le sur l’étiquette. Quatre côtés, quatre étiquettes."],
      ["Reconstituez","Les gâteaux passent un par un. Les parts sont mélangées et tournées, avec une part en trop. Les autres se parlent et remettent tout en place, chacun depuis son téléphone. L’auteur se tait."],
      ["On goûte !","Dès que plus de la moitié touche « On goûte ! », le gâteau est jugé. Si le temps est écoulé, il est jugé tel quel."]
    ],
    plus:[
      ["Les points","Tout juste du premier coup : 6 points. Sinon, les bonnes parts reçoivent une cerise et vous avez un second essai : 1 point par part juste."],
      ["Les mots interdits","Les mots déjà sur ton gâteau, et ceux de la même famille."],
      ["Avec un seul téléphone","Une seule personne prépare son gâteau à la fois, puis les autres le reconstituent ensemble autour de l’écran."]
    ]
  },
  options:[{id:"quatrequarts.rounds",label:"Gâteaux par personne",def:1,choices:[[1,"Un"],[2,"Deux"]]},{id:"quatrequarts.extra",label:"Part en trop",def:"oui",choices:[["oui","Avec"],["non","Sans, plus facile"]]},{id:"quatrequarts.time",label:"Temps",def:"normal",choices:[["normal","Normal"],["long","Long"]]}],
  onChange:()=>{if(room)room.sync()}
});
