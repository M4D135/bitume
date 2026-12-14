(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Rangée suivant z, axes de commande suivant +x. Toutes les cotes en mètres.
  const TAU = Math.PI * 2;
  const nom = 'boutons-poussoir';
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const mul = (a, s) => a.map(v => v * s);
  const angle = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 248;
  }
  function phase(g, i) {
    let h = Math.imul(g ^ Math.imul(i + 1, 0x9e3779b1), 0x85ebca6b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296 * TAU;
  }
  // Normales pondérées par angle, séparées sur les bouchons et plans de coupe.
  function mesh(piece, p, f) {
    const n = p.map(() => [0, 0, 0]);
    const fn = f.map(([a,b,c,plat]) => {
      const ids = [a,b,c], q = unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      if (!plat) for (let j = 0; j < 3; j++) {
        const k = ids[j], w = angle(sub(p[ids[(j+1)%3]],p[k]),sub(p[ids[(j+2)%3]],p[k]));
        n[k] = add(n[k],mul(q,w));
      }
      return q;
    });
    const ns = n.map(v => Math.hypot(...v) > 0 ? unit(v) : null);
    f.forEach(([a,b,c,plat],j) => {
      const q = fn[j], normale = k => !plat && ns[k] && dot(ns[k],q) > 1e-8 ? ns[k] : q;
      piece.tri.push([p[a],p[b],p[c],normale(a),normale(b),normale(c)]);
    });
  }
  // Profil axial : extérieur de l'arrière vers l'avant, puis intérieur si creux.
  // Une section ouverte est refermée par deux plans de coupe radiaux.
  function tour(piece, y, z, profil, n, az=0, arc=TAU, creux=false) {
    const complet = arc === TAU, m = complet ? n : n+1, p = [], f = [];
    for (const [x,r,moletage] of profil) for (let j = 0; j < m; j++) {
      const a = az + arc*j/n, rr = r - (moletage && j%2 ? moletage : 0);
      p.push([x,y+rr*Math.cos(a),z+rr*Math.sin(a)]);
    }
    const kmax = creux ? profil.length : profil.length-1;
    for (let k=0;k<kmax;k++) for (let j=0;j<n;j++) {
      const a=k*m+j,b=k*m+(j+1)%m,c=((k+1)%profil.length)*m+(j+1)%m,d=((k+1)%profil.length)*m+j;
      const suivant=profil[(k+1)%profil.length];
      const plat=profil[k][0]===suivant[0] || Boolean(profil[k][2] && suivant[2]);
      f.push([a,b,c,plat],[a,c,d,plat]);
    }
    if (!creux) {
      const a=p.length,b=a+1, k=(profil.length-1)*m;
      p.push([profil[0][0],y,z],[profil.at(-1)[0],y,z]);
      for (let j=0;j<n;j++) {
        const u=(j+1)%m;
        f.push([a,u,j,true],[b,k+j,k+u,true]);
      }
    } else if (!complet) {
      // Profil rectangulaire à quatre sommets, orientation opposée aux flancs.
      f.push([0,m,2*m,true],[0,2*m,3*m,true]);
      const j=m-1;
      f.push([j,2*m+j,m+j,true],[j,3*m+j,2*m+j,true]);
    }
    mesh(piece,p,f);
  }
  function ressort(piece,y,z,x0,x1,n,cotes) {
    const p=[],f=[],r=.0047,fil=.00058,tours=4;
    const pas=(x1-x0)/(TAU*tours);
    for(let i=0;i<=n;i++) {
      const a=TAU*tours*i/n, u=[0,Math.cos(a),Math.sin(a)];
      const t=unit([pas,-r*Math.sin(a),r*Math.cos(a)]), v=cross(t,u);
      const c=[x0+(x1-x0)*i/n,y+r*u[1],z+r*u[2]];
      for(let j=0;j<cotes;j++) {
        const b=TAU*j/cotes;
        p.push(add(c,add(mul(u,fil*Math.cos(b)),mul(v,fil*Math.sin(b)))));
      }
    }
    for(let i=0;i<n;i++) for(let j=0;j<cotes;j++) {
      const a=i*cotes+j,b=i*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;
      f.push([a,b,c],[a,c,d]);
    }
    const a=p.length,b=a+1,k=n*cotes;
    p.push([x0,y+r,z],[x1,y+r,z]);
    // Les extrémités du fil utilisent le même centre numérique que leur anneau.
    p[b]=[x1,y+r*Math.cos(TAU*tours),z+r*Math.sin(TAU*tours)];
    for(let j=0;j<cotes;j++) {
      const u=(j+1)%cotes;
      f.push([a,u,j,true],[b,k+j,k+u,true]);
    }
    mesh(piece,p,f);
  }
  B.poste[nom] = {
    placement: { recul:[0,0], pas:.15, souplesse:0, rayon:.074, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, g=seed(o.graine), pieces=[];
      const piece=(suffixe,mat,couleur)=>{
        const p={nom:'poste-'+nom+'-'+suffixe,tri:[],mat,couleur,groupe:nom};
        pieces.push(p);return p;
      };
      const tetes=piece('tetes',1.125,[.024,.027,.030]);
      const bagues=piece('bagues',1.125,[.047,.051,.056]);
      const corps=piece('corps',7.375,[.018,.020,.023]);
      const axes=piece('axes',1.25,[.17,.18,.20]);
      const acier=piece('ressort',1.25,[.29,.31,.34]);
      const y=.0105;
      for(let i=0;i<6;i++) {
        const z=(i-2.5)*.024, coupe=i===5;
        const e=Array.isArray(o.enfoncement)?o.enfoncement[i]:o.enfoncement;
        // Course en mètres : par défaut, le poussoir de démonstration est enfoncé.
        const d=Number.isFinite(e)?Math.max(0,Math.min(.003,e)):(coupe?.003:0);
        const profil=loin?[[.001-d,.009],[.006-d,.009]]:
          [[.001-d,.0083],[.00165-d,.009,.00045],[.0053-d,.009,.00045],[.00585-d,.0083],[.006-d,.0078]];
        tour(tetes,y,z,profil,loin?8:38,loin?0:phase(g,i));
        if(loin) {
          if(coupe) tour(corps,y,z,[[-.018,.0105],[-.0002,.0105],[-.0002,.0081],[-.018,.0081]],4,Math.PI/2,Math.PI,true);
          else tour(bagues,y,z,[[-.018,.0092],[-.0002,.0105]],6);
        } else {
          tour(bagues,y,z,[[-.0036,.0105],[-.001,.0105],[-.0002,.0100],[-.0002,.0092],[-.0036,.0092]],16,0,TAU,true);
          if(coupe) tour(corps,y,z,[[-.018,.0092],[-.0036,.0092],[-.0036,.0081],[-.018,.0081]],12,Math.PI/2,Math.PI,true);
          else tour(corps,y,z,[[-.018,.0092],[-.0036,.0092]],16);
        }
        if(!loin || coupe) tour(axes,y,z,[[-.014-d,.0023],[.0018-d,.0023]],6);
        if(coupe) {
          tour(axes,y,z,[[-.018,.0079],[-.0169,.0079]],loin?6:12);
          if(!loin) tour(axes,y,z,[[.0005-d,.006],[.00098-d,.006]],12);
          ressort(acier,y,z,-.0164,.0003-d,loin?16:48,loin?3:6);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
