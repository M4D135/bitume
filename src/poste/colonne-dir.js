(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), at=(a,w,t)=>add(a,mul(w,t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function frame(w){const u=unit(cross(Math.abs(w[2])<.9?[0,0,1]:[0,1,0],w));return [u,cross(w,u)];}
  function tri(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    if(!na)na=nb=nc=unit(n);
    p.tri.push([a,b,c,na,nb,nc]);
  }
  // Prisme convexe : bouchons plats, flancs lisses pour les surfaces tournées.
  function prism(p,polygon,d,smooth){
    const a=polygon.slice(), n=a.length;
    if(dot(cross(sub(a[1],a[0]),sub(a[2],a[1])),d)<0)a.reverse();
    const b=a.map(v=>add(v,d)), w=unit(d), norms=a.map((v,i)=>unit(cross(sub(a[(i+1)%n],v),d)));
    for(let i=1;i<n-1;i++){tri(p,a[0],a[i+1],a[i],mul(w,-1),mul(w,-1),mul(w,-1));tri(p,b[0],b[i],b[i+1],w,w,w);}
    for(let i=0;i<n;i++){
      const j=(i+1)%n, ni=smooth?unit(add(norms[(i+n-1)%n],norms[i])):norms[i], nj=smooth?unit(add(norms[i],norms[j])):norms[i];
      tri(p,a[i],a[j],b[j],ni,nj,nj);tri(p,a[i],b[j],b[i],ni,nj,ni);
    }
  }
  function cyl(p,a,w,l,r,n,smooth=true,phase=0){
    const [u,v]=frame(w), pts=Array.from({length:n},(_,i)=>{const t=phase+i*TAU/n;return add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t))));});
    prism(p,pts,mul(w,l),smooth);
  }
  // Profil fermé (extérieur, tranche, intérieur, tranche). La boucle interne
  // tourne en sens inverse : les normales regardent bien le vide du tube.
  function profile(p,a,w,n,rings,ripple){
    const [u,v]=frame(w), m=rings.length, points=[], radial=[];
    for(let i=0;i<n;i++){const t=i*TAU/n;radial.push(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))));}
    for(let k=0;k<m;k++){
      points.push(radial.map((r,i)=>{const [s,h]=rings[k], q=ripple?ripple(i*TAU/n,k):[0,0];return add(at(a,w,s+q[0]),mul(r,h+q[1]));}));
    }
    const norms=points.map(row=>row.map(()=>[0,0,0])), faces=[];
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=(k+1)%m;
      for(const f of [[[k,i],[k,j],[l,j]],[[k,i],[l,j],[l,i]]]){
        const [x,y,z]=f.map(([a,b])=>points[a][b]);
        const normal=unit(cross(sub(y,x),sub(z,x)));
        for(const [a,b] of f)norms[a][b]=add(norms[a][b],normal);
        faces.push([f,k]);
      }
    }
    for(const [f,k] of faces){
      const l=(k+1)%m, dt=rings[l][0]-rings[k][0], dr=rings[l][1]-rings[k][1];
      const ns=f.map(([a,b])=>ripple?unit(norms[a][b]):unit(add(mul(radial[b],dt),mul(w,-dr))));
      tri(p,...f.map(([a,b])=>points[a][b]),...ns);
    }
  }
  function tube(p,a,w,l,r,n){profile(p,a,w,n,[[0,r],[l,r],[l,r-.0024],[0,r-.0024]]);}
  function fourche(p,j,w,axis,loin){
    const side=unit(cross(w,axis));
    const shape=loin?[[-.042,-.015],[.012,-.015],[.012,.015],[-.042,.015]]:
      [[-.042,-.015],[-.014,-.015],[.006,-.013],[.012,-.007],[.012,.007],[.006,.013],[-.014,.015],[-.042,.015]];
    for(const s of [-1,1]){
      const base=at(j,axis,s>0?.018:-.028);
      prism(p,shape.map(([x,z])=>add(at(base,w,x),mul(side,z))),mul(axis,.010),!loin);
    }
  }
  B.poste['colonne-dir']={placement:{recul:[0,0],pas:.45,souplesse:0,rayon:.24,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, g=seed(o.graine);
      const phase=(g/4294967296)*TAU, pieces=[];
      const part=(nom,mat,couleur)=>{const p={nom:'poste-colonne-dir-'+nom,tri:[],mat,couleur,groupe:'colonne-dir'};pieces.push(p);return p;};
      // 400 mm de ligne d'axe, 195 + 205 mm, changement d'inclinaison 12°.
      // Avant +x et bas côté cloison ; arrière -x et haut côté volant.
      const a=[.172,.055,0], w=[-Math.cos(37*Math.PI/180),Math.sin(37*Math.PI/180),0];
      const j=at(a,w,.195), u=[-Math.cos(25*Math.PI/180),Math.sin(25*Math.PI/180),0], e=at(j,u,.205);
      const z=[0,0,1], k=unit(cross(u,z)), n=loin?5:18;
      const t=part('tubes-inox',1.125,[.47,.49,.50]);
      if(loin){cyl(t,a,w,.157,.020,n);cyl(t,at(j,u,.038),u,.167,.020,n);}
      else{tube(t,a,w,.157,.020,n);tube(t,at(j,u,.038),u,.167,.020,n);}
      const f=part('fourches-forgees',1.125,[.245,.255,.265]);
      if(!loin){cyl(f,at(j,w,-.057),w,.026,.023,12);cyl(f,at(j,u,.031),u,.026,.023,12);}
      fourche(f,j,w,z,loin);fourche(f,j,mul(u,-1),k,loin);
      const p=part('croisillon',1.25,[.43,.44,.45]);
      for(const axis of [z,k])cyl(p,at(j,axis,-.030),axis,.060,.009,loin?4:6,!loin);
      if(!loin){
        const c=part('cuvettes',1.25,[.56,.57,.58]);
        for(const axis of [z,k])for(const s of [-1,1])cyl(c,at(j,axis,s*.028),mul(axis,s),.0025,.011,8,true,phase*.15);
      }
      const weld=part('soudure-nue',1.125,[.29,.245,.205]);
      const wa=at(j,w,-.057);
      if(loin)cyl(weld,at(wa,w,-.003),w,.006,.0235,4,true,phase);
      else profile(weld,wa,w,16,[[-.004,.0205],[-.0005,.025],[.003,.023],[0,.0195]],(t,k)=>[.00055*Math.sin(6*t+phase),.00065*Math.cos(6*t+phase)*(k===1?1:.45)]);
      const m=part('fixation-cloison',7,[.13,.14,.15]);
      const contour=loin?[[0,-.058],[.112,-.058],[.112,.058],[0,.058]]:
        [[0,-.049],[.009,-.058],[.103,-.058],[.112,-.049],[.112,.049],[.103,.058],[.009,.058],[0,.049]];
      prism(m,contour.map(([y,z])=>[.178,y,z]),[.010,0,0],false);
      if(!loin){
        const r=part('palier',1.125,[.33,.35,.36]);
        profile(r,at(a,w,.020),w,12,[[0,.029],[.022,.029],[.022,.0205],[0,.0205]]);
        for(const s of [-1,1])prism(m,[[.178,.026,s*.022],[.178,.086,s*.022],[.139,.077,s*.022]],[0,0,s*.006],false);
        const b=part('vis-hexagonales',1.25,[.42,.43,.44]);
        for(const y of [.018,.094])for(const z of [-.041,.041])cyl(b,[.178,y,z],[-1,0,0],.006,.0068,6,false);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
