(function(B){'use strict';B.poste=B.poste||{};
  // Bordure derrière le vibreur : arc de 4 m, largeur 25 cm, route vers -z.
  const R=12, NOM='bord-beton-b';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 380;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function arc(s,u,y){const a=s/R;return [(R-u)*Math.sin(a),y,R-(R-u)*Math.cos(a)];}
  // Faces orientées explicitement. Lissage angulaire, pli conservé si une
  // normale moyenne franchit le plan de sa face (éclats et brins très fins).
  function mesh(p,V,F,soft=true){
    const normals=V.map(()=>[0,0,0]);
    const dirs=F.map(f=>unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]]))));
    F.forEach((f,i)=>f.forEach((k,j)=>{
      const a=sub(V[f[(j+1)%3]],V[k]),b=sub(V[f[(j+2)%3]],V[k]);
      normals[k]=add(normals[k],mul(dirs[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    F.forEach((f,i)=>p.tri.push([...f.map(k=>V[k]),...f.map(k=>{
      const n=normals[k], l=Math.hypot(...n);return soft&&l>1e-12&&dot(n,dirs[i])/l>.08?mul(n,1/l):dirs[i];
    })]));
  }
  // Convexe, orienté depuis une normale de support; peau fermée de faible
  // épaisseur, sans transparence ni texture, enterrée de quelques dixièmes.
  function plaque(p,poly,n,haut,bas){
    if(dot(cross(sub(poly[1],poly[0]),sub(poly[2],poly[0])),n)<0)poly=poly.slice().reverse();
    const k=poly.length,V=poly.map(v=>add(v,mul(n,haut))).concat(poly.map(v=>add(v,mul(n,bas)))),F=[];
    for(let i=1;i<k-1;i++)F.push([0,i,i+1],[k,k+i+1,k+i]);
    for(let i=0;i<k;i++){let j=(i+1)%k;F.push([i,k+i,k+j],[i,k+j,j]);}
    mesh(p,V,F,false);
  }
  function brin(p,s,u,h,ds,du,w,angle){
    const a=arc(s,u,0),b=arc(s+ds*.24,u+du*.33,h*.78),c=arc(s+ds,u+du,h);
    const side=[Math.cos(angle),0,Math.sin(angle)],depth=[-side[2],0,side[0]],V=[];
    for(const [v,k] of [[a,1],[b,.56]])V.push(add(v,mul(side,w*k)),add(v,mul(side,-w*k)),add(v,mul(depth,w*.20*k)));
    V.push(c);
    // Chaque anneau est dans un plan horizontal, orienté vers le haut.
    const F=[[0,2,1],[3,4,6],[4,5,6],[5,3,6]];
    for(let i=0;i<3;i++){const j=(i+1)%3;F.push([i,j,j+3],[i,j+3,i+3]);}
    // Orientation des anneaux : side -> -side -> depth donne +y.
    mesh(p,V,F);
  }
  B.poste[NOM]={
    placement:{recul:[1.025,1.12],pas:4,souplesse:.08,rayon:2.06,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const r=rng(g^0x23791a3b),p=rng(g^0x0cc84019),v=rng(g^0xabf15311);
      const P=[],map=Object.create(null);
      const verts={printemps:[[.052,.101,.017],[.090,.145,.030],[.24,.19,.075]],ete:[[.038,.067,.012],[.074,.095,.019],[.33,.25,.085]],automne:[[.028,.046,.010],[.073,.085,.019],[.28,.19,.055]],hiver:[[.030,.037,.011],[.095,.079,.025],[.26,.19,.075]]};
      const pal={blanc:[18.125,[.56,.535,.49]],beton:[23,[.30,.285,.255]],granulat:[23,[.19,.175,.15]],salissure:[18.125,[.43,.397,.35]],fissure:[7,[.072,.061,.048]],vert:[27,verts[saison][0]],olive:[27,verts[saison][1]],paille:[27,verts[saison][2]]};
      function piece(k){if(!map[k]){const [mat,couleur]=pal[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};P.push(map[k]);}return map[k];}
      // Chanfrein émoussé, bord intérieur plus bas; les deux bouts restent nets.
      const N=loin?8:24,K=8,V=[],F=[];
      for(let i=0;i<=N;i++){
        const s=-2+4*i/N+(i&&i<N?(r()-.5)*.045:0);
        const h=.003*Math.sin(s*3.1)+.006*(r()-.5),d=.008*(r()-.5);
        const e=i>0&&i<N&&r()<.32?.004+.007*r():0;
        const section=[[-.125,0],[-.125+e,.035+h],[-.109+d+e*.6,.050+h-e*.55],[-.085+d,.059+h],[.083+d,.065+h+.004*(r()-.5)],[.11+d-e*.6,.051+h-e*.4],[.125-e,.028+h],[.125,0]];
        for(const [u,y] of section)V.push(arc(s,u,y));
      }
      for(let i=0;i<N;i++)for(let j=0;j<K;j++){
        const a=i*K+j,b=i*K+(j+1)%K,c=b+K,d=a+K;F.push([a,b,c],[a,c,d]);
      }
      for(let j=1;j<K-1;j++)F.push([0,j+1,j],[N*K,N*K+j,N*K+j+1]);
      mesh(piece('blanc'),V,F);
      // Écailles asymétriques confinées à une face réelle, sans z-fighting.
      const face=(i,j,k)=>F[(i*K+j)*2+k].map(a=>V[a]);
      const bary=(f,a,b)=>add(f[0],add(mul(sub(f[1],f[0]),a),mul(sub(f[2],f[0]),b)));
      for(let i=0;i<(loin?2:53);i++){
        const t=p(),j=t<.25?2:t<.44?4:t<.78?3:t<.90?1:5;
        const f=face(Math.min(N-1,Math.floor(p()*N)),j,p()<.5?0:1);
        const n=unit(cross(sub(f[1],f[0]),sub(f[2],f[0]))),a=.24+.15*p(),b=.24+.15*p();
        const rad=Math.min(a,b,(1-a-b)/1.45)*(.56+.42*p()),phase=p()*Math.PI*2;
        const poly=[];for(let k=0;k<5;k++){
          const ang=phase+k*Math.PI*2/5,rr=rad*(.74+.26*p());
          poly.push(bary(f,a+rr*Math.cos(ang),b+rr*Math.sin(ang)));
        }
        plaque(piece(i%9===0?'granulat':i%3===0?'salissure':'beton'),poly,n,.00055+.0005*p(),-.0006);
      }
      // Fissures de retrait traversantes et courtes ramifications, teinte du
      // fond de la fente. Elles suivent le relief réel des anneaux du béton.
      function surface(i,j,t,w){const a=V[i*K+j],b=V[i*K+j+1],c=V[(i+1)*K+j+1],d=V[(i+1)*K+j];return t<w?add(mul(a,1-w),add(mul(b,w-t),mul(c,t))):add(mul(a,1-t),add(mul(c,w),mul(d,t-w)));}
      for(let i=0;i<(loin?1:4);i++){
        const index=Math.min(N-1,Math.floor((i+.3+.5*p())*N/(loin?1:4))),t=.23+.38*p(),offset=.08+.07*p();
        const pts=[2,3,4,5].map((j,k)=>surface(index,j,t+(p()-.5)*offset,k===3?.48:0));
        for(let k=0;k<pts.length-1;k++){
          const a=pts[k],b=pts[k+1],d=unit(sub(b,a)),side=mul(unit(cross([0,1,0],d)),.00125+.0012*p());
          const poly=[add(a,side),add(b,mul(side,.55)),sub(b,mul(side,.55)),sub(a,side)];
          plaque(piece('fissure'),poly,[0,1,0],.0022,-.001);
          if(!loin&&k===1&&i%3!==1){const c=surface(index,3,Math.min(.94,t+.22+.13*p()),.66),e=mul(side,.48);plaque(piece('fissure'),[add(a,e),add(c,mul(e,.22)),sub(c,mul(e,.22)),sub(a,e)],[0,1,0],.0023,-.0009);}
        }
      }
      // Touffes irrégulières depuis l'accotement. Les brins débordent par
      // endroits sur le chanfrein, mais ne traversent pas toute la peinture.
      const sites=loin?[-1.65,-.79,.24,1.48]:[-1.83,-1.63,-1.13,-.86,-.76,-.22,.15,.57,.72,1.29,1.72];
      for(let i=0;i<sites.length;i++){
        const s=sites[i]+(v()-.5)*.11, u=.131+.055*v(),count=loin?2:3+Math.floor(v()*4);
        for(let k=0;k<count;k++){
          const a=v()*Math.PI*2, x=s+(v()-.5)*.09,z=u+.034*v(),h=.064+.111*v(),ds=(v()-.5)*.115+vent*.035;
          const du=-(.045+.15*v()),w=.005+.004*v();
          brin(piece(k%5===0?'paille':k%3===0?'olive':'vert'),x,z,h,ds,du,w,a);
        }
      }
      return P;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
