let D=[];  /* chargé depuis data/bruitatouille.json : [{id, name, group, file}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id),M=BruitMicro,{veg,legumes,pot}=BruitDessins;
const SCREENS=["setup","refus","pass","listen","take","replay","vote","result","end"];
const show=id=>{SCREENS.forEach(s=>$(s).classList.toggle("hide",s!==id));scrollTo(0,0)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* Manches spéciales. score:false : la mélodie ne compte pas dans la note */
const RULES={
  fermee:["Bouche fermée","Imite le son sans ouvrir la bouche."],
  chuchote:["En chuchotant","Imite le son sans ta voix, rien qu’avec ton souffle."],
  envers:["À l’envers","Le son passe à l’envers. C’est cette version qu’il faut imiter."],
  chaine:["La chaîne","Seule la première personne entend le son. Ensuite, chacun imite la prise d’avant."],
  faux:["Le vrai parmi les faux","Le vrai son se cachera parmi vos prises. Fais-toi passer pour lui !"]
};
const P=[],VIT=[.72,.8,.88,1.2,1.32,1.46];   /* voix déguisées : vitesses de lecture */
let g=null,R=null,rec=null,gen=0;            /* gen change quand on quitte un écran : les suites en attente s'arrêtent */
const nb=()=>NG.opt("bruitatouille.n",5),special=()=>NG.opt("bruitatouille.sp",1),masque=()=>NG.opt("bruitatouille.voix",1);
NG.playerSetup({players:P,min:3,max:8});
const PL='<svg class="pl" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg><svg class="st" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>';
const ruleCard=k=>k?`<p class="rule"><b>${RULES[k][0]}</b>${RULES[k][1]}</p>`:"";
const pots=[$("lpot"),$("tpot")];pots.forEach(p=>p.innerHTML=pot);
function face(p,i,t){p.dataset.i=i;p.style.setProperty("--n",0);p.classList.remove("live");if(t!==undefined)p.querySelector(".num").textContent=t}
const wave=s=>{const n=26,k=Math.floor(s.x.length/n)||1,a=[];for(let i=0;i<n;i++){let m=0;for(let j=i*k;j<(i+1)*k;j+=7)m=Math.max(m,Math.abs(s.x[j]||0));a.push(m)}const t=Math.max(.01,...a);return `<span class="wave" aria-hidden="true">${a.map(v=>`<u style="height:${Math.max(9,Math.round(v/t*100))}%"></u>`).join("")}</span>`};

