let C = [];  /* chargé depuis data/10secondes.json */
let cur,last=-1,n=0,t=10,timer,wins=0,total=0,player="";
const session=NuageGames.session("10secondes");
const who=NuageGames.who([...document.querySelectorAll("[data-who]")]);
const $=id=>document.getElementById(id);
/* Objectif effectif selon la difficulté choisie (normal = valeur du fichier de données) */
const MULT={facile:.7,normal:1,difficile:1.3};
const tg=()=>Math.max(3,Math.round(cur[1]*(MULT[NuageGames.opt("diff","normal")]||1)));
const show=id=>["home","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function pick(){let k;do{k=Math.floor(Math.random()*C.length)}while(k===last);last=k;cur=C[k];
  $("cat").textContent=cur[0];$("tgt").textContent=tg();show("home")}
$("other").onclick=pick;$("again").onclick=pick;
$("go").onclick=()=>{n=0;player=who.name();$("n").textContent=0;$("cat2").textContent=cur[0];$("tgt2").textContent=tg();show("play");NuageGames.keepAwake(true);
  const end=Date.now()+10000;$("t").className="timer";
  clearInterval(timer);timer=setInterval(()=>{const r=end-Date.now();
    if(r<=0){clearInterval(timer);$("t").textContent="0.0";finish();return}
    $("t").textContent=(r/1000).toFixed(1);$("t").classList.toggle("low",r<3000)},50)};
$("tap").onclick=()=>{n++;$("n").textContent=n};
function finish(){
  total++;NuageGames.keepAwake(false);NuageGames.signal("Temps écoulé !");const ok=n>=tg();if(ok)wins++;
  session.add(player,{m:1,ok:ok?1:0,ko:ok?0:1,cites:n,"^record":n});
  $("sc").textContent=wins;$("tot").textContent=total;
  $("res").textContent=ok?"🎉 Réussi !":"😬 Raté…";$("res").className="big "+(ok?"win":"lose");
  $("detail").textContent=n+" élément"+(n>1?"s":"")+" cité"+(n>1?"s":"")+" sur "+tg()+" demandés.";show("end")}
NuageGames.panel({
  rules:'Une catégorie, un objectif : l\u2019arbitre touche +1 à chaque élément cité à voix haute pendant les 10 secondes.\nRéussi si le total atteint l\u2019objectif.',
  options:[{id:'diff',label:'Difficulté (objectif)',def:'normal',choices:[['facile','Facile (−30 %)'],['normal','Normal'],['difficile','Difficile (+30 %)']]}],
  onChange:function(){ if(cur&&!$('home').classList.contains('hide')) $('tgt').textContent=tg(); }
});
NuageGames.boot('data/10secondes.json', function(d){ C = d.items.map(function(i){return [i.text,i.target]}); pick(); });
