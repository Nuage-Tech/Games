/* Abordage ! : noms, couleurs, dessins et sons. Mêmes numéros que le serveur (server/src/jeux/abordage.js). */
/* c : voiles, d : texte sur papier, w : bois de l'intérieur, e : figure cousue sur la voile */
const A_SHIP=[
  {n:"La Murène",c:"#f4553d",d:"#a92512",w:"#7d2a20",w2:"#5f1d16",e:'<path d="M-15 3Q-9-9 0-1T15-4M9-9l7 5-8 4M10-5h.1" fill="none" stroke-width="4"/>'},
  {n:"Le Narval",c:"#ffc53a",d:"#8a5400",w:"#a8701c",w2:"#825311",e:'<path d="M-14-2Q-4-11 6-3L18-12 9 1Q4 9-6 7L-14 11zM1-1h.1" fill="none" stroke-width="4"/>'}
];
const A_AMMO=[{n:"Boulet",t:"perce la coque"},{n:"Chaînes",t:"emmêlent la barre"},{n:"Poulpe",t:"s’accroche aux canons"}];
const A_CRATE=["un charpentier","des chaînes","un poulpe"];
const INK="#0b2730";
const A_ROLE=[
  {n:"À la barre",t:"fait tourner la roue et présente le flanc du navire à l’ennemi",s:'<circle cx="32" cy="32" r="17"/><circle cx="32" cy="32" r="5"/><path d="M32 4v56M4 32h56M12 12l40 40M52 12L12 52"/>'},
  {n:"Aux canons",t:"charge, règle la distance et tire",s:'<path d="M8 40L46 14l9 12-38 26zM50 20l8-6"/><circle cx="22" cy="50" r="9"/>'},
  {n:"À la cale",t:"bouche les brèches et pompe l’eau",s:'<path d="M8 40q8-8 16 0t16 0 16 0M8 52q8-8 16 0t16 0 16 0M32 6q-12 14-12 19a12 12 0 0024 0q0-5-12-19z"/>'}
];
const roleIcon=k=>`<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${A_ROLE[k].s}</svg>`;
const rolesOf=(names,round)=>names.map((n,i)=>[(i+round)%names.length,n]).sort((a,b)=>a[0]-b[0]);

