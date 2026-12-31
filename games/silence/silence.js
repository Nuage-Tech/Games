/* Silence radio : jeu coopératif, poser ses nombres dans l'ordre sans se parler. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","pass","see","calm","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));$("arena").classList.toggle("hide",id!=="arena")};
const COLORS=["#5ee0ff","#ff8fd2","#ffd166","#8cf59b","#c3a6ff"],LEVELS=6;
let P=[],hand=[],level=1,lives=3,who=0,last=0,busy=false,stats={},played=0,timers=[];
const START=()=>NG.opt("silence.vies",3);
NG.playerSetup({players:P,min:2,max:5});

/* nombres par joueur : la difficulté monte plus vite quand on est peu */
const count=()=>P.length<4?[1,2,3,3,4,4][level-1]:[1,1,2,2,3,3][level-1];
const heart=on=>`<svg viewBox="0 0 24 24" class="${on?"on":""}" aria-hidden="true"><path d="M12 21C3 14.500 2 10 2 7.500A5.300 5.300 0 0112 5a5.300 5.300 0 0110 2.500C22 10 21 14.500 12 21z"/></svg>`;
const hearts=()=>`<span role="img" aria-label="${lives} vie${lives>1?"s":""}">${Array.from({length:Math.max(START()+1,lives)},(_,i)=>i<lives||i<START()?heart(i<lives):"").join("")}</span>`;

function deal(){
  const n=count(),all=NG.shuffle(Array.from({length:100},(_,i)=>i+1));
  hand=P.map((_,i)=>all.slice(i*n,(i+1)*n).sort((a,b)=>a-b));who=0;last=0;played=0;
  $("info").textContent=`Niveau ${level}/${LEVELS}`;handoff();
}
function handoff(){
  $("pav").innerHTML=NG.avatar(P[who]);$("pname").textContent=P[who];
  $("phow").textContent=count()>1?`Prends le téléphone et retiens tes ${count()} nombres. Les autres ne regardent pas !`:"Prends le téléphone et retiens ton nombre. Les autres ne regardent pas !";show("pass");
}
$("ready").onclick=()=>{
  $("who").innerHTML=`${NG.avatar(P[who])}<b>${esc(P[who])}</b>`;$("nums").innerHTML="";$("seen").disabled=true;
  $("see").style.setProperty("--c",COLORS[who]);show("see");
};
/* les nombres ne s'affichent que pendant l'appui, au-dessus du doigt */
function reveal(on){
  $("hold").classList.toggle("held",on);$("nums").innerHTML=on?hand[who].map(v=>`<b>${v}</b>`).join(""):"";
  if(on){$("seen").disabled=false;NG.tap(10)}
}
$("hold").onpointerdown=e=>{if(e.button)return;$("hold").setPointerCapture(e.pointerId);reveal(true)};
["pointerup","pointercancel","lostpointercapture","blur"].forEach(t=>$("hold").addEventListener(t,()=>reveal(false)));
$("hold").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)reveal(true)}};
$("hold").onkeyup=()=>reveal(false);
$("hold").onclick=e=>{if(e.detail===0&&!e.pointerType)reveal(!$("hold").classList.contains("held"))};
$("see").oncontextmenu=e=>e.preventDefault();
$("seen").onclick=()=>{reveal(false);if(++who<P.length)handoff();else calm()};
function calm(){
  $("ct").textContent=level===1?"Plus un mot":`Niveau ${level}`;
  $("cp").textContent="Posez le téléphone au centre. Quand tu sens que ton nombre est le plus petit encore en jeu, touche ta couleur.";
  $("clives").innerHTML=hearts();$("cn").textContent=`${P.length*count()} nombres à poser, de 1 à 100. Ni parole, ni geste, ni grimace.`;show("calm");
}

