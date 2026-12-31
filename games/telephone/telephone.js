let D=[];  /* chargé depuis data/telephone.json : [{text}] */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>{const el=typeof id==="string"?$(id):id,same=!el.classList.contains("hide");document.querySelectorAll("main>section").forEach(s=>s.classList.toggle("hide",s!==el));if(!net||!same)scrollTo(0,0)};
const INK=["#22223b","#e4344a","#1f6fe5","#12905c","#ffb81f","#8a4b22","#ff9ec4"],LN=[8,20];
let P=[],deck=[],no=0,chains=2,links=[],who=0,order=[],book=[],lines=[],ink=0,lw=0,end=0,timer=0,shown=0,stats={};
/* net : dernier état reçu du salon quand chacun a son téléphone, sinon null. Le serveur arbitre alors toute la partie. */
let net=null,room=null;
const face=p=>net?NG.avatar(p,P.indexOf(p)):NG.avatar(p);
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
$("phother").onclick=()=>net?room.send({t:"other"}):phrase();$("phok").onclick=()=>net?room.send({t:"ready"}):startDraw(links[0].text);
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
function startDraw(t,left){
  lines=[];ink=0;lw=0;inks();trace(cx,lines,720);$("dtext").textContent=t;$("dok").disabled=true;show("draw");
  NG.keepAwake(true);countdown($("bar"),left||SEC()*1000,(net?net.opts.sec:SEC())*1000,()=>{NG.signal("Crayon posé !");endDraw()});
}
/* barre de temps : ms restantes, sur full au départ */
function countdown(el,ms,full,done){
  end=performance.now()+ms;clearInterval(timer);
  const step=()=>{const r=Math.max(0,end-performance.now());el.firstChild.style.transform=`scaleX(${Math.min(1,r/full)})`;el.classList.toggle("hurry",r<8000);if(!r){clearInterval(timer);done()}};
  step();timer=setInterval(step,200);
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
  clearInterval(timer);pen=null;if(net)return sendDraw();NG.keepAwake(false);links.push({by:order[who],lines});stats[order[who]]=NG.tally(stats[order[who]],{dessins:1});next();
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
  $("gtext").blur();if(net){clearInterval(timer);NG.tap(12);return hand({t:"text",d:t})}
  links.push({by:order[who],text:t.charAt(0).toUpperCase()+t.slice(1)});stats[order[who]]=NG.tally(stats[order[who]],who?{devinettes:1}:{phrases:1});next();
};
function next(){NG.tap(12);if(++who<order.length)handoff();else reveal()}

/* ---------- La révélation, un maillon à la fois ---------- */
function reveal(){
  shown=0;$("chain").innerHTML="";$("rvacts").classList.remove("hide");$("rvend").classList.add("hide");$("rvt").textContent="On déroule la chaîne !";show("reveal");unroll();
}
const verb=(l,i)=>l.miss?l.lines?" a rendu une feuille blanche":" n’a rien répondu":l.lines?" a dessiné":i?" a compris":" a inventé";
function link(l,still){
  const el=document.createElement("div");el.className=`lk ${shown?shown%2?"r":"":"src"}`;
  el.innerHTML=`<p class="by">${l.by?face(l.by)+esc(l.by)+verb(l,shown):"La phrase de départ"}</p>`+(l.lines?'<div class="pic"><canvas width="720" height="720"></canvas></div>':`<p class="bubble">${esc(l.text)}</p>`);
  $("chain").appendChild(el);if(l.lines)trace(el.querySelector("canvas").getContext("2d"),l.lines,720);l.el=el;
  if(still){shown++;return}
  NG.fx(el,[{transform:"translateY(40px) scale(.94)",opacity:0},{transform:"none",opacity:1}],380);NG.beep(440+shown*60,.12);shown++;
  if(shown>1)el.scrollIntoView({block:"center",behavior:NG.calm()?"auto":"smooth"});
}
function unroll(){
  link(links[shown]);const l=links[shown-1];
  $("unroll").textContent=links[shown]&&!links[shown].lines&&shown===links.length-1?"Et à la fin ?":"Dérouler";
  if(shown===links.length){
    book.push(links);no++;$("rvnext").textContent=no<chains?"Chaîne suivante":"Terminer";unrolled(l);
  }
}
function unrolled(l){
  $("rvacts").classList.add("hide");$("rvend").classList.remove("hide");
  $("rvt").textContent=!l.miss&&same(links[0].text,l.text)?"Incroyable, la phrase a survécu !":"De fil en aiguille…";NG.confetti(INK,30);
  setTimeout(()=>scrollTo({top:document.body.scrollHeight,behavior:NG.calm()?"auto":"smooth"}),420);
}
const flat=s=>s.normalize("NFD").replace(/[^a-zA-Z0-9]/g,"").toLowerCase(),same=(a,b)=>flat(a)===flat(b);
const more=()=>room.send({t:"more",c:net.g.c,k:net.g.k});
$("unroll").onclick=()=>net?more():unroll();
$("rvnext").onclick=()=>net?more():no<chains?chain():finish();

