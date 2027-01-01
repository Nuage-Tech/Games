/* La Mallette, téléphone d'équipe : le carnet secret. On touche un agent, puis ce qu'il doit faire. Le brouillon part au serveur à chaque changement. */
const Carnet=(()=>{
  const $=id=>document.getElementById(id),map=$("map");
  let g=null,on=false,plan=[null,null,null,null],sel=-1,trade=-1,asking=false,marks={},key="",endAt=0,clock=0,hidden=false,tellT=0,bip=0;
  const t=()=>g.team,flip=(x,y)=>t()?[4-x,4-y]:[x,y],send=m=>room.send({...m,r:g.round}),open=()=>g.phase==="ordres"&&!g.paused&&!g.ready[t()],b=()=>({pos:g.pos,left:g.left,stuck:g.stuck});
  const at=(p,q)=>p[0]===q[0]&&p[1]===q[1];
  function tell(s){clearTimeout(tellT);const e=$("tell");e.textContent=s;e.classList.add("on");tellT=setTimeout(()=>e.classList.remove("on"),2200)}

  /** Donne un ordre à un agent (null : il reste sur place). L'échange occupe les deux agents. */
  function order(i,o){
    const l=[...plan],free=k=>{if(l[k]?.k==="swap"){l[l[k].w]=null}l[k]=null};
    if(o?.k==="swap"){const w=l.findIndex(x=>x?.k==="swap");if(w>=0)free(w);free(i);free(o.w);l[o.w]={k:"swap",w:i,real:o.real}}else free(i);
    l[i]=o;
    if(!Gare.check(b(),t(),l)){Son("non");tell(o?.k==="search"?"Plus de fouille disponible":"Deux agents au plus par case");return}
    plan=l;sel=trade=-1;Son("clic");NG.tap(10);send({t:"plan",n:g.n,o:plan});draw();
  }
  const mates=i=>g.pos[t()].map((p,j)=>j).filter(j=>j!==i&&!g.stuck[t()][j]&&Gare.near(g.pos[t()][i],g.pos[t()][j])),
    foes=i=>g.pos[1-t()].map((p,j)=>j).filter(j=>Gare.near(g.pos[t()][i],g.pos[1-t()][j]));

  /* ---------- Le plan de la gare ---------- */
  function drawMap(){
    const me=t(),spots=placeAgents(g.pos),pc=(x,y)=>{const [a,c]=me?[5-x,5-y]:[x,y];return `left:${a*20}%;top:${c*20}%`};let h="";
    const go=sel>=0&&trade<0?[[0,-1],[0,1],[-1,0],[1,0]].map(([x,y])=>[g.pos[me][sel][0]+x,g.pos[me][sel][1]+y]).filter(p=>Gare.inside(...p)):[];
    for(let y=0;y<5;y++)for(let x=0;x<5;x++){const [a,c]=flip(x,y);h+=`<i class="cell${(x+y)%2?" alt":""}${c===Gare.goal(me)?" goal":""}"></i>`}
    /* ordres dessinés */
    let s="";plan.forEach((o,i)=>{
      if(!o)return;const p=spots[me][i],P=(x,y)=>me?[500-x*100,500-y*100]:[x*100,y*100],[ax,ay]=P(p.x,p.y);
      if(o.k==="go"){const [bx,by]=P(p.x+(o.x-g.pos[me][i][0])*.72,p.y+(o.y-g.pos[me][i][1])*.72);const k=Math.hypot(bx-ax,by-ay);s+=arrow(ax+(bx-ax)*36/k,ay+(by-ay)*36/k,bx+(bx-ax)*10/k,by+(by-ay)*10/k)}
      if(o.k==="search"){const q=spots[1-me][o.w],[bx,by]=P(q.x,q.y);s+=`<path d="M${ax} ${ay}L${bx} ${by}" stroke="${M_INK}" stroke-width="13"/><path d="M${ax} ${ay}L${bx} ${by}" stroke="#ffd35a" stroke-width="7"/><circle cx="${bx}" cy="${by}" r="43" fill="none" stroke="${M_INK}" stroke-width="12"/><circle cx="${bx}" cy="${by}" r="43" fill="none" stroke="#ffd35a" stroke-width="6"/>`}
      if(o.k==="swap"&&i<o.w){const q=spots[me][o.w],[bx,by]=P(q.x,q.y);const up=Math.abs(ax-bx)<Math.abs(ay-by);s+=`<g transform="translate(${(ax+bx)/2} ${(ay+by)/2}) rotate(${up?90:0})"><circle r="25" fill="${o.real?"#f0a92e":"#fff8e6"}" stroke="${M_INK}" stroke-width="7" ${o.real?"":'stroke-dasharray="9 11"'}/><path d="M-13-6H12L6-13M13 6H-12L-6 13" stroke="${M_INK}" stroke-width="6"/></g>`}
    });
    h+=`<svg id="arrows" viewBox="0 0 500 500" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
    g.pos.forEach((l,k)=>l.forEach((p,i)=>{
      const q=spots[k][i],mine=k===me,m=marks[i],said=g.said[k][i],c=mine&&i===g.who&&!hidden;
      h+=`<button type="button" class="ag${mine?"":" foe"}${mine&&sel===i?" sel":""}${g.stuck[k][i]?" stuck":""}${asking&&!mine?" pickme":""}${mine&&g.ask&&g.ask.by!==me&&g.ask.w===i?" pickme":""}" data-${mine?"a":"f"}="${i}" style="${pc(q.x,q.y)};--s:${q.s}" aria-label="Agent ${M_AG[i].n}${mine?i===g.who?", porte la mallette":"":" adverse"+(m===1?", suspect":m===2?", écarté":"")}${g.stuck[k][i]?", immobilisé":""}">${agentSVG(g.net[k],i)}${c?`<i class="bag">${CASE}</i>`:""}${!mine&&m?`<i class="note${m}">${m===1?"?":"✕"}</i>`:""}${said?`<i class="said">${said.yes===null?"…":said.yes?CASE:NOCASE}</i>`:""}</button>`}));
    go.forEach(p=>{const [x,y]=flip(...p);h+=`<button type="button" class="to" data-x="${p[0]}" data-y="${p[1]}" style="left:${x*20}%;top:${y*20}%" aria-label="Aller sur cette case"><i></i></button>`});
    map.innerHTML=h;map.style.setProperty("--c",M_NET[g.net[me]].c);
  }
  const arrow=(ax,ay,bx,by)=>{const a=Math.atan2(by-ay,bx-ax),q=k=>`${(bx-Math.cos(a+k)*26).toFixed(1)} ${(by-Math.sin(a+k)*26).toFixed(1)}`,d=`M${ax} ${ay}L${bx} ${by}M${q(.7)}L${bx} ${by}L${q(-.7)}`;return `<path d="${d}" stroke="${M_INK}" stroke-width="20"/><path d="${d}" stroke="#fff8e6" stroke-width="10"/>`};

  /* ---------- Le panneau du bas ---------- */
  const TXT=(o,i)=>!o?g.stuck[t()][i]?"immobilisé":"reste":o.k==="go"?"marche":o.k==="search"?"fouille":o.real?"troc":"feinte";
  function drawPanel(){
    const me=t(),roles=rolesOf(g.names[me],g.round),p=$("panel"),chief=i=>roles.find(r=>r.a&&r.a.includes(i)).n;let h;
    if(g.ask&&g.ask.by!==me)h=`<p class="q">Ils demandent si l’agent <b>${M_AG[g.ask.w].n}</b> porte la mallette. Répondez à voix haute : vous avez le droit de mentir.</p><div class="acts two"><button type="button" data-yes="1">Oui</button><button type="button" data-yes="0">Non</button></div>`;
    else if(g.ask)h='<p class="q">Écoutez leur réponse, et regardez leurs visages.</p>';
    else if(asking)h='<p class="q">Touchez l’agent adverse qui vous intrigue. Vous n’avez qu’une question par manche.</p><div class="acts"><button type="button" class="alt" data-no="1">Annuler</button></div>';
    else if(trade>=0)h=`<p class="q">${M_AG[sel].n} et ${M_AG[trade].n} se croisent. Le geste sera le même pour tout le monde.</p><div class="acts two"><button type="button" data-real="1">Vrai échange</button><button type="button" class="alt" data-real="0">Fausse piste</button></div>`;
    else if(sel>=0&&open())h=`<p class="q"><b>${M_AG[sel].n}</b> : ${roles[2]&&foes(sel).length?`${esc(roles[2].n)} décide de la fouille, ${esc(chief(sel))} du reste`:`${esc(chief(sel))} décide`}. Touchez une case pour marcher, ou choisissez :</p><div class="acts">${foes(sel).map(w=>`<button type="button" data-s="${w}" ${g.left[me]?"":"disabled"} style="--c:${M_NET[g.net[1-me]].c}">${LOUPE}<span>Fouiller</span><em>${signSVG(w)}</em></button>`).join("")}${mates(sel).map(w=>`<button type="button" data-w="${w}" style="--c:${M_NET[g.net[me]].c}">${SWAP}<span>Échange</span><em>${signSVG(w)}</em></button>`).join("")}<button type="button" class="alt" data-stay="1">Rester ici</button></div>`;
    else h=`<div class="crew">${roles.map(r=>`<div><b>${esc(r.n)}</b>${r.a?`<span>${r.a.map(i=>`<i>${signSVG(i)}<small>${TXT(plan[i],i)}</small></i>`).join("")}</span>`:'<span class="insp">fouilles, question</span>'}</div>`).join("")}</div>`;
    if(p.h!==h){p.h=h;p.innerHTML=h}
    const busy=sel>=0||asking||trade>=0||!!g.ask,ready=g.ready[me];
    $("bask").disabled=!open()||g.asked[me]||!!g.ask;$("bask").querySelector("span").textContent=g.asked[me]?"Question posée":"Question";
    $("bgo").textContent=ready?g.ready[1-me]?"C’est parti":"Modifier":"Prêts !";$("bgo").disabled=g.phase!=="ordres"||g.paused||(!ready&&busy)||(ready&&g.ready[1-me]);$("bgo").classList.toggle("alt",ready);
    $("cleft").innerHTML=`${LOUPE}<b>${g.left[me]}</b>`;$("cleft").setAttribute("aria-label",g.left[me]+(g.left[me]>1?" fouilles restantes":" fouille restante"));
    $("cpts").innerHTML=[me,1-me].map(k=>`<b style="--c:${M_NET[g.net[k]].c}">${g.pts[k]}</b>`).join("");
    $("ctour").textContent=`Tour ${Math.min(g.n+(g.phase==="ordres"?1:0),g.turns)} sur ${g.turns}`;
    $("beye").setAttribute("aria-pressed",hidden);$("beye").setAttribute("aria-label",hidden?"Montrer la mallette":"Cacher la mallette");$("beye").innerHTML=hidden?NOCASE:CASE;
    $("look").classList.toggle("hide",g.phase!=="revel");
  }
  function draw(){drawMap();drawPanel()}

  map.addEventListener("click",e=>{
    const q=e.target.closest("button");if(!q||!g)return;const d=q.dataset;
    if(d.x!==undefined)return order(sel,{k:"go",x:+d.x,y:+d.y});
    if(d.f!==undefined){
      const w=+d.f;
      if(asking){asking=false;send({t:"ask",w});draw();return}
      if(sel>=0&&open()&&foes(sel).includes(w))return order(sel,{k:"search",w});
      marks[w]=((marks[w]||0)+1)%3;Son("clic");return drawMap();       /* soupçons, gardés sur ce téléphone */
    }
    const i=+d.a;if(!open()||g.ask){if(g.ready[t()])tell("Touchez « Modifier » pour changer vos ordres");return}
    if(g.stuck[t()][i])return tell("Cet agent s’est fait remarquer : il ne bouge pas ce tour-ci");
    sel=sel===i?-1:i;trade=-1;asking=false;Son("clic");draw();
  });
  $("panel").addEventListener("click",e=>{
    const q=e.target.closest("button");if(!q||!g)return;const d=q.dataset;
    if(d.yes)return send({t:"answer",yes:d.yes==="1"});
    if(d.no){asking=false;return draw()}
    if(d.stay)return order(sel,null);
    if(d.s)return order(sel,{k:"search",w:+d.s});
    if(d.w){trade=+d.w;Son("clic");return draw()}
    if(d.real)order(sel,{k:"swap",w:trade,real:d.real==="1"});
  });
  $("bask").innerHTML=ASK+"<span></span>";
  $("bgo").onclick=()=>{NG.tap(14);Son("clic");if(g.ready[t()])send({t:"plan",n:g.n,undo:true});else send({t:"plan",n:g.n,o:plan,done:true})};
  $("bask").onclick=()=>{asking=!asking;sel=trade=-1;Son("clic");draw()};
  $("beye").onclick=()=>{hidden=!hidden;draw()};

  function tictac(){
    if(!g||g.phase!=="ordres")return;const s=Math.ceil((g.paused||g.ask?g.time:Math.max(0,endAt-Date.now()))/1000),c=$("ctime");NG.text(c,s+" s");c.classList.toggle("hot",s<=10);
    if(s<=5&&s>0&&s!==bip&&!g.ready[t()]&&!g.paused)NG.tap(20);bip=s;
  }
  function state(st){
    const old=g;g=st.g;const k=g.round+"."+g.n+g.phase;
    if(!on){on=true;$("book").classList.remove("hide");clock=setInterval(tictac,250)}
    if(!old||old.round!==g.round)marks={};
    if(k!==key){key=k;sel=trade=-1;asking=false;plan=g.plan?[...g.plan]:[null,null,null,null]}
    if(g.ask){asking=false;sel=trade=-1;if(!(old&&old.ask)&&g.ask.by!==t()){Son("question");NG.tap(60)}}
    if(g.ready[t()])sel=trade=-1;
    endAt=Date.now()+g.time;$("book").style.setProperty("--c",M_NET[g.net[t()]].c);draw();tictac();
  }
  function stop(){if(!on)return;on=false;clearInterval(clock);key="";g=null;$("book").classList.add("hide")}
  return{state,stop};
})();
