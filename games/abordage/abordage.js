/* Abordage ! : une mer et deux navires. Le serveur arbitre (server/src/jeux/abordage.js), ce fichier choisit l'écran. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=x=>{const el=typeof x==="string"?$(x):x,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let g=null,room=null,phase="",ship=-1,fallT=0;
$("plan").innerHTML=`<svg viewBox="0 0 340 186"><rect x="112" y="4" width="116" height="178" rx="17" fill="${INK}"/><rect x="119" y="11" width="102" height="164" rx="11" fill="#17636f"/><g fill="none" stroke="#9fd9d6" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M130 60q8-7 16 0M190 96q8-7 16 0M132 120q8-7 16 0M178 24q8-7 16 0M168 160q8-7 16 0"/></g><g transform="translate(156 144) rotate(-24) scale(.66)">${topShip(0)}</g><g transform="translate(184 42) rotate(156) scale(.66)">${topShip(1)}</g><g fill="#fff6e2" stroke="${INK}" stroke-width="7"><rect x="18" y="98" width="56" height="82" rx="10"/><rect x="266" y="6" width="56" height="82" rx="10"/></g><path d="M22 150q12-8 24 0t24 0V170q0 6-6 6H28q-6 0-6-6z" fill="#2f8a96"/><path d="M270 66q12-8 24 0t24 0V78q0 6-6 6H276q-6 0-6-6z" fill="#2f8a96"/><circle cx="46" cy="124" r="12" fill="${A_SHIP[0].c}" stroke="${INK}" stroke-width="4"/><circle cx="294" cy="32" r="12" fill="${A_SHIP[1].c}" stroke="${INK}" stroke-width="4"/><path d="M80 116Q96 96 134 118" fill="none" stroke="${A_SHIP[0].d}" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 12"/><path d="M260 70Q244 88 206 66" fill="none" stroke="${A_SHIP[1].d}" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 12"/></svg>`;

function onState(st){
  g=st.g;const id=g.phase+g.round,fresh=id!==phase,was=phase;phase=id;
  const away=g.off.findIndex(Boolean),p=$("pause");p.classList.toggle("hide",!g.paused);
  if(g.paused)$("ptext").textContent=(away===0?"Le téléphone de la mer":away===g.team+1?"Votre téléphone":g.names[away-1]?`Le téléphone de l’équipage ${g.names[away-1].join(", ")}`:"Un téléphone")+" n’est plus connecté. La partie reprend dès qu’il revient.";
  if(st.me===0){if(fresh&&g.phase==="mer")NG.mesure.debut();if(g.phase==="end"&&!g.gone){record();if(fresh)NG.mesure.fin()}Plateau.state(st);if(fresh&&g.phase==="end"&&was&&!g.gone)NG.confetti([A_SHIP[g.ship[g.winner]].c,"#fff6e2","#fff"],60);return}
  if(g.phase==="mer"){show("ready");Navire.state(st);return}
  Navire.stop();
  if(fresh&&was.startsWith("mer")&&g.last&&!g.gone){if(g.last.w!==g.team)Navire.sink();else{Son("victoire");NG.confetti([A_SHIP[g.ship[g.team]].c,"#fff6e2","#2f8a96"],50)}}
  ({equipes:team,pret:ready,end})[g.phase](fresh);
}

/* ---------- Votre équipage ---------- */
function team(fresh){
  const me=g.names[g.team],other=g.ship[1-g.team];
  if(fresh){NG.store.get("abordage.noms",[]).slice(0,3).forEach((n,i)=>{if(!$("n"+i).value)$("n"+i).value=n});$("terr").textContent=""}
  if(ship<0||ship===other)ship=other===0?1:other===1?0:ship;
  $("tform").classList.toggle("hide",!!me);$("twait").classList.toggle("hide",!me);
  if(me)$("twtext").innerHTML=`<b>${A_SHIP[g.ship[g.team]].n} : ${me.map(esc).join(", ")}</b><br>On attend l’autre équipage. Installez-vous du côté de votre navire.`;
  $("ships").innerHTML=A_SHIP.map((s,i)=>`<button type="button" role="radio" aria-checked="${ship===i}" data-w="${i}" style="--c:${s.c}" ${other===i?"disabled":""}>${shipSVG(i)}${s.n}</button>`).join("");
  show("team");
}
$("ships").onclick=e=>{const b=e.target.closest("[data-w]");if(b){ship=+b.dataset.w;Son("clic");team()}};
$("tform").onsubmit=e=>{
  e.preventDefault();const l=[0,1,2].map(i=>$("n"+i).value.trim()).filter(Boolean),err=t=>{$("terr").textContent=t};
  if(ship<0)return err("Choisissez un navire.");if(l.length<2)return err("Il faut au moins deux prénoms.");
  if(new Set(l.map(x=>x.toLowerCase())).size<l.length)return err("Deux marins ont le même prénom.");
  err("");NG.store.set("abordage.noms",l);room.send({t:"team",names:l,ship});
};
$("tundo").onclick=()=>room.send({t:"team",undo:true});

