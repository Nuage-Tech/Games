/* Haircut : logique du jeu. Les personnages viennent de data/cheveux.json (schéma people@1) et leurs photos,
   choisies pour la coiffure et déjà recadrées, de assets/cheveux/ (sources et licences dans le JSON). */
NuageGames.panel({rules:{
    but:"Deviner qui se cache derrière la coupe de cheveux.",
    pas:[
      ["","Des photos de personnes célèbres apparaissent avec le visage masqué."],
      ["","Devine qui c’est, puis saisis le nom."]
    ],
    plus:[
      ["Les photos","Elles viennent de Wikimedia Commons ; leurs auteurs sont crédités après chaque réponse et en bas de la page des thèmes."]
    ]
  }});
NuageGames.boot('data/cheveux.json', function (D) {
const PEOPLE = D.items;
/* [catégorie, icône] */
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
function show(name){document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("on",s.id===name));$("mark").classList.toggle("hide",name!=="game");}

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
  b.classList.remove("pop");f.classList.remove("pop");void f.getBoundingClientRect();b.classList.add("pop");f.classList.add("pop");
  $("styleName").textContent=name;
}
function startHair(){stopHair();nextHair();hairTimer=setInterval(()=>document.hidden||nextHair(),850);}
function stopHair(){clearInterval(hairTimer);hairTimer=null;}

/* ---------- Photos et crédits ---------- */
const esc=NuageGames.esc;
function loadImg(src){
  return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error(src));i.src=src;});
}
/* Mention demandée par les licences Creative Commons : auteur, licence, source, modification. */
function creditHtml(p){
  const c=p.credit, lic=c.licenseUrl?`<a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener">${esc(c.license)}</a>`:esc(c.license);
  return `Photo : ${esc(c.author)}, ${lic}, via <a href="${esc(c.source)}" target="_blank" rel="noopener">Wikimedia Commons</a> (recadrée)`;
}

/* ---------- Écran thèmes ---------- */
function buildThemes(){
  const g=$("themeGrid"); g.innerHTML="";
  const mk=(label,icon,count,cls,theme)=>{
    const b=document.createElement("button"); b.className="theme "+cls;
    b.innerHTML=`<span class="lab"><span class="ic">${NuageGames.icon(icon)}</span>${label}<small>${count} personnages</small></span>`;
    b.onclick=()=>startGame(theme); g.appendChild(b);};
  mk("Tous les thèmes","🎲",PEOPLE.length,"all",null);
  THEMES.forEach(([t,ic])=>mk(t,ic,PEOPLE.filter(p=>p.category===t).length,"",t));
  // Liste longue et rarement lue : écrite à la première ouverture
  $("credits").parentNode.addEventListener("toggle",()=>{$("credits").innerHTML=PEOPLE.map(p=>`<li><b>${esc(p.name)}</b> : ${creditHtml(p)}</li>`).join("")},{once:true});
}

/* Pluie de mèches de cheveux colorées */
const locks=()=>NuageGames.confetti(["#c2256b","#1fa89c","#ffc400","#7a4a2a","#8b5cf6","#ff5d8f"],46,
  c=>`<svg viewBox="0 0 22 46" width="22" height="46"><path d="M11 2C-3 12 21 19 9 29q-6 6 3 14" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M9 6C1 13 20 19 8 29" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/></svg>`);

/* ---------- Jeu ---------- */
const card=$("card");
const who=NuageGames.who([document.querySelector("[data-who]")]);
let session=null,player="";
let deck=[],idx=0,shown=0,score=0,played=0,answered=false,cur=null,gid=0,themeName=null;
const cache=new Map();
const prepare=p=>{if(!cache.has(p.id)){const l=loadImg(p.image); l.catch(()=>cache.delete(p.id)); cache.set(p.id,l);} return cache.get(p.id);};
function updateScore(){$("score").textContent=score;$("played").textContent=played;}

function startGame(theme){
  const my=++gid; themeName=theme; session=NuageGames.session("cheveux"); player=who.name(); score=0;played=0;shown=0;idx=0;updateScore();
  show("game");
  deck=NuageGames.shuffle(PEOPLE.filter(p=>!theme||p.category===theme));
  nextRound(my);
}
async function nextRound(my){
  if(idx<deck.length){
    $("tag").textContent="";card.innerHTML=`<div class="mirror"><div class="frame loading">Préparation de la photo…</div></div>`;
    for(let k=1;k<=2;k++) if(deck[idx+k]) prepare(deck[idx+k]).catch(()=>{});   // préchargement
    const p=deck[idx]; let crop;
    try{ crop=await prepare(p); }
    catch(e){
      if(my!==gid) return;
      card.innerHTML=`<div class="err">Impossible de charger la photo.<br>Vérifie ta connexion puis réessaie.</div>
        <div class="actions"><button class="big-btn" id="retry">Réessayer</button></div>`;
      $("retry").onclick=()=>nextRound(my); return;
    }
    if(my!==gid) return;
    shown++; renderRound(p,crop); return;
  }
  card.innerHTML=`<div class="end fill"><h2>Partie terminée !</h2><b>${score}/${played}</b><p>coiffures reconnues</p></div>
    <div class="actions duo"><button class="big-btn" id="again">Rejouer</button><button class="alt" id="chg">Changer de thème</button></div>`;
  if(score)locks();$("tag").textContent="";
  $("again").onclick=()=>startGame(themeName); $("chg").onclick=()=>{gid++;show("themes");};
}
function renderRound(p,crop){
  cur=p; answered=false;
  $("tag").textContent=`N° ${shown}, indice : ${p.category}`;
  card.innerHTML=`
    <div class="mirror"><div class="frame" id="frame"></div></div>
    <p class="credit" id="credit"></p>
    <form id="form" autocomplete="off">
      <input type="text" id="ans" placeholder="Qui est-ce ?" aria-label="Qui est-ce ?">
      <button id="valid" type="submit">Valider</button>
    </form>
    <div class="hostrow"><button class="pill" id="host">Voir la réponse (animateur)</button><b id="hostBox" class="hide">${p.name}</b></div>
    <div class="result hide" id="res" role="status"></div>
    <div class="actions"><button class="alt" id="next">Passer</button></div>`;
  crop.alt="Coiffure à reconnaître"; $("frame").appendChild(crop);
  $("host").onclick=e=>{
    const on=!$("hostBox").classList.toggle("hide");
    e.target.textContent=on?"Cacher la réponse":"Voir la réponse (animateur)";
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
  session.add(player,{[ok?"ok":"ko"]:1,[(ok?"ok@":"ko@")+cur.category]:1});
  updateScore();
  const res=$("res");
  res.className="result "+(ok?"ok":"ko");
  res.innerHTML=`<span>${ok?"✓ Bien coiffé !":"✕ Raté, c’était"}</span><b>${cur.name}</b>`;NuageGames.tap(ok?20:[40,40,40]);
  $("form").classList.add("hide");$("host").parentNode.classList.add("hide");$("next").className="big-btn";$("next").textContent="Suivant";
  if(ok)locks();
  input.disabled=true; $("valid").disabled=true;
  const f=$("frame"); f.classList.add("full");               // la photo complète n'apparaît qu'après la réponse
  f.innerHTML=`<img alt="${cur.name}" src="${cur.photo}">`;
  $("credit").innerHTML=creditHtml(cur);
  $("next").focus();
}

/* ---------- Navigation ---------- */
$("play").onclick=()=>{stopHair(); show("themes");};
$("backHome").onclick=()=>{show("home");startHair();};
$("backThemes").onclick=()=>{gid++;show("themes");};
buildThemes(); startHair();
}, 'items');
