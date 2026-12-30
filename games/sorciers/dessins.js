/* Les Sorciers rivaux : noms, couleurs, dessins et sons. Mêmes numéros que le serveur (server/src/jeux/sorciers.js). */
const S_TOWER=[{n:"Les Salamandres",c:"#ff7a2b",d:"#a63c08"},{n:"Les Hiboux",c:"#9a86ff",d:"#4a35b5"}];
/* ing : les deux ingrédients de la recette */
const S_SPELL=[
  {n:"Boule de feu",c:"#ff8a24",ing:[0,2]},{n:"Blizzard",c:"#7fdcff",ing:[1,2]},{n:"Fumée",c:"#c9b3a6",ing:[0,3]},
  {n:"Tête en bas",c:"#ff6fc4",ing:[1,3]},{n:"Crapauds",c:"#86dd3f",ing:[2,3]},{n:"Réparation",c:"#ffd64a",ing:[0,1]}
];
const S_ING=[
  {n:"Braise",s:'<path d="M32 58q-22-4-20-26 6 6 10 2Q18 16 36 5q-2 14 8 22 10 8 8 20-4 10-20 11z" fill="#ff7a2b"/><path d="M33 55q-11-3-9-14 5 3 8-7 9 8 9 14-1 6-8 7z" fill="#ffd64a" stroke="none"/>'},
  {n:"Givre",s:'<path d="M32 4l16 17-6 36H22l-6-36z" fill="#a8e8ff"/><path d="M16 21h32M32 4l-6 17 6 36 6-36z" fill="#e4f8ff"/>'},
  {n:"Plume",s:'<path d="M10 58Q8 20 54 5q4 36-32 44z" fill="#fff"/><path d="M8 60Q22 32 46 14M22 40l-2-12M30 31l0-14M27 41l16-3" fill="none"/>'},
  {n:"Bave",s:'<path d="M22 6h20M25 6v14L10 46q-4 12 8 12h28q12 0 8-12L39 20V6" fill="#d9f5e4"/><path d="M15 40h34l4 8q2 7-6 7H17q-8 0-6-7z" fill="#86dd3f"/><circle cx="26" cy="46" r="3" fill="#fff" stroke="none"/><circle cx="37" cy="43" r="2.500" fill="#fff" stroke="none"/>'}
];
const ingIcon=k=>`<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#2a1c10" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">${S_ING[k].s}</svg>`;
const symIcon=(k,c)=>`<svg viewBox="-8 -8 116 116" aria-hidden="true"><path d="${Traces.path(Traces.SORTS[k])}" fill="none" stroke="${c||"#2a1c10"}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
/* Le chapeau de chaque tour ; repère : milieu de la base en (0,0), pointe vers le haut. Sert au plateau (Path2D) et aux pages (SVG). */
const S_HAT={brim:"M-78 0Q-74-15-44-15H44Q74-15 78 0 74 13 0 13-74 13-78 0z",
  cone:["M-52-10Q-34-52-22-92-14-122 18-132 40-138 50-116 28-120 24-98 30-48 52-10z","M-52-10Q-40-60-8-126 0-140 8-126 40-60 52-10z"],band:"M-49-15Q0-2 49-15L45-31Q0-18-45-31z"};
function towerSVG(k,rows=3){
  const T=S_TOWER[k];let b="";
  for(let r=0;r<rows;r++)for(let c=0;c<4;c++)b+=`<rect x="${-60+c*30+(r%2?3:-3)}" y="${-26-r*26}" width="29" height="25" rx="4" fill="${["#b9b2a0","#a8a08d","#c6bfae"][(r*3+c)%3]}"/>`;
  return `<svg viewBox="-84 ${-150-rows*26} 168 ${156+rows*26}" aria-hidden="true"><g stroke="#1c1208" stroke-width="3">${b}<path d="M-14 0v-26q0-14 14-14t14 14V0z" fill="#3a2414"/><g transform="translate(0 ${-rows*26})" stroke-width="4" stroke-linejoin="round"><path d="${S_HAT.cone[k]}" fill="${T.c}"/><path d="${S_HAT.brim}" fill="${T.c}"/><path d="${S_HAT.band}" fill="${T.d}"/>${k?'<circle cx="-15" cy="-54" r="13" fill="#fff"/><circle cx="15" cy="-54" r="13" fill="#fff"/><circle cx="-13" cy="-53" r="5" fill="#1c1208"/><circle cx="13" cy="-53" r="5" fill="#1c1208"/><path d="M-5-42H5L0-33z" fill="#ffd64a"/>':'<circle cx="-14" cy="-52" r="8" fill="#ffd64a"/><circle cx="15" cy="-52" r="8" fill="#ffd64a"/><path d="M-14-58v12M15-58v12"/>'}</g></g></svg>`;
}
const S_TOAD='<svg viewBox="0 0 92 80" aria-hidden="true"><g stroke="#1c3a08" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M12 62Q0 74 16 76h16M80 62q12 12-4 14H60" fill="#6cc02c"/><path d="M10 52q0-30 36-30t36 30q0 22-36 22T10 52z" fill="#86dd3f"/><circle cx="26" cy="20" r="14" fill="#86dd3f"/><circle cx="66" cy="20" r="14" fill="#86dd3f"/><circle cx="26" cy="19" r="8" fill="#fff"/><circle cx="66" cy="19" r="8" fill="#fff"/><path d="M22 50q24 16 48 0" fill="none"/></g><circle cx="28" cy="20" r="4" fill="#1c3a08"/><circle cx="64" cy="20" r="4" fill="#1c3a08"/><g fill="#5aa820"><circle cx="20" cy="42" r="4"/><circle cx="74" cy="44" r="5"/><circle cx="46" cy="34" r="3.500"/></g></svg>';
const S_FLAME='<svg viewBox="0 0 104 134" aria-hidden="true"><path d="M52 132Q4 128 8 78q12 14 20 2Q18 40 58 4q-4 34 20 50 24 20 18 48-8 28-44 30z" fill="#ff5a1c"/><path d="M53 130Q22 124 26 90q10 10 18-14 26 20 28 34-2 18-19 20z" fill="#ffb02e"/><path d="M52 130q-14-6-8-22 8-2 9-10 14 14 10 24-4 7-11 8z" fill="#fff0a8"/></svg>';
const S_STAR='<svg viewBox="-52 -52 104 104" aria-hidden="true"><path d="M0-46L12-15 44-14 19 7 28 38 0 20-28 38-19 7-44-14-12-15z" fill="#ffe27a" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M0-26L6-8 23-8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';
const S_ROLE=[
  {n:"Alchimiste",t:"mélange deux ingrédients dans le chaudron",s:'<path d="M12 26h40q4 28-20 30Q8 54 12 26zM8 26h48M22 18q-4-5 0-10M34 18q-4-5 0-10M44 18q-4-5 0-10" fill="none"/>'},
  {n:"Traceur",t:"dessine le symbole et lance le sort",s:'<path d="M10 54l6-16L44 8l12 12-28 30zM38 14l12 12" fill="none"/>'},
  {n:"Guetteur",t:"surveille le plateau et trace les boucliers",s:'<path d="M4 32q28-34 56 0-28 34-56 0z" fill="none"/><circle cx="32" cy="32" r="9"/>'}
];
const roleIcon=k=>`<svg viewBox="0 0 64 64" aria-hidden="true" fill="#2a1c10" stroke="#2a1c10" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${S_ROLE[k].s}</svg>`;
/* Rôle de chaque prénom pour cette manche : ils tournent */
const rolesOf=(names,round)=>names.map((n,i)=>[(i+round)%names.length,n]).sort((a,b)=>a[0]-b[0]);

