(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'gravier-bord-e';
  // Gris bruns linéaires, pierre sèche et poussière compactée.
  const TEINTES = [[.073, .060, .050], [.139, .120, .104], [.219, .195, .173]];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const h = Math.hypot(...a); return a.map(v => v / h); };
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 666;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function piece(suffixe, teinte) {
    return { nom: 'poste-' + NOM + '-' + suffixe, tri: [], mat: 23, couleur: TEINTES[teinte].slice(), groupe: NOM };
  }
  // Normales par sommet sur une pierre, pondérées par angle, puis léger pli
  // par face : la pierre concassée ne doit pas prendre l'aspect d'une bille.
  function pierre(p, points, faces) {
    const centre = [0, 0, 0], n = points.map(() => [0, 0, 0]);
    for (const q of points) for (let k = 0; k < 3; k++) centre[k] += q[k] / points.length;
    const orient = faces.map(f => {
      const a = f.slice();
      let face = unit(cross(sub(points[a[1]], points[a[0]]), sub(points[a[2]], points[a[0]])));
      if (dot(face, sub(points[a[0]], centre)) < 0) {
        [a[1], a[2]] = [a[2], a[1]];
        face = face.map(v => -v);
      }
      for (let j = 0; j < 3; j++) {
        const u = sub(points[a[(j+1)%3]], points[a[j]]), v = sub(points[a[(j+2)%3]], points[a[j]]);
        const angle = Math.atan2(Math.hypot(...cross(u,v)), dot(u,v));
        for (let k = 0; k < 3; k++) n[a[j]][k] += face[k] * angle;
      }
      return [a, face];
    });
    const lisses = n.map(unit);
    for (const [a, f] of orient) {
      p.tri.push([...a.map(i => points[i]), ...a.map(i => unit(f.map((v,k) => .45*v + .55*lisses[i][k])))]);
    }
  }
  // Lit sans surépaisseur aux deux bords ; profil identique aux raccords x.
  // La crête est volontairement irrégulière, de quelques millimètres seulement.
  function lit(p, segments, g) {
    const r = alea(g ^ 0x1b873593), haut = [], bas = [], faces = [];
    for (let i = 0; i <= segments; i++) {
      const x = -1 + 2*i/segments, fin = i === 0 || i === segments;
      const h = fin ? .003 : .003 + .004*r(), z = fin ? 0 : .055*(r()-.5);
      haut.push([x,0,-.3], [x,h,z], [x,0,.3]);
      bas.push(haut[3*i], [x,0,z], haut[3*i+2]);
    }
    for (let i = 0; i < segments; i++) for (let j = 0; j < 2; j++) {
      const a=3*i+j, b=a+3, c=b+1, d=a+1;
      faces.push([a,d,c],[a,c,b]);
    }
    const n = haut.map(() => [0,0,0]);
    for (const [a,b,c] of faces) {
      const f = cross(sub(haut[b],haut[a]),sub(haut[c],haut[a]));
      for (const i of [a,b,c]) for (let k=0;k<3;k++) n[i][k]+=f[k];
    }
    const nh=n.map(unit), down=[0,-1,0];
    for (const [a,b,c] of faces) {
      p.tri.push([haut[a],haut[b],haut[c],nh[a],nh[b],nh[c]]);
      p.tri.push([bas[a],bas[c],bas[b],down,down,down]);
    }
    for (const [i,s] of [[0,-1],[3*segments,1]]) {
      const f=[s,0,0], a=bas[i], b=bas[i+1], c=bas[i+2], d=haut[i+1];
      for (const t of (s<0?[[a,b,d],[b,c,d]]:[[a,d,b],[b,d,c]])) p.tri.push([...t,f,f,f]);
    }
    return (x,z) => {
      const u=(x+1)*segments/2, i=Math.min(segments-1,Math.max(0,Math.floor(u))), t=u-i;
      const a=haut[3*i+1], b=haut[3*i+4], h=a[1]+(b[1]-a[1])*t, c=a[2]+(b[2]-a[2])*t;
      return h*(z<c ? (z+.3)/(c+.3) : (.3-z)/(.3-c));
    };
  }
  // Centres sans grille visible : rejet local, densité légèrement plus forte
  // à gauche (côté chaussée), avec variations longues et amas peu marqués.
  function repartition(g) {
    const r=alea(g ^ 0x85ebca6b), cailloux=[], cases=new Map(), phase=r()*6.283185307179586;
    for (let i=0;i<260;i++) {
      const d=.010+.030*Math.pow(r(),.48), marge=d*.62+.001;
      let x,z,ix,iz;
      for (let k=0;k<128;k++) {
        x=(2-2*marge)*(r()-.5);
        z=-.3+marge+(.6-2*marge)*Math.pow(r(),1.65);
        if (k<100 && r() > .76+.18*Math.sin(x*11+phase)*Math.cos(z*17-phase)) continue;
        ix=Math.floor((x+1)/.05); iz=Math.floor((z+.3)/.05);
        let libre=true;
        for (let a=-1;a<=1&&libre;a++) for (let b=-1;b<=1&&libre;b++) {
          for (const c of cases.get((ix+a)*32+iz+b)||[]) {
            if ((c.x-x)**2+(c.z-z)**2 < (.38*(c.d+d))**2) { libre=false; break; }
          }
        }
        if (libre || k===127) break;
      }
      const t=r(), couleur=i<3?i:t<.43?0:t<.81?1:2;
      const c={i,x,z,d,couleur}; cailloux.push(c);
      const cle=ix*32+iz;
      if (!cases.has(cle)) cases.set(cle,[]);
      cases.get(cle).push(c);
    }
    return cailloux;
  }
  function caillou(p, c, g, gros, sol) {
    const r=alea(g ^ Math.imul(c.i+1,0x9e3779b1));
    // Bipyramide latérale à 3 ou 4 sommets de ceinture : arêtes cassées,
    // deux pointes latérales et un dessus oblique, jamais un cône dressé.
    const forme=r(), h=.23+.29*r(), w=.66+.34*r(), theta=r()*6.283185307179586;
    const anneau=gros ? [[0,.90,-.34],[0,.78,.34],[0,.19,.48],[0,0,-.38]] :
      forme<.34 ? [[0,.92,-.42],[0,.82,.39],[0,0,-.10]] :
      forme<.67 ? [[0,.85,-.31],[0,.40,.48],[0,0,-.35]] : [[0,.65,-.47],[0,.92,.28],[0,0,.12]];
    const q=anneau.map(([x,y,z])=>[x,y*h*(.89+.22*r()),z*w*(.88+.24*r())]);
    const n=q.length;
    q.push([-.49-.06*r(), h*(.28+.31*r()), w*.16*(r()-.5)], [.46+.08*r(), h*(.22+.33*r()), w*.18*(r()-.5)]);
    // Quelques éclats reposent sur une arête, pas tous sur la même face.
    const incl=(r()-.5)*.24, ci=Math.cos(incl), si=Math.sin(incl);
    for(const v of q) { const y=v[1], z=v[2]; v[1]=ci*y-si*z; v[2]=si*y+ci*z; }
    const fond=Math.min(...q.map(v=>v[1]));
    for(const v of q) v[1]-=fond;
    let diam=0;
    for(let i=0;i<q.length;i++)for(let j=0;j<i;j++) diam=Math.max(diam,Math.hypot(...sub(q[i],q[j])));
    const sc=c.d/diam, a=Math.cos(theta), b=Math.sin(theta), y=Math.max(0,sol(c.x,c.z)-.0008);
    const points=q.map(v=>[c.x+sc*(a*v[0]-b*v[2]), y+sc*v[1], c.z+sc*(b*v[0]+a*v[2])]);
    const faces=[];
    for(let i=0;i<n;i++)faces.push([n,i,(i+1)%n],[n+1,(i+1)%n,i]);
    pierre(p,points,faces);
  }
  B.poste[NOM] = {
    placement: { recul:[.0,.03], pas:2, souplesse:0, rayon:Math.hypot(1,.3), raccord:2 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const pieces=[piece('lit',0),piece('gris-sombre',0),piece('gris-brun',1),piece('gris-clair',2)];
      const sol=lit(pieces[0],loin?3:5,g), tous=repartition(g);
      if (loin) {
        // 32 ancrages existants, un gros grain par tranche longitudinale de
        // population ; mêmes centres au sol et mêmes diamètres au changement de LOD.
        const tries=tous.slice().sort((a,b)=>a.x-b.x);
        for (let i=0;i<32;i++) {
          const debut=Math.floor(i*260/32), fin=Math.floor((i+1)*260/32);
          let c=tries[debut];
          for(let j=debut+1;j<fin;j++)if(tries[j].d>c.d)c=tries[j];
          caillou(pieces[1+c.couleur],c,g,false,sol);
        }
      } else {
        const gros=new Set(tous.slice().sort((a,b)=>b.d-a.d).slice(0,72).map(c=>c.i));
        for (const c of tous) caillou(pieces[1+c.couleur],c,g,gros.has(c.i),sol);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
