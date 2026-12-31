/* Palet givré : hockey sur table, un doigt par joueur. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));$("arena").classList.toggle("hide",id!=="arena")};
/* Table en unités : 400 de large, H de long. Le joueur 0 est en bas (y grand), ou à droite si l'écran est en paysage. */
const W=400,PR=20,MR=36,VMAX=1450,COL=["#e8364f","#0a6fe0"],INK="#0b2a5b";
const GOAL=()=>NG.opt("palet.goal",7),BONUS=()=>NG.opt("palet.bonus",1);
let P=[],pts=[0,0],H=700,S=1,land=false,phase="",raf=0,prev=0,timers=[];
let M=[],pucks=[],bonus=null,wait=0,gate=[70,70],until={},touch=[null,null],stats=[],ground=null,marks=[];
NG.playerSetup({players:P,min:2,max:2,duo:true});
const cv=$("ice"),g=cv.getContext("2d");
const later=(f,ms)=>timers.push(setTimeout(f,ms));
const say=(a,b,ms)=>{$("t0").innerHTML=a||"";$("t1").innerHTML=(b===undefined?a:b)||"";if(ms)later(()=>say(""),ms)};

/* ---------- Table ---------- */
function fit(){
  const w=$("arena").clientWidth,h=$("arena").clientHeight,d=Math.min(2,devicePixelRatio||1),old=H;
  land=w>h;S=Math.min(w,h)/W;H=Math.max(w,h)/S;cv.width=Math.round(w*d);cv.height=Math.round(h*d);
  /* l'écran a tourné en cours de partie : chaque objet garde sa place relative */
  [...M,...pucks,...(bonus?[bonus]:[])].forEach(o=>{o.y*=H/old;if("ty" in o)o.ty*=H/old});
  ground=document.createElement("canvas");ground.width=cv.width;ground.height=cv.height;
  const c=ground.getContext("2d");axes(c,d);iceField(c);
}
const axes=(c,d)=>land?c.setTransform(0,S*d,S*d,0,0,0):c.setTransform(S*d,0,0,S*d,0,0);
function iceField(c){
  c.fillStyle="#e6f6ff";c.fillRect(0,0,W,H);
  c.fillStyle="#d3edfb";for(let k=-4;k<12;k++){c.beginPath();c.moveTo(k*70,0);c.lineTo(k*70+26,0);c.lineTo(k*70+26+H*.35,H);c.lineTo(k*70+H*.35,H);c.fill()}
  c.lineCap="round";c.strokeStyle="#fff";c.lineWidth=1.6;
  for(let k=0;k<26;k++){const x=(k*97)%W,y=(k*173)%H,r=30+(k*31)%70,a=k*1.7;c.beginPath();c.arc(x,y,r,a,a+.9);c.stroke()}
  c.lineWidth=7;[[H*.3,"#0a6fe0"],[H*.7,"#0a6fe0"],[H/2,"#e8364f"]].forEach(([y,k])=>{c.strokeStyle=k;c.globalAlpha=.55;c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke()});
  c.globalAlpha=.55;c.strokeStyle="#0a6fe0";c.lineWidth=5;c.beginPath();c.arc(W/2,H/2,62,0,7);c.stroke();c.globalAlpha=1;
}
function start(){
  pts=[0,0];stats=[{encaisse:0},{encaisse:0}];$("c0").className="sc c0";$("c1").className="sc c1";
  show("arena");NG.keepAwake(true);fit();ink();
  const card=k=>`${NG.avatar(P[k])}<span>${esc(P[k])}</span><small>${land?"Ton but est de ton côté de l’écran":"Défends le but de ton côté"}</small>`;
  M=[{x:W/2,y:H-90},{x:W/2,y:90}].map(m=>({...m,tx:m.x,ty:m.y,vx:0,vy:0}));pucks=[];bonus=null;gate=[70,70];until={};
  phase="count";say(card(0),card(1));loop();later(()=>serve(-1),2200);
}
function ink(){[0,1].forEach(k=>{$("c"+k).textContent=pts[k]})}
/* o : joueur qui engage (celui qui vient d'encaisser), ou -1 pour le centre */
function serve(o){
  let n=3;phase="count";pucks=[{x:W/2,y:o<0?H/2:o?H/2-95:H/2+95,vx:0,vy:0,by:-1,tail:[]}];wait=9;
  const step=()=>{if(!n){phase="play";say("");NG.beep(880,.2);return}say(String(n));NG.beep(440,.08);n--;later(step,o<0?600:380)};step();
}

