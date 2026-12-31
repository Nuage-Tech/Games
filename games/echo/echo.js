/* Un seul écho : tout le monde aide l'explorateur, mais les indices identiques s'effacent. Le serveur arbitre (server/src/jeux/echo.js), cette page affiche. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let s=null,g=null,P=[],room=null,seen="",endAt=0,clock=0,beeped=0,auto=false,timers=[];
const face=i=>NG.avatar(P[i],s.solo?undefined:i),pl=(n,a)=>`${n} ${a}${Math.abs(n)>1?"s":""}`,later=(f,ms)=>timers.push(setTimeout(f,ms));
const send=m=>{NG.tap(10);room.send(Object.assign({r:g.r},m))};
const nb=t=>t.replace(/ ([:;!?»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");
/* N'écrit que ce qui change : un bouton remplacé pendant l'appui perdrait le toucher */
const put=(el,html)=>{html=nb(html);if(el.src_!==html){el.src_=html;el.innerHTML=html}};
const GEM='<svg class="gem" viewBox="0 0 22 26" aria-hidden="true"><path d="M11 1l9 8-4 15H6L2 9z" fill="#0d5a60"/><path d="M11 1l3 9-3 14-3-14z" fill="#8fe6df"/><path d="M2 9l6 1 3-9zM20 9l-6 1-3-9z" fill="#3fa9a8"/></svg>';
const HAND='<svg viewBox="-100 -130 200 235"><path fill="#8a2a12" d="M-34 92C-40 60-47 40-52 22C-58 6-78-6-88-18C-96-28-84-40-72-32C-60-25-50-14-42-8C-46-34-54-62-56-84C-57-98-39-101-35-87C-30-66-25-44-20-26C-20-52-22-82-19-106C-17-120 0-120 1-106C2-82 2-54 4-28C9-52 14-78 20-98C25-111 41-106 38-92C34-68 28-44 26-20C33-36 42-54 51-68C58-79 72-71 67-58C58-34 48-6 44 18C40 44 36 66 38 92Z"/></svg>';
/* Une entrée de grotte, plus sombre et plus profonde de niveau en niveau */
const CAVE=l=>`<svg class="cave" viewBox="0 0 110 84" aria-hidden="true"><path d="M3 82Q0 40 20 18 40-2 66 5q32 8 39 40 4 20 2 37z" fill="#a8743c"/>${[["#7a4722",0],["#4f2912",9],["#2a130a",18],["#0f0603",27]].slice(0,l+1).map(([c,d])=>`<path d="M${13+d} 82Q${10+d*.9} ${46+d*.6} ${27+d*.7} ${27+d*.7} 44 ${11+d*.9} ${64-d*.2} ${15+d*.8}q${24-d*.55} ${7-d*.1} ${30-d*.7} ${32-d*.4} 3 18 1 ${35-d*.45}z" fill="${c}"/>`).join("")}${l===1?'<circle cx="55" cy="62" r="13" fill="#ffb84d" opacity=".5"/><path d="M55 48q9 9 5 16-5 6-10 0-4-7 5-16z" fill="#ffd98a"/>':Array.from({length:l},(_,k)=>`<path d="M${47+k*9-(l-2)*4} ${74-k%2*6}l4-10 4 10-4 7z" fill="#8fe6df"/>`).join("")}</svg>`;
const LEVEL=[,["Près de l’entrée","Mot facile",2],["Au cœur de la grotte","Mot moyen",3],["Tout au fond","Mot difficile",4]];
document.querySelector(".ringbox").innerHTML=HAND;

