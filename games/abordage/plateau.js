/* Abordage !, téléphone du milieu : la mer. Repère du monde : 400 sur 720, l'équipage du navire 0 est assis en bas, l'autre en haut. */
const Plateau=(()=>{
  const $=id=>document.getElementById(id),TAU=Math.PI*2,cv=$("sea"),cx=cv.getContext("2d"),sides=[...document.querySelectorAll(".side")];
  let SW=400,SH=720,ox=0,oy=0,res=1,bg=null,wave=null,puff=null,g=null,on=false,raf=0,last=0,shake=0,seen=0,round=-1,endAt=0,waitEnd=0,bip=0,flash=0,later=0,wreck=false,sunk=-1,sinkT=0,rain=0,ships=null;
  let parts=[],rings=[],balls=new Map(),men=new Map(),banks=[],wakes=[[],[]],lamp=[0,0],lit=[0,0],list=[0,0],cam={z:1,x:200,y:360};
  const fleet=Flotte(),R=(a,b)=>a+Math.random()*(b-a),teamOf=k=>g.ship.indexOf(k);

  function resize(){
    const w=innerWidth,h=innerHeight,land=w>h,a=Math.min(w,h),b=Math.max(w,h),k=Math.min(a/Mer.L,b/Mer.H),dpr=Math.min(2,devicePixelRatio||1);
    SW=a/k;SH=b/k;ox=(SW-Mer.L)/2;oy=(SH-Mer.H)/2;res=k*dpr;
    const s=$("stage");s.style.width=SW+"px";s.style.height=SH+"px";s.style.transform=land?`translate(${w}px,0) rotate(90deg) scale(${k})`:`scale(${k})`;
    cv.width=Math.round(SW*res);cv.height=Math.round(SH*res);paint();
  }
  /** Fonds peints une seule fois : la mer, les vagues (motif répété) et une volute de brume. */
  function paint(){
    let seed=11;const rn=()=>(seed=seed*16807%2147483647)/2147483647;
    bg=document.createElement("canvas");bg.width=cv.width;bg.height=cv.height;let c=bg.getContext("2d");c.scale(res,res);
    let q=c.createLinearGradient(0,0,SW,SH);q.addColorStop(0,"#1c7078");q.addColorStop(.5,"#0f5563");q.addColorStop(1,"#1a6a74");c.fillStyle=q;c.fillRect(0,0,SW,SH);
    for(let i=0;i<46;i++){const x=rn()*SW,y=rn()*SH,r=30+rn()*90;q=c.createRadialGradient(x,y,2,x,y,r);const l=i%2;q.addColorStop(0,l?"rgba(70,170,166,.24)":"rgba(5,44,58,.3)");q.addColorStop(1,l?"rgba(70,170,166,0)":"rgba(5,44,58,0)");c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2)}
    const T=200;wave=document.createElement("canvas");wave.width=wave.height=Math.round(T*res);c=wave.getContext("2d");c.scale(wave.width/T,wave.height/T);c.lineCap="round";
    for(let i=0;i<30;i++){const x=rn()*T,y=rn()*T,w=9+rn()*20;c.lineWidth=1.200+rn()*1.600;c.strokeStyle=`rgba(200,240,236,${.16+rn()*.26})`;for(const dx of [-T,0,T])for(const dy of [-T,0,T]){c.beginPath();c.moveTo(x+dx-w,y+dy);c.quadraticCurveTo(x+dx-w/2,y+dy-6,x+dx,y+dy);c.quadraticCurveTo(x+dx+w/2,y+dy-6,x+dx+w,y+dy);c.stroke()}}
    puff=document.createElement("canvas");puff.width=puff.height=256;c=puff.getContext("2d");
    for(let i=0;i<26;i++){const a=rn()*TAU,d=rn()*62,x=128+Math.cos(a)*d*1.100,y=128+Math.sin(a)*d*.8,r=26+rn()*40;q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,"rgba(232,240,234,.42)");q.addColorStop(1,"rgba(232,240,234,0)");c.fillStyle=q;c.fillRect(0,0,256,256)}
  }
  function fog(){const n=g.level?9:6;banks=Array.from({length:n},(_,i)=>({x:R(-40,440),y:90+i*540/(n-1)+R(-40,40),r:R(95,150),v:R(5,11)*(i%2?1:-1),p:R(0,6)}))}

  /* ---------- Éclats ---------- */
  function part(x,y,vx,vy,life,size,c,k="dot",z=0,vz=0){if(parts.length<460)parts.push({x,y,vx,vy,t:0,life,size,c,k,z,vz,r:R(0,6),vr:R(-7,7)})}
  function burst(x,y,c,n,v,k,size=5){for(let i=0;i<n;i++){const a=R(0,TAU),s=R(.2,1)*v;part(x,y,Math.cos(a)*s,Math.sin(a)*s,R(.5,1.2),R(.5,1.3)*size,c,k,0,k==="chip"||k==="drop"?R(60,190):0)}}
  const ring=(x,y,c,to,w=6,d=.7)=>rings.push({x,y,c,to,w,d,t:0}),quake=v=>{if(!NG.calm())shake=Math.max(shake,v)};
  function say(k,big,small,ms=1600){
    const m=sides[k].querySelector(".msg");clearTimeout(m.t_);m.src_=null;m.innerHTML=`<b>${big}</b>${small?`<p>${small}</p>`:""}`;
    NG.fx(m,[{transform:"scale(.6)",opacity:0},{transform:"scale(1.08)",opacity:1,offset:.6},{transform:"none"}],300);if(ms)m.t_=setTimeout(()=>{m.innerHTML=""},ms);
  }
  const both=(a,b,ms)=>[0,1].forEach(k=>say(k,a,b,ms));

  /* ---------- Événements du serveur ---------- */
  function happen(e){
    const k=e.t>=0?g.ship[e.t]:0,s=ships&&e.t>=0&&ships[e.t];
    if(e.k==="feu"&&s){
      const a=s.h+(e.c?1:-1)*Math.PI/2,x=s.x+Math.cos(a)*24,y=s.y+Math.sin(a)*24;Son("feu");lamp[e.t]=1;quake(4);
      for(let i=0;i<16;i++){const b=a+R(-.4,.4),v=R(30,170);part(x,y,Math.cos(b)*v,Math.sin(b)*v,R(.2,.5),R(4,9),i%2?"#ffd45e":"#ff8a2e")}
      for(let i=0;i<14;i++){const b=a+R(-.6,.6),v=R(10,80);part(x,y,Math.cos(b)*v,Math.sin(b)*v,R(1,2.4),R(9,18),"#f1ead9","puff")}
    }
    if(e.k==="plouf"){Son("plouf");ring(e.x,e.y,"#e9fbf8",34,5);ring(e.x,e.y,"#e9fbf8",20,4,.5);burst(e.x,e.y,"#dff6f3",22,42,"drop",5)}
    if(e.k==="roche"){Son("tasse");burst(e.x,e.y,"#93a09a",20,70,"chip",6);ring(e.x,e.y,"#fff",30)}
    if(e.k==="touche"){
      Son("touche");flash=.35;quake(16);lamp[e.t]=1;const c=e.m===2?"#a465d8":e.m===1?"#dfe9e6":"#ffb02e";ring(e.x,e.y,"#fff",70,12,.4);ring(e.x,e.y,c,120,8,.8);burst(e.x,e.y,c,26,130,"dot",7);burst(e.x,e.y,"#c98a4b",26,90,"chip",7);burst(e.x,e.y,"#3d4a4c",12,40,"puff",16);
      say(k,"Touchés !",["Une brèche dans la coque","Des chaînes dans la barre","Un poulpe sur les canons"][e.m]);say(1-k,"En plein dans la coque !","",1100);
    }
    if(e.k==="recif"){Son("touche");quake(11);burst(e.x,e.y,"#c98a4b",18,80,"chip",6);burst(e.x,e.y,"#fff",18,60,"drop",5);say(k,"Rochers !","La coque est percée")}
    if(e.k==="flotte")Son("clic");
    if(e.k==="caisse"){Son("caisse");ring(e.x,e.y,"#ffe08a",60,7);burst(e.x,e.y,"#ffe08a",20,70);say(k,"Caisse repêchée",e.m?`Dedans, ${A_CRATE[e.m]}`:"Un charpentier répare tout")}
    if(e.k==="abordage"){Son("cloche");quake(10);both("À l’abordage !","Rejetez les marins adverses",2400)}
    if(e.k==="degage"){men.clear();quake(12);if(e.t<0)both("Match nul","Les navires se séparent");else{Son("touche");flash=.3;const p=ships[e.t];burst(p.x,p.y,"#c98a4b",34,110,"chip",7);say(k,"Débordés !","Deux brèches dans la coque",2300);say(1-k,"Abordage gagné !","Et des munitions volées",2300)}}
    if(e.k==="tempete"){Son("tonnerre");flash=.8;both("La tempête !","L’eau monte dans les deux navires, les pompes sont noyées",3400)}
    if(e.k==="fin"){const l=1-e.w;sunk=l;wreck=true;sinkT=0;balls.clear();Son("coule");quake(14);setTimeout(()=>Son("victoire"),1500);if(ships){const p=ships[l];burst(p.x,p.y,"#c98a4b",40,120,"chip",8);burst(p.x,p.y,"#e9fbf8",40,90,"drop",7)}}
  }

  /* ---------- Image par image ---------- */
  function boat(t,dt,now){
    const s=ships[t],k=g.ship[t],sink=sunk===t?Math.min(1,sinkT/4.500):0;if(sink>=1)return;
    const w=(g.water?.[t]||0)/100,rock=NG.calm()?0:Math.sin(now/620+t*2)*.035;list[t]+=((s.r||0)*.1-list[t])*Math.min(1,dt*3);
    cx.save();cx.translate(s.x,s.y);cx.rotate(s.h+rock+sink*sink*5);
    const z=1-sink*.75;cx.scale(z,z*(1-Math.abs(list[t])));cx.globalAlpha=1-sink*sink;
    cx.fillStyle="rgba(4,32,42,.4)";cx.beginPath();cx.ellipse(-2,6-w*3,48,20,0,0,TAU);cx.fill();
    cx.drawImage(A_TOP[k],-56,-30,112,60);
    /* plus il y a d'eau, plus la mer passe sur le pont */
    if(w>.12){cx.globalAlpha*=Math.min(.72,w*.8);cx.fillStyle="#1d7a84";cx.beginPath();const a=-44+w*52;cx.ellipse(-44+(a+44)/2,0,Math.max(4,(a+44)/2),16,0,0,TAU);cx.fill()}
    cx.restore();
    if(w>.5&&Math.random()<dt*w*9)part(s.x+R(-14,14),s.y+R(-10,10),R(-6,6),R(-16,-4),R(1.2,2.2),R(6,12),"#56666a","puff");
  }
  function lantern(t,now){
    /* la lanterne perce un peu la brume ; un coup de canon éclaire tout le navire */
    if(sunk===t)return;const s=ships[t],b=lamp[t],x=s.x-Math.cos(s.h)*36,y=s.y-Math.sin(s.h)*36,a=(g.level?.16:.5)+b*.5,r=(b?34+b*70:26)+Math.sin(now/300+t)*2;
    cx.save();cx.globalCompositeOperation="lighter";const q=cx.createRadialGradient(x,y,1,x,y,r);q.addColorStop(0,`rgba(255,226,140,${a})`);q.addColorStop(1,"rgba(255,190,80,0)");cx.fillStyle=q;cx.fillRect(x-r,y-r,r*2,r*2);cx.restore();
  }
  function frame(ts){
    if(!on)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||.016),now=Date.now();last=ts;const play=g.phase==="mer",run=play&&!g.paused&&!g.fight&&now>=waitEnd;
    cx.setTransform(res,0,0,res,0,0);shake=Math.max(0,shake-dt*32);if(shake)cx.translate(R(-shake,shake)*.6,R(-shake,shake)*.6);
    /* pendant un abordage, la vue se rapproche des deux navires, sans jamais sortir de la mer */
    const near=play&&g.fight&&ships,q0=1-Math.exp(-dt*4);cam.z+=((near?2:1)-cam.z)*q0;if(near){cam.x+=((ships[0].x+ships[1].x)/2-cam.x)*q0;cam.y+=((ships[0].y+ships[1].y)/2-cam.y)*q0}
    if(cam.z>1.002){const hw=SW/2/cam.z,hh=SH/2/cam.z,vx=Math.max(hw,Math.min(SW-hw,cam.x+ox)),vy=Math.max(hh,Math.min(SH-hh,cam.y+oy));cx.translate(SW/2,SH/2);cx.scale(cam.z,cam.z);cx.translate(-vx,-vy)}
    cx.drawImage(bg,0,0,SW,SH);
    const T=200,calm=NG.calm();[[now/90,now/210,1],[-now/150,now/130,.7]].forEach(([a,b,al])=>{if(calm)a=b=0;const x0=((a%T)+T)%T-T,y0=((b%T)+T)%T-T;cx.globalAlpha=al;for(let x=x0;x<SW;x+=T)for(let y=y0;y<SH;y+=T)cx.drawImage(wave,x,y,T,T)});cx.globalAlpha=1;
    cx.save();cx.translate(ox,oy);
    const p=fleet.pas(run);if(p)ships=p;
    /* sillages */
    if(ships)ships.forEach((s,t)=>{const w=wakes[t];if(run&&(s.acc=(s.acc||0)+dt)>.09){s.acc=0;w.push({x:s.x-Math.cos(s.h)*38,y:s.y-Math.sin(s.h)*38,t:0})}
      w.forEach(o=>{o.t+=dt;const a=Math.max(0,1-o.t/3.200);cx.globalAlpha=a*.4;cx.strokeStyle="#e9fbf8";cx.lineWidth=2.500;cx.beginPath();cx.arc(o.x,o.y,3+o.t*7,0,TAU);cx.stroke()});while(w[0]&&w[0].t>3.200)w.shift()});cx.globalAlpha=1;
    (g.rocs||[]).forEach((q,i)=>{
      cx.strokeStyle="#e9fbf8";cx.lineWidth=3;cx.globalAlpha=.7;cx.beginPath();cx.arc(q.x,q.y,q.r+5+Math.sin(now/500+i)*2.500,0,TAU);cx.stroke();cx.globalAlpha=1;
      cx.lineWidth=2.500;cx.strokeStyle=INK;for(const [f,r,dx] of [["#4d5f5f",1,0],["#74898a",.66,-3],["#a3b5b0",.34,-5]]){cx.fillStyle=f;cx.beginPath();for(let a=0;a<8;a++){const m=q.r*r*(.84+((a*7+i*3)%5)*.08);cx.lineTo(q.x+dx+Math.cos(a*TAU/8+i)*m,q.y+dx+Math.sin(a*TAU/8+i)*m)}cx.closePath();cx.fill();if(r===1)cx.stroke()}});
    (g.crates||[]).forEach(k=>{cx.save();cx.translate(k.x,k.y+Math.sin(now/400+k.id)*2);cx.globalAlpha=.55;cx.strokeStyle="#ffe9ad";cx.lineWidth=3;cx.beginPath();cx.arc(0,0,20+Math.sin(now/260)*3,0,TAU);cx.stroke();cx.globalAlpha=1;cx.rotate(Math.sin(now/700+k.id)*.25);cx.fillStyle="#e0a457";cx.strokeStyle=INK;cx.lineWidth=2.500;cx.beginPath();cx.rect(-12,-12,24,24);cx.fill();cx.stroke();cx.beginPath();cx.moveTo(-12,-12);cx.lineTo(12,12);cx.moveTo(12,-12);cx.lineTo(-12,12);cx.stroke();cx.restore()});
    if(ships){if(sunk>=0){sinkT+=dt;const s=ships[sunk],a=Math.min(1,sinkT)*Math.max(0,1-(sinkT-4)/1.500);if(a>0){cx.lineWidth=4;for(let i=0;i<5;i++){cx.globalAlpha=a*(.75-i*.1);cx.strokeStyle="#e9fbf8";cx.beginPath();cx.arc(s.x,s.y,14+i*13,now/300-i*.7,now/300-i*.7+4.200);cx.stroke()}cx.globalAlpha=1;if(Math.random()<dt*24)part(s.x+R(-30,30),s.y+R(-30,30),0,0,R(.5,1),R(3,7),"#e9fbf8")}}
      boat(0,dt,now);boat(1,dt,now)}
    /* mires : où tomberait le boulet d'un canon chargé */
    if(run&&g.aim)g.aim.forEach((l,t)=>l.forEach((a,c)=>{if(!a)return;const q=Mer.cible(ships[t],c,a.e),s=ships[t];cx.save();cx.strokeStyle=A_SHIP[g.ship[t]].c;cx.lineWidth=3;cx.setLineDash([5,8]);cx.lineDashOffset=-now/40;cx.globalAlpha=.6;cx.beginPath();const an=s.h+(c?1:-1)*Math.PI/2;cx.moveTo(s.x+Math.cos(an)*26,s.y+Math.sin(an)*26);cx.lineTo(q.x,q.y);cx.stroke();cx.setLineDash([]);cx.globalAlpha=1;cx.lineWidth=4;cx.beginPath();cx.arc(q.x,q.y,13+Math.sin(now/120)*1.500,0,TAU);cx.stroke();cx.beginPath();cx.moveTo(q.x-6,q.y);cx.lineTo(q.x+6,q.y);cx.moveTo(q.x,q.y-6);cx.lineTo(q.x,q.y+6);cx.stroke();cx.restore()}));
    /* brume */
    if(g.phase!=="end")banks.forEach(b=>{if(!calm)b.x+=b.v*dt;if(b.x<-160)b.x=560;if(b.x>560)b.x=-160;const r=b.r*(1+Math.sin(now/2600+b.p)*.06);cx.globalAlpha=(play?.93:.7)*Math.max(0,2-cam.z);cx.drawImage(puff,b.x-r,b.y-r*.8,r*2,r*1.600)});cx.globalAlpha=1;
    if(ships&&play){lantern(0,now);lantern(1,now)}lamp=lamp.map(v=>Math.max(0,v-dt*1.100));
    /* cordes et marins : celui qu’on rejette est remplacé par un des nôtres, qui saute chez eux */
    if(g.fight&&ships){
      const [a,b]=ships;cx.lineCap="round";for(let i=-1;i<2;i++){const o=i*20,ax=a.x+Math.cos(a.h)*o,ay=a.y+Math.sin(a.h)*o,f=Math.cos(a.h-b.h)>0?1:-1,bx=b.x+Math.cos(b.h)*o*f,by=b.y+Math.sin(b.h)*o*f;for(const [w,c] of [[5,INK],[2.500,"#f0d9a8"]]){cx.lineWidth=w;cx.strokeStyle=c;cx.beginPath();cx.moveTo(ax,ay);cx.quadraticCurveTo((ax+bx)/2+Math.sin(now/200+i)*4,(ay+by)/2,bx,by);cx.stroke()}}
      men.forEach(m=>{const from=ships[1-m.on],to=ships[m.on],q=Math.max(0,Math.min(1,1-(m.end-now)/800)),o=(m.id%5-2)*11,fx=from.x+Math.cos(from.h)*o,fy=from.y+Math.sin(from.h)*o,tx=to.x+Math.cos(to.h)*o,ty=to.y+Math.sin(to.h)*o,z=Math.sin(q*Math.PI),x=fx+(tx-fx)*q,y=fy+(ty-fy)*q;
        cx.fillStyle="rgba(4,32,42,.35)";if(z>.02){cx.beginPath();cx.arc(x+z*8,y+z*14,6,0,TAU);cx.fill()}const r=7+z*7,hop=q>=1&&!calm?Math.abs(Math.sin(now/110+m.id))*2.500:0;cx.save();cx.translate(x,y-hop);cx.rotate(z*6);cx.lineWidth=2.500;cx.strokeStyle=INK;cx.fillStyle="#fff";cx.beginPath();cx.arc(0,0,r,0,TAU);cx.fill();cx.stroke();cx.fillStyle=A_SHIP[g.ship[1-m.on]].c;cx.beginPath();cx.arc(0,0,r*.66,0,TAU);cx.fill();cx.stroke();cx.restore()});
    }
    /* boulets : l'ombre file sur l'eau, le boulet monte puis retombe */
    balls.forEach((b,id)=>{if(g.paused)b.end+=dt*1000;const q=1-(b.end-now)/b.span;if(q>1.150){balls.delete(id);return}const k=Math.min(1,Math.max(0,q)),x=b.x0+(b.x1-b.x0)*k,y=b.y0+(b.y1-b.y0)*k,z=Math.sin(k*Math.PI),r=6+z*11;
      cx.fillStyle="rgba(4,32,42,.4)";cx.beginPath();cx.ellipse(x+z*16,y+z*26,r*.9,r*.6,0,0,TAU);cx.fill();if(!calm&&Math.random()<.7)part(x,y,R(-8,8),R(-8,8),R(.3,.7),R(3,7),b.m===2?"#c79aec":"#f1ead9","puff");
      cx.save();cx.translate(x,y);if(b.m===1){cx.rotate(now/60);cx.strokeStyle="#dfe9e6";cx.lineWidth=3;cx.beginPath();cx.moveTo(-r,0);cx.lineTo(r,0);cx.stroke();cx.fillStyle="#20323a";for(const d of [-r,r]){cx.beginPath();cx.arc(d,0,r*.6,0,TAU);cx.fill()}}else{cx.fillStyle=b.m===2?"#a465d8":"#20323a";cx.beginPath();cx.arc(0,0,r,0,TAU);cx.fill();cx.lineWidth=2;cx.strokeStyle=INK;cx.stroke();cx.fillStyle="rgba(255,255,255,.6)";cx.beginPath();cx.arc(-r*.35,-r*.35,r*.24,0,TAU);cx.fill()}cx.restore()});
    parts=parts.filter(o=>(o.t+=dt)<o.life);parts.forEach(o=>{o.x+=o.vx*dt;o.y+=o.vy*dt;o.vx*=1-2*dt;o.vy*=1-2*dt;o.r+=o.vr*dt;if(o.vz){o.z=Math.max(0,o.z+o.vz*dt);o.vz-=340*dt}const q=1-o.t/o.life,y=o.y-o.z*.6;cx.fillStyle=o.c;
      if(o.k==="puff"){cx.globalAlpha=q*.5;cx.beginPath();cx.arc(o.x,y,o.size*(1.700-q*.7),0,TAU);cx.fill()}
      else if(o.k==="chip"){cx.globalAlpha=Math.min(1,q*2);cx.save();cx.translate(o.x,y);cx.rotate(o.r);cx.fillRect(-o.size,-o.size*.3,o.size*2,o.size*.6);cx.restore()}
      else{cx.globalAlpha=q;cx.beginPath();cx.arc(o.x,y,Math.max(.1,o.size*(.4+q*.6)),0,TAU);cx.fill()}});cx.globalAlpha=1;
    rings=rings.filter(r=>(r.t+=dt)<r.d);rings.forEach(r=>{const q=r.t/r.d;cx.globalAlpha=1-q;cx.lineWidth=r.w*(1-q)+1;cx.strokeStyle=r.c;cx.beginPath();cx.arc(r.x,r.y,6+(r.to-6)*(1-(1-q)*(1-q)),0,TAU);cx.stroke()});cx.globalAlpha=1;
    cx.restore();cx.setTransform(res,0,0,res,0,0);
    if(play&&g.storm){cx.fillStyle="rgba(4,18,34,.42)";cx.fillRect(-30,-30,SW+60,SH+60);cx.strokeStyle="rgba(214,236,240,.5)";cx.lineWidth=1.500;cx.beginPath();if(!calm)for(let i=0;i<70;i++){const x=R(0,SW+60),y=R(-20,SH);cx.moveTo(x,y);cx.lineTo(x-9,y+26)}cx.stroke();if(!calm&&Math.random()<dt*.28){flash=.6;Son("tonnerre");quake(5)}}
    if(flash>0){flash-=dt;if(!calm){cx.globalAlpha=Math.max(0,flash)*.7;cx.fillStyle="#fff";cx.fillRect(-30,-30,SW+60,SH+60);cx.globalAlpha=1}}
    if(play){
      const s=Math.ceil((g.paused?g.left:Math.max(0,endAt-now))/1000),txt=g.storm?"Tempête":`${s/60|0}:${String(s%60).padStart(2,"0")}`;sides.forEach((e,k)=>{const c=e.querySelector(".clock");if(c.textContent!==txt){c.textContent=txt;c.classList.toggle("hot",g.storm||s<=20)}e.querySelector(".tank i").style.transform=`scaleX(${Math.min(1,(g.water[teamOf(k)]||0)/100)})`});
      const w=Math.ceil((waitEnd-now)/1000);if(w>0&&w<4&&w!==bip&&!g.paused){bip=w;Son("bip");both(String(w),"",900)}if(w<=0&&bip>0){bip=0;Son("go");both("Hissez les voiles !","",1200)}
      if(!g.paused&&g.flow)g.water=g.water.map((v,t)=>g.fight?v:Math.min(100,v+g.flow[t]*dt));
    }
  }

  /* ---------- Textes selon la phase ---------- */
  const pips=t=>`<span class="pips">${Array.from({length:g.need},(_,i)=>`<i class="${i<g.wins[t]?"on":""}"></i>`).join("")}</span>`;
  const put=(k,h)=>{const m=sides[k].querySelector(".msg");if(m.src_!==h){clearTimeout(m.t_);m.innerHTML=h;m.src_=h}};
  function texts(){
    sides.forEach((el,k)=>{
      const t=teamOf(k),n=A_SHIP[k].n;
      if(g.phase==="equipes")put(k,`<b>${n}</b>${t<0?"<p>Choisissez ce navire sur votre téléphone, et installez-vous de ce côté.</p>":`<p>${g.names[t].map(esc).join(", ")}</p><span class="ok">À bord</span>`}`);
      if(g.phase==="pret"){
        if(g.fall>2000&&g.last)put(k,`<b>${g.last.w===t?"Manche gagnée !":"Par le fond…"}</b>${pips(t)}`);
        else put(k,`<b>Manche ${g.round+1}</b>${pips(t)}<p>${rolesOf(g.names[t],g.round).map(([r,x])=>`${esc(x)} : ${A_ROLE[r].n.toLowerCase()}`).join("<br>")}</p>${g.ready[t]?'<span class="ok">Prêts</span>':"<p>Touchez « Prêts » sur votre téléphone</p>"}`);
      }
      if(g.phase==="end")put(k,g.gone?"<b>Partie arrêtée</b><p>Un téléphone a quitté la partie.</p>":`<b>${g.winner===t?"Victoire !":"Coulés…"}</b>${pips(t)}<p>${n} : ${g.names[t].map(esc).join(", ")}</p>`);
    });
    sides[0].querySelector(".foot").innerHTML=g.phase==="end"&&!wreck?'<button type="button" id="again">Rejouer</button><button type="button" class="alt" id="bleave">Quitter</button>':"";
    if($("again")){$("again").onclick=()=>room.send({t:"again"});$("bleave").onclick=room.leave}
  }
  /** Navires à quai, avant la première manche et entre deux manches. */
  function dock(){sunk=-1;balls.clear();men.clear();wakes=[[],[]];const l=g.names[0]||g.names[1]?[0,1]:[];ships=l.length&&g.ship.every(k=>k!==null)?g.ship.map(k=>k?{x:290,y:105,h:Math.PI,r:0}:{x:110,y:615,h:0,r:0}):null}
  function state(st){
    const first=!g,old=g;g=st.g;const now=Date.now();
    if(!on){on=true;$("board").classList.remove("hide");resize();fog();last=0;raf=requestAnimationFrame(frame)}
    if(first||st.fresh)seen=g.ev?.length?g.ev.at(-1).s:0;
    $("board").classList.toggle("play",g.phase==="mer");
    if(g.phase==="mer"){
      if(round!==g.round||first){round=g.round;fleet.reset();dock();fog();bip=0;clearTimeout(later);sides.forEach(e=>{const m=e.querySelector(".msg");clearTimeout(m.t_);m.innerHTML="";m.src_=null});if(!first)seen=0}
      fleet.sync(g);if(!ships)ships=fleet.pas(false);endAt=now+g.wait+g.left;waitEnd=now+g.wait;
      const ids=new Set(g.balls.map(b=>b.id));balls.forEach((b,k)=>ids.has(k)||b.end-now<120||balls.delete(k));
      g.balls.forEach(b=>{const o=balls.get(b.id);if(!o)balls.set(b.id,{...b,end:now+b.left});else if(Math.abs(o.end-now-b.left)>200)o.end=now+b.left});
      if(g.fight)g.fight.men.forEach((m,i)=>{const o=men.get(m.id)||{id:m.id};if(o.on!==m.on||Math.abs((o.end||0)-now-m.left)>250&&m.left)o.end=now+m.left;o.on=m.on;men.set(m.id,o)});else men.clear();
    }else balls.clear();
    (g.ev||[]).forEach(e=>{if(e.s>seen){seen=e.s;happen(e)}});
    if(g.phase==="mer"){wreck=false;return}
    if(g.phase==="equipes"||(g.phase==="pret"&&!g.last)||(g.phase==="pret"&&!old)||(g.phase==="end"&&!old))dock();
    clearTimeout(later);if(g.phase==="pret"&&g.last&&g.fall)later=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;wreck=false;$("board").classList.remove("play");dock();texts()}},g.fall);
    /* le temps du naufrage, les textes restent au bord */
    if(g.phase==="end"&&wreck)later=setTimeout(()=>{wreck=false;if(g){$("board").classList.remove("play");texts()}},4600);
    $("board").classList.toggle("play",wreck);texts();
  }
  function stop(){on=false;cancelAnimationFrame(raf);clearTimeout(later);g=null;round=-1;parts=[];rings=[];balls.clear();men.clear();fleet.reset();ships=null;sunk=-1;wreck=false;$("board").classList.add("hide")}
  addEventListener("resize",()=>{if(on)resize()});
  return{state,stop};
})();
