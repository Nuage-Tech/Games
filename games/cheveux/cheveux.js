/* Haircut : logique du jeu. Les personnages viennent de data/cheveux.json (schÃ©ma people@1).
   Les photos sont rÃ©cupÃ©rÃ©es via les API WikipÃ©dia / Wikimedia Commons, et le dÃ©tecteur de visage
   (face-api) est chargÃ© depuis jsDelivr : voir docs/architecture.md. */
NuageGames.panel({rules:'Des photos de personnes célèbres apparaissent avec le visage masqué : devine qui se cache derrière la coupe de cheveux, puis saisis le nom. Les photos viennent de Wikipédia (connexion Internet nécessaire).'});
NuageGames.boot('data/cheveux.json', function (D) {
/* [catÃ©gorie, nom affichÃ©, titre WikipÃ©dia (EN) ou null, alias acceptÃ©s, fichier Wikimedia Commons ou null] */
const PEOPLE = D.items.map(function(p){ return [p.category, p.name, p.wikipedia, p.aliases, p.commons]; });
/* [catÃ©gorie, icÃ´ne] */
const THEMES = D.themes.map(function(t){ return [t.category, t.icon]; });
/* ---------- Utilitaires ---------- */
const $=id=>document.getElementById(id);
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")
  .replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
function lev(a,b){
  const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
  let prev=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){
    const cur=[i];
    for(let j=1;j<=n;j++) cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    prev=cur;
  }
  return prev[n];
}
function isCorrect(input,p){
  const x=norm(input); if(!x) return false;
  return [p.name,...p.aliases].map(norm).filter(Boolean).some(c=>{
    if(x===c) return true;
    const tol=c.length>=10?2:(c.length>=5?1:0);
    return tol>0 && lev(x,c)<=tol;
  });
}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
function show(name){document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("on",s.id===name));}

