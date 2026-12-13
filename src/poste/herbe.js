/* BITUME — bas-côté original, mètres, Y vertical. Aucune ressource externe.
 * creer({type:'touffe'|'gazon'|'feuilles', graine:1, niveau:0|1}).
 * L0/L1 : 420/60, 2400/320, 360/48 triangles, recto ET verso compris.
 * Les brins sont des lamelles continues cintrées et vrillées, jamais des croix.
 * Gazon centré : juxtaposer par translations de 1,5 m, sans rotation des tuiles.
 * Le sol et les brins coupant les bords sont communs aux graines et aux LOD.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const VERT = [0.072, 0.092, 0.020];
  const SEC = [0.20, 0.15, 0.048];
  const FEUILLE = [0.28, 0.12, 0.024];
  const PI = Math.PI, COTE = 1.5, DEMI = COTE / 2;
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const croix = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  function unite(v) {
    const d = Math.hypot(v[0], v[1], v[2]);
    return d > 0 ? v.map(x => x / d) : [0, 1, 0];
  }
  function hasard(graine) {
    let s = 1;
    if (typeof graine === 'number' && Number.isFinite(graine)) s = graine >>> 0;
    else if (typeof graine === 'string') {
      s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619) >>> 0;
    }
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), s | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  function piece(nom, couleur, tri) {
    return {nom:'poste-herbe-' + nom, tri, mat:27.25, couleur:couleur.slice(), groupe:'herbe'};
  }

  // Lissage pondéré par angles : un grand quad ne doit pas retourner la
  // normale de la petite pointe recourbée. Le verso garde les normales opposées.
  // Une feuille fine a deux côtés, sans introduire de plans qui se croisent.
  function lamelle(p, faces) {
    const normales = p.map(() => [0, 0, 0]);
    const voisines = p.map(() => []);
    for (const f of faces) {
      const n = unite(croix(moins(p[f[1]], p[f[0]]), moins(p[f[2]], p[f[0]])));
      for (let j = 0; j < 3; j++) {
        voisines[f[j]].push(n);
        const u = unite(moins(p[f[(j+1)%3]],p[f[j]]));
        const v = unite(moins(p[f[(j+2)%3]],p[f[j]]));
        const poids = Math.acos(borner(u[0]*v[0]+u[1]*v[1]+u[2]*v[2],-1,1));
        for (let k = 0; k < 3; k++) normales[f[j]][k] += n[k]*poids;
      }
    }
    const ns = normales.map((n,i) => {
      // Au bord d'un pli très fermé, la bissectrice reste dans les deux
      // hémisphères ; la pondération seule pourrait retourner le petit côté.
      const v = voisines[i];
      return unite(v.length===2 ? v[0].map((x,k) => x+v[1][k]) : n);
    }), tri = [];
    for (const f of faces) {
      tri.push([...f.map(i => p[i].slice()), ...f.map(i => ns[i].slice())]);
      const r = [f[2], f[1], f[0]];
      tri.push([...r.map(i => p[i].slice()), ...r.map(i => ns[i].map(v => -v))]);
    }
    return tri;
  }
  function brin(d, segments) {
    const p = [], faces = [];
    const ts = segments === 3 ? [0, 0.30, 0.66] : [0, 0.55];
    function centre(t) {
      const lateral = d.cintre * 0.12 * Math.sin(PI*t) * t;
      return [d.x + Math.cos(d.angle)*d.cintre*t*t - Math.sin(d.angle)*lateral,
        d.y + d.hauteur*Math.sin(PI*t/2),
        d.z + Math.sin(d.angle)*d.cintre*t*t + Math.cos(d.angle)*lateral];
    }
    for (const t of ts) {
      const c = centre(t), a = d.angle + d.vrille*t;
      const w = d.largeur * (1 - 0.68*t - 0.32*t*t) / 2;
      for (const signe of [-1, 1]) p.push([c[0]-signe*Math.sin(a)*w, c[1], c[2]+signe*Math.cos(a)*w]);
    }
    p.push(centre(1));
    for (let j = 0; j < ts.length - 1; j++) {
      const i = j*2;
      faces.push([i, i+1, i+2], [i+1, i+3, i+2]);
    }
    faces.push([p.length-3, p.length-2, p.length-1]);
    return lamelle(p, faces);
  }

  function touffe(r, niveau) {
    const verts = [], secs = [], description = [];
    const foyers = Array.from({length:7}, (_, i) => {
      const a = i*2.39996323 + r()*0.7, rayon = 0.065 + r()*0.115;
      return [Math.cos(a)*rayon, Math.sin(a)*rayon];
    });
    for (let i = 0; i < 42; i++) {
      const f = foyers[i%7];
      let x = f[0] + (r()-0.5)*0.035, z = f[1] + (r()-0.5)*0.035;
      let a = Math.atan2(-z, -x) + (r()-0.5)*1.8;
      // Quatre brins périphériques conservent l'emprise de 0,5 m aux deux LOD.
      if (i < 4) {
        const bord = [[-0.25,0.02,0],[0.25,-0.015,PI],[0.01,-0.25,PI/2],[-0.02,0.25,-PI/2]][i];
        [x,z,a] = bord;
      }
      const hauteur = 0.06 + 0.18*r()**1.8;
      description.push({x,z,y:0,angle:a,hauteur,largeur:0.003+0.003*r(),
        cintre:hauteur*(0.48+0.48*r()),vrille:(r()-0.5)*0.70,sec:i%5===1});
    }
    const indices = niveau ? [0,1,2,3,7,13,19,25,31,37] : description.map((_, i) => i);
    for (const i of indices) {
      const d = description[i];
      (d.sec ? secs : verts).push(...brin(d, niveau ? 2 : 3));
    }
    return [piece('touffe-vert', VERT, verts), piece('touffe-sec', SEC, secs)];
  }

  // Relief discret : toutes les bordures ont même altitude ET tangente horizontale.
  function hauteurSol(x, z) {
    const a = PI*(x+DEMI)/COTE, b = PI*(z+DEMI)/COTE;
    return 0.0015 + 0.004*Math.sin(a)**2*Math.sin(b)**2 *
      (1 + 0.35*Math.cos(6*a)*Math.cos(4*b));
  }
  function sol(n) {
    const p = [], ns = [], tri = [], e = 0.00001;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = -DEMI+COTE*i/n, z = -DEMI+COTE*j/n;
      const bord = !i || !j || i===n || j===n;
      p.push([x, bord ? 0.0015 : hauteurSol(x,z), z]);
      ns.push(bord ? [0,1,0] : unite([-(hauteurSol(x+e,z)-hauteurSol(x-e,z))/(2*e),
        1, -(hauteurSol(x,z+e)-hauteurSol(x,z-e))/(2*e)]));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j*(n+1)+i, b = a+n+1;
      for (const f of [[a,b,a+1],[a+1,b,b+1]]) tri.push([...f.map(k => p[k].slice()), ...f.map(k => ns[k].slice())]);
    }
    return tri;
  }
  function coupe(poly, axe, limite, signe) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i+1)%poly.length];
      const dedansA = signe*(a.p[axe]-limite) >= 0;
      const dedansB = signe*(b.p[axe]-limite) >= 0;
      if (dedansA) out.push(a);
      if (dedansA !== dedansB) {
        const t = (limite-a.p[axe])/(b.p[axe]-a.p[axe]);
        const p = a.p.map((v,k) => v+(b.p[k]-v)*t);
        p[axe] = limite;
        out.push({p,n:a.n.map((v,k) => v+(b.n[k]-v)*t)});
      }
    }
    return out;
  }
  // Découpe torique réelle : la partie qui sort à droite revient à gauche,
  // avec les mêmes positions, couleurs et normales interpolées. Aucun débord.
  function periodique(tris) {
    const out = [];
    for (const t of tris) for (const dx of [-COTE,0,COTE]) for (const dz of [-COTE,0,COTE]) {
      let poly = t.slice(0,3).map((p,i) => ({p:[p[0]+dx,p[1],p[2]+dz],n:t[i+3]}));
      for (const [axe,limite,signe] of [[0,-DEMI,1],[0,DEMI,-1],[2,-DEMI,1],[2,DEMI,-1]]) {
        poly = coupe(poly,axe,limite,signe);
        if (poly.length < 3) break;
      }
      for (let k = 1; k < poly.length-1; k++) {
        const q = [poly[0],poly[k],poly[k+1]];
        if (Math.hypot(...croix(moins(q[1].p,q[0].p),moins(q[2].p,q[0].p))) < 1e-14) continue;
        out.push([...q.map(v => v.p.slice()), ...q.map(v => unite(v.n))]);
      }
    }
    return out;
  }
  // Brin court plié en deux triangles, effilé aux deux extrémités. Sa vraie
  // courbure et ses deux faces coûtent quatre triangles, pour densifier le tapis.
  function brinCourt(d) {
    const t = 0.46, u = 0.5*d.largeur;
    const mx = d.x+Math.cos(d.angle)*d.cintre*t*t;
    const mz = d.z+Math.sin(d.angle)*d.cintre*t*t;
    const my = d.y+d.hauteur*Math.sin(PI*t/2);
    const p = [[d.x,d.y,d.z],
      [mx-Math.sin(d.angle)*u,my,mz+Math.cos(d.angle)*u],
      [mx+Math.sin(d.angle)*u,my,mz-Math.cos(d.angle)*u],
      [d.x+Math.cos(d.angle)*d.cintre,d.y+d.hauteur,d.z+Math.sin(d.angle)*d.cintre]];
    return lamelle(p,[[0,2,1],[1,2,3]]);
  }
  function gazon(r, niveau) {
    const tapis = sol(niveau ? 4 : 8), verts = [], secs = [];
    const bord = hasard(0x48455242);
    // Motif périphérique fixe : des graines voisines différentes se raccordent aussi.
    for (let i = 0; i < 8; i++) {
      const vertical = i < 4, u = -0.57 + (i%4)*0.37 + (bord()-0.5)*0.09;
      const x = vertical ? -DEMI : u, z = vertical ? u : -DEMI;
      const d = {x,z,y:0.0015,hauteur:0.030+0.045*bord(),largeur:0.003+0.003*bord(),
        angle:vertical ? 0.28 : PI/2+0.28,cintre:0.013+0.018*bord(),vrille:(bord()-0.5)*0.5};
      (i%4===1 ? secs : verts).push(...periodique(brinCourt(d)));
    }
    const restant = (niveau ? 320 : 2400) - tapis.length - verts.length - secs.length;
    // Résoudre 4*a + 6*b = restant ; jamais de triangle de remplissage dégénéré.
    const b = restant%4 ? 1 : 0, a = (restant-6*b)/4;
    const foyers = Array.from({length:9}, () => [(r()-0.5)*1.30,(r()-0.5)*1.30]);
    for (let i = 0; i < a+b; i++) {
      const f = foyers[i%foyers.length], paquet = i%3===0;
      const x = borner(paquet ? f[0]+(r()-0.5)*0.17 : (r()-0.5)*1.47,-0.735,0.735);
      const z = borner(paquet ? f[1]+(r()-0.5)*0.17 : (r()-0.5)*1.47,-0.735,0.735);
      const y = hauteurSol(x,z), hauteur = 0.030 + 0.050*r() - y;
      const largeur = 0.003+0.003*r(), angle = r()*2*PI, cintre = hauteur*(0.7+0.8*r());
      // Les racines arrivent à 15 mm du bord, sans bande périphérique vide.
      const dx = borner(x+Math.cos(angle)*cintre,-0.743,0.743)-x;
      const dz = borner(z+Math.sin(angle)*cintre,-0.743,0.743)-z;
      const d = {x,z,y,hauteur,largeur,angle:Math.atan2(dz,dx),cintre:Math.hypot(dx,dz),vrille:0};
      (i%6===1 ? secs : verts).push(...(i<a ? brinCourt(d) : brin(d,2)));
    }
    return [piece('gazon-tapis',VERT,tapis),piece('gazon-vert',VERT,verts),piece('gazon-sec',SEC,secs)];
  }

  function feuilles(r, niveau) {
    const pieces = [], positions = [];
    // Dispersion à distance minimale, sans rangées ni grille sous-jacente.
    for (let i = 0; i < 12; i++) {
      let p;
      for (let essai = 0; essai < 40; essai++) {
        p = [(r()-0.5)*0.83,(r()-0.5)*0.83];
        if (positions.every(q => Math.hypot(p[0]-q[0],p[1]-q[1]) > 0.115)) break;
      }
      positions.push(p);
    }
    for (let i = 0; i < 12; i++) {
      const [x,z] = positions[i];
      const a = r()*2*PI, longueur = 0.065+0.055*r(), largeur = 0.030+0.030*r();
      const courbe = 0.025+0.035*r(), roulis = (r()-0.5)*0.018, phase = r()*2*PI;
      function point(t,u) {
        const lobe = 1+0.16*Math.sin(9*t+phase);
        const px = u*largeur*0.5*lobe, pz = (t-0.5)*longueur;
        const y = courbe*(t-0.36)**2 + (i%4===0 ? -1 : 1)*(0.008+0.010*t)*u*u +
          roulis*u*Math.sin(3*t+phase) + 0.002*Math.sin(PI*t)*(1-Math.abs(u));
        return [x+Math.cos(a)*px-Math.sin(a)*pz, y, z+Math.sin(a)*px+Math.cos(a)*pz];
      }
      let p, faces;
      if (niveau) {
        p = [point(0,0),point(0.39,-1),point(1,0),point(0.61,1)];
        faces = [[0,1,2],[0,2,3]];
      } else {
        // Quinze points de contour autour d'une nervure relevée : le budget
        // va au bord recroquevillé, pas à une silhouette de papier rectangulaire.
        function bord(t,cote) {
          const largeurLocale = Math.sin(PI*t)**0.78;
          const lobes = i%3===0 ? 0.84+0.16*Math.cos(8*PI*t+phase) : 1;
          return point(t,cote*largeurLocale*lobes*(cote>0 ? 0.93 : 1));
        }
        p = [point(0.49,0),point(0,0)];
        p[0][1] += 0.0025;
        for (const t of [0.12,0.27,0.42,0.57,0.73,0.88]) p.push(bord(t,-1));
        p.push(point(1,0));
        for (const t of [0.91,0.79,0.65,0.51,0.37,0.24,0.10]) p.push(bord(t,1));
        faces = [];
        for (let j = 1; j <= 15; j++) faces.push([0,j,j===15 ? 1 : j+1]);
      }
      const bas = Math.min(...p.map(v => v[1]));
      p.forEach(v => {v[1] += 0.0008-bas;});
      for (const f of faces) if (croix(moins(p[f[1]],p[f[0]]),moins(p[f[2]],p[f[0]]))[1] < 0) [f[1],f[2]] = [f[2],f[1]];
      pieces.push(piece('feuille-'+String(i+1).padStart(2,'0'),FEUILLE,lamelle(p,faces)));
    }
    return pieces;
  }

  B.poste['herbe'] = {
    creer(options) {
      const o = options || {}, type = o.type === undefined ? 'touffe' : o.type;
      const niveau = o.niveau === undefined ? 0 : o.niveau;
      if (niveau !== 0 && niveau !== 1) throw new RangeError('herbe : niveau 0 ou 1 attendu');
      const r = hasard(o.graine);
      if (type === 'touffe') return touffe(r,niveau);
      if (type === 'gazon') return gazon(r,niveau);
      if (type === 'feuilles') return feuilles(r,niveau);
      throw new RangeError('herbe : type touffe, gazon ou feuilles attendu');
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
