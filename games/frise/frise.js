let E=[];  /* étiquettes des thèmes choisis, tirées de data/frise.json */
let ALL=[],THEMES=[],chosen=[];  /* chosen vide = tous les thèmes */
let P=[],pool=[],scores={},turn=0,total=0,placed=0,errors=0;
let stats={};  /* mesures de la partie, par joueur (voir NuageGames.saveGame) */
const count=(p,m)=>{stats[p]=NuageGames.tally(stats[p],m)};
let tried=new Set(),noes=[];  /* emplacements déjà ratés pour l'étiquette en cours */
/* Modes : standard | revanche (le joueur suivant peut replacer l'étiquette, +2 ou −2) | nolimit (enchaîner, points multipliés) */
const MODES=["standard","revanche","nolimit"];
let mode="standard";
let claim=null;       /* revanche : placement contestable du joueur précédent, {g, ok, name, w} */
let run=0,pot=0;      /* no limit : bonnes réponses enchaînées et points pas encore gardés */
let advance=1;        /* 0 après une revanche : celui qui vient de contester joue ensuite son propre tour */
const blocked=g=>tried.has(g)||!!claim&&claim.g===g;
const low=w=>w[0].toLowerCase()+w.slice(1);   /* « Avant 44 av. J.-C. » : seule l'initiale change */
const pts=n=>(n<0?"−":"")+Math.abs(n)+" point"+(Math.abs(n)>1?"s":"");
let line=[];          /* étiquettes posées, dans l'ordre chronologique */
let cur=null;         /* étiquette à placer */
let phase="setup";    /* setup | aim | busy | ask | reveal | end */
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
  /* la salle prend la couleur de l'époque regardée ; en fin de partie, la visite avance toute seule */
  const near=line[clamp(Math.round(cam/step),0,line.length-1)],c=near?era(near.ev.year):"";
  if(c!==tint){tint=c;$("tint").style.backgroundColor=c}
  if(tour&&!pan.on){camT=Math.max(camMin(),camT-dt*Math.max(260,camMax()/3.2));if(camT<=camMin())tour=false;moving=true}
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
const taken=g=>claim&&claim.g===g?"Choix de "+claim.name+" : ":"Déjà essayé : ";
function aim(g){
  if(g===gap)return;
  gap=g;$("hint").classList.toggle("on",g>=0);
  const no=blocked(g);$("ghost").classList.toggle("no-go",no);$("ghost").firstChild.textContent=no?"✕":"?";
  if(g>=0){$("hint").innerHTML=`<span class="${no?'no-go':''}">${esc(no?taken(g)+low(where(g)):where(g))}</span>`;if(drag.on&&NuageGames.soundOn()&&navigator.vibrate){try{navigator.vibrate(8)}catch(e){/* ignoré */}}}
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
  aim(g);$("put").classList.toggle("hide",g<0||blocked(g));$("how").classList.toggle("hide",g>=0&&!blocked(g));
  if(g>=0)NuageGames.announce((blocked(g)?taken(g):"")+where(g));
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
  /* étiquette attrapée pendant qu'elle revient au pupitre : elle se recentre sous le doigt */
  const h=drag.home;
  if(e.clientX<h.left||e.clientX>h.right||e.clientY<h.top||e.clientY>h.bottom){drag.x0=h.left+h.width/2;drag.y0=h.top+h.height/2}
  label.setPointerCapture(e.pointerId);label.classList.add("drag");wake();
};
label.onpointermove=e=>{if(drag.on&&e.pointerId===drag.id){drag.x=e.clientX;drag.y=e.clientY}};
label.onpointerup=e=>{if(!drag.on||e.pointerId!==drag.id)return;drag.x=e.clientX;drag.y=e.clientY;steer(0);release(gap>=0&&!blocked(gap))};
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
  }else if(e.key==="Enter"||e.key===" "){e.preventDefault();if(blocked(gap))return;if(gap>=0)place(label.getBoundingClientRect());else choose(nearest(0))}
  else if(e.key==="Escape")choose(-1);
};
$("put").onclick=()=>{if(phase==="aim"&&gap>=0&&!blocked(gap))place(label.getBoundingClientRect())};

