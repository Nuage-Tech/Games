/* Monstres en ville : une ville et deux télécommandes de monstre. Le serveur arbitre (server/src/jeux/monstres.js), ce fichier choisit l'écran. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=x=>{const el=typeof x==="string"?$(x):x,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let g=null,room=null,phase="",side=-1,fallT=0;
$("jump").insertAdjacentHTML("beforeend",svg(M_ICO.bond)+"<b>Bond</b>");["hold0","hold1"].forEach(i=>{$(i).innerHTML=`<i></i>${svg(M_ICO.souffle)}<b>Tenez !</b>`});$("knob").innerHTML=svg(M_ICO.pied);

function onState(st){
  g=st.g;const id=g.phase+g.round,fresh=id!==phase,was=phase;phase=id;
  const away=g.off.findIndex(Boolean),p=$("pause");p.classList.toggle("hide",!g.paused);
  if(g.paused)$("ptext").textContent=(away===0?"Le téléphone de la ville":away===g.team+1?"Votre téléphone":g.names[away-1]?`Le téléphone de l’équipe ${g.names[away-1].join(", ")}`:"Un téléphone")+" n’est plus connecté. La partie reprend dès qu’il revient.";
  if(st.me===0){if(fresh&&g.phase==="duel")NG.mesure.debut();if(g.phase==="end"&&!g.gone){record();if(fresh)NG.mesure.fin()}Plateau.state(st);if(fresh&&g.phase==="end"&&was&&!g.gone)setTimeout(()=>{if(g&&g.phase==="end")NG.confetti([M_MON[g.side[g.winner]].c,"#ffd21f","#fff"],70)},2200);return}
  if(g.phase==="duel"){show("ready");Manette.state(st);return}
  Manette.stop();
  if(fresh&&was.startsWith("duel")&&g.last){if(g.last.w===g.team){Son("victoire");Son("cri"+g.side[g.team]);NG.confetti([M_MON[g.side[g.team]].c,"#ffd21f","#fff"],50)}else if(g.last.how==="ko")rubble()}
  ({equipes:team,pret:ready,end})[g.phase](fresh);
}

/* ---------- Votre équipe ---------- */
function team(fresh){
  const me=g.names[g.team],other=g.side[1-g.team];
  if(fresh){NG.store.get("monstres.noms",[]).slice(0,3).forEach((n,i)=>{if(!$("n"+i).value)$("n"+i).value=n});$("terr").textContent=""}
  if(side<0||side===other)side=other===0?1:other===1?0:side;
  $("tform").classList.toggle("hide",!!me);$("twait").classList.toggle("hide",!me);
  if(me)$("twtext").innerHTML=`${monImg(g.side[g.team],"big")}<b>${M_MON[g.side[g.team]].n} : ${me.map(esc).join(", ")}</b><br>On attend l’autre équipe. Installez-vous du côté de votre monstre.`;
  $("mons").innerHTML=M_MON.map((t,i)=>`<button type="button" role="radio" aria-checked="${side===i}" data-w="${i}" style="--c:${t.c};--d:${t.d}" ${other===i?"disabled":""}>${monImg(i)}<span>${t.n}</span></button>`).join("");
  $("tgo").textContent="C’est nous !";show("team");
}
$("mons").onclick=e=>{const b=e.target.closest("[data-w]");if(b){side=+b.dataset.w;Son("cri"+side,700);team();NG.fx($("mons").children[side].firstElementChild,[{transform:"scale(1)"},{transform:"scale(1.18) rotate(-5deg)"},{transform:"scale(1.05) rotate(4deg)"},{transform:"none"}],520)}};
$("tform").onsubmit=e=>{
  e.preventDefault();const l=[0,1,2].map(i=>$("n"+i).value.trim()).filter(Boolean),err=t=>{$("terr").textContent=t};
  if(side<0)return err("Choisissez un monstre.");if(l.length<2)return err("Il faut au moins deux prénoms.");
  if(new Set(l.map(x=>x.toLowerCase())).size<l.length)return err("Deux joueurs ont le même prénom.");
  err("");NG.store.set("monstres.noms",l);room.send({t:"team",names:l,side});
};
$("tundo").onclick=()=>room.send({t:"team",undo:true});

