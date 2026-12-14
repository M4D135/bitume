(function(B){'use strict';B.poste=B.poste||{};
  // 05 : ouverture effilée vers l'avant, épaules crème, intérieur rouge.
  // Origine au centre de l'ouverture, base locale y=0. Mètres, RVB linéaire.
  const NOM='bord-cockpit-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function cadre(t){
    const c=Math.cos(t),s=Math.sin(t);
    const x=-.035+.465*c*(1+.14*s*s), z=.292*s*(1-.06*c);
    const d=unit([-.465*s*(1+.14*(1-3*c*c)),0,.292*(c-.06*Math.cos(2*t))]);
    return {p:[x,.094+.043*c+.007*Math.cos(2*t),z],d,n:[d[2],0,-d[0]],w:.112+.021*c};
  }
  function point(f,u,h,sol=false){return [f.p[0]+u*f.w*f.n[0],sol?0:f.p[1]+h,f.p[2]+u*f.w*f.n[2]];}
  // Profil fermé dans le sens intérieur -> sommet -> extérieur -> dessous.
  const PROFIL=[[0,-.015],[.09,.006],[.26,.012],[.80,.007],[1,-.005],[1.05,-.027],[1.02,-.048],[.86,0,true],[.12,0,true],[0,-.047]];
  // Balayage annulaire : orientation topologique (un centre global serait faux
  // pour un anneau). Normales pondérées par angle, indépendantes du matériau.
  function anneau(piece,N,profil){
    const pts=[],faces=[];
    for(let i=0;i<N;i++)pts.push(...profil(cadre(i*TAU/N),i*TAU/N));
    const M=pts.length/N, ns=pts.map(()=>[0,0,0]);
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const a=i*M+j,b=((i+1)%N)*M+j,c=((i+1)%N)*M+(j+1)%M,d=i*M+(j+1)%M;
      faces.push([a,b,c],[a,c,d]);
    }
    for(const f of faces){
      const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){
        const a=f[j],u=sub(pts[f[(j+1)%3]],pts[a]),v=sub(pts[f[(j+2)%3]],pts[a]);
        ns[a]=add(ns[a],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const l=ns.map(unit);
    for(const [a,b,c] of faces)piece.tri.push([pts[a],pts[b],pts[c],l[a],l[b],l[c]]);
  }
  function rivet(piece,t,loin,teinte,segments){
    // Les têtes restent en contact avec la corde du LOD, pas avec la courbe idéale.
    const k=t*segments/TAU,i=Math.floor(k),a=cadre(i*TAU/segments),b0=cadre((i+1)%segments*TAU/segments);
    const p0=add(a.p,mul(sub(b0.p,a.p),k-i)),d=unit([b0.p[0]-a.p[0],0,b0.p[2]-a.p[2]]);
    const f={p:p0,d,n:[d[2],0,-d[0]],w:0}, n=mul(f.n,-1), up=[0,1,0];
    const centre=point(f,0,-.031), rayon=.0062+teinte*.00035, N=loin?4:8;
    const b=add(centre,mul(n,-.00065)), sommet=add(centre,mul(n,.00095));
    const p=[],q=[],rad=[];
    for(let i=0;i<N;i++){
      const a=i*TAU/N, r=add(mul(f.d,Math.cos(a)),mul(up,Math.sin(a)));rad.push(r);
      p.push(add(b,mul(r,rayon)));q.push(add(add(centre,mul(n,.00055)),mul(r,rayon*.79)));
    }
    const neg=mul(n,-1);
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      piece.tri.push([b,p[j],p[i],neg,neg,neg]);
      if(loin){
        const ni=unit(add(n,mul(rad[i],.45))),nj=unit(add(n,mul(rad[j],.45)));
        piece.tri.push([sommet,p[i],p[j],n,ni,nj]);
      }else{
        const ni=unit(add(n,mul(rad[i],.65))),nj=unit(add(n,mul(rad[j],.65)));
        piece.tri.push([p[i],p[j],q[j],rad[i],rad[j],nj],[p[i],q[j],q[i],rad[i],nj,ni],
          [sommet,q[i],q[j],n,ni,nj]);
      }
    }
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.3,souplesse:0,rayon:.66,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,N=loin?16:72;
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const rouge=p('coque-rouge',16,[.42,.022,.016]);
    anneau(rouge,N,f=>(loin?[0,2,3,5,7,9].map(i=>PROFIL[i]):PROFIL).map(([u,h,sol])=>point(f,u,h,sol)));
    const creme=p('bande-creme',16,[.72,.62,.50]);
    anneau(creme,N,(f,t)=>{
      const c=Math.cos(t),largeur=.16+.44*Math.sin(t)**2*(.65+.35*c),a=.53-largeur/2,b=.53+largeur/2;
      const h=u=>.012+(.007-.012)*(u-.26)/.54;
      const e=.009;
      const uv=loin?[[a,.002],[b,.002],[b,-.001],[a,-.001]]:[[a,.00065],[a+e,.0016],[b-e,.0016],[b,.00065],[b-e,-.001],[a+e,-.001]];
      return uv.map(([u,dy])=>point(f,u,h(u)+dy));
    });
    const roule=p('chant-roule',17,[.024,.020,.017]);
    anneau(roule,N,f=>Array.from({length:loin?5:8},(_,j)=>{
      const a=Math.PI-j*TAU/(loin?5:8);
      return point(f,.014+.007*Math.cos(a)/f.w,-.004+.007*Math.sin(a));
    }));
    const acier=p('rivets-affleurants',1.125,[.28,.235,.19]);
    let s=graine(o.graine);
    for(let i=0;i<24;i++){
      s=(Math.imul(s,1664525)+1013904223)>>>0;
      rivet(acier,(i+.5)*TAU/24,loin,s/4294967296,N);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
