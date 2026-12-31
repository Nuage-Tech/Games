let D=[];  /* chargé depuis data/pareil.json : [{text}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","pass","theme","write","line","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));scrollTo(0,0)};
let P=[],deck=[],cur=null,no=0,rounds=5,who=0,order=[],said=[],groups=[],sel=-1,done=false,score={},stats={};
const DUO=3,MANY=1;   /* points : exactement deux, trois ou plus */
NG.playerSetup({players:P,min:3,max:8});

/* Deux réponses sont les mêmes si seuls changent les accents, l'article, les majuscules ou le pluriel */
function key(s){
  s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/['’]/g,"' ").replace(/[^a-z0-9' ]+/g," ").replace(/\s+/g," ").trim();
  const w=s.split(" ").filter((x,i,a)=>a.length<2||!/^(le|la|les|l'|un|une|des|du|de|d'|mon|ma|mes|ton|ta|tes|son|sa|ses|au|aux|a)$/.test(x));
  return w.map(x=>x.length>3?x.replace(/(s|x)$/,""):x).join("")||s.replace(/ /g,"");
}
function draw(){if(!deck.length)deck=NG.shuffle(D.slice());cur=deck.pop();$("tt").textContent=cur.text}
function round(){draw();said=[];who=0;done=false;order=P.map((_,i)=>P[(i+no)%P.length]);$("info").textContent=`Thème ${no+1}/${rounds}`;show("theme")}
$("tother").onclick=()=>{draw();NG.fx($("tt"),[{transform:"translateX(30px)",opacity:0},{transform:"none",opacity:1}],220)};
$("tok").onclick=()=>handoff();
function handoff(){$("pav").innerHTML=NG.avatar(order[who]);$("pname").textContent=order[who];$("phow").textContent=`Écris ta réponse en secret : ${cur.text.charAt(0).toLowerCase()+cur.text.slice(1)}.`;show("pass")}
$("ready").onclick=()=>{$("wt").textContent=cur.text;$("wl").textContent=`${order[who]}, que vont écrire les autres ?`;$("ans").value="";$("werr").textContent="";show("write");$("ans").focus()};
$("ans").oninput=()=>{$("werr").textContent=""};
$("ans").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("wok").click()}};
$("wok").onclick=()=>{
  const t=$("ans").value.replace(/\s+/g," ").trim();if(!key(t)){$("werr").textContent="Écris une réponse.";$("ans").focus();return}
  $("ans").blur();said.push({p:order[who],t:t.charAt(0).toUpperCase()+t.slice(1)});NG.tap(12);if(++who<order.length)handoff();else hang();
};

