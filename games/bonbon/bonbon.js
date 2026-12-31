/* Le Bonbon piégé : chacun piège un bonbon en secret, puis on croque à tour de rôle. Aucun fichier de données. */
const NG=NuageGames,esc=NG.esc,$=id=>document.getElementById(id);
const show=id=>["setup","pass","hide","play","end"].forEach(s=>$(s).classList.toggle("hide",s!==id));
let P=[],wins=[0,0],trap=[],eaten=new Set(),turn=0,first=0,who=0,sel=-1,busy=false,ready=null,stats={},bites=0;
const goal=()=>NG.opt("bonbon.goal",3);
NG.playerSetup({players:P,min:2,max:2,duo:true});

/* ---------- Douze bonbons : quatre formes, trois couleurs chacune ---------- */
const INK="#2c0f4a",line=`stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const SHAPES={
  papillote:c=>`<path d="M30 50L8 30q-2 20 0 40zM70 50l22-20q2 20 0 40z" fill="${c}" ${line}/><circle cx="50" cy="50" r="27" fill="${c}" ${line}/><path d="M38 28q-10 22 0 44M54 24q-9 26 0 52M69 31q-6 19 0 38" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".85"/>`,
  sucette:c=>`<path d="M50 62v32" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M45.500 64v28M54.500 64v28" ${line} stroke-width="3"/><circle cx="50" cy="38" r="31" fill="${c}" ${line}/><path d="M50 38q0-7 7-6t6 11-14 10-18-12 10-23 27 1" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/>`,
  gomme:c=>`<path d="M16 78q0-58 34-58t34 58q0 7-8 7H24q-8 0-8-7z" fill="${c}" ${line}/><g fill="#fff" opacity=".9"><circle cx="38" cy="42" r="3.500"/><circle cx="55" cy="34" r="3.500"/><circle cx="64" cy="52" r="3.500"/><circle cx="46" cy="58" r="3.500"/><circle cx="32" cy="66" r="3.500"/><circle cx="62" cy="71" r="3.500"/></g>`,
  berlingot:c=>`<path d="M50 14L88 74q3 10-8 10H20q-11 0-8-10z" fill="${c}" ${line}/><path d="M42 30l-14 52M54 24l-6 58M62 36l6 46" stroke="#fff" stroke-width="7" opacity=".85" stroke-linecap="round"/>`
};
const CANDY=[["papillote","#ff3d7f","Papillote fraise"],["gomme","#ff9f1c","Gomme orange"],["sucette","#00b3a4","Sucette menthe"],["berlingot","#e5383b","Berlingot cerise"],
  ["sucette","#ffb703","Sucette citron"],["berlingot","#3a86ff","Berlingot myrtille"],["papillote","#2dc653","Papillote pomme"],["gomme","#ff5d8f","Gomme rose"],
  ["gomme","#4cc22f","Gomme kiwi"],["papillote","#7b2ff7","Papillote violette"],["berlingot","#ff7b00","Berlingot abricot"],["sucette","#f72585","Sucette framboise"]];
const draw=i=>`<svg viewBox="0 0 100 100" aria-hidden="true">${SHAPES[CANDY[i][0]](CANDY[i][1])}</svg>`;
const SKULL=`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 10q36 0 36 34 0 16-12 23v13q0 6-6 6H32q-6 0-6-6V67Q14 60 14 44q0-34 36-34z" fill="#eaffd0" ${line}/><ellipse cx="36" cy="46" rx="9" ry="11" fill="${INK}"/><ellipse cx="64" cy="46" rx="9" ry="11" fill="${INK}"/><path d="M50 58l-5 9h10zM42 76v10M50 76v10M58 76v10" fill="${INK}" ${line} stroke-width="4"/></svg>`;
function fillBox(el){
  el.innerHTML=CANDY.map((c,i)=>`<button type="button" class="c${eaten.has(i)?" gone":""}" data-i="${i}" aria-label="${c[2]}${eaten.has(i)?", déjà mangé":""}"${eaten.has(i)?" disabled":""}>${draw(i)}</button>`).join("");
}

/* ---------- Piéger ---------- */
function round(){
  trap=[];eaten.clear();who=first;handoff();
}
function handoff(){
  $("pav").innerHTML=NG.avatar(P[who]);$("pname").textContent=P[who];
  $("phow").textContent=`Prends le téléphone pour piéger un bonbon. ${P[1-who]} ne regarde pas !`;
  $("info").textContent="Manche "+(wins[0]+wins[1]+1);show("pass");
}
$("ready").onclick=()=>{
  sel=-1;fillBox($("hbox"));$("hhow").textContent=`Si ${P[1-who]} le croque, tu gagnes la manche.`;
  $("set").disabled=true;$("set").textContent="Choisis un bonbon";show("hide");
};
$("hbox").onclick=e=>{
  const b=e.target.closest(".c");if(!b)return;
  sel=+b.dataset.i;NG.tap(12);
  $("hbox").querySelectorAll(".c").forEach(x=>{const on=x===b;x.classList.toggle("trap",on);x.setAttribute("aria-pressed",on)});
  $("set").disabled=false;$("set").textContent="Piéger ce bonbon";
};
$("set").onclick=()=>{
  trap[who]=sel;$("hbox").innerHTML="";
  if(who===first){who=1-first;handoff()}else{turn=first;busy=false;play()}
};

