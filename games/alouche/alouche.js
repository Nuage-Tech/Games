let Q = [];  /* chargé depuis data/alouche.json */
let P=[],order=[],qi=0,pi=0,guesses={},turns=[],open=false,scores={},cur,ROUNDS=5,stats={};
const $=id=>document.getElementById(id);
const show=id=>["setup","pass","guess","reveal","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const esc=NuageGames.esc;
const fmt=(v,step)=>v.toLocaleString("fr-FR",{maximumFractionDigits:step<1?1:0});
NuageGames.playerSetup({players:P,min:2,max:6,onAdd:p=>scores[p]=0});

const mode=NuageGames.modes($("mode"),{id:"louche",def:"cache",choices:[
  ["cache","Caché","Chacun répond en secret, sans voir les réponses des autres."],
  ["ouvert","Chacun son tour","On voit où les joueurs précédents se sont placés. L’ordre change à chaque question."]
]});
function newGame(){
  open=mode.value()==="ouvert";turns=P.slice();
  ROUNDS=Math.min(NuageGames.opt("rounds",5),Q.length);
  P.forEach(p=>scores[p]=0);stats={};
  order=NuageGames.shuffle(Q.map((_,i)=>i)).slice(0,ROUNDS);
  qi=0;question();
}
function question(){
  cur=Q[order[qi]];pi=0;guesses={};if(open)newOrder();
  $("info").textContent="Question "+(qi+1)+"/"+ROUNDS;
  turn();
}
/* Chacun son tour : nouvel ordre à chaque question, jamais deux fois de suite le même premier joueur */
function newOrder(){const first=turns[0];do NuageGames.shuffle(turns);while(qi&&turns[0]===first)}
/* Chacun son tour : rien à cacher, on passe directement au curseur du joueur suivant */
function turn(){
  if(open)return play();
  $("pav").innerHTML=NuageGames.avatar(turns[pi]);$("pname").textContent=turns[pi];
  $("phow").textContent="Passe-lui le téléphone. Les autres ne regardent pas !";
  show("pass");
}
/* Repère au-dessus du curseur (la largeur du bouton du curseur est compensée dans le CSS) */
const pin=(v,cls,txt)=>`<i class="${cls}" style="--p:${(v-cur.min)/(cur.max-cur.min)}">${txt}</i>`;
function setVal(v){
  const r=$("rng");v=Math.min(+r.max,Math.max(+r.min,v));
  r.value=v;$("v").textContent=fmt(+r.value,cur.step);
  /* la marmite se remplit avec le curseur */
  const p=(r.value-r.min)/(r.max-r.min);r.style.setProperty("--p",p);$("soup").style.transform=`translateY(${132-p*92}px)`;
}
function play(){
  $("q").textContent=cur.question;$("u").textContent=cur.unit;
  const r=$("rng");r.min=cur.min;r.max=cur.max;r.step=cur.step;
  $("lo").textContent=fmt(cur.min,cur.step);$("hi").textContent=fmt(cur.max,cur.step);
  $("turn").classList.toggle("hide",!open);
  if(open){
    const after=turns.slice(pi+1);
    $("turn").innerHTML=`${NuageGames.avatar(turns[pi])}<span>À ${esc(turns[pi])} de jouer<small>${after.length?"Ensuite : "+after.map(esc).join(", "):"Dernière réponse avant le résultat"}</small></span>`;
    /* un double appui sur « Valider » ne doit pas répondre à la place du joueur suivant */
    $("ok").disabled=true;setTimeout(()=>{$("ok").disabled=false},600);
  }
  const seen=open?turns.slice(0,pi):[];
  $("pins").classList.toggle("hide",!seen.length);
  $("pins").innerHTML=seen.map((p,i)=>pin(guesses[p],i===pi-1?"last":"",NuageGames.avatar(p))).join("");
  $("seen").innerHTML=seen.map((p,i)=>`<span><b>${esc(p)}</b> ${fmt(guesses[p],cur.step)}</span>`).join("");
  show("guess");setVal(Math.round((cur.min+cur.max)/2/cur.step)*cur.step);
  NuageGames.announce(open?"À "+turns[pi]+" de jouer. "+cur.question:cur.question);
}
$("ready").onclick=play;
/* un cran à chaque vingtième du curseur */
let notch=-1;
$("rng").oninput=()=>{const r=$("rng"),k=Math.round((r.value-r.min)/(r.max-r.min)*20);if(k!==notch){notch=k;NuageGames.tap(6)}setVal(+r.value)};
$("minus").onclick=()=>setVal(+$("rng").value-cur.step);
$("plus").onclick=()=>setVal(+$("rng").value+cur.step);
$("ok").onclick=()=>{NuageGames.tap(12);guesses[turns[pi]]=+$("rng").value;pi++;if(pi<P.length)turn();else reveal()};

/* Marmite ravie (0), moyenne (1) ou brûlée (2) */
function pot(m){
  const ink='fill="none" stroke="#3a1b10" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"';
  const eyes=[`<path d="M94 106q10-14 20 0M146 106q10-14 20 0" ${ink}/>`,`<circle cx="104" cy="102" r="8" fill="#3a1b10"/><circle cx="156" cy="102" r="8" fill="#3a1b10"/>`,`<path d="M95 94l16 14M111 94l-16 14M149 94l16 14M165 94l-16 14" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`][m];
  const mouth=[`<path d="M108 120h44q-4 24-22 24t-22-24z" fill="#c9331a" stroke="#3a1b10" stroke-width="6" stroke-linejoin="round"/>`,`<path d="M114 128h32" ${ink}/>`,`<path d="M108 136l11-9 11 9 11-9 11 9" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`][m];
  const air=[`<path class="steam" d="M84 22q-8-9 0-17M130 20q-8-9 0-17M176 22q-8-9 0-17" fill="none" stroke="#f5a623" stroke-width="7" stroke-linecap="round"/>`,"",
    `<g class="steam" fill="#6b5a52"><circle cx="86" cy="12" r="15"/><circle cx="112" cy="-2" r="19"/><circle cx="142" cy="2" r="22"/><circle cx="170" cy="14" r="14"/></g><path d="M62 186q-14-20 4-30 0 12 10 8 8-10 2-20 24 14 14 42zM126 190q-14-20 4-30 0 12 10 8 8-10 2-20 24 14 14 42z" fill="#f5a623" transform="translate(10 -6)"/>`][m];
  const c=["#fff","#fff","#4b3a33"][m];
  return `<svg viewBox="0 -24 260 214"><g class="${["joy","","burn"][m]}">${air}<path d="M40 62H20q-10 0-10 11v10q0 10 10 10h20M220 62h20q10 0 10 11v10q0 10-10 10h-20" fill="none" stroke="#3a1b10" stroke-width="10"/><path d="M40 42h180v86q0 38-38 38H78q-38 0-38-38z" fill="${c}" stroke="#3a1b10" stroke-width="8"/><rect x="28" y="32" width="204" height="20" rx="10" fill="${m===2?"#2b1a13":"#c9331a"}" stroke="#3a1b10" stroke-width="7"/>${eyes}${mouth}</g></svg>`;
}
function reveal(){
  const gaps=turns.map(p=>Math.abs(guesses[p]-cur.answer)),best=Math.min.apply(null,gaps);
  $("ans").textContent=fmt(cur.answer,cur.step)+" "+cur.unit;$("expl").textContent=cur.note||"";
  $("rows").innerHTML=turns.map((p,i)=>{
    const w=gaps[i]===best;if(w)scores[p]++;
    /* ecart : distance à la réponse, en % de l'étendue du curseur ; pile : réponse exacte */
    stats[p]=NuageGames.tally(stats[p],{q:1,ecart:Math.round(gaps[i]/(cur.max-cur.min)*1000)/10,pile:gaps[i]===0?1:0});
    return `<div class="rw ${w?'top':''}">${NuageGames.avatar(p)}<span class="n">${esc(p)}<small>a répondu ${fmt(guesses[p],cur.step)}</small></span><span class="v">${w?"+1 point":"écart "+fmt(gaps[i],cur.step)}</span></div>`;
  }).join("");
  /* règle : les réponses des joueurs, puis la vraie valeur qui tombe */
  const lv=[],pos=v=>(v-cur.min)/(cur.max-cur.min);
  $("ruler").innerHTML=turns.slice().sort((a,b)=>guesses[a]-guesses[b]).map(p=>{
    const x=pos(guesses[p]);let l=0;while(lv[l]!==undefined&&x-lv[l]<.12)l++;lv[l]=x;
    return `<i style="--p:${x};--l:${l}">${NuageGames.avatar(p)}</i>`;
  }).join("")+`<b style="--p:${pos(cur.answer)}"></b>`;
  $("ruler").style.setProperty("--n",lv.length);
  const rel=best/(cur.max-cur.min);
  $("face").innerHTML=pot(rel<=.02?0:rel<=.15?1:2);
  $("mood").textContent=rel===0?"Pile dans la marmite ! La réponse :":rel<=.02?"À une pincée près ! La réponse :":rel<=.15?"Pas mal du tout. La réponse :":"Aïe, ça a brûlé ! La réponse :";
  $("next").textContent=qi+1<ROUNDS?"Question suivante":"Voir le résultat final";
  show("reveal");
  NuageGames.announce("La réponse était "+$("ans").textContent);
}
$("next").onclick=()=>{qi++;if(qi<ROUNDS)question();else finish()};
function finish(){
  NuageGames.saveGame("alouche",Object.fromEntries(P.map(p=>[p,scores[p]])),stats);
  const rk=P.slice().sort((a,b)=>scores[b]-scores[a]),top=scores[rk[0]];
  $("rank").innerHTML=rk.map(p=>`<div class="rw ${scores[p]===top?'top':''}">${NuageGames.avatar(p)}<span class="n">${esc(p)}</span><span class="v">${scores[p]} pt${scores[p]>1?'s':''}</span></div>`).join("");
  $("info").textContent="";show("end");NuageGames.confetti(["#c9331a","#f5a623","#1f6b52"]);
}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{show("setup");$("info").textContent=""};

NuageGames.panel({
  rules:{
    but:"Donner l’estimation la plus proche de la réponse.",
    pas:[
      ["","Une question chiffrée s’affiche."],
      ["","Chacun, à tour de rôle, règle le curseur sur son estimation puis valide."],
      ["","La réponse est révélée : le plus proche gagne un point (en cas d’égalité, chacun marque un point)."]
    ],
    plus:[
      ["Mode Caché","Personne ne voit les réponses des autres."],
      ["Mode Chacun son tour","Les réponses déjà données restent affichées, et l’ordre des joueurs change à chaque question."],
      ["Un conseil","Pas besoin de culture générale, juste du bon sens !"]
    ]
  },
  options:[{id:'rounds',label:'Nombre de questions',def:5,choices:[[3,'3 questions'],[5,'5 questions'],[8,'8 questions']]}]
});
NuageGames.boot('data/alouche.json', function(d){ Q = d.items.map(function(i){return {question:i.question,unit:i.unit,min:i.min,max:i.max,step:i.step,answer:i.answer,note:i.note}}); });
