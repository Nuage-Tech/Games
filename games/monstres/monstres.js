/* Monstres en ville : une ville et deux télécommandes de monstre. Le serveur arbitre (server/src/jeux/monstres.js), ce fichier choisit l'écran. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=x=>{const el=typeof x==="string"?$(x):x,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!same)scrollTo(0,0)};
let g=null,room=null,phase="",fallT=0;
$("jump").insertAdjacentHTML("beforeend",svg(M_ICO.bond)+"<b>Bond</b>");["hold0","hold1"].forEach(i=>{$(i).innerHTML=`<i></i>${svg(M_ICO.souffle)}<b>Tenez !</b>`});$("knob").innerHTML=svg(M_ICO.pied);

function onState(st){
  g=st.g;monCotes(g);const id=g.phase+g.round,fresh=id!==phase,was=phase;phase=id;
  const away=g.off.findIndex(Boolean),p=$("pause");p.classList.toggle("hide",!g.paused);
  if(g.paused)$("ptext").textContent=(away===0?"Le téléphone de la ville":away===g.team+1?"Votre téléphone":g.names[away-1]?`Le téléphone de l’équipe ${g.names[away-1].join(", ")}`:"Un téléphone")+" n’est plus connecté. La partie reprend dès qu’il revient.";
  if(st.me===0){if(fresh&&g.phase==="duel")NG.mesure.debut();if(g.phase==="end"&&!g.gone){record();if(fresh)NG.mesure.fin()}Plateau.state(st);if(fresh&&g.phase==="end"&&was&&!g.gone)setTimeout(()=>{if(g&&g.phase==="end")NG.confetti([mon(g.side[g.winner]).c,"#ffd21f","#fff"],70)},2200);return}
  if(g.phase==="duel"){show("ready");Manette.state(st);return}
  Manette.stop();if(g.phase!=="equipes")Cuve.stop();
  if(fresh&&was.startsWith("duel")&&g.last){if(g.last.w===g.team){Son("victoire");cri(g.side[g.team]);NG.confetti([mon(g.side[g.team]).c,"#ffd21f","#fff"],50)}else if(g.last.how==="ko")rubble()}
  ({equipes:team,pret:ready,end})[g.phase](fresh);
}

/* ---------- Votre équipe ---------- */
let look=null,moi=Pieces.verifier(NG.store.get("monstres.moi",null)),atelier=false,vu="",creeLe=0;   /* look : 0, 1 ou "moi" ; moi : dernier monstre inventé sur ce téléphone */
const libre=l=>l==="moi"||g.look[1-g.team]!==l;
function team(fresh){
  const me=g.names[g.team];
  if(fresh){NG.store.get("monstres.noms",[]).slice(0,3).forEach((n,i)=>{if(!$("n"+i).value)$("n"+i).value=n});$("terr").textContent="";vu=JSON.stringify(g.atelier.r)}
  if(look===null||!libre(look))look=libre(0)?0:1;
  if(!me&&atelier)return forge();
  atelier=false;Cuve.stop();
  $("tform").classList.toggle("hide",!!me);$("twait").classList.toggle("hide",!me);
  if(me)$("twtext").innerHTML=`${monImg(g.side[g.team],"big")}<b>${mon(g.side[g.team]).n} : ${me.map(esc).join(", ")}</b><br>On attend l’autre équipe. Installez-vous du côté de votre monstre.`;
  const m=moi&&monDe(moi);
  $("mons").innerHTML=M_MON.map((t,i)=>`<button type="button" role="radio" aria-checked="${look===i}" data-w="${i}" style="--c:${t.c};--d:${t.d}" ${libre(i)?"":"disabled"}>${monImg(t)}<span>${t.n}</span></button>`).join("")
    +`<button type="button" ${m?`role="radio" aria-checked="${look==="moi"}"`:""} data-w="moi" class="moi${m?"":" vide"}" style="--c:${m?m.c:"#ff4fa3"};--d:${m?m.d:"#6a2fd0"}">${m?monImg(m):M_OEUF}<span${m?` style="font-size:${Math.min(1.35,12/m.n.length).toFixed(2)}rem"`:""}>${m?m.n:"Inventez le vôtre !"}</span></button>${m?'<button type="button" id="autre" class="autre">Inventer un autre monstre</button>':""}`;
  $("tgo").textContent="C’est nous !";show("team");
}
$("mons").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;Son("clic");
  if(b.id==="autre"||(b.dataset.w==="moi"&&!moi))return ouvrir();
  look=b.dataset.w==="moi"?"moi":+b.dataset.w;const m=look==="moi"?monDe(moi):M_MON[look];cri(m,700);team();NG.fx($("mons").querySelector(`[data-w="${look}"]`).firstElementChild,[{transform:"scale(1)"},{transform:"scale(1.18) rotate(-5deg)"},{transform:"scale(1.05) rotate(4deg)"},{transform:"none"}],520);
};

