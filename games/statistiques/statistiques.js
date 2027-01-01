/* Page « Joueurs et statistiques ». Lit ng.players et ng.log (voir shared/js/common.js) ; seules les parties d'un joueur qui a un code joueur sont envoyées (shared/js/codes.js). */
const $=id=>document.getElementById(id);
const NG=NuageGames,esc=NG.esc;
const nb=(v,d)=>v.toLocaleString("fr-FR",{maximumFractionDigits:d||0});
const pl=(n,w)=>nb(n)+" "+w+(n>1?"s":"");
const pct=(a,b)=>b?nb(a/b*100)+" %":"–";
const same=(a,b)=>a.toLowerCase()===b.toLowerCase();

/* Mesures affichées pour chaque jeu : [intitulé, calcul]. m = mesures additionnées, n = nombre de parties.
   La première colonne classe les joueurs ; rev : le plus petit est le meilleur. */
const per=(k,q)=>m=>m[q]?(m[k]||0)/m[q]:null;
const rate=m=>(m.ok||0)+(m.ko||0)?(m.ok||0)/((m.ok||0)+(m.ko||0)):null;
const P100=v=>v===null?"–":nb(v*100)+" %",N0=v=>v===null?"–":nb(v),N1=v=>v===null?"–":nb(v,1);
const wins=["Victoires",m=>m.v||0,(v,m)=>m.d?`${nb(v)} sur ${nb(m.d)}`:"–"];
const GAMES={
  quiz:{name:"Le Grand Défi",icon:"🧠",cols:[wins,["Bonnes réponses",rate,P100],["Points",m=>m.pts||0,N0],["Plus haut niveau réussi",m=>m["^niveau"]||0,N0]]},
  frise:{name:"La Frise express",icon:"📜",cols:[["Réussite",rate,P100],["Bien placées",m=>m.ok||0,N0],["Erreurs",m=>m.ko||0,N0],wins,["Revanches gagnées",m=>m.rg||0,(v,m)=>m.rv?`${nb(v)} sur ${nb(m.rv)}`:"–"],["Meilleure série No Limit",m=>m["^serie"]||0,(v)=>v?nb(v):"–"]]},
  alouche:{name:"À la louche",icon:"🥄",cols:[wins,["Points",m=>m.pts||0,N0],["Écart moyen",per("ecart","q"),v=>v===null?"–":nb(v,1)+" %"],["Réponses exactes",m=>m.pile||0,N0]]},
  dansordre:{name:"Dans l'ordre",icon:"🔢",cols:[["Bien placés",per("pts","sur"),P100],wins,["Classements parfaits",m=>m.parfait||0,N0],["Manches",m=>m.m||0,N0]]},
  intrus:{name:"L'Intrus",icon:"🕵️",cols:[wins,["Fois intrus",m=>m.intrus||0,N0],["Bluffs réussis",per("bluff","intrus"),P100]]},
  bombe:{name:"La Bombe",icon:"💣",rev:true,cols:[["Explosions par manche",per("boum","m"),P100],["Explosions",m=>m.boum||0,N0],["Manches",m=>m.m||0,N0]]},
  quidenous:{name:"Qui de nous ?",icon:"👑",cols:[["Fois élu",m=>m.elu||0,N0],["Voix reçues",m=>m.voix||0,N0],["Affirmations",m=>m.m||0,N0]]},
  "10secondes":{name:"10 secondes chrono",icon:"⏱️",cols:[["Réussite",rate,P100],["Record cité",m=>m["^record"]||0,N0],["Moyenne citée",per("cites","m"),N1],["Essais",m=>m.m||0,N0]]},
  plusoumoins:{name:"Plus ou moins ?",icon:"📈",cols:[["Meilleure série",m=>m["^record"]||0,N0],["Série moyenne",per("ok","m"),N1],["Essais",m=>m.m||0,N0]]},
  lelien:{name:"Le lien",icon:"🔗",cols:[["Points",m=>m.pts||0,N0],["Liens trouvés",m=>m.ok||0,N0],["Dès le premier indice",m=>m.eclair||0,N0]]},
  motinterdit:{name:"Mot interdit",icon:"🚫",cols:[["Mots par tour",per("mots","m"),N1],["Record en un tour",m=>m["^record"]||0,N0],["Mots devinés",m=>m.mots||0,N0],["Tours",m=>m.m||0,N0],["Victoires en équipe",m=>m.v||0,(v,m)=>m.d?`${nb(v)} sur ${nb(m.d)}`:"–"]]},
  personnagemystere:{name:"Personnage mystère",icon:"🎭",cols:[["Trouvés par tour",per("mots","m"),N1],["Record en un tour",m=>m["^record"]||0,N0],["Personnages trouvés",m=>m.mots||0,N0],["Tours",m=>m.m||0,N0]]},
  cheveux:{name:"Haircut",icon:"💇",cols:[["Réussite",rate,P100],["Trouvés",m=>m.ok||0,N0],["Ratés",m=>m.ko||0,N0]]},
  pref:{name:"Cruel dilemme",icon:"⚖️",cols:[["Choix faits",m=>m.m||0,N0]]},
  duel:{name:"Duel éclair",icon:"🤺",cols:[wins,["Épreuves gagnées",m=>m.epreuves||0,N0]]},
  bonbon:{name:"Le Bonbon piégé",icon:"🍬",cols:[wins,["Manches gagnées",m=>m.pts||0,N0],["Bonbons croqués",m=>m.bonbons||0,N0],["Pièges mordus",m=>m.pieges||0,N0]]},
  doigts:{name:"Doigts emmêlés",icon:"🖐️",cols:[wins,["Manches gagnées",m=>m.pts||0,N0],["Record en duel",m=>m["^tenu"]||0,v=>v?nb(v,1)+" s":"–"],["Record ensemble",m=>m["^duo"]||0,v=>v?nb(v,1)+" s":"–"]]},
  gobenuages:{name:"Matriochka",icon:"🪆",cols:[wins,["Poupées recouvertes",m=>m.gobes||0,N0],["Coups joués",m=>m.coups||0,N0]]},
  brasdefer:{name:"Bras de fer",icon:"💪",cols:[wins,["Tours gagnés",m=>m.tours||0,N0],["Énergie dépensée",m=>m.energie||0,v=>nb(v)+" kg"]]},
  longueur:{name:"Même longueur d'onde",icon:"📻",cols:[["Points par indice",per("capte","indices"),N1],["Indices donnés",m=>m.indices||0,N0],["En plein dans la cible",m=>m.pile||0,N0],["Victoires en équipe",m=>m.v||0,(v,m)=>m.d?`${nb(v)} sur ${nb(m.d)}`:"–"]]},
  baratin:{name:"Mytho Dico",icon:"📖",cols:[wins,["Points",m=>m.pts||0,N0],["Vraies définitions trouvées",per("trouve","votes"),P100],["Joueurs piégés",m=>m.pieges||0,N0]]},
  silence:{name:"Silence radio",icon:"🤫",cols:[["Parties réussies",m=>m.gagne||0,(v,m)=>m.m?`${nb(v)} sur ${nb(m.m)}`:"–"],["Meilleur niveau",m=>m["^niveau"]||0,N0],["Trop pressé",per("presse","poses"),P100]]},
  palet:{name:"Palet givré",icon:"🏒",cols:[wins,["Buts marqués",m=>m.pts||0,N0],["Buts encaissés",m=>m.encaisse||0,N0]]},
  orage:{name:"Ne réveille pas le dragon",icon:"🐉",cols:[wins,["Meilleure manche",m=>m["^manche"]||0,N0],["Manches grillées",per("foudre","m"),P100],["Sacs pleins",m=>m.arc||0,N0]]},
  galopade:{name:"La Grande Galopade",icon:"🏇",cols:[wins,["Points",m=>m.pts||0,N0],["Paris exacts",per("gagnes","paris"),P100],["Vainqueurs trouvés",m=>m.flair||0,N0]]},
  menteurs:{name:"Les Dés menteurs",icon:"🎲",cols:[wins,["Accusations justes",per("juste","accuse"),P100],["Mensonges démasqués",m=>m.juste||0,N0],["Pris à mentir",m=>m.pris||0,N0],["Pile-poil réussis",per("poil","pile"),P100]]},
  nuit:{name:"La Nuit la plus courte",icon:"🌙",cols:[wins,["Fois loup",m=>m.loup||0,N0],["Victoires en loup",per("vloup","loup"),P100],["Votes contre un loup",per("juste","votes"),P100]]},
  equipage:{name:"L'Équipage",icon:"🎈",cols:[["Arrivées à bon port",m=>m.ports||0,(v,m)=>m.vols?`${nb(v)} sur ${nb(m.vols)}`:"–"],["Consignes transmises",m=>m.lues||0,N0],["Consignes exécutées",m=>m.faites||0,N0],["Accusations justes",per("juste","accuse"),P100],["Victoires en saboteur",per("vsab","sab"),P100]]},
  enquete:{name:"L'Enquête",icon:"🔎",cols:[wins,["Points",m=>m.pts||0,N0],["Voleurs trouvés",per("juste","accuse"),P100],["Secrets bien gardés",per("garde","accuse"),P100],["Vols réussis",per("vvol","voleur"),P100]]},
  marche:{name:"Le Grand Marché",icon:"💶",cols:[wins,["Fortune moyenne",per("pts","parties"),N0],["Plus grosse fortune",m=>m["^max"]||0,N0],["Objectifs réussis",per("obj","objs"),P100]]},
  casse:{name:"Le Casse",icon:"🔦",cols:[["Meilleur butin",m=>m["^butin"]||0,v=>v?nb(v)+" 000 €":"–"],["Coffres ouverts",m=>m.coffres||0,N0],["Nuits réussies",m=>m.sorties||0,(v,m)=>m.nuits?`${nb(v)} sur ${nb(m.nuits)}`:"–"]]},
  bal:{name:"Bal masqué",icon:"🎭",cols:[wins,["Duels réussis",per("touches","duels"),P100],["Gestes contrés",m=>m.contres||0,N0],["Masques brisés",m=>m.brises||0,N0],["Victoires en solitaire",per("vseul","seul"),P100]]},
  nuages:{name:"La Guerre des toits",icon:"🐈",cols:[wins,["Sardines par partie",per("eclairs","d"),N1],["Toits pris",m=>m.pris||0,N0],["Soutiens aux autres",m=>m.aide||0,N0]]},
  quizeclair:{name:"Le Quiz éclair",icon:"💥",cols:[wins,["Bonnes réponses",rate,P100],["Points",m=>m.pts||0,N0],["Doubles réussis",per("dok","dbl"),P100],["Sabotages",m=>m.sab||0,N0]]},
  quatrequarts:{name:"Quatre-quarts",icon:"🍰",cols:[["Points par gâteau",per("pts","gateaux"),N1],["Du premier coup",m=>m.parfaits||0,(v,m)=>m.gateaux?`${nb(v)} sur ${nb(m.gateaux)}`:"–"],["Meilleure partie",m=>m["^part"]||0,v=>v?nb(v)+" %":"–"]]},
  motsenlair:{name:"Mots en l’air",icon:"👕",cols:[wins,["Points",m=>m.pts||0,N0],["Pinces par réponse",per("pinces","rep"),N1],["Mots placés",m=>m.mots||0,N0]]},
  bruitatouille:{name:"Bruitatouille",icon:"🍲",cols:[wins,["Ressemblance moyenne",per("note","prises"),v=>nb(v,1)+" sur 5"],["Meilleure imitation",m=>m["^sim"]||0,v=>v?nb(v)+" %":"–"],["Votes « la plus drôle »",m=>m.droles||0,N0],["Voix reconnues",per("devine","essais"),P100]]},
  echo:{name:"Un seul écho",icon:"📣",cols:[["Meilleur trésor",m=>m["^cristaux"]||0,v=>v?nb(v)+" cristaux":"–"],["Mots trouvés en explorateur",rate,P100],["Indices restés uniques",per("seuls","ind"),P100],["Parties",m=>m.m||0,N0]]},
  allumeciel:{name:"Allume-ciel",icon:"✨",cols:[["Ciels allumés",m=>m.ciels||0,(v,m)=>m.m?`${nb(v)} sur ${nb(m.m)}`:"–"],["Étoiles allumées",m=>m.etoiles||0,N0],["Indices donnés",m=>m.indices||0,N0],["Étoiles éteintes",m=>m.eteintes||0,N0]]},
  coupecircuit:{name:"Pare-feu",icon:"🛡️",cols:[wins,["Victoires en hacker",per("vtech","tech"),P100],["Victoires en taupe",per("vsab","sab"),P100],["Votes pour un fragment",per("frag","votes"),P100],["Faux rapports",m=>m.mens||0,N0]]},
  mousses:{name:"Les Mousses de l'espace",icon:"🫧",cols:[["Missions réussies",m=>m.sauves||0,(v,m)=>m.m?`${nb(v)} sur ${nb(m.m)}`:"–"],["Mousses ramenées par partie",per("ramenees","m"),N1],["Parts cuisinées",m=>m.parts||0,N0]]},
  mallette:{name:"La Mallette",icon:"💼",cols:[wins,["Mallettes livrées",m=>m.livraisons||0,N0],["Mallettes prises",m=>m.prises||0,N0],["Fouilles réussies",per("prises","fouilles"),P100]]},
  sorciers:{name:"Les Sorciers rivaux",icon:"🧙",cols:[wins,["Pierres brisées par partie",per("pierres","m"),N1],["Sorts arrêtés",m=>m.boucliers||0,N0],["Sorts renvoyés",m=>m.renvois||0,N0]]},
  abordage:{name:"Abordage !",icon:"⚓",cols:[wins,["Boulets au but",per("touches","tirs"),P100],["Brèches bouchées",m=>m.breches||0,N0],["Abordages gagnés",m=>m.abordages||0,N0]]},
  monstres:{name:"Monstres en ville",icon:"👹",cols:[wins,["Bâtiments détruits par partie",per("immeubles","m"),N1],["Immeubles lancés",m=>m.lancers||0,N0],["Coups portés",m=>m.coups||0,N0]]},
  telephone:{name:"Téléphone dessiné",icon:"✏️",cols:[["Dessins",m=>m.dessins||0,N0],["Devinettes",m=>m.devinettes||0,N0]]},
  pareil:{name:"Pareil !",icon:"🧦",cols:[wins,["Points",m=>m.pts||0,N0],["Paires parfaites",m=>m.paires||0,N0],["Seul de son avis",per("seul","m"),P100]]}
};

