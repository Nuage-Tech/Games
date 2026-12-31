/* Abordage !, téléphone d'équipage : l'intérieur du navire. Le serveur décide de tout ; ce fichier montre et envoie les gestes. */
const Navire=(()=>{
  const $=id=>document.getElementById(id),TAU=Math.PI*2,deck=$("deck"),water=$("water"),wc=water.getContext("2d"),fleet=Flotte();
  let g=null,on=false,raf=0,last=0,round=-1,seen=0,waitEnd=0,bip=0,level=0,eau=0,flow=0,tilt=0,ammo=0,helm=0,sent=0,sentAt=0,grab=null,tellT=0,ships=null,pumpAt=0,fightEnd=0,W=0,H=0;
  const holes=new Map(),mess=new Map(),men=new Map(),gone=new Set();
  const live=()=>g&&g.phase==="mer"&&!g.paused&&Date.now()>=waitEnd,busy=()=>!!(g&&g.fight),send=m=>room.send({...m,r:g.round});
  const press=(el,f)=>{el.addEventListener("pointerdown",e=>{if(e.button)return;e.preventDefault();f(e)});el.addEventListener("click",e=>{if(!e.detail)f(e)})};
  const capture=(el,e)=>{try{el.setPointerCapture(e.pointerId)}catch(x){/* doigt déjà levé */}};
  function tell(t,ms=1900){clearTimeout(tellT);const e=$("tell");e.textContent=t;e.className="on";NG.fx(e,[{transform:"translateX(-50%) scale(.8)"},{transform:"translateX(-50%)"}],180);tellT=setTimeout(()=>{e.className="";e.textContent=""},ms)}

  /* ---------- Canons ---------- */
  const NEXT=["Poudre","Charger","Tasser","Feu !"];
  $("guns").innerHTML=[0,1].map(c=>`<div class="gun" data-c="${c}"><div class="port" role="slider" tabindex="0" aria-label="Distance de tir, canon ${c?"tribord":"bâbord"}" aria-valuemin="0" aria-valuemax="100"><canvas></canvas><span>${c?"Tribord":"Bâbord"}</span></div><button type="button" class="load"></button></div>`).join("");
  const guns=[...document.querySelectorAll(".gun")].map((el,c)=>{
    const port=el.querySelector(".port"),cv=el.querySelector("canvas"),G={c,el,port,cv,x:cv.getContext("2d"),btn:el.querySelector(".load"),n:0,m:0,e:.4,ready:0,ram:0,kick:0,smoke:[],drag:null,sent:0,at:0};
    port.addEventListener("pointerdown",e=>{if(e.button||G.drag)return;e.preventDefault();capture(port,e);G.drag={id:e.pointerId,y:e.clientY,e:G.e}});
    port.addEventListener("pointermove",e=>{if(!G.drag||e.pointerId!==G.drag.id)return;aim(G,G.drag.e+(G.drag.y-e.clientY)/(port.clientHeight*1.300))});
    ["pointerup","pointercancel","lostpointercapture"].forEach(t=>port.addEventListener(t,e=>{if(G.drag&&e.pointerId===G.drag.id){G.drag=null;push(G,true)}}));
    port.addEventListener("keydown",e=>{const d={ArrowUp:.05,ArrowDown:-.05}[e.key];if(d){e.preventDefault();aim(G,G.e+d);push(G,true)}});
    press(G.btn,()=>work(G));
    return G;
  });
  function aim(G,e){G.e=Math.max(0,Math.min(1,e));G.port.setAttribute("aria-valuenow",Math.round(G.e*100));push(G)}
  /** Envoie la hausse au plus huit fois par seconde ; la mire suit sur la mer. */
  function push(G,force){const n=Date.now();if(!live()||busy()||Math.abs(G.sent-G.e)<.004||(!force&&n-G.at<120))return;G.sent=G.e;G.at=n;send({t:"aim",c:G.c,e:+G.e.toFixed(3)})}
  function work(G){
    if(!live()||busy())return;if(Date.now()<G.ready)return;
    if(G.n===2){Son("tasse");NG.tap(14);G.rod=1;if(++G.ram<3){G.btn.style.setProperty("--p",G.ram/3);return}}
    else NG.tap(10);
    if(G.n===3){
      Son("feu");NG.tap(60);send({t:"fire",c:G.c,e:+G.e.toFixed(3)});G.kick=1;for(let i=0;i<16;i++)G.smoke.push({x:(Math.random()-.5)*26,y:0,v:40+Math.random()*90,s:(Math.random()-.5)*50,r:8+Math.random()*14,t:0});
      if(!NG.calm())deck.animate([{transform:"none"},{transform:`translate(${G.c?-9:9}px,7px)`},{transform:"none"}],{duration:240});
      G.n=0;G.m=0;G.ready=Date.now()+800;
    }else{
      const k=G.n+1,m=k===2?pick():0;send({t:"load",c:G.c,k,m});if(k===2){Son("boulet");G.m=m}if(k===1)Son("poudre");G.n=k;G.ready=Date.now()+300;G.ram=0;
    }
    draw();
  }
  const pick=()=>ammo&&g.stock[ammo]>0?ammo:0;
  $("ammo").innerHTML=A_AMMO.map((a,i)=>`<button type="button" role="radio" data-m="${i}" aria-label="${a.n}, ${a.t}">${AMMO_SVG[i]}<span>${a.n}</span><b></b></button>`).join("");
  document.querySelectorAll("#ammo button").forEach(b=>press(b,()=>{const m=+b.dataset.m;if(m&&!(g?.stock?.[m]>0))return tell("Il faut repêcher une caisse sur la mer");ammo=m;Son("clic");draw()}));

  /* ---------- Barre et pompe ---------- */
  const wheel=$("wheel");wheel.innerHTML=WHEEL;const rose=wheel.firstElementChild;
  const angle=e=>{const r=wheel.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)};
  const tied=()=>[...mess.values()].some(m=>m.k==="chaines");
  wheel.addEventListener("pointerdown",e=>{if(e.button||grab)return;e.preventDefault();if(!live()||busy())return;if(tied())return tell("La barre est coincée : tranchez les chaînes");capture(wheel,e);grab={id:e.pointerId,a:angle(e)}});
  wheel.addEventListener("pointermove",e=>{if(!grab||e.pointerId!==grab.id)return;const a=angle(e);helm=Math.max(-1,Math.min(1,helm+Mer.tour(a-grab.a)/1.900));grab.a=a;steer()});
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>wheel.addEventListener(t,e=>{if(grab&&e.pointerId===grab.id)grab=null}));
  wheel.addEventListener("keydown",e=>{const d={ArrowLeft:-.34,ArrowRight:.34}[e.key];if(d){e.preventDefault();helm=Math.max(-1,Math.min(1,helm+d));grab={key:1};steer(true)}});wheel.addEventListener("keyup",e=>{if(e.key.startsWith("Arrow"))grab=null});
  function steer(force){const n=Date.now(),h=Math.abs(helm)<.06?0:helm;wheel.setAttribute("aria-valuenow",Math.round(h*100));if(!live()||busy()||h===sent||(!force&&n-sentAt<110))return;sent=h;sentAt=n;send({t:"helm",a:+h.toFixed(3)})}
  const pump=$("pump");let stroke=null;
  function pumped(){if(!live()||busy())return;if(g.storm)return tell("La pompe est noyée : bouchez les brèches !");const n=Date.now();if(n-pumpAt<280)return;pumpAt=n;eau=Math.max(0,eau-.8);Son("pompe");NG.tap(8);send({t:"pump"});NG.fx(pump.querySelector(".arm"),[{transform:"rotate(-16deg)"},{transform:"rotate(22deg)"},{transform:"rotate(-16deg)"}],260)}
  pump.addEventListener("pointerdown",e=>{if(e.button)return;e.preventDefault();capture(pump,e);stroke={id:e.pointerId,y:e.clientY};pumped()});
  pump.addEventListener("pointermove",e=>{if(stroke&&e.pointerId===stroke.id&&Math.abs(e.clientY-stroke.y)>34){stroke.y=e.clientY;pumped()}});
  ["pointerup","pointercancel"].forEach(t=>pump.addEventListener(t,()=>{stroke=null}));pump.addEventListener("click",e=>{if(!e.detail)pumped()});

  /* ---------- Brèches : garder le doigt dessus ---------- */
  function addHole(h,quiet){
    const b=document.createElement("button");b.type="button";b.className="hole";b.innerHTML=HOLE;b.setAttribute("aria-label","Brèche : garder le doigt dessus pour la boucher");b.style.left=h.x*100+"%";b.style.top=h.y*100+"%";
    const o={b,held:false,pid:null},set=v=>{if(o.held===v)return;o.held=v;b.classList.toggle("held",v);send({t:"hold",id:h.id,on:v});if(v){Son("tasse");NG.tap(18)}else if(holes.has(h.id))Son("eau")};o.set=set;
    b.addEventListener("pointerdown",e=>{if(e.button)return;e.preventDefault();if(!live()||busy())return;capture(b,e);o.pid=e.pointerId;set(true)});
    ["pointerup","pointercancel","lostpointercapture"].forEach(t=>b.addEventListener(t,e=>{if(e.pointerId===o.pid){o.pid=null;if(g)set(false)}}));
    b.addEventListener("keydown",e=>{if((e.key===" "||e.key==="Enter")&&!e.repeat){e.preventDefault();if(live()&&!busy())set(true)}});b.addEventListener("keyup",e=>{if(e.key===" "||e.key==="Enter")set(false)});
    $("holes").appendChild(b);holes.set(h.id,o);if(!quiet){NG.fx(b,[{transform:"translate(-50%,-50%) scale(3)",opacity:0},{transform:"translate(-50%,-50%) scale(.9)",opacity:1,offset:.7},{transform:"translate(-50%,-50%)"}],260);splinters(h.x*W,h.y*H)}
  }
  function dropHole(id,fixed){const o=holes.get(id);if(!o)return;holes.delete(id);if(!fixed)return o.b.remove();o.b.classList.add("fixed");o.b.disabled=true;Son("cloue");NG.tap(30);setTimeout(()=>o.b.remove(),900)}
  /** Le bois vole en éclats à l'endroit touché. */
  function splinters(x,y){
    if(NG.calm())return;for(let i=0;i<18;i++){const d=document.createElement("i"),a=Math.random()*TAU,v=90+Math.random()*240,z=10+Math.random()*26;d.className="chip";d.style.cssText=`left:${x}px;top:${y}px;width:${z}px;height:${4+Math.random()*7}px;background:${["#e8b97c","#c98a4b","#f6dcae"][i%3]}`;deck.appendChild(d);
      d.animate([{transform:"none",opacity:1},{transform:`translate(${Math.cos(a)*v}px,${Math.sin(a)*v-60}px) rotate(${a*200}deg)`,opacity:1,offset:.6},{transform:`translate(${Math.cos(a)*v*1.200}px,${Math.sin(a)*v+260}px) rotate(${a*420}deg)`,opacity:0}],{duration:700+Math.random()*500,easing:"cubic-bezier(.2,.6,.6,1)"}).onfinish=()=>d.remove()}
  }
  function crack(c){
    NG.tap(160);if(NG.calm())return;deck.animate([{transform:"none"},{transform:"translate(-18px,12px) rotate(-1.5deg)"},{transform:"translate(15px,-13px) rotate(1deg)"},{transform:"translate(-9px,-7px)"},{transform:"translate(6px,5px)"},{transform:"none"}],{duration:460});
    const f=document.createElement("div");f.className="flash";f.style.background=c;$("hull").appendChild(f);f.animate([{opacity:.9},{opacity:0}],{duration:420,easing:"ease-out"}).onfinish=()=>f.remove();
  }

  /* ---------- Chaînes et poulpe ---------- */
  function clear(id){if(gone.has(id))return;gone.add(id);send({t:"clear",id});dropMess(id)}
  function dropMess(id){const m=mess.get(id);if(m){mess.delete(id);m.el.remove()}}
  function addMess(f){
    const el=document.createElement("div");el.className=f.k;$("mess").appendChild(el);mess.set(f.id,{k:f.k,el});
    if(f.k==="chaines"){
      grab=null;let n=4;tell("Tranchez les chaînes d’un geste !");
      for(let i=0;i<4;i++){const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Trancher la chaîne");b.style.cssText=`top:${14+i*19}%;transform:rotate(${[-13,9,-6,14][i]}deg)`;b.dataset.cut="1";b.cut=()=>{if(b.off)return;b.off=true;b.classList.add("cut");Son("corde");NG.tap(14);if(!--n)setTimeout(()=>clear(f.id),160)};b.onclick=e=>{if(!e.detail)b.cut()};el.appendChild(b)}
      const slash=e=>{if(e.type==="pointermove"&&!e.buttons)return;if(e.type==="pointerdown"){e.preventDefault();capture(el,e)}[...el.children].forEach(b=>{const r=b.getBoundingClientRect();if(e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom){/* la chaîne est inclinée : on vérifie sa vraie ligne */const m=/rotate\((-?\d+)/.exec(b.style.transform),k=Math.tan(m[1]*Math.PI/180),y=r.top+r.height/2+(e.clientX-r.left-r.width/2)*k;if(Math.abs(e.clientY-y)<24)b.cut()}})};
      el.addEventListener("pointerdown",slash);el.addEventListener("pointermove",slash);
    }else{
      let n=7;Son("poulpe");tell("Un poulpe ! Chatouillez-le");const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Chatouiller le poulpe");b.innerHTML=OCTO;el.appendChild(b);
      NG.fx(b,[{transform:"translateY(-120%) rotate(-30deg)"},{transform:"scale(1.1,.85)",offset:.75},{transform:"none"}],480);
      press(b,()=>{if(n<=0)return;n--;Son("poulpe");NG.tap(12);if(n){NG.fx(b,[{transform:"none"},{transform:`rotate(${n%2?8:-8}deg) scale(1.1,.86)`},{transform:"none"}],170);return}const a=NG.fx(b,[{transform:"none"},{transform:"translateY(130vh) rotate(60deg)"}],520,"ease-in");if(a)a.onfinish=()=>clear(f.id);else clear(f.id)});
    }
  }

  /* ---------- À l'abordage ---------- */
  function fight(first){
    const f=g.fight,box=$("fight");box.classList.toggle("hide",!f);if(!f){men.forEach(m=>{clearInterval(m.t);clearTimeout(m.w);m.b.remove()});men.clear();return}
    if(first){Son("cloche");NG.tap(200);grab=null;guns.forEach(G=>{G.drag=null});holes.forEach(o=>{o.held=false;o.pid=null;o.b.classList.remove("held")});sent=NaN}
    fightEnd=Date.now()+f.left;const [mine,their]=[f.n[g.team],f.n[1-g.team]];$("ftxt").textContent=`Chez vous : ${mine}. Chez eux : ${their}.`;$("fbar").firstElementChild.style.transform=`scaleX(${mine/(mine+their||1)})`;
    const ids=new Set(f.men.map(m=>m.id));men.forEach((m,id)=>{if(!ids.has(id)){clearInterval(m.t);clearTimeout(m.w);m.b.remove();men.delete(id)}});
    f.men.forEach(m=>{if(men.has(m.id))return;const o={};men.set(m.id,o);
      const b=o.b=document.createElement("button");b.type="button";b.className="man";b.setAttribute("aria-label","Rejeter le marin");b.innerHTML=manSVG(g.ship[1-g.team],m.id);b.style.visibility="hidden";
      const hop=()=>{b.style.left=`calc(${Math.random()} * (100% - 92px))`;b.style.top=`calc(${Math.random()} * (100% - 104px))`};hop();$("men").appendChild(b);
      o.w=setTimeout(()=>{if(!g||!g.fight)return;b.style.visibility="";Son("marin");NG.fx(b,[{transform:"translateY(-90vh) rotate(-220deg)"},{transform:"scale(1.15,.8)",offset:.8},{transform:"none"}],420,"ease-in");o.t=setInterval(hop,NG.calm()?2600:900+m.id%5*140)},Math.max(0,m.left-300));
      press(b,()=>{if(b.off||!live()||!g.fight)return;b.off=true;clearInterval(o.t);b.style.pointerEvents="none";Son("marin");NG.tap(16);send({t:"jette",id:m.id});
        /* il repart vers la mer, par le haut de l'écran ; si le serveur refuse, il revient */
        const a=NG.fx(b,[{transform:"none"},{transform:"scale(1.2)",offset:.2},{transform:`translate(${(Math.random()-.5)*160}px,-100vh) rotate(540deg) scale(.5)`}],430,"ease-in");if(a)a.onfinish=()=>{b.style.visibility="hidden"};else b.style.visibility="hidden";setTimeout(()=>{if(men.get(m.id)===o){men.delete(m.id);b.remove();if(g?.fight)fight()}},700)});
    });
  }

  /* ---------- Dessin ---------- */
  function draw(){
    if(!g)return;const now=Date.now();
    guns.forEach(G=>{
      const wait=now<G.ready&&G.n===0,b=G.btn,t=wait?"Écouvillon…":NEXT[G.n];if(b.t_!==t+G.m+G.n){b.t_=t+G.m+G.n;b.textContent=t;b.classList.toggle("fire",G.n===3)}b.classList.toggle("wait",wait);if(G.n!==2)b.style.setProperty("--p",0);
    });
    const a=pick();document.querySelectorAll("#ammo button").forEach((b,i)=>{const n=g.stock?.[i]||0;b.setAttribute("aria-checked",i===a);b.classList.toggle("none",!!i&&!n);b.querySelector("b").textContent=i?n:"∞"});
  }
  /** Le sabord : la mer à hauteur d'homme. Plus un point est loin, plus il est près de l'horizon. */
  function port(G,dt,now){
    const x=G.x,w=G.pw,h=G.ph,s=ships&&ships[g.team],o=ships&&ships[1-g.team],hor=h*.36,K=h*.6*80,yOf=d=>hor+K/(d+24),roll=Math.sin(now/900+G.c*2)*2+tilt*(G.c?26:-26);
    x.setTransform(G.dpr,0,0,G.dpr,0,0);x.clearRect(0,0,w,h);x.save();x.translate(0,roll);
    let q=x.createLinearGradient(0,-30,0,hor);q.addColorStop(0,g.storm?"#33454f":"#8fb9b6");q.addColorStop(1,g.storm?"#6d7f84":"#f6dfc2");x.fillStyle=q;x.fillRect(0,-40,w,hor+41);
    q=x.createLinearGradient(0,hor,0,h);q.addColorStop(0,g.storm?"#4a666c":"#8dbcb8");q.addColorStop(.5,"#1f7480");q.addColorStop(1,"#0c4a58");x.fillStyle=q;x.fillRect(0,hor,w,h);
    const drift=s?(G.c?1:-1)*s.h*160+now/60*(G.c?-1:1):0;x.strokeStyle="rgba(230,248,244,.55)";x.lineCap="round";
    for(let i=0;i<9;i++){const d=60+i*34,y=yOf(d),z=80/d,px=((i*71+drift*z*2)%(w+60)+w+60)%(w+60)-30;x.lineWidth=1+2.500*z;x.beginPath();x.moveTo(px-22*z,y);x.quadraticCurveTo(px,y-7*z,px+22*z,y);x.stroke()}
    const v=s&&o&&Mer.vue(s,o,G.c);G.see=v;
    if(v){
      const im=A_SIDE[g.ship[1-g.team]],y=yOf(v.d),z=(y-hor)/62,px=w/2+Math.tan(v.a)*w*.62*(G.c?-1:1),dir=Math.sin(o.h-s.h-(G.c?1:-1)*Math.PI/2),wide=Math.max(.35,Math.abs(dir)),far=Math.min(.72,Math.max(0,(v.d-90)/330));
      if(im.complete){x.save();x.translate(px,y+Math.sin(now/500)*1.500);x.scale(z*wide*(dir*1>0?1:-1),z);x.drawImage(im,-96,-128,196,140);x.restore()}
      /* la brume adoucit le navire quand il est loin */
      q=x.createRadialGradient(px,y-40*z,4,px,y-40*z,100*z+20);q.addColorStop(0,`rgba(232,238,228,${far})`);q.addColorStop(1,"rgba(232,238,228,0)");x.fillStyle=q;x.fillRect(0,-40,w,h+40);
    }
    /* point de chute */
    const y=yOf(Mer.portee(G.e)),z=(y-hor)/62,ok=G.n===3;x.globalAlpha=ok?1:.6;for(const [c,l] of [[INK,6],[ok?"#fff":"#ffe9ad",3]]){x.strokeStyle=c;x.lineWidth=l;x.beginPath();x.ellipse(w/2,y,9+34*z,3+9*z,0,0,TAU);x.stroke();x.beginPath();x.moveTo(w/2-16-42*z,y);x.lineTo(w/2-9-34*z,y);x.moveTo(w/2+16+42*z,y);x.lineTo(w/2+9+34*z,y);x.stroke()}x.globalAlpha=1;
    x.restore();
    /* le canon */
    G.kick=Math.max(0,G.kick-dt*2.200);G.rod=Math.max(0,(G.rod||0)-dt*4);const k=G.kick*G.kick*26,up=G.e*16;x.save();x.translate(w/2,h+8+k);x.strokeStyle=INK;x.lineWidth=4;x.lineJoin="round";
    x.fillStyle="#8a5230";x.beginPath();x.roundRect(-34,-14,68,24,5);x.fill();x.stroke();
    x.fillStyle="#33474f";x.beginPath();x.moveTo(-23,0);x.lineTo(-15,-34-up);x.lineTo(15,-34-up);x.lineTo(23,0);x.closePath();x.fill();x.stroke();x.fillStyle="#4c646d";x.beginPath();x.roundRect(-19,-42-up,38,12,4);x.fill();x.stroke();x.fillStyle="#0b1b21";x.beginPath();x.ellipse(0,-42-up,12,5,0,0,TAU);x.fill();
    if(G.n===2||G.rod){x.strokeStyle=INK;x.lineWidth=11;const l=24-G.rod*24;x.beginPath();x.moveTo(0,-44-up);x.lineTo(0,-70-up-l+20);x.stroke();x.strokeStyle="#e6ac68";x.lineWidth=5;x.stroke()}
    if(G.n===3&&!NG.calm()){const f=3+Math.random()*3;x.fillStyle="#ffd45e";x.strokeStyle="#ff7a2e";x.lineWidth=2;x.beginPath();x.arc(0,-8,f,0,TAU);x.fill();x.stroke()}
    x.restore();
    if(G.kick>.8){q=x.createRadialGradient(w/2,h-50,4,w/2,h-50,70);q.addColorStop(0,"#fff");q.addColorStop(.4,"#ffd45e");q.addColorStop(1,"rgba(255,138,46,0)");x.fillStyle=q;x.fillRect(0,0,w,h)}
    G.smoke=G.smoke.filter(p=>(p.t+=dt)<1.500);G.smoke.forEach(p=>{const a=1-p.t/1.500;x.globalAlpha=a*.7;x.fillStyle="#efe8d8";x.beginPath();x.arc(w/2+p.x+p.s*p.t,h-48-p.v*p.t*(1-p.t*.3),p.r*(1+p.t*1.500),0,TAU);x.fill()});x.globalAlpha=1;
  }
  function flood(now){
    wc.setTransform(1,0,0,1,0,0);wc.clearRect(0,0,W,H);if(eau<=0)return;const calm=NG.calm(),lvl=H*(1-Math.min(1.020,eau/100)),t=now/420,am=calm?0:3+Math.min(9,flow*1.200)+(g.storm?5:0),y=(x,p)=>lvl+(x-W/2)*tilt*.55+Math.sin(x/46+t+p)*am*.7+Math.sin(x/23-t*1.300+p)*am*.3;
    for(const [c,p,d] of [["rgba(24,132,146,.36)",2,-7],["rgba(12,86,104,.42)",0,0]]){wc.fillStyle=c;wc.beginPath();wc.moveTo(0,H);for(let x=0;x<=W+12;x+=12)wc.lineTo(x,y(x,p)+d);wc.lineTo(W,H);wc.closePath();wc.fill()}
    wc.strokeStyle="#dff6f3";wc.lineWidth=4;wc.beginPath();for(let x=0;x<=W+12;x+=12)x?wc.lineTo(x,y(x,0)):wc.moveTo(x,y(x,0));wc.stroke();
    if(!calm){wc.fillStyle="rgba(223,246,243,.5)";for(let i=0;i<12;i++){const d=H-lvl,k=((now/2400+i*.37)%1);wc.beginPath();wc.arc((i*137%W)+Math.sin(now/500+i)*8,H-k*d,2+i%4*1.600,0,TAU);wc.fill()}}
  }
  function frame(ts){
    if(!on)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||.016),now=Date.now();last=ts;const run=live()&&!busy();
    ships=fleet.pas(run)||ships;if(run){eau=Math.min(100,eau+flow*dt);push(guns[0]);push(guns[1])}
    /* la barre revient seule au milieu quand on la lâche */
    if(!grab&&helm&&!tied()){helm=Math.abs(helm)<.03?0:helm*(1-dt*7);steer(helm===0)}else if(grab)steer();
    rose.style.transform=`rotate(${helm*109}deg)`;tilt+=((ships?ships[g.team].r:0)*.3-tilt)*Math.min(1,dt*2.500);
    guns.forEach(G=>port(G,dt,now));flood(now);
    const p=Math.round(eau),t=p<1?"Cale sèche":`Eau : ${p} %`;if($("wtxt").textContent!==t){$("wtxt").textContent=t;$("wtxt").classList.toggle("hot",p>=70)}
    if(guns.some(G=>G.n===0))draw();
    const w=Math.ceil((waitEnd-now)/1000),c=$("count");if(w>0&&!g.paused){c.className="";c.textContent=w<4?w:"";if(w<4&&w!==bip){bip=w;Son("bip");NG.fx(c,[{transform:"scale(1.5)",opacity:0},{transform:"none",opacity:1}],240)}}else if(!c.classList.contains("hide")){bip=0;c.className="hide"}
  }
  function size(){const r=deck.getBoundingClientRect();W=water.width=Math.round(deck.clientWidth);H=water.height=Math.round(deck.clientHeight);guns.forEach(G=>{const d=Math.min(2,devicePixelRatio||1);G.pw=G.port.clientWidth;G.ph=G.port.clientHeight;G.dpr=d;G.cv.width=G.pw*d;G.cv.height=G.ph*d});return r}

  const HIT=["Une brèche ! Gardez le doigt dessus"];
  function happen(e){
    if(e.k==="touche"){Son("touche");crack(["#fff","#dfe9e6","#8e4fc4"][e.m]);if(!e.m){tell(HIT[0]);Son("eau")}}
    if(e.k==="recif"){Son("touche");crack("#fff");tell("Rochers ! La coque est percée")}
    if(e.k==="caisse"){Son("caisse");tell(e.m?`Caisse repêchée : ${A_CRATE[e.m]}`:"Un charpentier répare tout !");if(e.m)ammo=e.m}
    if(e.k==="plouf"&&e.by===g.team)tell("À l’eau !",900);
    if(e.k==="roche"&&e.by===g.team)tell("Sur les rochers !",900);
    if(e.k==="tempete"){Son("tonnerre");crack("#fff");tell("La tempête ! La pompe est noyée",3200)}
    if(e.k==="degage"){if(e.t===g.team){Son("touche");crack("#fff");tell("Débordés ! Deux brèches",2400)}else tell(e.t<0?"Match nul, les navires se séparent":"Abordage gagné ! Des munitions en plus",2400)}
  }
  function state(st){
    const first=!g,was=!!(g&&g.fight);g=st.g;level=g.level;const now=Date.now(),fresh=round!==g.round||first;
    if(!on){on=true;$("hull").classList.remove("hide");size();last=0;raf=requestAnimationFrame(frame)}
    const S=A_SHIP[g.ship[g.team]],hs=$("hull").style;hs.setProperty("--c",S.c);hs.setProperty("--w",S.w);hs.setProperty("--w2",S.w2);$("sname2").textContent=S.n;
    if(fresh){round=g.round;reset();seen=first?(g.ev.length?g.ev.at(-1).s:0):0;fleet.reset()}
    fleet.sync(g);waitEnd=now+g.wait;flow=g.flow;if(fresh||Math.abs(eau-g.water)>1.200)eau=g.water;
    guns.forEach(G=>{const q=g.guns[G.c];/* pas de retour en arrière pendant qu'un geste est en route */
      if(q.n!==G.n&&(fresh||now-G.ready>500)){G.n=q.n;G.m=q.m;G.ram=0}if(!G.drag&&fresh)G.e=G.sent=q.e;if(q.n===0&&q.left)G.ready=Math.max(G.ready,now+q.left)});
    const ids=new Set(g.holes.map(h=>h.id));holes.forEach((o,id)=>ids.has(id)||dropHole(id,true));g.holes.forEach(h=>holes.has(h.id)||addHole(h,first));
    const fx=new Set(g.fx.map(f=>f.id));mess.forEach((_,id)=>fx.has(id)||dropMess(id));g.fx.forEach(f=>mess.has(f.id)||gone.has(f.id)||addMess(f));
    if(g.fight||was)fight(!was);
    g.ev.forEach(e=>{if(e.s>seen){seen=e.s;happen(e)}});draw();
  }
  function reset(){helm=sent=0;grab=null;eau=0;tilt=0;ammo=0;guns.forEach(G=>Object.assign(G,{n:0,m:0,e:.4,sent:.4,ready:0,ram:0,smoke:[],kick:0,drag:null}));holes.forEach((_,id)=>dropHole(id));mess.forEach((_,id)=>dropMess(id));gone.clear();men.forEach(m=>{clearInterval(m.t);clearTimeout(m.w);m.b.remove()});men.clear();$("fight").classList.add("hide");$("tell").className="";bip=0;ships=null}
  function stop(){if(!on)return;on=false;cancelAnimationFrame(raf);reset();round=-1;g=null;$("hull").classList.add("hide");$("count").className="hide"}
  /** Navire coulé : l'eau remplit tout l'écran, et les poissons s'installent. */
  function sink(){
    Son("coule");NG.tap(400);if(NG.calm())return;const c=document.createElement("canvas"),x=c.getContext("2d"),w=c.width=innerWidth,h=c.height=innerHeight;c.className="abyss";document.body.appendChild(c);
    const fish=Array.from({length:7},(_,i)=>({y:h*(.16+i*.115),s:(i%2?1:-1)*(50+Math.random()*70),z:.7+Math.random()*.9,c:["#ffb02e","#f4553d","#bfe9ea","#c79aec"][i%4]})),bub=Array.from({length:40},()=>({x:Math.random()*w,y:Math.random()*h,r:2+Math.random()*9,v:60+Math.random()*130}));let t0=0;
    (function step(t){t0=t0||t;const a=(t-t0)/1000;x.clearRect(0,0,w,h);const top=h*Math.max(-.1,.75-a*1.100);c.style.opacity=Math.min(1,Math.max(0,(5-a)*1.500));const q=x.createLinearGradient(0,top,0,h);q.addColorStop(0,"#1f8792");q.addColorStop(1,"#062b3a");x.fillStyle=q;x.beginPath();x.moveTo(0,h);for(let i=0;i<=w+16;i+=16)x.lineTo(i,top+Math.sin(i/40+a*5)*10);x.lineTo(w,h);x.fill();
      x.fillStyle="rgba(223,246,243,.6)";bub.forEach(b=>{const y=((b.y-b.v*a)%h+h)%h;if(y>top){x.beginPath();x.arc(b.x+Math.sin(a*3+b.r)*6,y,b.r,0,TAU);x.fill()}});
      if(a>.7)fish.forEach((f,i)=>{const px=f.s>0?-70+(a-.7)*Math.abs(f.s)*2.400-i*14:w+70-(a-.7)*Math.abs(f.s)*2.400+i*14;x.save();x.translate(px,f.y+Math.sin(a*3+i)*8);x.scale(f.s>0?f.z:-f.z,f.z);x.fillStyle=f.c;x.strokeStyle=INK;x.lineWidth=4;x.lineJoin="round";x.beginPath();x.moveTo(-20,0);x.lineTo(-40,-14);x.lineTo(-36,0);x.lineTo(-40,14);x.closePath();x.fill();x.stroke();x.beginPath();x.ellipse(2,0,28,16,0,0,TAU);x.fill();x.stroke();x.fillStyle=INK;x.beginPath();x.arc(16,-4,3.500,0,TAU);x.fill();x.restore()});
      if(a<5&&c.isConnected)requestAnimationFrame(step);else c.remove()})(performance.now());
  }
  addEventListener("resize",()=>{if(on)size()});
  return{state,stop,sink};
})();
