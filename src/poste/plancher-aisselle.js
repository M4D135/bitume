(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'plancher-aisselle';
  const TAU = 2 * Math.PI, EPAISSEUR = .0032;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const mul = (a, t) => a.map(v => v * t);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const normale = (p, f) => unit(cross(sub(p[f[1]], p[f[0]]), sub(p[f[2]], p[f[0]])));

  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 163;
  }
  function alea(g) {
    let s = g;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function piece(suffixe, mat, couleur) {
    return { nom: 'poste-' + NOM + '-' + suffixe, tri: [], mat, couleur, groupe: NOM };
  }
  function emettre(p, a, b, c, na, nb, nc) {
    p.tri.push([a, b, c, na, nb, nc]);
  }
  // Moyenne angulaire sur une peau continue ; aucun lissage entre chants et peaux.
  function normalesLisses(points, faces) {
    const n = points.map(() => [0, 0, 0]);
    for (const f of faces) {
      const d = normale(points, f);
      for (let j = 0; j < 3; j++) {
        const i = f[j], u = sub(points[f[(j+1)%3]], points[i]), v = sub(points[f[(j+2)%3]], points[i]);
        n[i] = add(n[i], mul(d, Math.atan2(Math.hypot(...cross(u,v)), dot(u,v))));
      }
    }
    return n.map(unit);
  }

  function tole(p, loin) {
    // Tôle d'aluminium formée de 3,2 mm, peau inférieure continue hors ouvertures.
    // Six nervures longitudinales à entraxe 200 mm, relief 14 mm.
    // Repère voiture : x avant, y haut, z droite. Les deux cardans passent à l'arrière.
    const profil = loin ? [[-.04,0],[0,.014],[.04,0]] :
      [[-.04,0],[-.034,.0008],[-.024,.0105],[-.012,.014],[.012,.014],[.024,.0105],[.034,.0008],[.04,0]];
    const z = [[-.7,0]];
    for (let i = 0; i < 6; i++) {
      const centre = -.5 + i * .2;
      for (const [dz,h] of profil) z.push([centre+dz,h]);
    }
    z.push([.7,0]);
    const x = loin ? [-1.75,-1.36,-.88,1.75] : [-1.75,-1.69,-1.36,-.88,-.36,.36,1.69,1.75];
    const points = [], faces = [], trou = new Set(), raccordPlan = new Set();
    const point = (a,h,b) => { points.push([a,EPAISSEUR+h,b]); return points.length-1; };
    const grille = x.map(a => z.map(([b,h]) => point(a,h*(loin?1:Math.min(1,(1.75-Math.abs(a))/.06)),b)));
    // Orientation explicite des triangles de la peau haute, y positif.
    function face(a,b,c) {
      const u = sub(points[b], points[a]), v = sub(points[c], points[a]);
      faces.push(cross(u,v)[1] > 0 ? [a,b,c] : [a,c,b]);
    }
    function cellule(a,b,c,d) { face(a,b,c); face(a,c,d); }
    function passage(coin, x0, x1, z0, z1) {
      // Une vraie découpe elliptique. La bordure rectangulaire reste à quatre
      // sommets, donc aucun T-junction avec les cellules adjacentes.
      const n = loin ? 8 : 32, anneau = [], bord = [];
      const cx = (x0+x1)/2, cz = (z0+z1)/2;
      for (let i = 0; i < n; i++) {
        const a = -3*Math.PI/4 + TAU*i/n;
        const id = point(cx+.145*Math.cos(a),loin?0:.0035,cz+.057*Math.sin(a));
        anneau.push(id); trou.add(id);
        bord.push(loin ? id : point(cx+.153*Math.cos(a),0,cz+.065*Math.sin(a)));
        if (!loin) raccordPlan.add(bord[i]);
      }
      for (let k = 0; k < 4; k++) {
        const debut = k*n/4, fin = (k+1)*n/4, milieu = (debut+fin)/2;
        const suivant = coin[(k+1)%4];
        face(coin[k],suivant,bord[milieu]);
        for (let j = milieu; j > debut; j--) face(coin[k],bord[j],bord[j-1]);
        for (let j = fin; j > milieu; j--) face(suivant,bord[j%n],bord[j-1]);
      }
      // Embouti de renfort autour du passage : lèvre relevée, sans fermer le trou.
      if (!loin) for (let i=0;i<n;i++) {
        const j=(i+1)%n; cellule(bord[i],bord[j],anneau[j],anneau[i]);
      }
    }
    for (let i = 0; i < x.length-1; i++) for (let j = 0; j < z.length-1; j++) {
      const coin = [grille[i][j],grille[i+1][j],grille[i+1][j+1],grille[i][j+1]];
      if (x[i] === -1.36 && (j === 0 || j === z.length-2)) passage(coin,x[i],x[i+1],z[j][0],z[j+1][0]);
      else cellule(...coin);
    }
    const haut = normalesLisses(points, faces);
    // Le raccord extérieur de la lèvre est tangent à la tôle : ne pas
    // diffuser sa pente sur les grandes faces planes adjacentes.
    for (const i of raccordPlan) haut[i] = [0,1,0];
    const bas = points.map(([a,h,b]) => [a,h-EPAISSEUR,b]);
    const aretes = new Map();
    for (const f of faces) {
      const [a,b,c] = f;
      emettre(p,points[a],points[b],points[c],haut[a],haut[b],haut[c]);
      emettre(p,bas[a],bas[c],bas[b],mul(haut[a],-1),mul(haut[c],-1),mul(haut[b],-1));
      for (let k=0;k<3;k++) {
        const u=f[k],v=f[(k+1)%3], cle=Math.min(u,v)+','+Math.max(u,v);
        if (aretes.has(cle)) aretes.delete(cle); else aretes.set(cle,[u,v]);
      }
    }
    // Chants de découpe lissés sur l'ellipse ; plis francs sur le contour.
    const chants = new Map(), lisses = new Map();
    for (const [cle,[a,b]] of aretes) {
      const n = unit(cross(sub(points[a],points[b]),sub(bas[a],points[b])));
      chants.set(cle,n);
      if (trou.has(a) && trou.has(b)) for (const i of [a,b]) lisses.set(i,add(lisses.get(i)||[0,0,0],n));
    }
    for (const [cle,[a,b]] of aretes) {
      const n=chants.get(cle), na=lisses.has(a)?unit(lisses.get(a)):n, nb=lisses.has(b)?unit(lisses.get(b)):n;
      emettre(p,points[b],points[a],bas[a],nb,na,na);
      emettre(p,points[b],bas[a],bas[b],nb,na,nb);
    }
  }

  // Têtes de fixation aluminium à faible relief, satinées par usure.
  function rivet(p,x,z,r) {
    const n=10, points=[], faces=[];
    const rings=[[r*.88,.0028],[r,.0038],[r*.78,.0054],[r*.48,.0062]];
    for (const [rayon,y] of rings) for(let i=0;i<n;i++) {
      const a=TAU*i/n; points.push([x+rayon*Math.cos(a),y,z+rayon*Math.sin(a)]);
    }
    const centreBas=points.push([x,rings[0][1],z])-1, centreHaut=points.push([x,.0065,z])-1;
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      faces.push([centreBas,i,j]);
      for(let k=0;k<rings.length-1;k++) {
        const a=k*n+i,b=k*n+j,c=(k+1)*n+j,d=(k+1)*n+i;
        faces.push([a,d,c],[a,c,b]);
      }
      faces.push([centreHaut,3*n+j,3*n+i]);
    }
    const normals=normalesLisses(points,faces);
    for(const f of faces) {
      const [a,b,c]=f, plat=a===centreBas;
      const na=plat?[0,-1,0]:normals[a], nb=plat?na:normals[b], nc=plat?na:normals[c];
      emettre(p,points[a],points[b],points[c],na,nb,nc);
    }
  }

  B.poste[NOM] = {
    placement: { recul:[0,0], pas:3.5, souplesse:0, rayon:Math.hypot(1.75,.7), raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, r=alea(graineEntiere(o.graine));
      const gris=.172+.020*r();
      const panneau=piece('tole-gris-mat',18.125,[gris,gris*1.025,gris*1.045]);
      tole(panneau,loin);
      if (loin) return [panneau];
      const fixation=piece('fixations-alu',1.125,[.37,.38,.39]);
      for (const cote of [-1,1]) for (const a of [-1.62,-.78,-.18,.48,1.12,1.62]) {
        rivet(fixation,a+.012*(r()-.5),cote*.677,.0085+.001*r());
      }
      return [panneau,fixation];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
