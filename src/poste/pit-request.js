(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Drapeau de stand en relief, face vers +x, y haut, z droite.
  // Le mât pivote dans le plan yz ; le petit support reste au sol.
  const TAU = 2 * Math.PI, PIVOT_Y = .002, PIVOT_Z = -.010;
  const poses = new WeakMap();
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function piece(nom, mat, couleur) {
    return { nom: 'poste-pit-request-' + nom, mat, couleur, groupe: 'pit-request', tri: [] };
  }

  // Maillage convexe fermé. Normales pondérées par angle, indépendantes du LOD.
  function maillage(p, points, faces, pose) {
    const centre = [0, 0, 0];
    for (const q of points) for (let k = 0; k < 3; k++) centre[k] += q[k] / points.length;
    const normales = points.map(() => [0, 0, 0]);
    for (const f of faces) {
      let n = cross(sub(points[f[1]], points[f[0]]), sub(points[f[2]], points[f[0]]));
      if (dot(n, sub(points[f[0]], centre)) < 0) {
        [f[1], f[2]] = [f[2], f[1]];
        n = n.map(v => -v);
      }
      n = unit(n);
      for (let j = 0; j < 3; j++) {
        const i = f[j], a = sub(points[f[(j+1)%3]], points[i]), b = sub(points[f[(j+2)%3]], points[i]);
        const angle = Math.atan2(Math.hypot(...cross(a,b)), dot(a,b));
        for (let k = 0; k < 3; k++) normales[i][k] += n[k] * angle;
      }
    }
    const lisses = normales.map(unit);
    for (const f of faces) p.tri.push([points[f[0]], points[f[1]], points[f[2]], lisses[f[0]], lisses[f[1]], lisses[f[2]]]);
    if (pose) {
      for (const v of points) pose.push([v, v[1]-PIVOT_Y, v[2]-PIVOT_Z, false]);
      for (const v of lisses) pose.push([v, v[1], v[2], true]);
    }
  }

  // Anneaux de même cardinalité, fermés par deux éventails. 2*n*r triangles.
  function volume(p, anneaux, boutA, boutB, pose) {
    const n = anneaux[0].length, r = anneaux.length, points = anneaux.flat(), faces = [];
    const a = points.push(boutA)-1, b = points.push(boutB)-1;
    for (let i=0; i<n; i++) {
      const j=(i+1)%n;
      faces.push([a,j,i], [b,(r-1)*n+i,(r-1)*n+j]);
      for (let k=0; k<r-1; k++) {
        const u=k*n+i,v=k*n+j;
        faces.push([u,v,v+n],[u,v+n,u+n]);
      }
    }
    maillage(p, points, faces, pose);
  }

  function revolution(p, profil, n, pose) {
    const anneaux = profil.map(([y,r]) => Array.from({length:n}, (_,i) => {
      const a=i*TAU/n; return [r*Math.cos(a),y,PIVOT_Z+r*Math.sin(a)];
    }));
    volume(p, anneaux, [0,profil[0][0],PIVOT_Z], [0,profil[profil.length-1][0],PIVOT_Z], pose);
  }

  function drapeau(p, loin, pose) {
    // Trapèze de 20 mm de portée, plus haut côté hampe. Coins arrondis au LOD0.
    const coins = [[.0095,-.010],[.0118,.010],[.019,.010],[.0215,-.010]];
    const contour = [];
    for (let i=0; i<4; i++) {
      const c=coins[i];
      if (loin) { contour.push(c); continue; }
      const a=mix(c,coins[(i+3)%4],.045), b=mix(c,coins[(i+1)%4],.045);
      for (let j=0; j<=3; j++) {
        const t=j/3;
        contour.push(mix(mix(a,c,t),mix(c,b,t),t));
      }
    }
    const cy=.01545, cz=0;
    // Chanfrein doux : flanc orange satiné et légère courbure de la face.
    const profil = loin ? [[-.00055,.94],[-.00025,1],[.00025,1],[.00055,.94]] :
      [[-.00055,.83],[-.00055,.96],[-.00025,1],[.00025,1],[.00055,.96],[.00055,.83]];
    const anneaux = profil.map(([x,s]) => contour.map(([y,z]) => [x,cy+(y-cy)*s,cz+(z-cz)*s]));
    volume(p, anneaux, [-.00055,cy,cz], [loin?.00055:.00059,cy,cz], pose);
  }

  function angle(temps) {
    // Une période complète de 0,5 s ; temps en secondes fourni par l'appelant.
    return Number.isFinite(temps) ? (Math.PI/12)*Math.sin(TAU*(temps%.5)/.5) : 0;
  }

  function animer(pieces, temps) {
    // Pose absolue, sans allocation ni dérive cumulative ; aucun compteur interne.
    const pose=poses.get(pieces);
    if (!pose) return pieces;
    const a=angle(temps), c=Math.cos(a), s=Math.sin(a);
    for (let i=0; i<pose.length; i++) {
      const r=pose[i], v=r[0], y=r[1], z=r[2];
      v[1]=y*c-z*s+(r[3]?0:PIVOT_Y);
      v[2]=y*s+z*c+(r[3]?0:PIVOT_Z);
    }
    return pieces;
  }

  B.poste['pit-request'] = {
    placement: { recul:[0,0], pas:.04, souplesse:0, rayon:.028, raccord:0 },
    angle, animer,
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, pose=[];
      const support=piece('support',7.375,[.048,.038,.029]);
      const mat=piece('hampe',1.125,[.18,.13,.084]);
      const fanion=piece('fanion',17,[.94,.185,.018]);
      revolution(support,loin?[[0,.0016],[.0023,.0016]]:[[0,.00135],[.0003,.00165],[.0019,.00165],[.0023,.00135]],loin?6:16);
      revolution(mat,loin?[[.002,.00065],[.0224,.00052]]:[[.002,.00052],[.00225,.00072],[.0221,.00058],[.0224,.00038]],loin?6:12,pose);
      drapeau(fanion,loin,pose);
      const pieces=[support,mat,fanion];
      if (!loin) {
        const bague=piece('bague',1.25,[.24,.17,.095]);
        revolution(bague,[[.00175,.00105],[.00205,.00124],[.00255,.00105]],12);
        pieces.push(bague);
      }
      poses.set(pieces,pose);
      return animer(pieces,o.temps);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
