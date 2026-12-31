/* Tableau de bord de l'auteur : totaux anonymes par jeu. Ouvert par une clé (secret TABLEAU_CLE du serveur), gardée sur cet appareil. */
const NG=NuageGames,esc=NG.esc,box=document.getElementById("tb");
const WHY={403:"Cette clé n’est pas la bonne.",429:"Trop d’essais d’ici. Réessaie dans une heure.",503:"Le tableau n’est pas encore ouvert : la clé TABLEAU_CLE n’est pas renseignée dans Cloudflare, ou elle a moins de 12 caractères.",0:"Impossible de joindre le serveur. Vérifie ta connexion à Internet."};
const nb=(v,d)=>v.toLocaleString("fr-FR",{maximumFractionDigits:d||0}),pct=(a,b)=>b?nb(Math.min(1,a/b)*100)+" %":"–",moy=(a,b,d)=>b?nb(a/b,d):"–";
const PERIODES=[[7,"7 jours"],[30,"30 jours"],[365,"12 mois"]],COLS=[["nom","Jeu"],["lancees","Parties lancées"],["fini","Terminées"],["parJoueur","Joueurs"],["duree","Durée"],["note","Note"],["votes","Votes"]];
let key=NG.store.get("tableau",""),days=30,data=null,sort="lancees",busy=false;
const time=s=>s<90?nb(s)+" s":nb(s/60)+" min";
function door(why){box.innerHTML=`<form class="codebox"><h3>Entrer</h3><label for="cle">Clé du tableau de bord</label><input id="cle" type="password" autocomplete="current-password" required><button>Ouvrir</button><p class="cmsg bad" role="status">${esc(why||"")}</p></form>`}
function load(){
  busy=true;if(data)draw();else box.innerHTML='<p class="mute" role="status">Chargement…</p>';
  NG.registre("/tableau",{cle:key,jours:days}).then(r=>{
    busy=false;if(r.status===200){NG.store.set("tableau",key);data=r.data;return draw()}
    data=null;if(r.status===403){key="";NG.store.set("tableau","")}
    door(WHY[r.status]||"Le serveur ne répond pas bien. Réessaie dans un instant.");
  });
}
function rows(){
  const by=Object.fromEntries(data.jeux.map(j=>[j.jeu,j]));
  return Object.keys(data.noms).map(k=>{
    const j=by[k]||{lancees:0,finies:0,joueurs:0,groupes:0,secondes:0,chronos:0},n=data.notes[k]||[0,0,0,0,0],votes=n.reduce((a,b)=>a+b,0),some=n.reduce((a,b,i)=>a+b*(i+1),0);
    return {k,nom:data.noms[k],j,lancees:j.lancees,fini:j.lancees?j.finies/j.lancees:-1,parJoueur:j.groupes?j.joueurs/j.groupes:-1,duree:j.chronos?j.secondes/j.chronos:-1,votes,some,note:votes?some/votes:-1};
  }).sort((a,b)=>(sort==="nom"?0:b[sort]-a[sort])||a.nom.localeCompare(b.nom,"fr"));
}
function draw(){
  const l=rows(),t=f=>l.reduce((a,r)=>a+f(r),0),max=Math.max(1,...l.map(r=>r.lancees)),lan=t(r=>r.lancees),votes=t(r=>r.votes);
  box.innerHTML=`<div class="pick" role="group" aria-label="Période">${PERIODES.map(([d,n])=>`<button type="button" data-d="${d}" aria-pressed="${d===days}"${busy?" disabled":""}>${n}</button>`).join("")}</div>
  <dl class="figs"><div><dt>Parties lancées</dt><dd>${nb(lan)}</dd></div><div><dt>Terminées</dt><dd>${pct(t(r=>r.j.finies),lan)}</dd></div><div><dt>Joueurs par partie</dt><dd>${moy(t(r=>r.j.joueurs),t(r=>r.j.groupes),1)}</dd></div>
  <div><dt>Note moyenne sur 5</dt><dd>${moy(t(r=>r.some),votes,1)}</dd></div><div><dt>Votes</dt><dd>${nb(votes)}</dd></div><div><dt>Codes joueurs</dt><dd>${nb(data.codes)}</dd></div></dl>
  <div class="scroll"><table><thead><tr>${COLS.map(([k,n])=>`<th${k==="lancees"?' class="l"':""} aria-sort="${sort===k?(k==="nom"?"ascending":"descending"):"none"}"><button type="button" data-s="${k}">${n}${sort===k?" ▾":""}</button></th>`).join("")}</tr></thead><tbody>${l.map(r=>`<tr><td>${esc(r.nom)}</td><td class="l"><i class="barre" style="width:${r.lancees/max*100}px"></i>${nb(r.lancees)}</td><td>${pct(r.j.finies,r.lancees)}</td><td>${moy(r.j.joueurs,r.j.groupes,1)}</td><td>${r.duree<0?"–":time(r.duree)}</td><td>${r.votes?"★ "+nb(r.note,1):"–"}</td><td>${nb(r.votes)}</td></tr>`).join("")}</tbody></table></div>
  <p class="mute">Depuis le ${new Date(data.de).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"})}. Les notes et les codes comptent depuis le début. Un jeu à plusieurs téléphones compte une seule partie. Sans identifiant, le nombre de personnes différentes est inconnu.</p>
  <div class="tools"><button type="button" data-out>Oublier la clé sur cet appareil</button></div>`;
}
box.onclick=e=>{
  const b=e.target.closest("button");if(!b||busy)return;
  if(b.dataset.d){days=+b.dataset.d;load()}
  else if(b.dataset.s){sort=b.dataset.s;draw();box.querySelector(`[data-s=${sort}]`).focus()}
  else if(b.dataset.out!==undefined){key="";data=null;NG.store.set("tableau","");door()}
};
box.onsubmit=e=>{e.preventDefault();key=document.getElementById("cle").value.trim();load()};
if(key)load();else door();