/* ---------- Croquer ---------- */
const pips=(k)=>`<span class="pips" role="img" aria-label="${wins[k]} sur ${goal()}">${Array.from({length:goal()},(_,i)=>`<i class="${i<wins[k]?"on":""}"></i>`).join("")}</span>`;
function scores(){
  $("score").innerHTML=[0,1].map(k=>`<div class="${k===turn?"on":""}">${NG.avatar(P[k])}<span>${esc(P[k])}${pips(k)}</span></div>`).join("");
}
function play(){
  scores();fillBox($("box"));$("turn").textContent=`À ${P[turn]} de croquer`;
  $("verdict").classList.add("hide");$("next").classList.add("hide");document.body.classList.remove("toxic");show("play");
  $("info").textContent="Manche "+(wins[0]+wins[1]+1);
}
$("box").onclick=e=>{
  const b=e.target.closest(".c");if(!b||busy||b.disabled)return;
  busy=true;b.disabled=true;const i=+b.dataset.i,dead=i===trap[1-turn];
  stats[P[turn]]=NG.tally(stats[P[turn]],{bonbons:1});
  $("turn").textContent=`${P[turn]} croque…`;b.classList.add("bite");NG.tap(15);
  /* le suspense dure plus longtemps à mesure que la boîte se vide */
  const wait=NG.calm()?300:650+eaten.size*70;
  NG.beep(300,.08);setTimeout(()=>NG.beep(300,.08),wait/2);
  setTimeout(()=>{b.classList.remove("bite");dead?poison(b):safe(b,i)},wait);
};
function safe(b,i){
  eaten.add(i);b.classList.add("gone");NG.beep(660,.12);crumbs(b,CANDY[i][1]);
  /* il ne reste que des pièges déjà évités : personne ne tombe */
  if(eaten.size===CANDY.length){verdict(-1);return}
  turn=1-turn;scores();$("turn").textContent=`Ouf ! À ${P[turn]} de croquer`;busy=false;
}
function crumbs(b,color){
  if(NG.calm())return;
  for(let k=0;k<9;k++){
    const s=document.createElement("i");s.className="crumb";s.style.background=color;b.appendChild(s);
    const a=Math.PI*2*k/9,d=34+Math.random()*22;
    s.animate([{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*d}px),calc(-50% + ${Math.sin(a)*d+16}px)) scale(.3)`,opacity:0}],{duration:520,easing:"ease-out"}).onfinish=()=>s.remove();
  }
}
function poison(b){
  b.innerHTML=SKULL;b.classList.add("dead");document.body.classList.add("toxic");
  NG.beep(130,.5);if(NG.soundOn()&&navigator.vibrate)navigator.vibrate([120,60,220]);
  verdict(1-turn);
}
function verdict(w){
  const t=trap[1-turn],mine=trap[turn];
  $("verdict").classList.remove("hide");
  if(w<0){$("vt").textContent="Boîte vide !";$("vp").textContent="Personne n’est tombé dans le piège : on rejoue la manche."}
  else{
    wins[w]++;stats[P[w]]=NG.tally(stats[P[w]],{pieges:1});first=1-w;
    $("vt").textContent="Piégé !";
    $("vp").textContent=mine===t?`${P[turn]} et ${P[w]} avaient piégé le même bonbon !`:`Le piège de ${P[turn]} était : ${CANDY[mine][2].toLowerCase()}.`;
    const m=$("box").querySelector(`[data-i="${mine}"]`);if(m&&mine!==t)m.classList.add("trap");
  }
  $("box").querySelectorAll(".c").forEach(c=>c.disabled=true);
  scores();
  const over=Math.max(...wins)>=goal();
  $("next").textContent=over?"Voir le résultat":w<0?"Rejouer la manche":"Manche suivante";$("next").classList.remove("hide");
  NG.announce($("vt").textContent+" "+$("vp").textContent);
  ready=over?finish:round;
}
$("next").onclick=()=>{document.body.classList.remove("toxic");busy=false;ready()};
function finish(){
  NG.saveGame("bonbon",{[P[0]]:wins[0],[P[1]]:wins[1]},stats);
  const w=wins[0]>wins[1]?0:1;
  $("etitle").textContent=`${P[w]} a le palais le plus sûr`;
  $("rank").innerHTML=[w,1-w].map(k=>`<div class="rw ${k===w?"top":""}">${NG.avatar(P[k])}<span class="n">${esc(P[k])}</span><span class="v">${wins[k]} manche${wins[k]>1?"s":""}</span></div>`).join("");
  $("info").textContent="";show("end");NG.confetti(["#ff3d7f","#00b3a4","#ffb703","#fff"]);
}
function newGame(){wins=[0,0];stats={};first=Math.random()<.5?0:1;busy=false;round()}
$("start").onclick=newGame;$("again").onclick=newGame;
$("menu").onclick=()=>{$("info").textContent="";show("setup")};
NG.panel({
  rules:{
    but:"Ne pas croquer le bonbon piégé par l’autre.",
    pas:[
      ["","Chacun piège un bonbon en secret."],
      ["","Vous croquez un bonbon à tour de rôle."],
      ["","Celui qui croque le bonbon piégé par l’autre perd la manche."]
    ],
    plus:[
      ["Ton propre piège","Tu peux le croquer : il ne te fait rien, mais tu n’as plus de piège."],
      ["Un conseil","Regarde bien les hésitations de l’autre…"]
    ]
  },
  options:[{id:"bonbon.goal",label:"Manches à gagner",def:3,choices:[[1,"1 manche"],[2,"2 manches"],[3,"3 manches"],[5,"5 manches"]]}]
});
