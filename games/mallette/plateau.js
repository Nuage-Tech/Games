/* La Mallette, téléphone du milieu : la gare vue du ciel. L'équipe 0 est assise en bas, l'autre en haut. Rien ne se redessine pendant la réflexion. */
const Plateau=(()=>{
  const $=id=>document.getElementById(id),sides=[...document.querySelectorAll(".side")],W=400,CW=76,CH=104,GX=(W-CW*5)/2;
  let g=null,on=false,SH=720,GY=100,toks=[[],[]],timers=[],clock=0,endAt=0,seen="",busy=false,said="",bip=0;
  const later=(f,ms)=>timers.push(setTimeout(f,ms)),clear=()=>{timers.forEach(clearTimeout);timers=[]};
  const net=t=>g.net[t]??t,X=x=>GX+x*CW,Y=y=>GY+y*CH;

  function resize(){
    const w=innerWidth,h=innerHeight,land=w>h,a=Math.min(w,h),b=Math.max(w,h),k=Math.min(a/W,b/700),sw=a/k;SH=b/k;GY=(SH-CH*5)/2;
    const s=$("stage");s.style.width=sw+"px";s.style.height=SH+"px";s.style.setProperty("--ox",(sw-W)/2+"px");s.style.transform=land?`translate(${w}px,0) rotate(90deg) scale(${k})`:`scale(${k})`;
    if(g){floor();place(g.pos||home(),0)}
  }
  const home=()=>Gare.board([0,0]).pos;
  /** Le sol : dalles, quais, une horloge en mosaïque, et le train de chaque équipe à l'autre bout. */
  function floor(){
    let s="";for(let y=0;y<5;y++)for(let x=0;x<5;x++)s+=`<rect x="${X(x)}" y="${Y(y)}" width="${CW}" height="${CH}" fill="${(x+y)%2?"#e3c994":"#f1deb4"}"/>`;
    for(let y=0;y<=5;y++)for(let x=0;x<=5;x++)s+=`<path d="M${X(x)} ${Y(y)-9}l9 9-9 9-9-9z" fill="#6b4a78"/>`;
    const rose=Array.from({length:12},(_,i)=>`<path d="M0-${i%3?82:92}L7-60H-7z" transform="rotate(${i*30})"/>`).join("");
    s+=`<g transform="translate(200 ${SH/2})" fill="#b98a3e" opacity=".55"><circle r="58" fill="none" stroke="#b98a3e" stroke-width="5"/>${rose}</g>`;
    s+=`<rect x="${GX}" y="${GY}" width="${CW*5}" height="${CH*5}" fill="none" stroke="#8c6430" stroke-width="5"/>`;
    [0,1].forEach(t=>{const y=t?GY-52:GY+CH*5+8;s+=`<rect x="-200" y="${y+10}" width="800" height="24" fill="#150b1d"/><path d="M-200 ${y+22}H600" stroke="#5b4468" stroke-width="30" stroke-dasharray="6 14"/><path d="M-200 ${y+14}H600M-200 ${y+30}H600" stroke="#a894b4" stroke-width="3"/>`;
      /* le train garé en bas attend l'équipe du haut, et inversement */
      const o=1-t;if(g.net[o]!==null)s+=`<g class="train t${o}"><g transform="translate(${GX} ${y})">${trainG(g.net[o],CW*5)}</g></g><path d="M${GX+6} ${t?GY+5:GY+CH*5-5}h${CW*5-12}" stroke="${M_NET[g.net[o]].c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="16 12"/>`});
    $("floor").setAttribute("viewBox",`0 0 ${W} ${SH}`);$("floor").innerHTML=s+'<g id="trace"></g>';
  }
  function build(){
    $("toks").innerHTML="";toks=[0,1].map(t=>g.net[t]===null?[]:M_AG.map((a,i)=>{const e=document.createElement("div");e.className="tok";e.innerHTML=`<div class="body">${agentSVG(g.net[t],i)}</div><i class="mark"></i><i class="bag">${CASE}</i>`;$("toks").appendChild(e);return e}));
  }
  const put=(e,x,y,s=1)=>{e.style.transform=`translate(${GX+x*CW}px,${GY+y*CH}px) scale(${s})`};
  function place(pos,ms=900){const l=placeAgents(pos);toks.forEach((r,t)=>r.forEach((e,i)=>{e.style.transitionDuration=ms+"ms";put(e,l[t][i].x,l[t][i].y,l[t][i].s)}))}
  const msg=(k,h)=>{const m=sides[k].querySelector(".msg");if(m.h!==h){m.h=h;m.innerHTML=h}},both=h=>{msg(0,h);msg(1,h)};
  const cls=()=>{toks.flat().forEach(e=>{e.className="tok"});$("beam").className="";$("stage").classList.remove("dim")};

  /* ---------- Le film d'un tour ---------- */
  function film(r){
    const F=g.film;let at=F.fixe/2;cls();place(r.from,0);busy=true;both("");
    r.search.forEach(s=>{
      later(()=>{
        const a=placeAgents(r.from)[s.t][s.i],b=placeAgents(r.from)[1-s.t][s.w],dx=(b.x-a.x)*CW,dy=(b.y-a.y)*CH,e=toks[1-s.t][s.w];
        $("stage").classList.add("dim");toks[s.t][s.i].classList.add("lit");e.classList.add("lit","shake");
        const m=$("beam");m.style.transform=`translate(${GX+a.x*CW}px,${GY+a.y*CH}px) rotate(${Math.atan2(dy,dx)}rad) scaleX(${(Math.hypot(dx,dy)+40)/100})`;m.className="on";Son("fouille");
        msg(s.t,`<b>On fouille l’agent ${M_AG[s.w].n}…</b>`);msg(1-s.t,`<b>Ils fouillent l’agent ${M_AG[s.w].n}…</b>`);
        later(()=>{
          e.classList.remove("shake");e.classList.add(s.hit?"found":"empty");Son(s.hit?"trouve":"rien");
          if(s.hit){msg(s.t,"<b>La mallette ! +2</b>");msg(1-s.t,"<b>Mallette prise…</b>")}else{msg(s.t,"<b>Rien du tout. +1 pour eux</b>");msg(1-s.t,"<b>Raté ! +1 pour vous</b>")}
          points(s.hit?s.t:1-s.t,s.hit?2:1);
        },1150);
        later(cls,F.fouille-120);
      },at);at+=F.fouille;
    });
    if(r.swap.length){
      later(()=>{Son("echange");both("<b>Échange ! Vrai ou faux ?</b>");r.swap.forEach(s=>{
        const l=placeAgents(r.from)[s.t],a=l[s.i],b=l[s.w],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},side=Math.abs(a.x-b.x)>Math.abs(a.y-b.y);
        [[s.i,-1],[s.w,1]].forEach(([i,d])=>{const e=toks[s.t][i],o=a.x+a.y>b.x+b.y?-d:d;e.classList.add("trade");e.style.transitionDuration="420ms";put(e,m.x+(side?o*.13:0),m.y+(side?0:o*.1),l[i].s*.92);later(()=>{e.style.transitionDuration="500ms";put(e,l[i].x,l[i].y,l[i].s)},950)});
      })},at);at+=F.echange;later(cls,at-60);
    }
    if(r.moved){later(()=>{both("");Son("pas");place(r.to,850)},at);at+=F.marche}
    if(r.over)later(()=>finale(r),at);else later(()=>{busy=false},at);
  }
  function finale(r){
    [0,1].forEach(t=>{
      const h=r.how[t],o=r.how[1-t];
      if(h==="livraison"){Son("train");toks[t][r.who[t]].classList.add("found");document.querySelector(".train.t"+t)?.classList.add("go");points(t,2)}
      if(h==="avance"){Son("gong");points(t,1)}
      msg(t,h==="livraison"?"<b>Mallette livrée ! +2</b>":h==="prise"?"<b>Mallette prise ! +2</b>":h==="avance"?"<b>Temps écoulé : la vôtre est devant, +1</b>":o==="livraison"?"<b>Leur mallette est partie…</b>":o==="prise"?"<b>Votre mallette est prise…</b>":o==="avance"?"<b>Temps écoulé : la leur est devant</b>":"<b>Temps écoulé, personne n’est devant</b>");
    });
  }
  let shown=[0,0];
  function points(t,n){shown[t]+=n;hud();sides.forEach((s,k)=>{const e=s.querySelectorAll(".pt")[k===t?0:1];NG.fx(e,[{transform:"scale(1)"},{transform:"scale(1.6)"},{transform:"scale(1)"}],500)})}
  function hud(){sides.forEach((s,k)=>s.querySelectorAll(".pt").forEach((e,j)=>{const t=j?1-k:k;e.style.setProperty("--c",g.net[t]===null?"#6b4a78":M_NET[g.net[t]].c);NG.text(e,shown[t])}))}

  /** Fin de manche : le vrai trajet des deux mallettes, tour après tour. */
  function replay(last,then){
    const l=last.log,line=[0,1].map(()=>[]);busy=true;cls();place(l[0].pos,300);both("<b>Le vrai trajet des mallettes</b>");$("stage").classList.add("truth");
    l.forEach((s,k)=>later(()=>{
      place(s.pos,k?600:300);const p=placeAgents(s.pos);
      toks.forEach((r,t)=>r.forEach((e,i)=>{const c=i===s.who[t];if(c&&k&&l[k-1].who[t]!==i)Son("echange");e.classList.toggle("carry",c)}));
      [0,1].forEach(t=>{const q=p[t][s.who[t]];line[t].push([(GX+q.x*CW).toFixed(1),(GY+q.y*CH).toFixed(1)])});
      $("trace").innerHTML=line.map((a,t)=>`<polyline points="${a.join(" ")}" stroke="${M_INK}" stroke-width="13"/><polyline points="${a.join(" ")}" stroke="${M_NET[net(t)].c}" stroke-width="7"/>`).join("");
    },900+k*800));
    later(()=>{busy=false;then()},last.log.length*800+1500);
  }

  /* ---------- Textes selon la phase ---------- */
  function texts(){
    $("board").classList.toggle("play",g.phase==="ordres"||g.phase==="revel"||busy);
    sides.forEach((el,t)=>{
      const o=1-t,has=g.net[t]!==null;
      if(g.phase==="equipes")msg(t,has?`<b>${M_NET[g.net[t]].n}</b><p>${g.names[t].map(esc).join(", ")}</p><span class="ok">Prêts</span>`:"<b>De ce côté</b><p>Choisissez votre réseau sur un autre téléphone, et installez-vous ici.</p>");
      if(g.phase==="pret"&&!busy)msg(t,`<b>Manche ${g.round+1} sur ${g.rounds}</b>${g.ready[t]?'<span class="ok">Porteur choisi</span>':"<p>Choisissez en secret qui porte la mallette.</p>"}`);
      if(g.phase==="end"&&!busy)msg(t,g.gone?"<b>Partie arrêtée</b><p>Un téléphone a quitté la partie.</p>":`<b>${g.winner<0?"Égalité !":g.winner===t?"Mission accomplie !":"Démasqués…"}</b><p>${g.pts[t]} à ${g.pts[o]}</p>`);
      if(g.phase==="ordres")msg(t,g.ask?g.ask.by===t?`<b>« L’agent ${M_AG[g.ask.w].n} a la mallette ? »</b>`:"<b>Répondez à voix haute !</b>":g.ready[t]?`<b>${g.ready[o]?"":"Prêts. On attend en face"}</b>`:"");
    });
    sides[0].querySelector(".foot").innerHTML=g.phase==="end"&&!busy?'<button type="button" id="again">Rejouer</button><button type="button" class="alt" id="bleave">Quitter</button>':"";
    if($("again")){$("again").onclick=()=>room.send({t:"again"});$("bleave").onclick=room.leave}
  }
  /** Ce que tout le monde sait : réponses données, agents immobilisés, agent visé par la question. */
  function marks(){
    toks.forEach((r,t)=>r.forEach((e,i)=>{const s=g.said?.[t]?.[i],m=e.querySelector(".mark"),h=!s?"":s.yes===null?"…":s.yes?CASE:NOCASE;if(m.h!==h){m.h=h;m.innerHTML=h}m.classList.toggle("on",!!s);e.classList.toggle("stuck",!!g.stuck?.[t]?.[i]);e.classList.toggle("asked",!!g.ask&&g.ask.by!==t&&g.ask.w===i)}));
  }
  function tictac(){
    if(!g||g.phase!=="ordres")return;const s=Math.ceil((g.paused||g.ask?g.time:Math.max(0,endAt-Date.now()))/1000);
    sides.forEach(e=>{const c=e.querySelector(".clock");NG.text(c,g.ask?"?":s);c.classList.toggle("hot",s<=10&&!g.ask)});
    if(s<=5&&s>0&&s!==bip&&!g.ask&&!g.paused)Son("bip");bip=s;
  }
  function state(st){
    const old=g;g=st.g;const id=g.phase+g.round+"."+(g.phase==="revel"?g.turn.n:g.n??""),nets=String(g.net);
    if(!on){on=true;$("board").classList.remove("hide");clock=setInterval(tictac,200);seen="";said="";resize()}
    if(said!==nets){said=nets;floor();build();place(home(),0)}
    if(g.phase==="ordres"){endAt=Date.now()+g.time;sides.forEach(e=>NG.text(e.querySelector(".tour"),`Tour ${g.n+1} sur ${g.turns}`))}
    if(id!==seen){
      const from=seen;seen=id;clear();busy=false;$("stage").classList.remove("truth");
      if(g.phase!=="revel")shown=[...g.pts];hud();
      if(g.phase==="revel"){
        if(old&&from){shown=[...old.pts];hud();film(g.turn)}else place(g.turn.to,0);
      }else if((g.phase==="pret"||g.phase==="end")&&g.last&&g.fall>1200&&!g.gone){replay(g.last,()=>{if(g.phase==="pret"){$("stage").classList.remove("truth");cls();$("trace").innerHTML="";document.querySelectorAll(".train").forEach(e=>e.classList.remove("go"));place(home(),700)}else if(old){Son("fin");NG.confetti(g.winner<0?["#f0a92e","#fff8e6"]:[M_NET[g.net[g.winner]].c,"#f0a92e","#fff8e6"],60)}texts()})}
      else{cls();$("trace").innerHTML="";place(g.pos||home(),from?500:0);if(g.phase==="ordres"&&!g.n)Son("gong")}
    }
    if(g.ask&&!(old&&old.ask))Son("question");
    if(g.phase==="ordres"||g.phase==="pret")marks();texts();tictac();
  }
  function stop(){on=false;clear();clearInterval(clock);g=null;busy=false;$("board").classList.add("hide")}
  addEventListener("resize",()=>{if(on)resize()});
  return{state,stop};
})();
