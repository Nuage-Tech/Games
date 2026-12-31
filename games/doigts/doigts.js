/* Doigts emmêlés : un Twister pour les doigts. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));$("arena").classList.toggle("hide",id!=="arena")};
let P=[],wins=[0,0],dots=[],phase="",raf=0,prev=0,time=0,W=0,H=0,R=46,stats={},timers=[],record=0,grace=0;
/* dots : {o: joueur, x, y, tx, ty: cible, id: doigt posé (null = libre), fx, fy: position du doigt, off: temps passé hors du rond} */
const GOAL=()=>NG.opt("doigts.goal",3),TOUCH=navigator.maxTouchPoints||0;
/* doigts par joueur : deux d'ordinaire ; un seul si l'écran n'en reconnaît pas quatre */
const fingers=()=>Math.max(1,Math.min(NG.opt("doigts.n",2),TOUCH>1?Math.floor(TOUCH/2):2));
NG.playerSetup({players:P,min:2,max:2,duo:true});
const mode=NG.modes($("mode"),{id:"doigts.mode",def:"duel",choices:[
  ["duel","Duel","Le premier qui lâche un rond perd la manche."],
  ["coop","Ensemble","Tenez tous les deux le plus longtemps possible."]
]});
const coop=()=>mode.value()==="coop";
if(TOUCH<2){$("warn").textContent="Ce jeu a besoin d’un écran tactile qui reconnaît plusieurs doigts. Essaie sur un téléphone ou une tablette.";$("warn").classList.remove("hide")}

const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
function stop(){cancelAnimationFrame(raf);timers.forEach(clearTimeout);timers=[]}
function msg(a,b,c){[0,1].forEach(k=>{const t=k?b:a;$("m"+k).innerHTML=t||"";$("m"+k).className="msg"+(k?" up":"")+(t?"":" none")+(c||"")})}
const who=k=>`<b class="t${k}">${esc(P[k])}</b>`;

/* ---------- Placement ---------- */
function measure(){W=$("arena").clientWidth;H=$("arena").clientHeight;R=Math.max(38,Math.min(56,Math.min(W,H)*.118))}
const pad=()=>({x:R+10,y:R+(H>W?106:14)});
function spot(o,free){
  /* chacun commence de son côté ; ensuite, les ronds vont partout */
  const p=pad();let best=null,score=-1;
  for(let i=0;i<24;i++){
    const x=p.x+Math.random()*(W-2*p.x-(free?0:54)),h=H-2*p.y,y=p.y+(free?Math.random()*h:(o?0:.62)*h+Math.random()*h*.38);
    const d=Math.min(...dots.map(q=>Math.hypot(q.tx-x,q.ty-y)),999);if(d>score){score=d;best=[x,y]}
    if(d>R*2.7)break;
  }
  return best;
}
function round(){
  stop();measure();phase="place";time=0;dots=[];
  for(let i=0;i<fingers();i++)[0,1].forEach(o=>{const d={o,id:null,off:0,tx:-999,ty:-999};const [x,y]=spot(o);Object.assign(d,{x,y,tx:x,ty:y});dots.push(d)});
  $("dots").innerHTML=dots.map(d=>`<div class="dot d${d.o}" style="width:${2*R}px;height:${2*R}px"><i></i></div>`).join("");
  dots.forEach((d,i)=>{d.el=$("dots").children[i]});
  const n=fingers(),t=n>1?`pose ${n} doigts sur tes ronds`:"pose un doigt sur ton rond";
  msg(`<span>${who(0)}, ${t}</span>`,`<span>${who(1)}, ${t}</span>`);pips();paint();
}
function pips(){
  if(coop())return;
  [0,1].forEach(k=>{$("m"+k).insertAdjacentHTML("beforeend",`<span class="pips t${k}">${Array.from({length:GOAL()},(_,i)=>`<i class="${i<wins[k]?"on":""}"></i>`).join("")}</span>`)});
}
function paint(){dots.forEach(d=>{d.el.style.transform=`translate(${d.x-R}px,${d.y-R}px)`;d.el.classList.toggle("held",d.id!==null);d.el.classList.toggle("far",d.off>0)})}