/* ---------- Écran d'accueil : coiffures animées ---------- */
const STYLES=[
  ["Afro",c=>[`<circle cx="100" cy="82" r="64" fill="${c}"/>`,`<path d="M52 104 Q50 62 100 60 Q150 62 148 104 Q135 80 100 80 Q65 80 52 104Z" fill="${c}"/>`]],
  ["Crête",c=>["",`<path d="M52 98 Q56 66 100 64 Q144 66 148 98 Q130 82 100 82 Q70 82 52 98Z" fill="${c}"/><path d="M86 70 L90 12 L100 36 L110 8 L114 70Z" fill="${c}"/>`]],
  ["Cheveux longs",c=>[`<path d="M44 108 Q42 46 100 44 Q158 46 156 108 L164 232 L136 232 L138 120 L62 120 L64 232 L36 232Z" fill="${c}"/>`,`<path d="M50 104 Q54 60 100 58 Q146 60 150 104 Q130 74 100 82 Q70 74 50 104Z" fill="${c}"/>`]],
  ["Pics",c=>["",`<path d="M50 100 L46 56 L66 74 L70 30 L88 64 L100 22 L112 64 L130 30 L134 74 L154 56 L150 100 Q130 80 100 82 Q70 80 50 100Z" fill="${c}"/>`]],
  ["Couettes",c=>[`<circle cx="36" cy="112" r="22" fill="${c}"/><circle cx="164" cy="112" r="22" fill="${c}"/>`,`<path d="M50 100 Q54 60 100 58 Q146 60 150 100 Q130 78 100 80 Q70 78 50 100Z" fill="${c}"/><rect x="44" y="92" width="12" height="10" rx="3" fill="#ff5d8f"/><rect x="144" y="92" width="12" height="10" rx="3" fill="#ff5d8f"/>`]],
  ["Chignon",c=>[`<circle cx="100" cy="42" r="24" fill="${c}"/>`,`<path d="M50 102 Q52 60 100 58 Q148 60 150 102 Q130 76 100 78 Q70 76 50 102Z" fill="${c}"/>`]],
  ["Banane",c=>["",`<path d="M46 104 Q34 50 94 34 Q154 24 156 66 Q160 86 152 106 Q136 80 100 82 Q68 80 46 104Z" fill="${c}"/>`]],
  ["Chauve",c=>["",`<ellipse cx="82" cy="78" rx="10" ry="5" fill="#fff" opacity=".45" transform="rotate(-25 82 78)"/>`]],
  ["Frisés",c=>["",[...Array(9)].map((_,i)=>{const a=Math.PI+i*Math.PI/8;return `<circle cx="${100+Math.cos(a)*50}" cy="${100+Math.sin(a)*56}" r="17" fill="${c}"/>`}).join("")+`<path d="M52 100 Q60 70 100 70 Q140 70 148 100 Q130 84 100 84 Q70 84 52 100Z" fill="${c}"/>`]],
  ["Carré plongeant",c=>[`<path d="M44 112 Q42 46 100 44 Q158 46 156 112 L152 158 L48 158Z" fill="${c}"/>`,`<path d="M48 108 Q50 56 100 54 Q150 56 152 108 L152 90 Q100 70 48 90Z" fill="${c}"/>`]],
  ["Brosse",c=>["",`<path d="M52 98 Q50 58 100 56 Q150 58 148 98 L144 78 Q100 62 56 78Z" fill="${c}"/>`]],
  ["Mulet",c=>[`<path d="M52 110 Q50 48 100 46 Q150 48 148 110 L158 160 L138 150 L62 150 L42 160Z" fill="${c}"/>`,`<path d="M52 100 Q56 62 100 60 Q144 62 148 100 Q128 80 100 82 Q72 80 52 100Z" fill="${c}"/>`]]
];
const COLORS=["#2b1b12","#f4c542","#d94f2b","#7a4a2a","#1e1e1e","#ff5d8f","#3cb6f0","#8b5cf6","#2ecc71","#e5e5e5"];
let hairTimer=null,hairIdx=-1,colorIdx=0;
function nextHair(){
  let i; do{i=Math.floor(Math.random()*STYLES.length)}while(i===hairIdx); hairIdx=i;
  colorIdx=(colorIdx+1+Math.floor(Math.random()*3))%COLORS.length;
  const [name,fn]=STYLES[i], [behind,front]=fn(COLORS[colorIdx]);
  const b=$("hairBehind"),f=$("hairFront");
  b.innerHTML=behind; f.innerHTML=front;
  [b,f].forEach(g=>{g.classList.remove("pop");void g.getBoundingClientRect();g.classList.add("pop");});
  $("styleName").textContent=name;
}
function startHair(){stopHair();nextHair();hairTimer=setInterval(nextHair,850);}
function stopHair(){clearInterval(hairTimer);hairTimer=null;}

/* ---------- Détecteur de visage + images ---------- */
const MODELS="https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/";
let detectorReady=null, peopleReady=null, ALL=[];
function ensureDetector(){
  if(!detectorReady){
    detectorReady=(async()=>{
      if(typeof faceapi==="undefined") throw new Error("Détecteur de visage indisponible");
      await Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(MODELS),faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODELS)]);
    })();
    detectorReady.catch(()=>{detectorReady=null;});
  }
  return detectorReady;
}
async function wikiImages(titles){
  const map={};
  for(let i=0;i<titles.length;i+=40){
    const chunk=titles.slice(i,i+40);
    const url="https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1"
      +"&prop=pageimages&piprop=thumbnail&pithumbsize=900&titles="+encodeURIComponent(chunk.join("|"));
    const q=(await (await fetch(url)).json()).query||{};
    const alias={};
    (q.normalized||[]).forEach(n=>alias[n.from]=n.to);
    (q.redirects||[]).forEach(n=>{for(const k in alias) if(alias[k]===n.from) alias[k]=n.to; alias[n.from]=n.to;});
    const by={};
    Object.values(q.pages||{}).forEach(pg=>{if(pg.thumbnail) by[pg.title]=pg.thumbnail.source;});
    chunk.forEach(t=>{let f=t;for(let k=0;k<3&&alias[f];k++) f=alias[f]; map[t]=by[f]||by[t]||null;});
  }
  return map;
}
async function commonsImages(titles){
  const map={}; if(!titles.length) return map;
  const url="https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url&iiurlwidth=900&titles="
    +encodeURIComponent(titles.join("|"));
  const q=(await (await fetch(url)).json()).query||{};
  const alias={}; (q.normalized||[]).forEach(n=>alias[n.from]=n.to);
  const by={}; Object.values(q.pages||{}).forEach(pg=>{if(pg.imageinfo&&pg.imageinfo[0]) by[pg.title]=pg.imageinfo[0].thumburl||pg.imageinfo[0].url;});
  titles.forEach(t=>map[t]=by[alias[t]||t]||null);
  return map;
}
function ensurePeople(){
  if(!peopleReady){
    peopleReady=(async()=>{
      const [w,c]=await Promise.all([
        wikiImages(PEOPLE.map(p=>p[2]).filter(Boolean)),
        commonsImages(PEOPLE.map(p=>p[4]).filter(Boolean))]);
      ALL=PEOPLE.map(([cat,name,wt,aliases,cf])=>({cat,name,aliases,img:wt?w[wt]:c[cf]})).filter(p=>p.img);
      if(!ALL.length) throw new Error("Aucune image");
    })();
    peopleReady.catch(()=>{peopleReady=null;});
  }
  return peopleReady;
}
function loadImgOnce(src){
  return new Promise((res,rej)=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>res(i);i.onerror=()=>rej(new Error("img"));i.src=src;});
}
async function loadImg(src){            // quelques essais : Wikimedia limite parfois les requêtes rapprochées
  for(let k=0;k<4;k++){
    try{return await loadImgOnce(src+(k?(src.includes("?")?"&":"?")+"r="+k:""));}
    catch(e){await new Promise(r=>setTimeout(r,600*(k+1)));}
  }
  throw new Error("img");
}

