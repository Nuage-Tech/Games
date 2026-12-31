/* La Nuit la plus courte : rôles secrets, une nuit, un vote. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!net||!same)scrollTo(0,0)};
/* net : dernier état reçu du salon quand chacun a son téléphone, sinon null. Le serveur garde alors les cartes et règle toute la nuit. */
let net=null,room=null;
const face=(p,i)=>net?NG.avatar(p,i):NG.avatar(p);
let P=[],mine=[],now=[],pool=[],who=0,step="",votes=[],log=[],timers=[],run=0,plan=[],stats={};
/* mine : carte reçue par chaque joueur, puis les trois cartes du centre (P.length à P.length+2) ; now : les mêmes places après la nuit */
const talk="speechSynthesis" in window;
NG.playerSetup({players:P,min:4,max:10});
const mode=NG.modes($("mode"),{id:"nuit.mode",def:talk?"voix":"main",choices:[
  ["voix","Yeux fermés","La voix du téléphone réveille les rôles un par un."],
  ["main","De main en main","Sans voix : chacun joue sa nuit en prenant le téléphone."]
]});
const voice=()=>mode.value()==="voix";

/* ---------- Rôles, en papier découpé ---------- */
const S='stroke="#1b2450" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const R={
  loup:{n:"Loup",c:"#c9d2ea",t:"Reste caché jusqu’au vote. S’il est seul, il regarde une carte du centre",d:`<path d="M22 20l12 18h32l12-18 4 34q-4 24-32 38Q22 78 18 54z" fill="#5b6796" ${S}/><path d="M34 92q-2-24 16-30 18 6 16 30L50 98z" fill="#e8ecf8" ${S}/><path d="M32 50l10 5M68 50l-10 5" stroke="#f0b93a" stroke-width="7" stroke-linecap="round"/><path d="M44 74h12l-6 8z" fill="#1b2450"/><path d="M42 88l4 6 4-5 4 5 4-6" fill="none" ${S}/>`},
  voyante:{n:"Voyante",c:"#e6d3f2",t:"Regarde une carte d’un joueur, ou deux du centre",d:`<path d="M26 84h48l6 12H20z" fill="#8d5bb5" ${S}/><circle cx="50" cy="52" r="32" fill="#bfe3f2" ${S}/><path d="M28 52q22-22 44 0-22 22-44 0z" fill="#fff" ${S}/><circle cx="50" cy="52" r="8" fill="#8d5bb5" ${S}/><path d="M16 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM86 10l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#f0b93a"/>`},
  pie:{n:"Pie voleuse",c:"#f7d58a",t:"Échange sa carte avec un joueur et regarde la nouvelle",d:`<path d="M10 78q14-8 22-26 6-22 26-24 18 0 20 16l12 5-12 5q-4 26-34 28-12 10-32 12z" fill="#1b2450" ${S}/><path d="M36 66q8-20 26-16 2 20-14 26-8 0-12-10z" fill="#fff" ${S}/><circle cx="66" cy="42" r="4.500" fill="#fff"/><path d="M84 54v10" stroke="#1b2450" stroke-width="3"/><path d="M76 66h16l-3 10H79z" fill="#d9472b" ${S}/>`},
  lutin:{n:"Lutin farceur",c:"#bfe3bd",t:"Échange les cartes de deux autres joueurs",d:`<path d="M22 46Q30 8 74 6q-6 14 6 40z" fill="#d9472b" ${S}/><circle cx="76" cy="9" r="7" fill="#f0b93a" ${S}/><path d="M18 52l-12-8 4 20zM84 52l12-8-4 20z" fill="#f3c9a0" ${S}/><circle cx="51" cy="62" r="29" fill="#f3c9a0" ${S}/><path d="M18 48h66" stroke="#f0b93a" stroke-width="11" stroke-linecap="round"/><circle cx="41" cy="62" r="4" fill="#1b2450"/><circle cx="61" cy="62" r="4" fill="#1b2450"/><path d="M36 74q15 14 30 0" fill="none" ${S}/>`},
  insomniaque:{n:"Insomniaque",c:"#c4d8f7",t:"Regarde sa carte à la fin de la nuit",d:`<circle cx="50" cy="56" r="34" fill="#f3c9a0" ${S}/><path d="M16 50Q20 12 58 14q26 4 26 34-34-14-68 2z" fill="#4560b8" ${S}/><path d="M80 34l16 14" ${S}/><circle cx="96" cy="50" r="5" fill="#fff" ${S}/><circle cx="38" cy="60" r="10" fill="#fff" ${S}/><circle cx="64" cy="60" r="10" fill="#fff" ${S}/><circle cx="38" cy="60" r="3.500" fill="#1b2450"/><circle cx="64" cy="60" r="3.500" fill="#1b2450"/><path d="M30 75q7 4 14 0M57 75q7 4 14 0" fill="none" stroke="#8d5bb5" stroke-width="3.500" stroke-linecap="round"/><path d="M44 82h13" ${S}/>`},
  villageois:{n:"Villageois",c:"#f2e3b8",t:"Dort bien, et mène l’enquête",d:`<path d="M12 46L50 14l38 32v48H12z" fill="#e79a5b" ${S}/><path d="M6 50L50 12l44 38" fill="none" stroke="#d9472b" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><path d="M42 94V70q8-10 16 0v24z" fill="#1b2450"/><path d="M22 58h14v14H22zM64 58h14v14H64z" fill="#f0b93a" ${S}/>`},
  epouvantail:{n:"Épouvantail",c:"#f7c9a8",t:"Gagne seul si le village l’élimine",d:`<path d="M50 60v38M14 74h72" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/><path d="M28 68h44l-6 26H34z" fill="#4560b8" ${S}/><circle cx="50" cy="44" r="22" fill="#f0d78a" ${S}/><path d="M18 34h64l-14-8L62 6H40l-8 20z" fill="#8a5a2b" ${S}/><path d="M38 42l7 7M45 42l-7 7M55 42l7 7M62 42l-7 7M40 58h20" fill="none" ${S}/><path d="M14 66v16M8 68v10M86 66v16M92 68v10" stroke="#e0a92c" stroke-width="4" stroke-linecap="round"/>`}
};
const art=k=>`<svg viewBox="0 0 102 104" aria-hidden="true">${R[k].d}</svg>`;
const card=(k,t)=>`<span class="rc" style="--c:${R[k].c}">${art(k)}<span><b>${R[k].n}</b><small>${t===undefined?R[k].t:t}</small></span></span>`;
/* une carte par joueur, et trois au centre que personne n'a */
function compose(n){
  const l=["loup","loup","voyante","pie","lutin","insomniaque","villageois","villageois","villageois","epouvantail","loup","villageois","villageois"].slice(0,n+3);
  if(!voice())l[l.indexOf("insomniaque")]="villageois";    /* sans voix, personne ne peut se réveiller en dernier */
  return l;
}
const seat=i=>i<P.length?P[i]:`la carte ${i-P.length+1} du centre`;
const swap=(a,b)=>{[now[a],now[b]]=[now[b],now[a]]};

