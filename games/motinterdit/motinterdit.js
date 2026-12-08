let D = [];  /* chargé depuis data/motinterdit.json */
let order=[],i=0,score=0,found=0,t=30,timer;
const $=id=>document.getElementById(id);
const show=id=>["home","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function shuffle(a){for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a}
function card(){
  if(i>=order.length){order=shuffle(D.map((_,k)=>k));i=0}
  const c=D[order[i]];$("w").textContent=c[0];$("forb").innerHTML=c.slice(1).map(x=>`<li>${x}</li>`).join("");
}
function start(){
  if(!order.length)order=shuffle(D.map((_,k)=>k));
  found=0;t=30;show("play");card();tick();
  clearInterval(timer);timer=setInterval(()=>{t--;tick();if(t<=0){clearInterval(timer);finish()}},1000);
}
function tick(){$("t").textContent=t;const b=$("b");b.style.width=(t/30*100)+"%";b.style.background=t>10?"#4ade80":t>5?"#fbbf24":"#ef4444"}
function finish(){$("final").textContent=found;show("end")}
$("go").onclick=start;$("again").onclick=start;
$("ok").onclick=()=>{found++;score++;$("sc").textContent=score;i++;card()};
$("skip").onclick=()=>{i++;card()};
$("reset").onclick=()=>{score=0;$("sc").textContent=0;show("home")};
NuageGames.boot('data/motinterdit.json', function(d){ D = d.items.map(function(i){return [i.text].concat(i.forbidden)}) });