/* Découpe uniquement le haut du crâne : cheveux + front, coupé au-dessus des sourcils. */
const ASPECT=2.2;
async function makeCrop(p){
  try{
    const img=await loadImg(p.img);
    const src=faceapi.createCanvasFromMedia(img);
    const dets=await faceapi.detectAllFaces(src,new faceapi.TinyFaceDetectorOptions({inputSize:608,scoreThreshold:0.3})).withFaceLandmarks(true);
    if(!dets.length) return null;
    const d=dets.reduce((a,b)=>b.detection.score>a.detection.score?b:a);   // détection la plus fiable
    const box=d.detection.box, lm=d.landmarks;
    const browTop=Math.min(...[...lm.getLeftEyeBrow(),...lm.getRightEyeBrow()].map(pt=>pt.y));
    const eyeTop=Math.min(...[...lm.getLeftEye(),...lm.getRightEye()].map(pt=>pt.y));
    // on coupe au-dessus des sourcils, avec une marge ; l'œil sert de garde-fou si les sourcils sont mal placés
    const cut=Math.min(browTop-0.10*box.height, eyeTop-0.22*box.height);
    if(cut<box.height*0.15) return null;               // pas assez de front/cheveux dans l'image
    let W=Math.min(2.0*box.width,src.width), H=W/ASPECT;
    if(H>cut){H=cut;W=H*ASPECT;}
    const cx=box.x+box.width/2;
    let x=Math.max(0,Math.min(src.width-W,cx-W/2));
    const out=document.createElement("canvas");
    out.width=Math.round(Math.max(W,360)); out.height=Math.round(out.width/ASPECT);
    const g=out.getContext("2d"); g.imageSmoothingQuality="high";
    g.drawImage(src,x,cut-H,W,H,0,0,out.width,out.height);
    return out;
  }catch(e){return null;}
}

/* ---------- Écran thèmes ---------- */
function buildThemes(){
  const g=$("themeGrid"); g.innerHTML="";
  const mk=(label,icon,count,cls,theme)=>{
    const b=document.createElement("button"); b.className="theme "+cls;
    b.innerHTML=`<span class="ic">${icon}</span>${label}<small>${count} personnages</small>`;
    b.onclick=()=>startGame(theme); g.appendChild(b);};
  mk("TOUS","🎲",PEOPLE.length,"all",null);
  THEMES.forEach(([t,ic])=>mk(t,ic,PEOPLE.filter(p=>p[0]===t).length,"",t));
}

/* ---------- Jeu ---------- */
const card=$("card");
const who=NuageGames.who([document.querySelector("[data-who]")]);
let session=null,player="";
let deck=[],idx=0,shown=0,score=0,played=0,answered=false,cur=null,gid=0,themeName=null;
const cache=new Map();
const prepare=p=>{if(!cache.has(p.name)) cache.set(p.name,makeCrop(p)); return cache.get(p.name);};
function updateScore(){$("score").textContent=score;$("played").textContent=played;}

