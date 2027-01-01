/* Monstres en ville : ce que l'on voit. Les deux monstres, les bâtiments, les voitures et les hélicoptères, faits de formes simples (scene.js). */
const LOTX=i=>(i%4)*2.5-3.75,LOTZ=i=>(i>>2)*2.5-8.75;
const Monde=(()=>{
  const {sin,cos,PI,abs,max,min}=Math,mix=(a,b,k)=>a+(b-a)*k,H=(i,k)=>{const v=sin(i*127.1+k*311.7)*43758.5;return v-Math.floor(v)};
  /** Pose de départ d'un monstre. arm : avancée de chaque poing, de 0 à 1. */
  const pose=()=>({x:0,z:0,a:0,h:0,walk:0,go:0,arm:[0,0],guard:0,carry:0,k:0,down:0,charge:0,mouth:0,flash:0,squash:0,t:0});

  /** Une main au bout de son bras. s : -1 gauche, 1 droite. Rend la position de la main. */
  function hand(p,s,R){
    const i=s<0?0:1,a=p.arm[i],g=p.guard*(1-a),c=p.carry,sw=sin(p.walk+(s>0?PI:0))*.28*p.go*(1-a);
    let x=R[0]+sw+a*1.150,y=R[1]+sin(p.t*2+s)*.04,z=s*(R[2]-a*.8);
    x=mix(x,1.28,g);y=mix(y,1.75,g);z=mix(z,s*.42,g);x=mix(x,.35,c);y=mix(y,2.75,c);z=mix(z,s*.72,c);
    if(p.repos)return[R[0]*.55,R[1]+.1,s*(R[2]+.55)];                 /* bras écartés : la peau se construit ainsi (peau.js) */
    x-=p.charge*.5;z+=s*p.charge*.25;y+=p.charge*.3;return[x,y,z];
  }
  function limb(S,a,b,r,c,n=4,axe){for(let i=0;i<=n;i++){const k=i/n;S.push().move(mix(a[0],b[0],k),mix(a[1],b[1],k)+sin(k*PI)*.12,mix(a[2],b[2],k));if(axe)S.vise(axe,b[0]-a[0],b[1]-a[1],b[2]-a[2]);S.size(r*(1.1-k*.2)).ball(c,2);S.pop()}}
  function foot(S,p,s,c,claw,big){
    const q=sin(p.walk+(s>0?0:PI)),x=q*.5*p.go,y=max(0,cos(p.walk+(s>0?0:PI)))*.42*p.go;
    S.push().move(x+.1,y+.22,s*.56).size(big,.44,big*.72);S.ball(c,2);S.pop();
    for(let k=-1;k<2;k++){S.push().move(x+.1+big*.5,y+.16,s*.56+k*.19).turnZ(-1.500).size(.2,.32,.2);S.cone(claw,8);S.pop()}
    limb(S,[x*.4-.05,.8,s*.48],[x+.02,y+.35,s*.55],.46,c,2,[0,-1,0]);
  }
  const jaw=(S,p,x,y,w,n,c)=>{const o=p.mouth;S.push().move(x,y-o*.16,0).size(.62+o*.22,.3+o*.42,w);S.ball("#4a0820");S.pop();for(let i=0;i<n;i++){const z=((i+.5)/n-.5)*w*.86;S.push().move(x+.2+o*.08-abs(z)*.18,y+.07-o*.34,z).size(.13,.26,.13);S.cone(c,8);S.pop();S.push().move(x+.16-abs(z)*.18,y+.15+o*.05,z*.92).turnZ(PI).size(.12,.2,.12);S.cone(c,8);S.pop()}};
  function eye(S,x,y,z,r,iris,p,c){const b=p.t%3.7<.13||p.down>.6,q=z<0?-1:z>0?1:0;S.chair(false);S.push().move(x,y,z).turnY(-z*.25).turnZ(.1).size(r);S.ball(iris,6);S.pop();
    S.push().move(x,y,z).turnX(q*.4).turnZ(b?-.75:.14).size(r*1.17);S.ball(c,7);S.pop();S.push().move(x,y,z).turnX(PI).turnZ(b?.3:.6).size(r*1.14);S.ball(c,7);S.pop();S.chair(true)}

  /** Croquebitume : crabe-scarabée rouge à pois, deux énormes pinces. */
  function croque(S,p){
    const R="#f0371f",D="#b81d14",Y="#ffc928",W="#fff0cf",t=p.t;
    S.chair(true);foot(S,p,-1,D,W,.74);foot(S,p,1,D,W,.74);
    for(const s of [-1,1])for(let k=0;k<3;k++){const q=sin(p.walk*1.500+k*2+s)*.13*p.go+sin(t*2+k)*.03,x=.15-k*.42;limb(S,[x,1,s*.85],[x-.2+q,.6,s*1.420],.2,D,3);S.push().move(x-.26+q*1.3,.32,s*1.56).turnX(s*2.600).size(.17,.6,.17);S.cone(Y,2);S.pop()}
    S.push().move(-.12,1.180,0).size(1.900,1.36,2.060);S.ball(R,2);S.pop();S.push().move(-.05,.92,0).size(1.75,.95,1.9);S.ball(W,2);S.pop();
    S.chair(true);[[-.1,1.8,0,.46],[-.45,1.68,.48,.36],[-.45,1.68,-.48,.36],[.22,1.700,.5,.28],[.22,1.700,-.5,.28],[-.8,1.450,.18,.28]].forEach(q=>{S.push().move(q[0],q[1],q[2]).turnX(q[2]*.7).turnZ(-q[0]*.5).size(q[3]*1.1,.7,q[3]*1.1);S.encrer(Y);S.pop()});
    for(let i=0;i<4;i++){S.push().move(-.62-i*.3,1.700-i*.32,0).turnZ(.7+i*.22).size(.26-i*.03,.52-i*.06,.26);S.cone(W,8);S.pop()}
    for(let i=0;i<5;i++){const w=sin(t*3-i*.7+p.walk*.5)*.09*i;S.push().move(-1.060-i*.27,.78-i*.05,w*1.3).size(.62-i*.09);S.ball(i%2?Y:R,2);S.pop()}
    S.push().move(.72,1.300,0).size(.95,.86,1.240);S.ball(R,2);S.pop();jaw(S,p,1.120,1.080,.86,6,W);
    for(const s of [-1,1]){const q=sin(t*2.300+s)*.05;limb(S,[.62,1.600,s*.34],[.76+q,2.150,s*.46],.17,R,3);eye(S,.8+q,2.260,s*.48,.5,"#17a2a2",p,R)}
    for(const s of [-1,1]){const h=hand(p,s,[.98,1.120,1.360]),o=.24+sin(t*2.500+s)*.05-p.arm[s<0?0:1]*.12-p.guard*.1;limb(S,[.28,1.250,s*.92],h,.42,D,6,[0,0,s]);
      S.push().move(...h).turnY(-s*.25*(1-p.arm[s<0?0:1])).turnZ(p.carry*1.2);S.push().size(.92,.66,.76);S.ball(R,2);S.pop();S.push().move(-.05,.27,0).size(.36,.4,.34);S.encrer(Y);S.pop();
      for(const f of [-1,1]){S.push().move(.42,0,f*.22).turnY(f*(o*1.500+.24));for(let i=0;i<7;i++){const k=i/6;S.push().move(k*.84-.06,0,f*sin(k*2.6)*.2).size(.48-k*.33,.46-k*.33,.42-k*.29);S.ball(R,2);S.pop()}for(let i=0;i<3;i++){S.push().move(.28+i*.17,0,f*(sin((.36+i*.2)*2.6)*.2-.14)).size(.13,.14,.12);S.ball(W,8);S.pop()}S.pop()}S.pop()}
    return[1.2,1.150];
  }
  /** Barbanouk : colosse marin bleu, trois yeux, barbe de tentacules et crête en nageoires. */
  function barba(S,p){
    const B="#2b50ea",D="#1a2fa6",C="#35dfe0",P="#ff8fc0",t=p.t;
    S.chair(true);foot(S,p,-1,D,C,.86);foot(S,p,1,D,C,.86);
    for(let i=0;i<6;i++){const w=sin(t*2.200-i*.6+p.walk*.5)*.13*i;S.push().move(-.95-i*.24,.86-i*.09,w).size(.86-i*.12);S.ball(i%2?D:B,2);S.pop()}
    S.push().move(-2.500,.62,sin(t*2.200-3.900+p.walk*.5)*.8).turnY(sin(t*2.200-3.600)*.5).size(.8,.16,.95);S.ball(C,2);S.pop();
    S.push().move(-.12,1.200,0).size(1.950,1.660,1.900);S.ball(B,2);S.pop();S.push().move(.1,1,0).size(1.700,1.250,1.550);S.ball("#a9e6ff",2);S.pop();
    for(let i=0;i<5;i++){const k=i-1.500;S.push().move(.28-i*.36,2.150-k*k*.13+(i<2?.08:0),0).turnZ(.55+i*.14).size(.5,.78-abs(k)*.1,.13);S.cone(C,2);S.pop()}
    [[-.3,1.850,.5],[-.3,1.850,-.5],[-.7,1.600,.42],[-.7,1.600,-.42],[.1,1.750,.68],[.1,1.750,-.68]].forEach((q,i)=>{S.push().move(...q).turnX(q[2]*.9).size(.26-i*.015,.34,.26);S.encrer(D);S.pop()});
    S.push().move(.62,1.500,0).size(1.040,1.080,1.260);S.ball(B,2);S.pop();
    for(const s of [-1,1]){S.push().move(.3,1.660,s*.72).turnY(s*.5).turnX(s*1.050).size(.5,.7,.1);S.cone(C,2);S.pop()}
    eye(S,.84,1.950,0,.52,"#ffb300",p,B);eye(S,.72,1.860,.46,.38,"#ffb300",p,B);eye(S,.72,1.860,-.46,.38,"#ffb300",p,B);
    if(p.mouth>.05)jaw(S,p,1.150,1.300,.8,5,"#fff");
    for(let j=0;j<6;j++){const s=(j-2.500)/2.500;for(let i=0;i<6;i++){const k=i/5,w=sin(t*3.200+j*1.300-i*.8)*.1*(i+1)*.55;S.push().move(.98+i*.14+p.mouth*.1*i-abs(s)*.12,1.220-k*k*.62-p.mouth*.22,s*(.5+k*.32+p.mouth*k*.4)+w).size(.34-i*.026);S.ball(i%2?C:j%2?B:"#4f74ff",2);S.pop()}}
    for(const s of [-1,1]){const i=s<0?0:1,h=hand(p,s,[.9,1.050,1.300]);limb(S,[.15,1.450,s*.86],h,.48,B,6,[0,0,s]);
      S.push().move(...h).turnY(-s*.2).turnZ(p.carry*1.2);S.push().size(.8,.6,.84);S.ball(D,2);S.pop();
      for(let f=-1;f<2;f++){const c=.32*(1-p.arm[i]);S.push().move(.36,.02,f*.26).turnY(f*c);S.push().move(.16,0,0).size(.52,.26,.24);S.ball(B,2);S.pop();S.push().move(.42,0,0).size(.24,.3,.3);S.ball(P,2);S.pop();S.pop()}S.pop()}
    return[1.150,1.200];
  }
  const KIND=[croque,barba],GENRE=[3,0];
  function connu(S,s,p){S.corps(Peau.pour(s,q=>KIND[s](q,Object.assign(pose(),{t:1,repos:true}))),GENRE[s]);const o=KIND[s](S,p);S.finCorps();return o}
  /** Dessine le monstre s (0, 1, ou la recette d'un monstre inventé) dans sa pose, avec ce qu'il porte. */
  function monster(S,s,p,seed=0){
    S.push().move(p.x,p.h,p.z).turnY(p.a);
    if(p.down){S.move(-.6*p.down,.62*p.down,0).turnZ(p.down*1.350)}
    const q=p.squash+p.charge*.06*sin(p.t*40),b=1.1+p.charge*.12;S.size(b*(1+q*.5),b*(1-q),b*(1+q*.5));
    if(p.flash>0)S.tint("#ffffff",min(1,p.flash)*.8);
    const mo=typeof s==="object"?Atelier.monstre(S,p,s,hand):connu(S,s,p);S.tint("#ffffff",0);
    if(p.k&&p.carry>.05){S.push().move(.35,2.950,0).turnZ(sin(p.t*7)*.04).size(p.carry);tower(S,0,0,0,p.k,p.k,seed,0);S.pop()}
    S.move(mo[0],mo[1],0);const o=S.at();S.pop();
    if(p.down>.7)for(let i=0;i<4;i++){const a=p.t*4+i*PI/2,u=p.x+cos(a)*.75+cos(p.a)*.4,w=p.z+sin(a)*.75+sin(p.a)*.4;S.glow(u,2.600,w,.36,"#ffd83a",1);S.push().move(u,2.600,w).turnY(-a*2).size(.2,.12,.2);S.pyr("#ffd83a",3);S.pop()}
    return o;                                                        /* la gueule, d'où part le souffle */
  }

  /* ---------- Ville ---------- */
  const WALL=["#fbe3bf","#f7a58a","#8fd3c4","#fdf3e3","#8bb8ea","#f3c65f","#e58aa6","#cfd6ea"],ROOF=["#d9482f","#2f7f86","#e78a2c","#5a4f9e"];
  /** Immeuble (2 étages au départ) ou tour (3). v : étages debout. wob : balancement après un coup. */
  function tower(S,x,y,z,v,w,i,wob){
    const big=w>2,c=WALL[(H(i,1)*8)|0],c2=WALL[(H(i,2)*8)|0],f=big?1.180:.98,wd=big?1.460:1.680,dp=big?1.460:1.500+H(i,3)*.2;
    S.push().move(x,y,z).turnY(((H(i,4)*4)|0)*PI/2);
    S.push().move(0,.06,0).size(wd+.14,.12,dp+.14);S.box("#6d6a78");S.pop();
    for(let k=0;k<v;k++){const n=k&&big?1-k*.13:1;S.turnX(wob*.05*(k+1)).turnZ(wob*.04);S.push().move(0,.12+f*(k+.5),0).size(wd*n,f*.96,dp*n);S.box(k%2&&!big?c2:c,1);S.pop();S.push().move(0,.12+f*(k+1)-.02,0).size(wd*n+.1,.08,dp*n+.1);S.box("#fff6e6");S.pop()}
    const top=.12+f*v;
    if(v<w){for(let k=0;k<7;k++){S.push().move((H(i,k+20)-.5)*wd*.8,top+.1,(H(i,k+30)-.5)*dp*.8).turnY(k).turnZ(H(i,k)-.5).size(.18+H(i,k+9)*.2,.3+H(i,k+4)*.35,.2);S.box(k%2?c:"#7b7583");S.pop()}}
    else if(big){const r=ROOF[(H(i,5)*4)|0];S.push().move(0,top+.1,0).size(.82,.2,.82);S.box(r);S.pop();
      if(H(i,6)<.5){S.push().move(0,top+.55,0).size(.8,.7,.8);S.pyr(r);S.pop();S.push().move(0,top+1.150,0).size(.05,.7,.05);S.tube("#4a4658");S.pop();S.push().move(0,top+1.5,0).size(.15);S.ball("#ff4030",3);S.pop()}
      else{S.push().move(0,top+.24,0).size(1,.06,1);S.tube("#4a4e63");S.pop();S.push().move(0,top+.28,0).size(.7,.04,.7);S.tube("#ffc928");S.pop();S.push().move(0,top+.3,0).size(.5,.04,.5);S.tube("#4a4e63");S.pop()}}
    else{const q=H(i,6);S.push().move(0,top+.03,0).size(wd-.16,.06,dp-.16);S.box(q<.35?"#7cc25a":"#c9b9a6");S.pop();
      if(q<.35)for(let k=0;k<4;k++){S.push().move((H(i,k+40)-.5)*1.1,top+.2,(H(i,k+50)-.5)*1).size(.34);S.ball("#3f9a4a");S.pop()}
      else{S.push().move(.34,top+.2,.3).size(.44,.32,.4);S.box("#e9e3da");S.pop();S.push().move(-.38,top+.36,-.32).size(.42,.5,.42);S.tube("#b9684a");S.pop();S.push().move(-.38,top+.7,-.32).size(.5,.24,.5);S.cone("#8c4630");S.pop()}}
    S.pop();
  }
  function houses(S,x,z,i){for(let k=0;k<4;k++){const u=x+(k&1?.44:-.44)+(H(i,k)-.5)*.08,w=z+(k&2?.44:-.44),c=WALL[(H(i,k+3)*8)|0],h=.4+H(i,k+6)*.16;if(H(i,k+11)<.18){tree(S,u,w,i+k);continue}S.push().move(u,h/2+.06,w).turnY(H(i,k+7)<.5?0:PI/2);S.push().size(.62,h,.56);S.box(c);S.pop();S.move(0,h/2+.17,0).size(.76,.36,.7);S.pyr(ROOF[(H(i,k+9)*4)|0]);S.pop()}}
  function tree(S,x,z,i,h=1){S.push().move(x,.15,z).size(.09,.3,.09);S.tube("#8a5a3a");S.pop();S.push().move(x,.44*h,z).size(.46*h,.56*h,.46*h);H(i,3)<.4?S.cone("#2f8f56"):S.ball(H(i,2)<.5?"#58b54c":"#3f9a4a");S.pop()}
  function park(S,x,z,i,dead){S.push().move(x,.05,z).size(1.74,.1,1.74);S.box("#86cc5c");S.pop();if(H(i,8)<.55){S.push().move(x+.1,.11,z).size(.95,.04,.75);S.ball("#4fc3e8",2);S.pop();S.push().move(x+.1,.1,z).size(1.100,.05,.9);S.ball("#f2e3b8");S.pop()}else{S.push().move(x,.12,z).size(.7,.08,.7);S.tube("#f2e3b8");S.pop();S.push().move(x,.3,z).size(.3,.4,.3);S.tube("#fff6e6");S.pop()}
    for(let k=0;k<7;k++){const a=k/7*PI*2+H(i,k),r=.66+H(i,k+5)*.12;if(!dead)tree(S,x+cos(a)*r,z+sin(a)*r,i+k,.9)}}
  function rubble(S,x,z,i,w){for(let k=0;k<(w>1?17:9);k++){const a=H(i,k+60)*6.3,r=Math.sqrt(H(i,k+70))*(w>1?.92:.8),q=.16+H(i,k+80)*(w>1?.36:.2);S.push().move(x+cos(a)*r,q*.32,z+sin(a)*r).turnY(a*3).turnZ(H(i,k)*.9-.4).size(q*1.3,q*.8,q);S.box(k%3?WALL[(H(i,1+(k&1))*8)|0]:"#77717f");S.pop()}S.push().move(x,.03,z).size(1.900,.05,1.900);S.tube("#57505e");S.pop()}
  /** Un pâté de maisons. w : ce qu'il y avait au départ, v : ce qu'il en reste. */
  function lot(S,i,v,w,wob){const x=LOTX(i),z=LOTZ(i);if(!w)park(S,x,z,i);else if(!v)rubble(S,x,z,i,w);else if(w===1)houses(S,x,z,i);else tower(S,x,0,z,v,w,i,wob||0)}
  function ground(S){S.push().move(0,-.5,0).size(10.5,1,20.5);S.box("#888888",4);S.pop();S.push().move(0,-.72,0).size(11,1,21);S.box("#8d8794");S.pop();S.push().move(0,-1.6,0).size(90,1,90);S.box("#ffffff",5);S.pop();
    /* ponts et bateaux */
    for(const s of [-1,1]){for(const k of [-1,1]){S.push().move(s*7.600,-.12,k*2.500).size(4.600,.16,.62);S.box("#6a6472");S.pop();for(let j=0;j<3;j++){S.push().move(s*(6+j*1.300),-.6,k*2.500).size(.3,1,.5);S.box("#a19aa8");S.pop()}}}}
  function boat(S,x,z,a,c){S.push().move(x,-1,z).turnY(a);S.push().size(1.300,.36,.5);S.ball(c);S.pop();S.push().move(-.1,.3,0).size(.5,.3,.3);S.box("#fff");S.pop();S.pop()}
  function car(S,c,flat){S.push().move(c.x,flat?.03:.13,c.z).turnY(c.a);if(flat)S.size(1.200,.25,1.3);S.push().size(.42,.15,.22);S.box(c.c);S.pop();S.push().move(-.02,.12,0).size(.22,.11,.19);S.box("#20243a");S.pop();S.pop()}
  function heli(S,x,y,z,a,t){S.push().move(x,y,z).turnY(a).turnZ(-.12);S.push().size(.72,.4,.4);S.ball("#5e7a35",2);S.pop();S.push().move(.2,.05,0).size(.34,.28,.32);S.ball("#bfeeff",2);S.pop();S.push().move(-.6,.05,0).size(.7,.1,.1);S.box("#4c652a");S.pop();S.push().move(-.95,.15,0).size(.16,.36,.05);S.box("#ffc928");S.pop();S.push().move(0,.28,0).turnY(t*26);S.push().size(1.700,.03,.12);S.box("#2a2d38");S.pop();S.turnY(PI/2).size(1.700,.03,.12);S.box("#2a2d38");S.pop();S.pop()}
  return{pose,monster,lot,tower,ground,boat,car,heli,WALL,H};
})();