/* ------------------------------------------------------------------ */
/* Parcourir la frise                                                  */
/* ------------------------------------------------------------------ */
const pan={on:false,x:0,x0:0,t:0,v:0,moved:false};
const stage=$("stage");
stage.onpointerdown=e=>{
  if(e.target.closest("#map,#up")||drag.on||e.button>0)return;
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
let tint="",tour=false;
let game=0;  /* numéro de partie : les minuteries d'une partie quittée sont ignorées */
const later=(f,ms)=>{const g=game;setTimeout(()=>{if(g===game)f()},calm.matches?Math.min(ms,350):ms)};
const panel=id=>["turn","ask","reveal","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function newGame(){
  if(mode==="revanche"&&P.length<2){drawModes("La Revanche se joue à deux au minimum : ajoute un joueur.");step3("mode");return}
  game++;
  total=NuageGames.opt("etiquettes",10);
  E=chosen.length?ALL.filter(e=>chosen.includes(e.theme)):ALL;
  const ys=E.map(e=>e.year).sort((a,b)=>a-b),at=q=>ys[Math.floor(q*ys.length)];
  bounds=[1,2,3,4,5].map(i=>at(i/6));
  P.forEach(p=>scores[p]=0);turn=placed=errors=0;stats={};gap=-1;pan.v=0;claim=null;run=pot=0;advance=1;
  pool=NuageGames.shuffle(E.slice());$("tags").innerHTML="";
  /* première étiquette : pas trop ancienne ni trop récente, pour qu'il y ait à placer des deux côtés */
  const k=pool.findIndex(e=>e.year>at(.3)&&e.year<at(.7));
  line=[makeTag(pool.splice(k<0?0:k,1)[0])];
  $("setup").classList.add("hide");$("game").classList.remove("hide");
  document.body.classList.add("playing");document.body.classList.remove("ended");
  cam=camT=0;tour=false;NuageGames.keepAwake(true);
  nextCard();resize();
}
/* Prochaine étiquette : si possible à plus de 3 ans de celles déjà posées */
function draw(){
  const k=pool.findIndex(e=>line.every(t=>Math.abs(t.ev.year-e.year)>3));
  return pool.splice(k<0?0:k,1)[0];
}
function drawScores(){
  $("scores").innerHTML=P.map((p,i)=>`<span class="${i===turn%P.length&&phase!=="end"?'on':''}">${NuageGames.avatar(p)}${esc(p)} ${String(scores[p]).replace("-","−")}${pot&&i===turn%P.length?" (+"+pot+")":""}</span>`).join("");
  const on=$("scores").querySelector(".on");if(on)$("scores").scrollLeft=on.offsetLeft-($("scores").clientWidth-on.offsetWidth)/2;
}
function nextCard(){cur=draw();tried.clear();markTried();startTurn(null,"")}
/* from : endroit d'où revient l'étiquette (après un raté ou pour une revanche) ; missed : message du raté */
function startTurn(from,missed){
  phase="aim";
  const p=P[turn%P.length];
  $("info").textContent=(placed+1)+"/"+total;
  $("who").textContent=missed&&P.length===1?"Essaie encore, "+p+" !":claim?"Revanche pour "+p+" !":run?p+", celle-ci vaut ×"+(run+1)+" !":"À toi, "+p+" !";
  $("how").textContent=missed||(claim?`Pose-la ailleurs que ${claim.name} : ${low(claim.w)}`:run?`${pts(pot)} en jeu : un raté et tu les perds`:"Fais glisser l’étiquette sur la frise");
  $("back").classList.toggle("hide",!claim);$("how").classList.toggle("missed",!!missed);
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
  NuageGames.announce((missed?missed+". ":"")+$("who").textContent+" "+cur.text+(missed?"":". "+$("how").textContent));
}
function markTried(){
  document.querySelectorAll(".no").forEach(e=>e.remove());
  noes=[...tried,...(claim?[claim.g]:[])].map(g=>{const el=document.createElement("div"),c=!tried.has(g);el.className="no"+(c?" claim":"");el.textContent=c?"?":"✕";$("world").appendChild(el);return {g,el}});
}
function place(from){
  const g=gap,ev=cur,w=where(g),ok=(g===0||line[g-1].ev.year<=ev.year)&&(g===line.length||ev.year<=line[g].ev.year);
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
  later(()=>{
    if(claim)duel(t,g,ok,w);
    /* rien à contester s'il ne reste aucune autre place libre */
    else if(mode==="revanche"&&line.length-tried.size>1)ask(t,g,ok,w);
    else judge(t,g,ok,w);
  },650);
}
/* Tant que la réponse n'est pas dévoilée, l'étiquette ne montre pas la couleur de sa période */
function secret(t,on){
  t.secret=on;t.year.textContent=on?"?":yr(t.ev.year);
  t.el.style.setProperty("--era",on?"#ffb703":era(t.ev.year));paintBand();
}
const judge=(t,g,ok,w)=>ok?right(t):wrong(t,g,`Raté${P.length>1?" pour "+P[turn%P.length]:""} : pas ${low(w)}`);
const mark=(p,t,ok,more)=>{if(!ok)errors++;const k=ok?"ok":"ko";count(p,{[k]:1,[k+"@"+t.ev.label]:1,...more})};
/* Bonne réponse au tour normal : un point, ou des points en jeu en No Limit */
function right(t){
  const p=P[turn%P.length];
  if(mode==="nolimit"){run++;pot+=run;mark(p,t,true,{"^serie":run})}
  else{scores[p]++;mark(p,t,true)}
  celebrate(t);
  tell(t,"Bien placé ! "+yr(t.ev.year),"");
}
function celebrate(t){
  placed++;tried.clear();markTried();
  secret(t,false);t.el.classList.remove("asked","bad");t.el.classList.add("good");
  if(!calm.matches)for(let i=0;i<18;i++){
    const s=document.createElement("i"),a=Math.PI*2*i/18;s.className="spark";
    s.style.cssText=`background:${HUES[i%6]};--x:${Math.cos(a)*(90+Math.random()*70)}px;--y:${-60-Math.random()*150}px;--z:${Math.sin(a)*120}px`;
    t.el.appendChild(s);s.onanimationend=()=>s.remove();
  }
  NuageGames.beep(660,.12);later(()=>NuageGames.beep(990,.2),110);NuageGames.tap(20);
  /* la plaque rebondit en se posant */
  NuageGames.fx(t.plate.firstElementChild,[{transform:"none"},{transform:"translateY(-16px) scaleY(1.05)",offset:.3},{transform:"translateY(0) scaleY(.93)",offset:.6},{transform:"none"}],420);
}
/* Raté : la même étiquette revient au pupitre et passe au joueur suivant, sans dévoiler la date */
function wrong(t,g,msg,done){
  t.shake=1;t.el.classList.remove("asked");t.el.classList.add("bad");wake();NuageGames.beep(170,.3);
  later(()=>{
    const from=t.plate.getBoundingClientRect();
    line.splice(g,1);t.el.remove();tried.add(g);
    if(!done)mark(P[turn%P.length],t,false);
    if(pot)msg+=` · ${pts(pot)} perdu${pot>1?"s":""}`;
    run=pot=0;turn++;paintBand();markTried();
    camT=clamp((g-.5)*step,camMin(),camMax());
    startTurn(from,msg);wake();
  },750);
}

/* ---------- Mode Revanche ---------- */
/* L'étiquette est posée mais sa date reste cachée : le joueur suivant accepte ou conteste */
function ask(t,g,ok,w){
  const a=P[turn%P.length],b=P[(turn+1)%P.length];
  claim={t,g,ok,w,name:a};phase="ask";t.el.classList.add("asked");
  $("askwho").textContent=b+", tu es d’accord ?";
  $("asktext").textContent=`${a} a posé « ${t.ev.text} » ${low(w)}.`;
  panel("ask");$("agree").focus({preventScroll:true});
  NuageGames.announce($("askwho").textContent+" "+$("asktext").textContent);
}
$("agree").onclick=()=>{
  if(phase!=="ask")return;
  const c=claim;claim=null;phase="busy";$("ask").classList.add("hide");judge(c.t,c.g,c.ok,c.w);
};
$("contest").onclick=()=>{
  if(phase!=="ask")return;
  const from=claim.t.plate.getBoundingClientRect();
  line.splice(claim.g,1);claim.t.el.remove();turn++;
  camT=clamp((claim.g-.5)*step,camMin(),camMax());
  paintBand();markTried();startTurn(from,"");wake();
};
/* Le joueur renonce à sa revanche : l'étiquette reprend la place choisie par le précédent */
$("back").onclick=()=>{
  if(phase!=="aim"||!claim||drag.on)return;
  const c=claim,t=makeTag(cur);
  aim(-1);phase="busy";claim=null;turn--;$("turn").classList.add("hide");
  t.s=c.g*step;line.splice(c.g,0,t);secret(t,true);markTried();drawScores();
  camT=clamp(c.g*step,camMin(),camMax());wake();
  later(()=>judge(t,c.g,c.ok,c.w),500);
};
function duel(t,g,ok,w){
  const c=claim,a=c.name,b=P[turn%P.length];claim=null;markTried();
  if(c.ok){          /* le précédent avait raison : l'étiquette retourne à sa place */
    scores[a]++;scores[b]-=2;mark(a,t,true);mark(b,t,false,{rv:1});
    t.shake=1;t.el.classList.add("bad");wake();NuageGames.beep(170,.3);
    later(()=>{
      line.splice(g,1);line.splice(c.g,0,t);t.travel=true;t.hop=1;t.el.classList.remove("bad");
      camT=clamp(c.g*step,camMin(),camMax());paintBand();wake();
      later(()=>{advance=0;celebrate(t);tell(t,`${a} avait raison ! ${yr(t.ev.year)}`,`+1 point pour ${a}, −2 points pour ${b}`)},900);
    },750);
  }else if(ok){      /* revanche gagnée */
    scores[b]+=2;mark(a,t,false);mark(b,t,true,{rv:1,rg:1});
    advance=0;celebrate(t);tell(t,`Revanche gagnée ! ${yr(t.ev.year)}`,`+2 points pour ${b}`);
  }else{             /* tous les deux se trompent : l'étiquette passe au joueur d'après */
    scores[b]-=2;mark(a,t,false);mark(b,t,false,{rv:1});tried.add(c.g);
    wrong(t,g,`Raté pour ${a} et ${b} (−2) : ni ${low(c.w)}, ni ${low(w)}`,true);
  }
}

function tell(t,verdict,gain){
  const more=placed<total,go=mode==="nolimit"&&more;
  phase="reveal";drawScores();
  if(mode==="nolimit")gain=go?`${pts(pot)} en jeu`:`+${pts(pot)}`;
  $("verdict").textContent=verdict;$("gain").textContent=gain;$("gain").classList.toggle("hide",!gain);
  $("expl").textContent=t.ev.explanation;
  $("next").textContent=!more?"Voir le résultat final":go?`Continuer : ×${run+1}`:"Continuer";
  $("bank").textContent="Garder "+pts(pot);$("bank").classList.toggle("hide",!go);
  panel("reveal");$("next").focus({preventScroll:true});
  NuageGames.announce(verdict+". "+(gain?gain+". ":"")+t.ev.explanation);
}
const bank=()=>{scores[P[turn%P.length]]+=pot;run=pot=0};
/* No Limit : « Continuer » garde la main et remet les points en jeu, « Garder » les encaisse et passe la main */
function goOn(stay){
  if(phase!=="reveal")return;
  line.forEach(t=>t.el.classList.remove("good"));
  if(!stay||placed>=total){bank();turn+=advance}
  advance=1;
  if(placed<total)nextCard();else finish();
}
$("next").onclick=()=>goOn(mode==="nolimit");
$("bank").onclick=()=>goOn(false);
function finish(){
  phase="end";NuageGames.keepAwake(false);NuageGames.saveGame("frise",Object.fromEntries(P.map(p=>[p,scores[p]])),stats);
  const rk=P.slice().sort((a,b)=>scores[b]-scores[a]),top=scores[rk[0]];
  $("rank").className="rows";$("rank").innerHTML=rk.map(p=>`<div class="rw ${P.length>1&&scores[p]===top?'top':''}">${NuageGames.avatar(p)}<span class="n">${esc(p)}</span><span class="v">${pts(scores[p])}</span></div>`).join("");
  /* record : le moins d'erreurs de toute la table, pour le même mode, les mêmes thèmes et le même nombre d'étiquettes */
  const key="frise.erreurs."+(mode==="standard"?"":mode+".")+total+"."+(chosen.slice().sort().join("+")||"tout"),best=NuageGames.store.get(key,null);
  const err=n=>n?n+" erreur"+(n>1?"s":""):"aucune erreur";
  if(best===null||errors<best){NuageGames.store.set(key,errors);$("rec").textContent=`Nouveau record sur cet appareil : ${err(errors)} pour ${total} étiquettes.`}
  else $("rec").textContent=`${total} étiquettes posées, ${err(errors)}. Record sur cet appareil : ${err(best)}.`;
  $("info").textContent="";document.body.classList.add("ended");
  drawScores();panel("end");resize();
  /* dernière visite : de l'étiquette la plus récente à la plus ancienne ; un geste l'arrête */
  if(calm.matches)camT=0;else{cam=camT=camMax();tour=true}
  wake();NuageGames.confetti(["#ffb703","#7ee7f5","#fff4dc"]);
}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{game++;phase="setup";document.body.classList.remove("playing","ended");$("game").classList.add("hide");$("setup").classList.remove("hide")};

/* ------------------------------------------------------------------ */
/* Vue d'en haut : toute la frise déroulée en lacets sur un plan       */
/* incliné, les étiquettes debout dessus                               */
/* ------------------------------------------------------------------ */
const over=$("over"),TILT=38*Math.PI/180;
function drawOver(){
  const n=line.length,w=over.clientWidth-20,h=over.clientHeight-$("overbar").offsetHeight-16;
  /* nombre de colonnes qui donne les plus grandes étiquettes */
  let cols=1,u=0;
  for(let c=1;c<=n;c++){const k=Math.min(w/(c*1.16+.9),h/(Math.ceil(n/c)*1.8),165);if(k>=u){u=k;cols=c}}
  const rows=Math.ceil(n/cols),gapX=u*1.16,left=u*.45,pitch=u*1.8/Math.cos(TILT),rib=u*.36,pw=cols*gapX+left*2,ph=rows*pitch;
  const pos=line.map((t,i)=>{const r=Math.floor(i/cols),k=i%cols,dir=r%2?-1:1;return {r,dir,x:left+gapX*((dir>0?k:cols-1-k)+.5),y:(r+1)*pitch-rib*.7}});
  const color=line.map((t,i)=>era((t.secret?line[i-1]||line[i+1]:t).ev.year));
  let path="",marks="";
  const chev=(x,y,a)=>{marks+=`<path d="M-4-7 4 0-4 7" transform="translate(${x} ${y}) rotate(${a}) scale(${u/110})"/>`};
  pos.forEach((p,i)=>{
    const a=p.x-p.dir*gapX/2,b=p.x+p.dir*gapX/2,next=pos[i+1],turn=next&&next.r!==p.r;
    path+=`<path stroke="${color[i]}" d="M${a} ${p.y}H${b}${turn?`A${left*.6} ${pitch/2} 0 0 ${p.dir>0?1:0} ${b} ${next.y}`:""}"/>`;
    if(!next)path+=`<path stroke="none" fill="${color[i]}" d="M${b} ${p.y-rib*.85}l${p.dir*rib*.9} ${rib*.85}l${-p.dir*rib*.9} ${rib*.85}z"/>`;
    else if(turn)chev(b+p.dir*left*.6,p.y+pitch/2,90);
    else chev(b,p.y,p.dir>0?0:180);
  });
  const css=over.style;
  css.setProperty("--cw",u+"px");css.setProperty("--ch",u*1.24+"px");css.setProperty("--fs",clamp(u/9.2,7.5,19)+"px");css.setProperty("--rib",rib+"px");
  over.classList.toggle("small",u<104);
  $("cam").style.cssText=`width:${pw}px;height:${ph}px`;$("fit").style.transform="none";
  $("plane").innerHTML=`<svg width="${pw}" height="${ph}" fill="none" stroke-width="${rib}" aria-hidden="true">${path}<g stroke="#0b2029" stroke-width="3" stroke-opacity=".6" stroke-linecap="round" stroke-linejoin="round">${marks}</g></svg>`+
    line.map((t,i)=>`<div class="spot" style="left:${pos[i].x}px;top:${pos[i].y}px;--era:${color[i]}"><button type="button" data-i="${i}" aria-label="${esc(t.ev.text)}, ${t.secret?"date cachée":yr(t.ev.year)}">${face(t.ev)}</button><b class="${!t.secret&&t.ev.year<0?"bc":""}">${t.secret?"?":yr(t.ev.year)}</b></div>`).join("");
  /* cadrage exact : on mesure le résultat en perspective, puis on le centre et on l'ajuste */
  const o=$("fit").getBoundingClientRect(),q=[...$("plane").querySelectorAll("button,svg path")].map(e=>e.getBoundingClientRect());
  const x0=Math.min(...q.map(b=>b.left)),x1=Math.max(...q.map(b=>b.right)),y0=Math.min(...q.map(b=>b.top)),y1=Math.max(...q.map(b=>b.bottom))+rib/2;
  const k=Math.min(w/(x1-x0+rib),h/(y1-y0),1.2),b=over.getBoundingClientRect(),top=$("overbar").offsetHeight;
  $("fit").style.transform=`translate(${b.left+b.width/2-o.left-k*((x0+x1)/2-o.left)}px,${b.top+top+(b.height-top)/2-o.top-k*((y0+y1)/2-o.top)}px) scale(${k})`;
}
$("up").onclick=()=>{
  if(phase==="busy"||drag.on||!line.length)return;
  over.showModal();drawOver();$("overx").focus();
  if(calm.matches)return;
  /* la caméra s'élève, puis les étiquettes se redressent une à une */
  $("plane").animate([{transform:"rotateX(80deg) scale(.7)",opacity:0},{transform:getComputedStyle($("plane")).transform,opacity:1}],{duration:650,easing:"cubic-bezier(.2,.8,.3,1)"});
  $("plane").querySelectorAll("button").forEach((b,i)=>b.animate([{transform:"rotateX(-100deg)",opacity:0},{transform:getComputedStyle(b).transform,opacity:1}],{duration:420,delay:180+i*28,fill:"backwards",easing:"cubic-bezier(.2,1.3,.5,1)"}));
};
$("overx").onclick=()=>over.close();
$("plane").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  over.close();pan.v=0;camT=clamp(b.dataset.i*step,camMin(),camMax());wake();
};
addEventListener("resize",()=>{if(over.open)drawOver()});

