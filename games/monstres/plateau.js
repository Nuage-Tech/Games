/* Monstres en ville, téléphone du milieu : la ville en 3D, vue d'en haut, lisible des deux côtés de la table. Le serveur calcule le combat ; ici on le met en scène. */
const Plateau=(()=>{
  const $=id=>document.getElementById(id),W=390,PI=Math.PI,cv=$("arena"),sides=[...document.querySelectorAll(".side")],HUD=66;
  const R=(a,b)=>a+Math.random()*(b-a),lerp=(a,b,k)=>a+(b-a)*k,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=k=>k*k*(3-2*k),ang=(a,b)=>{let d=(b-a)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
  let S,H=780,k0=1,g=null,on=false,raf=0,last=0,T=0,seen=0,round=-1,endAt=0,waitEnd=0,waitAll=5200,lastBip=0,later=0,ko=null,quality=1,slow=0,frames=0;
  let shake=0,stop=0,dim=0,punch=0,flash=null,cam={x:0,y:0,z:0,yaw:0,pitch:1.2,dist:26,fov:.87,roll:0};
  let lots=Array(32).fill(0),was=lots.slice(),wob=Array(32).fill(0),bits=[],puffs=[],rings=[],marks=[],prj=new Map(),helis=new Map(),shots=[],beams=[null,null],cars=[];
  let mo=[0,1].map(()=>Object.assign(Monde.pose(),{tx:0,tz:0,ta:0,hp:180,sh:180,rage:0,step:0,armT:[0,0]}));
  /* tant qu'une équipe n'a pas choisi, elle a le monstre restant */
  const sideOf=t=>g.side[t]??(g.side[1-t]===null?t:1-g.side[1-t]),teamOf=s=>g.side.indexOf(s);
  const demo=[1,2,0,1,3,1,2,1,1,2,1,3,0,1,2,1];

  function resize(){
    const w=innerWidth,h=innerHeight,land=w>h,k=Math.min(w,h)/W,dpr=Math.min(2,devicePixelRatio||1)*quality;k0=k;
    H=Math.round(Math.max(w,h)/k);$("stage").style.height=H+"px";$("stage").style.transform=land?`translate(${w}px,0) rotate(90deg) scale(${k})`:`scale(${k})`;
    cv.width=Math.round(W*k*dpr);cv.height=Math.round(H*k*dpr);
  }
  /** Distance d'où l'on voit toute la ville entre les deux bandeaux. */
  const overhead=()=>Math.max(10.900*H/(H-HUD*2),5.900*H/W)/Math.tan(cam.fov/2);

  /* ---------- Débris, poussière, ondes ---------- */
  function bit(x,y,z,v,up,size,c,o){if(bits.length>230)bits.shift();const a=R(0,2*PI),s=R(.2,1)*v;bits.push(Object.assign({x,y,z,vx:Math.cos(a)*s,vy:R(.5,1)*up,vz:Math.sin(a)*s,a:R(0,6),b:R(0,6),va:R(-9,9),s:size*R(.6,1.3),q:R(.5,1),c,t:0,life:R(1.300,2.6)},o))}
  function puff(x,y,z,s,c="#e9dccb",v=1.2,life=1){if(puffs.length>130)puffs.shift();const a=R(0,2*PI);puffs.push({x,y,z,vx:Math.cos(a)*R(.2,1)*v,vy:R(.2,1.1),vz:Math.sin(a)*R(.2,1)*v,s:s*R(.6,1.3),c,t:0,life:life*R(.7,1.300)})}
  const dust=(x,z,n,s,v,c)=>{for(let i=0;i<n;i++)puff(x+R(-.6,.6),R(.1,.8),z+R(-.6,.6),s,c,v)};
  const ring=(x,y,z,to,c,life=.5)=>rings.push({x,y,z,to,c,t:0,life});
  const quake=v=>{if(!NG.calm())shake=Math.max(shake,v)};
  const SPARK=["#fff3b0","#ffb01f","#ff6a1c"];
  function boom(x,y,z,n,c=SPARK){for(let i=0;i<n;i++)bit(x,y,z,R(3,8),7,.17,c[i%c.length],{hot:1,life:R(.4,.9)})}
  /** Onomatopée d'affiche, posée dans la ville, tournée vers le côté s. */
  function bam(txt,x,z,s,c,big){
    const p=S.screen(x,2.5,z+(s?-1.7:1.7)),e=document.createElement("b"),size=Math.min(big?44:30,W*.8/(txt.length*.84));e.className="bam";e.textContent=txt;const w=txt.length*size*.44;e.style.cssText=`left:${clamp(p[0]*W,w+10,W-w-10)}px;top:${clamp(p[1]*H,HUD+40,H-HUD-40)}px;--c:${c};font-size:${size}px`;$("bams").appendChild(e);const r=(s?180:0)+R(-14,14);
    const a=e.animate([{transform:`translate(-50%,-50%) rotate(${r}deg) scale(.2)`,opacity:0},{transform:`translate(-50%,-50%) rotate(${r}deg) scale(1.250)`,opacity:1,offset:.18},{transform:`translate(-50%,-50%) rotate(${r}deg) scale(1)`,opacity:1,offset:.75},{transform:`translate(-50%,-50%) rotate(${r}deg) scale(.9)`,opacity:0}],{duration:big?1000:720,easing:"ease-out"});a.onfinish=()=>e.remove();
  }
  function fall(i,from,to,how){
    const x=LOTX(i),z=LOTZ(i),o=was[i],big=o>2,f=big?1.180:.98,n=o===1?12:Math.min(3,from-to)*11;
    for(let k=0;k<n;k++)bit(x+R(-.7,.7),o===1?R(.2,.8):R(to,from)*f,z+R(-.7,.7),how==="souffle"?5:2.6,how==="pied"?2.500:4.5,o===1?.28:.4,k%3?Monde.WALL[(Monde.H(i,1+(k&1))*8)|0]:"#7a7482");
    dust(x,z,o===1?6:13,o===1?.7:1.150,1.8);wob[i]=1;if(!to&&o>1)ring(x,.2,z,2.300,"#fff0d8");
  }

  /* ---------- Événements du serveur ---------- */
  function say(s,big,small,ms=1700){const m=sides[s].querySelector(".msg");clearTimeout(m.t_);m.src_=null;m.innerHTML=`<b>${big}</b>${small?`<p>${small}</p>`:""}`;NG.fx(m,[{transform:"scale(.4)",opacity:0},{transform:"scale(1.1)",opacity:1,offset:.6},{transform:"none"}],280);if(ms)m.t_=setTimeout(()=>{m.innerHTML=""},ms)}
  const HITS=["PAF !","BONG !","VLAN !","TCHAC !"],BIG=["BAOUM !","KRAAAK !","BADABOUM !"];const any=l=>l[Math.random()*l.length|0];
  function happen(e){
    const s=e.t===undefined?0:sideOf(e.t),p=e.t===undefined?null:mo[e.t],o=e.t===undefined?null:mo[1-e.t];
    if(e.k==="poing"){(e.arm===2?[0,1]:[e.arm]).forEach(i=>p.armT[i]=1);Son("vent")}
    if(e.k==="coup"){
      const small=e.how==="missile";p.flash=small?.5:1;p.squash=small?.05:.22;const y=1.500,x=lerp(p.x,o.x,.32),z=lerp(p.z,o.z,.32);
      if(small){puff(p.x,1.8,p.z,.6,"#6d6a78",1);boom(p.x,1.8,p.z,5);Son("poing");return}
      if(e.how==="souffle"){boom(p.x,1.5,p.z,10,[mon(1-s).b,"#ffffff"]);quake(.35);return}
      const big=e.how!=="poing";stop=NG.calm()?0:big?.11:.05;punch=big?1:.45;quake(big?.6:.26);boom(e.how==="immeuble"?p.x:x,y,e.how==="immeuble"?p.z:z,big?26:12);rings.push({x,y,z,to:big?2.600:1.500,c:"#ffffff",t:0,life:.3});
      if(e.how!=="immeuble")bam(any(big?BIG:HITS),x,z,1-s,big?"#ffd21f":"#ffffff",big);Son(big?"marteau":"poing");if(big)cri(s,900);
    }
    if(e.k==="garde"){p.squash=.08;quake(.12);const x=p.x+Math.cos(p.a)*1.2,z=p.z+Math.sin(p.a)*1.2;ring(x,1.7,z,1.500,"#bfe9ff",.35);bam("BLOQUÉ",x,z,s,"#bfe9ff");Son("garde")}
    if(e.k==="casse"){fall(e.c,e.w,e.v,e.how);lots[e.c]=e.v;quake(e.w===1?.09:.3);Son(e.w===1?"ecrase":"casse",90)}
    if(e.k==="arrache"){const x=LOTX(e.c),z=LOTZ(e.c);lots[e.c]=0;dust(x,z,12,1,1.500);for(let i=0;i<10;i++)bit(x,.4,z,2.500,4,.26,"#7a7482");p.carry=.05;p.k=e.w;p.seed=e.c;quake(.3);Son("arrache");cri(s,1500);bam("CRAAAC !",x,z,s,"#ffd21f")}
    if(e.k==="lance"){p.armT=[1,1];p.carry=0;p.k=0;Son("lance")}
    if(e.k==="impact"){const f=prj.get(e.id),y=e.hit==="monstre"?1.600:.6;prj.delete(e.id);boom(e.x,y,e.y,34);dust(e.x,e.y,20,1.300,3.200);for(let i=0;i<26;i++)bit(e.x,y+R(0,1.500),e.y,5,6.5,.42,i%3?Monde.WALL[(Monde.H(f?f.seed:1,1+(i&1))*8)|0]:"#7a7482");ring(e.x,.3,e.y,4.200,"#ffe9b0",.6);ring(e.x,.5,e.y,2.600,"#ffffff",.35);
      flash={c:"#ffffff",t:.12};stop=NG.calm()?0:.13;punch=1;quake(.95);Son("impact");bam(any(BIG),e.x,e.y,s,"#ffd21f",true)}
    if(e.k==="bond"){dust(p.x,p.z,7,.8,1.6);Son("bond")}
    if(e.k==="atterrit"){p.squash=.3;ring(p.tx,.2,p.tz,3,"#ffffff",.45);dust(p.tx,p.tz,14,1,3);quake(.55);Son("casse");crack(p.tx,p.tz,1.500)}
    if(e.k==="terre"){quake(.7);dust(p.x,p.z,12,1,2.200);crack(p.x,p.z,1.700);say(s,"À terre !","Tapez vite sur votre téléphone")}
    if(e.k==="debout"){ring(p.x,.3,p.z,2,"#ffffff",.4);cri(s,900)}
    if(e.k==="charge"){Son("charge");say(1-s,"Attention !",`${esc(mon(s).n)} prépare « ${esc(mon(s).att)} »`)}
    if(e.k==="souffle"){beams[e.t]={t:0};flash={c:mon(s).b,t:.18};quake(.6);Son("souffle");cri(s);bam(mon(s).cri,p.x,p.z,s,mon(s).b,true)}
    if(e.k==="helico"){Son("helico");if(e.o===undefined)say(s,"L’armée arrive !","Chassez l’hélicoptère sur votre téléphone",2400)}
    if(e.k==="helicofin"){const h=[...helis.values()].find(h=>h.team===e.t);if(h){boom(h.x,h.y,h.z,20);for(let i=0;i<8;i++)bit(h.x,h.y,h.z,3,3,.22,"#5e7a35");ring(h.x,h.y,h.z,2,"#ffe9b0")}Son("impact")}
    if(e.k==="missile"){const h=helis.get(e.id);if(h)shots.push({a:[h.x,h.y,h.z],team:e.t,t:0})}
    if(e.k==="subite"){Son("go");[0,1].forEach(s=>say(s,"Égalité !","Le prochain coup décide",2600))}
    if(e.k==="fin"){
      const w=e.w,l=1-w;clearBeams();if(!g.last||g.last.how!=="ko"){Son("victoire");ko={t:0,at:Date.now(),w,l,soft:true};return}
      ko={t:0,at:Date.now(),w,l};stop=.25;flash={c:"#ffffff",t:.3};quake(1.300);boom(mo[l].x,1.500,mo[l].z,40);ring(mo[l].x,.4,mo[l].z,6,"#ffffff",.9);Son("ko");cri(sideOf(l),1);setTimeout(()=>{Son("victoire");cri(sideOf(w))},2100);
    }
  }
  const clearBeams=()=>{beams=[null,null]};
  function crack(x,z,r){if(marks.length>46)marks.shift();marks.push({x,z,r,a:R(0,6),k:1})}

  /* ---------- Circulation : quelques voitures, tant qu'un monstre ne marche pas dessus ---------- */
  function traffic(){cars=Array.from({length:15},(_,i)=>{const v=i%2,l=v?(i>>1)%3*2.5-2.500:(i>>1)%7*2.500-7.500,d=R(0,1)<.5?1:-1;return{v,l:l+d*.17*(v?-1:1),d,p:R(-1,1)*(v?10:5),s:R(.7,1.4),c:["#ffc928","#ff5236","#ffffff","#3fc1a5","#5b8bff","#2b2d42"][i%6],flat:0,x:0,z:0,a:0}})}
  function drive(dt,live){for(const c of cars){if(!c.flat){c.p+=c.d*c.s*dt;const m=c.v?10.2:5.200;if(c.p>m)c.p=-m;if(c.p<-m)c.p=m}else if((c.flat+=dt)>14){c.flat=0;c.p=(c.v?10.2:5.200)*-c.d}
    c.x=c.v?c.l:c.p;c.z=c.v?c.p:c.l;c.a=c.v?(c.d>0?PI/2:-PI/2):(c.d>0?0:PI);if(live&&!c.flat)for(const m of mo)if(m.h<.2&&Math.hypot(m.x-c.x,m.z-c.z)<.75){c.flat=.01;puff(c.x,.2,c.z,.4);Son("clic",120)}}}

  /* ---------- Image par image ---------- */
  function pose(m,t,dt){
    const x0=m.x,z0=m.z,k=1-Math.exp(-dt*11);m.x+=(m.tx-m.x)*k;m.z+=(m.tz-m.z)*k;m.a+=ang(m.a,m.ta)*(1-Math.exp(-dt*13));m.t=T+t*1.700;if(m.born<1)m.born=Math.min(1,m.born+dt*.62);
    const v=dt?Math.hypot(m.x-x0,m.z-z0)/dt:0,air=m.airLeft>0;m.go+=((air||m.d?0:clamp(v/2,0,1))-m.go)*Math.min(1,dt*9);const w=m.walk;m.walk+=v*dt*2.700;
    if(m.go>.3&&Math.floor(w/PI)!==Math.floor(m.walk/PI)){const s=Math.floor(m.walk/PI)%2?1:-1,fx=m.x-Math.sin(m.a)*.55*s,fz=m.z+Math.cos(m.a)*.55*s;quake(.05);Son("pas",120);puff(fx,.1,fz,.35,"#cfc3b6",.7,.6);if(marks.length>46)marks.shift();marks.push({x:fx,z:fz,r:.34,a:m.a,k:0})}
    if(air){m.airLeft-=dt;m.h=Math.sin(PI*clamp(1-m.airLeft/.65,0,1))*2.600}else m.h=Math.max(0,m.h-dt*9);
    for(const i of [0,1]){m.armT[i]=Math.max(0,m.armT[i]-dt*3.600);const q=1-m.armT[i];m.arm[i]=m.armT[i]?q<.25?q*4:1-ease((q-.25)/.75):0}
    m.guard+=((m.gd?1:0)-m.guard)*Math.min(1,dt*14);m.carry+=((m.k?1:0)-m.carry)*Math.min(1,dt*7);m.down+=((m.d?1:0)-m.down)*Math.min(1,dt*(m.d?9:5));m.charge+=((m.ch?1:0)-m.charge)*Math.min(1,dt*(m.ch?1.600:8));
    m.mouth+=((m.b?1:m.ch?.55:m.shout>0?.8:0)-m.mouth)*Math.min(1,dt*10);if(m.shout>0)m.shout-=dt;m.flash=Math.max(0,m.flash-dt*5);m.squash=Math.max(0,m.squash-dt*1.300);m.sh+=(m.hp-m.sh)*Math.min(1,dt*2.500);
  }
  function camera(dt,now){
    const top={x:0,y:0,z:0,yaw:0,pitch:PI/2-.0005,dist:overhead(),roll:0},play=g.phase==="duel";let c=top,k=1-Math.exp(-dt*3.500);
    if(ko&&ko.t<(ko.soft?2.500:5.200)){const l=mo[ko.soft?ko.w:ko.l];c={x:l.x*.9,y:1,z:l.z*.9,yaw:.6+T*.35,pitch:.62,dist:9.5,roll:0};k=1-Math.exp(-dt*2.600)}
    else if(scene&&!play){const m=mo[scene.t],s=sideOf(scene.t);c={x:m.x,y:1.450,z:m.z,yaw:(s?-.35:PI-.35)+Math.sin(T*.5)*.2,pitch:.42,dist:7.6,roll:0};k=1-Math.exp(-dt*2)}
    else if(!play){c={x:Math.sin(T*.13)*1.5,y:0,z:Math.cos(T*.11)*3,yaw:T*.12,pitch:.78+Math.sin(T*.2)*.1,dist:Math.max(21,13*H/W*.9),roll:0};k=1-Math.exp(-dt*1.600)}
    else{
      const w=(waitEnd-now)/1000,q=1-clamp((w-1.500)/3.500,0,1);
      if(w>1.500&&!NG.calm()){/* arrivée : au ras de la rue, puis on monte au-dessus de la ville */const e=ease(q);Object.assign(cam,{x:0,y:lerp(1.500,0,e),z:lerp(6.500,0,e),yaw:lerp(PI,0,e*e),pitch:lerp(.2,top.pitch,Math.pow(e,1.300)),dist:lerp(6.500,top.dist,e*e)});return cam}
      const [a,b]=mo;c.x=(a.x+b.x)*.05;c.z=(a.z+b.z)*.09;k=1-Math.exp(-dt*(cam.pitch<1.5?6:2.500));
    }
    for(const i in c)cam[i]+=(i==="yaw"?ang(cam.yaw,c.yaw):c[i]-cam[i])*k;return cam;
  }
  function frame(ts){
    if(!on)return;raf=requestAnimationFrame(frame);const raw=Math.min(.05,(ts-last)/1000||.016),now=Date.now();
    /* téléphone à la peine : on dessine moins de points, jamais moins d'effets */
    if(last&&document.visibilityState==="visible"){slow=slow*.95+(ts-last)*.05;if(++frames>90&&slow>30&&quality>.5){quality-=.17;frames=0;slow=16;resize()}}last=ts;
    let dt=raw;if(stop>0){stop-=raw;dt=raw*.06}else if(ko&&!ko.soft&&ko.t<1.900)dt=raw*.4;if(g.paused)dt=0;T+=dt;if(ko)ko.t=(now-ko.at)/1000;
    const play=g.phase==="duel";mo.forEach((m,t)=>pose(m,t,dt));
    const night=Math.max(...mo.map(m=>m.charge),...beams.map(b=>b?1:0),play&&g.sudden?.5:0);dim+=(night-dim)*Math.min(1,raw*5);
    S.begin();Monde.ground(S);for(let i=0;i<3;i++){const q=T*.12*(i&1?1:-1)+i*3,x=(i&1?1:-1)*(7.400+i*.4),z=((q*3+60)%30)-15;Monde.boat(S,x,i&1?z:-z,i&1?PI/2:-PI/2,["#ff5236","#ffc928","#fff"][i])}
    for(let i=0;i<32;i++){wob[i]=Math.max(0,wob[i]-dt*1.600);Monde.lot(S,i,lots[i],was[i],wob[i]?Math.sin(wob[i]*26)*wob[i]:0)}
    drive(dt,play||ko);cars.forEach(c=>Monde.car(S,c,c.flat));
    for(const m of marks){if(m.k){for(let i=0;i<7;i++){const a=m.a+i*.9;S.push().move(m.x+Math.cos(a)*m.r*.5,.025,m.z+Math.sin(a)*m.r*.5).turnY(a).size(m.r*(.6+(i%3)*.2),.02,.1);S.box("#1a1a28");S.pop()}S.push().move(m.x,.02,m.z).size(m.r*.9,.02,m.r*.9);S.tube("#2a2a3a");S.pop()}else{S.push().move(m.x,.03,m.z).turnY(m.a).size(m.r*1.700,.02,m.r*1.200);S.tube("#40405a");S.pop()}}
    const mouth=mo.map((m,t)=>scene&&!play&&t!==scene.t?[0,0,0]:Monde.monster(S,mon(sideOf(t)).look,m,m.seed||0));
    prj.forEach(f=>{f.d+=dt*9;f.x+=Math.cos(f.a)*dt*9;f.z+=Math.sin(f.a)*dt*9;const q=clamp(f.d/f.r,0,1);S.push().move(f.x,1.200+Math.sin(q*PI)*2+(1-q)*1.500,f.z).turnY(f.a).turnZ(-f.d*1.100).size(.92);Monde.tower(S,0,-1,0,f.k,f.k,f.seed,0);S.pop();if(Math.random()<dt*50)puff(f.x,2.200,f.z,.5,"#e9dccb",.5,.7)});
    /* hélicoptères */
    helis.forEach(h=>{h.in-=dt;const m=mo[h.team],a=T*.9+h.id*2.100,go=h.in>0?1-Math.exp(-dt*2.200):1-Math.exp(-dt*5);h.x+=(m.x+Math.cos(a)*1.900-h.x)*go;h.z+=(m.z+Math.sin(a)*1.900-h.z)*go;h.y+=(3.600+Math.sin(T*3+h.id)*.12-h.y)*go;const f=Math.atan2(m.z-h.z,m.x-h.x);h.a+=ang(h.a,f)*Math.min(1,dt*6);Monde.heli(S,h.x,h.y,h.z,h.a,T);S.glow(h.x,h.y-.2,h.z,.3+.1*Math.sin(T*12),"#ff3020",.8)});
    shots=shots.filter(s=>(s.t+=dt*3.200)<1);shots.forEach(s=>{const m=mo[s.team],q=s.t,x=lerp(s.a[0],m.x,q),y=lerp(s.a[1],1.6,q),z=lerp(s.a[2],m.z,q);S.push().move(x,y,z).size(.16);S.ball("#ffb01f",3);S.pop();S.glow(x,y,z,.5,"#ff8a1f");if(Math.random()<dt*60)puff(x,y,z,.2,"#ffffff",.2,.5)});
    /* souffle : il s'allonge, ondule et éclaire la ville */
    let beam=null,bc="#fff";beams.forEach((b,t)=>{if(!b)return;b.t+=dt;const m=mo[t];if(b.t>1.700||(play&&!m.b&&b.t>.4)){beams[t]=null;return}
      const c=mon(g.side[t]).b,o=mouth[t],len=Math.min(24,b.t*17),w=(b.t<.12?b.t/.12:b.t>1.450?(1.700-b.t)/.25:1)*(1+Math.sin(T*60)*.1),dx=Math.cos(m.a),dz=Math.sin(m.a);beam=[o[0],o[2],m.a,len];bc=c;quake(.3);
      S.push().move(o[0]+dx*len/2,o[1],o[2]+dz*len/2).turnY(m.a).turnZ(-PI/2);S.push().size(.62*w,len,.62*w);S.tube("#ffffff",3);S.pop();S.pop();
      for(let i=0;i<=len*2.200;i++){const q=i/2.200;S.glow(o[0]+dx*q,o[1],o[2]+dz*q,(1.250+Math.sin(q*3-T*30)*.25)*w,c,.55)}
      for(let i=0;i<4;i++){const q=len*((T*1.600+i/4)%1);S.glow(o[0]+dx*q,o[1],o[2]+dz*q,1.500*w,"#ffffff",.5,true)}
      S.glow(o[0]+dx*len,o[1],o[2]+dz*len,3*w,c,1);S.glow(o[0],o[1],o[2],2*w,c,1);if(Math.random()<dt*60)bit(o[0]+dx*len*R(.1,1),1.2,o[2]+dz*len*R(.1,1),4,5,.2,c,{hot:1,life:.6})});
    mo.forEach((m,t)=>{const c=mon(sideOf(t)).b,o=mouth[t];if(m.charge>.05){for(let i=0;i<14;i++){const a=i*2.4+T*2,q=1-(T*1.700+i/14)%1,r=q*3.200;S.glow(o[0]+Math.cos(a)*r,o[1]+Math.sin(a*1.700)*r*.4,o[2]+Math.sin(a)*r,.3*(1-q)+.12,c,m.charge)}S.glow(o[0],o[1],o[2],m.charge*(1.700+Math.sin(T*40)*.2),c,1)}
      else if(m.rage>=100&&play)for(let i=0;i<5;i++){const q=(T*.9+i/5)%1,a=i*2.500;S.glow(m.x+Math.cos(a)*1.100,.4+q*2.800,m.z+Math.sin(a)*1.100,.34*(1-q),c,.9)}});
    bits=bits.filter(b=>(b.t+=dt)<b.life);bits.forEach(b=>{b.vy-=15*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.a+=b.va*dt;b.b+=b.va*.7*dt;if(b.y<b.s*.4){b.y=b.s*.4;b.vy*=-.38;b.vx*=.55;b.vz*=.55;b.va*=.4;if(Math.abs(b.x)>5.300||Math.abs(b.z)>10.300)b.life=0}
      const q=Math.min(1,(b.life-b.t)*3)*b.s;S.push().move(b.x,b.y,b.z).turnY(b.a).turnZ(b.b).size(q*1.200,q*b.q,q);S.box(b.c,b.hot?3:0);S.pop();if(b.hot)S.glow(b.x,b.y,b.z,q*2.200,b.c,.7)});
    puffs=puffs.filter(p=>(p.t+=dt)<p.life);puffs.forEach(p=>{const q=p.t/p.life,s=p.s*(q<.2?q*5:1-(q-.2)/.8);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=1-2*dt;p.vz*=1-2*dt;if(s>.02){S.push().move(p.x,p.y,p.z).size(s);S.ball(p.c);S.pop()}});
    rings=rings.filter(r=>(r.t+=dt)<r.life);rings.forEach(r=>{const q=r.t/r.life;S.glow(r.x,r.y,r.z,.3+(r.to-.3)*(1-(1-q)*(1-q)),r.c,(1-q)*.95,true)});
    punch=Math.max(0,punch-raw*4);shake=Math.max(0,shake-raw*(shake>.6?2.200:1.300));const c=camera(raw,now),sh=NG.calm()?0:shake*shake*.9+shake*.12;
    S.end({x:c.x+R(-sh,sh),y:c.y,z:c.z+R(-sh,sh),yaw:c.yaw,pitch:c.pitch,dist:c.dist*(1-punch*.045),fov:c.fov,roll:R(-sh,sh)*.05},{dim,time:T,beam,beamC:bc,poils:4});
    const f=$("flash");if(flash){flash.t-=raw;if(flash.t<=0||NG.calm()){flash=null;f.style.opacity=0}else{f.style.background=flash.c;f.style.opacity=Math.min(.75,flash.t*5)}}
    hud(play,now);
  }
  function hud(play,now){
    if(play){
      const left=g.paused?g.left:Math.max(0,endAt-now),s=Math.ceil(left/1000),txt=g.sudden?"!":NG.mmss(s);sides.forEach(e=>{const c=e.querySelector(".clock");if(c.textContent!==txt){c.textContent=txt;c.classList.toggle("hot",g.sudden||s<=30)}});
      const w=Math.ceil((waitEnd-now)/1000);if(w>0&&w<4&&w!==lastBip&&!g.paused){lastBip=w;Son("bip");sides.forEach((_,i)=>say(i,String(w),"",800))}
      if(w<=0&&lastBip>0){lastBip=0;Son("go");[0,1].forEach(i=>{say(i,"À l’attaque !","",900);cri(i)});mo.forEach(m=>{m.shout=1})}
      sides.forEach((e,i)=>{const m=mo[teamOf(i)];e.hp_??=e.querySelector(".hp i");e.gh_??=e.querySelector(".hp u");e.rg_??=e.querySelector(".rg i");e.hp_.style.transform=`scaleX(${m.hp/180})`;e.gh_.style.transform=`scaleX(${m.sh/180})`;e.rg_.style.transform=`scaleX(${m.rage/100})`;e.classList.toggle("full",m.rage>=100);e.classList.toggle("low",m.hp<45)});
    }
  }

  /* ---------- Textes selon la phase ---------- */
  const pips=t=>`<span class="pips">${Array.from({length:g.need},(_,i)=>`<i class="${i<g.wins[t]?"on":""}"></i>`).join("")}</span>`;
  const put=(s,h)=>{const m=sides[s].querySelector(".msg");if(m.src_!==h){clearTimeout(m.t_);m.src_=h;m.innerHTML=h}};
  function texts(){
    if(ko)ko.t=(Date.now()-ko.at)/1000;
    $("board").dataset.p=g.phase;
    if(scene&&g.phase!=="duel"){[0,1].forEach(s=>put(s,""));return}
    sides.forEach((el,s)=>{
      el.style.setProperty("--c",mon(s).c);el.style.setProperty("--b",mon(s).b);el.querySelector(".nom").textContent=mon(s).n;const t=teamOf(s);
      if(g.phase==="equipes")put(s,t<0?(g.forge||[]).some(Boolean)?"<b>Un monstre est en train de naître…</b>":`<b>Place libre</b><p>Choisissez ou inventez votre monstre sur votre téléphone.</p>`:`<b>${esc(mon(s).n)}</b><p>${g.names[t].map(esc).join(", ")}</p><span class="ok">Installez-vous de ce côté</span>`);
      if(g.phase==="pret"){
        if(g.fall>1500&&g.last){const w=g.last.w===t;put(s,ko&&ko.t<1.700&&!ko.soft?`<b class="ko">K.-O. !</b>`:`<b>${w?"Manche gagnée !":g.last.how==="ko"?"Au tapis…":"Manche perdue"}</b>${pips(t)}`)}
        else put(s,`<b>Manche ${g.round+1}</b>${pips(t)}<p>${rolesOf(g.names[t],g.round).map(([r,n])=>`${esc(n)} : ${M_ROLE[r].n.toLowerCase()}`).join("<br>")}</p>${g.ready[t]?'<span class="ok">Prêts</span>':"<p>Touchez « Prêts » sur votre téléphone</p>"}`);
      }
      if(g.phase==="end")put(s,g.gone?"<b>Partie arrêtée</b><p>Un téléphone a quitté la partie.</p>":ko&&ko.t<1.700&&!ko.soft?`<b class="ko">K.-O. !</b>`:`<b>${g.winner===t?"La ville est à vous !":"Vaincus…"}</b>${pips(t)}<p>${g.names[t].map(esc).join(", ")}</p>`);
    });
    sides[0].querySelector(".foot").innerHTML=g.phase==="end"&&(!ko||ko.t>1.700)?'<button type="button" id="again">Rejouer</button><button type="button" class="alt" id="bleave">Quitter</button>':"";
    if($("again")){$("again").onclick=()=>room.send({t:"again"});$("bleave").onclick=room.leave}
  }
  /** Ville neuve, monstres à leur place. */
  function reset(l){
    lots=l.slice();was=l.slice();wob.fill(0);marks=[];bits=[];puffs=[];rings=[];shots=[];prj.clear();helis.clear();clearBeams();ko=null;traffic();
    [0,1].forEach(t=>{const s=sideOf(t);Object.assign(mo[t],Monde.pose(),{x:0,z:s?-8.600:8.600,a:s?PI/2:-PI/2,hp:180,sh:180,rage:0,armT:[0,0],airLeft:0,gd:0,d:0,ch:0,b:0,shout:0});Object.assign(mo[t],{tx:mo[t].x,tz:mo[t].z,ta:mo[t].a})});
  }
  const fresh=()=>{const l=demo.concat(demo.slice().reverse());reset(l)};
  /** Une équipe vient de choisir : son monstre se construit au milieu de la ville, puis pousse son cri. */
  let vus=["",""],scene=null;   /* scene : naissance en cours, { t, fin } */
  function naissance(first){
    [0,1].forEach(t=>{const k=g.names[t]?JSON.stringify(g.look[t]):"",m=mo[t];if(k===vus[t])return;vus[t]=k;if(!k||first||g.phase==="duel")return;
      if(typeof g.look[t]==="object"){m.born=0;const s=sideOf(t);scene={t,fin:Date.now()+3600};Object.assign(m,{x:0,z:s?-1.900:1.900,tx:0,tz:s?-1.900:1.900});Object.assign(cam,{x:0,y:1.300,z:m.z,yaw:s?.5:PI+.5,pitch:.5,dist:11});setTimeout(()=>{scene=null;if(on&&g&&g.phase!=="duel")texts()},3600)}clearTimeout(m.cri_);m.cri_=setTimeout(()=>{if(!on||!g||!g.names[t])return;const s=sideOf(t);m.shout=1.300;cri(s);quake(.5);ring(m.x,.3,m.z,4,mon(s).b,.7);dust(m.x,m.z,10,1,2.500);bam(mon(s).cri,m.x,m.z,s,mon(s).b,true)},typeof g.look[t]==="object"?1650:250)});
  }
  function state(st){
    const first=!g;g=st.g;const now=Date.now();
    if(!S){try{S=Scene(cv)}catch(e){S=null}if(!S){$("board").classList.remove("hide");put(0,"<b>Oh non !</b><p>Ce téléphone ne sait pas afficher la ville en 3D. Créez la partie depuis un autre téléphone.</p>");return}}
    if(!on){on=true;$("board").classList.remove("hide");resize();last=0;fresh();raf=requestAnimationFrame(frame)}
    if(first||st.fresh)seen=g.ev?.length?g.ev.at(-1).s:0;
    if(g.phase==="duel"){
      const l=[...g.lots].map(Number);
      if(round!==g.round||first){round=g.round;if(!first)seen=0;reset(l);[0,1].forEach(s=>{const m=sides[s].querySelector(".msg");m.innerHTML="";m.src_=null});lastBip=0;Object.assign(cam,{pitch:1.500,dist:overhead()});$("board").dataset.p="duel";texts()}
      endAt=now+g.left;waitEnd=now+g.wait;
      g.m.forEach((m,t)=>{const o=mo[t];Object.assign(o,{tx:m.x,tz:m.y,ta:m.a,hp:m.hp,rage:m.rage,gd:m.g,d:m.d,ch:m.ch,b:m.b});if(m.air&&!(o.airLeft>0))o.airLeft=m.air/1000;if(!m.air)o.airLeft=0});
      const ids=new Set(g.prj.map(p=>p.id));prj.forEach((_,k)=>ids.has(k)||prj.delete(k));
      g.prj.forEach(p=>{const o=prj.get(p.id);if(!o)prj.set(p.id,{k:p.k,x:p.x,z:p.y,a:p.a,d:p.d,r:p.r,seed:p.id*7%32});else{o.x=lerp(o.x,p.x,.4);o.z=lerp(o.z,p.y,.4);o.d=lerp(o.d,p.d,.4)}});
    }
    (g.ev||[]).forEach(e=>{if(e.s>seen){seen=e.s;happen(e)}});
    if(g.phase==="duel"){
      [...g.lots].forEach((v,i)=>{lots[i]=+v});g.m.forEach((m,t)=>{mo[t].k=m.c});
      const ids=new Set(g.heli.map(h=>h.id));helis.forEach((_,k)=>ids.has(k)||helis.delete(k));
      g.heli.forEach(h=>{const o=helis.get(h.id);if(!o)helis.set(h.id,{id:h.id,team:h.t,x:R(0,1)<.5?-9:9,y:5,z:R(-5,5),a:0,in:h.in/1000});else{o.team=h.t;o.in=h.in/1000}});
    }else{mo.forEach((m,t)=>{Object.assign(m,{gd:0,ch:0,b:0,airLeft:0});if(g.last&&(g.phase!=="end"||!g.gone)&&round>=0&&ko){m.d=!ko.soft&&t===ko.l?1:0;if(t===ko.w&&ko.t<.1)m.shout=3}});helis.clear();prj.clear()}
    if(first&&g.phase==="equipes")fresh();if(g.phase==="equipes"||(g.phase==="pret"&&!g.last))[0,1].forEach(t=>{const s=sideOf(t);mo[t].tx=0;mo[t].tz=s?-1.900:1.900;mo[t].ta=s?PI/2:-PI/2});
    /* entre deux manches, la ville se reconstruit une fois la chute montrée */
    clearTimeout(later);
    if((g.phase==="pret"||g.phase==="end")&&g.last){const f=g.fall||0;later=setTimeout(()=>{if(!g)return;texts();if(g.phase==="pret")later=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;fresh();[0,1].forEach(t=>{const s=g.side[t];Object.assign(mo[t],{tz:s?-1.900:1.900,z:s?-1.900:1.900})});texts()}},Math.max(0,f-1750))},ko&&ko.t<1.700?1750:0)}
    naissance(first);if(g.phase!=="duel")texts();
  }
  function off(){on=false;cancelAnimationFrame(raf);clearTimeout(later);g=null;round=-1;ko=null;vus=["",""];scene=null;$("bams").innerHTML="";$("board").classList.add("hide")}
  addEventListener("resize",()=>{if(on)resize()});
  return{state,stop:off};
})();
