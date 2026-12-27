let D=[];  /* chargé depuis data/telephone.json : [{text}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{["setup","pass","phrase","draw","guess","reveal","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));scrollTo(0,0)};
const INK=["#22223b","#e4344a","#1f6fe5","#12905c","#ffb81f","#8a4b22","#ff9ec4"],LN=[8,20];
let P=[],deck=[],no=0,chains=2,links=[],who=0,order=[],book=[],lines=[],ink=0,lw=0,end=0,timer=0,shown=0,stats={};
/* links : la chaîne en cours, [{by, text}] ou [{by, lines}] ; lines : traits du dessin [{c: couleur, w: épaisseur, p: [x,y,…]}], sur 720 × 720 */
NG.playerSetup({players:P,min:4,max:8});

/* ---------- Déroulement ----------
   Nombre pair : le premier dessine une phrase tirée au sort. Nombre impair : le premier invente la phrase.
   Dans les deux cas, la chaîne finit par une devinette. */
const odd=()=>P.length%2===1;
const drawing=()=>who%2===(odd()?1:0);
function chain(){
  order=P.map((_,i)=>P[(i+no)%P.length]);who=0;links=[];$("info").textContent=chains>1?`Chaîne ${no+1}/${chains}`:"";handoff();
}
function handoff(){
  $("pav").innerHTML=NG.avatar(order[who]);$("pname").textContent=order[who];
  $("phow").textContent=who===0?odd()?"Prends le téléphone : tu inventes la phrase de départ.":"Prends le téléphone : tu fais le premier dessin.":drawing()?"Prends le téléphone : tu vas dessiner ce que le joueur d’avant a écrit.":"Prends le téléphone : tu vas deviner un dessin.";show("pass");
}
$("ready").onclick=()=>{
  if(!who&&!odd()){phrase();return}
  if(drawing())startDraw(links[who-1].text);else startGuess();
};
function phrase(){if(!deck.length)deck=NG.shuffle(D.slice());const t=deck.pop().text;links=[{by:null,text:t}];$("phq").innerHTML=`${esc(order[0])}, dessine <small>${SEC()} secondes, sans écrire de mots</small>`;$("phtext").textContent=t;show("phrase")}
$("phother").onclick=phrase;$("phok").onclick=()=>startDraw(links[0].text);
const last=()=>links[links.length-1];

/* ---------- Dessiner ---------- */
const SEC=()=>NG.opt("telephone.sec",45),pad=$("pad"),cx=pad.getContext("2d");
function trace(c,l,size){
  c.setTransform(size/720,0,0,size/720,0,0);c.fillStyle="#fff";c.fillRect(0,0,720,720);c.lineCap=c.lineJoin="round";
  l.forEach(s=>stroke(c,s));
}
function stroke(c,s){
  c.strokeStyle=c.fillStyle=s.c;c.lineWidth=s.w;const p=s.p;c.beginPath();
  if(p.length<3){c.arc(p[0],p[1],s.w/2,0,7);c.fill();return}
  c.moveTo(p[0],p[1]);for(let i=2;i<p.length-2;i+=2)c.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);
  c.lineTo(p[p.length-2],p[p.length-1]);c.stroke();
}
function inks(){
  $("inks").innerHTML=INK.map((c,i)=>`<button type="button" role="radio" data-c="${i}" aria-checked="${i===ink}" aria-label="${["Noir","Rouge","Bleu","Vert","Jaune","Marron","Rose"][i]}" style="--c:${c}"><i></i></button>`).join("");
  $("thick").setAttribute("aria-label",`Trait ${lw?"épais":"fin"}, toucher pour changer`);$("thick").style.setProperty("--s",(lw?24:9)+"px");
}
$("inks").onclick=e=>{const b=e.target.closest("button");if(!b)return;ink=+b.dataset.c;NG.tap(6);inks()};
$("thick").onclick=()=>{lw=1-lw;NG.tap(6);inks()};
function startDraw(t){
  lines=[];ink=0;lw=0;inks();trace(cx,lines,720);$("dtext").textContent=t;$("dok").disabled=true;show("draw");
  const ms=SEC()*1000;end=performance.now()+ms;clearInterval(timer);NG.keepAwake(true);
  timer=setInterval(()=>{
    const r=Math.max(0,end-performance.now());$("bar").firstChild.style.transform=`scaleX(${r/ms})`;$("bar").classList.toggle("hurry",r<8000);
    if(!r){NG.signal("Crayon posé !");endDraw()}
  },200);
}
const pos=e=>{const r=pad.getBoundingClientRect(),k=720/r.width;return [Math.round((e.clientX-r.left)*k),Math.round((e.clientY-r.top)*k)]};
let pen=null;
pad.onpointerdown=e=>{if(e.button||pen!==null)return;e.preventDefault();pen=e.pointerId;try{pad.setPointerCapture(pen)}catch(x){/* pointeur déjà relâché */}lines.push({c:INK[ink],w:LN[lw],p:pos(e)});stroke(cx,lines[lines.length-1]);$("dok").disabled=false};
pad.onpointermove=e=>{
  if(e.pointerId!==pen)return;const s=lines[lines.length-1];if(!s)return;
  (e.getCoalescedEvents&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e]).forEach(q=>{const [x,y]=pos(q),n=s.p.length;if(Math.hypot(x-s.p[n-2],y-s.p[n-1])>3)s.p.push(x,y)});
  trace(cx,lines,720);
};
pad.onpointerup=pad.onpointercancel=e=>{if(e.pointerId===pen)pen=null};
$("undo").onclick=()=>{lines.pop();trace(cx,lines,720);$("dok").disabled=!lines.length};
$("wipe").onclick=()=>{lines=[];trace(cx,lines,720);$("dok").disabled=true};
$("dok").onclick=()=>endDraw();
function endDraw(){
  clearInterval(timer);pen=null;NG.keepAwake(false);links.push({by:order[who],lines});stats[order[who]]=NG.tally(stats[order[who]],{dessins:1});next();
}