let LOG=[],tab="players",who=null,game=null,edit=null;  /* edit : {n, mode:"rename"|"delete"} ou {mode:"wipe"} */
function load(){LOG=NG.store.get("log",[]).filter(e=>GAMES[e.g]&&e.p)}
const names=()=>NG.roster().map(p=>p.n).sort((a,b)=>a.localeCompare(b,"fr"));
const entries=(n,g)=>LOG.filter(e=>(!n||e.p[n])&&(!g||e.g===g));
const sum=(n,list)=>list.reduce((a,e)=>NG.tally(a,e.p[n]),{});
const most=list=>{const c={};list.forEach(e=>c[e.g]=(c[e.g]||0)+1);return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]};
const when=t=>new Date(t).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const title=g=>`${NG.icon(GAMES[g].icon)} ${esc(GAMES[g].name)}`;
const figs=l=>`<dl class="figs">${l.map(([t,v,txt])=>`<div><dt>${esc(t)}</dt><dd${txt?' class="txt"':''}>${esc(v)}</dd></div>`).join("")}</dl>`;
const picker=(list,cur,label)=>`<div class="pick" role="group" aria-label="${label}">${list.map(([k,t])=>`<button type="button" data-pick="${esc(k)}" aria-pressed="${k===cur}">${t}</button>`).join("")}</div>`;
const nothing=t=>`<div class="empty"><svg viewBox="0 0 200 120" aria-hidden="true"><path d="M52 104a30 30 0 01-3-60 40 40 0 0176-8 32 32 0 0123 68z" fill="#fff" stroke="#2b2bd6" stroke-width="6"/><circle cx="84" cy="66" r="6" fill="#1b1b3a"/><circle cx="118" cy="66" r="6" fill="#1b1b3a"/><path d="M90 84q11-8 22 0" stroke="#1b1b3a" stroke-width="5" fill="none" stroke-linecap="round"/></svg><p>${t}</p><p><a href="index.html">Choisir un jeu</a></p></div>`;

