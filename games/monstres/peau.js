/* Monstres en ville : la peau des monstres. Les boules marquées « chair » (S.chair) sont fondues une seule fois en un corps continu, au repos ;
   ensuite, à chaque image, ces mêmes boules ne se dessinent plus : elles servent d'os et entraînent la peau. Le dessin est dans scene.js (S.corps). */
const Peau=(()=>{
  const {exp,log,hypot,max,min,floor,ceil,sqrt}=Math,PAS=.062,K=.06,BORD=.4;
  /* ---------- Un faux S : mêmes gestes que scene.js, mais il note les boules au lieu de dessiner ---------- */
  function carnet(){
    let m=[1,0,0,0,1,0,0,0,1,0,0,0],on=false;const pile=[],os=[],encre=[],pas=[],rien=()=>{};
    const rot=(i,j,a)=>{const c=Math.cos(a),s=Math.sin(a);for(let k=0;k<3;k++){const u=m[i+k],v=m[j+k];m[i+k]=u*c+v*s;m[j+k]=v*c-u*s}};
    const S={os,encre,pas,push(){pile.push(m.slice());return S},pop(){m=pile.pop();return S},move(x,y,z){for(let k=0;k<3;k++)m[9+k]+=m[k]*x+m[3+k]*y+m[6+k]*z;return S},
      turnY(a){rot(0,6,a);return S},turnZ(a){rot(0,3,a);return S},turnX(a){rot(3,6,a);return S},size(x,y=x,z=x){for(let k=0;k<3;k++){m[k]*=x;m[3+k]*=y;m[6+k]*=z}return S},vise(a,x,y,z){const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;const [p,q,r]=a,c=p*x+q*y+r*z,u=q*z-r*y,v=r*x-p*z,w=p*y-q*x,k=1/Math.max(.05,1+c),R=[c+u*u*k,w+u*v*k,u*w*k-v,u*v*k-w,c+v*v*k,u+v*w*k,v+u*w*k,v*w*k-u,c+w*w*k],o=m.slice();for(let j=0;j<3;j++)for(let i=0;i<3;i++)m[j*3+i]=o[i]*R[j*3]+o[3+i]*R[j*3+1]+o[6+i]*R[j*3+2];return S},at:()=>[m[9],m[10],m[11]],
      chair(v){on=v},etape(i){pas[i]=os.length},encrer(c,k){encre.push({m:m.slice(),c,k});},ball(c,mat){if(on&&mat===2)os.push({m:m.slice(),c})},tint:rien,glow:rien,box:rien,cone:rien,tube:rien,pyr:rien};
    return S;
  }
  const inv=m=>{const [a,b,c,d,e,f,g,h,i,x,y,z]=m,D=a*(e*i-f*h)-d*(b*i-c*h)+g*(b*f-c*e),q=[(e*i-f*h)/D,(c*h-b*i)/D,(b*f-c*e)/D,(f*g-d*i)/D,(a*i-c*g)/D,(c*d-a*f)/D,(d*h-e*g)/D,(b*g-a*h)/D,(a*e-b*d)/D];return[...q,-(q[0]*x+q[3]*y+q[6]*z),-(q[1]*x+q[4]*y+q[7]*z),-(q[2]*x+q[5]*y+q[8]*z)]};
  const rgb=c=>[1,3,5].map((i,k)=>parseInt(c.length<7?c[k+1]+c[k+1]:c.slice(i,i+2),16)/255);
  /* distance approchée à une boule étirée : q est la matrice inverse, rayon .5 dans son repère */
  const dist=(q,x,y,z)=>{const u=(q[0]*x+q[3]*y+q[6]*z+q[9])*2,v=(q[1]*x+q[4]*y+q[7]*z+q[10])*2,w=(q[2]*x+q[5]*y+q[8]*z+q[11])*2,l=sqrt(u*u+v*v+w*w);if(l<1e-4)return-.5;
    const a=2*(q[0]*u+q[1]*v+q[2]*w),b=2*(q[3]*u+q[4]*v+q[5]*w),c=2*(q[6]*u+q[7]*v+q[8]*w);return l*(l-1)/sqrt(a*a+b*b+c*c)};

  function fondre(dessin){
    const S=carnet();dessin(S);const os=S.os;if(!os.length)return null;
    os.forEach(o=>{o.q=inv(o.m);o.e=[0,1,2].map(k=>hypot(o.m[k],o.m[3+k],o.m[6+k])/2);o.c=rgb(o.c)});S.encre.forEach(o=>{o.q=inv(o.m);o.c=rgb(o.c)});
    const lo=[0,1,2].map(k=>min(...os.map(o=>o.m[9+k]-o.e[k]))-.5),hi=[0,1,2].map(k=>max(...os.map(o=>o.m[9+k]+o.e[k]))+.5),N=lo.map((v,k)=>ceil((hi[k]-v)/PAS)+1),[nx,ny,nz]=N,sy=nx,sz=nx*ny,F=new Float32Array(nx*ny*nz);
    for(const o of os){const a=[0,1,2].map(k=>max(0,floor((o.m[9+k]-o.e[k]-BORD-lo[k])/PAS))),b=[0,1,2].map(k=>min(N[k]-1,ceil((o.m[9+k]+o.e[k]+BORD-lo[k])/PAS)));
      for(let z=a[2];z<=b[2];z++)for(let y=a[1];y<=b[1];y++){let i=z*sz+y*sy+a[0];for(let x=a[0];x<=b[0];x++,i++){const d=dist(o.q,lo[0]+x*PAS,lo[1]+y*PAS,lo[2]+z*PAS);if(d<BORD)F[i]+=exp(-max(d,-.6)/K)}}}
    for(let i=0;i<F.length;i++)F[i]=F[i]>1e-3?-K*log(F[i]):BORD;
    const lis=(x,y,z)=>{x=(x-lo[0])/PAS;y=(y-lo[1])/PAS;z=(z-lo[2])/PAS;const i=max(0,min(nx-2,floor(x))),j=max(0,min(ny-2,floor(y))),k=max(0,min(nz-2,floor(z))),u=x-i,v=y-j,w=z-k,n=k*sz+j*sy+i,l=(a,b,t)=>a+(b-a)*t;
      return l(l(l(F[n],F[n+1],u),l(F[n+sy],F[n+sy+1],u),v),l(l(F[n+sz],F[n+sz+1],u),l(F[n+sz+sy],F[n+sz+sy+1],u),v),w)};
    /* un point par case traversée par la surface, puis une facette par arête traversée */
    const id=new Int32Array(F.length).fill(-1),P=[],T=[],co=[0,1,sy,sy+1,sz,sz+1,sz+sy,sz+sy+1],ar=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){const i=z*sz+y*sy+x;let s=0;for(let k=0;k<8;k++)if(F[i+co[k]]<0)s|=1<<k;if(!s||s===255)continue;
      let a=0,b=0,c=0,n=0;for(const [p,q] of ar){if((s>>p&1)===(s>>q&1))continue;const f=F[i+co[p]],g=F[i+co[q]],t=f/(f-g);a+=(p&1)+((q&1)-(p&1))*t;b+=(p>>1&1)+((q>>1&1)-(p>>1&1))*t;c+=(p>>2)+((q>>2)-(p>>2))*t;n++}
      id[i]=P.length/3;P.push(lo[0]+(x+a/n)*PAS,lo[1]+(y+b/n)*PAS,lo[2]+(z+c/n)*PAS);
      if(x&&y&&z){const face=(d,u,v)=>{const f=F[i]<0,g=F[i+d]<0;if(f===g)return;const A=id[i],B=id[i-u],C=id[i-u-v],D=id[i-v];if(B<0||C<0||D<0)return;f?T.push(A,B,C,A,C,D):T.push(A,C,B,A,D,C)};face(1,sy,sz);face(sy,sz,1);face(sz,1,sy)}}
    const n=P.length/3,V=new Float32Array(n*19),h=PAS*.9;
    for(let i=0;i<n;i++){let x=P[i*3],y=P[i*3+1],z=P[i*3+2],g;
      for(let r=0;r<2;r++){g=[lis(x+h,y,z)-lis(x-h,y,z),lis(x,y+h,z)-lis(x,y-h,z),lis(x,y,z+h)-lis(x,y,z-h)];const l=hypot(...g)||1;g=g.map(v=>v/l);if(r)break;const f=max(-PAS,min(PAS,lis(x,y,z)));x-=g[0]*f;y-=g[1]*f;z-=g[2]*f}
      /* os qui entraînent ce point, et couleur */
      const d=[];let m=9;os.forEach((o,j)=>{const c=o.m,e=o.e;if(Math.abs(x-c[9])>e[0]+.3||Math.abs(y-c[10])>e[1]+.3||Math.abs(z-c[11])>e[2]+.3)return;const v=dist(o.q,x,y,z);d.push([v,j]);if(v<m)m=v});d.sort((a,b)=>a[0]-b[0]);
      let c=[0,0,0],s=0;for(const [v,j] of d){const w=exp(-(v-m)/.018);if(w<.01)break;s+=w;for(let k=0;k<3;k++)c[k]+=os[j].c[k]*w}c=c.map(v=>v/s);let em=0;
      for(const o of S.encre){const v=dist(o.q,x,y,z),w=min(1,max(0,.5-v/.05));for(let k=0;k<3;k++)c[k]+=(o.c[k]-c[k])*w;if(o.k)em=max(em,w)}
      const q=d.slice(0,4);while(q.length<4)q.push([9,q[0][1]]);const w=q.map(([v])=>exp(-(v-m)/.07)),t=w[0]+w[1]+w[2]+w[3];
      let ao=0;for(const r of [.1,.22,.36])ao+=max(0,r-lis(x+g[0]*r,y+g[1]*r,z+g[2]*r))/r;
      V.set([x,y,z,...g,...c,em,q[0][1],q[1][1],q[2][1],q[3][1],w[0]/t,w[1]/t,w[2]/t,w[3]/t,max(.0,1-ao*.55)],i*19)}
    return{v:V,t:new Uint32Array(T),n:os.length,pas:S.pas,inv:os.map(o=>o.q)};
  }
  const faites={};
  /** La peau d'un monstre, construite une seule fois. cle : sa recette ; dessin(S) le dessine au repos. */
  const pour=(cle,dessin)=>cle in faites?faites[cle]:(faites[cle]=fondre(dessin));
  return{pour};
})();