/* ---------- Distribution ---------- */
function newGame(){
  run++;stop_();NG.shuffle(P);const n=P.length;pool=compose(n);mine=NG.shuffle(pool.slice());
  now=mine.slice();log=[];votes=[];plan=[];who=0;step="role";$("info").textContent="";handoff();
}
function handoff(){
  $("pav").innerHTML=NG.avatar(P[who]);$("pname").textContent=P[who];
  $("phow").textContent=step==="vote"?"Prends le téléphone et vote en secret.":voice()?"Prends le téléphone et découvre ton rôle. Personne ne regarde !":"Prends le téléphone : tu joues ta nuit en secret.";show("pass");
}
$("ready").onclick=()=>step==="vote"?vote():role();
function role(){
  $("rwho").innerHTML=`${NG.avatar(P[who])}${esc(P[who])}`;hold(false);$("act").classList.add("hide");$("rok").disabled=true;$("rok").textContent=voice()?"C’est retenu":"Et maintenant…";show("role");
}
function hold(on){
  const k=mine[who];$("tarot").innerHTML=on?card(k):'<span class="back1"><b>Maintiens le doigt pour voir ta carte</b></span>';
  if(on){if(!net||!net.g.mineDone)$("rok").disabled=false;NG.tap(10)}
}
$("tarot").onpointerdown=e=>{if(e.button)return;try{$("tarot").setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}hold(true)};
["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>$("tarot").addEventListener(t,()=>hold(false)));
$("tarot").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)hold(true)}};$("tarot").onkeyup=()=>hold(false);
$("tarot").onclick=e=>{if(e.detail===0&&!e.pointerType)hold(!$("tarot").querySelector(".rc"))};
["role","night"].forEach(s=>{$(s).oncontextmenu=e=>e.preventDefault()});
let acting=false;
$("rok").onclick=()=>{
  hold(false);if(net)return net.g.phase==="night"&&step2();
  if(!voice()&&!acting){acting=true;$("tarot").parentNode.classList.add("hide");$("act").classList.remove("hide");$("rok").textContent="C’est fait";$("rok").disabled=true;power($("act"),mine[who],who,()=>{$("rok").disabled=false});return}
  acting=false;$("tarot").parentNode.classList.remove("hide");
  if(++who<P.length)handoff();else if(voice())dusk();else{plan.sort((a,b)=>a.o-b.o).forEach(f=>f.f());day()}
};

