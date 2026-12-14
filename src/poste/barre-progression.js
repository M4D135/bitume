(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // 150 × 8 mm, axe z de gauche à droite, face vers +x, base y=0.
  // progression dans [0,1] ; temps en secondes fourni par l'appelant.
  // Les matières du contrat ne portent ni alpha ni émission : la profondeur
  // optique est suggérée par des couches, des reflets et des bulles en relief.
  const TAU = 2 * Math.PI, Y = .004;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));
  function alea(graine) {
    let s = 46;
    if (typeof graine === 'number' && Number.isFinite(graine)) s = graine >>> 0;
    if (typeof graine === 'string') {
      s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619);
    }
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Maillage fermé orienté explicitement ; normales pondérées par angle.
  // Les composants disjoints ne partagent jamais leurs normales.
  function maille(piece, p, f) {
    const n = p.map(() => [0,0,0]), normales = [];
    for (const t of f) {
      const a = p[t[0]], b = p[t[1]], c = p[t[2]];
      const d = unit(cross(sub(b,a), sub(c,a)));
      normales.push(d);
      for (let j = 0; j < 3; j++) {
        const u = sub(p[t[(j+1)%3]], p[t[j]]), v = sub(p[t[(j+2)%3]], p[t[j]]);
        const angle = Math.atan2(Math.hypot(...cross(u,v)), dot(u,v));
        for (let k = 0; k < 3; k++) n[t[j]][k] += d[k]*angle;
      }
    }
    const lisses = n.map(unit);
    f.forEach((t,i) => piece.tri.push(t.map(j => p[j]).concat(t.map(j => dot(lisses[j],normales[i]) > 1e-8 ? lisses[j] : normales[i]))));
  }
  // Profil de capsule : [profondeur x, rayon]. Les centres des demi-cercles
  // restent fixes d'une couronne à l'autre. Le profil est parcouru dos -> face
  // sur le flanc externe, puis face -> dos sur le flanc interne d'un anneau.
  function capsule(piece, gauche, droite, profil, n, anneau, vague = 0, centreY = Y) {
    const p = [], f = [], N = 2*(n+1);
    for (let k = 0; k < profil.length; k++) {
      const [x,r] = profil[k];
      for (let cote = 0; cote < 2; cote++) for (let j = 0; j <= n; j++) {
        const a = -Math.PI/2 + cote*Math.PI + j*Math.PI/n;
        const z = (cote ? gauche : droite) + r*Math.cos(a);
        const dx = !cote && k === profil.length-1 ? vague*Math.cos(a)**2 : 0;
        p.push([x+dx, centreY+r*Math.sin(a), z]);
      }
    }
    for (let k = 0; k < profil.length-(anneau?0:1); k++) {
      const h = (k+1)%profil.length;
      for (let i = 0; i < N; i++) {
        const j = (i+1)%N, a = k*N+i, b = k*N+j, c = h*N+i, d = h*N+j;
        f.push([a,c,d],[a,d,b]);
      }
    }
    if (!anneau) {
      const milieu = (gauche+droite)/2, dos = p.length, face = dos+1, k = (profil.length-1)*N;
      p.push([profil[0][0],centreY,milieu],[profil.at(-1)[0],centreY,milieu]);
      for (let i=0;i<N;i++) { const j=(i+1)%N; f.push([dos,i,j],[face,k+j,k+i]); }
    }
    maille(piece,p,f);
  }
  function bulle(piece, centre, r, profondeur, loin) {
    const [x,y,z] = centre, p = [[x+profondeur,y,z],[x-profondeur,y,z]], f = [];
    const n = loin ? 4 : 8, m = loin ? 1 : 2;
    for (let j=0;j<m;j++) {
      const a = Math.PI*(j+1)/(m+1);
      for (let i=0;i<n;i++) {
        const b = TAU*i/n;
        p.push([x+profondeur*Math.cos(a),y+r*Math.sin(a)*Math.sin(b),z+r*Math.sin(a)*Math.cos(b)]);
      }
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      f.push([0,2+j,2+i],[1,2+(m-1)*n+i,2+(m-1)*n+j]);
      for(let k=0;k<m-1;k++) { const a=2+k*n+i,b=2+k*n+j; f.push([a,b,b+n],[a,b+n,a+n]); }
    }
    maille(piece,p,f);
  }
  B.poste['barre-progression'] = {
    placement: { recul:[0,0], pas:.16, souplesse:0, rayon:.076, raccord:0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, n = loin ? 4 : 12;
      const v = Number.isFinite(o.progression) ? clamp(o.progression,0,1) : .65;
      const temps = Number.isFinite(o.temps) ? o.temps % 8 : 0, phase = temps*TAU/8;
      const hasard = alea(o.graine), pieces = [];
      const piece = (nom, mat, couleur) => {
        const p = { nom:'poste-barre-progression-'+nom, tri:[], mat, couleur, groupe:'barre-progression' };
        pieces.push(p); return p;
      };
      capsule(piece('cadre',17,[.045,.034,.027]),-.071,.071, loin ?
        [[-.0014,.004],[.0015,.004],[.00215,.00322],[-.0014,.00322]] :
        [[-.0014,.00365],[-.00095,.004],[.0015,.004],[.00215,.0037],[.00215,.00322],[-.0014,.00322]],n,true);
      capsule(piece('graphite',16,[.019,.015,.013]),-.071,.071,loin ?
        [[-.0013,.00325],[.00035,.00325]] : [[-.0013,.00325],[.00015,.00325],[.00035,.00305]],n,false);
      if(!loin) capsule(piece('filet-poli',1.125,[.28,.17,.085]),-.071,.071,
        [[.00212,.00361],[.00227,.00356],[.00227,.00343],[.00212,.00338]],n,true);
      const debut = -.0739, fin = debut+.1478*v, longueur = fin-debut;
      if (longueur < .00004) return pieces;
      const rayon = Math.min(.00293,longueur*.45), g=debut+rayon, d=fin-rayon;
      const ondulation = .00007*Math.sin(phase*2);
      capsule(piece('liquide-ambre',16,[.83,.24,.012]),g,d,loin ?
        [[.00039,rayon*.92],[.00120,rayon],[.00164,rayon*.86]] :
        [[.00039,rayon*.92],[.00070,rayon],[.00139,rayon],[.00176,rayon*.84],[.00194,rayon*.44]],n,false,ondulation);
      // Reflet longitudinal doux, étroit et noyé dans le ménisque bombé.
      if (!loin && d-g > .004) {
        const r = .00013, y = Y+rayon*.60;
        capsule(piece('reflet-liquide',16,[.96,.43,.075]),g+.001,d-.001,
          [[.00181,r*.65],[.00187,r],[.00192,r*.55]],6,false,0,y);
      }
      // Bulles submillimétriques : glints géométriques visibles même en mode opaque.
      // Distribution stratifiée, oscillations bornées, aucun saut au bouclage.
      const marge = .00030, utile = d-g-2*marge, nombre = Math.min(loin?2:14,Math.max(0,Math.floor(utile/.004)));
      if(nombre) {
        const bulles=piece('microbulles',16,[.39,.095,.009]);
        const reflets=loin?null:piece('reflets-bulles',1.25,[.96,.68,.29]);
        for(let i=0;i<nombre;i++) {
          const r=.00016+.00014*hasard(), a=TAU*hasard(), b=TAU*hasard();
          const t=(i+.5+.34*Math.sin(b)+.12*Math.sin(phase+a))/nombre;
          const z=g+marge+utile*t, y=Y+rayon*.70*(.65*Math.sin(b)+.20*Math.sin(phase+a));
          const x=loin?.00164:.00194-Math.max(0,Math.abs(y-Y)/rayon-.44)*.00045;
          bulle(bulles,[x-.000022,y,z],r,.00013,loin);
          if(reflets) bulle(reflets,[x+.000105,y+r*.24,z-r*.24],r*.30,.000035,true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