async function startGame(theme){
  const my=++gid; themeName=theme; session=NuageGames.session("cheveux"); player=who.name(); score=0;played=0;shown=0;idx=0;updateScore();
  show("game"); card.innerHTML=`<div class="loading">Chargement des photos et du détecteur de visage…</div>`;
  try{ await Promise.all([ensurePeople(),ensureDetector()]); }
  catch(e){ if(my===gid) card.innerHTML=`<div class="err">Impossible de charger les photos ou le détecteur.<br>Vérifie ta connexion Internet puis réessaie.<br><small>${e.message}</small></div>`; return; }
  if(my!==gid) return;
  deck=shuffle(theme?ALL.filter(p=>p.cat===theme):ALL);
  nextRound(my);
}
async function nextRound(my){
  while(idx<deck.length){
    card.innerHTML=`<div class="loading">Préparation de la photo…</div>`;
    for(let k=1;k<=2;k++) if(deck[idx+k]) prepare(deck[idx+k]);   // préchargement
    const p=deck[idx], crop=await prepare(p);
    if(my!==gid) return;
    if(!crop){idx++;continue;}                                      // visage introuvable : on passe
    shown++; renderRound(p,crop); return;
  }
  card.innerHTML=`<div class="end"><h2>🎉 Partie terminée !</h2><p>Score final : <b>${score}</b> / ${played}</p>
    <div class="row" style="justify-content:center"><button class="primary" id="again">Rejouer</button><button id="chg">Changer de thème</button></div></div>`;
  $("again").onclick=()=>startGame(themeName); $("chg").onclick=()=>{gid++;show("themes");};
}
function renderRound(p,crop){
  cur=p; answered=false;
  card.innerHTML=`
    <div class="meta"><span>Personnage ${shown}</span><span class="tag">Indice : ${p.cat}</span></div>
    <div class="frame" id="frame"></div>
    <div class="row"><span class="spacer"></span><button id="host">👁️ Voir la réponse (animateur)</button></div>
    <div class="host" id="hostBox"><span>Réponse animateur</span><b>${p.name}</b></div>
    <form class="row" id="form" autocomplete="off">
      <input type="text" id="ans" placeholder="Qui est-ce ?">
      <button class="primary" id="valid" type="submit">Valider</button>
    </form>
    <div class="result" id="res"></div>
    <div class="row"><span class="spacer"></span><button class="primary" id="next">Suivant ➡️</button></div>`;
  $("frame").appendChild(crop);
  $("host").onclick=e=>{
    const on=$("hostBox").classList.toggle("show");
    e.target.textContent=on?"🙈 Cacher la réponse":"👁️ Voir la réponse (animateur)";
  };
  $("form").onsubmit=e=>{e.preventDefault();submit();};
  $("next").onclick=()=>{idx++;nextRound(gid);};
  $("ans").focus();
}
function submit(){
  if(answered) return;
  const input=$("ans"); if(!input.value.trim()) return;
  answered=true; played++;
  const ok=isCorrect(input.value,cur); if(ok) score++;
  session.add(player,{[ok?"ok":"ko"]:1,[(ok?"ok@":"ko@")+cur.cat]:1});
  updateScore();
  const res=$("res");
  res.className="result "+(ok?"ok":"ko");
  res.innerHTML=(ok?"✅ OK":"❌ KO")+`<small>${ok?"Bravo, c'était bien":"C'était"} <b>${cur.name}</b></small>`;
  input.disabled=true; $("valid").disabled=true;
  const f=$("frame"); f.classList.add("full");               // la photo complète n'apparaît qu'après la réponse
  f.innerHTML=`<img alt="${cur.name}" src="${cur.img}">`;
  $("next").focus();
}

/* ---------- Navigation ---------- */
$("play").onclick=()=>{
  stopHair(); show("themes");
  ensurePeople().catch(()=>{}); ensureDetector().catch(()=>{});   // préchauffage en arrière-plan
};
$("backHome").onclick=()=>{show("home");startHair();};
$("backThemes").onclick=()=>{gid++;show("themes");};
buildThemes(); startHair();
}, 'items');
