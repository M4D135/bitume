(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // x longitudinal, z négatif côté piste, z positif côté accotement.
  const NOM = 'vibreur-boue', TAU = Math.PI * 2;
  const palette = {
    rouge: [18.125, [.32, .052, .037]], rougePasse: [18.125, [.245, .044, .032]],
    blanc: [18.125, [.58, .54, .47]], blancPasse: [18.125, [.46, .42, .35]],
    beton: [23, [.23, .216, .185]], gravier: [23, [.13, .115, .092]],
    boue: [7, [.089, .052, .029]], limon: [7, [.14, .091, .049]],
    gomme: [7.25, [.031, .027, .023]], gommeFine: [7.25, [.115, .092, .074]],
    herbe: [27, [.064, .101, .025]], paille: [27, [.16, .117, .045]]
  };
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v=>v/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 101;
    let s=2166136261;
    for (let i=0;i<g.length;i++) s=Math.imul(s^g.charCodeAt(i),16777619);
    return s>>>0;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Profil à pente progressive, identique aux deux bouts et pour toute graine.
  const PROFIL=[[-.34,.012],[-.31,.025],[-.23,.048],[-.06,.064],[.12,.073],[.20,.070],[.29,.040],[.34,.014]];
  function altitude(z,p) {
    for (let i=1;i<p.length;i++) if (z<=p[i][0]) {
      const [a,b]=[p[i-1],p[i]];
      return a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]);
    }
    return p[p.length-1][1];
  }
  // Normales par angle, séparées aux plis francs. Les indices sont orientés
  // avant l'émission ; aucun lissage ne traverse une plaque indépendante.
  function mesh(piece,p,f) {
    const accum=new Map();
    const faces=f.map(([a,b,c,g])=>{
      const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      ids.forEach((v,i)=>{
        const u=sub(p[ids[(i+1)%3]],p[v]), w=sub(p[ids[(i+2)%3]],p[v]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        const key=v+':'+g, sum=accum.get(key)||[0,0,0];
        for (let k=0;k<3;k++) sum[k]+=n[k]*angle;
        accum.set(key,sum);
      });
      return {ids,g,n};
    });
    faces.forEach(({ids,g,n})=>piece.tri.push([
      ...ids.map(i=>p[i]), ...ids.map(i=>{
        const v=unit(accum.get(i+':'+g));
        return dot(v,n)>.001?v:n.slice();
      })
    ]));
  }
  function dalle(piece,x0,x1,profil) {
    const yz=[[-.34,0],...profil,[.34,0]], n=yz.length;
    const p=[], f=[];
    for (const x of [x0,x1]) for (const [z,y] of yz) p.push([x,y,z]);
    for (let i=0;i<n;i++) {
      const j=(i+1)%n, g=i===n-1?'fond':i===0||i===n-2?'rive':'dessus';
      f.push([i,j,n+j,g],[i,n+j,n+i,g]);
    }
    for (let i=1;i<n-1;i++) f.push([0,i+1,i,'bout0'],[n,n+i,n+i+1,'bout1']);
    mesh(piece,p,f);
  }
  // Petites plaques en relief, scellées sous la surface, non coplanaires.
  // Le contour étoilé est centré, les points suivent la pente du profil.
  function plaque(piece,x,z,rx,rz,h,n,r,profil,angle=0) {
    const ring=[], p=[], f=[];
    const ca=Math.cos(angle),sa=Math.sin(angle);
    for(let i=0;i<n;i++) {
      const a=i*TAU/n, l=.72+.28*r();
      const u=rx*Math.cos(a)*l,v=rz*Math.sin(a)*l;
      ring.push([x+u*ca-v*sa,z+u*sa+v*ca]);
    }
    for (const haut of [false,true]) for(const [a,b] of ring) {
      p.push([a,altitude(b,profil)+(haut?h*(.36+.45*r()):-.002),b]);
    }
    p.push([x,altitude(z,profil)-.002,z],[x,altitude(z,profil)+h,z]);
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      f.push([2*n,i,j,'bas'],[2*n+1,n+j,n+i,'haut'],[i,n+i,n+j,'flanc'],[i,n+j,j,'flanc']);
    }
    mesh(piece,p,f);
  }
  // Brins pleins, pliés sous le poids de la terre, section triangulaire fine.
  function brin(piece,x,z,y,a,l,largeur,loin,r) {
    const dx=Math.cos(a), dz=Math.sin(a), sx=-dz,sz=dx;
    const bend=.42+.38*r(), h=l*(.25+.46*r());
    const p=[],f=[];
    const sections=loin?1:2;
    for(let k=0;k<sections;k++) {
      const t=k*.57,w=largeur*(1-.64*t), xx=x+dx*l*bend*t,zz=z+dz*l*bend*t,yy=y+h*t;
      p.push([xx+sx*w,yy,zz+sz*w],[xx-sx*w,yy,zz-sz*w],[xx+dx*w*.28,yy+w*.24,zz+dz*w*.28]);
    }
    p.push([x+dx*l*bend,y+h,z+dz*l*bend]);
    // Orientation du prisme étroit déterminée autour de son centre.
    f.push([0,1,2,'base']);
    for(let k=0;k<sections-1;k++) for(let i=0;i<3;i++) {
      const j=(i+1)%3,a=k*3+i,b=k*3+j;
      f.push([a,b,b+3,'brin'],[a,b+3,a+3,'brin']);
    }
    for(let i=0;i<3;i++) f.push([(sections-1)*3+i,(sections-1)*3+(i+1)%3,sections*3,'brin']);
    // Le volume signé fixe le sens indépendamment de l'azimut.
    let vol=0;
    for(const [i,j,k] of f) vol+=dot(sub(p[i],p[0]),cross(sub(p[j],p[0]),sub(p[k],p[0])));
    // Les flancs suivent le même sens que la base : inverser d'abord la base.
    [f[0][1],f[0][2]]=[f[0][2],f[0][1]];
    if(vol<0) for(const face of f) [face[1],face[2]]=[face[2],face[1]];
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:4, souplesse:0, rayon:2.04, raccord:4 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const profil=PROFIL, saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[], index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]) {
          const [mat,c]=palette[nom], couleur=c.slice();
          if(nom==='herbe') {
            const teintes={printemps:[.069,.14,.026],ete:[.079,.115,.022],automne:c,hiver:[.077,.075,.035]};
            couleur.splice(0,3,...teintes[saison]);
          }
          index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
          pieces.push(index[nom]);
        }
        return index[nom];
      };
      const tirage=(famille,i)=>rng(s^Math.imul(famille,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      for(let i=0;i<8;i++) {
        const r=tirage(1,i), nom=(i%2?'blanc':'rouge')+(r()<.32?'Passe':'');
        dalle(piece(nom),-2+i*.5,-1.5+i*.5,profil);
      }
      // Les éclats suivent la zone écrasée par les pneus et le bord extérieur.
      function salissure(famille,i,nom,zMin,zMax,rxMin,rxMax,rzMax,h,n,angle) {
        const r=tirage(famille,i), z=zMin+(zMax-zMin)*r(), rx=rxMin+(rxMax-rxMin)*r(), rz=Math.min(rzMax*(.4+.6*r()),z+.34,.34-z)*.9;
        const x=-2+rx+.015+(4-2*rx-.03)*r();
        plaque(piece(nom),x,z,rx,rz,h*(.7+.3*r()),n,r,profil,angle?(2*r()-1)*angle:0);
      }
      for(let i=0;i<(loin?3:80);i++) salissure(2,i,i%5?'beton':'gravier',i%3?-.24:-.32,.30,.009,loin?.09:.052,loin?.045:.024,.0021,3);
      if(!loin) for(let i=0;i<16;i++) salissure(7,i,i%4?'beton':'gravier',.08,.32,.025,.085,.035,.0026,5);
      for(let i=0;i<(loin?3:34);i++) salissure(3,i,i%3?'boue':'limon',.105,.315,loin?.07:.035,loin?.19:.19,loin?.075:.072,.008,loin?4:6);
      for(let i=0;i<(loin?3:24);i++) salissure(4,i,i%3?'gommeFine':'gomme',-.20,.08,.075,loin?.26:.23,loin?.020:.022,.0017,loin?3:5,.075);
      if(!loin) for(let i=0;i<28;i++) salissure(5,i,i%3?'gravier':'limon',.16,.32,.003,.012,.008,.003,4);
      for(let i=0;i<(loin?5:26);i++) {
        const r=tirage(6,i), x=-1.87+3.74*r(), z=.228+.073*r();
        const n=loin?2:4;
        for(let j=0;j<n;j++) {
          const a=r()*TAU, l=.035+.071*r(), xx=x+.016*(r()-.5), zz=z+.012*(r()-.5);
          const nom=r()<(saison==='hiver'?.7:saison==='automne'?.42:.17)?'paille':'herbe';
          brin(piece(nom),xx,zz,altitude(zz,profil)+.001,a,l,.0021+.0017*r(),loin,r);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