/* ---------- L'atelier : une phrase, et le monstre se construit ---------- */
/** Le monstre qui tourne sur lui-même. Rien ne tourne quand l'écran est fermé. */
const Cuve=(()=>{
  let S,essai=false,raf=0,rec=null,p=null,last=0,T=0,n=-1;const cv=$("bete");
  function frame(ts){
    raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||.016);last=ts;T+=dt;S.begin();
    S.push().move(0,-.14,0).size(3.9,.28,3.9);S.tube("#1c1a33");S.pop();S.push().move(0,-.02,0).size(3.5,.06,3.5);S.tube("#ffc61a");S.pop();
    if(rec){
      p.t=T;if(p.born<1){p.born=Math.min(1,p.born+dt*.55);const k=Math.floor(p.born*8);if(k!==n){n=k;Son("piece");NG.tap(12)}if(p.born>=1){p.crie=1.1;cri(monDe(rec),1);NG.tap(120)}}
      if(p.crie>0)p.crie-=dt;p.mouth+=((p.crie>0?.95:.1)-p.mouth)*Math.min(1,dt*9);p.squash=p.crie>0?.05*Math.sin(T*38):0;p.a=(NG.calm()?1.05:1.1+Math.sin(T*.7)*.75);p.arm=[Math.max(0,Math.sin(T*1.700))*.25,Math.max(0,-Math.sin(T*1.700))*.25];
      Monde.monster(S,rec,p);
    }else for(let i=0;i<26;i++){const q=(T*.7+i/26)%1,a=i*2.400+T*3,r=1.700*(1-q*.75),c=["#ffc61a","#ff4fa3","#3fe0ff","#8dff3a"][i%4];S.push().move(Math.cos(a)*r,q*3,Math.sin(a)*r).size(.3*(1-q)+.12);S.ball(c,3);S.pop()}
    S.end({x:0,y:1.620,z:0,yaw:0,dist:Math.max(7.9,6.2*cv.height/cv.width),pitch:.24,fov:.72},{clear:[.11,.1,.2,1],time:T});
  }
  return{
    montre(r,neuf){
      if(!essai){essai=true;try{S=Scene(cv)}catch(e){S=null}if(!S)cv.classList.add("hide")}
      rec=r;n=-1;if(r)p=Object.assign(Monde.pose(),{born:neuf&&S&&!NG.calm()?0:1,crie:0});if(!S){if(r&&neuf)cri(monDe(r),1);return}
      const b=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=Math.max(2,b.width*d);cv.height=Math.max(2,b.height*d);if(!raf){last=0;raf=requestAnimationFrame(frame)}
    },
    stop(){cancelAnimationFrame(raf);raf=0;rec=null}
  };
})();
const IDEES=["Une pieuvre en colère avec des cornes et un chapeau","Un poulet robot qui crache du feu","Un camembert géant avec des lunettes de soleil","Une mamie araignée à six yeux","Un lapin pirate avec des ailes","Une licorne boxeuse rose et noire","Un escargot volcan qui déteste le bruit","Un dinosaure cuisinier vert à pois rouges","Un squelette en cape avec une moustache","Une baleine à roulettes qui fait des bulles","Un cyclope tout mou qui pue","Un dragon en bonnet de laine"];
let idee=Math.random()*IDEES.length|0,etat="";
const ouvrir=()=>{atelier=true;etat="";vu=JSON.stringify(g.atelier.r);$("ferr").textContent="";team()};
function forge(){
  const a=g.atelier,s=JSON.stringify(a.r);
  if(!a.on&&s!==vu&&a.r){vu=s;moi=Pieces.verifier(a.r);NG.store.set("monstres.moi",moi);etat="neuf"}
  else if(etat==="naît"&&!a.on)etat="";
  if(a.on)etat="naît";
  const ne=etat==="neuf",on=etat==="naît",neuf=ne&&creeLe!==s;if(neuf)creeLe=s;
  $("cuve").classList.toggle("hide",!ne&&!on);$("fform").classList.toggle("hide",ne||on);$("fok").classList.toggle("hide",!ne);$("fback").classList.toggle("hide",ne||on);$("fiche").classList.toggle("on",ne);
  $("forge").querySelector("h2").textContent=ne?"Voici votre monstre":on?"Votre monstre prend forme":"Inventez votre monstre";
  $("fgo").disabled=a.n<=0;$("fnon").classList.toggle("hide",a.n<=0);if(a.n<=0&&!ne)$("ferr").textContent="Vous avez déjà inventé huit monstres pour cette partie.";
  show("forge");
  if(ne){const m=monDe(moi);$("cuve").style.setProperty("--c",m.c);$("fnom").textContent=m.n;$("fcri").textContent=`« ${m.cri} »`;$("fatt").innerHTML=`Attaque spéciale : <strong>${m.att}</strong>`}
  if(on){$("fnom").textContent="";$("fcri").textContent="";$("fatt").textContent=""}
  if(neuf||(on&&!$("cuve").on_))Cuve.montre(ne?moi:null,neuf);$("cuve").on_=on;if(!ne&&!on)Cuve.stop();
}
$("fidee").onclick=()=>{$("fd").value=IDEES[idee++%IDEES.length];Son("clic")};
$("fform").onsubmit=e=>{e.preventDefault();const d=$("fd").value.trim();if(d.length<3)return $("ferr").textContent="Décrivez votre monstre en quelques mots.";$("ferr").textContent="";document.activeElement?.blur();Son("charge");room.send({t:"invente",d})};
$("foui").onclick=()=>{look="moi";atelier=false;cri(monDe(moi),1);team()};
$("fnon").onclick=()=>{etat="";forge()};
$("fretour").onclick=()=>{atelier=false;team()};
$("tform").onsubmit=e=>{
  e.preventDefault();const l=[0,1,2].map(i=>$("n"+i).value.trim()).filter(Boolean),err=t=>{$("terr").textContent=t};
  if(l.length<2)return err("Il faut au moins deux prénoms.");
  if(new Set(l.map(x=>x.toLowerCase())).size<l.length)return err("Deux joueurs ont le même prénom.");
  err("");NG.store.set("monstres.noms",l);room.send({t:"team",names:l,look:look==="moi"?moi:look,...(look==="moi"?{}:{side:look})});
};
$("tundo").onclick=()=>room.send({t:"team",undo:true});

