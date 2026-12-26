let E=[];  /* étiquettes des thèmes choisis, tirées de data/frise.json */
let ALL=[],THEMES=[],chosen=[];  /* chosen vide = tous les thèmes */
let P=[],pool=[],scores={},turn=0,total=0,placed=0,errors=0;
let stats={};  /* mesures de la partie, par joueur (voir NuageGames.saveGame) */
const count=(p,m)=>{stats[p]=NuageGames.tally(stats[p],m)};
let tried=new Set(),noes=[];  /* emplacements déjà ratés pour l'étiquette en cours */
let line=[];          /* étiquettes posées, dans l'ordre chronologique */
let cur=null;         /* étiquette à placer */
let phase="setup";    /* setup | aim | busy | reveal | end */
let gap=-1;           /* emplacement visé : 0 = avant la première étiquette */
const $=id=>document.getElementById(id);
const esc=NuageGames.esc;
const calm=matchMedia("(prefers-reduced-motion:reduce)");
const yr=y=>y<0?(-y)+" av. J.-C.":String(y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* Six couleurs du plus ancien au plus récent, réparties selon les dates des thèmes choisis */
const HUES=["#ffa766","#ffdb70","#7fd6a0","#8fb8ff","#c9a8ff","#ff9dbb"];
let bounds=[];
const era=y=>HUES[bounds.filter(b=>y>=b).length];
NuageGames.playerSetup({players:P,min:1,max:6,onAdd:p=>scores[p]=0});

/* ------------------------------------------------------------------ */
/* Scène 3D : la frise est enroulée sur un grand cylindre (CSS 3D)     */
/* Une abscisse s le long de la frise devient l'angle (s - cam) / R    */
/* ------------------------------------------------------------------ */
const PERSP=1000,ARC=1.45;
let W=0,H=0,R=500,step=150,cam=0,camT=0,raf=0,last=0,facets=[];
const put3d=(s,y,z)=>{const a=(s-cam)/R;return `translate3d(${(R*Math.sin(a)).toFixed(2)}px,${y.toFixed(2)}px,${(R*Math.cos(a)-R+z*Math.cos(a)).toFixed(2)}px) rotateY(${a.toFixed(4)}rad)`};
const shade=a=>(clamp(1-Math.cos(a),0,1)*.95).toFixed(3);
/* Abscisse à l'écran (depuis le centre de la scène) d'un point de la frise */
const screenX=s=>{const a=clamp((s-cam)/R,-ARC,ARC);return R*Math.sin(a)*PERSP/(PERSP+R-R*Math.cos(a))};
const slot=i=>i*step+(gap<0?0:(i<gap?-step/2:step/2));   /* les voisines s'écartent autour de l'emplacement visé */
const camMin=()=>-step/2,camMax=()=>(line.length-.5)*step;

function resize(){
  const st=$("stage"),w=st.clientWidth,h=st.clientHeight;
  if(!w||!h)return;
  const old=step,css=document.documentElement.style,big=document.documentElement.classList.contains("ng-big");
  W=w;H=h;
  const bh=h<260?34:46;
  const ch0=clamp(h*.5,96,220),cw=Math.round(clamp(Math.min(w*.33,ch0*.98),big?126:104,200)),ch=Math.round(Math.min(ch0,cw*1.3));
  step=cw+16;
  R=w<2400?500*w/(866-w/4):4500;   /* les bords de l'écran tombent à 60° de part et d'autre */
  css.setProperty("--cw",cw+"px");css.setProperty("--ch",ch+"px");css.setProperty("--bh",bh+"px");
  css.setProperty("--fs",clamp(Math.min(cw/9,ch/8.6),12,19).toFixed(1)+"px");
  css.setProperty("--base",Math.round((h-32-bh+ch+30)/2+8)+"px");
  const k=step/old;cam*=k;camT*=k;line.forEach(t=>{t.s*=k});
  buildBand(bh);paintBand();wake();
}
function buildBand(bh){
  const n=Math.round(clamp(R/14,30,64)),da=2*ARC/n,w=2*R*Math.tan(da/2)+1;
  $("band").innerHTML="";facets=[];
  for(let i=0;i<n;i++){
    const a=-ARC+da*(i+.5),at=`translate3d(${R*Math.sin(a)}px,0,${R*Math.cos(a)-R}px) rotateY(${a}rad) translateX(${-w/2}px)`;
    [["fc",at],["tp",at+" translateZ(-24px) rotateX(-90deg) translateY(-24px) scaleY(-1)"],["rf",at+` translateY(${2*bh+34}px) scaleY(-1)`]].forEach(([c,t])=>{
      const e=document.createElement("div");e.className=c;
      e.style.cssText=`width:${w}px;transform-origin:0 0;transform:${t};--sh:${shade(a)}`;
      $("band").appendChild(e);facets.push({e,s:R*a-w/2,w});
    });
  }
}
/* Couleurs des périodes : chaque étiquette teinte la bande, avec un fondu entre deux voisines */
function paintBand(){
  if(!line.length||!facets.length)return;
  const len=(line.length+1)*step;
  const color=line.map((t,i)=>era((t.secret?line[i-1]||line[i+1]:t).ev.year));
  const stops=color.map((c,i)=>`${c} ${(i+.72)*step}px,${c} ${(i+1.28)*step}px`).join(",");
  const img=`repeating-linear-gradient(90deg,rgba(11,32,41,.55) 0 2px,transparent 2px ${step/8}px),linear-gradient(90deg,${stops})`;
  facets.forEach(f=>{
    f.e.style.backgroundImage=img;
    f.e.style.backgroundSize=f.e.className.startsWith("fc")||f.e.className.startsWith("rf")?`${len}px 7px,${len}px 100%`:`0 0,${len}px 100%`;
  });
  $("tip").style.background=color[color.length-1];
  $("dots").innerHTML=line.map((t,i)=>`<i style="left:${(i+.5)/line.length*100}%;background:${color[i]}"></i>`).join("");
}
function face(ev){return `<span class="face${ev.text.length>40?' long':''}"><span class="cat">${esc(ev.one)}</span><span class="em" aria-hidden="true">${esc(ev.emoji||"📌")}</span><span>${esc(ev.text)}</span></span>`}
function makeTag(ev){
  const el=document.createElement("div");el.className="tag";el.style.setProperty("--era",era(ev.year));
  el.innerHTML=`<div class="pin"></div><div class="plate">${face(ev)}</div><div class="year${ev.year<0?' bc':''}">${yr(ev.year)}</div>`;
  $("tags").appendChild(el);
  return {ev,el,plate:el.querySelector(".plate"),year:el.querySelector(".year"),s:0,x:0,y:0,z:0,tilt:0,hop:0,shake:0};
}
function wake(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
function frame(now){
  raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;
  const quick=calm.matches?1:1-Math.exp(-dt*11),slow=calm.matches?1:1-Math.exp(-dt*6);
  let moving=drag.on;
  if(drag.on)steer(dt);
  if(pan.v&&!pan.on){camT=clamp(camT+pan.v*dt,camMin(),camMax());pan.v*=Math.exp(-dt*4);if(Math.abs(pan.v)<8)pan.v=0;moving=true}
  const dc=camT-cam;cam+=dc*(pan.on||drag.on?quick:slow);if(Math.abs(dc)>.3)moving=true;else cam=camT;
  line.forEach((t,i)=>{
    const d=slot(i)-t.s;
    if(Math.abs(d)>.3){t.s+=d*(t.travel?slow:quick);moving=true}else{t.s=slot(i);t.travel=false}
    ["x","y","z"].forEach(k=>{if(Math.abs(t[k])>.3){t[k]-=t[k]*quick;moving=true}else t[k]=0});
    if(t.hop>0){t.hop=calm.matches?0:Math.max(0,t.hop-dt/.9);moving=true}
    if(t.shake>0){t.shake=calm.matches?0:Math.max(0,t.shake-dt/.5);moving=true}
  });
  render();
  if(moving)wake();
}
function render(){
  line.forEach(t=>{
    const a=(t.s-cam)/R,vis=Math.abs(a)<ARC;
    t.el.style.display=vis?"":"none";if(!vis)return;
    t.el.style.setProperty("--sh",shade(a));
    t.el.style.transform=put3d(t.s,0,0);
    const arc=Math.sin(Math.PI*t.hop);
    t.plate.style.transform=`translate3d(${t.x+Math.sin(t.shake*26)*t.shake*12}px,${t.y-arc*70}px,${t.z+arc*90-6}px) rotateX(${(arc*-14-t.z*.05).toFixed(2)}deg)`;
    t.year.style.transform="translateZ(2px)";
  });
  const len=(line.length+1)*step;
  /* la bande suit l'écartement : elle commence une demi-case avant la première étiquette */
  const x0=line.length?line[0].s-step:0,x1=line.length?line[line.length-1].s+step:0,k=line.length?(x1-x0)/len:1;
  facets.forEach(f=>{
    const s=cam+f.s,from=x0+step*.3,to=x1-step*.3;
    f.e.classList.toggle("off",s+f.w/2<from||s+f.w/2>to);
    f.e.style.backgroundPosition=`${-(s-x0)/k}px 0`;
  });
  const end=x1-step*.3,ea=(end-cam)/R;
  $("tip").style.display=Math.abs(ea)<ARC?"":"none";$("tip").style.transform=put3d(end-6,0,0);$("tip").style.transformOrigin="0 50%";
  noes.forEach(n=>{   /* croix sur les emplacements déjà ratés, entre leurs deux voisines */
    const l=line[n.g-1],r=line[n.g],s=l&&r?(l.s+r.s)/2:l?l.s+step*.62:r.s-step*.62;
    n.el.style.display=Math.abs((s-cam)/R)<ARC?"":"none";n.el.style.transform=put3d(s,0,12);
  });
  const g=$("ghost"),gs=(gap-.5)*step;
  g.classList.toggle("on",gap>=0&&phase==="aim"&&Math.abs((gs-cam)/R)<ARC);
  if(gap>=0)g.style.transform=put3d(gs,0,-4);
  /* cadre de la vue d'ensemble */
  const half=R*Math.asin(Math.min(.95,W/2/R*.92)),tot=line.length*step||1;
  const l=clamp((cam-half+step/2)/tot,0,1),r=clamp((cam+half+step/2)/tot,0,1);
  $("view").style.left=l*100+"%";$("view").style.width=Math.max(4,(r-l)*100)+"%";
  $("map").style.visibility=l<.02&&r>.98?"hidden":"";
}

/* ------------------------------------------------------------------ */
/* Viser un emplacement                                                */
/* ------------------------------------------------------------------ */
const where=g=>g<=0?"Avant "+yr(line[0].ev.year):g>=line.length?"Après "+yr(line[line.length-1].ev.year):"Entre "+yr(line[g-1].ev.year)+" et "+yr(line[g].ev.year);
function aim(g){
  if(g===gap)return;
  gap=g;$("hint").classList.toggle("on",g>=0);
  const no=tried.has(g);$("ghost").classList.toggle("no-go",no);$("ghost").firstChild.textContent=no?"✕":"?";
  if(g>=0){$("hint").innerHTML=`<span class="${no?'no-go':''}">${no?"Déjà essayé : "+esc(where(g).toLowerCase()):esc(where(g))}</span>`;if(drag.on&&NuageGames.soundOn()&&navigator.vibrate){try{navigator.vibrate(8)}catch(e){/* ignoré */}}}
  wake();
}
function nearest(x){  /* x : pixels depuis le centre de la scène */
  let best=0,d=Infinity;
  for(let g=0;g<=line.length;g++){
    const s=(g-.5)*step;if(Math.abs((s-cam)/R)>ARC)continue;
    const e=Math.abs(screenX(s)-x);if(e<d){d=e;best=g}
  }
  return best;
}
/* Choix sans glisser (touche sur la frise ou clavier) : confirmé par « Poser ici » */
function choose(g){
  aim(g);$("put").classList.toggle("hide",g<0||tried.has(g));$("how").classList.toggle("hide",g>=0&&!tried.has(g));
  if(g>=0)NuageGames.announce((tried.has(g)?"Déjà essayé : ":"")+where(g));
}

/* ------------------------------------------------------------------ */
/* Glisser l'étiquette                                                 */
/* ------------------------------------------------------------------ */
const drag={on:false,id:0,x0:0,y0:0,x:0,y:0,vx:0,vy:0,lift:0,home:null,armed:false};
const label=$("label");
label.onpointerdown=e=>{
  if(phase!=="aim"||drag.on||e.button>0)return;
  label.classList.remove("nudge");label.style.transition="none";label.style.transform="none";
  choose(-1);
  Object.assign(drag,{on:true,id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,vx:0,vy:0,armed:false,
    lift:e.pointerType==="touch"?46:0,home:label.getBoundingClientRect()});
  label.setPointerCapture(e.pointerId);label.classList.add("drag");wake();
};
label.onpointermove=e=>{if(drag.on&&e.pointerId===drag.id){drag.x=e.clientX;drag.y=e.clientY}};
label.onpointerup=e=>{if(!drag.on||e.pointerId!==drag.id)return;drag.x=e.clientX;drag.y=e.clientY;steer(0);release(gap>=0&&!tried.has(gap))};
label.onpointercancel=e=>{if(drag.on&&e.pointerId===drag.id)release(false)};
label.oncontextmenu=e=>e.preventDefault();
/* Position de l'étiquette tenue, visée, et défilement automatique près des bords */
function steer(dt){
  const st=$("stage").getBoundingClientRect(),dx=drag.x-drag.x0,dy=drag.y-drag.y0;
  const far=clamp(Math.hypot(dx,dy)/60,0,1),up=drag.lift*far;
  if(dt){
    const f=1-Math.exp(-dt*12);
    drag.vx+=((drag.x-drag.px)/dt-drag.vx)*f;drag.vy+=((drag.y-drag.py)/dt-drag.vy)*f;drag.px=drag.x;drag.py=drag.y;
  }
  const ry=calm.matches?0:clamp(drag.vx*.03,-28,28),rx=calm.matches?0:clamp(-drag.vy*.02,-20,20);
  label.style.transform=`translate(${dx}px,${dy-up}px) perspective(700px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${(ry*.18).toFixed(1)}deg) scale(${1+.06*far})`;
  const cx=drag.home.left+drag.home.width/2+dx,cy=drag.home.top+drag.home.height/2+dy-up;
  const over=cy<st.bottom-6&&cy>st.top-60&&cx<st.right+20;
  if(!over){aim(-1);return}
  const edge=Math.min(90,st.width*.17),l=st.left+edge-cx,r=cx-(st.right-edge);
  if(l<0&&r<0)drag.armed=true;   /* en paysage l'étiquette entre par le bord : pas de défilement avant d'être passé au centre */
  if(drag.armed&&dt&&Math.max(l,r)>0)camT=clamp(camT+(r>0?1:-1)*clamp(Math.max(l,r)/edge,.15,1)*step*3.2*dt,camMin(),camMax());
  aim(nearest(clamp(cx-st.left-st.width/2,-st.width/2,st.width/2)));
}
function release(ok){
  drag.on=false;label.classList.remove("drag");
  if(ok){place(label.getBoundingClientRect());return}
  aim(-1);label.style.transition=calm.matches?"none":"transform .35s cubic-bezier(.2,1.3,.5,1)";label.style.transform="none";
}
label.onkeydown=e=>{
  if(phase!=="aim"||drag.on)return;
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault();const right=e.key==="ArrowRight";
    choose(gap<0?nearest(0):clamp(gap+(right?1:-1),0,line.length));camT=clamp((gap-.5)*step,camMin(),camMax());wake();
  }else if(e.key==="Enter"||e.key===" "){e.preventDefault();if(tried.has(gap))return;if(gap>=0)place(label.getBoundingClientRect());else choose(nearest(0))}
  else if(e.key==="Escape")choose(-1);
};
$("put").onclick=()=>{if(phase==="aim"&&gap>=0&&!tried.has(gap))place(label.getBoundingClientRect())};

/* ------------------------------------------------------------------ */
/* Parcourir la frise                                                  */
/* ------------------------------------------------------------------ */
const pan={on:false,x:0,x0:0,t:0,v:0,moved:false};
const stage=$("stage");
stage.onpointerdown=e=>{
  if(e.target.closest("#map")||drag.on||e.button>0)return;
  Object.assign(pan,{on:true,id:e.pointerId,x:e.clientX,x0:e.clientX,t:e.timeStamp,v:0,moved:false});
};
stage.onpointermove=e=>{
  if(!pan.on||e.pointerId!==pan.id)return;
  if(!pan.moved){if(Math.abs(e.clientX-pan.x0)<7)return;pan.moved=true;pan.x=e.clientX;stage.setPointerCapture(e.pointerId)}
  const d=pan.x-e.clientX,dt=Math.max(1,e.timeStamp-pan.t)/1000;
  camT=clamp(camT+d*1.1,camMin(),camMax());pan.v=pan.v*.6+d/dt*.4;pan.x=e.clientX;pan.t=e.timeStamp;wake();
};
stage.onpointerup=e=>{
  if(!pan.on||e.pointerId!==pan.id)return;pan.on=false;
  if(e.timeStamp-pan.t>90||calm.matches)pan.v=0;
  if(!pan.moved){pan.v=0;if(phase==="aim"){const b=stage.getBoundingClientRect();choose(nearest(e.clientX-b.left-b.width/2))}}
  wake();
};
stage.onpointercancel=()=>{pan.on=false;pan.v=0};
stage.addEventListener("wheel",e=>{
  if(phase==="end"&&Math.abs(e.deltaY)>Math.abs(e.deltaX))return;
  e.preventDefault();pan.v=0;camT=clamp(camT+(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY),camMin(),camMax());wake();
},{passive:false});
const map=$("map");
const mapTo=e=>{const b=map.getBoundingClientRect();pan.v=0;camT=clamp(((e.clientX-b.left)/b.width*line.length-.5)*step,camMin(),camMax());wake()};
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);mapTo(e)};
map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))mapTo(e)};

