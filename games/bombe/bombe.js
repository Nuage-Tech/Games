let C = [];  /* chargé depuis data/bombe.json */
let P=[],cur=0,prev=-1,left=0,end=0,timer,scores={},last=-1,ctx,session=NuageGames.session("bombe");
const $=id=>document.getElementById(id);
const show=id=>["setup","play","pause","over"].forEach(s=>$(s).classList.toggle("hide",s!==id));
NuageGames.playerSetup({players:P,min:2,onAdd:p=>scores[p]=scores[p]||0});
const beep=NuageGames.beep;/* bip commun : respecte le réglage Son */
function round(){
  let n;do{n=Math.floor(Math.random()*C.length)}while(n===last);last=n;
  $("cat").textContent=C[n];cur=Math.floor(Math.random()*P.length);prev=-1;document.body.classList.remove("boom");
  left=(15+Math.random()*30)*1000*({courte:.6,normale:1,longue:1.6}[NuageGames.opt("meche","normale")]||1);burn();
}
/* Allume (ou rallume après un temps mort) la mèche pour les « left » millisecondes restantes */
function burn(){
  $("who").textContent="👉 "+P[cur];show("play");NuageGames.keepAwake(true);
  let nextBeep=Date.now();end=nextBeep+left;
  clearInterval(timer);
  timer=setInterval(()=>{
    const now=Date.now(),rest=end-now;
    if(rest<=0){clearInterval(timer);boom();return}
    if(now>=nextBeep){beep(rest<4000?900:600,.08);nextBeep=now+Math.max(120,rest/10)}
  },40);
}
function boom(){
  NuageGames.keepAwake(false);scores[P[cur]]++;P.forEach((p,i)=>session.add(p,{m:1,boum:i===cur?1:0}));beep(90,.9);document.body.classList.add("boom");
  $("loser").textContent=P[cur];NuageGames.announce("Boum ! La bombe a explosé chez "+P[cur]);
  $("scores").innerHTML="💥 explosions : "+P.map(p=>`${NuageGames.esc(p)} ${scores[p]}`).join(" · ");
  show("over");
}
$("pass").onclick=()=>{prev=cur;cur=(cur+1)%P.length;$("who").textContent="👉 "+P[cur]};
/* Temps mort : la mèche garde son temps restant. Si la réponse est refusée, la bombe revient au joueur précédent. */
$("hold").onclick=()=>{
  left=Math.max(0,end-Date.now());clearInterval(timer);
  $("pcat").textContent=$("cat").textContent;
  $("resume").textContent="▶ Reprendre avec "+P[cur];
  $("refuse").classList.toggle("hide",prev<0);
  if(prev>=0)$("refuse").textContent="↩ Réponse refusée : retour à "+P[prev];
  show("pause");$("resume").focus();NuageGames.announce("Temps mort, la mèche est arrêtée");
};
$("resume").onclick=burn;
$("refuse").onclick=()=>{cur=prev;prev=-1;burn()};
$("start").onclick=()=>{session.end();P.forEach(p=>scores[p]=0);round()};
$("again").onclick=round;
$("menu").onclick=()=>show("setup");
NuageGames.panel({
  rules:'Une catégorie s\u2019affiche : chacun son tour donne une réponse puis passe le téléphone. La mèche est aléatoire : celui qui tient la bombe quand elle explose perd la manche.\nEn cas de litige, « Temps mort » arrête la mèche. Si la réponse est refusée, la bombe revient au joueur précédent.',
  options:[{id:'meche',label:'Longueur de la mèche',def:'normale',choices:[['courte','Courte'],['normale','Normale'],['longue','Longue']]}]
});
NuageGames.boot('data/bombe.json', function(d){ C = d.items.map(function(i){return i.text}) });