/* ---------- Partie ---------- */
function plan(n){
  const sp=special(),all=NG.shuffle(Object.keys(RULES)),out=Array(n).fill("");
  const where=sp===2?[...Array(n).keys()].slice(1):sp?[Math.ceil(n/2)-1,n-1]:[];
  where.forEach((i,k)=>out[i]=all[k%all.length]);return out;
}
function pickSound(){
  let seen=NG.store.get("bruitatouille.vus",[]),used=g.sons.map(s=>s.group),free=D.filter(s=>!seen.includes(s.id));
  if(free.length<4){seen=seen.slice(-10);free=D.filter(s=>!seen.includes(s.id))}
  const last=used.at(-1),other=free.filter(s=>s.group!==last),s=NG.shuffle((other.length?other:free).slice())[0];
  seen.push(s.id);NG.store.set("bruitatouille.vus",seen);return s;
}
async function launch(){
  const my=++gen;$("start").disabled=$("again").disabled=$("retry").disabled=true;
  try{await M.demande()}catch(e){if(my===gen){refuse(e);return}}finally{$("start").disabled=P.length<3;$("again").disabled=$("retry").disabled=false}
  if(my!==gen)return;
  g={n:0,rounds:nb(),sons:[],pts:{},m:{},gold:null,duel:null,winner:null};P.forEach(p=>{g.pts[p]=0;g.m[p]={}});
  g.plan=plan(g.rounds);g.first=Math.floor(Math.random()*P.length);NG.keepAwake(true);round();
}
function refuse(e){
  const n=e&&e.name;M.stop();
  $("rwhy").textContent=n==="NotFoundError"?"Aucun micro trouvé sur cet appareil. Il en faut un pour imiter les sons.":n==="NotReadableError"?"Une autre application utilise le micro. Ferme-la, puis réessaie.":"Sans micro, impossible d’enregistrer vos imitations. Le navigateur l’a refusé pour ce site.";
  document.querySelector(".aide").classList.toggle("hide",n==="NotFoundError"||n==="NotReadableError");show("refus");
}
/* une manche ; duel : joueurs à départager, sans vote */
async function round(duel){
  const my=++gen,son=pickSound(),k=duel?"":g.plan[g.n],who=duel||P.slice(),f=g.first+g.n;
  g.sons.push(son);
  R={son,k,duel:!!duel,order:duel?NG.shuffle(who.slice()):P.map((_,i)=>P[(i+f)%P.length]),takes:{},modele:null,votes:{},heard:false};
  $("info").textContent=duel?"Finale":`${g.n+1}/${g.rounds}`;
  const L=NG.shuffle([...legumes.keys()]),v=NG.shuffle(VIT.slice());R.order.forEach((p,i)=>R.takes[p]={p,veg:L[i],vit:v[i%v.length]});R.libre=L[R.order.length];
  try{const s=await M.charge(son.file);if(my!==gen)return;R.original=s;R.modele=k==="envers"?M.envers(s):s;R.trace=BruitNote.analyse(R.modele.x,R.modele.sr)}
  catch(e){if(my===gen){NG.showError("Impossible de charger le son.",e);home()}return}
  if(k==="chaine")return turn(0);
  $("lrule").innerHTML=duel?`<p class="rule"><b>Égalité !</b>${who.map(esc).join(" et ")} : un dernier son pour vous départager.</p>`:ruleCard(k);
  $("lname").textContent=son.name;$("ltell").textContent="Montez le volume et touchez la marmite. Le son passe deux fois.";
  face($("lpot"),"play");$("lgo").disabled=true;show("listen");
}
/* lit un son dans la marmite ; le couvercle suit la force du son */
async function chante(p,s,times){
  const my=gen,T=BruitNote.analyse(s.x,s.sr);face(p,"halt");p.classList.add("live");p.querySelector(".bar").style.visibility="hidden";let on=true;
  (function lid(t0){if(!on||my!==gen)return;const t=(performance.now()-t0)/1000-(T?T.debut:0),q=T&&t>=0&&t<T.duree?T.force[Math.min(63,Math.floor(t/T.duree*64))]:0;if(!NG.calm())p.style.setProperty("--n",q.toFixed(2));if(p.again){t0=performance.now();p.again=false}requestAnimationFrame(()=>lid(t0))})(performance.now());
  let ok=true;for(let i=0;i<times&&ok;i++){p.again=i>0;ok=await M.joue(s);if(ok&&i<times-1)await wait(450);if(my!==gen)ok=false}
  on=false;p.querySelector(".bar").style.visibility="";return ok;
}
$("lpot").onclick=async()=>{
  const my=gen,p=$("lpot");if(p.dataset.i==="halt"){M.stop();return}
  const ok=await chante(p,R.modele,R.heard?1:2).catch(()=>false);if(my!==gen)return;face(p,"play");
  if(ok)R.heard=true;if(R.heard){$("lgo").disabled=false;$("ltell").textContent="À vous ! Touchez encore pour réécouter."}
};
$("lgo").onclick=()=>{M.stop();turn(0)};

/* ---------- Passage du téléphone ---------- */
let onReady=null;
function pass(p,how,extra,go){gen++;M.stop();$("pav").innerHTML=NG.avatar(p);$("pname").textContent=p;$("phow").innerHTML=esc(how)+(extra||"");onReady=go;show("pass")}
$("ready").onclick=()=>{const f=onReady;onReady=null;if(f)f()};