/* ------------------------------------------------------------------ */
/* Déroulement de la partie                                            */
/* ------------------------------------------------------------------ */
let game=0;  /* numéro de partie : les minuteries d'une partie quittée sont ignorées */
const later=(f,ms)=>{const g=game;setTimeout(()=>{if(g===game)f()},calm.matches?Math.min(ms,350):ms)};
const panel=id=>["turn","reveal","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function newGame(){
  game++;
  total=NuageGames.opt("etiquettes",10);
  E=chosen.length?ALL.filter(e=>chosen.includes(e.theme)):ALL;
  const ys=E.map(e=>e.year).sort((a,b)=>a-b),at=q=>ys[Math.floor(q*ys.length)];
  bounds=[1,2,3,4,5].map(i=>at(i/6));
  P.forEach(p=>scores[p]=0);turn=placed=errors=0;stats={};gap=-1;pan.v=0;
  pool=NuageGames.shuffle(E.slice());$("tags").innerHTML="";
  /* première étiquette : pas trop ancienne ni trop récente, pour qu'il y ait à placer des deux côtés */
  const k=pool.findIndex(e=>e.year>at(.3)&&e.year<at(.7));
  line=[makeTag(pool.splice(k<0?0:k,1)[0])];
  $("setup").classList.add("hide");$("game").classList.remove("hide");
  document.body.classList.add("playing");document.body.classList.remove("ended");
  cam=camT=0;NuageGames.keepAwake(true);
  nextCard();resize();
}
/* Prochaine étiquette : si possible à plus de 3 ans de celles déjà posées */
function draw(){
  const k=pool.findIndex(e=>line.every(t=>Math.abs(t.ev.year-e.year)>3));
  return pool.splice(k<0?0:k,1)[0];
}
function drawScores(){
  $("scores").innerHTML=P.map((p,i)=>`<span class="${i===turn%P.length&&phase!=="end"?'on':''}">${esc(p)} · ${scores[p]}</span>`).join("");
  const on=$("scores").querySelector(".on");if(on)$("scores").scrollLeft=on.offsetLeft-($("scores").clientWidth-on.offsetWidth)/2;
}
function nextCard(){cur=draw();tried.clear();markTried();startTurn(null,"")}
/* from : endroit d'où revient l'étiquette après un raté */
function startTurn(from,missed){
  phase="aim";
  const p=P[turn%P.length];
  $("info").textContent=(placed+1)+"/"+total;
  $("who").textContent=missed&&P.length===1?"Essaie encore, "+p+" !":"À toi, "+p+" !";
  $("how").textContent=missed||"Fais glisser l’étiquette sur la frise";$("how").classList.toggle("missed",!!missed);
  label.innerHTML=face(cur);label.style.transition="none";label.style.transform="none";
  label.setAttribute("aria-label",cur.one+" : "+cur.text+". Flèches gauche et droite pour choisir la place, Entrée pour poser.");
  label.classList.toggle("nudge",!from&&turn<P.length);
  drawScores();choose(-1);panel("turn");
  if(from&&!calm.matches){
    const h=label.getBoundingClientRect();
    label.style.transform=`translate(${from.left+from.width/2-h.left-h.width/2}px,${from.top+from.height/2-h.top-h.height/2}px)`;
    label.getBoundingClientRect();label.style.transition="transform .6s cubic-bezier(.3,1.2,.5,1)";label.style.transform="none";
  }
  if(turn)label.focus({preventScroll:true});
  NuageGames.announce((missed?missed+". ":"")+"À toi, "+p+". "+cur.text);
}
function markTried(){
  document.querySelectorAll(".no").forEach(e=>e.remove());
  noes=[...tried].map(g=>{const el=document.createElement("div");el.className="no";el.textContent="✕";$("world").appendChild(el);return {g,el}});
}
function place(from){
  const g=gap,ev=cur,ok=(g===0||line[g-1].ev.year<=ev.year)&&(g===line.length||ev.year<=line[g].ev.year);
  phase="busy";
  const t=makeTag(ev),b=stage.getBoundingClientRect();
  /* la nouvelle étiquette part de l'endroit où elle a été lâchée */
  const sx=b.left+b.width/2+screenX((g-.5)*step),sy=b.top+stage.querySelector("#world").offsetTop-from.height/2-12;
  t.x=clamp(from.left+from.width/2-sx,-600,600);t.y=from.top+from.height/2-sy;t.z=70;
  line.forEach(o=>{o.s+=step/2});cam+=step/2;camT=clamp(g*step,0,line.length*step);
  t.s=g*step;gap=-1;line.splice(g,0,t);
  $("hint").classList.remove("on");$("put").classList.add("hide");
  $("turn").classList.add("hide");$("reveal").classList.add("hide");
  secret(t,true);wake();NuageGames.beep(220,.08);
  later(()=>ok?right(t):wrong(t,g),650);
}
/* Tant que la réponse n'est pas dévoilée, l'étiquette ne montre pas la couleur de sa période */
function secret(t,on){
  t.secret=on;t.year.textContent=on?"?":yr(t.ev.year);
  t.el.style.setProperty("--era",on?"#ffb703":era(t.ev.year));paintBand();
}
function right(t){
  scores[P[turn%P.length]]++;placed++;count(P[turn%P.length],{ok:1,["ok@"+t.ev.label]:1});tried.clear();markTried();
  secret(t,false);t.el.classList.add("good");
  if(!calm.matches)for(let i=0;i<18;i++){
    const s=document.createElement("i"),a=Math.PI*2*i/18;s.className="spark";
    s.style.cssText=`background:${HUES[i%6]};--x:${Math.cos(a)*(90+Math.random()*70)}px;--y:${-60-Math.random()*150}px;--z:${Math.sin(a)*120}px`;
    t.el.appendChild(s);s.onanimationend=()=>s.remove();
  }
  NuageGames.beep(660,.12);later(()=>NuageGames.beep(990,.2),110);
  tell(t);
}
/* Raté : la même étiquette revient au pupitre et passe au joueur suivant, sans dévoiler la date */
function wrong(t,g){
  t.shake=1;t.el.classList.add("bad");wake();NuageGames.beep(170,.3);
  later(()=>{
    const from=t.plate.getBoundingClientRect(),loser=P[turn%P.length];
    line.splice(g,1);t.el.remove();
    tried.add(g);errors++;count(loser,{ko:1,["ko@"+t.ev.label]:1});turn++;paintBand();markTried();
    camT=clamp((g-.5)*step,camMin(),camMax());
    startTurn(from,`Raté${P.length>1?" pour "+loser:""} : pas ${where(g).toLowerCase()}`);wake();
  },750);
}
function tell(t){
  phase="reveal";drawScores();
  $("verdict").textContent="Bien placé ! "+yr(t.ev.year);
  $("expl").textContent=t.ev.explanation;
  $("next").textContent=placed<total?"Continuer →":"Voir le résultat final";
  panel("reveal");$("next").focus({preventScroll:true});
  NuageGames.announce($("verdict").textContent+". "+t.ev.explanation);
}
$("next").onclick=()=>{
  if(phase!=="reveal")return;
  line.forEach(t=>t.el.classList.remove("good"));
  turn++;if(placed<total)nextCard();else finish();
};
function finish(){
  phase="end";NuageGames.keepAwake(false);NuageGames.saveGame("frise",Object.fromEntries(P.map(p=>[p,scores[p]])),stats);
  const rk=P.slice().sort((a,b)=>scores[b]-scores[a]),top=scores[rk[0]];
  $("rank").innerHTML=rk.map(p=>`<div class="rk ${P.length>1&&scores[p]===top?'first':''}"><span>${P.length>1&&scores[p]===top?'👑 ':''}${esc(p)}</span><span>${scores[p]} pt${scores[p]>1?'s':''}</span></div>`).join("");
  /* record : le moins d'erreurs de toute la table, pour les mêmes thèmes et le même nombre d'étiquettes */
  const key="frise.erreurs."+total+"."+(chosen.slice().sort().join("+")||"tout"),best=NuageGames.store.get(key,null);
  const err=n=>n?n+" erreur"+(n>1?"s":""):"aucune erreur";
  if(best===null||errors<best){NuageGames.store.set(key,errors);$("rec").textContent=`🏆 Nouveau record sur cet appareil : ${err(errors)} pour ${total} étiquettes.`}
  else $("rec").textContent=`${total} étiquettes posées, ${err(errors)}. Record sur cet appareil : ${err(best)}.`;
  $("info").textContent="";document.body.classList.add("ended");
  drawScores();panel("end");resize();camT=0;wake();
}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{game++;phase="setup";document.body.classList.remove("playing","ended");$("game").classList.add("hide");$("setup").classList.remove("hide")};
new ResizeObserver(()=>{if(phase!=="setup"&&!drag.on)resize()}).observe(stage);