/* ---------- Réception de l'état ---------- */
function onState(st){
  const id=[st.gid,st.g.phase,st.g.r,st.me].join(),fresh=id!==seen;s=st;g=s.g;P=s.players.map(p=>p.name);seen=id;
  if(fresh){timers.forEach(clearTimeout);timers=[];beeped=0;auto=false}
  endAt=Date.now()+g.left;clearInterval(clock);$("pause").classList.toggle("hide",!g.paused);
  document.querySelectorAll(".step").forEach(e=>put(e,`<span>Salle ${g.no+1} sur ${g.n}</span><span aria-label="${pl(g.sum,"cristal").replace("cristals","cristaux")}">${GEM}${g.sum}</span>`));
  if(g.word)document.querySelectorAll(".word").forEach(e=>{e.textContent=g.word;e.classList.toggle("long",g.word.length>9)});
  const me=s.me===g.who;
  ({pick,write:me?waiting:write,check:me?waiting:check,guess,show:reveal,end})[g.phase](fresh,me);
  tick();if(g.phase!=="end"&&!g.paused)clock=setInterval(tick,200);
}
function tick(){
  const i=$("info");if(!g||g.phase==="end"){i.textContent="";return}
  const ms=Math.max(0,endAt-Date.now()),n=Math.ceil(ms/1000),late=n<=10,me=s.me===g.who;
  if(g.phase==="show"){i.textContent="";nextLabel(n);return}
  if(g.left===null){i.textContent="";return}
  NG.text(i,n);i.classList.toggle("late",late);
  if(late&&n&&n<=5&&beeped!==n&&((g.phase==="guess"&&me)||(g.phase==="write"&&!me&&!g.mine))){beeped=n;NG.beep(420,.07)}
  /* temps presque écoulé : l'indice déjà tapé part tout seul */
  if(g.phase==="write"&&!me&&!g.mine&&!auto&&ms<900&&$("c0").value.trim()){auto=true;clue()}
}
const awayOf=i=>g.away[i]||s.players[i].off;
function crew(){return P.map((p,i)=>i===g.who||g.gone[i]?"":`<span class="${g.done[i]?"ok":awayOf(i)?"away":""}">${face(i)}<small>${esc(p)}</small><i>${g.done[i]?"Prêt":awayOf(i)?"Absent":"…"}</i></span>`).join("")}
function waiting(fresh,me){
  const w=g.phase==="write";
  put($("vtitle"),!me?"Indice envoyé":w?"Les autres cherchent un indice":"Ils comparent leurs indices");
  put($("vnote"),!me?`« ${g.mine.map(esc).join(" », « ")} ». Garde-le secret.`:w?"Tu es l’explorateur : ne regarde pas leurs écrans !":"Les indices identiques s’effacent. À toi de jouer juste après.");
  put($("vcrew"),crew());show("wait");
}

/* ---------- La galerie ---------- */
function pick(fresh,me){
  const who=esc(P[g.who]);
  put($("ptitle"),s.solo?`${who} est l’explorateur. Où vas-tu ?`:me?"C’est toi l’explorateur. Où vas-tu ?":`${who} choisit une galerie`);
  $("pskip").classList.toggle("hide",g.skip===null);if(g.skip!==null)put($("pskip"),`${esc(P[g.skip])} n’est plus là : on recommence cette salle.`);
  put($("caves"),[1,2,3].map(l=>`<button type="button" data-l="${l}" ${me?"":"disabled"}>${CAVE(l)}<span><b>${LEVEL[l][0]}</b><small>${LEVEL[l][1]}</small><em>${GEM}${LEVEL[l][2]} cristaux</em></span></button>`).join(""));
  put($("pnote"),me?"Une mauvaise réponse fait perdre 1 cristal.":`Tu vas aider ${who} à trouver un mot.`);
  if(fresh&&!s.fresh){NG.beep(me?523:392,.15);if(me)NG.tap(60)}
  show("pick");
}
$("caves").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled)send({t:"pick",l:+b.dataset.l})};