/* ---------- Deviner, ou inventer la première phrase ---------- */
function startGuess(){
  const inv=!who;$("glabel").textContent=inv?`${order[0]}, invente une phrase à dessiner, courte et drôle.`:`${order[who]}, que représente ce dessin ?`;
  $("gpaper").classList.toggle("hide",inv);if(!inv)trace($("gpad").getContext("2d"),last().lines,720);
  $("gtext").value="";$("gtext").placeholder=inv?"Un pingouin qui rate son bus":"Je crois que c’est…";$("gerr").textContent="";show("guess");
}
$("gtext").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("gok").click()}};
$("gtext").oninput=()=>{$("gerr").textContent=""};
$("gok").onclick=()=>{
  const t=$("gtext").value.replace(/\s+/g," ").trim();if(t.replace(/[^\p{L}\p{N}]/gu,"").length<2){$("gerr").textContent="Écris quelque chose, même au hasard !";$("gtext").focus();return}
  $("gtext").blur();links.push({by:order[who],text:t.charAt(0).toUpperCase()+t.slice(1)});stats[order[who]]=NG.tally(stats[order[who]],who?{devinettes:1}:{phrases:1});next();
};
function next(){NG.tap(12);if(++who<order.length)handoff();else reveal()}

/* ---------- La révélation, un maillon à la fois ---------- */
function reveal(){
  shown=0;$("chain").innerHTML="";$("rvacts").classList.remove("hide");$("rvend").classList.add("hide");$("rvt").textContent="On déroule la chaîne !";show("reveal");unroll();
}
function unroll(){
  const l=links[shown],el=document.createElement("div");el.className=`lk ${shown?shown%2?"r":"":"src"}`;
  el.innerHTML=`<p class="by">${l.by?NG.avatar(l.by)+esc(l.by)+(l.lines?" a dessiné":shown?" a compris":" a inventé"):"La phrase de départ"}</p>`+(l.lines?'<div class="pic"><canvas width="720" height="720"></canvas></div>':`<p class="bubble">${esc(l.text)}</p>`);
  $("chain").appendChild(el);if(l.lines)trace(el.querySelector("canvas").getContext("2d"),l.lines,720);
  NG.fx(el,[{transform:"translateY(40px) scale(.94)",opacity:0},{transform:"none",opacity:1}],380);NG.beep(440+shown*60,.12);shown++;
  if(shown>1)el.scrollIntoView({block:"center",behavior:NG.calm()?"auto":"smooth"});
  $("unroll").textContent=links[shown]&&!links[shown].lines&&shown===links.length-1?"Et à la fin ?":"Dérouler";
  if(shown===links.length){
    $("rvacts").classList.add("hide");$("rvend").classList.remove("hide");book.push(links);no++;$("rvnext").textContent=no<chains?"Chaîne suivante":"Terminer";
    $("rvt").textContent=same(links[0].text,l.text)?"Incroyable, la phrase a survécu !":"De fil en aiguille…";NG.confetti(INK,30);
    setTimeout(()=>scrollTo({top:document.body.scrollHeight,behavior:NG.calm()?"auto":"smooth"}),420);
  }
}
const flat=s=>s.normalize("NFD").replace(/[^a-zA-Z0-9]/g,"").toLowerCase(),same=(a,b)=>flat(a)===flat(b);
$("unroll").onclick=unroll;
$("rvnext").onclick=()=>no<chains?chain():finish();

