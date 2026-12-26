let D = [];  /* chargé depuis data/motinterdit.json */
let order=[],i=0,score=0,found=0,t=30,timer,DUR=30,player="";
const session=NuageGames.session("motinterdit");
const who=NuageGames.who([...document.querySelectorAll("[data-who]")],{label:"Qui fait deviner ?"});
const $=id=>document.getElementById(id);
const show=id=>["home","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
const shuffle = NuageGames.shuffle;
function card(){
  if(i>=order.length){order=shuffle(D.map((_,k)=>k));i=0}
  const c=D[order[i]];$("w").textContent=c[0];$("forb").innerHTML=c.slice(1).map(x=>`<li>${NuageGames.esc(x)}</li>`).join("");
}
function start(){
  if(!order.length)order=shuffle(D.map((_,k)=>k));
  DUR=NuageGames.opt("duree",30);found=0;player=who.name();t=DUR;show("play");card();tick();NuageGames.keepAwake(true);
  /* décompte calculé sur l'horloge (Date.now) : reste exact même si le navigateur ralentit les minuteurs */
  const end=Date.now()+DUR*1000;
  clearInterval(timer);timer=setInterval(()=>{t=Math.max(0,Math.ceil((end-Date.now())/1000));tick();if(t<=0){clearInterval(timer);finish()}},200);
}
function tick(){$("t").textContent=t;const b=$("b");b.style.width=(t/DUR*100)+"%";b.style.background=t>10?"#4ade80":t>5?"#fbbf24":"#ef4444"}
function finish(){NuageGames.keepAwake(false);NuageGames.signal("Temps écoulé !");$("final").textContent=found;session.add(player,{m:1,mots:found,"^record":found});show("end")}
$("go").onclick=start;$("again").onclick=start;
$("ok").onclick=()=>{found++;score++;$("sc").textContent=score;i++;card()};
$("skip").onclick=()=>{i++;card()};
$("reset").onclick=()=>{score=0;$("sc").textContent=0;show("home")};
NuageGames.panel({
  rules:'Fais deviner le mot affiché sans prononcer ni ce mot ni les mots interdits. Les autres devinent ; toi, tu valides avec « Trouvé ! » ou tu passes.',
  options:[{id:'duree',label:'Durée du tour',def:30,choices:[[20,'20 secondes'],[30,'30 secondes'],[45,'45 secondes'],[60,'60 secondes']]}],
  onChange:function(id,v){ $('dur').textContent=v; }
});
$('dur').textContent=NuageGames.opt('duree',30);
NuageGames.boot('data/motinterdit.json', function(d){ D = d.items.map(function(i){return [i.text].concat(i.forbidden)}) });
