/* La Grande Galopade : paris secrets sur une course absurde. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","pass","stable","bet","race","pay","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));scrollTo(0,0)};
const RACES=3,WIN=[5,3,1],LAST=3;
let P=[],no=0,who=0,step=0,bets=[],hands={},total={},stats={},form=[],sim=null,raf=0,pick={};
NG.playerSetup({players:P,min:2,max:8});

/* ---------- Les six partants ----------
   v : vitesse ; tr, bk, np, ru : chances par seconde de trébucher, faire demi-tour, s'endormir, s'emballer ; ramp : accélération au fil de la course */
const leg=(x,y,c,k,h)=>`<path class="lg l${k}" d="M${x} ${y}v${h||18}" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,eye=(x,y)=>`<circle cx="${x}" cy="${y}" r="3.600" fill="#1a0d05"/>`,O='stroke="#3a1c0c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const A=[
  {n:"Germaine",k:"la poule",t:"Panique pour un rien, demi-tours compris",v:6.28,tr:.02,bk:.085,np:0,ru:.085,ramp:0,
   d:`${leg(50,64,"#e8862a",1)}${leg(62,64,"#e8862a",2)}<path d="M22 34q-12-10-16-2 2 24 26 34 36 6 44-16l2-30q-2-14-14-12-9 2-9 16-10 14-33 10z" fill="#fff" ${O}/><path d="M60 10q-2-9 5-7 3-6 8 0 7 0 3 8" fill="#e23b2e" ${O}/><path d="M78 21l13 5-13 5z" fill="#ffb31f" ${O}/><path d="M34 42q10 12 24 4" fill="none" ${O}/>${eye(69,21)}`},
  {n:"Raoul",k:"le paresseux",t:"S’endort, puis finit comme une fusée",v:6.2,tr:.01,bk:0,np:.1,ru:.03,ramp:.42,
   d:`${leg(28,60,"#7a5433",1)}${leg(40,62,"#7a5433",2)}${leg(62,62,"#7a5433",1)}${leg(72,60,"#7a5433",2)}<path d="M16 46q4-22 34-22 34 0 32 24-2 18-34 18-32 0-32-20z" fill="#9a6d44" ${O}/><circle cx="80" cy="32" r="19" fill="#9a6d44" ${O}/><ellipse cx="83" cy="33" rx="13" ry="12" fill="#f0d9b0"/><path d="M74 31q4-5 8 0M86 31q4-5 8 0" fill="none" stroke="#5a3a1f" stroke-width="7" stroke-linecap="round"/>${eye(78,32)}${eye(90,32)}<path d="M80 41q5 4 9 0" fill="none" ${O}/>`},
  {n:"Kevin",k:"le canard",t:"Régulier, sérieux, un peu ennuyeux",v:6.27,tr:.012,bk:.004,np:0,ru:.012,ramp:0,
   d:`${leg(44,64,"#ff8a1f",1)}${leg(58,64,"#ff8a1f",2)}<path d="M8 34q8 6 22 4 14-6 24 0 4-10 2-18 2-15 17-14 14 2 13 16-1 12-8 18 2 26-32 27Q12 66 8 34z" fill="#ffd93b" ${O}/><path d="M84 19q12-2 13 4-2 6-13 5z" fill="#ff8a1f" ${O}/><path d="M28 46q12 14 28 2" fill="none" ${O}/>${eye(75,18)}`},
  {n:"Simone",k:"la vache",t:"Lente au départ, inarrêtable ensuite",v:5.42,tr:.022,bk:0,np:.008,ru:.01,ramp:.72,
   d:`${leg(24,58,"#3a1c0c",1,22)}${leg(36,60,"#3a1c0c",2,20)}${leg(60,60,"#3a1c0c",1,20)}${leg(70,58,"#3a1c0c",2,22)}<path d="M14 34q-8 4-8 16" fill="none" ${O}/><rect x="12" y="24" width="66" height="40" rx="17" fill="#fff" ${O}/><path d="M28 26q16-3 14 10-8 10-18 4-4-10 4-14zM52 62q-2-14 12-14 10 4 8 12-10 5-20 2z" fill="#3a1c0c"/><path d="M70 12q-6-4-4-10M88 12q6-4 4-10" fill="none" ${O}/><rect x="64" y="10" width="30" height="34" rx="13" fill="#fff" ${O}/><rect x="64" y="29" width="32" height="17" rx="8.500" fill="#ffa3b5" ${O}/>${eye(73,22)}${eye(86,22)}`},
  {n:"Igor",k:"le crabe",t:"Court de travers, tombe souvent, s’emballe",v:6.5,tr:.095,bk:.02,np:0,ru:.075,ramp:0,
   d:`${leg(26,60,"#b3261a",1,14)}${leg(38,63,"#b3261a",2,12)}${leg(58,63,"#b3261a",1,12)}${leg(70,60,"#b3261a",2,14)}<path d="M18 42Q6 34 10 22M78 42q12-8 8-20" fill="none" stroke="#e2432f" stroke-width="8" stroke-linecap="round"/><path d="M10 26Q-4 18 6 4l5 9 8-8q6 14-9 21zM86 26q14-8 4-22l-5 9-8-8q-6 14 9 21z" fill="#ef5a43" ${O}/><path d="M36 30V16M60 30V16" ${O}/><ellipse cx="48" cy="48" rx="34" ry="20" fill="#ef5a43" ${O}/><circle cx="36" cy="14" r="7" fill="#fff" ${O}/><circle cx="60" cy="14" r="7" fill="#fff" ${O}/>${eye(38,14)}${eye(62,14)}<path d="M38 52q10 8 20 0" fill="none" ${O}/>`},
  {n:"Brigitte",k:"la lama",t:"Boude, repart, crache sur les voisins",v:6.4,tr:.015,bk:.02,np:.05,ru:.035,ramp:.06,spit:.05,
   d:`${leg(24,60,"#c9a06a",1,20)}${leg(34,62,"#c9a06a",2,18)}${leg(56,62,"#c9a06a",1,18)}${leg(66,60,"#c9a06a",2,20)}<path d="M10 40q-6-12 6-16 8 2 10 6 16-6 32-1V14q0-12 12-12t14 10q14 0 14 8-2 8-16 7l-4 26q-4 14-30 14-34 0-38-27z" fill="#f7e6c4" ${O}/><path d="M62 4l-3-9 9 5M74 3l2-9 5 10" fill="#f7e6c4" ${O}/><path d="M22 46q8 8 16 0 8 8 16 0" fill="none" ${O}/>${eye(76,14)}<path d="M88 21q5 1 8-1" fill="none" ${O}/>`}
];
const beast=i=>`<svg viewBox="-4 -8 108 96" aria-hidden="true"><g class="hop"><g class="body">${A[i].d}</g></g></svg>`;

/* ---------- Coups de pouce et coups bas : trois par joueur pour toute la partie ---------- */
const TK={
  carotte:{n:"Carotte turbo",t:"Un sprint en pleine course",good:1,i:'<path d="M12 40q-8-2-6-9L30 12q9 1 8 9z" fill="#ff8a1f" stroke="#3a1c0c" stroke-width="3.500" stroke-linejoin="round"/><path d="M34 14q-2-9 5-11M35 15q8-1 9-7M20 24l5 4M14 31l4 4" fill="none" stroke="#2f9e44" stroke-width="4" stroke-linecap="round"/>'},
  ressort:{n:"Ressort",t:"Un bond en avant",good:1,i:'<path d="M12 42h22M34 36L12 32M12 32l22-6M34 26l-22-5M12 21l22-6M12 8h22" fill="none" stroke="#3a1c0c" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>'},
  cafe:{n:"Café serré",t:"Ni sieste ni chute, et plus vite",good:1,i:'<path d="M7 18h26v11q0 12-13 12T7 29z" fill="#fff" stroke="#3a1c0c" stroke-width="3.500" stroke-linejoin="round"/><path d="M33 21q9-1 9 5t-10 6M14 12q-3-3 0-7M23 12q-3-3 0-7" fill="none" stroke="#3a1c0c" stroke-width="3.500" stroke-linecap="round"/><path d="M9 21h22" stroke="#7a4a2a" stroke-width="5"/>'},
  banane:{n:"Peau de banane",t:"Une belle chute",i:'<path d="M22 8q-3 14-16 26 8 4 14-6 0 10 4 14 6-4 5-15 6 8 14 4-13-9-14-23z" fill="#ffd93b" stroke="#3a1c0c" stroke-width="3.500" stroke-linejoin="round"/>'},
  berceuse:{n:"Berceuse",t:"Une sieste imprévue",i:'<path d="M17 36V11l20-5v25" fill="none" stroke="#3a1c0c" stroke-width="4" stroke-linejoin="round"/><circle cx="12" cy="37" r="6" fill="#6b4fd8" stroke="#3a1c0c" stroke-width="3"/><circle cx="32" cy="32" r="6" fill="#6b4fd8" stroke="#3a1c0c" stroke-width="3"/>'},
  pancarte:{n:"Fausse pancarte",t:"Demi-tour, dans la mauvaise direction",i:'<path d="M22 24v20" stroke="#3a1c0c" stroke-width="5" stroke-linecap="round"/><path d="M40 6H16L4 15l12 9h24z" fill="#e23b2e" stroke="#3a1c0c" stroke-width="3.500" stroke-linejoin="round"/><path d="M15 15h18" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'}
};
const icon=k=>`<svg viewBox="0 0 46 48" aria-hidden="true">${TK[k].i}</svg>`;
function deal(){
  const good=["carotte","ressort","cafe"],bad=["banane","berceuse","pancarte"],any=a=>a[Math.floor(Math.random()*a.length)];
  P.forEach(p=>{const g=any(good),b=any(bad);hands[p]=NG.shuffle([g,b,any([...good,...bad].filter(k=>k!==g&&k!==b))])});
}

/* ---------- Simulation : la course est calculée d'avance, image par image (dixièmes de seconde) ---------- */
const DUR={trip:1.5,nap:2.2,back:1.3,rush:1.5};
function simulate(tricks,form){
  const n=A.length,x=Array(n).fill(0),st=Array(n).fill("run"),left=Array(n).fill(0),pace=A.map((a,i)=>a.v*(1+form[i]*.035)*(1+(Math.random()-.5)*.12)),cafe=Array(n).fill(false),plan=[];
  tricks.forEach(t=>{if(t.k==="cafe"){cafe[t.a]=true;pace[t.a]*=1.05}else plan.push({...t,at:3+Math.random()*9})});
  const frames=[],states=[],log=[],order=[];let t=0;
  const set=(i,s,why,d)=>{st[i]=s;left[i]=d||DUR[s];log.push({t,i,s,why})};
  while(order.length<n&&t<60){
    for(let i=0;i<n;i++){
      if(order.includes(i))continue;const a=A[i];
      const due=plan.findIndex(q=>q.a===i&&q.at<=t&&st[i]==="run");
      if(due>=0){
        const q=plan.splice(due,1)[0];
        if(q.k==="carotte")set(i,"rush","carotte",1.9);
        else if(q.k==="ressort"){x[i]=Math.min(99,x[i]+11);log.push({t,i,s:"jump",why:"ressort"})}
        else if(cafe[i]&&q.k!=="pancarte")log.push({t,i,s:"saved",why:q.k});
        else set(i,{banane:"trip",berceuse:"nap",pancarte:"back"}[q.k],q.k,q.k==="berceuse"?2.6:0);
      }else if(st[i]==="run"&&t>1.2&&x[i]<96){
        const r=Math.random()/.1,c=cafe[i]?0:1;
        if(r<a.tr*c)set(i,"trip");else if(r<a.tr*c+a.np*c)set(i,"nap");else if(r<a.tr*c+a.np*c+a.bk)set(i,"back");else if(r<a.tr*c+a.np*c+a.bk+a.ru)set(i,"rush");
        else if(a.spit&&Math.random()<a.spit*.1){const v=[i-1,i+1].filter(j=>j>=0&&j<n&&st[j]==="run"&&!order.includes(j)&&Math.abs(x[j]-x[i])<25);if(v.length){const j=v[Math.floor(Math.random()*v.length)];set(j,"trip","spit",1);}}
      }
      const w=pace[i]*(1+a.ramp*(t/16-.35))*(1+Math.sin(t*1.7+i*2.1)*.1);
      x[i]+=.1*(st[i]==="run"?w:st[i]==="rush"?w*2.1:st[i]==="back"?-4.5:0);if(x[i]<0)x[i]=0;
      if(left[i]>0&&(left[i]-=.1)<=0)st[i]="run";
      if(x[i]>=100){x[i]=100;st[i]="done";order.push(i);log.push({t,i,s:"in",r:order.length})}
    }
    frames.push(x.slice());states.push(st.slice());t+=.1;
  }
  A.map((_,i)=>i).filter(i=>!order.includes(i)).sort((a,b)=>x[b]-x[a]).forEach(i=>order.push(i));
  return {frames,states,log,order};
}

/* ---------- Avant la course ---------- */
const stars=f=>`<span class="form" aria-label="Forme : ${f+2} sur 3">${"★".repeat(f+2)}${"☆".repeat(1-f)}</span>`;
const entry=(i,tag,on)=>`<${tag} class="an" data-i="${i}"${tag==="button"?` type="button" aria-pressed="${!!on}"`:""}>${beast(i)}<span><b>${A[i].n}</b><br>${tag==="button"?stars(form[i]):A[i].k}</span>${tag==="button"?"":`<p>${A[i].t}<br>Forme : ${stars(form[i])}</p>`}</${tag}>`;
function open_(){
  form=NG.shuffle([-1,-1,0,0,1,1]);bets=[];who=0;$("info").textContent=`Course ${no+1}/${RACES}`;
  $("rtitle").innerHTML=no===RACES-1?"Dernière course <small>Les points comptent double !</small>":no?"Les partants reviennent":"Voici les partants";
  $("zoo").innerHTML=A.map((_,i)=>entry(i,"div")).join("");show("stable");
}
$("bets").onclick=()=>handoff();
const order_=()=>P[(who+no)%P.length];
function handoff(){$("pav").innerHTML=NG.avatar(order_());$("pname").textContent=order_();$("phow").textContent="Prends le téléphone : tes paris sont secrets.";show("pass")}
$("ready").onclick=()=>{pick={p:order_(),win:-1,last:-1,k:"",a:-1};step=0;ask()};
function ask(){
  $("bstep").innerHTML=`${NG.avatar(pick.p)}${esc(pick.p)}, étape ${step+1} sur 3`;$("bok").textContent=step<2?"Suivant":"Sceller mes paris";
  $("bq").innerHTML=["Qui va gagner ? <small>1er : 5 points, 2e : 3, 3e : 1</small>","Qui finira dernier ? <small>3 points si tu as raison</small>","Ton coup en douce <small>Choisis une carte, puis un animal</small>"][step];
  $("tricks").classList.toggle("hide",step<2);
  $("tricks").innerHTML=step<2?"":hands[pick.p].map((k,i)=>`<button type="button" class="tk1" data-i="${i}" aria-pressed="${pick.c===i}">${icon(k)}<span><b>${TK[k].n}</b>${TK[k].t}</span></button>`).join("");
  const cur=[pick.win,pick.last,pick.a][step];$("choice").innerHTML=A.map((_,i)=>entry(i,"button",i===cur)).join("");ready_();show("bet");
}
function ready_(){$("bok").disabled=[pick.win<0,pick.last<0,pick.a<0||pick.c===undefined][step]}
$("choice").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;const i=+b.dataset.i;pick[["win","last","a"][step]]=i;NG.tap(8);
  $("choice").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));ready_();
};
$("tricks").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;pick.c=+b.dataset.i;NG.tap(8);
  $("tricks").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));ready_();
};
$("bok").onclick=()=>{
  if(step<2){step++;ask();return}
  pick.k=hands[pick.p].splice(pick.c,1)[0];bets.push(pick);NG.tap(12);
  if(++who<P.length)handoff();else line();
};

/* ---------- La course ---------- */
const BUB={nap:"Zzz…",trip:"Aïe !",back:"Euh…",rush:"Vroum !"};
const TALK={
  nap:i=>[`${A[i].n} pique un petit somme.`,`${A[i].n} dort debout !`],trip:i=>[`${A[i].n} s’étale de tout son long !`,`Quelle gamelle de ${A[i].n} !`],
  back:i=>[`${A[i].n} repart dans l’autre sens…`,`${A[i].n} a oublié quelque chose.`],rush:i=>[`${A[i].n} met les gaz !`,`${A[i].n} s’envole !`],jump:i=>[`Un ressort sous ${A[i].n} !`],
  saved:i=>[`Trop de café : rien n’arrête ${A[i].n} !`],in:(i,r)=>r===1?[`${A[i].n} gagne la course !`]:r===A.length?[`${A[i].n} arrive enfin. Bravo quand même.`]:[]
};
const WHY={banane:i=>`Peau de banane sous ${A[i].n} !`,berceuse:i=>`Une berceuse endort ${A[i].n}.`,pancarte:i=>`${A[i].n} suit une fausse pancarte !`,carotte:i=>`${A[i].n} a senti une carotte !`,spit:i=>`${A[i].n} glisse sur un crachat de lama !`};
function line(){
  $("track").innerHTML=A.map((a,i)=>`<div class="lane"><span class="lb">${a.n}</span><div class="run" data-s="run">${beast(i)}<span class="bub"></span></div></div>`).join("");
  $("mic").textContent="Rassemblez-vous autour de l’écran. Les paris sont fermés !";$("gun").classList.remove("hide");$("gun").textContent="Partez !";$("gun").onclick=go;show("race");
}
function go(){
  $("gun").classList.add("hide");NG.keepAwake(true);sim=simulate(bets.map(b=>({k:b.k,a:b.a})),form);
  const runs=[...$("track").querySelectorAll(".run")],lanes=[...$("track").children];let said=-9,seen=0,t0=0;
  const w=$("track").clientWidth-54-runs[0].offsetWidth+10;      /* le museau touche la ligne à 100 */
  runs.forEach(r=>r.classList.add("go"));$("mic").textContent="C’est parti !";NG.beep(880,.4);
  const tick=now=>{
    if(!t0)t0=now;const t=(now-t0)/1000,f=Math.min(sim.frames.length-1,Math.floor(t*10)),k=Math.min(1,t*10-f),a=sim.frames[f],b=sim.frames[Math.min(f+1,sim.frames.length-1)];
    runs.forEach((r,i)=>{
      const s=sim.states[f][i],x=a[i]+(b[i]-a[i])*k;r.style.transform=`translateX(${x/100*w}px)`;
      if(r.dataset.s!==s){r.dataset.s=s;r.querySelector(".bub").textContent=BUB[s]||"";if(s==="done")r.classList.remove("go")}
      r.classList.toggle("far",x>55);
    });
    while(seen<sim.log.length&&sim.log[seen].t<=t){
      const l=sim.log[seen++],o=l.why&&WHY[l.why]&&l.s!=="saved"?[WHY[l.why](l.i)]:TALK[l.s]?TALK[l.s](l.i,l.r):[];
      if(l.s==="in"){lanes[l.i].insertAdjacentHTML("beforeend",`<span class="rk">${l.r}</span>`);NG.beep(l.r===1?990:500,.15);if(l.r===1)NG.confetti(["#ffc93c","#ff5a1f","#fff"],26)}
      else if(l.s==="trip")NG.beep(160,.15);else if(l.s==="rush")NG.beep(700,.1);
      if(o.length&&(t-said>1.1||l.why||l.r===1)){$("mic").textContent=o[Math.floor(Math.random()*o.length)];said=t}
    }
    if(t*10<sim.frames.length+5)raf=requestAnimationFrame(tick);
    else{NG.keepAwake(false);$("gun").textContent="Encaisser les paris";$("gun").onclick=pay;$("gun").classList.remove("hide")}
  };raf=requestAnimationFrame(tick);
}

/* ---------- Les gains ---------- */
function pay(){
  const o=sim.order,x=no===RACES-1?2:1,gain={};
  bets.forEach(b=>{const r=o.indexOf(b.win),w=WIN[r]||0,l=b.last===o[o.length-1]?LAST:0;gain[b.p]={v:(w+l)*x,r,l};total[b.p]+=(w+l)*x;stats[b.p]=NG.tally(stats[b.p],{paris:2,gagnes:(r===0?1:0)+(l?1:0),flair:r===0?1:0})});
  $("ptitle").innerHTML=`${A[o[0]].n} l’emporte ! <small>${A[o[o.length-1]].n} ferme la marche${x>1?", points doublés":""}</small>`;
  $("podium").innerHTML=[1,0,2].map(k=>`<div style="--h:${[54,38,28][k]}px">${beast(o[k])}${A[o[k]].n}<i>${k+1}</i></div>`).join("");
  $("prank").innerHTML=P.slice().sort((a,b)=>total[b]-total[a]).map(p=>{const b=bets.find(q=>q.p===p),g=gain[p];return `<div class="rw ${total[p]&&total[p]===Math.max(...P.map(q=>total[q]))?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${A[b.win].n} ${g.r?`${g.r+1}e`:"1er"}, dernier : ${A[b.last].n} ${g.l?"✓":"✗"}</small></span><span class="v">+${g.v} <small>total ${total[p]}</small></span></div>`}).join("");
  $("dirty").innerHTML=NG.shuffle(bets.slice()).map(b=>`<p><b>${esc(b.p)}</b> : ${TK[b.k].n} pour ${A[b.a].n}</p>`).join("");
  no++;$("pnext").textContent=no<RACES?"Course suivante":"Voir le grand gagnant";show("pay");
}
$("pnext").onclick=()=>no<RACES?open_():finish();
function finish(){
  NG.saveGame("galopade",total,stats);$("info").textContent="";
  const r=P.slice().sort((a,b)=>total[b]-total[a]),t=total[r[0]],w=r.filter(p=>total[p]===t);
  $("etitle").textContent=w.length>1?"Photo-finish : égalité !":`${w[0]} a le meilleur flair`;
  $("rank").innerHTML=r.map(p=>`<div class="rw ${total[p]===t?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${stats[p].gagnes} pari${stats[p].gagnes>1?"s":""} exact${stats[p].gagnes>1?"s":""} sur ${stats[p].paris}</small></span><span class="v">${total[p]} pt${total[p]>1?"s":""}</span></div>`).join("");
  show("end");NG.confetti(["#ffc93c","#ff5a1f","#fff","#2f9e44"]);
}
function newGame(){no=0;total=Object.fromEntries(P.map(p=>[p,0]));stats={};hands={};deal();open_()}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.panel({rules:{
    but:"Gagner le plus de points en trois courses, grâce à tes paris.",
    pas:[
      ["Parie","Avant chaque course, chacun parie en secret sur le vainqueur et sur le dernier."],
      ["Triche un peu","Joue en douce une de tes trois cartes sur l’animal de ton choix : coup de pouce ou coup bas."],
      ["Compte tes points","Ton favori rapporte 5 points s’il gagne, 3 s’il est deuxième, 1 s’il est troisième. Trouver le dernier rapporte 3 points. La troisième course compte double."]
    ],
    plus:[
      ["Les animaux","Chaque animal a son caractère, et une forme du jour de une à trois étoiles."]
    ]
  }});