/* ---------- La corde à linge ---------- */
const SOCK=[["#ff4d6d","#fff"],["#2f7bff","#ffe066"],["#12a37a","#fff"],["#8a4fff","#ffd1e8"],["#ff9f1c","#3b0a2a"],["#00a8c6","#fff"],["#3b0a2a","#ff6f91"],["#b5d334","#3b0a2a"]];
/* une couleur et un motif par réponse : les chaussettes d'une paire se reconnaissent sans la couleur */
function sock(i){
  const [a,b]=SOCK[i%8],id=`m${i}`,m=['<path d="M0 6h20" stroke-width="6"/>','<circle cx="10" cy="10" r="4" fill="currentColor" stroke="none"/>','<path d="M0 0l20 20M20 0L0 20" stroke-width="3"/>','<path d="M10 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="currentColor" stroke="none"/>','<path d="M6 0v20" stroke-width="6"/>','<path d="M0 12l5-6 5 6 5-6 5 6" fill="none" stroke-width="3.500"/>','<circle cx="10" cy="10" r="5" fill="none" stroke-width="3"/>','<path d="M0 0h10v10H0zM10 10h10v10H10z" fill="currentColor" stroke="none"/>'][i%8];
  return `<svg viewBox="0 0 62 82" aria-hidden="true"><defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse" style="color:${b}"><g stroke="currentColor">${m}</g></pattern></defs><path d="M10 6h26v36q0 6 8 12l10 8q8 8 1 15-8 6-18 0L16 64Q10 60 10 50z" fill="${a}"/><path d="M10 18h26v24q0 6 8 12l10 8q8 8 1 15-8 6-18 0L16 64Q10 60 10 50z" fill="url(#${id})"/><path d="M10 6h26v36q0 6 8 12l10 8q8 8 1 15-8 6-18 0L16 64Q10 60 10 50zM10 18h26" fill="none" stroke="#3b0a2a" stroke-width="4" stroke-linejoin="round"/><rect x="19" y="-2" width="8" height="15" rx="3" fill="#ffe066" stroke="#3b0a2a" stroke-width="3"/></svg>`;
}
function hang(){
  const by={};said.forEach(s=>{(by[key(s.t)]=by[key(s.t)]||[]).push(s)});groups=Object.values(by).map((l,i)=>({l,i}));sel=-1;$("lt").textContent=cur.text;$("lhow").classList.remove("hide");
  $("lok").textContent="Compter les points";draw_();show("line");NG.beep(520,.15);
}
const worth=g=>g.l.length===2?DUO:g.l.length>2?MANY:0;
function draw_(){
  groups.sort((a,b)=>b.l.length-a.l.length||a.i-b.i);
  $("ropes").innerHTML=groups.map((g,k)=>{
    const w=[...new Set(g.l.map(s=>s.t))];
    return `<button type="button" class="gp ${g.l.length<2?"alone":""} ${k===sel?"sel":""}" data-k="${k}" ${done?"disabled style='opacity:1'":""} aria-label="${esc(w.join(", "))} : ${g.l.map(s=>esc(s.p)).join(", ")}"><span class="sk">${g.l.map(s=>`<span class="sock">${sock(g.i)}${NG.avatar(s.p)}</span>`).join("")}</span><span class="w">${esc(w[0])}${w.length>1?`<s>${w.slice(1).map(esc).join(", ")}</s>`:""}</span>${done&&worth(g)?`<span class="pt">+${worth(g)}</span>`:""}</button>`;
  }).join("");
}
/* le groupe corrige : réunir deux réponses, ou défaire une paire */
$("ropes").onclick=e=>{
  const b=e.target.closest(".gp");if(!b||done)return;const k=+b.dataset.k;NG.tap(8);
  if(sel<0){sel=k}
  else if(sel===k){const g=groups[k];sel=-1;if(g.l.length>1){groups.splice(k,1);let n=Math.max(-1,...groups.map(x=>x.i),g.i)+1;g.l.forEach((s,j)=>groups.push({l:[s],i:j?n++:g.i}))}}
  else{const a=groups[sel],c=groups[k];a.l.push(...c.l);a.i=Math.min(a.i,c.i);groups.splice(k,1);sel=-1}
  $("lhow").textContent=sel>=0?groups[sel].l.length>1?"Touche une autre réponse pour l’ajouter, ou encore celle-ci pour la défaire.":"Touche maintenant la réponse à réunir avec celle-ci.":"Une faute ou un pluriel ? Touche deux réponses pour les réunir. Touche deux fois une paire pour la défaire.";draw_();
};
$("lok").onclick=()=>{
  if(done){no++;if(no<rounds)round();else finish();return}
  done=true;sel=-1;groups.forEach(g=>g.l.forEach(s=>{score[s.p]+=worth(g);stats[s.p]=NG.tally(stats[s.p],{m:1,paires:g.l.length===2?1:0,seul:g.l.length<2?1:0})}));
  $("lhow").innerHTML=P.slice().sort((a,b)=>score[b]-score[a]).map(p=>`${esc(p)}&nbsp;: <b>${score[p]}</b>`).join(" · ");draw_();
  const n=groups.filter(g=>g.l.length===2).length;if(n){NG.beep(880,.25);NG.confetti(["#ffe066","#3b0a2a","#fff","#2f7bff"],26)}else NG.beep(300,.2);
  $("lok").textContent=no+1<rounds?"Thème suivant":"Voir le résultat";
};
function finish(){
  NG.saveGame("pareil",score,stats);$("info").textContent="";
  const r=P.slice().sort((a,b)=>score[b]-score[a]),t=score[r[0]],w=r.filter(p=>score[p]===t);
  $("etitle").textContent=w.length>1?`${new Intl.ListFormat("fr").format(w.length>3?[...w.slice(0,2),`${w.length-2} autres`]:w)}, pareils jusqu’au bout`:`${w[0]} pense comme tout le monde`;
  $("rank").innerHTML=r.map(p=>{const s=stats[p];return `<div class="rw ${score[p]===t?"top":""}">${NG.avatar(p)}<span class="n">${esc(p)}<small>${s.paires} paire${s.paires>1?"s":""} parfaite${s.paires>1?"s":""}, ${s.seul} fois seul</small></span><span class="v">${score[p]} pt${score[p]>1?"s":""}</span></div>`}).join("");
  show("end");NG.confetti(["#ffe066","#3b0a2a","#fff","#2f7bff"]);
}
function newGame(){no=0;rounds=NG.opt("pareil.n",5);score=Object.fromEntries(P.map(p=>[p,0]));stats={};NG.shuffle(P);round()}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.panel({
  rules:{
    but:"Écrire la même chose que les autres, sans se concerter.",
    pas:[
      ["","Un thème s’affiche. Chacun écrit une réponse en secret."],
      ["","Si vous êtes exactement deux à avoir la même réponse, vous gagnez 3 points chacun. À trois ou plus, 1 point chacun. Tout seul, rien."]
    ],
    plus:[
      ["Presque pareil ?","Le groupe peut réunir deux réponses qui veulent dire la même chose."]
    ]
  },
  options:[{id:"pareil.n",label:"Nombre de thèmes",def:5,choices:[[3,"3 thèmes"],[5,"5 thèmes"],[8,"8 thèmes"]]}]
});
NG.boot("data/pareil.json",d=>{D=d.items});