/* La taille des étiquettes dépend de la scène et le pupitre de celle des étiquettes : on ignore les écarts de 3 px, sinon l'arrondi peut osciller sans fin */
new ResizeObserver(()=>{if(phase!=="setup"&&!drag.on&&(stage.clientWidth!==W||Math.abs(stage.clientHeight-H)>3))resize()}).observe(stage);

/* ------------------------------------------------------------------ */
/* Préparation : joueurs, mode et thèmes, un onglet à la fois ; « Entrer » toujours visible */
/* ------------------------------------------------------------------ */
function step3(k){
  document.querySelectorAll("#steps button").forEach(b=>{const on=b.dataset.s===k;b.setAttribute("aria-selected",on);b.tabIndex=on?0:-1;$("p-"+b.dataset.s).classList.toggle("hide",!on)});
}
function recap(){
  $("v-players").textContent=P.length||"aucun";
  $("v-mode").textContent={standard:"Standard",revanche:"Revanche",nolimit:"No Limit"}[mode];
  $("v-themes").textContent=chosen.length?chosen.length+" sur "+THEMES.length:"tous";
}
$("steps").onclick=e=>{const b=e.target.closest("button");if(b)step3(b.dataset.s)};
$("steps").onkeydown=e=>{
  if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;
  const b=[...$("steps").children],i=b.findIndex(x=>x.tabIndex===0),n=b[(i+(e.key==="ArrowRight"?1:2))%3];step3(n.dataset.s);n.focus();
};
new MutationObserver(recap).observe($("chips"),{childList:true});
step3("players");