/* ---------- Imitation ---------- */
function turn(i){
  if(i>=R.order.length)return R.duel?duelEnd():replay();
  const p=R.order[i],ch=R.k==="chaine";
  pass(p,ch?"Colle le téléphone à ton oreille : toi seul dois entendre.":i?"À toi d’imiter le son.":"Tu passes en premier : imite le son.",ch&&!i?ruleCard("chaine"):"",()=>take(i));
}
function take(i){
  const my=++gen,p=R.order[i],ch=R.k==="chaine",src=ch&&i?R.takes[R.order[i-1]].son:R.modele,t=$("tpot");let heard=!ch;
  $("twho").innerHTML=NG.avatar(p)+`<b>${esc(p)}</b>`;$("trule").innerHTML=ch?"":ruleCard(R.k);
  $("tacts").innerHTML='<button type="button" id="thear" class="alt">Réécouter le modèle</button>';
  const idle=m=>{face(t,heard?"mic":"play");t.setAttribute("aria-label",heard?"Commencer mon imitation":"Écouter");$("thear").classList.toggle("hide",!heard);$("ttell").textContent=m};
  idle(ch?`Touche la marmite pour écouter ${i?"la prise d’avant":"le son"}.`:"Touche la marmite, attends la fin du décompte, puis imite. Une seule prise !");
  const hear=async()=>{
    $("thear").disabled=true;const ok=await chante(t,src,ch&&!heard?2:1).catch(()=>false);if(my!==gen)return;$("thear").disabled=false;if(ok)heard=true;
    idle(heard?"Touche la marmite, puis imite. Une seule prise !":"Écoute jusqu’au bout avant d’imiter.");
  };
  $("thear").onclick=hear;
  t.onclick=()=>{const s=t.dataset.i;if(s==="play")hear();else if(s==="halt"){if(rec)rec.fin();else M.stop()}else if(s==="mic")go()};
  async function go(){
    $("thear").classList.add("hide");$("ttell").textContent="Prépare-toi…";t.dataset.i="num";
    const max=Math.max(2.5,Math.min(6.5,src.x.length/src.sr*1.35+1));
    const mine=rec=M.prise({max,avant:async()=>{for(const n of[3,2,1]){if(my!==gen)return;face(t,"num",n);NG.beep(520,.09);await wait(620)}},niveau:(n,k)=>{
      if(my!==gen)return;if(t.dataset.i!=="halt"){face(t,"halt");t.classList.add("live");t.setAttribute("aria-label","J’ai fini");$("ttell").textContent="Vas-y ! Touche quand tu as fini.";NG.tap(20)}
      if(!NG.calm())t.style.setProperty("--n",n.toFixed(2));t.querySelector(".bar i").style.transform=`scaleX(${k.toFixed(3)})`;
    }});
    let s;try{s=await mine.prise}catch(e){if(rec===mine)rec=null;if(my!==gen)return;if(e.message==="abandon")return idle("Prise interrompue. Recommence quand tu veux.");return refuseIn(e,i)}
    if(rec===mine)rec=null;if(my!==gen)return;face(t,"num","…");$("ttell").textContent="Ça mijote…";await wait(40);
    const T=BruitNote.analyse(s.x,s.sr);if(my!==gen)return;
    if(!T)return idle("Je n’ai rien entendu. Recommence, plus fort et plus près du micro.");
    /* on ne garde que le son utile, avec un peu d'air autour */
    const a=Math.max(0,Math.floor((T.debut-.06)*s.sr)),b=Math.min(s.x.length,Math.ceil((T.debut+T.duree+.15)*s.sr)),k=R.takes[p];
    k.son={x:s.x.slice(a,b),sr:s.sr};k.trace=T;k.sim=BruitNote.compare(ch&&i?R.takes[R.order[i-1]].trace:R.trace,T,{muet:R.k==="chuchote"});k.note=BruitNote.points(k.sim.total);
    NG.announce("Prise enregistrée");turn(i+1);
  }
  show("take");
}
/* micro retiré en pleine partie : on revient à ce tour après autorisation */
function refuseIn(e,i){refuse(e);back=()=>take(i)}
let back=null;
$("retry").onclick=async()=>{if(!back)return launch();const f=back;try{await M.demande();back=null;f()}catch(e){refuse(e)}};
$("rmenu").onclick=()=>home();
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(rec)rec.abandon();M.stop()}});

