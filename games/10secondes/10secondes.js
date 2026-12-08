let C = [];  /* chargé depuis data/10secondes.json */
let cur,last=-1,n=0,t=10,timer,wins=0,total=0;
const $=id=>document.getElementById(id);
const show=id=>["home","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
function pick(){let k;do{k=Math.floor(Math.random()*C.length)}while(k===last);last=k;cur=C[k];
  $("cat").textContent=cur[0];$("tgt").textContent=cur[1];show("home")}
$("other").onclick=pick;$("again").onclick=pick;
$("go").onclick=()=>{n=0;$("n").textContent=0;$("cat2").textContent=cur[0];$("tgt2").textContent=cur[1];show("play");
  const end=Date.now()+10000;$("t").className="timer";
  clearInterval(timer);timer=setInterval(()=>{const r=end-Date.now();
    if(r<=0){clearInterval(timer);$("t").textContent="0.0";finish();return}
    $("t").textContent=(r/1000).toFixed(1);$("t").classList.toggle("low",r<3000)},50)};
$("tap").onclick=()=>{n++;$("n").textContent=n};
function finish(){
  total++;const ok=n>=cur[1];if(ok)wins++;
  $("sc").textContent=wins;$("tot").textContent=total;
  $("res").textContent=ok?"🎉 Réussi !":"😬 Raté…";$("res").className="big "+(ok?"win":"lose");
  $("detail").textContent=n+" élément"+(n>1?"s":"")+" cité"+(n>1?"s":"")+" sur "+cur[1]+" demandés.";show("end")}
NuageGames.boot('data/10secondes.json', function(d){ C = d.items.map(function(i){return [i.text,i.target]}); pick(); });