/* ---------- Pouvoirs : le même écran dans les deux modes ----------
   me : place du joueur éveillé, ou -1 si la carte dort au centre (l'écran s'affiche quand même, personne ne le voit).
   done() quand l'action est finie. En mode « de main en main », les échanges attendent la fin du tour de table. */
const later=(o,f)=>{if(voice())f();else plan.push({o,f})};
const people=(me,skip)=>`<div class="ppl">${P.map((p,i)=>i===me||i===skip?"":`<button type="button" data-i="${i}" aria-pressed="false">${face(p,i)}${esc(p)}</button>`).join("")}</div>`;
const centre=()=>`<div class="ctr">${[0,1,2].map(i=>`<button type="button" data-i="${P.length+i}" aria-pressed="false">Centre ${i+1}</button>`).join("")}</div>`;
const seen=(l,t)=>`<p>${t}</p><div class="seen">${l.map(([k,s])=>card(k,esc(s))).join("")}</div>`;
function choose(el,n,html,cb){
  const got=[];el.innerHTML=html;
  el.onclick=e=>{
    const b=e.target.closest("button[data-i]");if(!b)return;const i=+b.dataset.i;NG.tap(8);
    if(got.includes(i)){got.splice(got.indexOf(i),1);b.setAttribute("aria-pressed","false");return}
    got.push(i);b.setAttribute("aria-pressed","true");if(got.length>=n(got)){el.onclick=null;cb(got)}
  };
}
function power(el,k,me,done){
  const real=me>=0,note=t=>{if(real)log.push(t)},name=real?P[me]:"";el.onclick=null;
  if(k==="loup"){
    const w=P.filter((_,i)=>mine[i]==="loup");
    if(w.length!==1){el.innerHTML=`<p>${w.length?"La meute de cette nuit :":"Aucun loup parmi les joueurs."}</p><div class="cast">${w.map(p=>`<span>${NG.avatar(p)}${esc(p)}</span>`).join("")}</div>`;if(w.length&&me===mine.indexOf("loup"))note(`${w.map(p=>p).join(", ").replace(/, ([^,]*)$/," et $1")} se sont reconnus entre loups.`);return done()}
    choose(el,()=>1,`<p>${esc(w[0])}, tu es le seul loup. Regarde une carte du centre.</p>${centre()}`,([c])=>{el.innerHTML=seen([[mine[c],seat(c).replace("la ","")]],"Personne n’a ce rôle :");note(`${name}, loup solitaire, a vu ${seat(c)} : ${R[mine[c]].n}.`);done()});
  }else if(k==="voyante"){
    choose(el,g=>g[0]>=P.length?2:1,`<p>Regarde la carte d’un joueur…</p>${people(me)}<p>… ou deux cartes du centre</p>${centre()}`,g=>{
      if(g[0]>=P.length&&g[1]<P.length)g=[g[1]];el.innerHTML=seen(g.map(c=>[mine[c],c<P.length?P[c]:seat(c).replace("la ","")]),"Tu as vu :");note(`${name}, voyante, a vu ${g.map(c=>`${c<P.length?"la carte de "+P[c]:seat(c)} : ${R[mine[c]].n}`).join(", ")}.`);done()});
  }else if(k==="pie"){
    choose(el,()=>1,`<p>Avec qui échanges-tu ta carte ?</p>${people(me)}`,([c])=>{const v=mine[c];if(real)later(1,()=>swap(me,c));el.innerHTML=seen([[v,`volé à ${P[c]}`]],"Ta nouvelle carte :");note(`${name}, pie voleuse, a pris la carte de ${P[c]} : ${R[v].n}.`);done()});
  }else if(k==="lutin"){
    choose(el,()=>2,`<p>Choisis deux joueurs : leurs cartes vont s’échanger.</p>${people(me)}`,([a,b])=>{if(real)later(2,()=>swap(a,b));el.innerHTML=`<p>Échange fait, sans rien voir : ${esc(P[a])} et ${esc(P[b])}.</p>`;note(`${name}, lutin farceur, a échangé les cartes de ${P[a]} et ${P[b]}.`);done()});
  }else if(k==="insomniaque"&&voice()){
    if(!real){el.innerHTML=seen([["villageois",""]],"Ta carte, à la fin de la nuit :");return done()}
    el.innerHTML=seen([[now[me],now[me]==="insomniaque"?"rien n’a changé":"on t’a échangé !"]],"Ta carte, à la fin de la nuit :");note(`${name}, insomniaque, s’est vu ${R[now[me]].n} au petit matin.`);done();
  }else{
    /* sans pouvoir : un geste quand même, pour que personne ne remarque la différence */
    choose(el,()=>1,`<p>${k==="epouvantail"?"Tu gagnes si on t’élimine. De qui vas-tu te méfier tout haut ?":"Tu dors. De qui te méfies-tu d’instinct ?"}</p>${people(me)}`,([c])=>{el.innerHTML=`<p>Garde ${esc(P[c])} à l’œil…</p>`;done()});
  }
}

