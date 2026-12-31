/* La Mallette : une gare et deux carnets secrets. Le serveur arbitre (server/src/jeux/mallette.js), ce fichier choisit l'écran. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=x=>{const el=typeof x==="string"?$(x):x,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let g=null,room=null,phase="",net=-1,who=-1,fallT=0;
$("plan").innerHTML=(()=>{let s="";for(let y=0;y<5;y++)for(let x=0;x<5;x++)s+=`<rect x="${126+x*18}" y="${27+y*26}" width="18" height="26" fill="${(x+y)%2?"#e3c994":"#f1deb4"}"/>`;
  const a=(k,i,x,y)=>`<g transform="translate(${x} ${y}) scale(.25)">${agentG(k,i)}</g>`,book=(x,y,k)=>`<g transform="translate(${x} ${y})"><rect width="58" height="84" rx="10" fill="#fff8e6" stroke="${M_INK}" stroke-width="7"/><g transform="translate(29 30) scale(.4)">${agentG(k,1)}</g><g transform="translate(29 61) scale(.42)">${caseG}</g></g>`;
  return `<svg viewBox="0 0 342 190"><rect x="113" y="4" width="116" height="180" rx="17" fill="${M_INK}"/>${s}<g transform="translate(126 13) scale(.225 .24)">${trainG(0,400)}</g><g transform="translate(126 163) scale(.225 .24)">${trainG(1,400)}</g>${a(0,0,135,144)+a(0,1,171,118)+a(0,2,207,144)+a(1,3,189,66)+a(1,0,153,40)+a(1,2,207,40)}${book(18,96,0)+book(266,10,1)}<path d="M82 128Q100 108 128 120" fill="none" stroke="${M_NET[0].c}" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 12"/><path d="M260 66Q244 84 216 70" fill="none" stroke="${M_NET[1].c}" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 12"/></svg>`})();

function onState(st){
  g=st.g;const id=g.phase+g.round,fresh=id!==phase,was=phase;phase=id;
  const away=g.off.findIndex(Boolean),p=$("pause");p.classList.toggle("hide",!g.paused);
  if(g.paused)$("ptext").textContent=(away===0?"Le téléphone de la gare":away===g.team+1?"Votre téléphone":g.names[away-1]?`Le carnet de ${g.names[away-1].join(", ")}`:"Un téléphone")+" n’est plus connecté. La partie reprend dès qu’il revient.";
  if(st.me===0){if(fresh&&g.phase==="ordres"&&!g.round&&!g.n)NG.mesure.debut();if(g.phase==="end"&&!g.gone){record();if(fresh)NG.mesure.fin()}Plateau.state(st);return}
  if(g.phase==="ordres"||g.phase==="revel"){Carnet.state(st);return}
  Carnet.stop();
  ({equipes:team,pret:ready,end})[g.phase](fresh,was);
}

/* ---------- Votre réseau ---------- */
function team(fresh){
  const me=g.names[g.team],other=g.net[1-g.team];
  if(fresh){NG.store.get("mallette.noms",[]).slice(0,3).forEach((n,i)=>{if(!$("n"+i).value)$("n"+i).value=n});$("terr").textContent=""}
  if(net<0||net===other)net=other===0?1:other===1?0:net;
  $("tform").classList.toggle("hide",!!me);$("twait").classList.toggle("hide",!me);
  if(me)$("twtext").innerHTML=`<b>${M_NET[g.net[g.team]].n} : ${me.map(esc).join(", ")}</b><br>On attend l’autre équipe. Installez-vous du côté de vos agents.`;
  $("nets").innerHTML=M_NET.map((s,i)=>`<button type="button" role="radio" aria-checked="${net===i}" data-w="${i}" style="--c:${s.c}" ${other===i?"disabled":""}>${agentSVG(i,i?3:0)}${s.n}</button>`).join("");
  show("team");
}
$("nets").onclick=e=>{const b=e.target.closest("[data-w]");if(b){net=+b.dataset.w;Son("clic");team()}};
$("tform").onsubmit=e=>{
  e.preventDefault();const l=[0,1,2].map(i=>$("n"+i).value.trim()).filter(Boolean),err=t=>{$("terr").textContent=t};
  if(net<0)return err("Choisissez un réseau.");if(l.length<2)return err("Il faut au moins deux prénoms.");
  if(new Set(l.map(x=>x.toLowerCase())).size<l.length)return err("Deux espions ont le même prénom.");
  err("");NG.store.set("mallette.noms",l);room.send({t:"team",names:l,net});
};
$("tundo").onclick=()=>room.send({t:"team",undo:true});

