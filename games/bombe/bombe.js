let C = [];  /* chargé depuis data/bombe.json */
let P=[],cur=0,left=0,timer,scores={},last=-1,ctx;
const $=id=>document.getElementById(id);
const show=id=>["setup","play","over"].forEach(s=>$(s).classList.toggle("hide",s!==id));
NuageGames.playerSetup({players:P,min:2,onAdd:p=>scores[p]=scores[p]||0});
function beep(f,d){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
  const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=f;o.connect(g);g.connect(ctx.destination);
  g.gain.setValueAtTime(.15,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+d);o.start();o.stop(ctx.currentTime+d)}catch(e){}}
function round(){
  let n;do{n=Math.floor(Math.random()*C.length)}while(n===last);last=n;
  $("cat").textContent=C[n];cur=Math.floor(Math.random()*P.length);$("who").textContent="👉 "+P[cur];
  show("play");document.body.classList.remove("boom");
  left=(15+Math.random()*30)*1000;const t0=Date.now(),end=t0+left;let nextBeep=t0;
  clearInterval(timer);
  timer=setInterval(()=>{
    const now=Date.now(),rest=end-now;
    if(rest<=0){clearInterval(timer);boom();return}
    if(now>=nextBeep){beep(rest<4000?900:600,.08);nextBeep=now+Math.max(120,rest/10)}
  },40);
}
function boom(){
  scores[P[cur]]++;beep(90,.9);document.body.classList.add("boom");
  $("loser").textContent=P[cur];
  $("scores").innerHTML="💥 explosions : "+P.map(p=>`${p} ${scores[p]}`).join(" · ");
  show("over");
}
$("pass").onclick=()=>{cur=(cur+1)%P.length;$("who").textContent="👉 "+P[cur]};
$("start").onclick=()=>{P.forEach(p=>scores[p]=0);round()};
$("again").onclick=round;
$("menu").onclick=()=>show("setup");
NuageGames.boot('data/bombe.json', function(d){ C = d.items.map(function(i){return i.text}) });