/* ------------------------------------------------------------------ */
/* Choix des thèmes                                                    */
/* ------------------------------------------------------------------ */
function drawThemes(){
  const b=(k,emoji,name,on)=>`<button type="button" data-k="${k}" aria-pressed="${on}"><span aria-hidden="true">${emoji}</span>${esc(name)}</button>`;
  $("themes").innerHTML=b("","🎲","Tout mélanger",!chosen.length)+THEMES.map(t=>b(t.key,t.emoji,t.label,chosen.includes(t.key))).join("");
}
$("themes").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  const k=b.dataset.k;
  chosen=!k?[]:chosen.includes(k)?chosen.filter(x=>x!==k):chosen.concat(k);
  NuageGames.store.set("frise.themes",chosen);drawThemes();
  $("themes").querySelector(`[data-k="${k}"]`).focus();
};

NuageGames.panel({
  rules:"Choisis un ou plusieurs thèmes, ou mélange tout. Une première étiquette est posée sur la frise. À ton tour, fais glisser la nouvelle étiquette entre deux dates, puis lâche-la.\n\nBien placée : tu gagnes un point, et la date et une explication apparaissent. Raté : la même étiquette passe au joueur suivant, et une croix marque la place déjà essayée.\n\nFais glisser la frise pour la parcourir. Tu peux aussi toucher un emplacement, puis « Poser ici ». Les dates sont des repères courants : sortie, création ou inauguration.",
  options:[{id:"etiquettes",label:"Nombre d’étiquettes",def:10,choices:[[10,"10 étiquettes"],[15,"15 étiquettes"],[20,"20 étiquettes"]]}]
});
NuageGames.boot("data/frise.json",d=>{
  THEMES=d.themes;
  ALL=d.items.map(i=>{const t=THEMES.find(t=>t.key===i.theme);return {text:i.text,year:i.year,explanation:i.explanation,emoji:i.emoji,theme:i.theme,one:t.one,label:t.label}});
  chosen=NuageGames.store.get("frise.themes",[]).filter(k=>THEMES.some(t=>t.key===k));
  drawThemes();
});