/* ---------- Avant une manche ---------- */
function ready(fresh){
  const t=g.team,l=g.last,c=A_SHIP[g.ship[t]],two=g.names[t].length===2;
  $("rlast").innerHTML=l?`<p class="last" style="--c:${A_SHIP[g.ship[l.w]].c}">${l.w===t?`Manche gagnée ! Il vous restait ${Math.max(0,100-l.water[t])} % de cale au sec.`:l.how==="tempete"?"La tempête a eu raison de vous.":"Votre navire est au fond."}</p>`:"";
  $("rtitle").innerHTML=`Manche ${g.round+1} <small>${g.need>1?`${c.n} : ${g.wins[t]}, ${A_SHIP[g.ship[1-t]].n} : ${g.wins[1-t]}`:c.n}</small>`;
  $("rroles").innerHTML=rolesOf(g.names[t],g.round).map(([r,n])=>`<div>${roleIcon(r)}<b>${esc(n)}</b><span><strong>${A_ROLE[r].n}</strong> : ${A_ROLE[r].t}.</span></div>`).join("")+(two?`<div>${roleIcon(2)}<b>Tous les deux</b><span><strong>${A_ROLE[2].n}</strong> : ${A_ROLE[2].t}.</span></div>`:"");
  $("rnote").textContent="Les canons tirent sur les côtés. Les boulets adverses ne se voient que sur la mer.";
  const b=$("rgo"),set=()=>{const w=g.ready[t];b.disabled=w||g.fall>2000;b.textContent=w?"On attend les autres":"Prêts !"};set();
  clearTimeout(fallT);if(g.fall>2000)fallT=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;set()}},g.fall-1900);
  show("ready");
}
$("rgo").onclick=()=>{NG.tap(12);Son("clic");room.send({t:"ready",r:g.round})};
document.querySelectorAll(".leave").forEach(b=>NG.quit(b,()=>room.leave()));["bquit","gquit"].forEach(i=>NG.quit($(i),()=>room.leave()));

/* ---------- Fin ---------- */
function end(){
  const t=g.team,o=1-t;
  $("etitle").textContent=g.gone?"Partie arrêtée":g.winner===t?"Victoire !":"Par le fond";
  $("etext").textContent=g.gone?"Un téléphone a quitté la partie.":`${g.wins[t]} manche${g.wins[t]>1?"s":""} à ${g.wins[o]}. Pour rejouer, touchez « Rejouer » sur la mer.`;
  $("est").innerHTML=g.gone||!g.names[o]||!g.names[t]?"":`<tr><td></td>${[t,o].map(k=>`<th style="color:${A_SHIP[g.ship[k]].d}">${A_SHIP[g.ship[k]].n.replace(/^L[ea] /,"")}</th>`).join("")}</tr>`+[["Tirs","tirs"],["Au but","touches"],["Brèches bouchées","breches"],["Abordages gagnés","abordages"],["Caisses repêchées","caisses"]].map(([n,k])=>`<tr><td>${n}</td><td>${g.st[t][k]}</td><td>${g.st[o][k]}</td></tr>`).join("");
  show("end");
}
$("equit").onclick=()=>room.leave();
function record(){
  if(!room.once(room.state().gid))return;const pts={},x={};
  g.names.forEach((l,t)=>l.forEach(n=>{pts[n]=g.wins[t];x[n]={m:1,...g.st[t]}}));NG.saveGame("abordage",pts,x);
}

const LEVEL=["Moussaillons","Capitaines"];
room=NG.salon({
  game:"abordage",min:3,only:true,setup:$("setup"),show,
  table:{create:"Ce téléphone est la mer",join:"Ce téléphone est un navire",wait:"La partie se lance depuis la mer"},
  options:()=>({level:NG.opt("abordage.level",0),wins:NG.opt("abordage.wins",2)}),
  describe:o=>`Niveau ${LEVEL[o.level]}, ${o.wins>1?"deux manches gagnantes, environ 10 minutes":"une seule manche, environ 4 minutes"}. Il faut un téléphone par équipage, en plus de la mer.`,
  onReply:m=>{if(m.t==="double")$("terr").textContent="Ce prénom est déjà dans l’autre équipage."},
  onState,onLeave:()=>{Plateau.stop();Navire.stop();g=null;phase="";clearTimeout(fallT);$("pause").classList.add("hide");document.querySelectorAll(".abyss").forEach(e=>e.remove())}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Couler le navire d’en face. Le dernier à flot gagne.",
    pas:[
      ["Installez-vous","Le premier téléphone, posé au milieu, montre la mer vue du ciel. Chaque équipage tient l’intérieur de son navire."],
      ["La barre","Tournez la roue du doigt. Lâchée, elle revient au milieu et le navire file tout droit."],
      ["Les canons","Un de chaque côté. Touchez le bouton pour la poudre, le boulet, puis trois fois pour tasser. Glissez le doigt sur le sabord, vers le haut pour tirer plus loin, et faites feu quand l’ennemi est en face."],
      ["La cale","Un boulet au but perce votre écran, et l’eau monte. Gardez le doigt sur la brèche deux secondes pour la boucher, puis pompez. À 100 % d’eau, le navire coule."]
    ],
    plus:[
      ["Les caisses qui flottent","Elles cachent des chaînes, qui emmêlent la barre, un poulpe, qui s’accroche aux canons, ou un charpentier, qui répare tout."],
      ["L’abordage","Si les navires se touchent, c’est l’abordage : pendant 10 secondes, rejetez les marins adverses. À chaque marin rejeté, un des vôtres saute chez eux. L’équipage débordé reçoit deux brèches."],
      ["Rochers et tempête","Attention aux rochers. Après 3 minutes, une tempête fait couler tout le monde : le dernier à flot gagne."],
      ["Niveau Capitaines","Brume plus épaisse, un rocher de plus, brèches plus fortes, et la mer ne montre plus où vous visez."]
    ]
  },
  options:[{id:"abordage.level",label:"Niveau",def:0,choices:LEVEL.map((l,i)=>[i,l])},{id:"abordage.wins",label:"Manches à gagner",def:2,choices:[[1,"Une"],[2,"Deux"]]}],
  onChange:()=>{if(room)room.sync()}
});
