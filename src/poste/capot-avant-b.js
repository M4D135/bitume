(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='capot-avant-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 409;
    let h=2166136261; for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    let s=seed(o.graine);
    const r=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
    const phase=r()*TAU, biais=.0025*(r()-.5), galbe=.006*(r()-.5);
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const rouge=piece('laque-rouge',16,[.42,.022,.016]);
    const creme=piece('laque-creme',16,[.72,.62,.50]);
    const joint=piece('joint-retrait',7,[.022,.018,.016]);
    const embases=piece('embases',7.375,[.035,.030,.026]);
    const attaches=piece('attaches-quart-tour',1.125,[.44,.40,.34]);
    const fentes=piece('fentes',7,[.020,.018,.016]);
    // Coordonnées normalisées longitudinales u, transversales v. Le nez
    // recule aux angles ; la peau porte deux courbures sans arête au centre.
    function peau(u,v){
      const a=1-u, w=.115+.215*a+.027*Math.sin(Math.PI*u);
      const z=w*v+biais*Math.sin(Math.PI*u)+.0018*Math.sin(5*u+phase)*v*v;
      const x=-.55+1.1*u+(.018*a-.071*u)*Math.pow(v,4);
      const epaule=.010+.216*a+.022*Math.sin(Math.PI*u);
      const bombe=(.027+.068*a+galbe*Math.sin(Math.PI*u))*(1-.82*v*v-.18*Math.pow(v,6));
      const y=epaule+bombe+.003*Math.sin(4*u+phase)*v*Math.sin(Math.PI*u);
      return [x,y,z];
    }
    function normale(u,v){const e=.0001;
      return unit(cross(sub(peau(u,v+e),peau(u,v-e)),sub(peau(u+e,v),peau(u-e,v))));
    }
    // Limites de livrée : bande centrale continue, légèrement décentrée.
    const bandes=u=>[-1,-.34+.035*u+.007*Math.sin(5*u+phase),.34-.028*u+.006*Math.sin(3*u+phase+.6),1];
    function tri(p,a,b,c,na,nb,nc){
      if(!na)na=nb=nc=unit(cross(sub(b,a),sub(c,a)));
      p.tri.push([a,b,c,na,nb,nc]);
    }
    function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
    // Une peau de 10 mm fermée par sa face interne et ses chants. Les
    // normales de la laque proviennent de la surface continue (pas du LOD).
    function panneau(p,u0,u1,j,n,m,retrait=0){
      const haut=[],bas=[],ns=[];
      for(let i=0;i<=n;i++){
        const u=u0+(u1-u0)*i/n, b=bandes(u);
        for(let k=0;k<=m;k++){
          const f=j===3?3*k/m:k/m, l=j===3?Math.min(2,Math.floor(f)):j;
          const t=j===3?f-l:f, v=b[l]+(b[l+1]-b[l])*t, q=peau(u,v), no=normale(u,v);
          q[1]-=retrait;haut.push(q);bas.push([q[0],q[1]-.010+retrait,q[2]]);ns.push(no);
        }
      }
      const idx=(i,k)=>i*(m+1)+k;
      for(let i=0;i<n;i++)for(let k=0;k<m;k++){
        const a=idx(i,k),b=idx(i+1,k),c=idx(i+1,k+1),d=idx(i,k+1);
        quad(p,haut[a],haut[d],haut[c],haut[b],ns[a],ns[d],ns[c],ns[b]);
        quad(p,bas[a],bas[b],bas[c],bas[d],mul(ns[a],-1),mul(ns[b],-1),mul(ns[c],-1),mul(ns[d],-1));
      }
      const chant=(a,b)=>quad(p,haut[a],haut[b],bas[b],bas[a]);
      for(let i=0;i<n;i++){chant(idx(i,0),idx(i+1,0));chant(idx(i+1,m),idx(i,m));}
      for(let k=0;k<m;k++){chant(idx(n,k),idx(n,k+1));chant(idx(0,k+1),idx(0,k));}
    }
    const coupe=.32+.006*(r()-.5), demi=.0009;
    for(let j=0;j<3;j++){
      const p=j===1?creme:rouge, m=loin?3:8;
      panneau(p,0,coupe-demi,j,loin?2:9,m);
      panneau(p,coupe+demi,1,j,loin?5:20,m);
    }
    panneau(joint,coupe-demi,coupe+demi,3,1,loin?9:24,.003);
    // Attaches de capot type quart de tour : coupelle noire, tête métallique
    // chanfreinée, empreinte fendue. Montage dans le repère tangent local.
    function disque(p,c,ex,ez,ny,profil,n){
      const pts=[],nn=[];
      for(let k=0;k<profil.length;k++){
        const [rad,h]=profil[k];
        const a=profil[Math.max(0,k-1)],b=profil[Math.min(profil.length-1,k+1)];
        for(let i=0;i<n;i++){
          const t=TAU*i/n, d=add(mul(ex,Math.cos(t)),mul(ez,Math.sin(t)));
          pts.push(add(c,add(mul(d,rad),mul(ny,h))));
          nn.push(unit(add(mul(d,b[1]-a[1]),mul(ny,a[0]-b[0]))));
        }
      }
      const last=(profil.length-1)*n;
      for(let k=0;k<profil.length-1;k++)for(let i=0;i<n;i++){
        const a=k*n+i,b=k*n+(i+1)%n,d=a+n,e=b+n;
        quad(p,pts[a],pts[d],pts[e],pts[b],nn[a],nn[d],nn[e],nn[b]);
      }
      const cb=add(c,mul(ny,profil[0][1])),ct=add(c,mul(ny,profil.at(-1)[1]));
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        tri(p,cb,pts[i],pts[j],mul(ny,-1),mul(ny,-1),mul(ny,-1));
        tri(p,ct,pts[last+j],pts[last+i],ny,ny,ny);
      }
    }
    // Repose sur les triangles réellement visibles, même au LOD grossier.
    function poser(c){
      let y=-Infinity;
      for(const [a,b,d,na] of rouge.tri){
        if(na[1]<.35)continue;
        const x=b[0]-a[0],z=b[2]-a[2],X=d[0]-a[0],Z=d[2]-a[2];
        const det=x*Z-X*z;if(Math.abs(det)<1e-12)continue;
        const dx=c[0]-a[0],dz=c[2]-a[2],t=(dx*Z-X*dz)/det,q=(x*dz-dx*z)/det;
        if(t>=-1e-8&&q>=-1e-8&&t+q<=1+1e-8)y=Math.max(y,a[1]+t*(b[1]-a[1])+q*(d[1]-a[1]));
      }
      if(Number.isFinite(y))c[1]=y;
    }
    const positions=[[.105,-.75],[.113,.78],[.635,-.80],[.647,.76]];
    for(const [u0,v0] of positions){
      const u=u0+.005*(r()-.5),v=v0+.018*(r()-.5), c=peau(u,v), ny=normale(u,v);
      poser(c);
      const x=unit(sub(peau(u+.0001,v),peau(u-.0001,v))),z=unit(cross(x,ny));
      const t=.45*(r()-.5),ex=add(mul(x,Math.cos(t)),mul(z,Math.sin(t))),ez=unit(cross(ex,ny));
      const n=loin?6:14,rad=.0105+.0009*r();
      disque(embases,c,ex,ez,ny,(loin?[[rad*.94,-.003],[rad*.90,.0022]]:[[rad*.94,-.0025],[rad,.001],[rad*.90,.0022]]),n);
      disque(attaches,c,ex,ez,ny,(loin?[[rad*.72,.0016],[rad*.84,.0024],[rad*.60,.005]]:[[rad*.72,.0016],[rad*.84,.0024],[rad*.79,.0042],[rad*.60,.005]]),n);
      // Une empreinte étroite sans texte : encastrée visuellement dans la tête.
      const q=(a,b,h)=>add(c,add(add(mul(ex,a),mul(ez,b)),mul(ny,h)));
      const a=rad*.51,b=.00063,h=.005025;
      const p=[q(-a,-b,h),q(-a,b,h),q(a,b,h),q(a,-b,h),q(-a,-b,h-.00015),q(-a,b,h-.00015),q(a,b,h-.00015),q(a,-b,h-.00015)];
      quad(fentes,p[0],p[1],p[2],p[3],ny,ny,ny,ny);quad(fentes,p[4],p[7],p[6],p[5]);
      for(let k=0;k<4;k++){const j=(k+1)%4;quad(fentes,p[j],p[k],p[k+4],p[j+4]);}
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.65,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
