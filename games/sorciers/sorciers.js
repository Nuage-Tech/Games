/* Les Sorciers rivaux : un plateau et deux grimoires. Le serveur arbitre (server/src/jeux/sorciers.js), ce fichier choisit l'écran. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=x=>{const el=typeof x==="string"?$(x):x,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let g=null,room=null,phase="",tower=-1,edit=true,fallT=0;
$("plan").innerHTML=`<svg viewBox="0 0 340 190"><rect x="118" y="6" width="104" height="178" rx="16" fill="#1c1208"/><rect x="125" y="13" width="90" height="164" rx="10" fill="#17403a"/><circle cx="170" cy="95" r="30" fill="none" stroke="#f2b63c" stroke-width="4"/><g transform="translate(170 178) scale(.4)">${towerSVG(0,2).replace(/<\/?svg[^>]*>/g,"")}</g><g transform="translate(170 12) rotate(180) scale(.4)">${towerSVG(1,2).replace(/<\/?svg[^>]*>/g,"")}</g><g fill="#f6e6bd" stroke="#1c1208" stroke-width="7"><rect x="22" y="104" width="54" height="80" rx="9"/><rect x="264" y="6" width="54" height="80" rx="9"/></g><path d="M50 98Q58 40 128 46" fill="none" stroke="#ff7a2b" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 13"/><path d="M291 92Q282 150 212 144" fill="none" stroke="#7a66e0" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 13"/><circle cx="134" cy="46" r="10" fill="#ff7a2b"/><circle cx="206" cy="144" r="10" fill="#7a66e0"/><path d="M38 164l11-34 11 34z" fill="none" stroke="#a63c08" stroke-width="4" stroke-linejoin="round"/><path d="M280 32h22l-22 28h22" fill="none" stroke="#4a35b5" stroke-width="4" stroke-linejoin="round"/></svg>`;

function onState(st){
  g=st.g;const id=g.phase+g.round,fresh=id!==phase,was=phase;phase=id;
  const away=g.off.findIndex(Boolean),p=$("pause");p.classList.toggle("hide",!g.paused);
  if(g.paused)$("ptext").textContent=(away===0?"Le téléphone du plateau":away===g.team+1?"Votre téléphone":g.names[away-1]?`Le téléphone de l’équipe ${g.names[away-1].join(", ")}`:"Un téléphone")+" n’est plus connecté. La partie reprend dès qu’il revient.";
  if(st.me===0){if(fresh&&g.phase==="duel")NG.mesure.debut();if(g.phase==="end"&&!g.gone){record();if(fresh)NG.mesure.fin()}Plateau.state(st);if(fresh&&g.phase==="end"&&was&&!g.gone)NG.confetti([S_TOWER[g.tower[g.winner]].c,"#ffd64a","#fff"],60);return}
  if(g.phase==="duel"){show("ready");Grimoire.state(st);return}
  Grimoire.stop();
  if(fresh&&was.startsWith("duel")&&g.last&&g.last.w!==g.team&&g.last.how==="chute")Grimoire.rubble();
  if(fresh&&was.startsWith("duel")&&g.last&&g.last.w===g.team){Son("victoire");NG.confetti([S_TOWER[g.tower[g.team]].c,"#ffd64a","#fff"],50)}
  ({equipes:team,pret:ready,end})[g.phase](fresh);
}

/* ---------- Votre équipe ---------- */
function team(fresh){
  const me=g.names[g.team],other=g.tower[1-g.team];
  if(fresh){NG.store.get("sorciers.noms",[]).slice(0,3).forEach((n,i)=>{if(!$("n"+i).value)$("n"+i).value=n});$("terr").textContent=""}
  if(tower<0||tower===other)tower=other===0?1:other===1?0:tower;
  $("tform").classList.toggle("hide",!!me);$("twait").classList.toggle("hide",!me);
  if(me)$("twtext").innerHTML=`<b>${S_TOWER[g.tower[g.team]].n} : ${me.map(esc).join(", ")}</b><br>On attend l’autre équipe. Installez-vous du côté de votre tour.`;
  $("towers").innerHTML=S_TOWER.map((t,i)=>`<button type="button" role="radio" aria-checked="${tower===i}" data-w="${i}" style="--c:${t.c}" ${other===i?"disabled":""}>${towerSVG(i,2)}${t.n}</button>`).join("");
  $("tgo").textContent="C’est nous !";show("team");
}
$("towers").onclick=e=>{const b=e.target.closest("[data-w]");if(b){tower=+b.dataset.w;Son("clic");team()}};
$("tform").onsubmit=e=>{
  e.preventDefault();const l=[0,1,2].map(i=>$("n"+i).value.trim()).filter(Boolean),err=t=>{$("terr").textContent=t};
  if(tower<0)return err("Choisissez une tour.");if(l.length<2)return err("Il faut au moins deux prénoms.");
  if(new Set(l.map(x=>x.toLowerCase())).size<l.length)return err("Deux sorciers ont le même prénom.");
  err("");NG.store.set("sorciers.noms",l);room.send({t:"team",names:l,tower});
};
$("tundo").onclick=()=>room.send({t:"team",undo:true});

