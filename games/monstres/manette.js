/*
 * Monstres en ville, téléphone d'équipe : votre monstre vu de dos, et ses commandes. Une moitié pour les jambes, l'autre pour les bras.
 * Le décor n'est qu'un décor, sans les vraies rues. L'adversaire y apparaît seulement quand il est devant et tout près ; plus loin, il faut regarder la ville.
 * Seuls les gestes partent au serveur.
 */
const Manette=(()=>{
  const $=id=>document.getElementById(id),PI=Math.PI,cv=$("dos"),box=$("ctl"),legs=$("legs"),arms=$("arms"),ringEl=$("ring"),knob=$("knob"),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let S,tried=false,g=null,on=false,raf=0,last=0,T=0,round=-1,seen=0,waitEnd=0,bip=0,jumpEnd=0,timer=0,quality=1,slow=16,frames=0,hintT=0;
  let stick={x:0,y:0},sent="",sentAt=0,keys={},swats=new Set(),holds=[false,false],chargeAt=0,fired=0,road=0,lean=0,shake=0,shots=[],dust=[];
  let m=Monde.pose();Object.assign(m,{armT:[0,0],airLeft:0});let near=0,nearK=0,helis=new Map(),fly=null,foe=null;
  const live=()=>g&&g.phase==="duel"&&!g.paused&&Date.now()>=waitEnd,send=o=>room.send({...o,r:g.round});
  const ready=()=>live()&&!g.down&&!g.beam&&!g.charge;

  /* ---------- Jambes : le pouce tire le monstre ---------- */
  let lp=null;
  const steer=(x,y)=>{const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}stick={x,y};knob.style.transform=`translate(${x*46}px,${y*46}px)`;ringEl.classList.toggle("go",d>.15);push()};
  /** Au plus dix envois par seconde, et toujours le dernier. */
  function push(){
    if(!live())return;const x=Math.round(stick.x*20)/20,y=Math.round(stick.y*20)/20,k=x+","+y;if(k===sent)return;const n=Date.now(),still=!x&&!y;
    if(still||n-sentAt>95){sent=k;sentAt=n;send({t:"go",x,y})}
  }
  legs.addEventListener("pointerdown",e=>{if(e.target.closest("button")||lp||tap(e))return;e.preventDefault();const r=ringEl.getBoundingClientRect();lp={id:e.pointerId,x:clamp(e.clientX,r.left+20,r.right-20),y:clamp(e.clientY,r.top+20,r.bottom-20)};lp.x=(r.left+r.right)/2;lp.y=(r.top+r.bottom)/2;try{legs.setPointerCapture(e.pointerId)}catch(x){/* doigt déjà levé */}move(e)});
  const move=e=>{if(lp&&e.pointerId===lp.id)steer((e.clientX-lp.x)/58,(e.clientY-lp.y)/58)};
  legs.addEventListener("pointermove",move);["pointerup","pointercancel","lostpointercapture"].forEach(t=>legs.addEventListener(t,e=>{if(lp&&e.pointerId===lp.id){lp=null;steer(0,0)}}));
  const press=(el,f)=>{el.addEventListener("pointerdown",e=>{if(e.button)return;e.preventDefault();e.stopPropagation();if(!tap(e))f(e)});el.addEventListener("click",e=>{if(!e.detail)f(e)})};
  const jump=()=>{if(!ready())return;const l=jumpEnd-Date.now();if(l>0)return hint(`Bond prêt dans ${Math.ceil(l/1000)} s`);send({t:"jump"});m.airLeft=.65;jumpEnd=Date.now()+5000;Son("bond");NG.tap(20)};
  press($("jump"),jump);

  /* ---------- Bras : toucher, balayer, tenir ---------- */
  const fingers=new Map();let guard=false;
  const setGuard=v=>{if(guard===v)return;guard=v;send({t:"guard",on:v});if(v){Son("clic");NG.tap(12)}};
  const hit=k=>{if(!ready())return;if(g.carry)return hint("Balayez vers le haut pour lancer");m.armT[k]=1;Son("vent");NG.tap(14);send({t:"hit",k})};
  const lancer=()=>{if(!ready())return;m.armT=[1,1];fly={k:g.carry,t:0};m.k=0;m.carry=0;g.carry=0;Son("lance");NG.tap(40);send({t:"throw"})};
  const grab=()=>{if(!ready()||g.carry)return;send({t:"grab"});if(!g.near)m.armT=[.5,.5]};
  arms.addEventListener("pointerdown",e=>{
    if(e.button||tap(e)||e.target.closest("button"))return;e.preventDefault();try{arms.setPointerCapture(e.pointerId)}catch(x){/* doigt déjà levé */}
    const r=arms.getBoundingClientRect(),f={x:e.clientX,y:e.clientY,k:e.clientX<r.left+r.width/2?0:1};if(swatAt(e.clientX,e.clientY))f.done=true;
    f.hold=setTimeout(()=>{if(!f.done&&ready()&&!g.carry){f.done=f.guard=true;setGuard(true)}},190);fingers.set(e.pointerId,f);
  });
  arms.addEventListener("pointermove",e=>{const f=fingers.get(e.pointerId);if(!f)return;if(swatAt(e.clientX,e.clientY)){f.done=true;return}if(f.done)return;const d=f.y-e.clientY;if(d>32){f.done=true;g&&g.carry?lancer():hit(f.k)}else if(d<-36){f.done=true;grab()}});
  const lift=e=>{const f=fingers.get(e.pointerId);if(!f)return;clearTimeout(f.hold);fingers.delete(e.pointerId);if(f.guard&&![...fingers.values()].some(x=>x.guard))setGuard(false);else if(!f.done&&e.type==="pointerup")hit(f.k)};
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>arms.addEventListener(t,lift));

  /* ---------- À terre : tout le monde tape ---------- */
  function tap(e){if(!g||!g.down||g.phase!=="duel"||g.paused)return false;e.preventDefault?.();e.stopPropagation?.();g.down=Math.max(1,g.down-1);send({t:"up"});Son("clic",20);NG.tap(8);$("dn").textContent=g.down;NG.fx($("dn"),[{transform:"scale(1.4)"},{transform:"none"}],110);shake=Math.max(shake,.25);return true}
  $("down").addEventListener("pointerdown",tap);

  /* ---------- Souffle : une main dans chaque moitié ---------- */
  const pads=[$("hold0"),$("hold1")];
  function setHold(i,v){if(holds[i]===v)return;holds[i]=v;pads[i].classList.toggle("in",v);if(v){NG.tap(15);Son("clic")}const both=holds[0]&&holds[1];
    if(both&&live()&&!chargeAt&&g.rage>=100&&!g.down){chargeAt=Date.now();if(guard)setGuard(false);send({t:"charge",on:true});Son("charge")}
    if(!both&&chargeAt){chargeAt=0;if(!fired)send({t:"charge",on:false})}
    if(v&&!both)hint(i?"Aux jambes de tenir aussi !":"Aux bras de tenir aussi !")}
  pads.forEach((p,i)=>{let id=null;p.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();if(tap(e))return;id=e.pointerId;try{p.setPointerCapture(id)}catch(x){/* doigt déjà levé */}setHold(i,true)});["pointerup","pointercancel","lostpointercapture"].forEach(t=>p.addEventListener(t,e=>{if(e.pointerId===id){id=null;setHold(i,false)}}));p.addEventListener("contextmenu",e=>e.preventDefault())});

  /* ---------- Hélicoptères : on les gifle vers l'autre téléphone ---------- */
  function swat(h){swats.add(h.id);h.gone=0;Son("cloc");NG.tap(40);shake=Math.max(shake,.4);m.armT[h.sx<.5?0:1]=1;send({t:"swat",id:h.id});hint("Renvoyé chez l’adversaire !")}
  function swatAt(x,y){if(!live()||g.down)return false;const r=cv.getBoundingClientRect();for(const h of helis.values())if(h.gone===undefined&&h.in<=0&&!swats.has(h.id)&&Math.hypot(x-r.left-h.sx*r.width,y-r.top-h.sy*r.height)<56){swat(h);return true}return false}

  /* clavier, pour jouer sur un ordinateur */
  const DIR={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],z:[0,-1],w:[0,-1],s:[0,1],q:[-1,0],a:[-1,0],d:[1,0]};
  function key(e,down){
    if(!on||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.length===1?e.key.toLowerCase():e.key;
    if(DIR[k]){e.preventDefault();keys[k]=down;let x=0,y=0;for(const i in keys)if(keys[i]){x+=DIR[i][0];y+=DIR[i][1]}steer(x,y);return}
    if(k==="r"){setHold(0,down);setHold(1,down)}if(k==="e")ready()||!down?setGuard(down):0;if(!down)return;if(tap(e))return;
    if(k==="f")hit(0);if(k==="j")hit(1);if(k==="g")grab();if(k==="t"&&g&&g.carry)lancer();if(k==="b")jump();if(k==="h"){const h=[...helis.values()].find(h=>h.gone===undefined&&h.in<=0&&!swats.has(h.id));if(h)swat(h)}
  }
  addEventListener("keydown",e=>key(e,true));addEventListener("keyup",e=>key(e,false));

  /* ---------- Affichage ---------- */
  function hint(t){clearTimeout(hintT);const h=$("ahint");h.textContent=t;h.hold=true;NG.fx(h,[{transform:"scale(.9)"},{transform:"none"}],140);hintT=setTimeout(()=>{h.hold=false;draw()},1500)}
  function draw(){
    if(!g||g.phase!=="duel")return;const full=g.rage>=100&&!g.beam&&!g.down;
    box.classList.toggle("full",full);box.classList.toggle("charge",!!chargeAt);$("rage").style.transform=`scaleX(${g.rage/100})`;$("down").classList.toggle("hide",!g.down);if(g.down)$("dn").textContent=g.down;
    if(!$("ahint").hold)$("ahint").textContent=chargeAt||g.beam?"Visez avec les jambes !":g.rage>=100?`Rage pleine ! Tenez les deux boutons ensemble : « ${mon(g.side[g.team]).att} »`:[...helis.values()].some(h=>h.in<=0&&h.gone===undefined)?"Un hélicoptère ! Balayez-le":g.carry?"Visez avec les jambes, puis balayez vers le haut":g.near?`${g.near>2?"Tour":"Immeuble"} à portée : balayez vers le bas pour l’arracher`:"Touchez pour frapper, tenez pour bloquer";
    $("ahint").classList.toggle("hot",!!(g.near&&!g.carry));
  }
  function clock(){
    if(!g||g.phase!=="duel")return;const n=Date.now(),l=jumpEnd-n;push();$("jump").firstElementChild.style.transform=`scaleY(${clamp(l/5000,0,1)})`;
    const w=Math.ceil((waitEnd-n)/1000),c=$("count");if(w>0&&!g.paused){c.className=w>3?"wait":"";if(w!==bip)c.innerHTML=w>3?`<div>${monImg(g.side[g.team])}<p>Regardez la ville</p></div>`:"";if(w<4&&w!==bip){Son("bip");NG.tap(20)}if(w<4)NG.text(c,w);bip=w}
    else if(bip){bip=0;c.className="go";c.textContent="GO !";Son("go");setTimeout(()=>{c.className="hide"},600);if(stick.x||stick.y){sent="";push()}}
    if(chargeAt&&!fired){const q=clamp((n-chargeAt)/1000,0,1);pads.forEach(p=>p.style.setProperty("--q",q));if(q>=1){fired=n;send({t:"beam"});Son("souffle");cri(g.side[g.team]);NG.tap(400);shake=1}}else pads.forEach(p=>p.style.setProperty("--q",0));
    if(fired&&n-fired>1500){fired=0;chargeAt=0}
  }

  /* ---------- Le monstre, vu de dos ---------- */
  const quake=v=>{shake=Math.max(shake,v)};
  function size(){const r=box.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1)*quality;cv.width=Math.max(2,r.width*d);cv.height=Math.max(2,r.height*d)}
  function frame(ts){
    if(!on)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||.016);
    if(last&&document.visibilityState==="visible"){slow=slow*.95+(ts-last)*.05;if(++frames>90&&slow>30&&quality>.45){quality-=.18;frames=0;slow=16;size()}}last=ts;if(!g)return;T+=dt;m.t=T;
    const d=Math.hypot(stick.x,stick.y),walk=live()&&!g.down&&!g.beam&&!g.charge&&m.airLeft<=0&&d>.15,sp=walk?d*(g.carry?.72:guard?.45:1):0;m.go+=(sp-m.go)*Math.min(1,dt*9);const w0=m.walk;m.walk+=m.go*dt*7;road+=(m.go+(m.airLeft>0?1.8:0))*dt*2.600;lean+=((walk?stick.x:0)-lean)*Math.min(1,dt*6);
    if(m.go>.3&&Math.floor(w0/PI)!==Math.floor(m.walk/PI)){NG.tap(12);quake(.06);Son("pas",150);for(let i=0;i<3;i++)dust.push({x:Math.random()-.5,z:.2,s:.4,t:0})}
    if(m.airLeft>0){m.airLeft-=dt;m.h=Math.sin(PI*clamp(1-m.airLeft/.65,0,1))*2.200;if(m.airLeft<=0){quake(.6);NG.tap(60);Son("casse");m.squash=.3;for(let i=0;i<14;i++)dust.push({x:(Math.random()-.5)*3,z:(Math.random()-.5)*2,s:1,t:0})}}else m.h=0;
    for(const i of [0,1]){m.armT[i]=Math.max(0,m.armT[i]-dt*3.600);const q=1-m.armT[i];m.arm[i]=m.armT[i]?q<.25?q*4:1-(q-.25)/.75:0}
    const ch=chargeAt&&!fired;m.guard+=((guard?1:0)-m.guard)*Math.min(1,dt*14);m.k=g.carry||0;m.carry+=((m.k?1:0)-m.carry)*Math.min(1,dt*8);m.down+=((g.down?1:0)-m.down)*Math.min(1,dt*7);m.charge+=((ch?1:0)-m.charge)*Math.min(1,dt*(ch?1.700:8));m.mouth+=((g.beam||fired?1:ch?.5:0)-m.mouth)*Math.min(1,dt*10);m.flash=Math.max(0,m.flash-dt*4);m.squash=Math.max(0,m.squash-dt*1.300);shake=Math.max(0,shake-dt*1.700);
    if(!S)return;
    S.begin();S.push().move(0,-1.6,0).size(120,1,120);S.box("#ffffff",5);S.pop();m.x=0;m.z=0;m.a=-PI/2+lean*.55;const q=road%2.500,row=Math.floor(road/2.500);
    S.push().move(0,0,q);S.push().move(0,-.5,-2.500).size(10,1,25);S.box("#888888",4);S.pop();for(const s of [-1,1])for(let k=0;k<7;k++){const id=((k-row)*2+(s>0?1:0)+4000)%997,v=Monde.H(id,1)<.45?2:Monde.H(id,2)<.4?3:1;S.push().move(s*3.750-LOTX(0),0,3.750-k*2.500-LOTZ(0));if(v===1){S.push().move(LOTX(0),.4,LOTZ(0)).size(1.4,.7,1.4);S.box(Monde.WALL[id%8],1);S.pop();S.push().move(LOTX(0),1.050,LOTZ(0)).size(1.7,.6,1.7);S.pyr("#d9482f");S.pop()}else{S.push().move(LOTX(0),0,LOTZ(0));Monde.tower(S,0,0,0,v,v,id,0);S.pop()}S.pop()}S.pop();
    for(let k=0;k<7;k++)for(const s of [-1,1]){const id=((k-row)*2+(s>0?1:0)+4000)%997;if(Monde.H(id,9)<.6){S.push().move(s*1.250,.04,3.750-k*2.500+q).size(1.7,.06,1.7);S.box(Monde.H(id,10)<.7?"#86cc5c":"#d8c49a");S.pop()}}
    /* le bâtiment à portée se dresse devant le monstre */
    nearK+=((g.near&&!g.carry&&!(g.foe&&g.foe.r<2.6)?1:0)-nearK)*Math.min(1,dt*9);if(g.near)near=g.near;if(nearK>.03){S.push().move(0,(nearK-1)*3,-2.500);S.tint("#ffffff",.16+.12*Math.sin(T*9));Monde.tower(S,0,0,0,near,near,5,0);S.tint("#fff",0);S.pop()}
    if(fly){fly.t+=dt;if(fly.t>.8)fly=null;else{S.push().move(0,3+fly.t*5,-1-fly.t*17).turnX(-fly.t*7).size(.95);Monde.tower(S,0,-1,0,fly.k,fly.k,m.seed||5,0);S.pop()}}
    rival(dt);
    const o=Monde.monster(S,mon(g.side[g.team]).look,m,m.seed||5),col=mon(g.side[g.team]).b;let beam=null;
    if(m.charge>.05){for(let i=0;i<14;i++){const a=i*2.400+T*2,q=1-(T*1.700+i/14)%1,r=q*3.200;S.glow(o[0]+Math.cos(a)*r,o[1]+Math.sin(a)*r,o[2],.25*(1-q)+.12,col,m.charge)}S.glow(o[0],o[1]+.2,o[2],m.charge*1.900,col)}
    if(g.beam||fired){beam=[0,o[2],m.a,18];quake(.3);S.push().move(o[0]+Math.cos(m.a)*9,o[1],o[2]+Math.sin(m.a)*9).turnY(m.a).turnZ(-PI/2).size(.6,18,.6);S.tube("#ffffff",3);S.pop();for(let i=0;i<34;i++){const q=i*.5;S.glow(o[0]+Math.cos(m.a)*q,o[1],o[2]+Math.sin(m.a)*q,1.200+Math.sin(q*3-T*30)*.2,col,.55)}}
    else if(g.rage>=100)for(let i=0;i<6;i++){const q=(T*.9+i/6)%1,a=i*2.500;S.glow(Math.cos(a)*1.200,.3+q*3,Math.sin(a)*1.200,.32*(1-q),col,.9)}
    helis.forEach((h,k)=>{h.in=(h.end-Date.now())/1000;if(h.gone!==undefined){h.gone+=dt;if(h.gone>.7)return helis.delete(k)}const c=1-clamp(h.in/1.200,0,1),z=.3+Math.sin(T*1.300+h.id)*.5,x=Math.sin(T*1.100+h.id*2)*1.350,y=3.500+Math.sin(T*2.300+h.id)*.22,u=h.gone?h.gone*h.gone*26:0;h.x=x*c+(1-c)*8;h.y=y+(1-c)*2+u*.5;h.z=z-(1-c)*6-u*1.500;
      if(c>0){S.push().move(h.x,h.y,h.z).size(.95);Monde.heli(S,0,0,0,PI/2+Math.sin(T+h.id)*.7+(h.gone||0)*20,T);S.pop();if(c>.95&&h.gone===undefined)S.glow(h.x,h.y,h.z,1.050+.15*Math.sin(T*10),"#ff5a3a",.75,true)}});
    shots=shots.filter(s=>(s.t+=dt*3)<1);shots.forEach(s=>{const y=3.300-s.t*1.700;S.push().move(s.x*(1-s.t),y,.4).size(.14);S.ball("#ffb01f",3);S.pop();S.glow(s.x*(1-s.t),y,.4,.5,"#ff8a1f")});
    dust=dust.filter(p=>(p.t+=dt*1.300)<1);dust.forEach(p=>{S.push().move(p.x*(1+p.t),.2+p.t*.6,p.z+p.t*.6).size(p.s*(1-p.t));S.ball("#e0d3c2");S.pop()});
    /* le monstre se tient au milieu de la moitié « bras » */
    const land=box.clientWidth>box.clientHeight,sh=NG.calm()?0:shake*.16,A=box.clientWidth/box.clientHeight,r=(a,b)=>a+Math.random()*(b-a),cam=land?{x:-2.300*Math.min(1.200,A/2),y:1.500,z:-.6,dist:7.600,pitch:.5}:{x:0,y:.35,z:-.3,dist:Math.max(9.600,6.200/A),pitch:.62};
    S.end({x:cam.x+r(-sh,sh),y:cam.y+r(-sh,sh),z:cam.z,yaw:0,pitch:cam.pitch,dist:cam.dist,fov:.82,roll:-lean*.035+r(-sh,sh)*.1},{poils:quality<.8?4:6,time:T,dim:Math.max(m.charge,g.beam||fired?.9:0),beam,beamC:col,clear:[.53,.82,.94,1]});
    helis.forEach(h=>{const p=S.screen(h.x,h.y,h.z);h.sx=p[0];h.sy=p[1]});
  }

  /** Le monstre adverse, devant soi : il arrive du fond de la rue et repart de même. */
  function rival(dt){
    const f=g.foe;if(f&&!foe)foe={k:0,r:f.r+2.5,b:f.b,a:f.a,p:Object.assign(Monde.pose(),{armT:[0,0],air:0})};if(!foe)return;
    const q=Math.min(1,dt*11),e=Math.min(1,dt*14),p=foe.p;foe.k=clamp(foe.k+(f?dt*5:-dt*4),0,1);if(!f&&foe.k<=0){foe=null;return}
    if(f){foe.r+=(f.r-foe.r)*q;foe.b+=(f.b-foe.b)*q;foe.a+=Math.atan2(Math.sin(f.a-foe.a),Math.cos(f.a-foe.a))*q}else foe.r+=dt*5;
    const s=f||{},d=foe.r*1.12+.55;p.t=T+1.7;p.x=Math.sin(foe.b*.75)*d;p.z=-Math.cos(foe.b*.75)*d;p.a=-PI/2+foe.a;p.go+=((s.w?1:0)-p.go)*e;p.walk+=p.go*dt*7;
    for(const i of [0,1]){p.armT[i]=Math.max(0,p.armT[i]-dt*3.600);const u=1-p.armT[i];p.arm[i]=p.armT[i]?u<.25?u*4:1-(u-.25)/.75:0}
    if(s.air&&!p.saut)p.air=.65;p.saut=s.air;if(p.air>0){p.air-=dt;p.h=Math.sin(PI*clamp(1-p.air/.65,0,1))*2.200;if(p.air<=0){p.air=0;p.h=0;p.squash=.3;quake(.35)}}
    p.k=s.c||p.k;p.carry+=((s.c?1:0)-p.carry)*e;p.guard+=((s.g?1:0)-p.guard)*e;p.down+=((s.d?1:0)-p.down)*Math.min(1,dt*7);p.charge+=((s.ch?1:0)-p.charge)*Math.min(1,dt*3);p.mouth+=((s.f?1:s.ch?.5:0)-p.mouth)*e;p.flash=Math.max(0,p.flash-dt*4);p.squash=Math.max(0,p.squash-dt*1.300);
    const w=mon(g.side[1-g.team]);S.push().move(p.x,0,p.z).size(Math.max(.02,foe.k)).move(-p.x,0,-p.z);const o=Monde.monster(S,w.look,p,7);S.pop();
    if(p.charge>.05)S.glow(o[0],o[1]+.2,o[2],p.charge*1.900,w.b);
    if(s.f){quake(.3);for(let i=0;i<30;i++){const u=i*.4;S.glow(o[0]+Math.cos(p.a)*u,o[1],o[2]+Math.sin(p.a)*u,1.100+Math.sin(u*3-T*30)*.2,w.b,.5)}}
      }

  const SAY={debout:"Debout !",garde:"Bloqué !",helico:"L’hélicoptère est sur vous !",helicofin:"Hélicoptère abattu !"};
  function state(st){
    const first=!g;g=st.g;const now=Date.now(),t=g.team;
    if(!on){on=true;box.classList.remove("hide");if(!tried){tried=true;try{S=Scene(cv)}catch(e){S=null}}box.classList.toggle("flat2d",!S);size();timer=setInterval(clock,50);last=0;raf=requestAnimationFrame(frame)}
    box.style.setProperty("--c",mon(g.side[t]).c);box.style.setProperty("--b",mon(g.side[t]).b);
    if(round!==g.round||first){round=g.round;reset();seen=g.ev.length?g.ev.at(-1).s:0;const l=rolesOf(g.names[t],g.round),who=r=>l.filter(x=>x[0]===r).map(x=>esc(x[1])).join("");$("wlegs").innerHTML=svg(M_ICO.pied)+who(0);$("warms").innerHTML=svg(M_ICO.poing)+who(1)+(l.length>2?` <span>${svg(M_ICO.oeil)}${who(2)}</span>`:"")}
    waitEnd=now+g.wait;jumpEnd=now+g.jump;if(!g.charge&&chargeAt&&!fired&&now-chargeAt>900)chargeAt=0;if(g.down||g.beam){if(chargeAt&&!fired)chargeAt=0}
    if(guard&&(g.down||g.carry))guard=false;
    const ids=new Set(g.heli.map(h=>h.id));helis.forEach((h,k)=>{if(!ids.has(k)){swats.delete(k);if(h.gone===undefined)h.gone=0}});
    g.heli.forEach(h=>{const o=helis.get(h.id);if(!o){if(!swats.has(h.id))helis.set(h.id,{id:h.id,in:h.in/1000,end:now+h.in,sx:9,sy:9})}else if(o.gone===undefined){o.in=h.in/1000;o.end=now+h.in}});
    g.ev.forEach(e=>{if(e.s>seen){seen=e.s;feel(e)}});draw();clock();
  }
  /** Ce que l'on ressent dans les mains. */
  function feel(e){
    if(foe&&!e.me){const p=foe.p;if(e.k==="coup"){p.flash=e.how==="missile"?.5:1;p.squash=.25;if(e.how!=="missile")for(let i=0;i<9;i++)dust.push({x:p.x+(Math.random()-.5)*1.5,z:p.z+.8,s:.7,t:0})}if(e.k==="garde")p.squash=.12;if(e.k==="poing"){e.arm===2?p.armT=[1,1]:p.armT[e.arm]=1}}
    if(e.me&&e.k==="coup"){if(e.how==="missile"){m.flash=.6;quake(.25);NG.tap(40);Son("missile");const h=[...helis.values()][0];if(h)shots.push({x:h.x||0,t:0});return}m.flash=1;m.squash=.25;quake(e.how==="poing"?.55:1);NG.tap(e.how==="poing"?70:180);Son(e.how==="poing"?"poing":"impact");veil("#ff2a1a")}
    if(!e.me&&e.k==="coup"&&e.how!=="missile"){NG.tap(e.how==="poing"?25:90);if(e.how!=="poing"&&e.how!=="souffle")hint("En plein dedans !")}
    if(e.me&&e.k==="garde"){NG.tap(30);quake(.25);Son("garde")}
    if(!e.me&&e.k==="garde")hint("L’adversaire a bloqué");
    if(e.me&&e.k==="arrache"){Son("arrache");NG.tap(120);quake(.6);m.seed=(Math.random()*30)|0;m.carry=.05}
    if(e.me&&e.k==="casse")NG.tap(e.how==="pied"?35:60);
    if(e.me&&e.k==="terre"){fingers.forEach(f=>{f.done=true});guard=false;cri(g.side[g.team])}
    if(e.me&&e.k==="helico")Son("helico");
    if(e.me&&SAY[e.k])hint(SAY[e.k]);if(e.k==="subite")hint("Égalité ! Le prochain coup décide");
  }
  function veil(c){if(NG.calm())return;const f=$("veil");f.style.background=`radial-gradient(circle,transparent 30%,${c})`;f.animate([{opacity:.85},{opacity:0}],{duration:380,easing:"ease-out"})}
  function reset(){clearTimeout(hintT);$("ahint").hold=false;stick={x:0,y:0};knob.style.transform="";ringEl.classList.remove("go");lp=null;sent="0,0";keys={};fingers.forEach(f=>clearTimeout(f.hold));fingers.clear();guard=false;holds=[false,false];pads.forEach(p=>p.classList.remove("in"));chargeAt=0;fired=0;helis.clear();swats.clear();shots=[];dust=[];fly=null;foe=null;bip=0;near=0;nearK=0;Object.assign(m,Monde.pose(),{armT:[0,0],airLeft:0})}
  function stop(){if(!on)return;on=false;clearInterval(timer);cancelAnimationFrame(raf);reset();round=-1;g=null;box.classList.add("hide");$("count").className="hide";$("down").classList.add("hide")}
  addEventListener("resize",()=>{if(on)size()});
  return{state,stop,hint:t=>on&&hint(t)};
})();