/* ---------- Avant une manche ---------- */
function ready(fresh){
  const t=g.team,l=g.last,c=mon(g.side[t]);
  $("rlast").innerHTML=l?`<p class="last" style="--c:${mon(g.side[l.w]).c}">${l.w===t?"Manche gagnée !":l.how==="ko"?"Votre monstre est au tapis.":"Manche perdue."} ${l.how==="temps"?`Énergie : ${l.hp[t]} contre ${l.hp[1-t]}.`:l.how==="subite"?"Le dernier coup a décidé.":""}</p>`:"";
  $("rtitle").innerHTML=`Manche ${g.round+1} <small>${g.need>1?`${c.n} : ${g.wins[t]}, ${mon(g.side[1-t]).n} : ${g.wins[1-t]}`:c.n}</small>`;
  $("rroles").innerHTML=rolesOf(g.names[t],g.round).map(([r,n])=>`<div>${svg(M_ICO[M_ROLE[r].i])}<b>${esc(n)}</b><span><strong>${M_ROLE[r].n}</strong> : ${M_ROLE[r].t}.</span></div>`).join("");
  $("rnote").textContent="De loin, l’adversaire ne se voit que sur la ville.";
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
  $("etitle").textContent=g.gone?"Partie arrêtée":g.winner===t?"La ville est à vous !":mon(g.side[o]).n+" garde la ville";
  $("etext").textContent=g.gone?"Un téléphone a quitté la partie.":`${g.wins[t]} manche${g.wins[t]>1?"s":""} à ${g.wins[o]}. Pour rejouer, touchez « Rejouer » sur la ville.`;
  $("est").innerHTML=g.gone||!g.names[o]||!g.names[t]?"":`<tr><td></td>${[t,o].map(k=>`<th style="color:${mon(g.side[k]).d}">${mon(g.side[k]).n}</th>`).join("")}</tr>`+[["Coups portés","coups"],["Bâtiments détruits","immeubles"],["Immeubles lancés","lancers"],["Souffles","souffles"],["Hélicoptères chassés","helicos"]].map(([n,k])=>`<tr><td>${n}</td><td>${g.st[t][k]}</td><td>${g.st[o][k]}</td></tr>`).join("");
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
  onState,onLeave:()=>{Plateau.stop();Manette.stop();Cuve.stop();atelier=false;g=null;phase="";clearTimeout(fallT);$("pause").classList.add("hide");document.querySelectorAll(".rubble").forEach(e=>e.remove())}
});
if(!room)$("setup").insertAdjacentHTML("beforeend",'<p class="note">Le serveur de jeu n’est pas disponible pour le moment.</p>');
NG.panel({
  rules:{
    but:"Deux monstres géants se disputent une ville. Un monstre sans énergie perd la manche.",
    pas:[
      ["Votre monstre","Prenez un monstre tout prêt, ou décrivez le vôtre en une phrase : le jeu le construit et lui invente un nom, un cri et une attaque. Tous les monstres ont la même force."],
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