/* ---------- Le souvenir : toute la chaîne dans une image, fabriquée sur l'appareil ---------- */
async function souvenir(l){
  const W=760,m=40,c=document.createElement("canvas"),x=c.getContext("2d");await document.fonts.load('48px "Caveat Brush"');
  const wrap=t=>{x.font='46px "Caveat Brush"';const o=[];let s="";t.split(" ").forEach(w=>{if(s&&x.measureText(s+" "+w).width>W-2*m-60){o.push(s);s=w}else s=s?s+" "+w:w});o.push(s);return o};
  const parts=l.map(k=>k.lines?{k,h:W-2*m}:{k,t:wrap(k.text),h:wrap(k.text).length*52+44});
  c.width=W;c.height=130+parts.reduce((a,p)=>a+p.h+72,0)+20;
  x.fillStyle="#ffd84d";x.fillRect(0,0,W,c.height);x.fillStyle="#22223b";x.textAlign="center";x.font='64px "Caveat Brush"';x.fillText("Téléphone dessiné",W/2,84);let y=130;
  parts.forEach(({k,t,h},i)=>{
    x.fillStyle="#22223b";x.font="700 26px Rubik,sans-serif";x.fillText(k.by?k.by+verb(k,i):"La phrase de départ",W/2,y+24);y+=40;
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
  save();ending(book.map(l=>[l[0].text,l[l.length-1].text]));
}
function save(){const s=NG.session("telephone");P.forEach(p=>s.add(p,NG.tally({m:1},stats[p]||{})))}
function ending(l){
  $("info").textContent="";$("etitle").textContent="On raccroche !";
  $("rank").innerHTML=l.map(([a,b])=>`<div class="rw"><span class="n"><small>${esc(a)}</small>${esc(b)}</span></div>`).join("");
  show("end");
}
function newGame(){no=0;chains=NG.opt("telephone.n",2);book=[];stats={};NG.shuffle(P);chain()}
$("start").onclick=newGame;$("again").onclick=()=>net?room.send({t:"again"}):newGame();$("menu").onclick=()=>net?room.leave():show("setup");

/* ---------- Chacun son téléphone : une chaîne par joueur, tout le monde en même temps ----------
   Un dessin voyage en texte : un groupe par trait, séparés par des points ; couleur, épaisseur, puis x et y sur deux caractères (base 36, décalés de 288). */
const OFF=288,two=v=>Math.max(0,Math.min(1295,v+OFF)).toString(36).padStart(2,"0");
function pack(l){
  let gap=0,out;
  do{  /* dessin trop lourd : on garde moins de points par trait */
    out=l.map(s=>{
      const p=s.p,n=p.length;let r=two(p[0])+two(p[1]),x=p[0],y=p[1];
      for(let i=2;i<n;i+=2)if(i===n-2||Math.hypot(p[i]-x,p[i+1]-y)>gap){x=p[i];y=p[i+1];r+=two(x)+two(y)}
      return INK.indexOf(s.c)+""+LN.indexOf(s.w)+r;
    }).join(".");gap+=4;
  }while(out.length>32000&&gap<120);
  return out.length>32000?out.slice(0,32000).replace(/\.[^.]*$/,""):out;
}
const unpack=d=>d.split(".").map(s=>({c:INK[+s[0]],w:LN[+s[1]],p:(s.slice(2).match(/../g)||[]).map(v=>parseInt(v,36)-OFF)}));
let key="",pics={},wants={};
/* un dessin n'est demandé qu'une fois au serveur, puis gardé */
function picture(id,f){if(pics[id])return f(pics[id]);wants[id]=f;room.send({t:"see",id})}
function onReply(m){if(m.t!=="file")return;pics[m.id]=unpack(m.d);const f=wants[m.id];delete wants[m.id];if(f)f(pics[m.id])}
/* sent : travail rendu, renvoyé si la connexion a coupé juste à ce moment-là */
let sent=null,again=0;
function hand(m){sent=Object.assign({step:net.g.step},m);again=0;room.send(sent)}
function sendDraw(){hand(lines.length?{t:"pic",d:pack(lines)}:{t:"none"})}
function waiting(t,n){clearInterval(timer);$("wtitle").textContent=t;$("wnote").textContent=n;$("wcrew").innerHTML=NG.salonCrew(net,net.g.done,net.g.away);show("wait")}
function onState(s){
  const g=s.g,me=s.me,gid=net&&net.gid;net=s;if(gid!==s.gid){pics={};wants={};key=""}
  const k=[s.gid,g.phase,g.phase==="show"?g.c:g.step].join(),fresh=k!==key;key=k;
  if(fresh){clearInterval(timer);sent=null}
  $("info").textContent=g.phase==="play"?`${g.step+1}/${g.steps}`:g.phase==="show"?`${g.c+1}/${P.length}`:"";
  if(g.phase==="pick"){
    if(g.done[me])return waiting("On taille les crayons","Tout le monde commence à dessiner en même temps.");
    $("phq").innerHTML=`${esc(P[me])}, tu vas dessiner <small>${s.opts.sec} secondes, sans écrire de mots</small>`;$("phtext").textContent=g.text;$("phok").textContent="Je suis prêt";show("phrase");
  }else if(g.phase==="play"){
    const t=g.task;
    if(!t)return waiting("C’est envoyé !",g.step===g.steps-1?"Dès que tout le monde a fini, on déroule les chaînes.":"La suite arrive dès que tout le monde a fini.");
    if(!fresh){if(sent&&again++<3)room.send(sent);if(t.pic&&!pics[t.pic])seePic(t.pic);return}   /* un autre joueur a fini : on ne touche pas au travail en cours */
    NG.tap(40);if(t.k==="draw")startDraw(t.text,g.left);else netGuess(t,g.left);
  }else if(g.phase==="show")unfold(g,fresh);
  else{
    const boss=me===s.host;$("again").textContent=boss?"Nouvelle partie":`On attend ${P[s.host]}`;$("again").disabled=!boss;$("menu").textContent="Quitter";
    if(!fresh)return;
    ending(g.book.filter(b=>b[0]));if(g.stop)$("etitle").textContent="Il n’y a plus assez de joueurs";
    stats=Object.fromEntries(P.map((p,i)=>[p,g.st[i]]));if(!g.stop&&room.once(s.gid)){const x=NG.session("telephone");P.forEach(p=>x.add(p,stats[p]))}
  }
}
const seePic=id=>picture(id,l=>trace($("gpad").getContext("2d"),l,720));
function netGuess(t,left){
  const blank=t.k==="guess"&&!t.pic;
  $("glabel").textContent=t.k==="invent"?"Invente une phrase à dessiner, courte et drôle.":blank?"Feuille blanche ! Écris ce que ça aurait pu être.":"Que représente ce dessin ?";
  $("gpaper").classList.toggle("hide",!t.pic);if(t.pic){trace($("gpad").getContext("2d"),[],720);seePic(t.pic)}
  $("gtext").value="";$("gtext").placeholder=t.pic?"Je crois que c’est…":"Un pingouin qui rate son bus";$("gerr").textContent="";$("gok").textContent="Envoyer";$("gbar").classList.remove("hide");show("guess");
  /* temps écoulé : on envoie ce qui est écrit, même incomplet */
  countdown($("gbar"),left,60000,()=>{const v=$("gtext").value.replace(/\s+/g," ").trim();$("gtext").blur();hand(v.replace(/[^\p{L}\p{N}]/gu,"").length<2?{t:"none"}:{t:"text",d:v})});
}
/* révélation : le joueur qui a commencé la chaîne la déroule pour tout le monde */
function unfold(g,fresh){
  const lead=net.players[g.c].off?net.host:g.c,mine=lead===net.me,old=fresh?0:links.length,full=g.k===g.len;
  if(fresh){links=[];shown=0;$("chain").innerHTML="";$("rvend").classList.add("hide");$("rvt").textContent=net.me===g.c?"Ta chaîne, à toi de dérouler !":`La chaîne ${NG.de(P[g.c])}`}
  g.links.slice(old).forEach((l,j)=>{
    const x={by:l.by<0?null:P[l.by],text:l.miss==="text"?"…":l.text,miss:!!l.miss};if(l.pic||l.miss==="pic")x.lines=pics[l.pic]||[];
    links.push(x);show("reveal");link(x,old+j<g.links.length-1);
  });
  g.links.forEach((l,j)=>{if(l.pic&&!pics[l.pic])picture(l.pic,p=>{links[j].lines=p;trace(links[j].el.querySelector("canvas").getContext("2d"),p,720)})});
  const wait=`On attend ${P[lead]}`,u=$("unroll"),n=$("rvnext");
  u.disabled=n.disabled=!mine;u.textContent=!mine?wait:g.k===g.len-1?"Et à la fin ?":"Dérouler";n.textContent=!mine?wait:g.c<P.length-1?"Chaîne suivante":"Terminer";
  if(!full)$("rvacts").classList.remove("hide");else if(fresh||g.links.length>old)unrolled(links[links.length-1]);
  show("reveal");
}
room=NG.salon({
  game:"telephone",best:"salon",min:4,setup:$("setup"),show,players:P,onState,onReply,
  options:()=>({sec:SEC()}),
  describe:o=>`Une chaîne par joueur, ${o.sec} secondes par dessin. 4 à 8 joueurs.`,
  onLeave(){
    clearInterval(timer);net=null;key="";$("info").textContent="";$("again").disabled=$("unroll").disabled=$("rvnext").disabled=false;$("gbar").classList.add("hide");
    $("again").textContent="Rejouer";$("menu").textContent="Changer les joueurs";$("phok").textContent="Je dessine !";$("gok").textContent="Raccrocher";
  }
});
NG.panel({
  rules:{
    but:"Faire passer une phrase de dessin en dessin, et rire du résultat.",
    pas:[
      ["","Le premier joueur dessine une phrase."],
      ["","Le suivant ne voit que le dessin et écrit ce qu’il comprend."],
      ["","Le troisième dessine cette nouvelle phrase, et ainsi de suite."],
      ["","À la fin, on déroule toute la chaîne ensemble."]
    ],
    plus:[
      ["Interdit","D’écrire des mots ou des chiffres dans les dessins."],
      ["À un nombre impair de joueurs","Le premier invente la phrase de départ."],
      ["Chacun son téléphone","Il y a une chaîne par joueur et tout le monde dessine ou devine en même temps. On déroule ensuite les chaînes une par une."]
    ]
  },
  options:[{id:"telephone.sec",label:"Temps pour dessiner",def:45,choices:[[30,"30 secondes"],[45,"45 secondes"],[75,"75 secondes"]]},{id:"telephone.n",label:"Nombre de chaînes (un seul téléphone)",def:2,choices:[[1,"1 chaîne"],[2,"2 chaînes"],[3,"3 chaînes"]]}],
  onChange:()=>{if(room)room.sync()}
});
NG.boot("data/telephone.json",d=>{D=d.items});