/* ---------- Doigts : chacun le sien, dans sa moitié ---------- */
const at=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/S,y=(e.clientY-r.top)/S;return land?[y,x]:[x,y]};
$("arena").addEventListener("pointerdown",e=>{
  if(e.target.closest(".quit"))return;e.preventDefault();
  const [x,y]=at(e),o=y>H/2?0:1;touch[o]=e.pointerId;aim(o,x,y);
});
$("arena").addEventListener("pointermove",e=>{const o=touch.indexOf(e.pointerId);if(o>=0){const [x,y]=at(e);aim(o,x,y)}});
["pointerup","pointercancel"].forEach(t=>$("arena").addEventListener(t,e=>{const o=touch.indexOf(e.pointerId);if(o>=0)touch[o]=null}));
const size=o=>until["fat"+o]?MR*1.4:MR;
function aim(o,x,y){
  if(!M[o])return;const r=size(o);
  M[o].tx=Math.max(r,Math.min(W-r,x));M[o].ty=o?Math.max(r,Math.min(H/2-r,y)):Math.max(H/2+r,Math.min(H-r,y));
}

/* ---------- Physique : petits pas fixes, pour que rien ne se traverse ---------- */
function loop(){cancelAnimationFrame(raf);prev=performance.now();raf=requestAnimationFrame(tick)}
function tick(now){
  const dt=Math.min(.034,Math.max(.001,(now-prev)/1000));prev=now;
  if(phase==="play"||phase==="count"){
    const n=Math.max(1,Math.ceil(dt*300)),h=dt/n;
    /* le poussoir rejoint le doigt pendant l'image, à vitesse limitée : sa vitesse sert au choc */
    M.forEach(m=>{const dx=m.tx-m.x,dy=m.ty-m.y,l=Math.hypot(dx,dy),k=l?Math.min(1,2600*dt/l):0;m.vx=dx*k/dt;m.vy=dy*k/dt});
    for(let i=0;i<n&&(phase==="play"||phase==="count");i++)step(h);
    if(phase==="play")extras(dt);
  }
  paint();raf=requestAnimationFrame(tick);
}
function step(h){
  M.forEach(m=>{m.x+=m.vx*h;m.y+=m.vy*h});
  if(phase==="count"){pucks.forEach(p=>{M.forEach((m,o)=>part(p,m,size(o)))});return}
  for(const p of pucks){
    p.x+=p.vx*h;p.y+=p.vy*h;const f=Math.exp(-.28*h);p.vx*=f;p.vy*=f;
    M.forEach((m,o)=>strike(p,m,o));
    if(walls(p))return;
  }
  for(let i=0;i<pucks.length;i++)for(let j=i+1;j<pucks.length;j++){
    const a=pucks[i],b=pucks[j],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;if(l>=2*PR)continue;
    const nx=dx/l,ny=dy/l,q=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny,o=(2*PR-l)/2;
    a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;if(q<0){a.vx+=q*nx;a.vy+=q*ny;b.vx-=q*nx;b.vy-=q*ny}
  }
}
/* pendant le décompte, le palet reste où il est : c'est le poussoir qui recule */
function part(p,m,r){const dx=m.x-p.x,dy=m.y-p.y,l=Math.hypot(dx,dy)||1,d=r+PR-l;if(d>0){m.x+=dx/l*d;m.y+=dy/l*d}}
function strike(p,m,o){
  const r=size(o),dx=p.x-m.x,dy=p.y-m.y,l=Math.hypot(dx,dy)||1,d=r+PR-l;if(d<=0)return;
  const nx=dx/l,ny=dy/l,q=(p.vx-m.vx)*nx+(p.vy-m.vy)*ny;p.x+=nx*d;p.y+=ny*d;
  if(q<0){
    p.vx-=1.85*q*nx;p.vy-=1.85*q*ny;const v=Math.hypot(p.vx,p.vy);if(v>VMAX){p.vx*=VMAX/v;p.vy*=VMAX/v}
    if(-q>90){NG.beep(300+Math.min(500,-q*.4),.05);NG.tap(8);if(p.by!==o)p.by=o;spark(p.x-nx*PR,p.y-ny*PR,COL[o])}
    p.by=o;
  }
}
/* Bandes, poteaux et buts. Renvoie vrai si un but vient d'être marqué. */
function walls(p){
  const o=p.y<H/2?1:0,edge=o?p.y:H-p.y,in_=Math.abs(p.x-W/2)<gate[o]-4;
  if(p.x<PR){p.x=PR;if(p.vx<0){p.vx*=-.92;knock(p)}}
  if(p.x>W-PR){p.x=W-PR;if(p.vx>0){p.vx*=-.92;knock(p)}}
  if(edge<PR){
    if(!in_){p.y=o?PR:H-PR;if(o?p.vy<0:p.vy>0){p.vy*=-.92;knock(p)}}
    else{
      const side=W/2+(p.x<W/2?-1:1)*gate[o],dx=p.x-side,dy=o?p.y:p.y-H,l=Math.hypot(dx,dy);
      if(l<PR&&edge>0){const nx=dx/l,ny=dy/l,q=p.vx*nx+p.vy*ny;p.x=side+nx*PR;p.y=(o?0:H)+ny*PR;if(q<0){p.vx-=1.8*q*nx;p.vy-=1.8*q*ny;NG.beep(900,.08)}}
      if(edge<-PR*.5){goal(1-o,p);return true}
    }
  }
  /* palet coincé entre la bande et un poussoir : le poussoir cède */
  M.forEach((m,k)=>part(p,m,size(k)-.5));
  return false;
}
function knock(p){const v=Math.hypot(p.vx,p.vy);if(v>120)NG.beep(150+v*.08,.04)}
function goal(o,p){
  pts[o]++;stats[1-o].encaisse++;ink();spark(p.x,o?H:0,COL[o],18);
  pucks=pucks.filter(q=>q!==p);NG.beep(660,.15);later(()=>NG.beep(990,.3),130);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate([60,40,120]);
  const el=$("c"+o);el.classList.add("hit");later(()=>el.classList.remove("hit"),1000);
  if(pts[o]>=GOAL()){phase="over";later(()=>finish(o),1300);return}
  if(pucks.length)return;                       /* il reste un palet en jeu : on continue */
  phase="goal";bonus=null;const b="But !",a=pts[1-o]===pts[o]?"Égalité !":"Aïe !";say(o?a:b,o?b:a);later(()=>{say("");serve(1-o)},1100);
}