/* ---------- La nuit, menée par la voix ---------- */
const NIGHT=[["loup","Les loups"],["voyante","La voyante"],["pie","La pie voleuse"],["lutin","Le lutin farceur"],["insomniaque","L’insomniaque"]];
const DO={loup:"cherchez-vous du regard. Un loup seul peut regarder une carte du centre.",voyante:"regarde la carte d’un joueur, ou deux cartes du centre.",pie:"échange ta carte avec celle d’un joueur, et regarde-la.",lutin:"échange les cartes de deux autres joueurs.",insomniaque:"regarde ta carte."};
const list=()=>{const c={};pool.forEach(k=>c[k]=(c[k]||0)+1);return Object.keys(c)};
const castHtml=()=>{const c={};pool.forEach(k=>c[k]=(c[k]||0)+1);return '<button type="button" class="castb">Que font-ils ?</button>'+Object.keys(c).map(k=>`<span>${art(k)}${R[k].n}${c[k]>1?" × "+c[k]:""}</span>`).join("")};
document.addEventListener("click",e=>{if(e.target.closest(".castb"))aide.open("roles")});
function dusk(){$("cast").innerHTML=`<span class="cast">${castHtml()}</span><br>Trois de ces cartes dorment au centre, personne ne les a.`;show("dusk")}
/* la voix, ou à défaut un simple délai ; la promesse aboutit toujours */
function speak(t,min){
  $("voice").textContent=t;
  return new Promise(r=>{
    let done=false;const ok=()=>{if(!done){done=true;r()}},t0=performance.now();
    timers.push(setTimeout(ok,Math.max(min||0,t.length*110+2500)));if(!talk)return;
    try{
      const u=new SpeechSynthesisUtterance(t),v=speechSynthesis.getVoices().find(x=>/^fr/i.test(x.lang));u.lang="fr-FR";if(v)u.voice=v;u.rate=.92;
      u.onend=()=>timers.push(setTimeout(ok,Math.max(0,(min||0)-(performance.now()-t0))));speechSynthesis.speak(u);
    }catch(e){/* pas de voix : le texte reste affiché */}
  });
}
const pause=ms=>new Promise(r=>timers.push(setTimeout(r,ms)));
function stop_(){timers.forEach(clearTimeout);timers=[];if(talk)speechSynthesis.cancel();NG.keepAwake(false)}
$("sleep").onclick=async()=>{
  const id=++run,sec=NG.opt("nuit.sec",10);NG.keepAwake(true);$("nact").innerHTML="";$("nbar").style.visibility="hidden";show("night");
  await speak("La nuit tombe sur le village. Fermez tous les yeux.");if(id!==run)return;await pause(1800);
  for(const [k,n] of NIGHT){
    if(!pool.includes(k))continue;if(id!==run)return;
    const many=k==="loup";await speak(`${n}, ${many?"ouvrez":"ouvre"} les yeux, et ${DO[k]}`);if(id!==run)return;
    const me=mine.slice(0,P.length).indexOf(k),b=$("nbar").firstChild;$("nact").classList.remove("hide");power($("nact"),k,me,()=>{});
    $("nbar").style.visibility="";const t0=performance.now(),iv=setInterval(()=>{b.style.transform=`scaleX(${Math.max(0,1-(performance.now()-t0)/sec/1000)})`},100);
    await pause(sec*1000);clearInterval(iv);if(id!==run)return;
    /* la même durée que le rôle soit en jeu ou non : le temps qui passe ne trahit personne */
    $("nact").onclick=null;$("nact").innerHTML="";$("nbar").style.visibility="hidden";
    await speak(`${n}, ${many?"fermez":"ferme"} les yeux.`,1200);if(id!==run)return;await pause(1500);
  }
  if(id!==run)return;NG.beep(660,.3);await speak("Le jour se lève. Ouvrez tous les yeux !");if(id===run)day();
};
$("nstop").onclick=()=>{run++;stop_();show("dusk");log=[];now=mine.slice()};