/* ---------- Réécoute sans les noms ---------- */

function playTake(x,el,box){
  const on=el.classList.contains("on");M.stop();box.querySelectorAll(".on").forEach(e=>e.classList.remove("on"));if(on)return Promise.resolve(false);
  el.classList.add("on");const faux=R.k==="faux";
  return M.joue(x.son,{radio:faux,vitesse:!faux&&R.k!=="chaine"&&masque()?x.vit:1}).catch(()=>false).then(ok=>{el.classList.remove("on");return ok});
}
const nom=x=>legumes[x.veg].replace(/^l[ae] |^l’/,"").replace(/^./,c=>c.toUpperCase());
function replay(){
  const my=++gen,ch=R.k==="chaine",faux=R.k==="faux";M.stop();
  R.list=R.order.map(p=>R.takes[p]);if(faux)R.list.push({p:null,veg:R.libre,son:R.modele});if(!ch)NG.shuffle(R.list);
  const heard=new Set,L=$("rlist");
  $("rtitle").textContent=ch?"De bouche à oreille":"Qu’est-ce qui mijote ?";
  $("rhow").textContent=ch?"Les prises repassent dans l’ordre. À la fin, le son d’origine.":faux?"Le vrai son est caché ici. Tout passe par une vieille radio, pour brouiller les pistes.":masque()?"Une prise par légume, dans le désordre et avec des voix déguisées. Qui est qui ?":"Une prise par légume, dans le désordre. Qui est qui ?";
  L.innerHTML=R.list.map((x,i)=>`<div class="tk" data-i="${i}"><button type="button" class="ear" aria-label="Écouter ${esc(legumes[x.veg])}">${PL}</button><span class="pick">${veg(x.veg)}<span>${ch?esc(x.p):nom(x)}</span>${wave(x.son)}</span></div>`).join("")+
    (ch?`<div class="tk" data-o><button type="button" class="ear" aria-label="Écouter le son d’origine">${PL}</button><span class="pick"><span>${esc(R.son.name)}<small>Le son d’origine</small></span>${wave(R.original)}</span></div>`:"");
  const need=R.list.length+(ch?1:0);
  $("racts").innerHTML='<button type="button" id="rall" class="big-btn">Tout réécouter</button><button type="button" id="rvote" class="alt" disabled>Passer au vote</button>';
  const mark=()=>{$("rvote").disabled=heard.size<need};
  const one=async el=>{const o=el.dataset.o!==undefined,ok=o?await playRaw(R.original,el,L):await playTake(R.list[el.dataset.i],el,L);if(my!==gen)return false;if(ok){heard.add(o?"o":el.dataset.i);mark()}return ok};
  let chain=0;
  L.onclick=e=>{const b=e.target.closest(".ear");if(b){chain++;$("rall").textContent="Tout réécouter";one(b.parentNode)}};
  $("rall").onclick=async()=>{
    const c=++chain;if($("rall").dataset.on){delete $("rall").dataset.on;$("rall").textContent="Tout réécouter";M.stop();return}
    $("rall").dataset.on=1;$("rall").textContent="Arrêter";M.stop();
    for(const el of L.children){if(c!==chain||my!==gen)return;el.classList.remove("on");el.scrollIntoView({block:"nearest"});await one(el);if(c!==chain||my!==gen)return;await wait(420)}
    if(c===chain&&my===gen){delete $("rall").dataset.on;$("rall").textContent="Tout réécouter"}
  };
  $("rvote").onclick=()=>{M.stop();
    /* chaque prise est à reconnaître par une seule personne, jamais par son auteur */
    const o=NG.shuffle(P.slice()),d=1+Math.floor(Math.random()*(o.length-1));R.target={};o.forEach((p,i)=>R.target[p]=o[(i+d)%o.length]);voter(0)};
  show("replay");
}
function playRaw(s,el,box){
  const on=el.classList.contains("on");M.stop();box.querySelectorAll(".on").forEach(e=>e.classList.remove("on"));if(on)return Promise.resolve(false);
  el.classList.add("on");return M.joue(s).catch(()=>false).then(ok=>{el.classList.remove("on");return ok});
}