/* Réussite par thème (mesures « ok@Thème » et « ko@Thème ») */
function themes(m){
  const t={};
  Object.keys(m).forEach(k=>{const x=/^(ok|ko)@(.+)$/.exec(k);if(x){t[x[2]]=t[x[2]]||{ok:0,ko:0};t[x[2]][x[1]]+=m[k]}});
  return Object.keys(t).map(k=>({k,ok:t[k].ok,n:t[k].ok+t[k].ko})).sort((a,b)=>b.ok/b.n-a.ok/a.n||b.n-a.n);
}
const bars=l=>`<div class="bars">${l.map(t=>`<span>${esc(t.k)}</span><span class="tr" title="${esc(t.k)} : ${t.ok} sur ${t.n}"><i style="width:${t.ok/t.n*100}%"></i></span><span class="vl">${pct(t.ok,t.n)} <span class="mute">(${t.ok}/${t.n})</span></span>`).join("")}</div>`;

/* Victoires consécutives, dans les parties disputées à plusieurs (une manche de L'Intrus n'est pas une partie entière) */
function streaks(n){
  let run=0,best=0;
  LOG.filter(e=>e.p[n]&&e.p[n].d===1&&e.g!=="intrus").sort((a,b)=>a.t-b.t).forEach(e=>{run=e.p[n].v?run+1:0;best=Math.max(best,run)});
  return {run,best};
}
/* Face-à-face : qui a gagné quand les deux joueurs étaient dans la même partie */
function duels(n){
  const o={};
  LOG.forEach(e=>{
    if(!e.p[n]||e.p[n].d!==1||e.g==="intrus")return;
    Object.keys(e.p).forEach(x=>{if(x===n)return;const d=o[x]=o[x]||{x,n:0,me:0,him:0};d.n++;d.me+=e.p[n].v||0;d.him+=e.p[x].v||0});
  });
  return Object.values(o).sort((a,b)=>b.n-a.n);
}

