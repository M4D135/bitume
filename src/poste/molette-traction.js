(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Molette de traction : axe X, face accessible au conducteur vers -X.
  // En mètres, centre à 25 mm du sol. angle en radians, course +/-45°.
  const TAU = Math.PI * 2, LIMITE = Math.PI / 4, Y = .025;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const m = Math.hypot(...a); return a.map(v => v/m); };
  const pol = (x, r, a) => [x, Y + r*Math.cos(a), r*Math.sin(a)];
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i=0;i<g.length;i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function bruit(g) {
    g = Math.imul(g ^ (g >>> 16), 0x7feb352d);
    g = Math.imul(g ^ (g >>> 15), 0x846ca68b);
    return ((g ^ (g >>> 16)) >>> 0) / 4294967296;
  }
  // Orientation par construction (pas de test radial invalide dans les creux).
  // Normales pondérées par angle, pli conservé si un sommet devient tangent.
  function maillage(piece, p, f, plat) {
    const faces = [], somme = p.map(() => [0,0,0]), voisins=p.map(()=>[]);
    for (const t of f) {
      const n = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      faces.push(n);
      for (let i=0;i<3;i++) {
        const a = sub(p[t[(i+1)%3]],p[t[i]]), b = sub(p[t[(i+2)%3]],p[t[i]]);
        const w = Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        voisins[t[i]].push([n,w]);
        for (let k=0;k<3;k++) somme[t[i]][k] += w*n[k];
      }
    }
    const lisses = somme.map(unit);
    function normale(j,i) {
      if(plat) return faces[i];
      if(piece.mat<2) {
        const v=[0,0,0];
        for(const [n,w] of voisins[j]) if(dot(n,faces[i])>.74) for(let k=0;k<3;k++) v[k]+=n[k]*w;
        return unit(v);
      }
      return dot(lisses[j],faces[i])>.06?lisses[j]:faces[i];
    }
    f.forEach((t,i) => piece.tri.push([...t.map(j=>p[j]), ...t.map(j=>normale(j,i))]));
  }
  // Profil de révolution arrière -> avant, éventuellement fermé en anneau.
  // Chaque rangée a son déport axial et son creusement radial de cannelure.
  function tourner(piece, profil, n, phase, creux, anneau, offset) {
    const p=[], f=[];
    for (const [x,r,dx=0,dr=0] of profil) for(let j=0;j<n;j++) {
      const a = j*TAU/n, g = creux ? creux(a) : 0;
      const v = pol(x+dx*g,r-dr*g,a+phase);
      if(offset) { v[1]+=offset[0]; v[2]+=offset[1]; }
      p.push(v);
    }
    const m=profil.length;
    for(let i=0;i<m-(anneau?0:1);i++) for(let j=0;j<n;j++) {
      const a=i*n+j, b=((i+1)%m)*n+j, c=((i+1)%m)*n+(j+1)%n, d=i*n+(j+1)%n;
      f.push([a,b,c],[a,c,d]);
    }
    if(!anneau) {
      const a=p.length, b=a+1;
      p.push([profil[0][0],Y+(offset?offset[0]:0),offset?offset[1]:0],
        [profil[m-1][0],Y+(offset?offset[0]:0),offset?offset[1]:0]);
      for(let j=0;j<n;j++) {
        const k=(j+1)%n;
        f.push([a,j,k],[b,(m-1)*n+k,(m-1)*n+j]);
      }
    }
    maillage(piece,p,f,false);
  }
  // Butées fixes : secteur massif avec face de contact radiale. Le doigt
  // cylindrique de 3 mm effleure cette face aux deux extrémités de course.
  function butee(piece, a, b) {
    const p=[];
    for(const x of [.0145,.009]) for(const r of [.0065,.0125]) for(const t of [a,b]) p.push(pol(x,r,t));
    // Les indices décrivent un hexaèdre convexe ; orientation par son centre.
    const centre=[0,0,0];
    p.forEach(v=>v.forEach((x,i)=>centre[i]+=x/8));
    const f=[];
    for(const q of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]) {
      for(const t of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]) {
        if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[t[0]],centre))<0) [t[1],t[2]]=[t[2],t[1]];
        f.push(t);
      }
    }
    maillage(piece,p,f,true);
  }
  B.poste['molette-traction'] = {
    placement: { recul:[0,0], pas:.065, souplesse:0, rayon:.035, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, g=seed(o.graine);
      const angle=Number.isFinite(o.angle)?clamp(o.angle,-LIMITE,LIMITE):0;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-molette-traction-'+nom,tri:[],mat,couleur,groupe:'molette-traction'};
        pieces.push(p);return p;
      };
      const variation=bruit(g), teinte=.024+variation*.005;
      const gomme=piece('gomme-cannelee',7.25,[teinte,teinte*.97,teinte*.94]);
      // Dix sillons moulés : plateau large, lèvres arrondies, fond profond.
      // Les sillons se prolongent sur la face depuis la périphérie.
      const creux=a=>Math.pow(Math.max(0,(Math.cos(10*a)-.1)/.9),2);
      const profil=loin ? [
        [.004,.013],[.001,.025,0,.0036],[-.012,.025,.0005,.0036],
        [-.018,.019,.0022,.0003],[-.0185,.014,0,0]
      ] : [
        [.004,.005],[.004,.013],[.0037,.020,0,.001], [.0024,.0236,0,.0026],
        [.0005,.025,0,.0036],[-.004,.025,0,.0038],[-.010,.025,0,.0038],
        [-.0138,.0248,.0006,.0036],[-.016,.023,.0018,.002],[-.0174,.0215,.0025,.0005],
        [-.0183,.018,.0022,0],[-.0185,.014,.0005,0],[-.0185,.0118,0,0],
        [-.01835,.0114],[-.01835,.0108],[-.0187,.0103],[-.0187,.005]
      ];
      tourner(gomme,profil,loin?30:100,Math.PI/10+angle,creux,false);
      const acier=piece('axe-acier',1.125,[.34,.35,.36]);
      tourner(acier,loin?[[.023,.0045],[.008,.0045],[.008,.011],[.004,.011],[.001,.0045]]:
        [[.023,.0039],[.0224,.0045],[.009,.0045],[.008,.0052],[.008,.0105],[.0075,.011],[.0045,.011],[.004,.0105],[.004,.0052],[.001,.0045]],loin?8:24,angle,null,false);
      const palier=piece('palier-fixe',1.125,[.22,.23,.24]);
      // Anneau véritable, passage d'axe libre : profil fermé sans bouchon.
      tourner(palier,loin?[[.022,.0052],[.022,.014],[.014,.014],[.014,.0052]]:
        [[.022,.0052],[.022,.0132],[.0212,.014],[.0148,.014],[.014,.0132],[.014,.0052]],loin?8:24,0,null,true);
      const doigt=piece('doigt-rotatif',1.25,[.43,.44,.45]);
      tourner(doigt,loin?[[.0125,.0015],[.007,.0015]]:
        [[.0125,.0012],[.0122,.0015],[.007,.0015]],loin?6:16,angle,null,false,[.009*Math.cos(angle),.009*Math.sin(angle)]);
      const arrets=piece('butees-fixes',1.125,[.26,.27,.28]);
      const contact=LIMITE+Math.asin(.0015/.009);
      butee(arrets,contact,contact+.23);
      butee(arrets,-contact-.23,-contact);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