/* ---------- Votes secrets ---------- */
function voter(i){
  if(i>=P.length)return result();
  const p=P[i];pass(p,"Vote en secret : les autres ne regardent pas.","",()=>vote1(i));
}
function choices(list,label,mine,pick){
  const my=gen,L=$("vlist");let sel=-1;$("vok").disabled=true;
  L.innerHTML=list.map((x,k)=>`<div class="tk" data-k="${k}">${x.son?`<button type="button" class="ear" aria-label="Écouter ${esc(legumes[x.veg])}">${PL}</button>`:""}<button type="button" class="pick" aria-pressed="false" ${mine(x)?"disabled":""}>${label(x)}${mine(x)?"<small>C’est toi</small>":""}</button></div>`).join("");
  L.onclick=e=>{
    const c=e.target.closest(".tk");if(!c)return;if(e.target.closest(".ear"))return void playTake(list[c.dataset.k],c,$("vote"));
    const b=e.target.closest(".pick");if(!b||b.disabled||my!==gen)return;sel=+c.dataset.k;NG.tap();
    L.querySelectorAll(".tk").forEach((q,k)=>{q.classList.toggle("sel",k===sel);q.querySelector(".pick").setAttribute("aria-pressed",k===sel)});$("vok").disabled=false;
  };
  $("vok").onclick=()=>{if(sel<0)return;M.stop();pick(list[sel])};
}
const tag=x=>`${veg(x.veg)}<span>${R.k==="chaine"?esc(x.p):nom(x)}</span>`;
function vote1(i){
  gen++;const p=P[i],v=R.votes[p]={};$("vwho").innerHTML=NG.avatar(p)+`<b>${esc(p)}</b>`;$("vextra").innerHTML="";$("vextra").onclick=null;
  $("vq").textContent="La prise la plus drôle ?";$("vok").textContent=R.k==="chaine"?"Voter":"Suite";
  choices(R.list.filter(x=>x.p),tag,x=>x.p===p,x=>{v.drole=x.p;if(R.k==="chaine")voter(i+1);else vote2(i)});show("vote");
}
function vote2(i){
  gen++;const p=P[i],v=R.votes[p];$("vok").textContent="Voter";
  if(R.k==="faux"){$("vq").textContent="Laquelle est le vrai son ?";choices(R.list,tag,x=>x.p===p,x=>{v.vrai=x.p;voter(i+1)})}
  else{
    const x=R.takes[R.target[p]];$("vq").textContent=`Qui se cache derrière ${legumes[x.veg]} ?`;
    $("vextra").innerHTML=`<div class="tk"><button type="button" class="ear" aria-label="Réécouter">${PL}</button><span class="pick">${veg(x.veg)}${wave(x.son)}</span></div>`;
    $("vextra").onclick=e=>{if(e.target.closest(".ear"))playTake(x,$("vextra").firstChild,$("vote"))};
    choices(P.filter(q=>q!==p).map(q=>({p:q})),q=>`${NG.avatar(q.p)}<span>${esc(q.p)}</span>`,()=>false,q=>{v.qui=q.p;voter(i+1)});
  }
  show("vote");
}