/* ---------- L'indice ---------- */
const NO={vide:"Écris un mot.",un:"Un seul mot, sans espace.",long:"18 lettres au maximum.",proche:"Trop proche du mot à deviner.",deux:"Tes deux indices doivent être différents."};
function write(fresh){
  if(g.mine){waiting(fresh,false);return}
  if(fresh){$("c0").value=$("c1").value="";$("werr").textContent="";$("c1").classList.toggle("hide",g.per<2);NG.fx(document.querySelector("#write .word"),[{transform:"scale(.6)",opacity:0},{transform:"none",opacity:1}],420)}
  put($("wfor"),`${esc(P[g.who])} doit deviner`);
  put($("wlabel"),g.per<2?"Ton indice, en un seul mot":"Tes deux indices, un mot chacun");
  $("c0").placeholder=g.per<2?"Un mot bien à toi":"Premier indice";$("c1").placeholder="Deuxième indice";
  $("other").classList.toggle("hide",!g.swaps);put($("other"),"Changer de mot");
  show("write");
}
const clue=()=>send({t:"clue",d:[$("c0").value,$("c1").value].slice(0,g.per)});
$("wform").onsubmit=e=>{e.preventDefault();if(g.per>1&&$("c0").value.trim()&&!$("c1").value.trim()&&document.activeElement===$("c0")){$("c1").focus();return}$("werr").textContent="";clue()};
$("other").onclick=()=>send({t:"other"});

/* ---------- La comparaison ---------- */
const stone=(c,k,tag)=>`<${tag} class="clue ${c.cut?"cut":""} ${c.t.length>9?"long":""} ${c.t.length>12?"xlong":""}"${tag==="button"?` type="button" data-k="${k}" aria-pressed="${c.cut}" ${c.fix?"disabled":""}`:""}><span>${esc(c.t)}</span><small>${face(c.by)}${esc(P[c.by])}</small></${tag}>`;
function check(fresh){
  put($("knote"),(s.solo?`${esc(P[g.who])} ne regarde pas ! `:"")+"Même mot, ou même famille ? Touche un indice pour l’effacer.");
  put($("klist"),g.list.map((c,k)=>stone(c,k,"button")).join(""));
  const b=$("kok"),on=g.done[s.me],p=P.map((_,i)=>i).filter(i=>i!==g.who&&!awayOf(i));
  b.disabled=on;b.textContent=on?`On attend (${p.filter(i=>g.done[i]).length} sur ${p.length})`:"C’est bon";
  show("check");
  if(fresh&&!s.fresh){const cut=[...$("klist").querySelectorAll(".cut")];cut.forEach(e=>NG.fx(e,[{transform:"none",filter:"none"},{transform:"translateX(-7px) rotate(-2deg)"},{transform:"translateX(7px) rotate(2deg)"},{transform:"none"}],420));NG.beep(cut.length?180:523,.22);if(cut.length)NG.tap(50)}
}
$("klist").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled)send({t:"cut",k:+b.dataset.k,on:!g.list[+b.dataset.k].cut})};
$("kok").onclick=()=>send({t:"ok"});

/* ---------- La réponse ---------- */
function guess(fresh,me){
  const n=g.list.filter(c=>!c.cut).length,who=esc(P[g.who]);
  put($("gtitle"),me?(n?"Quel est le mot ?":"Aucun indice n’est resté…"):`${who} cherche « ${esc(g.word)} »`);
  put($("glist"),g.list.map((c,k)=>stone(c,k,"div")).join(""));
  put($("gcut"),me?(g.cuts?`${g.cuts>1?`${g.cuts} indices se sont effacés`:"1 indice s’est effacé"}. Une seule réponse possible.`:"Tous les indices sont là. Une seule réponse possible."):"Pas un mot, pas une grimace !");
  $("gform").classList.toggle("hide",!me);
  if(fresh){$("gin").value="";if(!s.fresh){[...$("glist").children].forEach((e,k)=>{NG.fx(e,[{transform:"scale(.3)",opacity:0},{transform:"scale(1.08)",opacity:1,offset:.7},{transform:"none"}],380+k*130)});NG.beep(me?659:440,.2);if(me)NG.tap(60)}}
  show("guess");
}
$("gform").onsubmit=e=>{e.preventDefault();const d=$("gin").value.trim();if(d)send({t:"said",d});else $("gin").focus()};
$("gpass").onclick=()=>send({t:"pass"});