/* ---------- Avant une manche ---------- */
function ready(fresh){
  const t=g.team,l=g.last,c=M_MON[g.side[t]];
  $("rlast").innerHTML=l?`<p class="last" style="--c:${M_MON[g.side[l.w]].c}">${l.w===t?"Manche gagnée !":l.how==="ko"?"Votre monstre est au tapis.":"Manche perdue."} ${l.how==="temps"?`Énergie : ${l.hp[t]} contre ${l.hp[1-t]}.`:l.how==="subite"?"Le dernier coup a décidé.":""}</p>`:"";
  $("rtitle").innerHTML=`Manche ${g.round+1} <small>${g.need>1?`${c.n} : ${g.wins[t]}, ${M_MON[g.side[1-t]].n} : ${g.wins[1-t]}`:c.n}</small>`;
  $("rroles").innerHTML=rolesOf(g.names[t],g.round).map(([r,n])=>`<div>${svg(M_ICO[M_ROLE[r].i])}<b>${esc(n)}</b><span><strong>${M_ROLE[r].n}</strong> : ${M_ROLE[r].t}.</span></div>`).join("");
  $("rnote").textContent="L’adversaire ne se voit que sur la ville.";
  const b=$("rgo"),set=()=>{const w=g.ready[t];b.disabled=w||g.fall>1500;b.textContent=w?"On attend l’autre équipe":"Prêts !"};set();
  clearTimeout(fallT);if(g.fall>1500)fallT=setTimeout(()=>{if(g&&g.phase==="pret"){g.fall=0;set()}},g.fall-1400);
  show("ready");
}
$("rgo").onclick=()=>{NG.tap(12);Son("clic");room.send({t:"ready",r:g.round})};
document.querySelectorAll(".leave").forEach(b=>NG.quit(b,()=>room.leave()));["bquit","gquit"].forEach(i=>NG.quit($(i),()=>room.leave()));

/* ---------- Fin ---------- */
function end(){
  const t=g.team,o=1-t;
  $("eimg").innerHTML=g.gone||!g.names[t]?"":monImg(g.side[g.winner],g.winner===t?"big":"big lose");
  $("etitle").textContent=g.gone?"Partie arrêtée":g.winner===t?"La ville est à vous !":M_MON[g.side[o]].n+" garde la ville";
  $("etext").textContent=g.gone?"Un téléphone a quitté la partie.":`${g.wins[t]} manche${g.wins[t]>1?"s":""} à ${g.wins[o]}. Pour rejouer, touchez « Rejouer » sur la ville.`;
  $("est").innerHTML=g.gone||!g.names[o]||!g.names[t]?"":`<tr><td></td>${[t,o].map(k=>`<th style="color:${M_MON[g.side[k]].d}">${M_MON[g.side[k]].n}</th>`).join("")}</tr>`+[["Coups portés","coups"],["Bâtiments détruits","immeubles"],["Immeubles lancés","lancers"],["Souffles","souffles"],["Hélicoptères chassés","helicos"]].map(([n,k])=>`<tr><td>${n}</td><td>${g.st[t][k]}</td><td>${g.st[o][k]}</td></tr>`).join("");
  show("end");
}
$("equit").onclick=()=>room.leave();
function record(){
  if(!room.once(room.state().gid))return;const pts={},x={};
  g.names.forEach((l,t)=>l.forEach(n=>{pts[n]=g.wins[t];x[n]={m:1,immeubles:g.st[t].immeubles,lancers:g.st[t].lancers,coups:g.st[t].coups}}));NG.saveGame("monstres",pts,x);
}
/** K.-O. : les immeubles tombent sur le téléphone des perdants. */
function rubble(){
  if(NG.calm())return;const c=document.createElement("canvas"),x=c.getContext("2d"),w=c.width=innerWidth,h=c.height=innerHeight,n=Math.ceil(w/52),top=Array(n).fill(h);c.className="rubble";document.body.appendChild(c);Son("ko");
  const l=Array.from({length:n*4},(_,i)=>({c:i%n,y:-80-Math.random()*h*1.100,v:200,r:(Math.random()-.5)*1.4,k:Math.random()*4-2,f:["#fbe3bf","#f7a58a","#8fd3c4","#8bb8ea","#f3c65f"][i%5]}));let t0=0,last=0;
  (function step(t){t0=t0||t;const d=Math.min(.04,(t-last)/1000||.016);last=t;x.clearRect(0,0,w,h);const age=(t-t0)/1000;c.style.opacity=Math.min(1,Math.max(0,(4-age)*1.500));
    l.forEach(p=>{if(!p.on){p.v+=1500*d;p.y+=p.v*d;p.r+=p.k*d;if(p.y>top[p.c]-26){p.y=top[p.c]-26;top[p.c]-=48;p.on=true;NG.tap(14)}}x.save();x.translate(p.c*52+26,p.y);x.rotate(p.r);x.fillStyle=p.f;x.fillRect(-24,-28,48,56);x.fillStyle="#fff6e6";x.fillRect(-27,-32,54,7);x.fillStyle="#26304f";for(let i=0;i<4;i++)x.fillRect(i%2?5:-17,i>1?6:-17,12,14);x.restore()});
    if(age<4&&c.isConnected)requestAnimationFrame(step);else c.remove()})(performance.now());
}

