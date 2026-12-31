let C = [];  /* chargé depuis data/10secondes.json */
let cur,last=-1,n=0,t=10,timer,wins=0,total=0,player="";
const session=NuageGames.session("10secondes");
const who=NuageGames.who([...document.querySelectorAll("[data-who]")]);
const $=id=>document.getElementById(id);
/* Objectif effectif selon la difficulté choisie (normal = valeur du fichier de données) */
const MULT={facile:.7,normal:1,difficile:1.3};
const tg=()=>Math.max(3,Math.round(cur[1]*(MULT[NuageGames.opt("diff","normal")]||1)));
const show=id=>["home","count","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function pick(){let k;do{k=Math.floor(Math.random()*C.length)}while(k===last);last=k;cur=C[k];
  $("cat").textContent=cur[0];$("tgt").textContent=tg();show("home")}
$("other").onclick=pick;$("again").onclick=pick;
/* Décompte « 3, 2, 1 » avant le départ */
$("go").onclick=()=>{
  let c=3;const beat=()=>{$("cn").textContent=c;NuageGames.beep(500,.09);NuageGames.tap(15);NuageGames.fx($("cn"),[{transform:"scale(1.6)",opacity:0},{transform:"none",opacity:1}],260)};
  $("cat3").textContent=cur[0];show("count");beat();
  clearInterval(timer);timer=setInterval(()=>{c--;if(c>0)beat();else{clearInterval(timer);NuageGames.beep(900,.2);play()}},700);
};
function play(){n=0;player=who.name();$("n").textContent=0;$("cat2").textContent=cur[0];$("tgt2").textContent=tg();show("play");NuageGames.keepAwake(true);
  const end=Date.now()+10000;$("t").className="timer";$("play").classList.remove("full");
  clearInterval(timer);timer=setInterval(()=>{const r=end-Date.now();
    if(r<=0){clearInterval(timer);$("t").textContent="0.0";finish();return}
    $("t").textContent=(r/1000).toFixed(1);$("t").classList.toggle("low",r<3000)},50)}
$("tap").onclick=()=>{
  n++;$("n").textContent=n;NuageGames.tap(15);
  /* une onde part du bouton ; le stade s'allume quand l'objectif est atteint */
  const o=document.createElement("i");o.className="wave";$("tap").parentNode.prepend(o);
  const a=NuageGames.fx(o,[{transform:"scale(1)",opacity:.7},{transform:"scale(1.6)",opacity:0}],500);if(a)a.onfinish=()=>o.remove();else o.remove();
  NuageGames.fx($("n"),[{transform:"scale(1.35)"},{transform:"none"}],160);
  if(n===tg()){$("play").classList.add("full");NuageGames.tap([30,40,30])}
};
function finish(){
  total++;NuageGames.keepAwake(false);NuageGames.signal("Temps écoulé !");const ok=n>=tg();if(ok)wins++;
  session.add(player,{m:1,ok:ok?1:0,ko:ok?0:1,cites:n,"^record":n});
  $("sc").textContent=wins;$("tot").textContent=total;
  $("res").textContent=ok?"Objectif atteint !":"Raté !";$("res").className="big "+(ok?"win":"lose");
  $("nb").textContent=n;$("detail").textContent=(n>1?"éléments cités":"élément cité")+" sur "+tg()+" demandés";show("end");if(ok)NuageGames.confetti(["#c6ff3d","#ff6b4a","#f2fff9"])}
NuageGames.panel({
  rules:{
    but:"Citer assez d’éléments en 10 secondes pour atteindre l’objectif.",
    pas:[
      ["","Une catégorie, un objectif, puis le décompte « 3, 2, 1 »."],
      ["","L’arbitre touche +1 à chaque élément cité à voix haute pendant les 10 secondes."],
      ["","Réussi si le total atteint l’objectif."]
    ]
  },
  options:[{id:'diff',label:'Difficulté (objectif)',def:'normal',choices:[['facile','Facile (−30 %)'],['normal','Normal'],['difficile','Difficile (+30 %)']]}],
  onChange:function(){ if(cur&&!$('home').classList.contains('hide')) $('tgt').textContent=tg(); }
});
NuageGames.boot('data/10secondes.json', function(d){ C = d.items.map(function(i){return [i.text,i.target]}); pick(); });
