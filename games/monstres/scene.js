/*
 * Monstres en ville : petit moteur 3D en WebGL 2, sans bibliothèque. Tout est fait de cinq formes répétées des centaines de fois.
 * Repère : x vers la droite, y vers le haut, z vers le bas de l'écran vu d'en haut. Une unité = la largeur d'une rue.
 * const s = Scene(canvas) ; null si le téléphone ne sait pas le faire.
 *   s.begin(), puis s.push/pop/move/turnX/turnY/turnZ/size et s.box/ball/cone/tube/pyr(couleur, matière), s.glow(...), puis s.end(caméra, réglages)
 * Matières : 0 mate, 1 immeuble à fenêtres, 2 brillante, 3 lumineuse, 4 sol de la ville, 5 eau, 6 œil (regarde vers x), 7 paupière (demi-boule), 8 dent ou corne.
 * Peau : S.corps(peau de peau.js, genre, ton clair) avant un monstre ; ses boules dessinées sous S.chair(true) deviennent les os de cette peau.
 */
function Scene(canvas){
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:!!canvas.dataset.alpha,preserveDrawingBuffer:!!canvas.dataset.alpha,powerPreference:"high-performance"});
  if(!gl)return null;
  const SM=1536,CAP=5200;
  const VS=`#version 300 es
  precision highp float;
  layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 a;layout(location=3)in vec3 b;layout(location=4)in vec3 c;layout(location=5)in vec3 d;layout(location=6)in vec4 k;
  uniform mat4 V,L;out vec3 W,N,Q,Z;out vec4 K;out vec4 S;
  void main(){W=a*p.x+b*p.y+c*p.z+d;Z=vec3(length(a),length(b),length(c));Q=p;N=normalize(a*(n.x/dot(a,a))+b*(n.y/dot(b,b))+c*(n.z/dot(c,c)));K=k;S=L*vec4(W+N*.05,1.);gl_Position=V*vec4(W,1.);}`;
  const FS=`#version 300 es
  precision highp float;precision highp sampler2DShadow;
  in vec3 W,N,Q,Z;in vec4 K;in vec4 S;uniform sampler2DShadow M;uniform vec3 sun,eye;uniform float dim,time,cube;uniform vec4 beam;uniform vec3 beamC;out vec4 o;
  float h(vec2 v){return fract(sin(dot(floor(v),vec2(12.9,78.2)))*43758.5);}
  float nz(vec2 v){vec2 f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(v),h(v+vec2(1,0)),f.x),mix(h(v+vec2(0,1)),h(v+vec2(1,1)),f.x),f.y);}
  float light(){vec3 s=S.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float t=0.;for(int i=0;i<4;i++)t+=texture(M,vec3(s.xy+(vec2(i&1,i>>1)-.5)/${SM}.*1.6,s.z-.0016));return t*.25;}
  void main(){
    vec3 n=normalize(N),c=K.rgb*K.rgb;float m=floor(K.a+.5),em=0.;
    if(m==4.){
      vec2 g=mod(W.xz+vec2(5.,10.),2.5)-1.25,q=abs(g);float e=max(q.x,q.y),r=nz(W.xz*3.)*.05;
      vec3 road=vec3(.125,.13,.19)+r*.5,walk=vec3(.56,.53,.5)+r;
      vec2 s=mod(W.xz+vec2(6.25,11.25),2.5)-1.25;vec2 z=abs(s);           /* s : distance au milieu des rues */
      float dash=step(.5,fract(W.z*1.6))*step(z.x,.025)*step(.62,z.y)+step(.5,fract(W.x*1.6))*step(z.y,.025)*step(.62,z.x);
      float zeb=step(.42,z.y)*step(z.y,.6)*step(z.x,.3)*step(.45,fract(W.x*7.))+step(.42,z.x)*step(z.x,.6)*step(z.y,.3)*step(.45,fract(W.z*7.));
      c=mix(road,vec3(.8,.76,.62),clamp(dash+zeb,0.,1.));c=mix(c,walk,smoothstep(.93,.91,e));c=mix(c,walk*.72,smoothstep(.93,.91,e)*smoothstep(.86,.88,e));
      if(max(abs(W.x)-5.,abs(W.z)-10.)>.0)c=walk*.9;
    }
    if(m==5.){float w=nz(W.xz*1.3+time*.35)+nz(W.xz*2.7-time*.5)*.5;c=mix(vec3(.02,.2,.34),vec3(.05,.42,.52),w*.7);c+=smoothstep(1.16,1.3,w)*.5;}
    if(m==1.&&abs(n.y)<.5){
      vec2 u=abs(Q.x)>.499?vec2(Q.z*Z.z,Q.y*Z.y):vec2(Q.x*Z.x,Q.y*Z.y);float wd=abs(Q.x)>.499?Z.z:Z.x,nb=max(2.,floor(wd/.36));
      vec2 f=vec2((u.x/wd+.5)*nb,(u.y/Z.y+.5)*2.),i=floor(f);f=fract(f);
      float win=step(.22,f.x)*step(f.x,.78)*step(.24,f.y)*step(f.y,.8),lit=step(.62-dim*.45,h(i+floor(W.xz*.4)*7.+floor(W.y*1.1)));
      c=mix(c,mix(vec3(.05,.1,.2),vec3(1.,.5,.12),lit*.85),win);em=win*lit*(.2+dim*.55);
    }
    if(cube>.5&&m<2.){vec3 r=(.5-abs(Q))*Z,k=vec3(abs(n.x)>.5?9.:r.x,abs(n.y)>.5?9.:r.y,abs(n.z)>.5?9.:r.z);c*=1.+.35*smoothstep(.045,.02,min(k.x,min(k.y,k.z)));}
    float d=max(dot(n,sun),0.),l=d>0.?light():0.;vec3 v=normalize(eye-W);
    if(m==7.&&Q.y<0.)discard;
    if(m==6.){vec3 q=normalize(Q);float a=acos(clamp(q.x,-1.,1.)),g=atan(q.z,q.y),f=.5+.5*nz(vec2(g*7.,a*9.));vec3 iris=c*(.35+1.5*smoothstep(.16,.5,a))*f*1.5;
      vec3 w=mix(vec3(.93,.88,.78),vec3(.72,.42,.36),smoothstep(.9,1.9,a)*.8);w=mix(w,vec3(.75,.2,.16),smoothstep(.05,.0,abs(nz(vec2(g*3.,a*2.))-.5))*smoothstep(.75,1.3,a)*.5);
      c=mix(vec3(.008,.005,.012),iris,smoothstep(.2,.24,a));c=mix(c,vec3(.02),smoothstep(.46,.54,a)*(1.-smoothstep(.56,.6,a)));c=mix(c,w,smoothstep(.56,.62,a));}
    if(m==8.)c*=mix(vec3(.5,.34,.2),vec3(1.05),smoothstep(-.5,.05,Q.y))*(.9+.1*sin(Q.y*40.));
    vec3 amb=mix(vec3(.27,.25,.33),vec3(.5,.62,.86),n.y*.5+.5);
    vec3 col=c*(amb*(1.-dim*.72)+vec3(2.15,1.75,1.28)*d*l*(1.-dim*.86));
    if(m==2.){float s=pow(max(dot(n,normalize(sun+v)),0.),42.)*l;col+=s*.55*(1.-dim)+pow(1.-max(dot(n,v),0.),3.)*vec3(.32,.36,.5)*(.5+c);}
    if(m>=6.){float s=pow(max(dot(n,normalize(sun+v)),0.),m==6.?180.:60.)*(.3+.7*l);col+=s*(m==6.?1.6:.45)*(1.-dim*.5);if(m==6.){vec3 e=reflect(-v,n);col+=smoothstep(.55,.9,e.y)*.16+smoothstep(.93,.97,dot(n,normalize(vec3(.1,.75,0.)+v*.9)))*.9;}}
    if(beam.w>0.){vec2 r=W.xz-beam.xy;float f=dot(r,vec2(cos(beam.z),sin(beam.z))),q=length(r-vec2(cos(beam.z),sin(beam.z))*clamp(f,0.,beam.w));col+=(c+.03)*beamC*3.2/(1.+q*q*1.6)*(m==4.?1.:.4+.6*max(n.y,0.));}
    if(m==3.)col=c*(1.25+dim*.7);
    col+=c*em*2.2;col=col/(1.+col*.22);o=vec4(pow(clamp(col,0.,1.),vec3(.4545)),1.);
  }`;
  /* ---------- Peau : un maillage entraîné par les boules du monstre, rangées dans une texture ---------- */
  const OS=`precision highp float;precision highp sampler2D;
  layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;layout(location=3)in vec4 j;layout(location=4)in vec4 w;layout(location=5)in float a;
  uniform sampler2D B;uniform int row;uniform mat4 V,L;
  void os(out vec3 P,out vec3 N){P=N=vec3(0);for(int i=0;i<4;i++){int k=int(j[i]+.5)*3;vec4 x=texelFetch(B,ivec2(k,row),0),y=texelFetch(B,ivec2(k+1,row),0),z=texelFetch(B,ivec2(k+2,row),0);P+=w[i]*vec3(dot(x,vec4(p,1.)),dot(y,vec4(p,1.)),dot(z,vec4(p,1.)));N+=w[i]*vec3(dot(x.xyz,n),dot(y.xyz,n),dot(z.xyz,n));}N=normalize(N+1e-6);}`;
  const PV=`#version 300 es
  ${OS}
  uniform float poil,couches;out vec3 W,N,R;out vec4 K,S;out float A,H;
  void main(){vec3 P;os(P,N);H=couches>1.?float(gl_InstanceID)/(couches-1.):0.;P+=(N+vec3(0,-.55,0)*H)*H*poil;W=P;R=p;K=c;A=a;S=L*vec4(W+N*.06,1.);gl_Position=V*vec4(W,1.);}`;
  const PS=`#version 300 es
  ${OS}
  void main(){vec3 P,N;os(P,N);gl_Position=L*vec4(P,1.);}`;
  const PF=`#version 300 es
  precision highp float;precision highp sampler2DShadow;
  in vec3 W,N,R;in vec4 K,S;in float A,H;uniform sampler2DShadow M;uniform vec3 sun,eye,beamC;uniform vec4 beam,tint;uniform float dim,time,genre;out vec4 o;
  vec3 h3(vec3 v){v=vec3(dot(v,vec3(127.1,311.7,74.7)),dot(v,vec3(269.5,183.3,246.1)),dot(v,vec3(113.5,271.9,124.6)));return fract(sin(v)*43758.5);}
  float h1(vec3 v){return fract(sin(dot(v,vec3(12.99,78.23,37.72)))*43758.5);}
  float nz(vec3 v){vec3 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+1.),f.x),f.y),f.z);}
  /* cellules : distance au plus proche, au deuxième, hasard de la cellule */
  vec3 cel(vec3 v,float r){vec3 i=floor(v-.5),q;float a=9.,b=9.,c=0.;for(int k=0;k<8;k++){vec3 g=i+vec3(k&1,k>>1&1,k>>2);q=g+.5+(h3(g)-.5)*r-v;float d=dot(q,q);if(d<a){b=a;a=d;c=h1(g);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),c);}
  float light(){vec3 s=S.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float t=0.;for(int i=0;i<4;i++)t+=texture(M,vec3(s.xy+(vec2(i&1,i>>1)-.5)/${SM}.*1.6,s.z-.0022));return t*.25;}
  void main(){
    vec3 n=normalize(N),c=K.rgb*K.rgb,v=normalize(eye-W);float px=length(fwidth(R)),b=0.,sp=.35,du=40.,occ=A,sss=.35,fin=1.-smoothstep(.05,.11,px);
    if(genre==0.){                                        /* peau de crapaud : pores et verrues */
      vec3 q=cel(R*5.2,.9);float w=smoothstep(.34,.05,q.x)*step(.45,q.z),t=nz(R*26.);b=w*.05+t*.006*fin;c*=1.-.28*(1.-smoothstep(.2,.5,q.x))*step(.45,q.z)+w*.5;occ*=.9+.1*t;sp=.5;du=34.;
    }else if(genre==1.){                                  /* écailles */
      vec3 q=cel(R*vec3(7.5,9.,7.5),.55);float e=smoothstep(.02,.2,q.y-q.x);b=(e*.03+(.5-q.x)*.03)*fin;c*=mix(1.,.5+.5*e,fin)*(.82+.36*q.z);sp=.7;du=50.;sss=.2;
    }else if(genre==2.){                                  /* fourrure : des couches de brins */
      vec3 q=cel(R*19.,.9);float l=.35+.65*q.z;l*=.75+.5*nz(R*3.7);if(H>0.&&(H>l||q.x>.52*(1.-H*.75/l)))discard;c*=(.62+.75*H)*(.85+.35*q.z);occ*=.72+.28*H;sp=.05;du=12.;sss=.5;
    }else if(genre==3.){                                  /* carapace : plaques lisses et rayures fines */
      float t=nz(R*vec3(3.,9.,9.));b=t*.02+nz(R*30.)*.002*fin;c*=.8+.4*t;sp=1.1;du=90.;sss=.1;
    }else if(genre==4.){                                  /* gelée */
      b=nz(R*3.+time*.25)*.03;sp=1.5;du=120.;sss=1.2;
    }else if(genre==5.){                                  /* os */
      float t=nz(R*vec3(22.,5.,22.)),f=abs(nz(R*4.)-.5);b=t*.008*fin-smoothstep(.03,.0,f)*.014;c*=.86+.2*t;c*=1.-.45*smoothstep(.03,.0,f);sp=.25;du=22.;sss=.25;
    }else{sp=1.2;du=80.;sss=0.;}                          /* métal */
    c*=.82+.36*(nz(R*2.3)*.6+nz(R*5.1)*.4);
    vec3 dx=dFdx(W),dy=dFdy(W),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 gr=sign(det)*(dFdx(b)*r1+dFdy(b)*r2);n=normalize(abs(det)*n-gr+1e-9);
    occ=mix(occ,1.,.12);float nv=max(dot(n,v),0.),nl=dot(n,sun),l=nl>-.2?light():0.,d=max((nl+sss*.35)/(1.+sss*.35),0.);
    vec3 amb=mix(vec3(.3,.25,.31),vec3(.52,.64,.9),n.y*.5+.5)*occ;
    vec3 col=c*(amb*(1.-dim*.72)+vec3(2.2,1.78,1.3)*d*mix(l,1.,sss*.12)*mix(occ,1.,.45)*(1.-dim*.86));
    col+=c*c*sss*.5*pow(1.-nv,2.)*(.4+l)*(1.-dim*.7);                      /* lumière qui traverse les bords */
    vec3 hv=normalize(sun+v);col+=sp*pow(max(dot(n,hv),0.),du)*l*(1.-dim)*vec3(1.,.95,.85)*.8;
    col+=pow(1.-nv,3.5)*vec3(.4,.5,.72)*(.25+.5*sp)*occ*(n.y*.35+.65)*(1.-dim*.4);
    if(genre==4.)col+=c*.35*smoothstep(.2,1.,nv);
    if(beam.w>0.){vec2 r=W.xz-beam.xy;float f=dot(r,vec2(cos(beam.z),sin(beam.z))),q=length(r-vec2(cos(beam.z),sin(beam.z))*clamp(f,0.,beam.w));col+=(c+.03)*beamC*3.2/(1.+q*q*1.6)*(.4+.6*max(n.y,0.));}
    col=mix(col,K.rgb*K.rgb*(1.5+dim),K.a*(.8+.2*sin(time*4.+R.x*5.)));
    col=mix(col,tint.rgb*1.4,tint.a);col=col/(1.+col*.22);o=vec4(pow(clamp(col,0.,1.),vec3(.4545)),1.);
  }`;
  const SV=`#version 300 es
  layout(location=0)in vec3 p;layout(location=2)in vec3 a;layout(location=3)in vec3 b;layout(location=4)in vec3 c;layout(location=5)in vec3 d;uniform mat4 L;void main(){gl_Position=L*vec4(a*p.x+b*p.y+c*p.z+d,1.);}`;
  const SF="#version 300 es\nprecision mediump float;void main(){}";
  const GV=`#version 300 es
  layout(location=0)in vec2 p;layout(location=1)in vec4 a;layout(location=2)in vec4 c;uniform mat4 V;uniform vec3 R,U;out vec2 q;out vec4 k;void main(){q=p;k=c;gl_Position=V*vec4(a.xyz+(R*p.x+U*p.y)*a.w,1.);}`;
  const GF=`#version 300 es
  precision mediump float;in vec2 q;in vec4 k;out vec4 o;void main(){float d=length(q),a;if(k.a>1.5){a=smoothstep(1.,.93,d)*smoothstep(.72,.86,d)*(k.a-2.);}else{a=max(0.,1.-d);a=a*a*k.a+smoothstep(.34,.2,d)*k.a*.6;}o=vec4(k.rgb*a,1.);}`;
  function prog(v,f){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
    gl.linkProgram(p);const u={};for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i--;){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}return{p,u}}

  /* ---------- Formes ---------- */
  function boxG(){const v=[],t=[];[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].forEach(n=>{const u=[n[1],n[2],n[0]],w=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],b=v.length/6;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([i,j])=>{for(let k=0;k<3;k++)v.push((n[k]+u[k]*i+w[k]*j)/2);v.push(...n)});t.push(b,b+1,b+2,b,b+2,b+3)});return{v,t}}
  function ballG(a,b){const v=[],t=[];for(let i=0;i<=b;i++)for(let j=0;j<=a;j++){const y=Math.cos(i/b*Math.PI),r=Math.sin(i/b*Math.PI),q=j/a*Math.PI*2,x=r*Math.cos(q),z=r*Math.sin(q);v.push(x/2,y/2,z/2,x,y,z)}for(let i=0;i<b;i++)for(let j=0;j<a;j++){const k=i*(a+1)+j;t.push(k,k+1,k+a+1,k+1,k+a+2,k+a+1)}return{v,t}}
  /* tronc : rayon r0 en bas, r1 en haut, hauteur 1 centrée */
  function tubeG(n,r0,r1,off=0){const v=[],t=[],fl=n<5;for(let i=0;i<n;i++){const A=(i+off)/n*Math.PI*2,B=(i+1+off)/n*Math.PI*2,m=(A+B)/2,b=v.length/6,s=(r0-r1);[[A,r0,-.5],[A,r1,.5],[B,r1,.5],[B,r0,-.5]].forEach(([q,r,y])=>{const w=fl?m:q,l=Math.hypot(1,s);v.push(Math.cos(q)*r,y,Math.sin(q)*r,Math.cos(w)/l,s/l,Math.sin(w)/l)});t.push(b,b+1,b+2,b,b+2,b+3);
      for(const [y,r,ny] of [[.5,r1,1],[-.5,r0,-1]])if(r){const c=v.length/6;v.push(0,y,0,0,ny,0,Math.cos(A)*r,y,Math.sin(A)*r,0,ny,0,Math.cos(B)*r,y,Math.sin(B)*r,0,ny,0);t.push(c,c+1,c+2)}}return{v,t}}
  const geo={box:boxG(),ball:ballG(18,12),cone:tubeG(14,.5,0),tube:tubeG(16,.5,.5),pyr:tubeG(4,.7071,0,.5)};
  let main,shad,glo,mesh,fbo,tex,quad,lost=false,peau,pomb,osT,gpu;const LIG=6,LARG=1536,osD=new Float32Array(LARG*LIG*4);let corps=[],cur=null,chair=false;
  function build(){
    main=prog(VS,FS);shad=prog(SV,SF);glo=prog(GV,GF);mesh={};peau=pomb=null;gpu=new Map();
    for(const k in geo){const g=geo[k],m=mesh[k]={n:0,count:g.t.length,data:mesh_data[k]||(mesh_data[k]=new Float32Array(CAP*16)),vao:gl.createVertexArray(),buf:gl.createBuffer()};
      gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.v),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.t),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.bufferData(gl.ARRAY_BUFFER,CAP*64,gl.DYNAMIC_DRAW);for(let i=0;i<5;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,i<4?3:4,gl.FLOAT,false,64,i*12);gl.vertexAttribDivisor(2+i,1)}}
    quad={n:0,data:quad_data,vao:gl.createVertexArray(),buf:gl.createBuffer()};gl.bindVertexArray(quad.vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,quad.buf);gl.bufferData(gl.ARRAY_BUFFER,quad_data.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<2;i++){gl.enableVertexAttribArray(1+i);gl.vertexAttribPointer(1+i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(1+i,1)}
    gl.bindVertexArray(null);
    tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SM,SM);for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    osT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,osT);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,LARG,LIG);for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    gl.enable(gl.DEPTH_TEST);
  }
  /* la peau part sur la carte graphique la première fois qu'on la voit */
  function charge(p){let g=gpu.get(p);if(g)return g;if(!peau){peau=prog(PV,PF);pomb=prog(PS,SF)}g=gl.createVertexArray();gl.bindVertexArray(g);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,p.v,gl.STATIC_DRAW);let o=0;[3,3,4,4,4,1].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,76,o);o+=n*4});
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.t,gl.STATIC_DRAW);gl.bindVertexArray(null);gpu.set(p,g);return g}
  const mesh_data={},quad_data=new Float32Array(700*8);
  build();
  /* le système peut reprendre la carte graphique pendant une mise en veille */
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true});canvas.addEventListener("webglcontextrestored",()=>{lost=false;build()});

  /* ---------- Placement : trois axes et une position ---------- */
  let m=[1,0,0,0,1,0,0,0,1,0,0,0];const stack=[];
  const hex={},rgb=c=>typeof c!=="string"?c:hex[c]||(hex[c]=[1,3,5].map((i,k)=>parseInt(c.length<7?c[k+1]+c[k+1]:c.slice(i,i+2),16)/255));
  function rot(i,j,a){const c=Math.cos(a),s=Math.sin(a);for(let k=0;k<3;k++){const u=m[i+k],v=m[j+k];m[i+k]=u*c+v*s;m[j+k]=v*c-u*s}}
  let tint=null,tk=0;
  const put=name=>(c,mat=0)=>{const g=mesh[name];if(g.n>=CAP)return;const o=g.n++*16,d=g.data,q=rgb(c);for(let i=0;i<12;i++)d[o+i]=m[i];for(let i=0;i<3;i++)d[o+12+i]=tk?q[i]+(tint[i]-q[i])*tk:q[i];d[o+15]=mat};
  const boule=put("ball");
  function os(){const p=cur.p;if(cur.i>=p.n)return;const q=p.inv[cur.i],o=(cur.row*LARG+cur.i++*3)*4;for(let k=0;k<3;k++){for(let c=0;c<3;c++)osD[o+k*4+c]=m[k]*q[c*3]+m[3+k]*q[c*3+1]+m[6+k]*q[c*3+2];osD[o+k*4+3]=m[k]*q[9]+m[3+k]*q[10]+m[6+k]*q[11]+m[9+k]}}
  const S={
    /** Commence un monstre qui a une peau p (ou null : boules seules). genre : voir PF. poil : longueur des poils. */
    corps(p,genre=0,poil=0){cur=null;chair=false;if(!p||corps.length>=LIG||p.n*3>LARG)return S;cur={p,genre,poil,row:corps.length,i:0,t:tk?[...tint,tk]:[0,0,0,0]};corps.push(cur);
      /* une partie pas encore arrivée reste repliée dans le ventre */
      for(let i=0;i<p.n;i++)for(let k=0;k<3;k++){const o=(cur.row*LARG+i*3+k)*4;osD[o]=osD[o+1]=osD[o+2]=0;osD[o+3]=m[3+k]*1.1+m[9+k]}return S},
    finCorps(){cur=null;chair=false},chair(v){chair=v},etape(i){if(cur)cur.i=cur.p.pas[i]||0},
    /** Tache de couleur : peinte dans la peau, ou posée dessus s'il n'y a pas de peau. */
    encrer(c,k){if(!cur)boule(c,k?3:2)},
    begin(){corps=[];cur=null;chair=false;for(const k in mesh)mesh[k].n=0;quad.n=0;m=[1,0,0,0,1,0,0,0,1,0,0,0];stack.length=0;tk=0},
    push(){stack.push(m.slice());return S},pop(){m=stack.pop();return S},
    move(x,y,z){for(let k=0;k<3;k++)m[9+k]+=m[k]*x+m[3+k]*y+m[6+k]*z;return S},
    /* turnY(a) : l'axe x local pointe vers (cos a, sin a) sur le sol */
    turnY(a){rot(0,6,a);return S},turnZ(a){rot(0,3,a);return S},turnX(a){rot(3,6,a);return S},
    size(x,y=x,z=x){for(let k=0;k<3;k++){m[k]*=x;m[3+k]*=y;m[6+k]*=z}return S},
    /** Tourne au plus court pour que la direction a (unitaire) pointe vers (x, y, z) : un bras garde son épaisseur quand il se lève. */
    vise(a,x,y,z){const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;const [p,q,r]=a,c=p*x+q*y+r*z,u=q*z-r*y,v=r*x-p*z,w=p*y-q*x,k=1/Math.max(.05,1+c),R=[c+u*u*k,w+u*v*k,u*w*k-v,u*v*k-w,c+v*v*k,u+v*w*k,v+u*w*k,v*w*k-u,c+w*w*k],o=m.slice();for(let j=0;j<3;j++)for(let i=0;i<3;i++)m[j*3+i]=o[i]*R[j*3]+o[3+i]*R[j*3+1]+o[6+i]*R[j*3+2];return S},
    at(){return[m[9],m[10],m[11]]},
    /** Mélange toutes les couleurs suivantes avec c ; k de 0 à 1. */
    tint(c,k){tint=rgb(c);tk=k},
    box:put("box"),ball(c,mat){cur&&chair&&mat===2?os():boule(c,mat)},cone:put("cone"),tube:put("tube"),pyr:put("pyr"),
    /** Halo de lumière. ring : onde de choc. */
    glow(x,y,z,r,c,a=1,ring){if(quad.n>=700)return;const o=quad.n++*8,q=rgb(c);quad.data.set([x,y,z,r,q[0],q[1],q[2],ring?2+a:Math.min(1,a)],o)},
    end
  };
  /* ---------- Caméra et rendu ---------- */
  const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[i*4+j]+=b[i*4+k]*a[k*4+j];return o};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nor=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
  const look=(e,f,u)=>{const r=nor(cross(f,u)),v=cross(r,f);return{r,u:v,m:[r[0],v[0],-f[0],0,r[1],v[1],-f[1],0,r[2],v[2],-f[2],0,-dot(r,e),-dot(v,e),dot(f,e),1]}};
  const SUN=nor([-.62,.86,-.4]),LV=look([0,0,0],SUN.map(x=>-x),[0,0,-1]).m,LP=[1/11.5,0,0,0,0,1/12,0,0,0,0,-1/20,0,0,0,0,1],LM=mul(LP,LV);
  /** cam : { x, y, z visés, yaw, pitch, dist, fov, roll } ; o : { dim, time, beam:[x,z,angle,longueur], beamC, clear } */
  function end(cam,o={}){
    if(lost)return;const w=canvas.width,h=canvas.height,cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
    const e=[cam.x+cam.dist*cp*sy,cam.y+cam.dist*sp,cam.z+cam.dist*cp*cy],f=[-cp*sy,-sp,-cp*cy],u0=[-sp*sy,cp,-sp*cy],r0=cross(f,u0),ro=cam.roll||0,u=[0,1,2].map(i=>u0[i]*Math.cos(ro)+r0[i]*Math.sin(ro)),lk=look(e,f,u);
    const t=1/Math.tan(cam.fov/2),n=.5,z=90,V=mul([t*h/w,0,0,0,0,t,0,0,0,0,-(z+n)/(z-n),-1,0,0,-2*z*n/(z-n),0],lk.m);S.V=V;
    for(const k in mesh){const g=mesh[k];if(g.n){gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,g.data,0,g.n*16)}}
    const all=()=>{for(const k in mesh){const g=mesh[k];if(!g.n)continue;if(main.on)gl.uniform1f(main.u.cube,k==="box"?1:0);gl.bindVertexArray(g.vao);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,g.n)}};
    main.on=false;gl.disable(gl.BLEND);gl.depthMask(true);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(shad.p);gl.uniformMatrix4fv(shad.u.L,false,LM);all();
    const peaux=ombre=>{if(!corps.length)return;const g=corps.map(c=>charge(c.p)),q=ombre?pomb:peau,u=q.u;gl.useProgram(q.p);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,osT);if(ombre)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,LARG,corps.length,gl.RGBA,gl.FLOAT,osD,0);gl.uniform1i(u.B,1);gl.uniformMatrix4fv(u.L,false,LM);
      if(!ombre){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u.M,0);gl.uniformMatrix4fv(u.V,false,V);gl.uniform3fv(u.sun,SUN);gl.uniform3fv(u.eye,e);gl.uniform1f(u.dim,o.dim||0);gl.uniform1f(u.time,o.time||0);gl.uniform4fv(u.beam,o.beam||[0,0,0,0]);gl.uniform3fv(u.beamC,rgb(o.beamC||"#ffffff"))}
      corps.forEach((c,i)=>{gl.uniform1i(u.row,c.row);gl.bindVertexArray(g[i]);if(ombre)return gl.drawElements(gl.TRIANGLES,c.p.t.length,gl.UNSIGNED_INT,0);const n=c.poil?(o.poils||10):1;gl.uniform1f(u.genre,c.genre);gl.uniform1f(u.poil,c.poil);gl.uniform1f(u.couches,n);gl.uniform4fv(u.tint,c.t);gl.drawElementsInstanced(gl.TRIANGLES,c.p.t.length,gl.UNSIGNED_INT,0,n)})};
    peaux(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);const c=o.clear||[.06,.33,.46,1];gl.clearColor(...c);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p);main.on=true;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(main.u.M,0);gl.uniformMatrix4fv(main.u.V,false,V);gl.uniformMatrix4fv(main.u.L,false,LM);gl.uniform3fv(main.u.sun,SUN);gl.uniform3fv(main.u.eye,e);gl.uniform1f(main.u.dim,o.dim||0);gl.uniform1f(main.u.time,o.time||0);gl.uniform4fv(main.u.beam,o.beam||[0,0,0,0]);gl.uniform3fv(main.u.beamC,rgb(o.beamC||"#ffffff"));all();peaux(false);
    if(quad.n){gl.useProgram(glo.p);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.bindBuffer(gl.ARRAY_BUFFER,quad.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,quad.data,0,quad.n*8);gl.uniformMatrix4fv(glo.u.V,false,V);gl.uniform3fv(glo.u.R,lk.r);gl.uniform3fv(glo.u.U,lk.u);gl.bindVertexArray(quad.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,quad.n);gl.depthMask(true)}
    gl.bindVertexArray(null);
  }
  /** Position à l'écran, de 0 à 1, d'un point de la ville. */
  S.screen=(x,y,z)=>{const v=S.V;if(!v)return[.5,.5];const q=i=>v[i]*x+v[4+i]*y+v[8+i]*z+v[12+i],w=q(3);return[q(0)/w/2+.5,.5-q(1)/w/2]};
  return S;
}