/* ---------- Le jour ---------- */
let left=0,iv=0;
function day(){
  stop_();$("dhold").classList.add("hide");step="vote";$("dhow").textContent=`Qui est un loup ? Des cartes ont pu changer de main cette nuit, la tienne aussi. ${P[Math.floor(Math.random()*P.length)]} parle en premier.`;$("dcast").innerHTML=castHtml();
  clock(NG.opt("nuit.min",5)*60000);show("day");
}
function clock(ms){
  const end=performance.now()+ms;clearInterval(iv);NG.keepAwake(true);
  const tick=()=>{left=Math.max(0,Math.ceil((end-performance.now())/1000));NG.text($("clock"),NG.mmss(left));$("clock").classList.toggle("hurry",left<=30);if(!left){clearInterval(iv);NG.signal("C’est l’heure du vote !")}};
  tick();iv=setInterval(tick,250);
}
$("tovote").onclick=()=>{if(net)return room.send({t:"ready",p:"day"});clearInterval(iv);NG.keepAwake(false);who=0;votes=[];handoff()};
function vote(){
  let pick=-1;$("vq").textContent=net?"Qui est un loup ?":`${P[who]}, qui est un loup ?`;$("folk").innerHTML=people(who);$("vok").disabled=true;show("vote");
  $("folk").onclick=e=>{const b=e.target.closest("button");if(!b)return;pick=+b.dataset.i;NG.tap(8);$("folk").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));$("vok").disabled=false};
  $("vok").onclick=()=>{NG.tap(12);if(net)return room.send({t:"vote",i:pick});votes.push(pick);if(++who<P.length)handoff();else verdict()};
}
/* le plus de voix : éliminé, tous les ex æquo aussi ; si personne n'a plus d'une voix, personne ne l'est */
function verdict(){
  const c=P.map((_,i)=>votes.filter(v=>v===i).length),m=Math.max(...c),out=m>1?P.map((_,i)=>i).filter(i=>c[i]===m):[];
  const wolf=P.map((_,i)=>i).filter(i=>now[i]==="loup"),dead=out.some(i=>now[i]==="loup"),scare=out.filter(i=>now[i]==="epouvantail");
  const vill=dead||(!wolf.length&&!out.length),win=i=>scare.length&&scare.includes(i)||(now[i]==="loup"?!dead&&!scare.length:now[i]!=="epouvantail"&&vill);
  const names=l=>l.map(i=>P[i]).join(", ").replace(/, ([^,]*)$/," et $1"),s=NG.session("nuit");
  /* en salon, une seule sauvegarde par partie, sur le téléphone qui l'a créée */
  if(!net||room.once(net.gid))P.forEach((p,i)=>s.add(p,{d:1,v:win(i)?1:0,loup:now[i]==="loup"?1:0,vloup:now[i]==="loup"&&win(i)?1:0,juste:now[votes[i]]==="loup"?1:0,votes:votes[i]===null?0:1}));
  $("etitle").textContent=scare.length&&!dead?"L’épouvantail vous a bien eus":vill?"Le village dort tranquille":wolf.length?"Les loups l’emportent":"Personne ne gagne";
  $("why").textContent=(out.length?`${names(out)} ${out.length>1?"sont éliminés":"est éliminé"}. `:"Personne n’est éliminé. ")+(wolf.length?`${wolf.length>1?"Les loups étaient":"Le loup était"} ${names(wolf)}.`:"Les loups dormaient au centre : il n’y en avait aucun parmi vous.");
  $("rank").innerHTML=P.map((p,i)=>i).sort((a,b)=>win(b)-win(a)).map(i=>`<div class="rw ${win(i)?"top":""} ${out.includes(i)?"gone":""}">${face(P[i],i)}<span class="n">${esc(P[i])}<small>${mine[i]===now[i]?R[now[i]].n:`${R[mine[i]].n}, devenu ${R[now[i]].n}`}${c[i]?`, ${c[i]} voix`:""}, ${votes[i]===null?"n’a pas voté":`a voté ${esc(P[votes[i]])}`}</small></span><span class="mini">${art(now[i])}</span></div>`).join("");
  $("tale").innerHTML=`<b>Ce qui s’est passé cette nuit</b>${log.map(t=>`<p>${esc(t)}</p>`).join("")}<p>Au centre : ${mine.slice(P.length).map(k=>R[k].n).join(", ")}.</p>`;
  show("end");NG.confetti(["#f0b93a","#f6ead0","#d9472b","#4560b8"]);
}
$("start").onclick=()=>{acting=false;$("tarot").parentNode.classList.remove("hide");newGame()};$("again").onclick=()=>net?room.send({t:"again"}):$("start").onclick();$("menu").onclick=()=>net?room.leave():show("setup");