/* ---------- Doigts ---------- */
const A=$("arena");
const near=(x,y,max)=>dots.filter(d=>d.id===null).map(d=>[Math.hypot(d.x-x,d.y-y),d]).filter(a=>a[0]<max).sort((a,b)=>a[0]-b[0])[0];
A.addEventListener("pointerdown",e=>{
  if(e.target.closest(".quit"))return;e.preventDefault();
  if(phase!=="place"&&phase!=="go")return;
  const n=near(e.clientX,e.clientY,R*1.35);if(!n)return;
  const d=n[1];d.id=e.pointerId;d.fx=e.clientX;d.fy=e.clientY;d.off=0;NG.tap(12);NG.beep(d.o?520:390,.06);paint();
  if(phase==="place"&&dots.every(q=>q.id!==null))begin();
});
A.addEventListener("pointermove",e=>{const d=dots.find(q=>q.id===e.pointerId);if(d){d.fx=e.clientX;d.fy=e.clientY}});
A.addEventListener("pointerup",e=>release(e,false));
/* le système a repris la main (notification, trop de doigts…) : personne ne perd */
A.addEventListener("pointercancel",e=>release(e,true));
function release(e,cancel){
  const d=dots.find(q=>q.id===e.pointerId);if(!d)return;
  d.id=null;
  if(cancel&&(phase==="go"||phase==="count")){stop();phase="void";msg("Le téléphone a perdu vos doigts. On recommence !","Le téléphone a perdu vos doigts. On recommence !");later(round,1900);return}
  if(phase==="count"){stop();phase="place";timers=[];const t="Reposez vos doigts pour repartir";msg(t,t)}
  else if(phase==="go")lose(d);
  paint();
}
function begin(){
  phase="count";let n=3;
  const step=()=>{if(!n)return go();msg(`<em>${n}</em>`,`<em>${n}</em>`);NG.beep(500,.08);n--;later(step,650)};
  later(step,250);
}
function go(){phase="go";prev=performance.now();msg("","");dots.forEach(target);NG.beep(880,.15);raf=requestAnimationFrame(tick)}
function target(d){const [x,y]=spot(d.o,true);d.tx=x;d.ty=y}