/* Navire vu de côté, repère : flottaison en 0, avant à droite. Sert aux pages et aux sabords. */
const sideShip=k=>{const s=A_SHIP[k];return `<g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M-22-18v-84M22-16v-92M58-24l34-20" fill="none"/><path d="M-52-34Q-40-62-48-92H-2Q10-62-4-34zM0-36Q12-66 4-98H48Q62-66 50-36z" fill="${s.c}"/><path d="M-50-63H3M9-67h50" stroke="#fff" stroke-width="9" opacity=".8"/><path d="M54-38L86-42 26-104z" fill="#fff6e2"/><path d="M22-108l-18-6 18-7z" fill="${s.c}"/><path d="M-72-34h16l4 12H54q14-2 22-10-4 34-26 40H-54Q-72-2-72-34z" fill="#8a5230"/><path d="M-68-14H66" stroke="#f0d9a8" stroke-width="5"/></g><g fill="${INK}"><rect x="-46" y="-9" width="10" height="9"/><rect x="-24" y="-9" width="10" height="9"/><rect x="-2" y="-9" width="10" height="9"/><rect x="20" y="-9" width="10" height="9"/><rect x="42" y="-9" width="10" height="9"/></g><circle cx="-66" cy="-42" r="6" fill="#fff0a8" stroke="${INK}" stroke-width="3"/>`};
const shipSVG=k=>`<svg viewBox="-92 -128 192 144" aria-hidden="true">${sideShip(k)}<path d="M-90 6q15-12 30 0t30 0 30 0 30 0 30 0 34 0" fill="none" stroke="#2f8a96" stroke-width="6" stroke-linecap="round"/></svg>`;
/* image prête à dessiner dans un canvas */
const svgImage=(inner,box,w,h)=>{const i=new Image();i.src="data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">${inner}</svg>`);return i};
const A_SIDE=[0,1].map(k=>svgImage(sideShip(k),"-96 -128 196 140",588,420));

/* Navire vu du ciel, avant à droite, 100 sur 60 autour de (0,0) */
const topShip=k=>{const s=A_SHIP[k];return `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M-40-11Q-42 0-40 11-30 16-6 16 26 15 43 0 26-15-6-16-30-16-40-11z" fill="#7b4526"/><path d="M-36-8Q-37 0-36 8-28 12-6 12 22 11 37 0 22-11-6-12-28-12-36-8z" fill="#d79c5c"/><path d="M-34-4H30M-34 4H30M-35 0H36" stroke="#a86c36" stroke-width="1"/><path d="M-24-12v24" stroke="#7b4526"/><path d="M40 0h12" stroke-width="3"/>
  <path d="M-4-16v-5M-14-16v-5M6-15v-5M-4 16v5M-14 16v5M6 15v5" stroke-width="4"/>
  <path d="M-20-23Q-6-14-6 0T-20 23Q-15 0-20-23z" fill="${s.c}"/><path d="M8-25Q24-14 24 0T8 25Q13 0 8-25z" fill="${s.c}"/></g><path d="M-14-11Q-9 0-14 11M15-12Q20 0 15 12" fill="none" stroke="#fff" stroke-width="4" opacity=".85"/>
  <circle cx="-17" cy="0" r="3" fill="${INK}"/><circle cx="12" cy="0" r="3" fill="${INK}"/><circle cx="-36" cy="0" r="3.500" fill="#fff0a8" stroke="${INK}" stroke-width="1.500"/>`};
const A_TOP=[0,1].map(k=>svgImage(topShip(k),"-56 -30 112 60",672,360));

/* Marin à l'abordage */
const manSVG=(k,no)=>{const c=A_SHIP[k].c,skin=["#f0c39a","#a86a43","#6d4029","#d99a6c"][no%4];return `<svg viewBox="0 0 90 100" aria-hidden="true"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M32 74l-8 20M56 74l10 19" stroke-width="10"/><path d="M26 48h38l3 30H23z" fill="#fff"/><path d="M25 57h41M24 68h42" stroke="${c}" stroke-width="6"/><path d="M64 54l16-16M26 54L12 64" stroke="${skin}" stroke-width="9"/><path d="M78 42L84 8q8 14-2 32z" fill="#e6f1f2"/><circle cx="45" cy="32" r="18" fill="${skin}"/><path d="M25 27Q28 6 46 7t19 20Q45 18 25 27z" fill="${c}"/><path d="M26 27l-13 5 4-12z" fill="${c}"/><path d="M39 33h.1M53 33h.1" stroke-width="6"/><path d="${no%2?"M38 42q8 7 15 0":"M36 41h18"}" fill="none"/></g></svg>`};
const HOLE='<svg viewBox="-60 -60 120 120" aria-hidden="true"><path d="M-10-50L4-34 22-52 26-30 50-28 36-8 54 8 32 16 34 42 12 32-4 52-14 32-40 40-32 16-54 6-34-8-46-32-22-28z" fill="#e8b97c" stroke="'+INK+'" stroke-width="4" stroke-linejoin="round"/><path d="M-6-32L8-22 20-30 22-14 34-8 22 4 26 20 10 18-2 32-10 20-26 24-20 6-32-2-18-10-24-22z" fill="#0d3c48"/><g class="jet" fill="#bfeef2"><path d="M-14-6Q-2-22 12-8 26 6 8 14-14 20-14-6z"/><circle cx="-16" cy="16" r="6"/><circle cx="20" cy="-14" r="5"/></g><g class="plank"><path d="M-46-26L40 14 34 30-52-8z" fill="#c98a4b" stroke="'+INK+'" stroke-width="4"/><path d="M-44 18L38-30 46-14-36 34z" fill="#dba163" stroke="'+INK+'" stroke-width="4"/></g><circle class="ringb" r="54" fill="none" stroke="rgba(6,30,38,.6)" stroke-width="11"/><circle class="ring" r="54" fill="none" stroke="#fff" stroke-width="9" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90)" stroke-linecap="round"/></svg>';
const OCTO='<svg viewBox="0 0 300 200" aria-hidden="true"><g fill="none" stroke-linecap="round"><g stroke="'+INK+'" stroke-width="32"><path d="M110 110Q50 90 24 24M100 130Q40 130 16 180M190 110Q250 90 276 24M200 130Q260 130 284 180M128 150Q110 180 124 194M172 150Q190 180 176 194"/></g><g stroke="#8e4fc4" stroke-width="24"><path d="M110 110Q50 90 24 24M100 130Q40 130 16 180M190 110Q250 90 276 24M200 130Q260 130 284 180M128 150Q110 180 124 194M172 150Q190 180 176 194"/></g><g stroke="#e8c4f6" stroke-width="7" stroke-dasharray=".1 15"><path d="M106 116Q46 96 20 30M190 116Q246 96 270 30M100 136Q44 136 22 180M200 136Q256 136 278 180"/></g></g><path d="M90 96Q86 20 150 18t60 78q4 60-60 62-64-2-60-62z" fill="#8e4fc4" stroke="'+INK+'" stroke-width="5"/><g stroke="'+INK+'" stroke-width="4"><circle cx="126" cy="92" r="17" fill="#fff"/><circle cx="174" cy="92" r="17" fill="#fff"/></g><circle cx="129" cy="95" r="8" fill="'+INK+'"/><circle cx="171" cy="95" r="8" fill="'+INK+'"/><path d="M112 70l24 8M188 70l-24 8M138 126q12-9 24 0" stroke="'+INK+'" stroke-width="5" fill="none" stroke-linecap="round"/></svg>';
const AMMO_SVG=['<circle cx="24" cy="26" r="16" fill="#2b3e46"/><path d="M15 20q4-6 10-5" stroke="#fff" fill="none"/>','<circle cx="11" cy="33" r="9" fill="#2b3e46"/><circle cx="37" cy="13" r="9" fill="#2b3e46"/><path d="M17 27l14-9" stroke="#0b2730" stroke-width="8"/><path d="M17 27l14-9" stroke="#dfe9e6" stroke-width="3.500" stroke-dasharray="5 4"/>','<path d="M12 24Q10 6 24 6t12 18l6 16M12 24L6 40M18 28l-2 14M30 28l2 14M24 28v14" fill="none" stroke="#0b2730" stroke-width="7"/><path d="M12 24Q10 6 24 6t12 18q0 8-12 8t-12-8z" fill="#a465d8"/><path d="M19 20h.1M29 20h.1" stroke-width="5"/>'].map(s=>`<svg viewBox="0 0 48 48" aria-hidden="true" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`);
const WHEEL=(()=>{let s="";for(let i=0;i<8;i++)s+=`<g transform="rotate(${i*45})"><path d="M0-20V-84" stroke="${INK}" stroke-width="15"/><path d="M0-20V-84" stroke="${i?"#c98a4b":"#fff"}" stroke-width="8"/><path d="M0-78v-14" stroke="${INK}" stroke-width="19"/><path d="M0-78v-14" stroke="${i?"#e6ac68":"#fff"}" stroke-width="11"/></g>`;return `<svg viewBox="-104 -104 208 208" aria-hidden="true" fill="none" stroke-linecap="round">${s}<circle r="58" stroke="${INK}" stroke-width="23"/><circle r="58" stroke="#c98a4b" stroke-width="15"/><circle r="58" stroke="#f3d08e" stroke-width="3"/><circle r="22" fill="#f0b13c" stroke="${INK}" stroke-width="5"/><circle r="8" fill="${INK}"/></svg>`})();

/** Suit les deux navires entre deux nouvelles du serveur, sans à-coups. */
function Flotte(){
  let sim=null,vu=null,rocs=[],rest=0,last=0;
  return{
    sync(g){sim=g.s.map(s=>({...s}));rocs=g.rocs;rest=0;last=performance.now();if(!vu)vu=g.s.map(s=>({...s}))},
    reset(){sim=vu=null},
    /** run : faux pendant une pause ou un abordage. Renvoie les deux navires à afficher. */
    pas(run){
      if(!sim)return null;const n=performance.now(),d=Math.min(.5,(n-last)/1000);last=n;
      if(run){rest+=d;while(rest>=Mer.DT){rest-=Mer.DT;sim.forEach(s=>Mer.pas(s,rocs));Mer.duo(...sim)}}
      const k=1-Math.exp(-d*9);vu.forEach((v,i)=>{const s=sim[i];v.x+=(s.x-v.x)*k;v.y+=(s.y-v.y)*k;v.h=Mer.tour(v.h+Mer.tour(s.h-v.h)*k);v.r=s.r});
      return vu;
    }
  };
}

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
    clic(){tone(420,640,.07,.12,"triangle")},poudre(){hiss(2600,900,.18,.25)},boulet(){tone(180,90,.16,.4);hiss(900,300,.12,.2)},tasse(){tone(130,70,.11,.45);hiss(500,200,.08,.2)},
    feu(){tone(120,30,.8,.9);hiss(1800,70,.9,.9,.5,"lowpass")},loin(){tone(90,30,.7,.6);hiss(900,60,.8,.5,.5,"lowpass")},
    plouf(){hiss(700,2200,.35,.35);tone(300,120,.2,.12)},touche(){tone(170,36,.6,.8);for(let i=0;i<6;i++)hiss(1600-i*150,300,.1,.35,2,"bandpass",i*.05)},
    eau(){hiss(400,1500,.9,.4,.8)},cloue(){[0,.13,.26].forEach(a=>{tone(900,500,.05,.3,"square",a);hiss(2500,900,.05,.25,1,"bandpass",a)})},pompe(){hiss(300,900,.22,.3,2);tone(150,240,.2,.12)},
    corde(){hiss(3000,900,.12,.3,3)},poulpe(){tone(240,90,.25,.3,"sawtooth");hiss(600,200,.2,.2)},caisse(){[523,659,880].forEach((f,i)=>tone(f,f,.22,.15,"triangle",i*.07))},
    marin(){tone(500,900,.12,.18,"square");hiss(1500,600,.1,.15)},cloche(){[0,.32,.64].forEach(a=>{tone(1180,1170,.5,.22,"triangle",a);tone(2360,2340,.35,.08,"sine",a)})},
    tonnerre(){tone(60,26,1.8,.7);for(let i=0;i<6;i++)hiss(400-40*i,60,.6,.5,.6,"lowpass",i*.16)},bip(){tone(440,440,.12,.2,"triangle")},go(){tone(660,880,.4,.25,"triangle")},rate(){tone(190,110,.28,.2,"sawtooth")},
    coule(){tone(110,26,2.2,.7);for(let i=0;i<14;i++)tone(140+Math.random()*260,420+Math.random()*300,.14,.12,"sine",.3+i*.13);hiss(900,120,2,.5,.6,"lowpass")},victoire(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,f,.32,.17,"triangle",.1+i*.13))}
  };
  return k=>{if(!NuageGames.soundOn()||!ac||ac.state!=="running")return;try{L[k]()}catch(e){/* ignoré */}};
})();