/* ---------- Le souvenir : toute la chaîne dans une image, fabriquée sur l'appareil ---------- */
async function souvenir(l){
  const W=760,m=40,c=document.createElement("canvas"),x=c.getContext("2d");await document.fonts.load('48px "Caveat Brush"');
  const wrap=t=>{x.font='46px "Caveat Brush"';const o=[];let s="";t.split(" ").forEach(w=>{if(s&&x.measureText(s+" "+w).width>W-2*m-60){o.push(s);s=w}else s=s?s+" "+w:w});o.push(s);return o};
  const parts=l.map(k=>k.lines?{k,h:W-2*m}:{k,t:wrap(k.text),h:wrap(k.text).length*52+44});
  c.width=W;c.height=130+parts.reduce((a,p)=>a+p.h+72,0)+20;
  x.fillStyle="#ffd84d";x.fillRect(0,0,W,c.height);x.fillStyle="#22223b";x.textAlign="center";x.font='64px "Caveat Brush"';x.fillText("Téléphone dessiné",W/2,84);let y=130;
  parts.forEach(({k,t,h},i)=>{
    x.fillStyle="#22223b";x.font="700 26px Rubik,sans-serif";x.fillText(k.by?`${k.by} ${k.lines?"a dessiné":i?"a compris":"a inventé"}`:"La phrase de départ",W/2,y+24);y+=40;
    x.fillStyle=i?"#fff":"#22223b";x.strokeStyle="#22223b";x.lineWidth=5;x.beginPath();x.rect(m,y,W-2*m,h);x.fill();
    if(k.lines){const d=document.createElement("canvas");d.width=d.height=h;trace(d.getContext("2d"),k.lines,h);x.drawImage(d,m,y)}
    else{x.fillStyle=i?"#22223b":"#fff";x.font='46px "Caveat Brush"';t.forEach((s,j)=>x.fillText(s,W/2,y+58+j*52))}
    x.stroke();y+=h+32;
  });
  return new Promise(r=>c.toBlob(r,"image/png"));
}
$("keep").onclick=async()=>{
  $("keep").disabled=true;
  try{
    const b=await souvenir(links),f=new File([b],"telephone-dessine.png",{type:"image/png"});
    if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});
    else{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
  }catch(e){if(e.name!=="AbortError")NG.signal("Image impossible à enregistrer ici")}
  $("keep").disabled=false;
};
function finish(){
  const s=NG.session("telephone");P.forEach(p=>s.add(p,NG.tally({m:1},stats[p]||{})));$("info").textContent="";
  $("etitle").textContent="On raccroche !";
  $("rank").innerHTML=book.map(l=>`<div class="rw"><span class="n"><small>${esc(l[0].text)}</small>${esc(l[l.length-1].text)}</span></div>`).join("");
  show("end");
}
function newGame(){no=0;chains=NG.opt("telephone.n",2);book=[];stats={};NG.shuffle(P);chain()}
$("start").onclick=newGame;$("again").onclick=newGame;$("menu").onclick=()=>show("setup");
NG.panel({
  rules:"Le premier joueur dessine une phrase. Le suivant ne voit que le dessin et écrit ce qu’il comprend. Le troisième dessine cette nouvelle phrase, et ainsi de suite. À la fin, on déroule toute la chaîne ensemble.\nInterdit d’écrire des mots ou des chiffres dans les dessins. À un nombre impair de joueurs, le premier invente la phrase de départ.",
  options:[{id:"telephone.sec",label:"Temps pour dessiner",def:45,choices:[[30,"30 secondes"],[45,"45 secondes"],[75,"75 secondes"]]},{id:"telephone.n",label:"Nombre de chaînes",def:2,choices:[[1,"1 chaîne"],[2,"2 chaînes"],[3,"3 chaînes"]]}]
});
NG.boot("data/telephone.json",d=>{D=d.items});