/* ---------- Les ronds bougent, de plus en plus vite ---------- */
function tick(now){
  const dt=Math.min(.05,(now-prev)/1000);prev=now;time+=dt;
  const v=Math.min(170,34+time*4.2);
  dots.forEach(d=>{
    const dx=d.tx-d.x,dy=d.ty-d.y,l=Math.hypot(dx,dy);
    if(l<6)target(d);else{d.x+=dx/l*v*dt;d.y+=dy/l*v*dt}
  });
  /* deux ronds ne se chevauchent jamais : il faut la place d'un doigt entre les deux */
  for(let n=0;n<3;n++)dots.forEach((a,i)=>dots.slice(i+1).forEach(b=>{
    const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,m=R*2.45-l;
    if(m>0){a.x-=dx/l*m/2;a.y-=dy/l*m/2;b.x+=dx/l*m/2;b.y+=dy/l*m/2;if(Math.random()<.015)target(a)}
  }));
  const p=pad();dots.forEach(d=>{d.x=Math.max(p.x,Math.min(W-p.x,d.x));d.y=Math.max(p.y,Math.min(H-p.y,d.y))});
  /* un doigt distancé a une demi-seconde pour rattraper son rond */
  for(const d of dots){
    d.off=Math.hypot(d.fx-d.x,d.fy-d.y)>R*1.15?d.off+dt:0;
    if(d.off>.5){paint();return lose(d)}
  }
  if(coop())NG.text($("clock"),time.toFixed(1).replace(".",",")+" s");
  paint();raf=requestAnimationFrame(tick);
}
function lose(d){
  if(phase!=="go")return;stop();phase="won";d.el.classList.add("lost");
  NG.beep(170,.35);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate([90,50,160]);
  if(coop())return finishCoop(d);
  const w=1-d.o;wins[w]++;stats[P[w]]=NG.tally(stats[P[w]],{manches:1});
  [0,1].forEach(k=>stats[P[k]]=NG.tally(stats[P[k]],{"^tenu":Math.round(time*10)/10}));
  const t=`<span>${who(w)} gagne la manche</span><small>${esc(P[d.o])} a lâché après ${time.toFixed(1).replace(".",",")} s</small>`;
  msg(t,t);pips();later(()=>wins[w]>=GOAL()?finish(w):round(),2600);
}
function finish(w){
  leave();NG.saveGame("doigts",{[P[0]]:wins[0],[P[1]]:wins[1]},stats);
  $("etitle").textContent=`${P[w]} a des doigts en caoutchouc`;
  $("rank").innerHTML=[w,1-w].map(k=>`<div class="rw ${k===w?"top":""}">${NG.avatar(P[k])}<span class="n">${esc(P[k])}</span><span class="v">${wins[k]} manche${wins[k]>1?"s":""}</span></div>`).join("");
  show("end");NG.confetti(["#ff4b5c","#0a8f8f","#ffc72c","#1b1b3a"]);
}
function finishCoop(d){
  const s=Math.round(time*10)/10,old=NG.store.get("doigts.record",0),ses=NG.session("doigts"),t=n=>n.toFixed(1).replace(".",",")+" s";
  P.forEach(p=>ses.add(p,{ens:1,"^duo":s}));if(s>old)NG.store.set("doigts.record",s);
  msg(`<em>${t(s)}</em>`,`<em>${t(s)}</em>`);
  later(()=>{leave();$("etitle").textContent=s>old?"Nouveau record !":"Vous avez tenu…";
    $("rank").innerHTML=`<p class="time">${t(s)}</p><p class="note">${esc(P[d.o])} a lâché en premier. ${s>old?old?"Ancien record : "+t(old):"Premier record enregistré.":"Record à battre : "+t(old)}</p>`;
    show("end");if(s>old)NG.confetti(["#ff4b5c","#0a8f8f","#ffc72c","#1b1b3a"])},1700);
}
function leave(){stop();phase="";dots=[];NG.keepAwake(false)}
function newGame(){
  wins=[0,0];stats={};show("arena");NG.keepAwake(true);
  let c=$("clock");if(!c){c=document.createElement("div");c.id="clock";c.setAttribute("aria-hidden","true");$("arena").appendChild(c)}
  c.textContent="";round();
}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.quit($("quit"),()=>{leave();show("setup")});
["contextmenu","gesturestart","touchstart"].forEach(t=>A.addEventListener(t,e=>{if(!e.target.closest(".quit"))e.preventDefault()},{passive:false}));
addEventListener("resize",()=>{if(phase==="place"||phase==="count"||phase==="go")round()});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&(phase==="go"||phase==="count"))round()});
NG.panel({
  rules:{
    but:"Suivre les ronds de ta couleur sans jamais lever le doigt.",
    pas:[
      ["","Posez le téléphone à plat et chacun ses doigts sur les ronds de sa couleur."],
      ["","Les ronds se déplacent de plus en plus vite : suis-les sans lever le doigt."]
    ],
    plus:[
      ["En duel","Le premier qui lâche ou se fait distancer perd la manche."],
      ["Ensemble","Vous essayez de tenir le plus longtemps possible."],
      ["Combien de doigts ?","Beaucoup de téléphones ne reconnaissent que cinq doigts à la fois : deux par joueur est le réglage le plus sûr."]
    ]
  },
  options:[{id:"doigts.n",label:"Doigts par joueur",def:2,choices:[[1,"1 doigt"],[2,"2 doigts"],[3,"3 doigts (tablette)"]]},{id:"doigts.goal",label:"Manches à gagner",def:3,choices:[[1,"1 manche"],[2,"2 manches"],[3,"3 manches"]]}]
});