/* ------------------------------------------------------------------ */
/* Choix du mode                                                       */
/* ------------------------------------------------------------------ */
function drawModes(warn){
  document.querySelectorAll("#modes button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===mode));
  $("modewarn").textContent=warn||"";recap();
}
$("modes").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  mode=b.dataset.m;NuageGames.store.set("frise.mode",mode);drawModes();
};
mode=NuageGames.store.get("frise.mode",mode);if(!MODES.includes(mode))mode="standard";
drawModes();

/* ------------------------------------------------------------------ */
/* Choix des thèmes                                                    */
/* ------------------------------------------------------------------ */
function drawThemes(){
  const b=(k,emoji,name,on)=>`<button type="button" data-k="${k}" aria-pressed="${on}"><span aria-hidden="true">${NuageGames.icon(emoji)}</span>${esc(name)}</button>`;
  $("themes").innerHTML=b("","🎲","Tout mélanger",!chosen.length)+THEMES.map(t=>b(t.key,t.emoji,t.label,chosen.includes(t.key))).join("");recap();
}
$("themes").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  const k=b.dataset.k;
  chosen=!k?[]:chosen.includes(k)?chosen.filter(x=>x!==k):chosen.concat(k);
  NuageGames.store.set("frise.themes",chosen);drawThemes();
  $("themes").querySelector(`[data-k="${k}"]`).focus();
};