/* ---------- Résultat ---------- */
const s_=n=>n>1?"s":"",louche=n=>`<span class="louche" role="img" aria-label="Ressemblance : ${n} sur 5">${[1,2,3,4,5].map(k=>`<i class="${k<=n?"y":""}"></i>`).join("")}</span>`;
function result(){
  const my=++gen,faux=R.k==="faux",ch=R.k==="chaine",rows=P.map(p=>{
    const t=R.takes[p],v=R.votes[p],d=P.filter(q=>R.votes[q].drole===p).length,pris=faux?P.filter(q=>R.votes[q].vrai===p).length:0;
    const ok=faux?v.vrai===null:!ch&&v.qui===R.target[p],pts=t.note+d+pris*2+(ok?1:0),vu=faux||ch?null:P.find(q=>R.target[q]===p);
    return {p,t,d,pris,ok,pts,vu:vu&&R.votes[vu].qui===p?vu:null};
  }).sort((a,b)=>b.pts-a.pts);
  rows.forEach(r=>{
    g.pts[r.p]+=r.pts;g.m[r.p]=NG.tally(g.m[r.p],{prises:1,note:r.t.note,droles:r.d,devine:r.ok?1:0,essais:ch?0:1,"^sim":Math.round(r.t.sim.total*100)});
    if(r.d&&(!g.gold||r.d>g.gold.d||(r.d===g.gold.d&&r.t.note>g.gold.note)))g.gold={p:r.p,d:r.d,note:r.t.note,son:r.t.son,nom:R.son.name,k:R.k};
  });
  $("stitle").textContent=rows[0].pts===rows[1].pts?"Égalité en cuisine !":`${rows[0].p} régale la table`;
  const last=ch?R.takes[R.order.at(-1)]:null,pc=ch?Math.round(BruitNote.compare(R.trace,last.trace).total*100):0;
  $("smodel").innerHTML=`<button type="button" class="ear2" aria-label="Écouter le modèle">${PL}</button><span class="n">${esc(R.son.name)}<small>${ch?`Au bout de la chaîne, il reste ${pc} % du son.`:R.k==="envers"?"Le modèle, à l’envers":"Le modèle"}</small></span>${wave(R.modele)}`;
  $("smodel").firstChild.onclick=()=>playRaw(R.modele,$("smodel"),$("result"));
  $("srows").innerHTML=rows.map((r,i)=>{
    const d=[];if(r.d)d.push(`${r.d} vote${s_(r.d)} « la plus drôle »`);if(r.pris)d.push(`pris ${r.pris} fois pour le vrai : +${r.pris*2}`);
    if(r.ok)d.push(faux?"a trouvé le vrai son : +1":`a reconnu ${R.target[r.p]} : +1`);if(r.vu)d.push(`démasqué par ${r.vu}`);
    return `<div class="res${i&&r.pts<rows[0].pts?"":" top"}" data-i="${i}"><button type="button" class="ear2" aria-label="Écouter ${esc(r.p)}">${PL}</button><span class="n">${esc(r.p)} ${ch?"":veg(r.t.veg)}${louche(r.t.note)}<small>${d.map(x=>esc(x).replace(" : +","\u00a0:\u00a0+")).join("<br>")}</small></span><span class="v">+${r.pts}</span></div>`;
  }).join("");
  $("srows").onclick=e=>{const b=e.target.closest(".ear2");if(b){const c=b.parentNode;playRaw(rows[c.dataset.i].t.son,c,$("result"))}};
  const top=Math.max(...P.map(p=>g.pts[p])),tied=P.filter(p=>g.pts[p]===top),over=g.n+1>=g.rounds;
  $("snext").textContent=!over?"Manche suivante":tied.length>1?"Départager les premiers":"Voir le classement";
  $("snext").onclick=()=>{if(my!==gen)return;M.stop();g.n++;if(!over)round();else if(tied.length>1)round(tied);else finish()};
  show("result");if(!NG.calm())$("srows").querySelectorAll(".res").forEach((e,i)=>NG.fx(e,[{transform:"translateY(18px)",opacity:0},{transform:"none",opacity:1}],240+i*60));
}
/* le plus ressemblant des ex aequo prend un point décisif */
function duelEnd(){
  const w=R.order.slice().sort((a,b)=>R.takes[b].sim.total-R.takes[a].sim.total)[0];g.pts[w]++;g.winner=w;
  R.order.forEach(p=>g.m[p]=NG.tally(g.m[p],{"^sim":Math.round(R.takes[p].sim.total*100)}));
  g.duel=R.order.map(p=>`${p} : ${Math.round(R.takes[p].sim.total*100)} %`).join(", ");finish();
}
function finish(){
  gen++;NG.keepAwake(false);$("info").textContent="";const r=P.slice().sort((a,b)=>g.pts[b]-g.pts[a]);
  NG.saveGame("bruitatouille",g.pts,g.m);$("etitle").textContent=`${r[0]} est le chef !`;
  const k=g.gold;$("gold").innerHTML=k?`<button type="button" class="ear2" aria-label="Écouter la prise d’or">${PL}</button><div><b>La prise d’or : ${esc(k.p)}</b>${esc(k.nom)}, ${k.d} vote${s_(k.d)}. Elle s’efface en quittant cet écran.</div>`:"";
  if(k)$("gold").firstChild.onclick=()=>playRaw(k.son,$("gold"),$("end"));
  let rank=0;$("rank").innerHTML=r.map((p,i)=>{if(!i||g.pts[p]<g.pts[r[i-1]])rank=i+1;return `<div class="rw${rank===1?" top":""}">${NG.avatar(p)}<span class="n">${rank}. ${esc(p)}${i||!g.duel?"":`<small>Départage : ${esc(g.duel)}</small>`}</span><span class="v">${g.pts[p]} pt${s_(g.pts[p])}</span></div>`}).join("");
  R=null;show("end");NG.confetti(["#d8321f","#ffc52e","#3f9a3c","#7a35a3"]);NG.announce($("etitle").textContent);
}
/** Retour au départ : toutes les voix sont effacées. */
function home(){gen++;if(rec)rec.abandon();M.stop();g=R=back=null;$("gold").innerHTML="";NG.keepAwake(false);$("info").textContent="";show("setup")}
$("start").onclick=()=>launch();$("again").onclick=()=>{M.stop();g=null;$("gold").innerHTML="";launch()};$("menu").onclick=home;
addEventListener("pagehide",()=>{if(rec)rec.abandon();M.stop()});