/* ---------- Bonus : le dernier joueur à avoir touché le palet en profite ---------- */
const KIND={
  wide:{t:"But géant !",go(o){gate[1-o]=122;until["wide"+(1-o)]=9}},
  multi:{t:"Deux palets !",go(o,p){pucks.push({x:Math.min(W-PR,p.x+45),y:p.y,vx:-p.vx*.8,vy:p.vy,by:p.by,tail:[]})}},
  fat:{t:"Gros poussoir !",go(o){until["fat"+o]=10}}
};
function extras(dt){
  Object.keys(until).forEach(k=>{until[k]-=dt;if(until[k]<=0){delete until[k];if(k.startsWith("wide"))gate[+k.slice(4)]=70}});
  if(!BONUS())return;
  wait-=dt;
  if(!bonus&&wait<=0){const k=Object.keys(KIND).filter(x=>x!=="multi"||pucks.length<2);bonus={k:k[Math.floor(Math.random()*k.length)],x:70+Math.random()*(W-140),y:H/2,a:0};wait=14}
  if(!bonus)return;bonus.a+=dt;
  const p=pucks.find(p=>p.by>=0&&Math.hypot(p.x-bonus.x,p.y-bonus.y)<PR+24);
  if(p){const b=KIND[bonus.k],o=p.by;bonus=null;b.go(o,p);NG.beep(1200,.12);NG.tap(20);say(o?"":`<small>${b.t}</small>`,o?`<small>${b.t}</small>`:"",1300)}
  else if(bonus.a>9)bonus=null;
}