/* ---------- Avant une manche ---------- */
function ready(fresh){
  const t=g.team,l=g.last,c=S_TOWER[g.tower[t]];
  $("rlast").innerHTML=l?`<p class="last" style="--c:${S_TOWER[g.tower[l.w]].c}">${l.w===t?"Manche gagnée !":l.how==="chute"?"Votre tour s’est écroulée.":"Manche perdue."} ${l.how==="temps"?`${l.hp[t]} pierres contre ${l.hp[1-t]}.`:l.how==="subite"?"Le dernier sort a décidé.":""}</p>`:"";
  $("rtitle").innerHTML=`Manche ${g.round+1} <small>${g.need>1?`${c.n} : ${g.wins[t]}, ${S_TOWER[g.tower[1-t]].n} : ${g.wins[1-t]}`:c.n}</small>`;
  $("rroles").innerHTML=rolesOf(g.names[t],g.round).map(([r,n])=>`<div>${roleIcon(r)}<b>${esc(n)}</b><span><strong>${S_ROLE[r].n}</strong> : ${S_ROLE[r].t}${r===1&&g.names[t].length===2?", et les boucliers":""}.</span></div>`).join("");
  $("rnote").textContent="Gardez un œil sur le plateau : les sorts adverses ne se voient que là.";
  const b=$("rgo"),set=()=>{const w=g.ready[t];b.disabled=w||g.fall>1500;b.textContent=w?"On attend l’autre équipe":"Prêts !"};set();
  clearTimeout(fallT);if(g.fall>1500)fallT=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;set()}},g.fall-1400);
  show("ready");
}
$("rgo").onclick=()=>{NG.tap(12);Son("clic");room.send({t:"ready",r:g.round})};
document.querySelectorAll(".leave").forEach(b=>NG.quit(b,()=>room.leave()));["bquit","gquit"].forEach(i=>NG.quit($(i),()=>room.leave()));

/* ---------- Fin ---------- */
function end(){
  const t=g.team,o=1-t;
  $("etitle").textContent=g.gone?"Partie arrêtée":g.winner===t?"Victoire !":"Votre tour est tombée";
  $("etext").textContent=g.gone?"Un téléphone a quitté la partie.":`${g.wins[t]} manche${g.wins[t]>1?"s":""} à ${g.wins[o]}. Pour rejouer, touchez « Rejouer » sur le plateau.`;
  $("est").innerHTML=g.gone||!g.names[o]||!g.names[t]?"":`<tr><td></td>${[t,o].map(k=>`<th style="color:${S_TOWER[g.tower[k]].d}">${S_TOWER[g.tower[k]].n.replace("Les ","")}</th>`).join("")}</tr>`+[["Sorts lancés","sorts"],["Pierres brisées","pierres"],["Sorts arrêtés","boucliers"],["Dont renvoyés","renvois"],["Étoiles attrapées","etoiles"]].map(([n,k])=>`<tr><td>${n}</td><td>${g.st[t][k]}</td><td>${g.st[o][k]}</td></tr>`).join("");
  show("end");
}
$("equit").onclick=()=>room.leave();
function record(){
  if(!room.once(room.state().gid))return;const pts={},x={};
  g.names.forEach((l,t)=>l.forEach(n=>{pts[n]=g.wins[t];x[n]={m:1,pierres:g.st[t].pierres,renvois:g.st[t].renvois,boucliers:g.st[t].boucliers}}));NG.saveGame("sorciers",pts,x);
}

const LEVEL=["Apprentis","Archimages"];
room=NG.salon({
  game:"sorciers",min:3,only:true,setup:$("setup"),show,
  table:{create:"Ce téléphone est le plateau",join:"Ce téléphone est celui d’une équipe",wait:"La partie se lance depuis le plateau"},
  options:()=>({level:NG.opt("sorciers.level",0),wins:NG.opt("sorciers.wins",2)}),
  describe:o=>`Niveau ${LEVEL[o.level]}, ${o.wins>1?"deux manches gagnantes, environ 12 minutes":"une seule manche, environ 4 minutes"}. Il faut un téléphone par équipe, en plus du plateau.`,
  onReply:m=>{if(m.t==="double")$("terr").textContent="Ce prénom est déjà dans l’autre équipe.";if(m.t==="vide")Grimoire.hint("Aucun sort ne vole vers vous.")},
  onState,onLeave:()=>{Plateau.stop();Grimoire.stop();g=null;phase="";clearTimeout(fallT);$("pause").classList.add("hide");document.querySelectorAll(".rubble").forEach(e=>e.remove())}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Détruire la tour d’en face. Une tour sans pierre perd la manche.",
    pas:[
      ["Installez-vous","Le premier téléphone, posé au milieu, montre la bataille. Chaque équipe tient un grimoire."],
      ["Attaquez","Mettez deux ingrédients dans le chaudron, dessinez le symbole d’un seul trait, puis balayez l’écran vers le plateau. Un tracé net frappe deux fois plus fort qu’un tracé moyen."],
      ["Défendez-vous","Chaque sort en vol porte un signe, visible seulement sur le plateau. Touchez « Bouclier » et redessinez-le avant l’impact. Tant que son anneau est doré, le sort est renvoyé à l’expéditeur."]
    ],
    plus:[
      ["Quand un sort touche","La tour perd des pierres et le grimoire adverse brûle, gèle, s’enfume, se retourne ou se remplit de crapauds. La Réparation, elle, rend des pierres à votre tour. Un sort lancé se repose 10 secondes."],
      ["L’étoile qui tombe","Deux fois par manche, une étoile tombe : la première équipe qui touche la sienne sur le plateau double son prochain sort."],
      ["Après 3 minutes","La tour la plus haute gagne."]
    ]
  },
  options:[{id:"sorciers.level",label:"Niveau",def:0,choices:LEVEL.map((l,i)=>[i,l])},{id:"sorciers.wins",label:"Manches à gagner",def:2,choices:[[1,"Une"],[2,"Deux"]]}],
  onChange:()=>{if(room)room.sync()}
});