NG.panel({
  rules:{
    but:"Imiter des sons avec sa voix, le mieux possible et le plus drôlement possible.",
    pas:[
      ["Écouter","Le téléphone joue un son court à toute la table."],
      ["Imiter","Chacun prend le téléphone et enregistre une seule prise."],
      ["Réécouter","Les prises repassent dans le désordre, sans les noms. Chacune porte un légume."],
      ["Voter","En secret, chacun choisit la plus drôle et devine qui se cache derrière un légume."]
    ],
    plus:[
      ["Les points","Ressemblance : 0 à 5. Vote « la plus drôle » : 1 par voix. Voix reconnue : 1."],
      ["La ressemblance","Le téléphone compare le rythme, la mélodie et le souffle. Voix grave ou aiguë, peu importe."],
      ["Manches spéciales",Object.values(RULES).map(r=>`${r[0]} : ${r[1]}`).join("\n")],
      ["Le vrai parmi les faux","Être pris pour le vrai son rapporte 2 points par personne trompée. Le trouver : 1 point."],
      ["Égalité","Les premiers imitent un dernier son. La prise la plus ressemblante gagne."],
      ["Vos voix","Elles restent dans ce téléphone et sont effacées à la fin de la partie."]
    ]
  },
  options:[
    {id:"bruitatouille.n",label:"Manches",def:5,choices:[[3,"3"],[5,"5"],[7,"7"]]},
    {id:"bruitatouille.sp",label:"Manches spéciales",def:1,choices:[[0,"Aucune"],[1,"Deux"],[2,"Presque toutes"]]},
    {id:"bruitatouille.voix",label:"Voix déguisées à la réécoute",def:1,choices:[[1,"Oui"],[0,"Non"]]}
  ]
});
NG.boot("data/bruitatouille.json",d=>{D=d.items});
