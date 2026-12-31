let D = [];  /* chargé depuis data/personnagemystere.json */
let order=[],i=0,score=0,t=60,timer,log=[],armed=false,tilt=0,found=0,player="";
const session=NuageGames.session("personnagemystere");
const who=NuageGames.who([...document.querySelectorAll("[data-who]")],{label:"Qui devine ?"});
const $=id=>document.getElementById(id);
const show=id=>["home","count","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const shuffle = NuageGames.shuffle;
function cur(){if(i>=order.length){order=shuffle(D.map((_,k)=>k));i=0}return D[order[i]]}
/* Le nom prend toute la place disponible, pour être lu de loin */
function show1(){
  const e=$("nm");e.textContent=cur();
  let s=Math.min(150,innerHeight*.3);do{e.style.fontSize=s+"px";s-=4}while(s>26&&(e.scrollWidth>e.clientWidth||e.offsetHeight>e.parentNode.clientHeight-48));
}
window.addEventListener("resize",()=>{if(!$("play").classList.contains("hide"))show1()});
function mark(ok){
  log.push([ok,cur()]);NuageGames.tap(ok?20:8);if(ok){score++;found++;$("sc").textContent=score}
  document.body.className=ok?"good":"pass";setTimeout(()=>document.body.className="",420);
  i++;show1();
}
$("ok").onclick=()=>mark(true);$("skip").onclick=()=>mark(false);
function begin(){
  if(!order.length)order=shuffle(D.map((_,k)=>k));
  /* iOS 13+ : l'accès à l'inclinaison exige une autorisation, demandée ici (geste de l'utilisateur) */
  if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==="function"){try{DeviceOrientationEvent.requestPermission().catch(()=>{})}catch(e){}}
  log=[];found=0;player=who.name();let c=3;$("cn").textContent=c;show("count");const beat=()=>NuageGames.fx($("cn"),[{transform:"scale(1.7)",opacity:0},{transform:"none",opacity:1}],280);beat();
  const x=setInterval(()=>{c--;if(c>0){$("cn").textContent=c;beat()}else{clearInterval(x);run()}},900);
}
function run(){
  const DUR=NuageGames.opt("duree",60);t=DUR;$("t").textContent=t;show("play");show1();NuageGames.keepAwake(true);
  /* décompte calculé sur l'horloge (Date.now) : exact même si le navigateur ralentit les minuteurs */
  const end=Date.now()+DUR*1000;
  clearInterval(timer);timer=setInterval(()=>{t=Math.max(0,Math.ceil((end-Date.now())/1000));NuageGames.text($("t"),t);if(t<=0){clearInterval(timer);finish()}},200);
}
function finish(){NuageGames.keepAwake(false);NuageGames.signal("Temps écoulé !");session.add(player,{m:1,mots:found,"^record":found});$("final").textContent=found+" trouvé"+(found>1?"s":"");
  const part=(ok,t)=>{const l=log.filter(x=>x[0]===ok);return l.length?`<h3>${t}</h3>`+l.map(x=>`<p class="${ok?"":"no"}">${NuageGames.esc(x[1])}</p>`).join(""):""};
  $("log").innerHTML=(player?`<h3>Dans le rôle principal</h3><p>${NuageGames.esc(player)}</p>`:"")+part(true,"Avec, par ordre d’apparition")+part(false,"Coupés au montage")||"<h3>Personne à l’affiche cette fois</h3>";show("end");$("screen").scrollTop=0;if(found)NuageGames.confetti(["#ffe14d","#35d07f","#c2166e","#fff"])}
$("go").onclick=begin;$("again").onclick=begin;

/* Bonus : inclinaison du téléphone (bas = trouvé, haut = passer), si disponible */
let lock=false;
window.addEventListener("deviceorientation",e=>{
  if($("play").classList.contains("hide")||e.gamma==null)return;
  const g=e.beta;/* 90 = vertical */
  if(lock){if(g>60&&g<120)lock=false;return}
  if(g>=120){lock=true;mark(true)}else if(g<=45){lock=true;mark(false)}
});
NuageGames.panel({
  rules:{
    but:"Deviner le personnage affiché sur ton front.",
    pas:[
      ["","Le joueur place le téléphone sur son front, écran tourné vers les autres."],
      ["","Il pose des questions auxquelles on répond oui ou non."],
      ["","Les autres valident (Trouvé) ou passent."]
    ],
    plus:[
      ["Sans toucher l’écran","Sur téléphone, incliner vers le bas valide, vers le haut passe (autorisation demandée sur iPhone)."]
    ]
  },
  options:[{id:'duree',label:'Durée du tour',def:60,choices:[[45,'45 secondes'],[60,'60 secondes'],[90,'90 secondes']]}],
  onChange:function(id,v){ $('dur').textContent=v; }
});
$('dur').textContent=NuageGames.opt('duree',60);
NuageGames.boot('data/personnagemystere.json', function(d){ D = d.items.map(function(i){return i.text}).filter(function(x,i,a){return a.indexOf(x)===i}) });
