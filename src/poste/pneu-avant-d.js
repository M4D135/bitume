(function(B){'use strict';
  B.poste=B.poste||{};
  // Pneu slick monté verticalement, axe de rotation Z, contact au sol Y=0.
  const TAU=2*Math.PI, R=.31;
  const palette={
    carcasse:[7.25,[.056,.060,.068]],
    arrachement:[7.25,[.068,.070,.073]],
    gomme:[7.25,[.034,.036,.039]],
    poussiere:[7.25,[.073,.068,.061]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 584;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle de coin, sans couture au raccord angulaire.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)n[i][k]+=d[k]*w;
      }
    }
    const nn=n.map(unit);
    for(const t of f)piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>nn[i])));
  }
  function profil(loin){
    // De la portée de talon jusqu'à la bande de roulement, puis retour intérieur.
    const demi=loin?[[.179,-.135],[.189,-.156],[.225,-.159],[.255,-.17],[.292,-.151],[.308,-.105]]:
      [[.179,-.135],[.180,-.151],[.188,-.156],[.197,-.156],[.206,-.155],[.218,-.158],
       [.239,-.165],[.255,-.17],[.275,-.166],[.292,-.151],[.305,-.128],[.3092,-.083]];
    const ext=demi.concat([[.31,0]],demi.slice().reverse().map(([r,z])=>[r,-z]));
    return ext.concat(loin?[[.260,.108],[.290,0],[.260,-.108]]:
      [[.197,.128],[.278,.113],[.292,0],[.278,-.113],[.197,-.128]]);
  }
  function position(a,r,z){return [r*Math.cos(a),R+r*Math.sin(a),z];}
  function relief(piece,a,z,l,w,h,angle,rayon,rnd){
    // Lentille de gomme fermée, enchâssée dans la carcasse. Aucun decal coplanaire.
    const co=Math.cos(angle),si=Math.sin(angle),p=[],m=6;
    for(let j=0;j<m;j++){
      const t=TAU*j/m,k=.72+.28*rnd(),u=l*k*Math.cos(t),v=w*k*Math.sin(t);
      const aa=a+(u*co-v*si)/R,zz=z+u*si+v*co;
      p.push(position(aa,rayon(aa,zz)-.00024,zz));
    }
    p.push(position(a,Math.min(R-.00005,rayon(a,z)+h),z),position(a,rayon(a,z)-.0012,z));
    lentille(piece,p);
  }
  function lentille(piece,p){
    // La lèvre enchâssée est un pli : lissage indépendant du dessus et du dessous.
    const m=6,haut=[],bas=[],axe=sub(p[6],p[7]);
    const inverse=dot(cross(sub(p[1],p[0]),sub(p[2],p[1])),axe)<0;
    for(let j=0;j<m;j++){
      const a=j,b=(j+1)%m;
      haut.push(inverse?[6,b,a]:[6,a,b]);bas.push(inverse?[6,a,b]:[6,b,a]);
    }
    mesh(piece,p.slice(0,7),haut);mesh(piece,p.slice(0,6).concat([p[7]]),bas);
  }
  B.poste['pneu-avant-d']={
    placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.31,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,rnd=alea(seed(o.graine));
      const pieces=[],par=Object.create(null);
      function piece(nom){if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-pneu-avant-d-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'pneu-avant-d'};pieces.push(par[nom]);}return par[nom];}
      const prof=profil(loin),m=prof.length,n=loin?24:72,p=[],f=[];
      const phase=rnd()*TAU;
      for(let i=0;i<n;i++){
        const a=TAU*i/n;
        for(let j=0;j<m;j++){
          const [r,z]=prof[j];
          // Micro-irrégularité circonférentielle, sans changer les cotes maîtresses.
          const d=!loin&&r>.30&&Math.abs(z)>.001?.00012*(.5+.5*Math.sin(17*a+phase+z*48)):0;
          p.push(position(a,r-d,z));
        }
      }
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
        f.push([a,b,c],[a,c,d]);
      }
      mesh(piece('carcasse'),p,f);
      // Intersection radiale exacte avec les cordes du LOD : les dépôts ne flottent pas.
      function corde(a){const pas=TAU/n,t=((a%pas)+pas)%pas;return Math.cos(pas/2)/Math.cos(t-pas/2);}
      function rayon(angle,z){
        const x=Math.abs(z),bande=loin?[[0,.31],[.105,.308],[.151,.292]]:[[0,.31],[.083,.3092],[.128,.305],[.151,.292]];
        for(let i=1;i<bande.length;i++)if(x<=bande[i][0]){const [a,r]=bande[i-1],[b,s]=bande[i];return (r+(s-r)*(x-a)/(b-a))*corde(angle);}
        return .292*corde(angle);
      }
      const familles=[
        ['gomme',loin?4:20,.004,.010,.0018,.0042,.0016],
        ['arrachement',loin?4:38,.009,.023,.0010,.0020,.0007],
        ['poussiere',loin?0:22,.004,.011,.0009,.0025,.00045]
      ];
      for(const [nom,k,l0,l1,w0,w1,h] of familles){
        let az=0,largeur=0;
        for(let i=0;i<k;i++){
        if(i%3===0){az=TAU*rnd();largeur=(rnd()<.5?-1:1)*(.077+.033*rnd());}
        const a=nom==='gomme'?az+.15*(rnd()-.5):TAU*rnd();
        const z=nom==='gomme'?largeur+.022*(rnd()-.5):(rnd()<.5?-1:1)*(.027+.101*rnd());
        const l=l0+(l1-l0)*rnd(),w=w0+(w1-w0)*rnd();
        relief(piece(nom),a,z,l,w,h*(.45+.55*rnd()),(rnd()-.5)*.8,rayon,rnd);
        }
      }
      // Poussière et frottements sur les flancs, petites lentilles parallèles au talon.
      if(!loin)for(let i=0;i<12;i++){
        const signe=i%2?1:-1,a=TAU*rnd(),r=.219+.026*rnd(),l=.005+.013*rnd(),w=.0007+.0015*rnd();
        const flanc=r=>r<.239?.158+(r-.218)*(.007/.021):.165+(r-.239)*(.005/.016);
        const point=(u,v,h)=>position(a+u/r,(r+v)*corde(a+u/r),signe*Math.min(.1699,flanc(r+v)+h));
        const pp=[];
        for(let j=0;j<6;j++){const t=TAU*j/6,k=.8+.2*rnd();pp.push(point(l*k*Math.cos(t),w*k*Math.sin(t),-.0003));}
        pp.push(point(0,0,.00048),point(0,0,-.0012));
        lentille(piece('poussiere'),pp);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