/* Trois records en tête : les trois premiers de cette liste qui ont une valeur. À égalité, tous les noms sont cités. */
function records(list){
  const per=(g,k)=>n=>sum(n,entries(n,g))[k]||0;
  const all=[["🏆","Plus de victoires",n=>sum(n,entries(n)).v||0,"victoire"],
    ["👑","Plus longue série de victoires",n=>streaks(n).best,"victoire",2],
    ["📈","Meilleure série à Plus ou moins ?",per("plusoumoins","^record"),"point"],
    ["🚫","Record à Mot interdit",per("motinterdit","^record"),"mot"],
    ["🎭","Record à Personnage mystère",per("personnagemystere","^record"),"nom"],
    ["⏱️","Record à 10 secondes chrono",per("10secondes","^record"),"réponse"],
    ["🎲","Plus de parties jouées",n=>entries(n).length,"partie"]];
  const top=all.map(([ic,t,f,u,min])=>{const v=list.map(n=>[n,f(n)]),m=Math.max(0,...v.map(x=>x[1]));return m>=(min||1)?{ic,t,m,u,who:v.filter(x=>x[1]===m).map(x=>x[0])}:null}).filter(Boolean).slice(0,3);
  return top.length?`<h2>Records</h2><div class="trophies">${top.map(r=>`<div class="trophy"><span class="cup">${NG.icon(r.ic)}</span><p>${esc(r.t)}</p>${r.who.length<4?`<div class="faces">${r.who.map(NG.avatar).join("")}</div>`:""}<b>${r.who.length<4?r.who.map(esc).join(", "):r.who.length+" ex æquo"}</b><span>${pl(r.m,r.u)}</span></div>`).join("")}</div>`:"";
}

