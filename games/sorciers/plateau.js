/* Les Sorciers rivaux, téléphone du milieu : l'arène. Repère logique : 390 de large, le côté 0 en bas, le côté 1 en haut (tourné d'un demi-tour). */
const Plateau=(()=>{
  const $=id=>document.getElementById(id),W=390,TAU=Math.PI*2,cv=$("arena"),cx=cv.getContext("2d"),sides=[...document.querySelectorAll(".side")];
  let H=700,res=1,bg=null,g=null,on=false,raf=0,last=0,shake=0,seen=0,round=-1,endAt=0,waitEnd=0,lastBip=0,starId=0,sudden=false;
  let parts=[],rings=[],fly=new Map(),debris=[],bolts=[],tint=null;
  /* tours : top = hauteur du chapeau animée, n = pierres affichées ; fell : tour écroulée */
  let tow=[0,1].map(()=>({n:20,top:5,hat:{x:0,y:0,r:0,vx:0,vy:0,vr:0,off:false},jolt:0,glow:0}));
  const cone=S_HAT.cone.map(d=>new Path2D(d)),brim=new Path2D(S_HAT.brim),band=new Path2D(S_HAT.band),SIG=Traces.SIGNES.map(p=>new Path2D(Traces.path(p)));
  const sideOf=t=>g.tower[t],teamOf=s=>g.tower.indexOf(s),R=(a,b)=>a+Math.random()*(b-a);
  /* point du repère d'un côté (bas de la tour en 0,0, vers le haut) vers l'arène */
  const at=(s,x,y)=>s?[W/2-x,20-y]:[W/2+x,H-20+y];

  function resize(){
    const w=innerWidth,h=innerHeight,land=w>h,k=Math.min(w,h)/W,dpr=Math.min(2,devicePixelRatio||1);
    H=Math.round(Math.max(w,h)/k);res=k*dpr;
    $("stage").style.height=H+"px";$("stage").style.transform=land?`translate(${w}px,0) rotate(90deg) scale(${k})`:`scale(${k})`;
    cv.width=W*res;cv.height=H*res;paintBg();
  }
  function paintBg(){
    bg=document.createElement("canvas");bg.width=cv.width;bg.height=cv.height;const c=bg.getContext("2d");c.scale(res,res);
    let seed=7;const rn=()=>(seed=seed*16807%2147483647)/2147483647;
    c.fillStyle="#0c211d";c.fillRect(0,0,W,H);
    /* dalles moussues */
    for(let y=-10,r=0;y<H+40;y+=40,r++)for(let x=-40-(r%2)*32;x<W+40;x+=64){
      const v=rn();c.fillStyle=`hsl(${164+v*14} ${26+v*10}% ${15+rn()*6}%)`;c.beginPath();c.roundRect(x+1.5,y+1.5,61,37,7);c.fill();
      if(v>.8){c.fillStyle="rgba(126,150,62,.34)";c.beginPath();c.ellipse(x+rn()*60,y+36,12+rn()*16,6+rn()*4,0,0,TAU);c.fill()}
    }
    /* grande rosace de laiton */
    c.save();c.translate(W/2,H/2);c.strokeStyle="#c78f34";c.lineCap="round";
    for(const [r,w] of [[150,5],[139,1.500],[92,3]]){c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
    c.lineWidth=2.500;for(let i=0;i<12;i++){c.save();c.rotate(i*TAU/12);c.beginPath();c.moveTo(0,-94);c.quadraticCurveTo(12,-116,0,-138);c.quadraticCurveTo(-12,-116,0,-94);c.stroke();c.restore()}
    c.restore();
    /* lueur de chaque camp */
    [0,1].forEach(s=>{const p=at(s,0,-40),q=c.createRadialGradient(p[0],p[1],10,p[0],p[1],270);q.addColorStop(0,S_TOWER[s].c+"66");q.addColorStop(1,S_TOWER[s].c+"00");c.fillStyle=q;c.fillRect(0,0,W,H)});
    const v=c.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.72);v.addColorStop(0,"rgba(4,14,12,0)");v.addColorStop(1,"rgba(4,14,12,.62)");c.fillStyle=v;c.fillRect(0,0,W,H);
  }

  /* ---------- Particules ---------- */
  function part(x,y,vx,vy,life,size,c,o){if(parts.length<420)parts.push(Object.assign({x,y,vx,vy,t:0,life,size,c,g:0,k:"dot",r:R(0,6),vr:R(-4,4)},o))}
  function burst(x,y,c,n,v,o){for(let i=0;i<n;i++){const a=R(0,TAU),s=R(.2,1)*v;part(x,y,Math.cos(a)*s,Math.sin(a)*s,R(.4,1.1),R(3,8),c,o)}}
  const ring=(x,y,c,to,w=10,d=.6)=>rings.push({x,y,c,to,w,d,t:0});
  const quake=v=>{if(!NG.calm())shake=Math.max(shake,v)};
  const TRAIL=[
    (x,y)=>{part(x+R(-8,8),y+R(-8,8),R(-30,30),R(-30,30),R(.35,.8),R(8,17),Math.random()<.4?"#ffd64a":"#ff6a1c")},
    (x,y)=>{part(x+R(-12,12),y+R(-12,12),R(-20,20),R(-20,20),R(.6,1.2),R(4,9),"#d5f5ff",{k:"flake"})},
    (x,y)=>{part(x+R(-10,10),y+R(-10,10),R(-16,16),R(-16,16),R(.8,1.5),R(12,24),"#b9a79c",{k:"puff"})},
    (x,y)=>{part(x,y,R(-46,46),R(-46,46),R(.4,.9),R(4,9),Math.random()<.5?"#ff6fc4":"#ffd3ef",{k:"tri"})},
    (x,y)=>{part(x+R(-10,10),y+R(-10,10),R(-26,26),R(-26,26),R(.5,1),R(4,10),"#86dd3f",{k:"drop"})},
    (x,y)=>{part(x+R(-26,26),y+R(-26,26),R(-14,14),R(-14,14),R(.5,1),R(3,7),"#ffe27a",{k:"flake"})}
  ];

  /* ---------- Tours ---------- */
  const GREY=["#b9b2a0","#a8a08d","#c6bfae"],stone=i=>{const r=i>>2,c=i%4;return[-60+c*30+(r%2?3:-3),-26-r*26,GREY[(r*3+c)%3]]};
  function brick(c,x,y,f){c.fillStyle=f;c.beginPath();c.roundRect(x,y,29,25,4);c.fill();c.lineWidth=3;c.strokeStyle="#1c1208";c.stroke();c.fillStyle="rgba(255,255,255,.26)";c.fillRect(x+4,y+4,20,3.500)}
  function hat(s,x,y,r){
    cx.save();cx.translate(x,y);cx.rotate(r);cx.lineWidth=4;cx.strokeStyle="#1c1208";cx.lineJoin="round";
    cx.fillStyle=S_TOWER[s].c;cx.fill(cone[s]);cx.stroke(cone[s]);cx.fill(brim);cx.stroke(brim);cx.fillStyle=S_TOWER[s].d;cx.fill(band);cx.stroke(band);
    const blink=Date.now()%3600<130;cx.fillStyle=s?"#fff":"#ffd64a";const rr=s?13:8,ey=s?-54:-52;
    for(const ex of [-15,15]){cx.beginPath();cx.ellipse(ex,ey,rr,blink?1.500:rr,0,0,TAU);cx.fill();cx.stroke();if(!blink){cx.save();cx.fillStyle="#1c1208";cx.beginPath();s?cx.arc(ex*.85,ey+1,5,0,TAU):cx.ellipse(ex,ey,2,6,0,0,TAU);cx.fill();cx.restore()}}
    if(s){cx.fillStyle="#ffd64a";cx.beginPath();cx.moveTo(-6,-41);cx.lineTo(6,-41);cx.lineTo(0,-30);cx.closePath();cx.fill();cx.stroke()}
    cx.restore();
  }
  function tower(s,dt){
    const t=tow[s];cx.save();if(s){cx.translate(W/2,20);cx.rotate(Math.PI)}else cx.translate(W/2,H-20);
    t.jolt=Math.max(0,t.jolt-dt*2.400);if(t.jolt&&!NG.calm())cx.rotate(Math.sin(t.jolt*34)*.05*t.jolt);
    cx.fillStyle="rgba(0,0,0,.4)";cx.beginPath();cx.ellipse(0,4,86,13,0,0,TAU);cx.fill();
    for(let i=0;i<t.n;i++){const b=stone(i);brick(cx,b[0],b[1],b[2])}
    if(t.n>7){cx.fillStyle="#3a2414";cx.beginPath();cx.roundRect(-15,-40,30,40,[15,15,0,0]);cx.fill();cx.stroke();cx.fillStyle="#ffd64a";cx.beginPath();cx.arc(7,-18,3,0,TAU);cx.fill()}
    const want=Math.ceil(t.n/4);t.top+=(want-t.top)*Math.min(1,dt*7);
    const h=t.hat;if(h.off){h.vy+=520*dt;h.x+=h.vx*dt;h.y+=h.vy*dt;h.r+=h.vr*dt;if(h.y>-6){h.y=-6;h.vy*=-.35;h.vx*=.6;h.vr*=.5;if(Math.abs(h.vy)<30)h.vy=0}hat(s,h.x,h.y,h.r)}
    else hat(s,0,-t.top*26-1,Math.sin(Date.now()/900+s*2)*.03);
    if(t.glow>0){t.glow-=dt;cx.globalCompositeOperation="lighter";cx.globalAlpha=Math.max(0,t.glow)*.5;const q=cx.createRadialGradient(0,-90,10,0,-90,130);q.addColorStop(0,"#ffe27a");q.addColorStop(1,"#ffe27a00");cx.fillStyle=q;cx.fillRect(-140,-240,280,260)}
    cx.restore();
  }
  function crumble(s,n,all){
    const t=tow[s],from=t.n;t.n=Math.max(0,n);
    for(let i=t.n;i<from;i++){const b=stone(i),p=at(s,b[0]+14,b[1]+12);debris.push({x:p[0],y:p[1],vx:R(-150,150),vy:(s?1:-1)*R(60,all?330:240),r:0,vr:R(-8,8),c:b[2],t:0,s})}
  }
  function set(s,n){const t=tow[s];if(n<t.n)crumble(s,n);else t.n=n}

  /* ---------- Sorts en vol ---------- */
  function along(f,p){
    const s=sideOf(f.from),d=sideOf(f.to),v=f.id%2?1:-1;
    if(f.sign<0){const a=at(d,v*150,0),b=at(d,0,-140);return[a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p-Math.sin(p*Math.PI)*40*(d?-1:1)]}
    /* un sort renvoyé repart de la tour, un sort neuf sort du bord où se trouve le téléphone */
    const a=f.back?at(s,v*30,-200):at(s,v*124,14),b=at(d,0,-tow[d].top*26-46),m=W/2+(a[0]-W/2)*1.45,q=1-p;
    return[q*q*a[0]+2*q*p*m+p*p*b[0],q*q*a[1]+2*q*p*(H/2)+p*p*b[1]];
  }
  function comet(f,now,dt){
    const p=Math.min(1,1-(f.end-now)/f.span),[x,y]=along(f,p),S=S_SPELL[f.s],big=f.pow>2?1.4:1;
    f.acc=(f.acc||0)+dt*(f.pow>1?46:26)*(NG.calm()?.3:1);while(f.acc>1){f.acc--;TRAIL[f.s](x,y)}
    cx.save();cx.globalCompositeOperation="lighter";const q=cx.createRadialGradient(x,y,4,x,y,66*big);q.addColorStop(0,S.c);q.addColorStop(.35,S.c+"99");q.addColorStop(1,S.c+"00");cx.fillStyle=q;cx.fillRect(x-100,y-100,200,200);cx.restore();
    if(f.sign<0){cx.fillStyle="#fff7d0";cx.beginPath();cx.arc(x,y,12,0,TAU);cx.fill();return}
    /* le signe, tourné vers ceux qui doivent le redessiner ; anneau doré tant qu'on peut renvoyer le sort */
    const e=Math.min(1,p*7),r=38*big*(.4+.6*e),gold=p<.5,w=gold?1+Math.sin(now/70)*.04:1;
    cx.save();cx.translate(x,y);if(sideOf(f.to))cx.rotate(Math.PI);cx.scale(w,w);
    cx.fillStyle="#fffaf0";cx.beginPath();cx.arc(0,0,r,0,TAU);cx.fill();cx.lineWidth=7;cx.strokeStyle=gold?"#ffc21f":S.c;cx.stroke();cx.lineWidth=2.500;cx.strokeStyle="#1c1208";cx.beginPath();cx.arc(0,0,r+4.500,0,TAU);cx.stroke();
    const k=r*.0124;cx.scale(k,k);cx.translate(-50,-50);cx.lineWidth=12;cx.lineCap=cx.lineJoin="round";cx.stroke(SIG[f.sign]);
    cx.restore();
  }

  /* ---------- Événements du serveur ---------- */
  function say(s,big,small,ms=1500){
    const m=sides[s].querySelector(".msg");clearTimeout(m.t_);m.innerHTML=`<b>${big}</b>${small?`<p>${small}</p>`:""}`;
    NG.fx(m,[{transform:"scale(.5)",opacity:0},{transform:"scale(1.1)",opacity:1,offset:.6},{transform:"none"}],320);if(ms)m.t_=setTimeout(()=>{m.innerHTML=""},ms);
  }
  function happen(e){
    const s=e.t===undefined?0:sideOf(e.t),c=e.sp===undefined?"#fff":S_SPELL[e.sp].c;
    if(e.k==="part"){Son("arrive");const p=at(s,0,14);ring(W/2+(p[0]-W/2),p[1],c,150,12);burst(p[0],p[1],c,14,170)}
    if(e.k==="touche"){
      const p=at(s,0,-tow[s].top*26-20);set(s,tow[s].n-e.n);tow[s].jolt=1;burst(p[0],p[1],c,54,330);burst(p[0],p[1],"#fff",16,200);ring(p[0],p[1],"#fff",120,16,.4);ring(p[0],p[1],c,230,14,.8);
      for(let i=0;i<14;i++)TRAIL[e.sp](p[0]+R(-50,50),p[1]+R(-50,50));quake(e.n>3?20:12);tint={c,t:.5};Son("boum");if(e.sp===1)Son("gel");
      say(s,"Touchés !",`${S_SPELL[e.sp].n}, ${e.n} pierre${e.n>1?"s":""} en moins`);
    }
    if(e.k==="soin"){tow[s].glow=1.200;const p=at(s,0,-90);ring(p[0],p[1],"#ffe27a",130,8,.9);for(let i=0;i<26;i++)TRAIL[5](p[0]+R(-60,60),p[1]+R(-60,60));set(s,tow[s].n+e.n);Son("soin");say(s,e.n?`+${e.n} pierre${e.n>1?"s":""}`:"Tour intacte","Réparation")}
    if(e.k==="pare"||e.k==="renvoi"){bolts.push({s,t:0});quake(7);Son(e.k==="pare"?"pare":"renvoi");const p=at(s,0,-200);burst(p[0],p[1],"#8fe9ff",40,300);ring(p[0],p[1],"#8fe9ff",190,12);
      if(e.k==="renvoi"){say(s,"Renvoyé !","Retour à l’expéditeur");say(1-s,"Attention !","Votre sort revient")}else say(s,"Paré !","")}
    if(e.k==="faux"){Son("rate");say(s,"Raté","Ce n’était pas le bon signe")}
    if(e.k==="etoile"){Son("etoile");const p=at(s,0,-H*.36);burst(p[0],p[1],"#ffe27a",40,260);ring(p[0],p[1],"#ffe27a",170,10);say(s,"À vous l’étoile !","Votre prochain sort compte double",2200);say(1-s,"Trop tard","")}
    if(e.k==="subite"){Son("go");[0,1].forEach(s=>say(s,"Égalité !","Le prochain sort qui touche décide",2600))}
    if(e.k==="fin"){
      const w=sideOf(e.w),l=1-w;if(!g.last||g.last.how!=="chute"){Son("victoire");return}
      const p=at(l,0,-70);crumble(l,0,true);Object.assign(tow[l].hat,{off:true,x:0,y:-60,vx:R(50,90)*(Math.random()<.5?-1:1),vy:-330,vr:R(3,6)});
      quake(30);burst(p[0],p[1],"#cfc4a8",70,340,{k:"puff"});burst(p[0],p[1],"#fff",30,300);ring(p[0],p[1],"#fff",300,20,.9);Son("chute");setTimeout(()=>Son("victoire"),900);tint={c:"#fff",t:.6};
    }
  }

  /* ---------- Image par image ---------- */
  function frame(ts){
    if(!on)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||.016),now=Date.now();last=ts;
    cx.setTransform(res,0,0,res,0,0);shake=Math.max(0,shake-dt*34);if(shake)cx.translate(R(-shake,shake)*.6,R(-shake,shake)*.6);
    cx.drawImage(bg,0,0,W,H);
    const play=g.phase==="duel";
    if(play){
      const left=g.paused?g.left:Math.max(0,endAt-now),k=g.sudden?1:left/180000;cx.save();cx.translate(W/2,H/2);cx.rotate(-Math.PI/2);cx.lineCap="round";cx.lineWidth=9;cx.strokeStyle=g.sudden||left<30000?"#ff7a2b":"#ffd64a";cx.globalAlpha=g.sudden?.6+.4*Math.sin(now/120):.95;cx.beginPath();cx.arc(0,0,145,0,TAU*Math.max(.001,k));cx.stroke();cx.restore();
      const s=Math.ceil(left/1000),txt=g.sudden?"!":`${s/60|0}:${String(s%60).padStart(2,"0")}`;sides.forEach(e=>{const c=e.querySelector(".clock");if(c.textContent!==txt){c.textContent=txt;c.classList.toggle("hot",g.sudden||s<=30)}});
      const w=Math.ceil((waitEnd-now)/1000);if(w>0&&w<4&&w!==lastBip&&!g.paused){lastBip=w;Son("bip");sides.forEach((_,i)=>say(i,String(w),"",900))}
      if(w<=0&&lastBip>0){lastBip=0;Son("go");[0,1].forEach(i=>say(i,"En garde !","",900))}
    }
    tower(0,dt);tower(1,dt);
    debris=debris.filter(d=>(d.t+=dt)<2.200);debris.forEach(d=>{const a=d.s?-1:1;d.vy+=560*a*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.r+=d.vr*dt;const f=d.s?12:H-12;if((d.y-f)*a>0){d.y=f;d.vy*=-.35;d.vx*=.6;d.vr*=.4}
      cx.save();cx.globalAlpha=Math.min(1,(2.200-d.t)*2);cx.translate(d.x,d.y);cx.rotate(d.r);brick(cx,-14,-12,d.c);cx.restore()});
    parts=parts.filter(p=>(p.t+=dt)<p.life);
    parts.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-1.600*dt;p.vy*=1-1.600*dt;p.r+=p.vr*dt;const k=1-p.t/p.life,z=p.size*(p.k==="puff"?1.600-k*.6:k);cx.globalAlpha=p.k==="puff"?k*.5:k;cx.fillStyle=cx.strokeStyle=p.c;
      if(p.k==="flake"){cx.lineWidth=2;cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.beginPath();for(let i=0;i<3;i++){const a=i*Math.PI/3;cx.moveTo(-Math.cos(a)*z,-Math.sin(a)*z);cx.lineTo(Math.cos(a)*z,Math.sin(a)*z)}cx.stroke();cx.restore()}
      else if(p.k==="tri"){cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.beginPath();cx.moveTo(0,-z);cx.lineTo(z,z);cx.lineTo(-z,z);cx.fill();cx.restore()}
      else{cx.beginPath();cx.arc(p.x,p.y,Math.max(.1,z),0,TAU);cx.fill()}});
    cx.globalAlpha=1;
    rings=rings.filter(r=>(r.t+=dt)<r.d);rings.forEach(r=>{const k=r.t/r.d;cx.globalAlpha=1-k;cx.lineWidth=r.w*(1-k)+1;cx.strokeStyle=r.c;cx.beginPath();cx.arc(r.x,r.y,10+(r.to-10)*(1-(1-k)*(1-k)),0,TAU);cx.stroke()});cx.globalAlpha=1;
    /* dôme du bouclier */
    bolts=bolts.filter(b=>(b.t+=dt)<.8);bolts.forEach(b=>{const p=at(b.s,0,0),k=1-b.t/.8;cx.globalAlpha=k;cx.lineWidth=12*k+3;cx.strokeStyle="#8fe9ff";cx.fillStyle="rgba(143,233,255,.22)";cx.beginPath();cx.arc(p[0],p[1],212,b.s?.12:Math.PI+.12,b.s?Math.PI-.12:TAU-.12);cx.stroke();cx.fill()});cx.globalAlpha=1;
    if(play)fly.forEach(f=>{if(g.paused)f.end+=dt*1000;comet(f,now,dt)});
    if(tint){tint.t-=dt;if(tint.t<=0||NG.calm())tint=null;else{cx.globalAlpha=tint.t*.5;cx.fillStyle=tint.c;cx.fillRect(-40,-40,W+80,H+80);cx.globalAlpha=1}}
  }

  /* ---------- Textes selon la phase ---------- */
  const pips=t=>`<span class="pips">${Array.from({length:g.need},(_,i)=>`<i class="${i<g.wins[t]?"on":""}"></i>`).join("")}</span>`;
  const put=(s,h)=>{const m=sides[s].querySelector(".msg");if(m.src_!==h){clearTimeout(m.t_);m.src_=h;m.innerHTML=h}};
  function texts(){
    sides.forEach((el,s)=>{
      el.style.setProperty("--c",S_TOWER[s].c);const t=teamOf(s);if(g.phase!=="duel")el.querySelector(".clock").textContent="";
      if(g.phase==="equipes")put(s,`<b>${S_TOWER[s].n}</b>${t<0?"<p>Choisissez cette tour sur votre téléphone, et installez-vous de ce côté.</p>":`<p>${g.names[t].map(esc).join(", ")}</p><span class="ok">À vos places</span>`}`);
      if(g.phase==="pret"){
        if(g.fall>1500&&g.last){const w=g.last.w===t;put(s,`<b>${w?"Manche gagnée !":g.last.how==="chute"?"Votre tour s’écroule…":"Manche perdue"}</b>${pips(t)}`)}
        else put(s,`<b>Manche ${g.round+1}</b>${pips(t)}<p>${rolesOf(g.names[t],g.round).map(([r,n])=>`${esc(n)} : ${S_ROLE[r].n}`).join("<br>")}</p>${g.ready[t]?'<span class="ok">Prêts</span>':"<p>Touchez « Prêts » sur votre grimoire</p>"}`);
      }
      if(g.phase==="end")put(s,g.gone?"<b>Partie arrêtée</b><p>Un téléphone a quitté la partie.</p>":`<b>${g.winner===t?"Victoire !":"Vaincus…"}</b>${pips(t)}<p>${S_TOWER[s].n} : ${g.names[t].map(esc).join(", ")}</p>`);
    });
    sides[0].querySelector(".foot").innerHTML=g.phase==="end"?'<button type="button" id="again">Rejouer</button><button type="button" class="alt" id="bleave">Quitter</button>':"";
    if(g.phase==="end"){$("again").onclick=()=>room.send({t:"again"});$("bleave").onclick=room.leave}
  }
  let later=0;
  function state(st){
    const first=!g;g=st.g;const now=Date.now();
    if(!on){on=true;$("board").classList.remove("hide");resize();last=0;raf=requestAnimationFrame(frame)}
    if(first||st.fresh)seen=g.ev?.length?g.ev.at(-1).s:0;
    if(first&&g.phase==="pret"&&g.last&&g.last.how==="chute"){/* écran rechargé entre deux manches */}
    if(g.phase==="duel"){
      if(round!==g.round||first){round=g.round;[0,1].forEach(s=>{tow[s]=Object.assign(tow[s],{n:g.hp[teamOf(s)],jolt:0,hat:{off:false}});sides[s].querySelector(".msg").innerHTML="";sides[s].querySelector(".msg").src_=null});fly.clear();lastBip=0;if(!first)seen=0}
      endAt=now+g.left;waitEnd=now+g.wait;
      const ids=new Set(g.fly.map(f=>f.id));fly.forEach((_,k)=>ids.has(k)||fly.delete(k));
      g.fly.forEach(f=>{const o=fly.get(f.id);if(!o)fly.set(f.id,{...f,end:now+f.left});else if(Math.abs(o.end-now-f.left)>250)o.end=now+f.left});
    }else fly.clear();
    (g.ev||[]).forEach(e=>{if(e.s>seen){seen=e.s;happen(e)}});
    if(g.phase==="duel"){[0,1].forEach(s=>{const n=g.hp[teamOf(s)];if(tow[s].n!==n)set(s,n)})}
    if(g.phase==="pret"&&!g.last)[0,1].forEach(s=>{tow[s].n=20;tow[s].hat.off=false});
    /* entre deux manches, les tours se reconstruisent une fois l'écroulement montré */
    clearTimeout(later);if(g.phase==="pret"&&g.last)later=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;[0,1].forEach(s=>{tow[s].n=20;tow[s].hat.off=false});texts()}},g.fall);
    const star=g.phase==="duel"&&g.star;document.querySelectorAll(".shard").forEach(b=>b.classList.toggle("hide",!star));
    if(star&&star.id!==starId){starId=star.id;Son("etoile");ring(W/2,H/2,"#ffe27a",240,14,.9);burst(W/2,H/2,"#ffe27a",50,320);[0,1].forEach(s=>say(s,"Touchez l’étoile !","",1800));
      document.querySelectorAll(".shard").forEach(b=>NG.fx(b,[{transform:"translateY(-120px) scale(.2)",opacity:0},{transform:"none",opacity:1}],420,"cubic-bezier(.3,1.5,.5,1)"))}
    if(g.phase!=="duel")texts();
    if(first&&g.phase==="end"&&!g.gone){const l=1-sideOf(g.winner);if(g.last.how==="chute"){tow[l].n=0;tow[l].hat={off:true,x:60,y:-6,r:1.500,vx:0,vy:0,vr:0}}}
  }
  function stop(){on=false;cancelAnimationFrame(raf);clearTimeout(later);g=null;round=-1;parts=[];debris=[];rings=[];bolts=[];fly.clear();$("board").classList.add("hide")}
  document.querySelectorAll(".shard").forEach(b=>{b.innerHTML=S_STAR;const f=()=>{const t=g&&teamOf(+b.dataset.k);if(g&&g.star)room.send({t:"star",k:t,r:g.round})};b.addEventListener("pointerdown",e=>{e.preventDefault();f()});b.onclick=e=>{if(!e.detail)f()}});
  addEventListener("resize",()=>{if(on)resize()});
  return{state,stop};
})();