/* ---------- Le résultat ---------- */
const count=()=>{const on=P.map((_,i)=>i).filter(i=>!awayOf(i));return `${on.filter(i=>g.done[i]).length} sur ${on.length}`};
function nextLabel(n){const b=$("snext"),me=g.done[s.me];b.disabled=me;NG.text(b,me?`On attend (${count()})`:`${g.no===g.n-1?"Voir le résultat":"Salle suivante"}${s.solo?"":` (${n})`}`)}
let told="";
function reveal(fresh,me){
  const who=me?"Tu as":esc(P[g.who])+" a",key=seen+g.win,news=told!==key;told=key;
  put($("sverd"),g.win==="oui"?`${who} trouvé !`:g.win==="non"?"Raté…":`${who} passé`);
  $("sbox").classList.toggle("no",g.win==="non");
  put($("sgain"),g.gain>0?`${GEM}+${g.gain} cristaux`:g.gain<0?"1 cristal perdu":g.win==="non"?"Aucun cristal à perdre":"Aucun cristal gagné");
  put($("snote"),g.said&&g.win==="non"?`Réponse donnée : « ${esc(g.said)} »`:g.by!==null?`« ${esc(g.said)} », ${s.solo?"accepté":`accepté par ${esc(P[g.by])}`}`:"");
  put($("slist"),g.list.map((c,k)=>stone(c,k,"div")).join(""));
  $("syes").classList.toggle("hide",me||g.win!=="non");
  show("show");
  if(!news||s.fresh)return;
  NG.fx(document.querySelector("#show .word"),[{transform:"scale(.3)",opacity:0},{transform:"scale(1.12)",opacity:1,offset:.7},{transform:"none"}],480);
  if(g.win==="oui"){NG.beep(659,.12);later(()=>NG.beep(880,.22),120);NG.tap(30)}else NG.beep(196,.35);
}
$("syes").onclick=()=>send({t:"yes"});$("snext").onclick=()=>send({t:"next"});

/* ---------- Fin ---------- */
const RANK=[[3,"Vos noms seront peints sur la paroi"],[2.2,"Une équipe à l’unisson"],[1.4,"De bons explorateurs"],[.7,"La lampe a tenu jusqu’au bout"],[-1,"La grotte garde ses secrets"]];
function end(fresh){
  const boss=s.me===s.host;$("again").textContent=boss?"Rejouer":`On attend ${P[s.host]}`;$("again").disabled=!boss;
  if(!fresh)return;
  const log=g.log,ok=log.filter(x=>x.win==="oui").length,full=log.length===g.n,best=NG.store.get("echo.record",{}),old=best[g.n]||0,rec=full&&g.sum>old;
  if(rec){best[g.n]=g.sum;NG.store.set("echo.record",best)}
  put($("etitle"),full?RANK.find(r=>g.sum/g.n>=r[0])[1]:"L’expédition s’arrête là");
  put($("ehaul"),`${GEM}${g.sum}`);$("ehaul").setAttribute("aria-label",`${g.sum} cristaux`);
  put($("enote"),`${pl(ok,"mot")} trouvé${ok>1?"s":""} sur ${log.length}. ${rec&&old?`Nouveau record en ${g.n} salles !`:rec?"Premier record à battre.":old?`Record en ${g.n} salles : ${old}.`:""}`);
  put($("efound"),log.map(x=>`<span class="${x.win==="oui"?"":"ko"}">${esc(x.w)}${x.win==="oui"?` ${GEM}${LEVEL[x.l][2]}`:""}</span>`).join(""));
  put($("erank"),P.map((p,i)=>{const t=g.st[i];return `<div class="rw ${i===s.me?"me":""} ${g.gone[i]?"out":""}">${face(i)}<span class="n">${esc(p)}<small>${g.gone[i]?"a quitté la partie":`${t.tours?`${t.ok} sur ${t.tours} comme explorateur, `:""}${pl(t.brou,"indice")} effacé${t.brou>1?"s":""}`}</small></span></div>`}).join(""));
  show("end");
  if(!s.fresh&&g.sum/g.n>=1.4)NG.confetti(["#8fe6df","#3fa9a8","#0d5a60","#f6e2bf"],40,c=>`<svg width="16" height="20" viewBox="0 0 22 26"><path d="M11 1l9 8-4 15H6L2 9z" fill="${c}"/></svg>`);
  if(room.once(s.gid)){const l=NG.session("echo");P.forEach((p,i)=>{const t=g.st[i];l.add(p,{m:1,mots:ok,salles:log.length,"^cristaux":g.sum,ok:t.ok,ko:t.tours-t.ok,ind:t.ind,seuls:t.seuls})});l.end()}
}
$("again").onclick=()=>room.send({t:"again"});$("menu").onclick=()=>room.leave();