const LEVEL=["Première sortie","Grand fracas"];
room=NG.salon({
  game:"monstres",min:3,only:true,setup:$("setup"),show,
  table:{create:"Ce téléphone est la ville",join:"Ce téléphone commande un monstre",wait:"La partie se lance depuis la ville"},
  options:()=>({level:NG.opt("monstres.level",0),wins:NG.opt("monstres.wins",2)}),
  describe:o=>`Niveau « ${LEVEL[o.level]} », ${o.wins>1?"deux manches gagnantes, environ 12 minutes":"une seule manche, environ 4 minutes"}. Il faut un téléphone par équipe, en plus de la ville.`,
  onReply:m=>{if(m.t==="double")$("terr").textContent="Ce prénom est déjà dans l’autre équipe.";if(m.t==="loin")Manette.hint("Aucun immeuble assez près")},
  onState,onLeave:()=>{Plateau.stop();Manette.stop();g=null;phase="";clearTimeout(fallT);$("pause").classList.add("hide");document.querySelectorAll(".rubble").forEach(e=>e.remove())}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Deux monstres géants se disputent une ville. Un monstre sans énergie perd la manche.",
    pas:[
      ["Installez-vous","Le premier téléphone, posé au milieu, est la ville. Chaque équipe tient un autre téléphone à deux : une moitié pour les jambes, l’autre pour les bras."],
      ["Les jambes","Tirez le pied dans la direction voulue. Le monstre écrase les maisons en marchant. « Bond » saute par-dessus un coup et secoue tout à l’arrivée, toutes les 5 secondes."],
      ["Les bras","Touchez à gauche ou à droite pour donner un coup de poing, des deux côtés à la fois pour un coup de marteau. Tenez le doigt posé pour bloquer."]
    ],
    plus:[
      ["Lancer un immeuble","Approchez-vous d’un bâtiment, balayez vers le bas pour l’arracher, visez avec les jambes, puis balayez vers le haut."],
      ["Un monstre à terre","Un monstre touché tombe : tapez vite, tous ensemble, pour le relever. Une tour peut servir d’abri."],
      ["Le souffle","Détruire la ville et prendre des coups remplit la rage. Quand elle est pleine, tenez les deux boutons en même temps, une personne dans chaque moitié, puis visez avec les jambes."],
      ["L’armée","Elle envoie un hélicoptère. D’un geste, renvoyez-le chez l’adversaire."],
      ["Après 3 minutes","Celui qui a le plus d’énergie gagne."]
    ]
  },
  options:[{id:"monstres.level",label:"Niveau",def:0,choices:LEVEL.map((l,i)=>[i,l])},{id:"monstres.wins",label:"Manches à gagner",def:2,choices:[[1,"Une"],[2,"Deux"]]}],
  onChange:()=>{if(room)room.sync()}
});