/* ---------- Avant une manche : les rôles et le porteur ---------- */
const RESULT={prise:["Vous avez pris leur mallette : 2 points.","Votre mallette a été prise."],livraison:["Mallette livrée : 2 points.","Leur mallette est passée."],avance:["Votre mallette était la plus avancée : 1 point.","Leur mallette était la plus avancée."]};
function ready(fresh){
  const t=g.team,l=g.last,c=M_NET[g.net[t]],wait=g.fall>0,done=g.ready[t];
  if(fresh)who=-1;
  $("rlast").innerHTML=l?`<p class="last">${[l.how[t]&&RESULT[l.how[t]][0],l.how[1-t]&&RESULT[l.how[1-t]][1]].filter(Boolean).join(" ")||"Personne n’a pris l’avantage."}</p>`:"";
  $("rtitle").innerHTML=`Manche ${g.round+1} sur ${g.rounds} <small>${l?`Vous ${g.pts[t]}, eux ${g.pts[1-t]}`:c.n}</small>`;
  $("rroles").innerHTML=rolesOf(g.names[t],g.round).map(r=>`<div><b>${esc(r.n)}</b><span>${r.a?`${r.a.map(i=>`<i>${agentSVG(g.net[t],i)}</i>`).join("")}`:"décide des fouilles et de la question"}</span></div>`).join("");
  $("rwho").innerHTML=M_AG.map((a,i)=>`<button type="button" role="radio" aria-checked="${(done?g.pick:who)===i}" data-w="${i}" ${done||wait?"disabled":""}>${agentSVG(g.net[t],i)}${(done?g.pick:who)===i?`<i class="bag">${CASE}</i>`:""}<span>${a.n}</span></button>`).join("");
  $("rnote").textContent=wait?"Regardez la gare : elle rejoue le vrai trajet des mallettes.":done?"Porteur choisi. Cachez votre écran, on attend en face.":"Chacun commande ses agents. Qui portera la mallette ? L’autre équipe ne doit pas le voir.";
  $("rgo").disabled=done||wait||who<0;$("rgo").textContent=done?"On attend les autres":"C’est décidé";
  clearTimeout(fallT);if(wait)fallT=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;ready()}},g.fall+60);
  show("ready");
}
$("rwho").onclick=e=>{const b=e.target.closest("[data-w]");if(b){who=+b.dataset.w;Son("clic");NG.tap(10);ready()}};
$("rgo").onclick=()=>{NG.tap(12);Son("clic");room.send({t:"pick",r:g.round,w:who})};
document.querySelectorAll(".leave").forEach(b=>NG.quit(b,()=>room.leave()));["bquit","gquit"].forEach(i=>NG.quit($(i),()=>room.leave()));