/* ---------- Salon ---------- */
const TIME={6:9,10:15,14:21};
room=NG.solo({
  min:3,max:8,hush:()=>{clearInterval(clock);$("info").textContent=""},
  /* le téléphone passe à chacun pour son indice, puis à tous sauf l'explorateur, puis à l'explorateur */
  turn(j,{names}){
    const who=names[j.who],rest=names.map((_,i)=>i).filter(i=>i!==j.who);
    if(j.phase==="pick")return {i:j.who};
    if(j.phase==="write"){const i=rest.map((_,k)=>(j.who+1+k)%j.n).find(i=>!j.clues[i]);return {i,key:`e${j.no}-${i}`,say:`Prends le téléphone. Tu vas aider ${who} à deviner un mot.`}}
    if(j.phase==="check")return {all:rest,key:`c${j.no}`,who:`Tous, sauf ${who}`,say:"Regardez ensemble si des indices se ressemblent.",go:"On compare"};
    return j.phase==="guess"?{i:j.who,key:`g${j.no}`,say:"Les indices sont prêts. À toi de deviner !"}:{};
  },
  salon:{best:"salon",one:"On se passe le téléphone pour écrire les indices.",
  game:"echo",min:3,setup:$("setup"),show,options:()=>({n:NG.opt("echo.n",10),x:NG.opt("echo.x",1)}),
  describe:o=>`${o.n} salles, environ ${TIME[o.n]} minutes${o.x>1?", temps doublé":""}. 3 à 8 joueurs. Réglages : bouton « ? ».`,
  onState,onReply:m=>{if(m.t==="dit"&&g&&m.r===g.r){$("werr").textContent=NO[m.why];if(m.why!=="deux"&&!$("c0").value.trim())$("c0").focus()}},
  onLeave:()=>{timers.forEach(clearTimeout);clearInterval(clock);s=g=null;seen=told="";$("info").textContent="";$("pause").classList.add("hide")}}
});
NG.panel({
  rules:{
    but:"Vous jouez tous ensemble : rapportez le plus de cristaux possible.",
    pas:[
      ["L’explorateur choisit","À chaque salle, un explorateur doit deviner un mot que les autres voient. Il choisit sa galerie : un mot facile rapporte 2 cristaux, un moyen 3, un difficile 4."],
      ["Les autres écrivent","En secret, un indice d’un seul mot, sans rien se dire. À trois joueurs, chacun en écrit deux."],
      ["Attention à l’écho","Si deux indices sont identiques, ils s’effacent tous les deux."],
      ["L’explorateur répond","Il lit ce qui reste et donne une seule réponse. Une erreur coûte 1 cristal. Passer ne coûte rien."]
    ],
    plus:[
      ["Quels indices effacer ?","Le jeu repère les mêmes mots, et vous effacez vous-mêmes ceux de la même famille (roi et reine), les mots inventés et les traductions."],
      ["Avec un seul téléphone","Il passe de main en main pour les indices, puis revient à l’explorateur. Il n’y a pas de limite de temps."]
    ]
  },
  options:[{id:"echo.n",label:"Salles",def:10,choices:[[6,"6, partie courte"],[10,"10, normale"],[14,"14, longue"]]},{id:"echo.x",label:"Temps",def:1,choices:[[1,"Normal"],[2,"Doublé"]]}],
  onChange:()=>{if(room)room.sync()}
});