/* ---------- Au centre de la table ---------- */
$("go").onclick=()=>{
  show("arena");NG.keepAwake(true);busy=true;last=0;
  $("zones").className="n"+P.length;
  $("zones").innerHTML=P.map((p,i)=>`<button type="button" class="zone z${i}" data-i="${i}" style="--c:${COLORS[i]}"><span class="in">${NG.avatar(p)}<b>${esc(p)}</b><span class="dots"></span></span></button>`).join("");
  $("lives").innerHTML=hearts();$("lv").textContent=`Niveau ${level}`;dots();
  let n=3;const step=()=>{$("last").textContent=n||"";if(!n){busy=false;$("last").innerHTML='<small>Silence</small>';NG.beep(220,.5);return}n--;timers.push(setTimeout(step,900))};step();
};
function dots(){hand.forEach((h,i)=>{const z=$("zones").children[i];z.querySelector(".dots").innerHTML=h.map(()=>"<i></i>").join("");z.classList.toggle("done",!h.length);z.setAttribute("aria-label",`${P[i]}, ${h.length} nombre${h.length>1?"s":""} à poser`)})}
$("zones").addEventListener("pointerdown",e=>{e.preventDefault();const z=e.target.closest(".zone");if(z)play(+z.dataset.i,z)});
$("zones").addEventListener("click",e=>{if(e.detail)return;const z=e.target.closest(".zone");if(z)play(+z.dataset.i,z)});
function play(i,z){
  if(busy||!hand[i].length)return;
  const v=hand[i].shift(),late=[];played++;
  /* un nombre plus petit était encore en main : il est montré, retiré, et l'équipe perd une vie */
  hand.forEach((h,k)=>{while(h.length&&h[0]<v)late.push([k,h.shift()])});
  last=v;$("last").innerHTML=`<b style="color:${COLORS[i]}">${v}</b>`;NG.fx($("last").firstChild,[{transform:"scale(1.6)",opacity:0},{transform:"none",opacity:1}],320);
  const r=document.createElement("i");r.className="wave";r.style.color=COLORS[i];$("arena").appendChild(r);setTimeout(()=>r.remove(),1000);
  dots();
  if(late.length){
    lives--;busy=true;$("arena").classList.add("oops");NG.beep(130,.5);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate([100,60,200]);
    stats[P[i]]=NG.tally(stats[P[i]],{presse:1});
    $("last").insertAdjacentHTML("beforeend",`<small>Trop tôt ! Il restait ${late.map(([k,n])=>`<em style="color:${COLORS[k]}">${n}</em>`).join(" ")}</small>`);
    $("lives").innerHTML=hearts();
    timers.push(setTimeout(()=>{$("arena").classList.remove("oops");busy=false;if(!lives)finish(false);else check()},2800));
  }else{stats[P[i]]=NG.tally(stats[P[i]],{poses:1});NG.tap(15);NG.beep(260+v*5,.25);check()}
}
function check(){
  if(hand.some(h=>h.length))return;
  busy=true;timers.push(setTimeout(()=>{
    if(level>=LEVELS)return finish(true);
    level++;const bonus=level===3||level===5;if(bonus)lives++;
    leave();NG.confetti(COLORS,26);
    $("ct").textContent="Niveau réussi";$("cp").textContent=bonus?"Vous gagnez une vie. Respirez, ça se corse.":"Pas un mot de trop. Respirez, ça se corse.";
    $("clives").innerHTML=hearts();$("cn").textContent=`Prochain niveau : ${count()} nombre${count()>1?"s":""} chacun.`;
    $("go").classList.add("hide");$("deal").classList.remove("hide");show("calm");
  },1100));
}
/* bouton « Niveau suivant », à la place de « Faire silence » entre deux niveaux */
const deal2=document.createElement("button");deal2.id="deal";deal2.className="big-btn hide";deal2.textContent="Niveau suivant";$("go").after(deal2);
deal2.onclick=()=>{deal2.classList.add("hide");$("go").classList.remove("hide");deal()};
function finish(won){
  leave();const s=NG.session("silence"),old=NG.store.get("silence.record",0),n=won?LEVELS:level-1;
  P.forEach(p=>s.add(p,NG.tally({m:1,gagne:won?1:0,"^niveau":n},stats[p]||{})));if(n>old)NG.store.set("silence.record",n);
  $("etitle").textContent=won?"Vous lisez dans les pensées":n?"Le silence est rompu":"Trop de bruit dans vos têtes";
  $("rank").innerHTML=`<div class="moon"><b>${n}</b><span>niveau${n>1?"x":""} sur ${LEVELS}</span></div><p class="note">${n>old?"Nouveau record !":"Record : "+Math.max(old,n)+" sur "+LEVELS}</p>`;
  $("info").textContent="";show("end");if(won)NG.confetti(COLORS);
}
function leave(){timers.forEach(clearTimeout);timers=[];busy=true;NG.keepAwake(false);$("arena").classList.remove("oops")}
function newGame(){level=1;lives=START();stats={};deal2.classList.add("hide");$("go").classList.remove("hide");deal()}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.quit($("quit"),()=>{leave();$("info").textContent="";show("setup")});
["contextmenu","gesturestart"].forEach(t=>$("arena").addEventListener(t,e=>e.preventDefault()));
NG.panel({
  rules:{
    but:"Vous jouez tous ensemble : posez tous les nombres dans l’ordre croissant, sans parler ni faire de signe.",
    pas:[
      ["","Chacun retient en secret un ou plusieurs nombres de 1 à 100."],
      ["","Quand tu penses avoir le plus petit nombre encore en jeu, touche ta couleur : ton plus petit nombre est posé."],
      ["","Si quelqu’un en avait un plus petit, l’équipe perd une vie."]
    ],
    plus:[
      ["Les niveaux","Six niveaux à franchir, une vie gagnée après les niveaux 2 et 4."]
    ]
  },
  options:[{id:"silence.vies",label:"Vies au départ",def:3,choices:[[2,"2 vies"],[3,"3 vies"],[5,"5 vies"]]}]
});