/* ---------- Chacun son téléphone : toute la nuit se joue en même temps, sans fermer les yeux ----------
   Le serveur ne donne que la carte du joueur et ce que son pouvoir lui montre. */
let key="",stage="",chosen=null;
const place=i=>i<P.length?P[i]:`carte ${i-P.length+1} du centre`;
/* ce que le joueur a appris cette nuit */
function learned(g){
  const k=g.role,s=g.saw;
  if(k==="loup"&&g.pack.length>1)return `<p>La meute de cette nuit :</p><div class="cast">${g.pack.map(i=>`<span>${face(P[i],i)}${esc(P[i])}</span>`).join("")}</div>`;
  if(k==="lutin"&&s)return `<p>Tu as échangé les cartes ${esc(NG.de(P[s[0][0]]))} et ${esc(NG.de(P[s[1][0]]))}, sans les voir.</p>`;
  if(k==="insomniaque"&&s)return seen([[s[0][1],s[0][1]===k?"rien n’a changé":"on t’a échangé !"]],"Ta carte au petit matin :");
  if(k==="pie"&&s)return seen([[s[0][1],`volé à ${P[s[0][0]]}`]],"Ta nouvelle carte :");
  return s?seen(s.map(([i,c])=>[c,place(i)]),"Tu as vu :"):"";
}
/* la nuit : d'abord sa carte, puis un geste pour tout le monde, avec ou sans pouvoir */
function step2(){
  const g=net.g;
  if(stage==="card"){stage="act";nightAct();return}
  stage="done";$("rok").disabled=true;room.send({t:"ready",p:"night"});
}
function nightAct(){
  const g=net.g,k=g.role,el=$("act"),known=learned(g),me=net.me;
  $("tarot").parentNode.classList.add("hide");el.classList.remove("hide");el.onclick=null;$("rok").textContent="C’est fait";$("rok").disabled=true;
  if(known){el.innerHTML=known;$("rok").disabled=false;return}
  const go=p=>{chosen=p;room.send({t:"act",p})};
  if(k==="loup")choose(el,()=>1,`<p>Tu es le seul loup. Regarde une carte du centre.</p>${centre()}`,go);
  else if(k==="voyante")choose(el,l=>l[0]>=P.length?2:1,`<p>Regarde la carte d’un joueur…</p>${people(me)}<p>… ou deux cartes du centre</p>${centre()}`,l=>go(l[0]>=P.length&&l[1]<P.length?[l[1]]:l));
  else if(k==="pie")choose(el,()=>1,`<p>Avec qui échanges-tu ta carte ?</p>${people(me)}`,go);
  else if(k==="lutin")choose(el,()=>2,`<p>Choisis deux joueurs : leurs cartes vont s’échanger.</p>${people(me)}`,go);
  else choose(el,()=>1,`<p>${k==="epouvantail"?"Tu gagnes si on t’élimine. De qui vas-tu te méfier tout haut ?":k==="insomniaque"?"Tu verras ta carte au petit matin. De qui te méfies-tu d’instinct ?":"Tu dors. De qui te méfies-tu d’instinct ?"}</p>${people(me)}`,([c])=>{el.innerHTML=`<p>Garde ${esc(P[c])} à l’œil…</p>`;$("rok").disabled=false});
}
function story(g){
  const l=[],n=P.length,W=P.map((_,i)=>i).filter(i=>g.mine[i]==="loup");
  if(W.length>1)l.push(`${W.map(i=>P[i]).join(", ").replace(/, ([^,]*)$/," et $1")} se sont reconnus entre loups.`);
  ["loup","voyante","pie","lutin"].forEach(k=>{
    const i=g.mine.indexOf(k),m=i<n&&g.moves[i];if(!m)return;const saw=m.map(c=>`${c<n?`la carte ${NG.de(P[c])}`:seat(c)} : ${R[g.mine[c]].n}`).join(", ");
    l.push(k==="loup"?`${P[i]}, loup solitaire, a vu ${saw}.`:k==="voyante"?`${P[i]}, voyante, a vu ${saw}.`:k==="pie"?`${P[i]}, pie voleuse, a pris ${saw}.`:`${P[i]}, lutin farceur, a échangé les cartes ${NG.de(P[m[0]])} et ${NG.de(P[m[1]])}.`);
  });
  const i=g.mine.indexOf("insomniaque");if(i>=0&&i<n)l.push(`${P[i]}, insomniaque, s’est vu ${R[g.now[i]].n} au petit matin.`);
  return l;
}
const readyOf=g=>{const on=P.map((_,i)=>i).filter(i=>!g.away[i]);return `(${on.filter(i=>g.done[i]).length} sur ${on.length})`};
function onState(s){
  const g=s.g,me=s.me,k=[s.gid,g.phase].join(),fresh=k!==key;key=k;net=s;pool=g.pool;$("info").textContent="";
  $("role").classList.add("net");
  if(fresh){clearInterval(iv);peek(false)}
  if(g.phase==="night"){
    mine=[];mine[me]=g.role;who=me;
    if(g.mineDone){hold(false);$("wtitle").textContent="Tu te rendors";$("wnote").textContent="Le jour se lève quand tout le monde a fini sa nuit.";$("wcrew").innerHTML=`<div class="moonrise"></div><p class="nb">${g.count} sur ${g.of}</p>`;return show("wait")}
    if(fresh){stage="card";$("rwho").innerHTML=`${face(P[me],me)}${esc(P[me])}`;$("tarot").parentNode.classList.remove("hide");hold(false);$("act").classList.add("hide");$("rok").textContent="Et maintenant…";$("rok").disabled=true;show("role");NG.tap(40)}
    else if(stage==="act"&&chosen){if(g.saw){chosen=null;nightAct()}else room.send({t:"act",p:chosen})}   /* sans réponse : la connexion a coupé, on renvoie */
    else if(stage==="done")room.send({t:"ready",p:"night"});
  }else if(g.phase==="day"){
    if(fresh){
      $("dhow").textContent=`Qui est un loup ? Des cartes ont pu changer de main cette nuit, la tienne aussi. ${g.first===me?"Tu parles":`${P[g.first]} parle`} en premier.`;$("dcast").innerHTML=castHtml();
      $("dhold").classList.remove("hide");clock(g.left);NG.beep(660,.3);NG.tap(60);
    }
    $("tovote").disabled=g.done[me];$("tovote").textContent=g.done[me]?`On attend les autres ${readyOf(g)}`:"Prêt à voter";show("day");
  }else if(g.phase==="vote"){
    if(g.done[me]){$("wtitle").textContent="A voté !";$("wnote").textContent="Le verdict tombe dès que tout le monde a voté.";$("wcrew").innerHTML=NG.salonCrew(s,g.done,g.away);return show("wait")}
    if(fresh){who=me;vote();NG.tap(40)}
  }else{
    const boss=me===s.host;$("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;$("menu").textContent="Quitter";
    if(!fresh)return;
    if(g.stop){$("etitle").textContent="Il n’y a plus assez de joueurs";$("why").textContent="";$("rank").innerHTML=$("tale").innerHTML="";return show("end")}
    mine=g.mine;now=g.now;votes=g.votes;log=story(g);verdict();
  }
}
/* le jour, revoir sa carte et ce qu'on a appris, le temps d'un appui */
function peek(on){
  $("dhold").classList.toggle("held",on);$("day").classList.toggle("peek",on);$("clock").classList.toggle("hide",on);$("dmine").classList.toggle("hide",!on);if(!on){$("dmine").innerHTML="";return}
  const g=net.g;$("dmine").innerHTML=`<p>Ta carte du soir : ${R[g.role].n}</p>${learned(g)||`<div class="seen">${card(g.role)}</div>`}`;NG.tap(10);
}
$("dhold").onpointerdown=e=>{if(e.button)return;try{$("dhold").setPointerCapture(e.pointerId)}catch(x){/* pointeur déjà relâché */}peek(true)};
["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>$("dhold").addEventListener(t,()=>peek(false)));
$("dhold").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)peek(true)}};$("dhold").onkeyup=()=>peek(false);
$("dhold").onclick=e=>{if(e.detail===0&&!e.pointerType)peek(!$("dhold").classList.contains("held"))};$("day").oncontextmenu=e=>e.preventDefault();
room=NG.salon({
  game:"nuit",best:"salon",min:4,setup:$("setup"),show,players:P,onState,
  options:()=>({min:NG.opt("nuit.min",5)}),
  describe:o=>`Chacun joue sa nuit en secret, tous en même temps. Puis ${o.min} minutes de débat. 4 à 10 joueurs.`,
  onLeave(){net=null;key="";$("role").classList.remove("net");clearInterval(iv);peek(false);hold(false);NG.keepAwake(false);acting=false;$("dhold").classList.add("hide");$("tarot").parentNode.classList.remove("hide");$("again").disabled=$("tovote").disabled=false;$("again").textContent="Rejouer";$("menu").textContent="Changer les joueurs";$("tovote").textContent="Passer au vote"}
});
addEventListener("pagehide",stop_);if(talk)speechSynthesis.getVoices();
const aide=NG.panel({
  rules:{
    but:"Le village gagne si un loup est éliminé. Seule compte la carte que tu as à la fin.",
    pas:[
      ["Au départ","Chacun reçoit un rôle secret, et trois cartes restent au centre."],
      ["La nuit","Certains rôles agissent : regarder une carte, en échanger deux… Ta carte peut donc changer sans que tu le saches."],
      ["Le jour","Débattez, bluffez, accusez, puis votez tous en secret."]
    ],
    plus:[
      ["S’il n’y a aucun loup parmi vous","Le village gagne si personne n’est éliminé, c’est-à-dire si personne n’a plus d’une voix."],
      ["Un seul loup","Il regarde une carte du centre pendant la nuit."],
      ["L’épouvantail","À partir de 7 joueurs. Il gagne seul s’il est éliminé."],
      ["Chacun son téléphone","Pas besoin de fermer les yeux, tout le monde joue sa nuit en même temps sur son écran."]
    ]
  },
  /* la même liste pour tous, jamais « ton rôle » : un voisin peut voir l'écran */
  roles:{label:"Voir les 7 rôles",faces:["loup","voyante","pie","lutin"].map(art),tabs:[["Rôles",()=>[
    {note:"Il y a toujours trois cartes de plus que de joueurs : elles restent au centre."},
    ...Object.keys(R).map(k=>({a:art(k),c:R[k].c,n:R[k].n,t:R[k].t+".",tag:{loup:"2, ou 3 dès 8 joueurs",insomniaque:"sauf « De main en main »",epouvantail:"dès 7 joueurs"}[k]}))
  ]]]},
  options:[{id:"nuit.min",label:"Durée du débat",def:5,choices:[[3,"3 minutes"],[5,"5 minutes"],[8,"8 minutes"]]},{id:"nuit.sec",label:"Temps par rôle la nuit",def:10,choices:[[7,"7 secondes"],[10,"10 secondes"],[15,"15 secondes"]]}],
  onChange:()=>{if(room)room.sync()}
});