NuageGames.panel({
  rules:{
    but:"Placer chaque étiquette au bon endroit sur la frise du temps.",
    pas:[
      ["Choisis","Un ou plusieurs thèmes, ou mélange tout. Une première étiquette est posée sur la frise."],
      ["Place","À ton tour, fais glisser la nouvelle étiquette entre deux dates, puis lâche-la."],
      ["Bien placée","Tu gagnes un point, et la date et une explication apparaissent."],
      ["Raté","La même étiquette passe au joueur suivant, et une croix marque la place déjà essayée."]
    ],
    plus:[
      ["Mode Revanche","La date reste cachée et le joueur suivant peut contester en replaçant l’étiquette ailleurs. S’il a raison, il gagne 2 points ; sinon, il en perd 2."],
      ["Mode No Limit","Après une bonne réponse, tu peux garder tes points ou continuer. La 2ᵉ étiquette vaut 2 points, la 3ᵉ en vaut 3, etc. Un raté fait perdre les points en jeu."],
      ["Se déplacer sur la frise","Fais glisser la frise pour la parcourir. Le bouton « Vue d’en haut » montre toutes les étiquettes posées. Tu peux aussi toucher un emplacement, puis « Poser ici »."],
      ["Les dates","Ce sont des repères courants : sortie, création ou inauguration."]
    ]
  },
  options:[{id:"etiquettes",label:"Nombre d’étiquettes",def:10,choices:[[10,"10 étiquettes"],[15,"15 étiquettes"],[20,"20 étiquettes"]]}]
});
NuageGames.boot("data/frise.json",d=>{
  THEMES=d.themes;
  ALL=d.items.map(i=>{const t=THEMES.find(t=>t.key===i.theme);return {text:i.text,year:i.year,explanation:i.explanation,emoji:i.emoji,theme:i.theme,one:t.one,label:t.label}});
  chosen=NuageGames.store.get("frise.themes",[]).filter(k=>THEMES.some(t=>t.key===k));
  drawThemes();
});
