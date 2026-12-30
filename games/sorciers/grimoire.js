/* Les Sorciers rivaux, téléphone d'équipe : le grimoire. Le chaudron et le tracé restent sur ce téléphone ; seul le sort lancé part au serveur. */
const Grimoire=(()=>{
  const $=id=>document.getElementById(id),page=$("page"),ink=$("ink"),ic=ink.getContext("2d"),veil=$("veil"),vc=veil.getContext("2d"),book=$("book"),pests=$("pests");
  let g=null,level=0,on=false,round=-1,pot=[],cur=-1,charged=0,def=false,pts=null,pid=null,rest=S_SPELL.map(()=>0),shieldEnd=0,seen=0,timer=0,waitEnd=0,bip=0,hintT=0;
  let fx=new Map(),done=new Set(),veilFx=null,veilRaf=0,swipe=null,rafInk=0;
  const flipped=()=>book.classList.contains("flip");
  /* position du doigt dans un élément, même quand le grimoire est retourné */
  const spot=(e,el)=>{const r=el.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return flipped()?[r.width-x,r.height-y]:[x,y]};
  const recipe=l=>S_SPELL.findIndex(s=>s.ing.every(k=>l.includes(k)));

  /* ---------- Construction ---------- */
  $("recipes").innerHTML=S_SPELL.map((s,i)=>`<div style="--s:${s.c}" data-r="${i}"><span>${ingIcon(s.ing[0])}+${ingIcon(s.ing[1])}</span>${s.n}<i></i></div>`).join("");
  const ing=k=>`<button type="button" data-k="${k}" aria-pressed="false">${ingIcon(k)}<span>${S_ING[k].n}</span></button>`;
  $("bench").innerHTML=ing(0)+ing(1)+`<button type="button" id="pot" aria-label="Vider le chaudron"><svg viewBox="0 0 100 84" aria-hidden="true"><g stroke="#071512" stroke-width="4" stroke-linejoin="round"><path d="M10 26h80q10 56-40 56T10 26z" fill="#3b4a4d"/><ellipse class="brew" cx="50" cy="27" rx="43" ry="11" fill="#1f5b52"/><path d="M22 78l-6 5M78 78l6 5" stroke-linecap="round"/></g><g class="bub" fill="#fff" opacity=".8"><circle cx="38" cy="22" r="5"/><circle cx="58" cy="26" r="4"/><circle cx="68" cy="20" r="3"/></g></svg></button>`+ing(2)+ing(3);
  const press=(el,f)=>{el.addEventListener("pointerdown",e=>{if(e.button)return;e.preventDefault();f(e)});el.addEventListener("click",e=>{if(!e.detail)f(e)})};
  document.querySelectorAll("#bench [data-k]").forEach(b=>press(b,()=>add(+b.dataset.k)));
  press($("pot"),()=>{if(pot.length){pot=[];Son("plouf");draw()}});
  press($("shield"),()=>{
    if(!live())return;const l=shieldEnd-Date.now();if(l>0)return hint(`Bouclier prêt dans ${Math.ceil(l/1000)} s`);
    def=!def;clearInk();Son("clic");draw();
  });
  press($("pdrop"),()=>{cur=-1;charged=0;clearInk();next();draw()});
  const live=()=>g&&g.phase==="duel"&&!g.paused&&Date.now()>=waitEnd;

  /* ---------- Chaudron ---------- */
  function add(k){
    if(!live())return;
    if(pot.includes(k)){pot=pot.filter(x=>x!==k);Son("clic");return draw()}
    if(pot.length>1)return hint("Le chaudron est plein : lancez d’abord le sort en cours.");
    pot.push(k);Son("plouf");NG.tap(8);NG.fx($("pot"),[{transform:"scale(1)"},{transform:"scale(1.14,.86)"},{transform:"none"}],240);
    if(pot.length===2){
      const s=recipe(pot),l=rest[s]-Date.now();
      if(s===cur){pot=[];hint(`${S_SPELL[s].n} est déjà sur la page.`)}
      else if(l>0){pot=[];Son("rate");hint(`${S_SPELL[s].n} se repose encore ${Math.ceil(l/1000)} s.`)}
      else next();
    }
    draw();
  }
  /** Le mélange prêt monte sur la page dès qu'elle est libre. */
  function next(){if(cur<0&&pot.length===2&&rest[recipe(pot)]<=Date.now()){cur=recipe(pot);charged=0;pot=[];clearInk();Son("clic")}}

  /* ---------- Page ---------- */
  function hint(t){clearTimeout(hintT);$("phint").textContent=t;$("phint").hold=true;NG.fx($("phint"),[{transform:page.classList.contains("idle")?"translateY(-50%) scale(.9)":"scale(.9)"},{}],160);hintT=setTimeout(()=>{$("phint").hold=false;draw()},1700)}
  function draw(){
    if(!g)return;const S=S_SPELL[cur],gh=$("ghost");
    page.classList.toggle("def",def);page.classList.toggle("idle",!def&&cur<0);$("shield").classList.toggle("on",def);$("shield").querySelector("span").textContent=def?"Annuler":"Bouclier";
    $("pname").textContent=def?"Bouclier":S?S.n:"";$("pdrop").classList.toggle("hide",def||!S);
    const show=!def&&S&&!charged;gh.style.display=show?"":"none";if(show){gh.firstElementChild.setAttribute("d",Traces.path(Traces.SORTS[cur]));gh.classList.toggle("mini",level===1)}
    $("orb").classList.toggle("hide",def||!charged);
    if(!$("phint").hold)$("phint").textContent=def?"Regardez le plateau, et redessinez ici le signe qui arrive":charged?(charged>1?"Tracé net ! ":"Tracé moyen. ")+"Balayez vers le plateau":S?"Dessinez ce symbole d’un seul trait":"Mettez deux ingrédients dans le chaudron";
    document.querySelectorAll("#bench [data-k]").forEach(b=>{const i=pot.includes(+b.dataset.k);b.classList.toggle("in",i);b.setAttribute("aria-pressed",i)});
    const full=pot.length===2;$("pot").classList.toggle("full",pot.length>0);$("pot").querySelector(".brew").setAttribute("fill",full?S_SPELL[recipe(pot)].c:pot.length?["#ff7a2b","#a8e8ff","#fff","#86dd3f"][pot[0]]:"#1f5b52");
  }
  function sizeInk(){const r=page.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);ink.width=r.width*d;ink.height=r.height*d;ic.setTransform(d,0,0,d,0,0);ic.lineCap=ic.lineJoin="round"}
  function clearInk(){pts=null;pid=null;swipe=null;ic.save();ic.setTransform(1,0,0,1,0,0);ic.clearRect(0,0,ink.width,ink.height);ic.restore();$("orb").style.transform=""}
  function stroke(){
    if(!pts)return;ic.save();ic.setTransform(1,0,0,1,0,0);ic.clearRect(0,0,ink.width,ink.height);ic.restore();
    const c=def?"#8fe9ff":S_SPELL[cur].c;for(const [w,a,k] of [[22,.3,c],[11,1,def?"#fff":"#2a1c10"],[5,1,c]]){ic.lineWidth=w;ic.globalAlpha=a;ic.strokeStyle=k;ic.beginPath();pts.forEach((p,i)=>i?ic.lineTo(p[0],p[1]):ic.moveTo(p[0],p[1]));ic.stroke()}ic.globalAlpha=1;
  }
  ink.addEventListener("pointerdown",e=>{
    if(e.button||pid!==null||!live())return;e.preventDefault();
    if(!def&&cur<0)return;
    pid=e.pointerId;try{ink.setPointerCapture(pid)}catch(x){/* doigt déjà levé */}
    const p=spot(e,page);if(!def&&charged)swipe={y:p[1],x:p[0],t:Date.now()};else{pts=[p];stroke()}
  });
  ink.addEventListener("pointermove",e=>{
    if(e.pointerId!==pid)return;
    if(swipe){const p=spot(e,page);$("orb").style.transform=`translate(${p[0]-swipe.x}px,${Math.min(30,p[1]-swipe.y)}px)`;if(swipe.y-p[1]>Math.min(150,page.clientHeight*.4))throwIt(p[0]-swipe.x);return}
    if(!pts)return;(e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]).forEach(v=>pts.push(spot(v,page)));
    if(!rafInk)rafInk=requestAnimationFrame(()=>{rafInk=0;if(pts)stroke()});
  });
  const up=e=>{
    if(e.pointerId!==pid)return;pid=null;
    if(swipe){const p=spot(e,page),d=swipe.y-p[1],v=d/Math.max(1,Date.now()-swipe.t);if(e.type==="pointerup"&&d>36&&v>.3)return throwIt(p[0]-swipe.x);swipe=null;$("orb").style.transform="";return}
    if(!pts)return;const l=pts;if(e.type!=="pointerup"||l.length<5){clearInk();return}
    if(def){
      const s=Traces.sign(l);clearInk();
      if(s<0){Son("rate");return hint("Signe illisible, recommencez.")}
      def=false;room.send({t:"shield",s,r:g.round});draw();
    }else{
      const q=Traces.quality(l,cur,level);
      if(!q){Son("rate");NG.tap(40);NG.fx(page,[{transform:"translateX(-8px)"},{transform:"translateX(8px)"},{transform:"none"}],180);clearInk();return hint("Tracé raté, recommencez.")}
      charged=q;$("phint").hold=false;clearTimeout(hintT);const o=$("orb");o.style.setProperty("--s",S_SPELL[cur].c);o.innerHTML="<i></i>"+symIcon(cur,"#2a1c10");Son("pret");NG.tap(15);clearInk();draw();
      NG.fx(o,[{transform:"scale(.1) rotate(-200deg)",opacity:0},{transform:"scale(1.25)",opacity:1,offset:.7},{transform:"none"}],380);
    }
  };
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>ink.addEventListener(t,up));
  /* clavier : Entrée lance le sort chargé */
  addEventListener("keydown",e=>{if(e.key==="Enter"&&on&&live()&&charged&&!def&&document.activeElement===document.body)throwIt(0)});
  function throwIt(dx){
    $("phint").hold=false;clearTimeout(hintT);
    const s=cur,o=$("orb").cloneNode(true),r=$("orb").getBoundingClientRect();room.send({t:"cast",s,q:charged,r:g.round});Son("part");NG.tap(25);
    /* le sort quitte l'écran par le haut, avec sa traînée */
    o.removeAttribute("id");o.style.cssText=`position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:20;pointer-events:none;--s:${S_SPELL[s].c}`;o.querySelector("i").style.cssText="position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 40% 36%,#fff,var(--s) 46%,transparent 72%)";o.querySelector("svg").style.cssText="position:absolute;inset:26px;width:68px;height:68px";document.body.appendChild(o);
    const go=flipped()?innerHeight+200-r.top:-r.bottom-200;
    if(!NG.fx(o,[{transform:"none"},{transform:`translate(${dx*.4}px,${go*.3}px) scale(1.300,1.5)`,offset:.35},{transform:`translate(${dx}px,${go}px) scale(.7,2.600)`}],420,"cubic-bezier(.5,0,.9,.5)"))o.remove();
    if(!NG.calm())for(let i=0;i<16;i++){const d=document.createElement("i"),z=6+Math.random()*14;d.style.cssText=`position:fixed;z-index:19;pointer-events:none;left:${r.left+r.width/2+(Math.random()-.5)*70}px;top:${r.top+r.height/2}px;width:${z}px;height:${z}px;border-radius:50%;background:${S_SPELL[s].c}`;document.body.appendChild(d);
      d.animate([{transform:"none",opacity:1},{transform:`translate(${(Math.random()-.5)*90}px,${go*(.3+Math.random()*.6)}px) scale(.2)`,opacity:0}],{duration:380+Math.random()*420,easing:"ease-out"}).onfinish=()=>d.remove()}
    setTimeout(()=>o.remove(),430);
    rest[s]=Date.now()+10000;cur=-1;charged=0;clearInk();next();draw();
  }

  /* ---------- Sorts reçus ---------- */
  const tell=t=>{const e=document.createElement("div");e.className="tell";e.textContent=t;pests.appendChild(e);setTimeout(()=>e.remove(),1700)};
  const clean=id=>{if(done.has(id))return;done.add(id);room.send({t:"clean",id,r:g.round});stopFx(id);Son("pret")};
  function stopFx(id){const f=fx.get(id);if(!f)return;fx.delete(id);f.stop()}
  const START={
    envers(){book.classList.add("flip");Son("tourne");tell("Tête en bas ! Retournez le téléphone");return()=>{book.classList.remove("flip")}},
    feu(id,big){
      Son("boum");tell("Au feu ! Étouffez les flammes");let n=big?10:7;const l=[],r=book.getBoundingClientRect();
      for(let i=0;i<n;i++){const b=document.createElement("button");b.type="button";b.className="flame";b.setAttribute("aria-label","Étouffer la flamme");b.innerHTML=S_FLAME;const col=i%4,row=i/4|0;
        b.style.left=Math.min(r.width-104,Math.max(0,(col+(row%2)*.5)*r.width/4-6))+"px";b.style.bottom=(row*118-6+Math.random()*26)+"px";
        const put=e=>{if(b.off)return;if(e.type==="pointerdown")try{b.releasePointerCapture(e.pointerId)}catch(x){/* rien à relâcher */}b.off=true;Son("souffle");NG.tap(10);b.style.pointerEvents="none";const a=NG.fx(b,[{transform:"none",opacity:1},{transform:"scale(.2,.05)",opacity:0}],200);if(a)a.onfinish=()=>b.remove();else b.remove();if(!--n)clean(id)};
        b.addEventListener("pointerdown",put);b.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse"||e.buttons)put(e)});b.onclick=e=>{if(!e.detail)put(e)};
        NG.fx(b,[{transform:"translateY(90px) scale(.3)"},{transform:"none"}],260+i*40);pests.appendChild(b);l.push(b)}
      return()=>l.forEach(b=>b.remove());
    },
    crapauds(id,big){
      Son("crapaud");tell("Des crapauds ! Attrapez-les tous");let n=big?7:5;const l=[],r=book.getBoundingClientRect();
      const hop=b=>{b.style.left=Math.random()*(r.width-92)+"px";b.style.top=r.height*.12+Math.random()*(r.height*.88-80)+"px"};
      for(let i=0;i<n;i++){const b=document.createElement("button");b.type="button";b.className="toad";b.setAttribute("aria-label","Attraper le crapaud");b.innerHTML=S_TOAD;hop(b);
        const get=e=>{e.preventDefault();if(b.off)return;b.off=true;clearInterval(b.t);Son("crapaud");NG.tap(15);b.style.pointerEvents="none";const a=NG.fx(b,[{transform:"none"},{transform:"scale(1.3)",offset:.3},{transform:"scale(0) rotate(180deg)"}],260);if(a)a.onfinish=()=>b.remove();else b.remove();if(!--n)clean(id)};
        b.addEventListener("pointerdown",get);b.onclick=e=>{if(!e.detail)get(e)};pests.appendChild(b);l.push(b);b.t=setInterval(()=>hop(b),NG.calm()?2600:1050+i*130)}
      return()=>l.forEach(b=>{clearInterval(b.t);b.remove()});
    },
    gel(id){Son("gel");tell("Gelés ! Frottez l’écran");return veilOn(id,"gel")},
    fumee(id,big){Son("souffle");tell("De la fumée ! Chassez-la de la main");return veilOn(id,"fumee",big)}
  };
  /* Glace et fumée partagent le même calque : la glace d'abord si les deux arrivent */
  let queue=[];
  function veilOn(id,k,big){queue.push({id,k,big});veilNext();return()=>{queue=queue.filter(q=>q.id!==id);if(veilFx&&veilFx.id===id){veilFx=null;cancelAnimationFrame(veilRaf);veil.classList.add("hide")}veilNext()}}
  function veilNext(){
    if(veilFx||!queue.length)return;const q=veilFx=queue[0];veil.classList.remove("hide");const w=veil.clientWidth,h=veil.clientHeight,d=Math.min(1.500,devicePixelRatio||1);veil.width=w*d;veil.height=h*d;vc.setTransform(d,0,0,d,0,0);q.w=w;q.h=h;
    if(q.k==="gel"){
      veil.style.clipPath="";const b=vc.createLinearGradient(0,0,w,h);b.addColorStop(0,"#e9fbff");b.addColorStop(.5,"#9adcf4");b.addColorStop(1,"#d8f5ff");vc.fillStyle=b;vc.fillRect(0,0,w,h);
      vc.lineWidth=2.500;for(let i=0;i<34;i++){let x=Math.random()*w,y=Math.random()*h,a=Math.random()*6.300;vc.strokeStyle=i%2?"rgba(255,255,255,.9)":"rgba(70,150,185,.5)";for(let b=0;b<6;b++){const t=a+b*Math.PI/3,z=18+Math.random()*50;vc.beginPath();vc.moveTo(x,y);vc.lineTo(x+Math.cos(t)*z,y+Math.sin(t)*z);for(const m of [.45,.7])for(const s of [-.7,.7]){vc.moveTo(x+Math.cos(t)*z*m,y+Math.sin(t)*z*m);vc.lineTo(x+Math.cos(t)*z*m+Math.cos(t+s)*z*.25,y+Math.sin(t)*z*m+Math.sin(t+s)*z*.25)}vc.stroke()}}
      q.cols=10;q.rows=Math.round(10*h/w);q.cells=new Set();NG.fx(veil,[{opacity:0},{opacity:1}],220);
    }else{
      const n=q.big?26:18;q.p=Array.from({length:n},(_,i)=>({x:(i%5+.5)*w/5+(Math.random()-.5)*50,y:h*.5+(i/5|0)*h*.5/(n/5)+(Math.random()*40),vx:0,vy:0,r:w*.2+Math.random()*24,s:Math.random()*6}));
      veil.style.clipPath="";(function puff(){if(veilFx!==q)return;veilRaf=requestAnimationFrame(puff);vc.clearRect(0,0,w,h);const t=Date.now()/700;let left=0;
        q.p.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vx*=.95;p.vy*=.95;const out=p.x<-p.r*.7||p.x>w+p.r*.7||p.y>h+p.r*.7||p.y<h*.28;if(out)p.gone=true;if(p.gone){p.r*=.9;if(p.r<3)return}else left++;
          const x=p.x+Math.sin(t+p.s)*7,y=p.y+Math.cos(t*.8+p.s)*6,c=vc.createRadialGradient(x-p.r*.2,y-p.r*.3,2,x,y,p.r);c.addColorStop(0,"rgba(214,200,190,.99)");c.addColorStop(.72,"rgba(140,124,114,.97)");c.addColorStop(1,"rgba(110,96,88,0)");vc.fillStyle=c;vc.beginPath();vc.arc(x,y,p.r,0,7);vc.fill()});
        if(!left)clean(q.id)})();
    }
  }
  let rub=new Map();
  function wipe(e){
    const q=veilFx;if(!q)return;const p=spot(e,veil),o=rub.get(e.pointerId)||p;rub.set(e.pointerId,p);
    if(q.k==="gel"){
      vc.save();vc.globalCompositeOperation="destination-out";vc.lineCap="round";vc.lineWidth=74;vc.beginPath();vc.moveTo(o[0],o[1]);vc.lineTo(p[0]+.1,p[1]);vc.stroke();vc.restore();
      const cw=q.w/q.cols,ch=q.h/q.rows,n=Math.max(1,Math.ceil(Math.hypot(p[0]-o[0],p[1]-o[1])/20));
      for(let i=0;i<=n;i++){const x=o[0]+(p[0]-o[0])*i/n,y=o[1]+(p[1]-o[1])*i/n;for(let a=0;a<q.cols;a++)for(let b=0;b<q.rows;b++)if(Math.hypot((a+.5)*cw-x,(b+.5)*ch-y)<40)q.cells.add(a*100+b)}
      if(Math.random()<.14)Son("fissure");if(q.cells.size>q.cols*q.rows*.6){Son("gel");clean(q.id)}
    }else q.p.forEach(c=>{const d=Math.hypot(c.x-p[0],c.y-p[1]);if(d<c.r+16){const k=.34;c.vx+=(p[0]-o[0])*k+(c.x-p[0])/(d+20)*1.600;c.vy+=(p[1]-o[1])*k*.7+(c.y-p[1])/(d+20)*.9}});
  }
  /* la fumée ne cache que le bas : le haut de la page reste utilisable */
  veil.addEventListener("pointerdown",e=>{e.preventDefault();try{veil.setPointerCapture(e.pointerId)}catch(x){/* ignoré */}rub.set(e.pointerId,spot(e,veil));wipe(e)});
  veil.addEventListener("pointermove",e=>{if(rub.has(e.pointerId))wipe(e)});["pointerup","pointercancel"].forEach(t=>veil.addEventListener(t,e=>rub.delete(e.pointerId)));

  /* ---------- État ---------- */
  function clock(){
    const now=Date.now();if(!g||g.phase!=="duel")return;
    if(!g.paused){
      document.querySelectorAll("#recipes i").forEach((e,i)=>{e.style.transform=`scaleY(${Math.max(0,Math.min(1,(rest[i]-now)/10000))})`});
      $("shield").querySelector("i").style.transform=`scaleY(${Math.max(0,Math.min(1,(shieldEnd-now)/8000))})`;
      if(cur<0&&pot.length===2){next();if(cur>=0)draw()}
      const w=Math.ceil((waitEnd-now)/1000),c=$("count");
      if(w>0){c.className="";c.textContent=w<4?w:"";if(w<4&&w!==bip){bip=w;NG.fx(c,[{transform:"scale(1.5)",opacity:0},{transform:"none",opacity:1}],240)}}else if(bip!==0||!c.classList.contains("hide")){bip=0;c.className="hide"}
    }
  }
  const SAY={renvoi:"Renvoyé !",pare:"Paré !",faux:"Mauvais signe !",etoile:"Étoile ! Votre prochain sort compte double"};
  function state(st){
    const first=!g;g=st.g;level=st.opts.level;const now=Date.now();
    if(!on){on=true;$("grim").classList.remove("hide");sizeInk();timer=setInterval(clock,80)}
    const c=S_TOWER[g.tower[g.team]];$("grim").style.setProperty("--c",c.c);
    if(round!==g.round||first){round=g.round;reset();seen=g.ev.length?g.ev.at(-1).s:0;$("who").innerHTML=rolesOf(g.names[g.team],g.round).map(([r,n])=>`<span>${roleIcon(r)}${esc(n)}</span>`).join("");$("who").setAttribute("aria-label",rolesOf(g.names[g.team],g.round).map(([r,n])=>`${S_ROLE[r].n} : ${n}`).join(", "))}
    waitEnd=now+g.wait;rest=g.rest.map(l=>now+l);shieldEnd=now+g.shield;page.style.boxShadow=g.gold?"0 0 0 5px #ffe27a,0 0 34px #ffd64a":"";
    const ids=new Set(g.fx.map(x=>x.id));fx.forEach((_,k)=>ids.has(k)||stopFx(k));
    g.fx.forEach(x=>{if(!fx.has(x.id)&&!done.has(x.id)){hit(x);fx.set(x.id,{stop:START[x.k](x.id,x.big)})}});
    g.ev.forEach(e=>{if(e.s>seen){seen=e.s;if(SAY[e.k]){hint(SAY[e.k]);Son(e.k==="faux"?"rate":e.k==="etoile"?"etoile":"pare")}}});
    draw();clock();
  }
  /** Le choc : le grimoire tremble et prend la couleur du sort. */
  function hit(x){
    clearInk();const s=S_SPELL[["feu","gel","fumee","envers","crapauds"].indexOf(x.k)];NG.tap(120);if(NG.calm())return;
    $("grim").animate([{transform:"none"},{transform:"translate(-16px,10px)"},{transform:"translate(14px,-12px)"},{transform:"translate(-9px,-7px)"},{transform:"translate(6px,5px)"},{transform:"none"}],{duration:420});
    const f=document.createElement("div");f.style.cssText=`position:fixed;inset:0;z-index:25;pointer-events:none;background:radial-gradient(circle at 50% 0,#fff,${s.c} 55%,transparent)`;document.body.appendChild(f);f.animate([{opacity:.85},{opacity:0}],{duration:480,easing:"ease-out"}).onfinish=()=>f.remove();
  }
  function reset(){pot=[];cur=-1;charged=0;def=false;done.clear();fx.forEach((_,k)=>stopFx(k));pests.innerHTML="";$("phint").hold=false;clearTimeout(hintT);clearInk();bip=0}
  function stop(){if(!on)return;on=false;clearInterval(timer);reset();round=-1;g=null;$("grim").classList.add("hide");$("count").className="hide"}
  /** Tour écroulée : les pierres tombent sur le téléphone des perdants. */
  function rubble(){
    if(NG.calm())return;const c=document.createElement("canvas"),x=c.getContext("2d"),w=c.width=innerWidth,h=c.height=innerHeight,n=Math.ceil(w/44),top=Array(n).fill(h);c.className="rubble";document.body.appendChild(c);Son("chute");
    const l=Array.from({length:n*4},(_,i)=>({c:i%n,y:-60-Math.random()*h*1.100,v:200,r:Math.random()*6,k:Math.random()*5-2.500,f:["#b9b2a0","#a8a08d","#c6bfae"][i%3]}));let t0=0,last=0;
    (function step(t){t0=t0||t;const d=Math.min(.04,(t-last)/1000||.016);last=t;x.clearRect(0,0,w,h);const age=(t-t0)/1000;c.style.opacity=Math.min(1,Math.max(0,(4.200-age)*1.500));
      l.forEach(p=>{if(!p.on){p.v+=1500*d;p.y+=p.v*d;p.r+=p.k*d;if(p.y>top[p.c]-18){p.y=top[p.c]-18;top[p.c]-=34;p.on=true;NG.tap(12)}}x.save();x.translate(p.c*44+22,p.y);x.rotate(p.r);x.fillStyle=p.f;x.strokeStyle="#1c1208";x.lineWidth=4;x.beginPath();x.roundRect(-21,-17,42,34,6);x.fill();x.stroke();x.restore()});
      if(age<4.200&&c.isConnected)requestAnimationFrame(step);else c.remove()})(performance.now());
  }
  addEventListener("resize",()=>{if(on){sizeInk();clearInk()}});
  return{state,stop,rubble,hint};
})();
