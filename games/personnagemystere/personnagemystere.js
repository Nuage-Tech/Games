let D = [];  /* chargé depuis data/personnagemystere.json */
let order=[],i=0,score=0,t=60,timer,log=[],armed=false,tilt=0,found=0;
const $=id=>document.getElementById(id);
const show=id=>["home","count","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function shuffle(a){for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a}
function cur(){if(i>=order.length){order=shuffle(D.map((_,k)=>k));i=0}return D[order[i]]}
function show1(){$("nm").textContent=cur()}
function mark(ok){
  log.push((ok?"✅ ":"⏭ ")+cur());if(ok){score++;found++;$("sc").textContent=score}
  document.body.className=ok?"good":"pass";setTimeout(()=>document.body.className="",350);
  i++;show1();
}
$("ok").onclick=()=>mark(true);$("skip").onclick=()=>mark(false);
function begin(){
  if(!order.length)order=shuffle(D.map((_,k)=>k));
  log=[];found=0;let c=3;$("cn").textContent=c;show("count");
  const x=setInterval(()=>{c--;if(c>0)$("cn").textContent=c;else{clearInterval(x);run()}},900);
}
function run(){
  t=60;$("t").textContent=t;show("play");show1();
  clearInterval(timer);timer=setInterval(()=>{t--;$("t").textContent=t;if(t<=0){clearInterval(timer);finish()}},1000);
}
function finish(){$("final").textContent=found+" trouvé"+(found>1?"s":"");
  $("log").innerHTML=log.map(l=>`<li>${l}</li>`).join("");show("end")}
$("go").onclick=begin;$("again").onclick=begin;

/* Bonus : inclinaison du téléphone (bas = trouvé, haut = passer), si disponible */
let lock=false;
window.addEventListener("deviceorientation",e=>{
  if($("play").classList.contains("hide")||e.gamma==null)return;
  const g=e.beta;/* 90 = vertical */
  if(lock){if(g>60&&g<120)lock=false;return}
  if(g>=120){lock=true;mark(true)}else if(g<=45){lock=true;mark(false)}
});
NuageGames.boot('data/personnagemystere.json', function(d){ D = d.items.map(function(i){return i.text}).filter(function(x,i,a){return a.indexOf(x)===i}) });