/* ---------- Sons : tout est fabriqué sur place ---------- */
const Son=(()=>{
  let ac,noise,out;
  /* iPhone : le son ne démarre qu'après un toucher */
  function wake(){try{
    if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createDynamicsCompressor();out.connect(ac.destination);
      noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    if(ac.state!=="running")ac.resume()}catch(e){/* pas de son sur ce téléphone */}}
  ["pointerdown","pointerup","touchend","keydown"].forEach(e=>addEventListener(e,wake,{passive:true}));
  const env=(g,v,t,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d)};
  function tone(f,to,d,v=.2,type="sine",at=0){const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);env(g,v,t,d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.05)}
  function hiss(f,to,d,v=.3,q=1,type="bandpass",at=0){const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;s.loop=true;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+d);env(g,v,t,d);s.connect(b).connect(g).connect(out);s.start(t);s.stop(t+d+.05)}
  const L={
    clic(){tone(520,760,.08,.12,"triangle")},plouf(){tone(300,90,.16,.25);hiss(900,300,.14,.12)},
    pret(){[523,659,784].forEach((f,i)=>tone(f,f,.22,.13,"triangle",i*.06))},rate(){tone(190,110,.28,.2,"sawtooth")},
    part(){hiss(300,3600,.5,.4,1.4);tone(240,1100,.45,.14)},arrive(){hiss(3200,500,.7,.3,1.2);tone(900,300,.6,.09)},
    boum(){tone(150,34,.7,.7);hiss(1400,90,.8,.7,.6,"lowpass");for(let i=0;i<4;i++)hiss(700,200,.12,.25,1,"bandpass",.18+i*.1)},
    gel(){[1900,2500,3100,2200].forEach((f,i)=>tone(f,f*.98,.4,.07,"triangle",i*.05));hiss(6000,2500,.5,.16)},
    fissure(){hiss(5200,2600,.07,.2,3)},crapaud(){[0,.16].forEach(a=>{tone(170,95,.13,.3,"square",a)})},
    souffle(){hiss(500,1200,.4,.24)},tourne(){tone(300,900,.35,.13,"sine");tone(900,260,.4,.13,"sine",.32)},
    pare(){tone(1300,1290,.6,.2,"triangle");tone(1950,1940,.5,.1,"triangle");hiss(4000,1500,.12,.3)},
    renvoi(){L.pare();tone(400,1500,.4,.2,"sawtooth",.05);hiss(400,4000,.5,.35,1.2,"bandpass",.08)},
    soin(){[392,494,587,784].forEach((f,i)=>tone(f,f,.3,.12,"sine",i*.08))},etoile(){[1047,1319,1568,2093].forEach((f,i)=>tone(f,f,.4,.1,"sine",i*.07))},
    bip(){tone(440,440,.12,.2,"triangle")},go(){tone(660,880,.4,.25,"triangle")},
    chute(){tone(90,28,1.6,.8);for(let i=0;i<12;i++)hiss(900-50*i,110,.3,.5,.8,"lowpass",i*.11)},victoire(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,f,.32,.17,"triangle",.1+i*.13))}
  };
  return k=>{if(!NuageGames.soundOn()||!ac||ac.state!=="running")return;try{L[k]()}catch(e){/* ignoré */}};
})();
