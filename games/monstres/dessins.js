/* Monstres en ville : noms, couleurs, dessins et sons. Côtés du serveur (server/src/jeux/monstres.js) : 0 en bas, 1 en haut. */
const M_MON=[{n:"Croquebitume",c:"#ff5236",d:"#a8170c",b:"#ffb01f",img:"assets/monstres/croque.webp",cri:"RRRAAAAH !",att:"Souffle de braise",voix:"rugit",look:0},{n:"Barbanouk",c:"#5b8bff",d:"#1a2fa6",b:"#4ff0ff",img:"assets/monstres/barba.webp",cri:"BLOUAAARG !",att:"Souffle des abysses",voix:"grogne",look:1}];
/* Le monstre de chaque côté : tout prêt, ou inventé par l'équipe (recette, voir pieces.js et atelier.js). */
const M_COTE=[M_MON[0],M_MON[1]],M_VUS={};
const mon=s=>M_COTE[s]||M_MON[0];
const monDe=look=>typeof look==="number"?M_MON[look]:M_VUS[look.p+look.n]||(M_VUS[look.p+look.n]=Atelier.infos(look));
/** À chaque nouvelle du serveur : qui est de quel côté. Un côté encore libre montre un monstre tout prêt que personne n'a pris. */
function monCotes(g){[0,1].forEach(s=>{const t=g.side.indexOf(s),o=g.look[g.side.indexOf(1-s)];M_COTE[s]=t>=0&&g.look[t]!==null&&g.look[t]!==undefined?monDe(g.look[t]):M_MON[typeof o==="number"?1-o:s]})}
const portrait=m=>m.img||(m.img=Atelier.photo(m.look));
const monImg=(m,cls="")=>`<img src="${portrait(typeof m==="object"?m:mon(m))}" alt="" class="${cls}" width="360" height="360">`;
const svg=(s,c="")=>`<svg viewBox="0 0 64 64" aria-hidden="true" class="${c}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const M_OEUF='<svg class="oeuf" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 8c26 0 42 36 42 62 0 24-18 42-42 42S18 94 18 70C18 44 34 8 60 8z" fill="#fff8e6" stroke="#1c1a33" stroke-width="6"/><circle cx="42" cy="48" r="8" fill="#ffc61a"/><circle cx="78" cy="36" r="6" fill="#3fc1a5"/><circle cx="84" cy="88" r="9" fill="#ff4fa3"/><circle cx="34" cy="86" r="6" fill="#5b8bff"/><path d="M19 66l14-9 13 12 14-13 14 13 13-12 14 9" fill="none" stroke="#1c1a33" stroke-width="6" stroke-linejoin="round"/><path d="M52 82q8 9 16 0" fill="none" stroke="#1c1a33" stroke-width="5" stroke-linecap="round"/></svg>';
const M_ICO={
  pied:'<path d="M20 58q-8-1-7-12 2-10 0-19-1-11 9-11 12 0 13 13 1 10 5 17 3 11-8 12z" fill="currentColor"/><path d="M15 9v1M25 6v1M35 9v1M43 16v1" stroke-width="8"/>',
  poing:'<path d="M14 30V18q0-5 5-5t5 5v8-12q0-5 5-5t5 5v12-10q0-5 5-5t5 5v12-5q0-4 4-4t4 4v14q0 17-19 17-15 0-19-14z" fill="currentColor" fill-opacity=".25"/>',
  oeil:'<path d="M4 32q28-34 56 0-28 34-56 0z"/><circle cx="32" cy="32" r="9" fill="currentColor"/>',
  bond:'<path d="M10 50q22-52 42-8M52 22v20H33"/><path d="M8 58h16"/>',
  souffle:'<path d="M32 58q-22-4-20-26 6 6 10 2Q18 16 36 5q-2 14 8 22 10 8 8 20-4 10-20 11z" fill="currentColor"/>',
  arbre:'<path d="M16 58V20h32v38M8 58h48M26 30h2M36 30h2M26 42h2M36 42h2"/><path d="M32 14V3M26 8l6-6 6 6"/>',
  bouclier:'<path d="M32 6l22 8v16q0 20-22 28Q10 50 10 30V14z" fill="currentColor" fill-opacity=".25"/>'
};
const M_ROLE=[
  {n:"Les jambes",i:"pied",t:"fait marcher le monstre et le fait bondir"},
  {n:"Les bras",i:"poing",t:"frappe, bloque, arrache des immeubles et les lance"},
  {n:"La tête",i:"oeil",t:"surveille la ville, chasse les hélicoptères et tient le souffle"}
];
/* Rôle de chaque prénom pour cette manche : ils tournent */
const rolesOf=(names,round)=>names.map((n,i)=>[(i+round)%names.length,n]).sort((a,b)=>a[0]-b[0]);

/* ---------- Sons : tout est fabriqué sur place ---------- */
const Son=(()=>{
  let ac,noise,out;const busy={};
  /* iPhone : le son ne démarre qu'après un toucher */
  function wake(){try{
    if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createDynamicsCompressor();out.connect(ac.destination);
      noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    if(ac.state!=="running")ac.resume()}catch(e){/* pas de son sur ce téléphone */}}
  ["pointerdown","pointerup","touchend","keydown"].forEach(e=>addEventListener(e,wake,{passive:true}));
  const env=(g,v,t,d,a=.012)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d)};
  function tone(f,to,d,v=.2,type="sine",at=0,a){const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);env(g,v,t,d,a);o.connect(g).connect(out);o.start(t);o.stop(t+d+.05)}
  function hiss(f,to,d,v=.3,q=1,type="bandpass",at=0,a){const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;s.loop=true;s.loopStart=Math.random();b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+d);env(g,v,t,d,a);s.connect(b).connect(g).connect(out);s.start(t);s.stop(t+d+.05)}
  /* un cri : deux scies désaccordées, tremblées, à travers une bouche qui s'ouvre */
  function roar(f,d,v){const t=ac.currentTime,b=ac.createBiquadFilter(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();b.type="bandpass";b.Q.value=1.6;b.frequency.setValueAtTime(260,t);b.frequency.linearRampToValueAtTime(1100,t+d*.35);b.frequency.linearRampToValueAtTime(320,t+d);l.frequency.value=27;lg.gain.value=f*.16;l.connect(lg);env(g,v,t,d,.08);b.connect(g).connect(out);
    for(const k of [1,1.015,.5]){const o=ac.createOscillator();o.type="sawtooth";o.frequency.setValueAtTime(f*k*.8,t);o.frequency.linearRampToValueAtTime(f*k*1.35,t+d*.3);o.frequency.exponentialRampToValueAtTime(f*k*.55,t+d);lg.connect(o.frequency);o.connect(b);o.start(t);o.stop(t+d+.05)}l.start(t);l.stop(t+d+.05);hiss(700,300,d,v*.5,.7,"bandpass",0,.1)}
  const L={
    clic(){tone(520,760,.08,.12,"triangle")},rate(){tone(190,110,.22,.16,"sawtooth")},
    pas(){tone(70,32,.22,.5);hiss(300,80,.16,.2,.7,"lowpass")},
    vent(){hiss(500,1900,.2,.3,1.2)},poing(){tone(170,42,.28,.7);hiss(1800,200,.16,.6,.8,"lowpass")},marteau(){L.poing();tone(90,26,.6,.8);hiss(900,90,.6,.6,.6,"lowpass",.03)},
    garde(){tone(240,180,.2,.4,"square");hiss(2600,900,.1,.4,2)},
    casse(){tone(110,36,.5,.6);for(let i=0;i<6;i++)hiss(1300-i*120,220,.18,.42,1,"bandpass",i*.07)},ecrase(){hiss(1000,240,.2,.4,1);hiss(600,150,.2,.3,1,"bandpass",.08)},
    arrache(){hiss(200,1500,.55,.45,1,"bandpass",0,.3);tone(60,140,.5,.4,"sawtooth",0,.3)},lance(){hiss(400,2600,.45,.4,1.300);tone(200,520,.4,.12)},
    impact(){tone(130,24,1.1,.9);hiss(2200,70,1.1,.8,.5,"lowpass");for(let i=0;i<8;i++)hiss(1000,220,.16,.3,1,"bandpass",.15+i*.08)},
    bond(){tone(120,420,.4,.25,"triangle");hiss(300,1200,.4,.2)},charge(){tone(70,620,1.15,.26,"sawtooth",0,.9);hiss(200,4200,1.15,.3,1.500,"bandpass",0,1)},
    souffle(){for(const [f,v] of [[92,.3],[138,.2],[277,.1]])tone(f,f*.8,1.75,v,"sawtooth",0,.05);hiss(1600,700,1.75,.55,.6,"bandpass",0,.04)},
    pret(){[392,494,587,784].forEach((f,i)=>tone(f,f,.26,.15,"square",i*.07))},helico(){for(let i=0;i<9;i++)hiss(240,170,.06,.3,1.500,"lowpass",i*.085)},missile(){hiss(3000,700,.35,.22,2);tone(160,60,.25,.3,"sine",.3)},
    cloc(){tone(700,240,.16,.3,"triangle");hiss(2000,700,.1,.3,2)},rugit(){roar(150,1.25,.75)},grogne(){roar(92,1.500,.85)},couine(){for(let i=0;i<3;i++)tone(620+i*90,1500+i*160,.2,.2,"sawtooth",i*.17);roar(330,.8,.5)},
    glougloute(){for(let i=0;i<9;i++)tone(150+Math.random()*120,420+Math.random()*260,.11,.3,"sine",i*.1);roar(70,1.1,.55)},meugle(){roar(112,1.700,.8);tone(150,104,1.6,.3,"sawtooth",.05,.25)},barrit(){tone(300,760,.35,.26,"sawtooth",0,.05);tone(760,420,.9,.26,"sawtooth",.3,.04);roar(240,1.2,.6)},
    caquete(){for(let i=0;i<4;i++)tone(540,300,.1,.3,"square",i*.13);tone(420,980,.5,.26,"square",.55,.04);roar(260,1,.45)},piece(){tone(300+Math.random()*300,900,.1,.16,"triangle");hiss(1800,600,.09,.25,1.500)},
    bip(){tone(440,440,.12,.2,"triangle")},go(){tone(660,880,.4,.25,"triangle")},
    ko(){tone(100,22,2,.9);hiss(1500,60,2,.8,.5,"lowpass");for(let i=0;i<14;i++)hiss(900-40*i,110,.3,.4,.8,"lowpass",.2+i*.12)},victoire(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,f,.32,.15,"square",.1+i*.13))}
  };
  /** gap : ne rejoue pas le même son avant ce délai (ms). */
  return (k,gap=40)=>{if(!NuageGames.soundOn()||!ac||ac.state!=="running")return;const n=performance.now();if(n<(busy[k]||0))return;busy[k]=n+gap;try{L[k]()}catch(e){/* ignoré */}};
})();
/** Cri du monstre du côté s (ou d'un monstre donné), avec sa voix à lui. */
const cri=(s,gap)=>Son((typeof s==="object"?s:mon(s)).voix,gap);
