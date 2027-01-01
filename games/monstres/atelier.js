/* Monstres en ville : assemble en 3D un monstre inventé, à partir de sa recette (pieces.js). Mêmes formes, même pose et mêmes gestes que les deux monstres de monde.js. */
const Atelier=(()=>{
  const {sin,cos,PI,abs,max,min}=Math,TAU=PI*2;
  /* teinte, teinte sombre, teinte claire */
  const C={rouge:["#f0371f","#b01a10","#ff8a70"],orange:["#ff7a1a","#c04e08","#ffb26b"],jaune:["#ffc928","#d08f08","#ffe680"],vert:["#35b04a","#1c7030","#8fe08a"],turquoise:["#1fc4bd","#0f807f","#8ff0e6"],bleu:["#2b50ea","#1a2fa6","#8fb0ff"],violet:["#8a3fe0","#57209c","#c79bff"],rose:["#ff6fb0","#cc3a80","#ffb9da"],marron:["#8f5530","#5c3218","#c99468"],blanc:["#f4efe4","#bdb5a6","#ffffff"],gris:["#8b91a0","#585e6c","#c3c8d2"],noir:["#2f2d3d","#17161f","#6a6880"],citron:["#b5ea1e","#77a006","#e0ff80"],dore:["#e8ac1c","#9c6c08","#ffe07a"]};
  /* souffle : couleur, puis couleurs des étincelles */
  const SOUFFLE={feu:"#ffb01f",glace:"#8fe6ff",foudre:"#fff04a",bulles:"#4fa8ff",gluant:"#8dff3a",arc_en_ciel:"#ff6ad5",amour:"#ff5f9e",ombre:"#a25bff"};
  const IVOIRE="#fff0cf",NUIT="#1c1a33";
  const B=(S,x,y,z,a,b,c,col,m=2)=>{S.push().move(x,y,z).size(a,b,c);S.ball(col,m);S.pop()};
  const cone=(S,x,y,z,rz,rx,a,h,c,col,m=2)=>{S.push().move(x,y,z).turnX(rx).turnZ(rz).size(a,h,c);S.cone(col,m);S.pop()};
  /** Chaîne de boules de a vers b, qui peut onduler. */
  function chain(S,a,b,r0,r1,c,n,w=0,t=0,c2,axe){for(let i=0;i<=n;i++){const k=i/n,q=sin(t*3-i*.8)*w*k;S.push().move(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k+sin(k*PI)*.14,a[2]+(b[2]-a[2])*k+q);if(axe)S.vise(axe,b[0]-a[0],b[1]-a[1],b[2]-a[2]);S.size(r0+(r1-r0)*k);S.ball(c2&&i%2?c2:c,2);S.pop()}}

  /* ---------- Corps : chacun donne sa taille et où poser le reste ---------- */
  /* L demi-longueur, H hauteur du dessus, W demi-largeur du tronc ; hx, hy centre de la tête, hr son rayon */
  const FORME={
    boule:{L:.95,H:1.95,W:.98,hx:.5,hy:1.42,hr:.62,cy:1.18},poire:{L:.95,H:1.75,W:1.05,hx:.32,hy:2.02,hr:.6,cy:1.05},serpent:{L:.8,H:1.35,W:.72,hx:.55,hy:2.35,hr:.56,cy:.85},gelee:{L:1,H:1.95,W:1.05,hx:.45,hy:1.5,hr:.66,cy:1.05},
    carapace:{L:1.05,H:1.95,W:1.1,hx:.95,hy:1.3,hr:.56,cy:1.1},robot:{L:.8,H:1.9,W:.84,hx:.25,hy:2.3,hr:.58,cy:1.2},dinosaure:{L:1.05,H:1.75,W:.78,hx:.95,hy:2.2,hr:.56,cy:1.15},squelette:{L:.7,H:1.9,W:.74,hx:.35,hy:2.3,hr:.6,cy:1.2}};
  function corps(S,o,f,a,b,t){
    const [c,d,l]=a,v=o.motif==="ventre"?b[0]:l;
    if(o.corps==="robot"){
      S.push().move(-.05,1.200,0).size(1.5,1.35,1.66);S.box(c,0);S.pop();S.push().move(.72,1.200,0).size(.08,.9,1.1);S.box(b[0]);S.pop();
      for(let i=0;i<3;i++)B(S,.78,1.400-i*.24,-.3,.12,.12,.12,["#ff4030","#ffd21f","#4ff08a"][i],3);S.push().move(.78,1.200,.22).turnZ(PI/2).size(.42,.06,.42);S.tube("#fff8e6");S.pop();
      for(const s of [-1,1])for(const x of [-.6,.5])for(const y of [.68,1.740])B(S,x,y,s*.84,.14,.14,.1,d);S.push().move(.1,1.960,0).size(.5,.24,.5);S.tube(d,2);S.pop();
      S.push().move(.25,2.300,0).size(1.020,.84,1.160);S.box(c,0);S.pop();for(const s of [-1,1]){S.push().move(.25,2.300,s*.64).turnX(PI/2).size(.34,.16,.34);S.tube(b[0],2);S.pop()}
    }else if(o.corps==="squelette"){
      for(let i=0;i<6;i++)B(S,-.25,.72+i*.26,0,.3,.24,.3,i%2?l:c);for(let i=0;i<4;i++){const y=1.180+i*.24,w=1.35-abs(i-1.500)*.16;for(let k=0;k<9;k++){const q=(k/8-.5)*PI*1.35;B(S,-.25+cos(q)*w*.5,y,sin(q)*w*.56,.2,.13,.2,c)}}
      B(S,-.2,.78,0,.7,.34,1,c);B(S,.3,2.360,0,1.200,1.060,1.120,c);B(S,.55,2.020,0,.72,.4,.8,l);B(S,0,1.450,0,.42,.5,.42,b[0],3);
    }else if(o.corps==="serpent"){
      for(let k=0;k<2;k++)for(let i=0;i<14;i++){const q=i/14*TAU,r=.78-k*.16;B(S,-.15+cos(q)*r,.32+k*.42,sin(q)*r,.56,.5,.56,(i+k)%2&&o.motif==="rayures"?b[0]:c)}
      for(let i=0;i<7;i++){const k=i/6,x=-.35+sin(k*PI*.9)*-.2+k*.8+sin(t*2+i*.4)*.03;B(S,x,.9+k*1.35,sin(t*1.600+i*.5)*.05,.9-k*.12,.5,.95-k*.14,c);B(S,x+.16,.88+k*1.35,sin(t*1.600+i*.5)*.05,.68-k*.1,.4,.66-k*.1,v)}
      B(S,f.hx,f.hy,0,1.150,.95,1.120,c);
    }else if(o.corps==="gelee"){
      const q=sin(t*3)*.04;B(S,-.05,1.120-q,0,2.100+q*2,1.900-q*3,2.150+q*2,c);B(S,-.05,.3,0,2.500,.62,2.560,d);for(let i=0;i<8;i++){const u=i/8*TAU+.3;B(S,-.05+cos(u)*1.120,.2,sin(u)*1.150,.5,.38+.1*sin(t*2+i*2),.5,d)}
      S.chair(false);for(let i=0;i<7;i++){const u=i*2.400,y=.7+((i*.37+t*.16)%1)*1.1,r=.95*Math.sqrt(max(0,1-((y-1.1)/1.02)**2));B(S,cos(u)*r-.05,y,sin(u)*r,.22+i%3*.07,.22+i%3*.07,.22+i%3*.07,l)}
    }else if(o.corps==="carapace"){
      B(S,-.15,1,0,2.100,1.100,2.050,v);B(S,-.22,1.240,0,2.240,1.460,2.260,c);B(S,f.hx,f.hy,0,1.060,.95,1.100,c);S.push().move(-.28,1.280,0).size(2.160,1.460,.1);S.ball(d,2);S.pop();S.push().move(-.15,.9,0).size(2.360,.2,2.400);S.ball(d,2);S.pop();
    }else if(o.corps==="dinosaure"){
      B(S,-.2,1.150,0,2.050,1.500,1.560,c);B(S,-.05,.98,0,1.750,1.200,1.300,v);for(let i=0;i<5;i++){const k=i/4;B(S,.3+k*.55,1.400+k*.62,0,.95-k*.2,.9-k*.2,.9-k*.2,c)}B(S,.85,2.240,0,1.050,.92,1.060,c);B(S,1.250,2.060,0,.95,.58,.8,c);for(const s of [-1,1])B(S,1.620,2.200,s*.16,.1,.1,.1,d);
    }else if(o.corps==="poire"){
      B(S,-.1,1.050,0,2.060,1.760,2.160,c);B(S,.12,.95,0,1.800,1.400,1.800,v);B(S,.15,1.820,0,1.300,1.150,1.360,c);B(S,f.hx,f.hy,0,1.220,1.060,1.240,c);
    }else{B(S,-.12,1.200,0,1.960,1.600,1.980,c);B(S,0,.98,0,1.780,1.200,1.720,v);B(S,.5,1.460,0,1.120,1.060,1.250,c)}
  }
  function motif(S,o,f,a,b,t){
    const lava=o.motif==="lave",col=lava?"#ff8a1f":b[0],m=lava?3:2;if(o.motif==="uni"||o.motif==="ventre"||o.corps==="squelette"||(o.corps==="serpent"&&!lava&&o.motif==="rayures"))return;
    const rx=o.corps==="robot"?0:f.L,top=f.cy,hy=f.H-top,w=f.W;
    if(o.corps==="robot"){for(let i=0;i<4;i++){S.push().move(-.6+i*.36,1.890,0);o.motif==="rayures"?(S.size(.16,.06,1.680),S.box(col,lava?3:0)):(S.size(.24,.06,.24).move(0,0,(i%2?1:-1)*1.800),S.tube(col,m));S.pop()}return}
    const at=(u,v0,v=v0+(o.corps==="poire"?.42:0))=>[-.15+rx*sin(v)*cos(u),top+hy*cos(v),w*sin(v)*sin(u)];
    if(o.motif==="rayures"){for(let i=0;i<4;i++){const x=-.7+i*.4,r=Math.sqrt(max(0,1-((x+.0)/1.05)**2));for(let k=0;k<15;k++){const q=(k/14-.5)*PI*1.02;S.push().move(x-.1,top+cos(q)*hy*r,sin(q)*w*r).turnX(q).size(.2,.3,.34);S.encrer(col,lava);S.pop()}}return}
    [[2.6,.25,.44],[.9,.55,.34],[-.9,.55,.34],[2.2,.85,.36],[-2.2,.85,.36],[3.14,1.1,.3],[1.5,1,.32],[-1.5,1,.32],[2.75,1.35,.24],[-2.75,1.35,.24]].forEach(([u,v,s],i)=>{const p=at(u,v),g=lava?.8+.2*sin(t*4+i):1;S.push().move(...p).turnY(u).turnZ(-v).size(s*g,.4,s*g);S.encrer(col,lava);S.pop()});
  }

  /* ---------- Jambes ---------- */
  function jambes(S,o,p,f,a,b){
    const t=p.t,[c,d]=a,y0=.72,kind=o.corps==="gelee"&&o.jambes==="pattes"?"":o.jambes,step=s=>{const q=sin(p.walk+(s>0?0:PI));return[q*.5*p.go,max(0,cos(p.walk+(s>0?0:PI)))*.42*p.go]};
    if(!kind)return;
    if(kind==="araignee"){for(const s of [-1,1])for(let k=0;k<4;k++){const q=sin(p.walk*1.500+k*1.700+(s>0?PI:0)),x=.55-k*.4,u=q*.26*p.go,h=max(0,cos(p.walk*1.500+k*1.700+(s>0?PI:0)))*.25*p.go;chain(S,[x,.9,s*f.W*.75],[x*1.3+u*.5,1.25+h,s*(f.W+.38)],.34,.27,d,4);chain(S,[x*1.3+u*.5,1.25+h,s*(f.W+.38)],[x*1.55+u,.12+h,s*(f.W+.68)],.28,.15,b[0],11)}return}
    if(kind==="tentacules"){for(let k=0;k<7;k++){const u=k/7*TAU+.25,w=sin(p.walk+k*1.9)*.24*p.go;chain(S,[cos(u)*.45-.05,.72,sin(u)*.5],[cos(u)*1.15+w,.13,sin(u)*1.2],.56,.26,c,8,.18,t+k,b[0])}return}
    if(kind==="roues"){for(const s of [-1,1])for(const x of [-.62,.55]){S.push().move(x,.38,s*(f.W*.8+.08)).turnX(PI/2);S.push().size(.8,.32,.8);S.tube(NUIT,2);S.pop();S.push().turnY(-p.walk*1.500);S.push().size(.48,.36,.48);S.tube(b[0],2);S.pop();S.push().size(.1,.38,.44);S.box("#fff8e6");S.pop();S.pop();S.pop()}S.push().move(-.03,.58,0).size(1.500,.26,f.W*1.300);S.box(d);S.pop();return}
    for(const s of [-1,1]){const [x,y]=step(s),z=s*.54;
      if(kind==="poule"){chain(S,[x*.3-.1,y0,z*.8],[x-.05,y+.14,z],.24,.19,"#ff9d1f",7);for(let k=-1;k<2;k++)chain(S,[x-.05,y+.1,z],[x+.5,y+.07,z+k*.28],.2,.14,"#ff9d1f",5);chain(S,[x-.05,y+.1,z],[x-.35,y+.07,z],.19,.13,"#ff9d1f",3);continue}
      chain(S,[x*.3-.05,y0+.06,z*.85],[x,y+.34,z],.58,.46,d,2,0,0,0,[0,-1,0]);
      if(kind==="sabots"){chain(S,[x*.5,.62,z],[x+.05,y+.3,z],.44,.36,c,2,0,0,0,[0,-1,0]);S.push().move(x+.1,y+.16,z).size(.56,.32,.52);S.tube(NUIT,2);S.pop();B(S,x+.05,y+.38,z,.56,.2,.54,IVOIRE)}
      else{const big=kind==="griffues"?.72:.86;B(S,x+.12,y+.22,z,big,.44,big*.74,d);for(let k=-1;k<2;k++)kind==="griffues"?cone(S,x+.12+big*.52,y+.16,z+k*.2,-1.5,0,.2,.44,.2,IVOIRE,8):B(S,x+.12+big*.44,y+.15,z+k*.2,.24,.24,.2,b[0])}}
  }

  /* ---------- Bras : hand() de monde.js donne la position de la main ---------- */
  function bras(S,o,p,f,a,b,hand){
    const [c,d,l]=a,t=p.t,k=o.bras,sh=o.corps==="dinosaure"?1.25:f.cy+.22;
    for(const s of [-1,1]){const i=s<0?0:1,h=hand(p,s,[.96,1.120,f.W+.36]),sx=.15,from=[sx,sh,s*f.W*.86],hit=p.arm[i];
      if(k==="tentacules"){chain(S,from,h,.5,.34,c,11,.12*(1-hit),t+s,b[0],[0,0,s]);S.push().move(...h);for(let j=-1;j<2;j++)chain(S,[0,0,0],[.5,j*.12,j*.26+s*.06],.28,.15,b[0],5,.1,t*1.300+j);S.pop();continue}
      if(k==="ailes"){chain(S,from,h,.34,.28,d,6,0,0,0,[0,0,s]);const fl=sin(t*3)*.12+(p.h>.1?sin(t*22)*.5:0);S.chair(false);for(let j=0;j<5;j++){const q=j/4;S.push().move(from[0]+(h[0]-from[0])*q-.1,from[1]+(h[1]-from[1])*q+.05,from[2]+(h[2]-from[2])*q).turnY(-s*(.5+q*.5)).turnX(s*(.25+fl)).move(-.42-q*.12,0,0).size(1.100+q*.3,.12,.36);S.ball(j%2?b[0]:c,2);S.pop()}S.chair(true);B(S,h[0],h[1],h[2],.52,.46,.5,d);for(let j=-1;j<2;j++)cone(S,h[0]+.34,h[1],h[2]+j*.16,-1.57,0,.13,.34,.13,IVOIRE,8);continue}
      chain(S,from,h,.5,.36,k==="gants_boxe"?c:d,6,0,0,0,[0,0,s]);S.push().move(...h).turnY(-s*.22*(1-hit)).turnZ(p.carry*1.2);
      if(k==="pinces"){const q=.26+sin(t*2.500+s)*.05-hit*.14-p.guard*.1;B(S,0,0,0,.9,.68,.78,c);for(const e of [-1,1]){S.push().move(.3,0,e*.22).turnY(e*(q*1.500+.22));for(let i=0;i<7;i++){const k=i/6;B(S,k*.82,0,e*(sin(k*2.6)*.2),.44-k*.3,.42-k*.3,.38-k*.26,e*s>0?c:b[0])}for(let i=0;i<3;i++)B(S,.3+i*.17,0,e*(sin((.36+i*.2)*2.6)*.2)-e*.13,.13,.14,.12,IVOIRE,8);S.pop()}}
      else if(k==="griffes"){B(S,0,0,0,.72,.56,.74,d);for(let j=-1;j<3;j++){const z=(j-.5)*.2;S.push().move(.38,0,z).turnY(z*.5).turnZ(-1.57+.2*(1-hit)).move(0,.2,0).size(.17,.72,.17);S.cone(IVOIRE,8);S.pop()}}
      else if(k==="gants_boxe"){S.chair(false);B(S,.14,0,0,1.020,.9,.95,"#e8202a");B(S,.1,.16,-s*.4,.5,.42,.36,"#e8202a");S.push().move(-.36,0,0).turnZ(PI/2).size(.62,.26,.62);S.tube("#fff8e6",2);S.pop();S.chair(true)}
      else{B(S,0,0,0,.86,.7,.86,d);for(let j=-1;j<2;j++)for(let i=0;i<3;i++)B(S,.32+i*.14,.02-i*i*.045,j*(.27+i*.035),.3-i*.02,.31-i*.02,.23,c);for(let i=0;i<3;i++)B(S,.08+i*.1,.16+i*.03,-s*(.36+i*.07),.3,.27,.25-i*.02,c)}
      S.pop()}
  }

  /* ---------- Dos et queue ---------- */
  const spine=(f,k)=>{const u=-.45+k*1.75;return[-.15-sin(u)*f.L*.98,f.cy+cos(u)*(f.H-f.cy),u]};
  function dos(S,o,p,f,a,b,e){
    const t=p.t,k=o.dos,[c]=b;
    if(k==="epines")for(let i=0;i<6;i++){const [x,y,u]=spine(f,i/5);cone(S,x,y+.12,0,u,0,.34-abs(i-2)*.03,.8-abs(i-2)*.09,.26,e[0]);if(i%2)for(const s of [-1,1])cone(S,x,y-.02,s*.42,u,s*.5,.22,.5,.2,e[0])}
    if(k==="nageoire"){for(let i=0;i<6;i++){const [x,y,u]=spine(f,i/6);cone(S,x,y+.28,0,u+.35,0,.62,1.25-abs(i-2)*.17,.12,i%2?b[2]:c)}}
    if(k==="ailes"){const fl=.3+sin(t*3)*.16+(p.h>.1?sin(t*24)*.6:0);for(const s of [-1,1]){S.push().move(-.4,f.H-.25,s*.35).turnX(-s*fl);for(let i=0;i<4;i++){S.push().turnY(-s*(-.5-i*.42)).move(0,0,s*(.85-i*.08)).size(.5,.08,1.700-i*.2);S.ball(i%2?b[2]:c,2);S.pop()}chain(S,[0,.05,0],[.55,.08,s*1.45],.2,.1,b[1],26);S.pop()}}
    if(k==="coquille"){const r=[1.3,1.060,.8,.55,.32];for(let i=0;i<5;i++)for(const s of i?[-1,1]:[1])B(S,-.5-i*.03,f.H-.1+i*.04,s*i*.2,r[i],r[i]*.96,.5,i%2?b[1]:c);}
    if(k==="champignons")[[-.1,.1,.5,.62],[-.65,-.42,.42,.5],[-.72,.45,.62,.72],[-.2,-.5,.3,.42],[-1,0,.34,.44]].forEach(([x,z,h,r],i)=>{const y=f.cy+(f.H-f.cy)*Math.sqrt(max(.1,1-((x+.15)/f.L)**2-(z/f.W)**2))-.08;S.push().move(x,y+h/2,z).size(.18,h,.18);S.tube(IVOIRE,8);S.pop();S.push().move(x,y+h,z);S.push().size(r,r*.62,r);S.ball(i%2?b[0]:"#f0371f",2);S.pop();for(let j=0;j<4;j++)B(S,cos(j*1.57+.6)*r*.3,r*.22,sin(j*1.57+.6)*r*.3,.1,.06,.1,"#fff");S.pop()});
    if(k==="cristaux")for(let i=0;i<9;i++){const [x,y]=spine(f,(i%5)/5),s=i%3-1,q=.55+.3*sin(i*7);cone(S,x,y+q*.3-abs(s)*.12,s*.36,(i%2-.5)*.5+.35,s*.55,.24,q*1.3,.24,i%3?e[0]:e[2],3)}
    if(k==="cape")for(let i=0;i<6;i++){const q=i/5,w=sin(t*3-i*.8)*.08*i+p.go*.1*i;S.push().move(-.62-q*.95-w*.6,f.H-.1-q*1.25+w,0).turnZ(.9-q*.25).size(.5,.09,1.15+q*.75);S.box(i%2?b[1]:c);S.pop()}
    if(k==="fleurs")for(let i=0;i<7;i++){const x=-.05-(i%4)*.3,z=(i%3-1)*.48+(i%2)*.1,y=f.cy+(f.H-f.cy)*Math.sqrt(max(.08,1-((x+.15)/f.L)**2-(z/f.W)**2));S.push().move(x,y+.1,z).turnX(z*.8);fleur(S,.5,["#ff6fb0","#ffffff","#ffc928","#8a3fe0"][i%4],t+i);S.pop()}
    if(k==="fusees")for(const s of [-1,1]){S.push().move(-.72,f.H-.25,s*.42).turnZ(.55);S.push().size(.44,1.100,.44);S.tube("#e9e6df",2);S.pop();S.push().move(0,.75,0).size(.46,.5,.46);S.cone("#f0371f",2);S.pop();S.push().move(0,-.62,0).turnZ(PI).size(.34,.5+.16*sin(t*30),.34);S.cone("#ffb01f",3);S.pop();S.pop()}
  }
  function fleur(S,r,c,t){const n=6;for(let i=0;i<n;i++){const u=i/n*TAU+sin(t)*.1;B(S,cos(u)*r*.34,0,sin(u)*r*.34,r*.42,r*.16,r*.42,c)}B(S,0,r*.1,0,r*.36,r*.24,r*.36,c==="#ffc928"?"#8f5530":"#ffc928")}
  function queue(S,o,p,f,a,b,e){
    const t=p.t,k=o.queue;if(k==="rien")return;const [c,d]=a,w=i=>sin(t*2.400-i*.6+p.walk*.5)*.11*i,x0=-f.L*.86;
    if(k==="pompon"){B(S,x0-.2,f.cy-.05,0,.72,.72,.72,b[2]);for(let i=0;i<7;i++){const u=i/7*TAU;B(S,x0-.24,f.cy-.05+cos(u)*.26,sin(u)*.26,.34,.34,.34,b[0])}return}
    const up=k==="dard",n=up?8:6;let q;for(let i=0;i<n;i++){q=up?[x0-.15-sin(i/n*2.9)*.95,.8+i*.3,w(i)*.4]:[x0-.08-i*.26,.85-i*.075,w(i)];const r=up?.5-i*.025:.78-i*.1;B(S,q[0],q[1],q[2],r,r,r,i%2?d:c)}
    if(up)cone(S,q[0]+.28,q[1]+.18,q[2],-1.300,0,.34,.8,.34,e[0],o.motif==="lave"?3:2);
    if(k==="poisson")for(const s of [-1,1]){S.push().move(q[0]-.38,q[1]+.05,q[2]+s*.3).turnY(-s*.6+PI).size(.95,.14,.5);S.ball(b[0],2);S.pop()}
    if(k==="fourche"){S.push().move(q[0]-.3,q[1]+.05,q[2]).turnZ(PI/2).size(.62,.62,.2);S.cone(e[0],2);S.pop()}
    if(k==="longue")for(let i=1;i<5;i++)cone(S,x0-.08-i*.26,1.200-i*.13,w(i),.4,0,.16,.32,.14,b[0]);
  }

  /* ---------- Tête : yeux, bouche, oreilles, coiffe, accessoires ---------- */
  function oeil(S,x,y,z,r,kind,p,iris,c){
    const shut=p.t%3.700<.13||p.down>.6;
    if(kind==="lumineux"){B(S,x,y,z,r,r,r,NUIT);if(!shut)B(S,x+r*.24,y+r*.1,z,r*.74,r*.74,r*.74,iris,3)}
    else{S.push().move(x,y,z).turnY(-z*.25).turnZ(.1).size(r);S.ball(iris,6);S.pop()}
    /* paupières : haute et basse, selon l'humeur */
    const sl=kind==="endormis",fe=kind==="feroces";S.push().move(x,y,z).turnX(fe?(z<0?-1:z>0?1:0)*.42:0).turnZ(shut?-.75:sl?-.12:fe?.12:.62).size(r*1.17);S.ball(c,7);S.pop();
    S.push().move(x,y,z).turnX(PI).turnZ(shut?.3:sl||fe?.55:.85).size(r*1.14);S.ball(c,7);S.pop();
  }
  function tete(S,o,p,f,a,b,e){
    const t=p.t,[c,d]=a,x=f.hx,y=f.hy,r=f.hr,n=+o.nbyeux,rob=o.corps==="robot",iris=o.yeux==="lumineux"?(SOUFFLE[o.souffle]):e[0]==="#2f2d3d"||e[0]==="#f4efe4"?"#17a2a2":e[0],fx=x+r*(o.corps==="dinosaure"?.62:.78),ty=y+r*.86;
    /* yeux : en une ou deux rangées */
    const er=n===1?.82:n===2?.52:n===3?.46:.38,pos=n===1?[[0,0]]:n===2?[[-.3,0],[.3,0]]:n===3?[[0,.2],[-.42,0],[.42,0]]:n===4?[[-.2,.22],[.2,.22],[-.46,-.04],[.46,-.04]]:n===5?[[0,.3],[-.36,.2],[.36,.2],[-.56,-.06],[.56,-.06]]:[[-.17,.34],[.17,.34],[-.44,.18],[.44,.18],[-.6,-.1],[.6,-.1]];
    const ped=o.yeux==="pedoncules",eyes=pos.map(([z,v])=>ped?[x+.2+sin(t*2+z*5)*.04,y+r+.34+v*.9,z*1.35]:[fx-abs(z)*.32-v*.5+(rob?.02:0),y+r*.34+v,z]);
    eyes.forEach(([u,v,z])=>{S.chair(true);if(ped)chain(S,[x+.1,y+r*.5,z*.7],[u,v,z],.24,.19,c,8);S.chair(false);oeil(S,u,v,z,er,o.yeux,p,iris,c)});
    /* bouche */
    const my=y-r*.52,mx=x+r*.84+(o.corps==="dinosaure"?.34:0),q=p.mouth,k=o.bouche;
    const levre=w=>{S.chair(true);for(let i=0;i<14;i++){const u=i/14*TAU;B(S,mx+.03-abs(cos(u))*.2+q*.05,my-q*.14+sin(u)*(.2+q*.24),cos(u)*w*.56,.24,.19,.22,c)}S.chair(false)};
    const trou=(w,h)=>{levre(w);S.push().move(mx,my-q*.14,0).size(.5+q*.2,h+q*.44,w);S.ball("#4a0820");S.pop()};
    if(k==="crocs"||k==="defenses"){trou(.84,.26);for(let i=0;i<5;i++){const z=((i+.5)/5-.5)*.72;cone(S,mx+.15+q*.07-abs(z)*.16,my+.09+q*.08,z,PI,0,.14,.26,.14,"#fff6e0",8);if(k==="crocs")cone(S,mx+.16+q*.07-abs(z)*.16,my-.05-q*.31,z,0,0,.14,.28,.14,"#fff6e0",8)}if(k==="defenses")for(const s of [-1,1]){S.push().move(mx+.16,my+.02,s*.4).turnX(s*.25).turnZ(-.5).move(0,.28,0).size(.22,.8,.22);S.cone(IVOIRE,8);S.pop()}}
    if(k==="bec"){S.push().move(mx+.2,my+.2,0).turnZ(-1.57+.12+q*.35).size(.44,.86,.66);S.cone("#ff9d1f",2);S.pop();S.push().move(mx+.14,my-.02-q*.1,0).turnZ(-1.57-.1-q*.5).size(.28,.62,.52);S.cone("#d9700a",2);S.pop()}
    if(k==="sourire"){trou(.96,.24);for(let i=0;i<6;i++){const z=(i-2.5)*.125;B(S,mx+.17+q*.06-z*z*.5,my+.05+q*.05,z,.13,.2+q*.05,.125,"#fff6e0",2)}B(S,mx+.06,my-.16-q*.2,0,.34,.14+q*.1,.44,"#ff6f8a")}
    if(k==="trompe"){S.chair(true);for(let i=0;i<8;i++){const u=i/7,z=sin(t*2-i*.5)*.05*i;B(S,mx+.02+sin(u*1.9)*(.5+q*.5),my+.24-u*.95+q*u*1.3+(u>.7?(u-.7)*.9:0),z,.48-u*.24,.48-u*.24,.48-u*.24,i%2?d:c)}S.chair(false)}
    if(k==="tentacules"){S.chair(true);for(let j=0;j<5;j++){const s=(j-2)/2;for(let i=0;i<8;i++){const u=i/7,w=sin(t*3.200+j*1.300-u*4)*.3*u;B(S,mx+.02+u*.5+q*.5*u-abs(s)*.14,my+.05-u*u*.6-q*.15,s*(.38+u*.3+q*u*.4)+w,.3-u*.15,.3-u*.15,.31-u*.11,i%2?b[0]:c)}}S.chair(false)}
    /* oreilles et cornes */
    const k2=o.tete;S.chair(k2==="cornes"||k2.startsWith("oreilles"));for(const s of [-1,1]){
      if(k2==="cornes"){S.push().move(x-.05,ty-.12,s*r*.62).turnX(s*.55);for(let i=0;i<5;i++)B(S,i*i*.022,i*.17,0,.34-i*.055,.28,.34-i*.055,i%2?e[0]:IVOIRE);S.push().move(.42,.84,0).turnZ(-.7).size(.15,.34,.15);S.cone(IVOIRE,8);S.pop();S.pop()}
      if(k2==="antennes"){const w=sin(t*3+s)*.08;chain(S,[x+.15,ty-.1,s*.22],[x+.42+w,ty+.72,s*.52],.13,.11,d,9);B(S,x+.42+w,ty+.78,s*.52,.26,.26,.26,SOUFFLE[o.souffle],3)}
      if(k2==="oreilles_lapin"){const w=sin(t*2+s)*.06;S.push().move(x-.1,ty-.1,s*.3).turnX(s*(.2+w)).turnZ(.15+p.go*.25);S.push().move(0,.66,0).size(.28,1.420,.44);S.ball(c,2);S.pop();S.push().move(.09,.66,0).size(.18,1.1,.26);S.ball("#ffb0c8",2);S.pop();S.pop()}
      if(k2==="oreilles_chat"){cone(S,x-.02,ty+.12,s*r*.66,0,s*.32,.34,.66,.5,c);cone(S,x+.07,ty+.1,s*r*.65,0,s*.32,.22,.46,.32,"#ffb0c8")}
      if(k2==="oreilles_rondes"){B(S,x-.1,y+r*.66,s*(r+.18),.26,.8,.8,c);B(S,x,y+r*.66,s*(r+.18),.2,.54,.54,b[2])}
      if(k2==="bois_cerf"){const q0=[x-.05,ty-.1,s*.26],q1=[x-.1,ty+.55,s*.62],q2=[x+.05,ty+1.05,s*.85];chain(S,q0,q1,.2,.17,"#8f5530",8);chain(S,q1,q2,.17,.1,"#8f5530",7);chain(S,q1,[x+.42,ty+.85,s*.7],.16,.09,"#8f5530",7);chain(S,q1,[x-.32,ty+.9,s*.95],.16,.09,"#8f5530",7)}}
    S.chair(false);
    if(k2==="licorne"){S.push().move(x+r*.42,ty-.06,0).turnZ(-.45);S.push().move(0,.5,0).size(.34,1.16,.34);S.cone("#ffe9b0",8);S.pop();for(let i=0;i<54;i++){const k=i/54,u=k*15,q=.155*(1-k);B(S,cos(u)*q,k*1.05-.04,sin(u)*q,.1-k*.05,.09-k*.04,.1-k*.05,"#f0b93a")}S.pop()}
    if(k2==="crete")for(let i=0;i<6;i++){const u=i/5*1.9-.7;cone(S,x-sin(u)*r*.86,y+cos(u)*r*.86+.2,0,u,0,.34,.72-abs(i-2)*.07,.2,i%2?e[0]:b[0])}
    if(k2==="flammes"){for(let i=0;i<9;i++){const u=i*2.4,h=.55+.3*sin(t*9+i*2);S.push().move(x-.05+cos(u)*.1*Math.sqrt(i),ty-.05+h*.35,sin(u)*.14*Math.sqrt(i)).turnX(sin(u)*.3).turnZ(-cos(u)*.3).size(.34,h*1.25,.34);S.cone(i%3?"#ff7a1a":"#ffd83a",3);S.pop()}if(!p.photo)S.glow(x,ty+.35,0,.9,"#ff8a1f",.35)}
    /* coiffe, posée un peu en arrière pour laisser voir les yeux */
    const h=o.coiffe,hy=ty-.04+(rob?-.04:0);if(h!=="rien"){S.push().move(x-.14,hy,0).turnZ(.12);
      const tb=(y,a2,b2,col,m=2)=>{S.push().move(0,y,0).size(a2,b2,a2);S.tube(col,m);S.pop()};
      if(h==="haut_de_forme"){tb(.04,1.240,.09,NUIT);tb(.48,.78,.84,NUIT);tb(.18,.82,.2,b[0])}
      if(h==="couronne"){tb(.14,.9,.28,"#ffc928");for(let i=0;i<7;i++){const u=i/7*TAU;cone(S,cos(u)*.38,.42,sin(u)*.38,0,0,.22,.36,.22,"#ffc928");B(S,cos(u)*.38,.62,sin(u)*.38,.11,.11,.11,i%2?"#ff3050":"#3fe0ff",3)}}
      if(h==="chapeau_sorcier"){tb(.04,1.440,.08,"#57209c");S.push().move(0,.48,0).size(.84,.9,.84);S.cone("#57209c",2);S.pop();cone(S,-.1,1.020,0,.5,0,.3,.56,.3,"#57209c");tb(.14,.84,.14,"#ffc928")}
      if(h==="casque_viking"){B(S,0,.06,0,1.160,.86,1.180,"#9aa2b2");tb(.06,1.200,.14,"#d9a520");for(const s of [-1,1]){S.push().move(0,.2,s*.56).turnX(s*1.05);for(let i=0;i<4;i++)B(S,0,i*.16,-s*i*i*.035,.28-i*.045,.24,.28-i*.045,IVOIRE);S.push().move(0,.68,-s*.38).turnX(-s*.6).size(.14,.34,.14);S.cone(IVOIRE,8);S.pop();S.pop()}}
      if(h==="toque"){tb(.2,.76,.42,"#ffffff");for(let i=0;i<6;i++){const u=i/6*TAU;B(S,cos(u)*.28,.56,sin(u)*.28,.52,.46,.52,"#ffffff")}B(S,0,.72,0,.6,.44,.6,"#fff8e6")}
      if(h==="bonnet"){B(S,0,.08,0,1.150,.98,1.180,b[0]);tb(.04,1.180,.24,b[2]);B(S,0,.66,0,.36,.36,.36,"#ffffff")}
      if(h==="noeud"){for(const s of [-1,1]){S.push().move(.1,.2,s*.32).turnX(-s*PI/2).size(.56,.58,.3);S.cone("#ff3d7f",2);S.pop();B(S,.1,.2,s*.5,.26,.5,.2,"#ff3d7f")}B(S,.1,.2,0,.26,.26,.26,"#c41a58")}
      if(h==="fleur"){S.push().move(.1,.3,0).size(.08,.6,.08);S.tube("#35b04a");S.pop();S.push().move(.1,.64,0).turnZ(-.6);fleur(S,.9,b[0]==="#35b04a"?"#ff6fb0":b[0],t);S.pop()}
      if(h==="aureole")for(let i=0;i<16;i++){const u=i/16*TAU;B(S,cos(u)*.5,.62+sin(t*2)*.05,sin(u)*.5,.2,.13,.2,"#ffe680",3)}
      if(h==="pirate"){S.push().move(0,.18,0).size(.7,.5,1.3);S.ball(NUIT,2);S.pop();for(const s of [-1,1]){S.push().move(s*.2,.34,0).turnZ(-s*.3).size(.14,.72,1.500);S.ball(NUIT,2);S.pop();S.push().move(.34,.34,s*.14).turnX(s*.8).size(.06,.42,.1);S.ball("#fff8e6",2);S.pop()}B(S,.37,.42,0,.14,.26,.28,"#fff8e6")}
      if(h==="cowboy"){S.push().move(0,.06,0).size(1.300,.12,1.300);S.ball("#8f5530",2);S.pop();for(const s of [-1,1]){S.push().move(0,.14,s*.6).turnX(-s*.6).size(1.1,.1,.36);S.ball("#8f5530",2);S.pop()}B(S,0,.3,0,.76,.76,.7,"#8f5530");tb(.16,.76,.1,IVOIRE,8);B(S,.1,.66,0,.5,.14,.16,"#5c3218")}
      S.pop()}
    /* visage */
    const g=o.visage,ex=(ped?x+.2:fx)+er*.42,ey=ped?y+r+.34:y+r*.34;
    if(g==="lunettes"||g==="lunettes_soleil"){const sun=g==="lunettes_soleil",many=n>3,w=many?.5:er+.16,low=Math.min(...eyes.map(q=>q[1]));for(const [u,v,z] of many?[-1,1].map(q=>[max(...eyes.map(q=>q[0]))+.06,low+.12,q*.29]):eyes){const ex=u+er*.42,ey=v;if(sun){S.push().move(ex+.1,ey+.02,z).size(.12,w*.8,w);S.ball(NUIT,2);S.pop()}else for(let i=0;i<28;i++){const q=i/28*TAU;S.push().move(ex+.08,ey+cos(q)*w*.54,z+sin(q)*w*.54).turnX(q).size(.09,.09,w*.16);S.ball(NUIT,2);S.pop()}}if(!many)for(const s of [-1,1]){S.push().move(ex-.4,ey+.06,s*(n===1?.55:.64)).size(.84,.07,.07);S.box(NUIT);S.pop()}}
    if(g==="moustache")for(const s of [-1,1])for(let i=0;i<12;i++){const k=i/11,y=k<.55?-sin(k*5.7)*.07:(k-.55)**1.5*.75;B(S,mx+.3-k*.24,my+.26+y,s*(.05+k*.6),.2-k*.12,.22-k*.16,.2-k*.08,NUIT)}
    if(g==="nez_rouge")B(S,mx+.28,my+.34,0,.42,.42,.42,"#ff2a2a");
    if(g==="cache_oeil"&&n>1){const [u,v,z]=eyes[n-1],w=er+.14,cx=u+er*.36;S.push().move(cx,v+.02,z).turnZ(.3).size(.24,w,w);S.ball(NUIT,2);S.pop();if(!ped)for(let i=-6;i<7;i++){const q=z+i*.11;if(abs(i)>1)B(S,cx-.06-q*q*.75,v+.06-i*.05,q,.09,.09,.14,NUIT)}}
    if(g==="barbe")for(let i=0;i<11;i++){const z=(i/10-.5)*1.05,v=1-abs(z)*1.4;S.push().move(mx+.04-abs(z)*.3,my-.3-v*.24,z).turnZ(PI-.1).size(.3,.75*max(.5,v)+.05*sin(t*3+i),.26);S.cone("#fff8e6",2);S.pop()}
    return[mx,my];
  }

  /* p.born, de 0 à 1 : les pièces arrivent l'une après l'autre quand le monstre vient d'être créé */
  /* genre de peau (voir PF dans scene.js) et longueur des poils */
  const PEAU={serpent:1,dinosaure:1,carapace:3,gelee:4,squelette:5,robot:6};
  const peau=o=>PEAU[o.corps]!==undefined?[PEAU[o.corps],0]:/^oreilles|bois_cerf/.test(o.tete)||o.jambes==="sabots"||o.queue==="pompon"?[2,.13]:[0,0];
  function monstre(S,p,rec,hand){
    const o=rec.o||(rec.o=Pieces.lire(rec.p));S.corps(Peau.pour(rec.p,q=>assemble(q,Object.assign(Monde.pose(),{t:1,repos:true}),rec,hand)),...peau(o));const m=assemble(S,p,rec,hand);S.finCorps();return m;
  }
  function assemble(S,p,rec,hand){
    const o=rec.o||(rec.o=Pieces.lire(rec.p)),f=FORME[o.corps],a=C[o.couleur],b=C[o.couleur2],e=C[o.couleur3],born=p.born??1;let i=0,m=[1,1];
    const step=fn=>{const k=born>=1?1:min(1,max(0,born*9-i*1.15));S.etape(i++);if(k<=0)return;if(k>=1){fn();return}const q=1+2.7*(k-1)**3+1.7*(k-1)**2;S.push().move(0,(1-k)*1.6,0).size(max(.01,q));S.tint("#ffffff",1-k);fn();S.tint("#ffffff",0);S.pop()};
    const nu=o.corps==="robot";step(()=>{S.chair(!nu);corps(S,o,f,a,b,p.t);S.chair(false)});step(()=>{S.chair(o.jambes!=="roues");jambes(S,o,p,f,a,b);S.chair(false)});step(()=>motif(S,o,f,a,b,p.t));step(()=>{S.chair(true);queue(S,o,p,f,a,b,e);S.chair(false)});step(()=>{S.chair(true);bras(S,o,p,f,a,b,hand);S.chair(false)});step(()=>dos(S,o,p,f,a,b,e));step(()=>{m=tete(S,o,p,f,a,b,e)});
    return[m[0]+.1,m[1]];
  }
  const infos=rec=>{const o=Pieces.lire(rec.p);return{n:rec.n,cri:rec.cri,att:rec.att,voix:o.voix,c:{noir:"#9d9ab8",bleu:"#5b8bff",violet:"#b07aff",marron:"#d09a6a",gris:"#aab2c4",vert:"#4fd06a"}[o.couleur]||C[o.couleur][0],d:{blanc:"#7a7264",jaune:"#8a5c00",citron:"#4f6c00",dore:"#7a5200"}[o.couleur]||C[o.couleur][1],b:SOUFFLE[o.souffle],look:rec}};

  /* ---------- Portrait : une photo prise une seule fois ---------- */
  let studio,toile;const photos={};
  function photo(rec){
    if(photos[rec.p])return photos[rec.p];
    try{if(!toile){toile=document.createElement("canvas");toile.dataset.alpha="1";toile.width=toile.height=720;studio=Scene(toile)}
      if(studio){const S=studio;S.begin();Monde.monster(S,rec,Object.assign(Monde.pose(),{a:1.150,mouth:.6,arm:[.2,0],t:1,photo:true}));S.end({x:.15,y:1.550,z:0,yaw:.05,dist:7.4,pitch:.28,fov:.72},{clear:[0,0,0,0],time:1});
        const o=document.createElement("canvas");o.width=o.height=360;const x=o.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(toile,0,0,360,360);return photos[rec.p]=o.toDataURL("image/webp",.86)}}catch(e){/* pas de 3D : silhouette */}
    const c=infos(rec);return photos[rec.p]="data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><circle cx="180" cy="200" r="120" fill="${c.c}"/><circle cx="140" cy="170" r="30" fill="#fff"/><circle cx="220" cy="170" r="30" fill="#fff"/><circle cx="145" cy="175" r="13"/><circle cx="215" cy="175" r="13"/></svg>`);
  }
  return{monstre,infos,photo};
})();