/* ---------- Code joueur : retrouver ses statistiques sur un autre téléphone ---------- */
const CODES=NG.codes;
let code={};      /* { step:"saisie"|"meme", busy, msg, bad, found:{code,pseudo,face,n}, typed } */
const WHY={inconnu:"Ce code n’existe pas. Vérifie chaque lettre.",trop:"Trop d’essais d’ici. Réessaie dans une heure.",reseau:"Impossible de joindre le serveur. Vérifie ta connexion à Internet.",panne:"Le serveur ne répond pas bien. Réessaie dans un instant."};
function codePanel(n){
  const c=n&&CODES.of(n),off=code.busy?" disabled":"",msg=`<p class="cmsg${code.bad?" bad":""}" role="status">${esc(code.msg||"")}</p>`;
  if(code.step==="meme")return `<div class="codebox"><h3>C’est la même personne ?</h3><p>${esc(code.found.pseudo)} existe déjà sur ce téléphone. Réunir ses parties avec les ${nb(code.found.n)} du code ?</p><button type="button" data-do="code-reunir"${off}>Oui, réunir</button><button type="button" class="soft" data-do="code-separer"${off}>Non, c’est quelqu’un d’autre</button>${msg}</div>`;
  if(code.step==="saisie")return `<form class="codebox" data-code><h3>Retrouver mes statistiques</h3><label for="code">Le code affiché sur ton autre téléphone</label><input id="code" maxlength="20" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX" value="${esc(code.typed||"")}"><button${off}>${code.busy?"Recherche…":"Retrouver"}</button><button type="button" class="soft" data-do="code-non">Annuler</button>${msg}</form>`;
  if(c)return `<div class="codebox"><h3>Le code de ${esc(n)}</h3><p>Garde-le : il remplace le mot de passe. Qui l’a peut voir et modifier ces statistiques.</p><p class="lecode">${CODES.lisible(c.code)}</p><button type="button" data-do="code-partage">Partager ou copier</button>
    <label class="sw"><span>Envoyer ses parties après chaque jeu</span><input type="checkbox" data-auto ${c.auto?"checked":""}></label>
    <p class="mute">Si ce code n’est plus sur aucun téléphone, personne ne pourra le retrouver. <a class="lien" href="donnees.html">Tes données</a></p>${msg}</div>`;
  return `<div class="codebox"><h3>${n?`Retrouver ${esc(n)} partout`:"Tu as un code joueur ?"}</h3><p>${n?"Pour l’instant, ces statistiques n’existent que sur ce téléphone. Avec un code joueur, tu les retrouves sur un autre. Sans e-mail ni mot de passe.":"Retrouve ici les statistiques de ton autre téléphone."}</p>${
    n?`<button type="button" data-do="code-creer"${off}>${code.busy?"Création…":"Créer un code joueur"}</button>`:""}<button type="button" class="soft" data-do="code-saisie">J’ai déjà un code</button><p class="mute"><a class="lien" href="donnees.html">Ce qui est gardé, et comment l’effacer</a></p>${msg}</div>`;
}
const codeMsg=(msg,bad)=>{code.busy=false;code.msg=msg;code.bad=!!bad;render()};
function codeLink(n,c){
  code.busy=true;render();
  CODES.adopter(n,c.code,c.face).then(why=>{tab="players";who=NG.roster().find(p=>same(p.n,n)).n;code={};load();if(why)codeMsg(WHY[why],1);else codeMsg(`C’est fait : ${who} est de retour, avec ${pl(entries(who).length,"partie")}.`)});
}
function codeFind(v){
  if(code.busy)return;
  const raw=v.toUpperCase().replace(/[\s-]/g,"");code.typed=v;
  if(raw.length!==12)return codeMsg("Le code a 12 signes.",1);
  const deja=CODES.noms().find(n=>CODES.of(n).code===raw);
  if(deja){who=deja;code={};return codeMsg("Ce code est déjà sur ce téléphone.")}
  code.busy=true;code.msg="";render();
  CODES.lire(raw).then(r=>{
    if(r.error)return codeMsg(WHY[r.error],1);
    if(!CODES.okNom(r.pseudo))return codeMsg(WHY.panne,1);
    r.code=raw;const local=names().find(n=>same(n,r.pseudo));
    if(local&&!CODES.of(local)&&entries(local).length){code={step:"meme",found:r};return render()}
    codeLink(local&&CODES.of(local)?autre(r.pseudo):r.pseudo,r);
  });
}
/* Prénom libre pour un homonyme : « Léa 2 » */
function autre(n){let k=2,x;do{x=n.slice(0,15-String(k).length)+" "+k;k++}while(names().some(y=>same(x,y)));return x}
function codeDo(a){
  if(a==="saisie"){code={step:"saisie"};render();$("code").focus()}
  else if(a==="non"){code={};render()}
  else if(a==="creer"){code={busy:true};render();CODES.creer(who).then(why=>codeMsg(why?WHY[why]:"Code créé. Note-le ou partage-le avec ton autre téléphone.",why))}
  else if(a==="reunir")codeLink(code.found.pseudo,code.found);
  else if(a==="separer")codeLink(autre(code.found.pseudo),code.found);
  else if(a==="partage"){
    const t=CODES.lisible(CODES.of(who).code),copy=()=>navigator.clipboard?navigator.clipboard.writeText(t).then(()=>codeMsg("Code copié."),()=>codeMsg("Copie impossible : note-le.",1)):codeMsg("Copie impossible : note-le.",1);
    if(navigator.share)navigator.share({text:`Mon code joueur Nuage Games : ${t}`}).catch(e=>{if(e.name!=="AbortError")copy()});else copy();
  }
}

