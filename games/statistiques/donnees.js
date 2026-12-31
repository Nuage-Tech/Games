/* Page « Tes données » : ce qui est gardé, le comptage et l'effacement. Toute donnée ajoutée au serveur (server/src/registre-regles.js) doit y figurer. */
const NG=NuageGames,esc=NG.esc,CODES=NG.codes,$=id=>document.getElementById(id);
const WHY={inconnu:"Ce code n’existe pas, ou il est déjà effacé.",trop:"Trop d’essais d’ici. Réessaie dans une heure.",reseau:"Impossible de joindre le serveur. Vérifie ta connexion à Internet : rien n’a été effacé.",panne:"Le serveur ne répond pas bien : rien n’a été effacé. Réessaie dans un instant."};
let sure="",busy=false,msg="",bad=false;      /* sure : code dont l'effacement attend une confirmation */
function draw(){
  const l=CODES.noms(),off=busy?" disabled":"",ask=c=>`<p><b>Effacer pour toujours ce code et ses parties sur notre serveur ?</b> Les statistiques déjà sur un téléphone y restent.</p><button type="button" class="danger" data-ok="${esc(c)}"${off}>${busy?"Effacement…":"Oui, tout effacer"}</button><button type="button" class="soft" data-non>Annuler</button>`;
  $("efface").innerHTML=`<h3>Tout effacer</h3><p>L’effacement sur notre serveur est immédiat et définitif.</p>`+(sure?ask(sure):l.map(n=>`<button type="button" class="danger" data-code="${CODES.of(n).code}">Effacer les données de ${esc(n)}</button>`).join("")+
    `<form><label for="code">${l.length?"Un autre code à effacer":"Code joueur à effacer"}</label><input id="code" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX"><button class="soft">Effacer ce code</button></form>`)+`<p class="cmsg${bad?" bad":""}" role="status">${esc(msg)}</p>`;
}
const say=(t,b)=>{msg=t;bad=!!b;draw()};
$("efface").onclick=e=>{
  const b=e.target.closest("button");if(!b||busy)return;
  if(b.dataset.code){sure=b.dataset.code;say("")}
  else if(b.dataset.non!==undefined){sure="";say("")}
  else if(b.dataset.ok){busy=true;draw();CODES.effacer(sure).then(why=>{busy=false;sure="";say(why?WHY[why]:"C’est effacé.",why)})}
};
$("efface").onsubmit=e=>{e.preventDefault();const v=$("code").value;if(v.replace(/[\s-]/g,"").length!==12)return say("Le code a 12 signes.",1);sure=v;say("")};
$("mesure").checked=NG.store.get("mesure",true);
$("mesure").onchange=e=>{NG.store.set("mesure",e.target.checked);if(!e.target.checked)NG.store.set("envoi",NG.store.get("envoi",[]).filter(x=>x.quoi==="note"))};
draw();