/* ---------- Dessin ---------- */
function spark(x,y,c,n){for(let i=0;i<(n||6);i++){const a=Math.random()*7,v=60+Math.random()*220;marks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,c,l:1})}}
const disc=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
function paint(){
  const d=Math.min(2,devicePixelRatio||1);g.setTransform(1,0,0,1,0,0);g.drawImage(ground,0,0);axes(g,d);
  [0,1].forEach(o=>{
    const y=o?0:H,s=o?1:-1,q=gate[o];
    g.globalAlpha=.28;g.fillStyle=COL[o];g.beginPath();g.arc(W/2,y,q+22,0,7);g.fill();g.globalAlpha=1;
    g.fillStyle=INK;g.fillRect(0,y-5,W/2-q,10);g.fillRect(W/2+q,y-5,W/2-q,10);
    g.fillStyle=COL[o];g.fillRect(W/2-q,y-(o?0:9),2*q,9);
    disc(W/2-q,y,9,INK);disc(W/2+q,y,9,INK);
  });
  g.fillStyle=INK;g.fillRect(-1,0,5,H);g.fillRect(W-4,0,5,H);
  if(bonus){
    const r=24+Math.sin(bonus.a*5)*2;disc(bonus.x,bonus.y,r+4,INK);disc(bonus.x,bonus.y,r,"#ffd23f");g.strokeStyle=INK;g.fillStyle=INK;g.lineWidth=5;g.lineCap="round";
    if(bonus.k==="multi"){disc(bonus.x-7,bonus.y,7,INK);disc(bonus.x+8,bonus.y,7,INK)}
    else if(bonus.k==="fat"){disc(bonus.x,bonus.y,13,INK);disc(bonus.x,bonus.y,5,"#ffd23f")}
    else{g.beginPath();g.moveTo(bonus.x-13,bonus.y);g.lineTo(bonus.x+13,bonus.y);g.moveTo(bonus.x-7,bonus.y-7);g.lineTo(bonus.x-14,bonus.y);g.lineTo(bonus.x-7,bonus.y+7);g.moveTo(bonus.x+7,bonus.y-7);g.lineTo(bonus.x+14,bonus.y);g.lineTo(bonus.x+7,bonus.y+7);g.stroke()}
  }
  pucks.forEach(p=>{
    if(phase==="play"){p.tail.push([p.x,p.y]);if(p.tail.length>9)p.tail.shift()}
    if(!NG.calm())p.tail.forEach(([x,y],i)=>{g.globalAlpha=i/26;disc(x,y,PR*(.4+i/16),p.by<0?INK:COL[p.by])});g.globalAlpha=1;
    disc(p.x,p.y+3,PR,"rgba(11,42,91,.25)");disc(p.x,p.y,PR,INK);disc(p.x,p.y,PR-5,"#24508f");disc(p.x,p.y,6,p.by<0?"#fff":COL[p.by]);
  });
  M.forEach((m,o)=>{
    const r=size(o);disc(m.x,m.y+5,r,"rgba(11,42,91,.22)");disc(m.x,m.y,r,INK);disc(m.x,m.y,r-4,COL[o]);disc(m.x,m.y,r*.62,o?"#0556b3":"#b81f38");
    /* le deuxième joueur a une croix, le premier un rond : la couleur ne porte pas seule l'information */
    g.strokeStyle="#fff";g.lineWidth=5;g.lineCap="round";g.beginPath();
    if(o){g.moveTo(m.x-7,m.y-7);g.lineTo(m.x+7,m.y+7);g.moveTo(m.x+7,m.y-7);g.lineTo(m.x-7,m.y+7)}else g.arc(m.x,m.y,8,0,7);g.stroke();
  });
  marks=marks.filter(k=>(k.l-=.05)>0);marks.forEach(k=>{k.x+=k.vx/60;k.y+=k.vy/60;g.globalAlpha=k.l;disc(k.x,k.y,4*k.l+1,k.c)});g.globalAlpha=1;
}

/* ---------- Fin ---------- */
function leave(){cancelAnimationFrame(raf);timers.forEach(clearTimeout);timers=[];phase="";touch=[null,null];say("");NG.keepAwake(false)}
function finish(w){
  leave();NG.saveGame("palet",{[P[0]]:pts[0],[P[1]]:pts[1]},{[P[0]]:stats[0],[P[1]]:stats[1]});
  $("etitle").textContent=pts[1-w]?`${P[w]} reste de glace`:`${P[w]} congèle ${P[1-w]}`;
  $("rank").innerHTML=[w,1-w].map(k=>`<div class="rw ${k===w?"top":""}">${NG.avatar(P[k])}<span class="n">${esc(P[k])}</span><span class="v">${pts[k]} but${pts[k]>1?"s":""}</span></div>`).join("");
  show("end");NG.confetti([COL[w],"#fff","#ffd23f","#0b2a5b"]);
}
$("start").onclick=start;$("again").onclick=start;$("menu").onclick=()=>show("setup");
NG.quit($("quit"),()=>{leave();show("setup")});
addEventListener("resize",()=>{if(phase)fit()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)prev=performance.now()});
["contextmenu","gesturestart","touchstart"].forEach(t=>$("arena").addEventListener(t,e=>{if(!e.target.closest(".quit"))e.preventDefault()},{passive:false}));
NG.panel({
  rules:{
    but:"Envoyer le palet dans le but d’en face.",
    pas:[
      ["","Posez le téléphone à plat entre vous."],
      ["","Fais glisser ton poussoir avec le doigt, sans dépasser la ligne rouge."],
      ["","Celui qui encaisse engage."]
    ],
    plus:[
      ["Les bonus","Ils apparaissent sur la ligne rouge. Le dernier à avoir touché le palet en profite : but adverse géant, deuxième palet ou gros poussoir."]
    ]
  },
  options:[{id:"palet.goal",label:"Buts pour gagner",def:7,choices:[[3,"3 buts"],[5,"5 buts"],[7,"7 buts"],[10,"10 buts"]]},{id:"palet.bonus",label:"Bonus",def:1,choices:[[1,"Avec"],[0,"Sans"]]}]
});
