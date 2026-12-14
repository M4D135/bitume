(function(B){'use strict';B.poste=B.poste||{};
  // Coque stratifiée creuse : x avant, y haut, z droite. Toutes les cotes en m.
  const NOM='tableau-bord-composite', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hasard(g,i){let h=Math.imul(g^Math.imul(i+1,0x9e3779b1),0x85ebca6b);h=Math.imul(h^(h>>>16),0xc2b2ae35);return ((h^(h>>>13))>>>0)/4294967296;}
  // Profil de la lèvre conducteur vers le retour avant, raccords cubiques.
  const C=[
    [[-.155,.018],[-.170,.020],[-.175,.042],[-.175,.070]],
    [[-.175,.070],[-.175,.111],[-.169,.151],[-.146,.174]],
    [[-.146,.174],[-.103,.217],[.045,.233],[.102,.211]],
    [[.102,.211],[.144,.195],[.175,.188],[.175,.155]]
  ];
  function profil(t){
    const k=Math.min(3,Math.floor(t*4)),u=t*4-k,v=1-u,p=C[k];
    const a=add(add(mul(p[0],v*v*v),mul(p[1],3*v*v*u)),add(mul(p[2],3*v*u*u),mul(p[3],u*u*u)));
    const d=add(add(mul(sub(p[1],p[0]),3*v*v),mul(sub(p[2],p[1]),6*v*u)),mul(sub(p[3],p[2]),3*u*u));
    return [a,d];
  }
  function peau(z,t,retrait=0){
    const q=Math.abs(z)/.6, e=clamp((Math.abs(z)-.54)/.06,0,1), coin=1-Math.sqrt(Math.max(0,1-e*e));
    const sx=1-.075*q*q-.11*coin,sy=1-.10*q*q-.08*coin;
    const [p,d]=profil(t), n=unit([-d[1]*sy,d[0]*sx]);
    return [p[0]*sx+.009*q*q-n[0]*retrait,p[1]*sy+.006*q*q-n[1]*retrait,z];
  }
  function normale(z,t){
    return unit(cross(sub(peau(Math.min(.6,z+.0001),t),peau(Math.max(-.6,z-.0001),t)),
      sub(peau(z,Math.min(1,t+.0001)),peau(z,Math.max(0,t-.0001)))));
  }
  // Position exacte sur les deux triangles de la peau, même entre stations.
  function appui(z,t,zs,m){
    let k=0;while(k<zs.length-2&&z>zs[k+1])k++;
    const s=(z-zs[k])/(zs[k+1]-zs[k]),j=Math.min(m-2,Math.floor(t*(m-1))),f=t*(m-1)-j;
    const a=peau(zs[k],j/(m-1)),b=peau(zs[k],(j+1)/(m-1));
    const c=peau(zs[k+1],(j+1)/(m-1)),d=peau(zs[k+1],j/(m-1));
    return s>=f?add(add(mul(a,1-s),mul(d,s-f)),mul(c,f)):add(add(mul(a,1-f),mul(b,f-s)),mul(c,s));
  }
  // Normales par angle de coin, lissées uniquement entre faces compatibles.
  // Les plis de la stratification et le fond de l'empreinte restent nets.
  function mesh(piece,p,f){
    const ns=[], adj=p.map(()=>[]);
    f.forEach((v,i)=>{
      const n=unit(cross(sub(p[v[1]],p[v[0]]),sub(p[v[2]],p[v[0]])));ns.push(n);
      for(let j=0;j<3;j++){
        const a=sub(p[v[(j+1)%3]],p[v[j]]),b=sub(p[v[(j+2)%3]],p[v[j]]);
        adj[v[j]].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
      }
    });
    f.forEach((v,i)=>{
      const n=v.map(j=>unit(adj[j].reduce((s,[k,w])=>dot(ns[i],ns[k])>.58?add(s,mul(ns[k],w)):s,[0,0,0])));
      piece.tri.push([p[v[0]],p[v[1]],p[v[2]],...n]);
    });
  }
  // Balayage d'un ruban épais. Contour extérieur dans le sens horaire en xy.
  function ruban(piece,zs,m,point){
    const p=[],f=[],n=2*m;
    for(const z of zs){for(let i=0;i<m;i++)p.push(point(z,i/(m-1),0));for(let i=m-1;i>=0;i--)p.push(point(z,i/(m-1),1));}
    for(let k=0;k<zs.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;f.push([a,d,c],[a,c,b]);
    }
    const dernier=(zs.length-1)*n;
    for(let i=0;i<m-1;i++){
      const a=i,b=i+1,c=n-2-i,d=n-1-i;
      f.push([a,b,c],[a,c,d],[dernier+a,dernier+c,dernier+b],[dernier+a,dernier+d,dernier+c]);
    }
    mesh(piece,p,f);
  }
  function vis(piece,z,t,g,index,loin,zs,m){
    const w=normale(z,t),o=appui(z,t,zs,m),u=unit(cross(w,[0,1,0])),v=cross(w,u);
    const n=loin?8:24, phi=hasard(g,index)*TAU;
    const anneaux=loin?[[-.0005,.0067,0],[.0024,.0057,0]]:[[-.0005,.007,0],[.0010,.007,0],[.0028,.0058,0],[.0028,.00305,.00085],[.00035,.00265,.00070]];
    const p=[],f=[];
    for(const [h,r,lobe] of anneaux)for(let i=0;i<n;i++){
      const a=i*TAU/n+phi,rayon=r+lobe*Math.cos(6*(a-phi));
      p.push(add(o,add(mul(w,h),add(mul(u,rayon*Math.cos(a)),mul(v,rayon*Math.sin(a))))));
    }
    for(let k=0;k<anneaux.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;f.push([a,b,c],[a,c,d]);
    }
    const bas=p.push(add(o,mul(w,anneaux[0][0])))-1,haut=p.push(add(o,mul(w,anneaux[anneaux.length-1][0])))-1,fin=(anneaux.length-1)*n;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([bas,j,i],[haut,fin+i,fin+j]);}
    mesh(piece,p,f);
  }
  function pied(piece,z){
    const p=[];for(const signe of [-1,1]){const zz=z+signe*.014;p.push([-.148,0,zz-signe*.003],[-.154,.027,zz],[-.120,.032,zz],[-.125,0,zz-signe*.003]);}
    const f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([i,i+4,j+4],[i,j+4,j]);}mesh(piece,p,f);
  }
  // Faisceaux en relief submillimétrique, alternance sergé 2/2 diagonale.
  // Matière carbone 7.125 sur toute la coque ; relief géométrique local.
  function mèche(piece,z,t,sens,zs,m){
    const dz=sens>0?.0081:.0045,dt=sens>0?.0105:.0175, w=normale(z,t), o=appui(z,t,zs,m),p=[];
    const coins=[[dz,dt],[-dz,dt],[-dz,-dt],[dz,-dt]];
    for(const [a,b] of coins){
      // Coordonnées en surface légèrement cisaillées, sans angles saillants.
      const zz=z+a*.92+b*.035*sens,tt=t+b*.91+a*.18*sens;
      p.push(add(appui(zz,tt,zs,m),mul(normale(zz,tt),.000035)));
    }
    // Ordonner le contour vu depuis l'extérieur ; huit triangles fermés.
    if(dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),w)<0)p.reverse();
    p.push(add(o,mul(w,.00024)),add(o,mul(w,-.00022)));
    const f=[];for(let i=0;i<4;i++){const j=(i+1)%4;f.push([4,i,j],[5,j,i]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.3,souplesse:0,rayon:.65,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const coque=piece('coque-carbone',7.125,[.023,.025,.027]);
      const zs=loin?[-.6,-.54,0,.54,.6]:[-.6,-.594,-.58,-.56,-.54,-.45,-.30,-.15,0,.15,.30,.45,.54,.56,.58,.594,.6];
      ruban(coque,zs,loin?9:17,(z,t,i)=>peau(z,t,i*.004));
      const nervures=piece('nervures-internes',7.125,[.016,.018,.020]);
      for(const z of loin?[-.46,0,.46]:[-.46,-.23,0,.23,.46])
        ruban(nervures,[z-.0045,z+.0045],loin?5:9,(zz,t,i)=>peau(zz,.02+.96*t,.0038+i*(.016+.026*Math.sin(Math.PI*t))));
      const ancrages=piece('pattes-fixation',7.125,[.019,.021,.023]);for(const z of [-.35,.35])pied(ancrages,z);
      const chrome=piece('vis-torx',1.25,[.49,.51,.53]);
      [-.51,-.31,-.105,.105,.31,.51].forEach((z,i)=>vis(chrome,z,.25+(i===0||i===5?.025:0),g,i,loin,zs,loin?9:17));
      if(!loin){
        const clair=piece('serge-trame',7.125,[.0245,.0265,.0285]),fonce=piece('serge-chaine',7.125,[.0215,.0235,.0255]);
        for(let r=0;r<3;r++)for(let c=0;c<64;c++){
          const sens=(c+r)%4<2?1:-1,z=(c-31.5)*.017+.002*(r-1),t=.355+r*.029;
          mèche(sens===1?clair:fonce,z,t,sens,zs,17);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