const VIEWS={
  players(){
    const list=names();
    if(!list.length)return nothing("Aucun joueur enregistré pour l’instant. Ajoute des prénoms dans un jeu : ils seront proposés dans tous les autres.")+codePanel("");
    if(!list.includes(who))who=NG.roster()[0].n;
    const mine=entries(who),all=sum(who,mine);
    let h=records(list)+picker(list.map(n=>[n,NG.avatar(n)+esc(n)]),who,"Joueur")+`<h2 class="big">${NG.avatar(who)}${esc(who)}</h2>`;
    if(!mine.length)return h+`<p class="mute">Aucune partie enregistrée pour ce joueur.</p>`+codePanel(who);
    const s=streaks(who);
    h+=figs([["Parties",nb(mine.length)],["Victoires",nb(all.v||0)],["Taux de victoire",pct(all.v||0,all.d)],["Série en cours",nb(s.run)],["Meilleure série",nb(s.best)],["Jeu le plus joué",GAMES[most(mine)].name,1]])+codePanel(who);
    const t=themes(all).filter(x=>x.n>=3);
    if(t.length)h+=`<h3>Réussite par thème</h3>${bars(t)}<p class="mute" style="margin-top:8px">Tous jeux confondus, à partir de 3 réponses.</p>`;
    const d=duels(who);
    if(d.length)h+=`<h3>Face-à-face</h3><div class="scroll"><table><thead><tr><th>Contre</th><th>Parties</th><th>${esc(who)} gagne</th><th>L’autre gagne</th></tr></thead><tbody>${d.map(x=>`<tr><td>${NG.avatar(x.x)}${esc(x.x)}</td><td>${x.n}</td><td>${x.me}</td><td>${x.him}</td></tr>`).join("")}</tbody></table></div>`;
    h+="<h3>Jeu par jeu</h3>"+Object.keys(GAMES).filter(g=>entries(who,g).length).map(g=>{
      const e=entries(who,g),m=sum(who,e);
      return `<div class="game"><b>${title(g)}</b> <span class="mute">${pl(e.length,"partie")}</span><p>${GAMES[g].cols.map(c=>`${c[0]} : ${c[2](c[1](m),m)}`).join(" · ")}</p></div>`;
    }).join("");
    return h;
  },
  games(){
    const list=Object.keys(GAMES).filter(g=>entries(null,g).length);
    if(!list.length)return nothing("Aucune partie enregistrée pour l’instant.");
    if(!list.includes(game))game=most(LOG);
    const G=GAMES[game],es=entries(null,game),ps=[...new Set(es.flatMap(e=>Object.keys(e.p)))];
    const rows=ps.map(n=>{const e=es.filter(x=>x.p[n]);return {n,c:e.length,m:sum(n,e)}});
    const key=r=>{const v=G.cols[0][1](r.m);return v===null?-Infinity:G.rev?-v:v};
    rows.sort((a,b)=>key(b)-key(a)||b.c-a.c);
    let h=picker(list.map(g=>[g,title(g)]),game,"Jeu")+`<h2>${title(game)}</h2>`+figs([["Parties",nb(es.length)],["Joueurs",nb(ps.length)],["Dernière partie",when(es[es.length-1].t),1]]);
    if(!rows.length)return h+`<p class="mute">Ces parties ont été jouées sans choisir de joueur.</p>`;
    h+=`<h3>Classement des joueurs</h3><div class="scroll"><table><thead><tr><th>Joueur</th>${G.cols.map(c=>`<th>${c[0]}</th>`).join("")}<th>Parties</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${NG.avatar(r.n)}${esc(r.n)}</td>${G.cols.map(c=>`<td>${c[2](c[1](r.m),r.m)}</td>`).join("")}<td>${r.c}</td></tr>`).join("")}</tbody></table></div>`;
    if(G.rev)h+=`<p class="mute" style="margin-top:8px">Le joueur le plus prudent est en tête.</p>`;
    const t=themes(rows.reduce((a,r)=>NG.tally(a,r.m),{}));
    if(t.length)h+=`<h3>Réussite par thème, tous joueurs</h3>${bars(t)}`;
    return h;
  },
  recent(){
    if(!LOG.length)return nothing("Aucune partie enregistrée pour l’instant.");
    return `<ol class="log">${LOG.slice().sort((a,b)=>b.t-a.t).slice(0,30).map(e=>{
      const n=Object.keys(e.p),duel=n.some(x=>e.p[x].d===1)&&e.g!=="intrus";
      n.sort((a,b)=>(e.p[b].pts||0)-(e.p[a].pts||0));
      const who=n.map(x=>NG.avatar(x)+(duel&&e.p[x].v?"<b>★ "+esc(x)+"</b>":esc(x))+(e.p[x].pts!==undefined?" "+nb(e.p[x].pts):"")).map(t=>`<span class="pl">${t}</span>`).join("");
      return `<li><time>${when(e.t)}</time><b>${title(e.g)}</b><br>${who||'<span class="mute">Sans joueur choisi</span>'}</li>`}).join("")}</ol>`;
  },
  manage(){
    const list=names();
    return `<h2>Joueurs</h2>`+(list.length?"":`<p class="mute">Aucun joueur enregistré.</p>`)+list.map(n=>{
      const e=edit&&edit.n===n?edit.mode:"";
      if(e==="rename")return `<form class="person" data-rename="${esc(n)}"><input maxlength="16" value="${esc(n)}" aria-label="Nouveau nom de ${esc(n)}"><button>Enregistrer</button><button type="button" data-do="cancel">Annuler</button></form>`;
      if(e==="delete")return `<div class="person"><span class="ask">Supprimer ${esc(n)} et ses statistiques de ce téléphone ?${CODES.of(n)?` Note d’abord son code joueur : ${CODES.lisible(CODES.of(n).code)}. Il permettra de tout retrouver.`:""}</span><button type="button" class="danger" data-do="delete" data-n="${esc(n)}">Supprimer</button><button type="button" data-do="cancel">Annuler</button></div>`;
      return `<div class="person">${NG.avatar(n)}<b>${esc(n)}<small>${pl(entries(n).length,"partie")}</small></b><button type="button" data-do="ask-rename" data-n="${esc(n)}">Renommer</button><button type="button" data-do="ask-delete" data-n="${esc(n)}">Supprimer</button></div>`;
    }).join("")+`<h2>Sauvegarde</h2><p>Sans code joueur, les statistiques restent sur cet appareil, dans ce navigateur. Un fichier garde tous les joueurs à la fois : ouvre-le sur un autre appareil, les parties s’ajoutent sans doublon.</p>
    <div class="tools" style="margin-top:10px"><button type="button" data-do="export">Enregistrer un fichier</button><button type="button" data-do="import">Ouvrir un fichier</button>${
      edit&&edit.mode==="wipe"?`<p style="margin:12px 0 4px">Effacer de ce téléphone tous les joueurs et toutes les parties ? C’est définitif, sauf pour les joueurs dont tu as noté le code.</p><button type="button" class="danger" data-do="wipe">Tout effacer</button><button type="button" data-do="cancel">Annuler</button>`:`<button type="button" data-do="ask-wipe">Tout effacer</button>`}</div>
    <p id="msg" role="status"></p><p><a class="lien" href="donnees.html">Tes données : ce qui est gardé, et comment l’effacer</a></p>`;
  }
};
function render(){
  load();
  document.querySelectorAll("#tabs button").forEach(b=>{const on=b.dataset.tab===tab;b.setAttribute("aria-selected",on);b.tabIndex=on?0:-1});
  $("view").setAttribute("aria-labelledby","t-"+tab);
  $("view").innerHTML=VIEWS[tab]();
}
const say=t=>{$("msg").textContent=t};

/* ---------- Gestion des joueurs et sauvegarde ---------- */
function rename(from,to){
  to=to.trim().slice(0,16);
  if(!to||/^joueur \d+$/i.test(to))return "Ce nom ne peut pas être utilisé.";
  if(!same(from,to)&&names().some(n=>same(n,to)))return `${to} existe déjà.`;
  NG.store.set("players",NG.store.get("players",[]).map(p=>p.n===from?Object.assign({},p,{n:to}):p));
  NG.store.set("group",NG.group().map(n=>n===from?to:n));NG.store.set("duo",NG.store.get("duo",[]).map(n=>n===from?to:n));
  if(NG.store.get("who","")===from)NG.store.set("who",to);
  NG.store.set("log",NG.store.get("log",[]).map(e=>{if(e.p[from]&&from!==to){e.p[to]=e.p[from];delete e.p[from]}return e}));
  CODES.renommer(from,to);
  if(who===from)who=to;
  return "";
}
function remove(n){
  CODES.oublier(n);
  NG.store.set("players",NG.store.get("players",[]).filter(p=>p.n!==n));
  NG.store.set("group",NG.group().filter(x=>x!==n));NG.store.set("duo",NG.store.get("duo",[]).filter(x=>x!==n));
  if(NG.store.get("who","")===n)NG.store.set("who","");
  NG.store.set("log",NG.store.get("log",[]).filter(e=>{const had=e.p[n];delete e.p[n];return !had||Object.keys(e.p).length}));
}
function save(){
  const data={schema:"nuage-games/statistiques@1",date:new Date().toISOString(),players:NG.store.get("players",[]),log:NG.store.get("log",[])};
  const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
  a.href=u;a.download="nuage-games-statistiques.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
  say("Fichier enregistré.");
}
/* Le fichier vient de l'extérieur : seules les données au format attendu sont reprises */
const okName=CODES.okNom,okMeasures=CODES.okMesures;
function restore(text){
  let d;try{d=JSON.parse(text)}catch(e){d=null}
  if(!d||d.schema!=="nuage-games/statistiques@1"||!Array.isArray(d.players)||!Array.isArray(d.log))return "Ce fichier n’est pas une sauvegarde de Nuage Games.";
  const players=NG.store.get("players",[]),log=NG.store.get("log",[]),ids=new Set(log.map(e=>e.id));
  /* un joueur déjà connu garde son nom, même si la casse diffère */
  const known=n=>{const p=players.find(x=>same(x.n,n));if(p)return p.n;players.push({n,t:0});return n};
  d.players.forEach(p=>{if(p&&okName(p.n))known(p.n)});
  let added=0;
  d.log.forEach(e=>{
    if(!e||typeof e.id!=="string"||ids.has(e.id)||!GAMES[e.g]||!Number.isFinite(e.t)||!e.p||typeof e.p!=="object")return;
    if(!Object.keys(e.p).every(n=>okName(n)&&okMeasures(e.p[n]))||(e.x!==undefined&&!okMeasures(e.x)))return;
    const p={};Object.keys(e.p).forEach(n=>{p[known(n)]=e.p[n]});
    const c={id:e.id,g:e.g,t:e.t,p};if(e.x)c.x=e.x;
    log.push(c);ids.add(e.id);added++;
  });
  log.sort((a,b)=>a.t-b.t);
  NG.store.set("players",players);NG.store.set("log",log.slice(-3000));CODES.tout();
  return added?pl(added,"partie")+(added>1?" ajoutées.":" ajoutée."):"Aucune nouvelle partie dans ce fichier.";
}

$("tabs").onclick=e=>{const b=e.target.closest("button");if(b){tab=b.dataset.tab;edit=null;code={};render()}};
$("tabs").onkeydown=e=>{
  if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;
  const b=[...document.querySelectorAll("#tabs button")],i=b.findIndex(x=>x.dataset.tab===tab);
  const n=b[(i+(e.key==="ArrowRight"?1:-1)+b.length)%b.length];tab=n.dataset.tab;edit=null;render();n.focus();
};
$("view").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.pick!==undefined){
    const k=b.dataset.pick;code={};if(tab==="players")who=k;else game=k;
    render();[...document.querySelectorAll("[data-pick]")].find(x=>x.dataset.pick===k).focus();return;
  }
  const a=b.dataset.do,n=b.dataset.n;
  if(!a)return;
  if(a.startsWith("code-"))return codeDo(a.slice(5));
  if(a==="ask-rename"){edit={n,mode:"rename"};render();const i=document.querySelector("[data-rename] input");i.focus();i.select()}
  else if(a==="ask-delete"){edit={n,mode:"delete"};render();document.querySelector('[data-do="delete"]').focus()}
  else if(a==="ask-wipe"){edit={mode:"wipe"};render();document.querySelector('[data-do="wipe"]').focus()}
  else if(a==="cancel"){edit=null;render()}
  else if(a==="delete"){remove(n);edit=null;render();say("Suppression faite : "+n+".")}
  else if(a==="wipe"){["players","group","duo","log"].forEach(k=>NG.store.set(k,[]));NG.store.set("codes",{});NG.store.set("who","");edit=null;render();say("Tout a été effacé.")}
  else if(a==="export")save();
  else if(a==="import")$("file").click();
};
$("view").onsubmit=e=>{
  e.preventDefault();
  if(e.target.dataset.code!==undefined)return codeFind(e.target.querySelector("input").value);
  const err=rename(e.target.dataset.rename,e.target.querySelector("input").value);
  if(!err){edit=null;render();say("Nom modifié.")}else say(err);
};
$("file").onchange=()=>{
  const f=$("file").files[0];if(!f)return;
  f.text().then(t=>{const m=restore(t);render();say(m)});$("file").value="";
};
render();
$("view").addEventListener("change",e=>{if(e.target.dataset.auto!==undefined){CODES.auto(who,e.target.checked);if(e.target.checked)CODES.sync(who)}});
/* Parties des autres téléphones : demandées à l'ouverture, affichées sans déranger une saisie en cours */
if(CODES.noms().length)CODES.envoyer().then(()=>{
  const lost=NG.store.get("code.perdu","");NG.store.set("code.perdu","");
  if(edit||code.step||code.busy||code.msg)return;
  if(lost)code={msg:`Le code de ${lost} a été effacé depuis un autre téléphone. Ses statistiques restent ici.`};
  render();
});