/* ---------- Fin ---------- */
function end(fresh,was){
  const t=g.team,o=1-t,wait=!g.gone&&g.fall>0;
  $("etitle").textContent=g.gone?"Partie arrêtée":wait?"Levez les yeux":g.winner<0?"Égalité !":g.winner===t?"Mission accomplie !":"Démasqués…";
  $("etext").textContent=g.gone?"Un téléphone a quitté la partie.":wait?"La gare rejoue le vrai trajet des mallettes.":`${g.pts[t]} point${g.pts[t]>1?"s":""} à ${g.pts[o]}. Pour rejouer, touchez « Rejouer » sur la gare.`;
  $("est").innerHTML=g.gone||wait||!g.names[o]||!g.names[t]?"":`<tr><td></td>${[t,o].map(k=>`<th style="color:${M_NET[g.net[k]].d}">${M_NET[g.net[k]].s}</th>`).join("")}</tr>`+[["Mallettes livrées","livraisons"],["Mallettes prises","prises"],["Fouilles","fouilles"],["Fausses pistes","feintes"]].map(([n,k])=>`<tr><td>${n}</td><td>${g.st[t][k]}</td><td>${g.st[o][k]}</td></tr>`).join("");
  clearTimeout(fallT);if(wait)fallT=setTimeout(()=>{if(g&&g.phase==="end"){g.fall=0;end();if(g.winner===t){Son("fin");NG.confetti([M_NET[g.net[t]].c,"#f0a92e","#fff8e6"],50)}}},g.fall+60);
  show("end");
}
$("equit").onclick=()=>room.leave();
function record(){
  if(!room.once(room.state().gid))return;const pts={},x={};
  g.names.forEach((l,t)=>l.forEach(n=>{pts[n]=g.pts[t];x[n]={m:1,...g.st[t]}}));NG.saveGame("mallette",pts,x);
}

const LEVEL=["Voyageurs","Express"];
room=NG.salon({
  game:"mallette",min:3,only:true,setup:$("setup"),show,
  table:{create:"Ce téléphone est la gare",join:"Ce téléphone est un carnet",wait:"La partie se lance depuis la gare"},
  options:()=>({level:NG.opt("mallette.level",0),rounds:NG.opt("mallette.rounds",3)}),
  describe:o=>`Niveau ${LEVEL[o.level]}, ${o.level?40:60} secondes par tour. ${o.rounds>1?"Trois manches, environ 15 minutes":"Une seule manche, environ 5 minutes"}. Il faut un téléphone par équipe, en plus de la gare.`,
  onReply:m=>{if(m.t==="double")$("terr").textContent="Ce prénom est déjà dans l’autre équipe."},
  onState,onLeave:()=>{Plateau.stop();Carnet.stop();g=null;phase="";clearTimeout(fallT);$("pause").classList.add("hide")}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Un de vos quatre agents porte la mallette, en secret. Menez-la jusqu’à votre train, à l’autre bout de la gare, ou trouvez celle d’en face.",
    pas:[
      ["Choisissez le porteur","Seule votre équipe sait qui a la mallette. Le téléphone du milieu montre tous les agents, sans rien trahir."],
      ["Donnez vos ordres","Les deux équipes jouent en même temps. Chaque agent fait une chose par tour : marcher d’une case, échanger avec un voisin, ou fouiller un adverse voisin."],
      ["Échangez, ou faites semblant","Un vrai échange passe la mallette. Une fausse piste montre exactement le même geste."],
      ["Fouillez au bon moment","Mallette trouvée : 2 points, et la manche s’arrête. Fouille ratée : 1 point pour eux, et votre agent reste sur place un tour."]
    ],
    plus:[
      ["Les points","Mallette livrée ou prise : 2 points. Après 7 tours sans l’un ni l’autre, la mallette la plus avancée rapporte 1 point. Le meilleur total gagne."],
      ["La question","Une fois par manche, demandez à voix haute si un agent porte la mallette. En face, on a le droit de mentir. La réponse reste affichée."],
      ["Dans quel ordre ?","Les fouilles d’abord, puis les échanges, puis la marche : on fouille donc ce qu’on voit. Un voisin est sur la même case ou juste à côté, jamais en diagonale."],
      ["Limites","Deux agents d’une équipe au plus par case, un échange par tour et deux fouilles par manche. Si le temps s’arrête, vos ordres du moment sont joués."],
      ["Vos soupçons","Touchez un agent adverse sur votre carnet pour le marquer d’un « ? » ou d’une croix. Vous seuls les voyez."]
    ]
  },
  options:[{id:"mallette.level",label:"Niveau",def:0,choices:LEVEL.map((l,i)=>[i,l])},{id:"mallette.rounds",label:"Manches",def:3,choices:[[1,"Une"],[3,"Trois"]]}],
  onChange:()=>{if(room)room.sync()}
});
