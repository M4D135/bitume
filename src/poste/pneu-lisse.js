(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const NOM = 'pneu-lisse';
  const PALETTE = {
    bande: [16, [.021, .020, .019]],
    flanc: [17, [.016, .015, .014]],
    talon: [17, [.019, .018, .017]],
    interieur: [7.25, [.009, .009, .008]],
    gomme: [7.25, [.19, .181, .164]],
    gommeClaire: [7.25, [.34, .322, .296]],
    gommeFoncee: [7.25, [.072, .068, .061]]
  };
  // Profil axial (z, rayon) fermé, de l'épaule gauche vers la droite.
  // L'axe de rotation est z, le centre y=.20 : pneu nu, posé au sol.
  const PROCHE = [
    [-.105,.198],[-.050,.2],[0,.2],[.050,.2],[.105,.198],
    [.127,.193],[.142,.183],[.15,.166],[.137,.144],[.135,.128],
    [.126,.120],[-.126,.120],[-.135,.128],[-.137,.144],[-.15,.166],
    [-.142,.183],[-.127,.193]
  ];
  const LOIN = [[-.105,.2],[.105,.2],[.135,.19],[.15,.166],
    [.126,.120],[-.126,.120],[-.15,.166],[-.135,.19]];
  const MAT_PROCHE = ['bande','bande','bande','bande','bande','flanc','flanc',
    'flanc','flanc','talon','interieur','talon','flanc','flanc','flanc','flanc','bande'];
  const MAT_LOIN = ['bande','bande','flanc','flanc','interieur','flanc','flanc','bande'];

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function unit(v) {
    const l = Math.hypot(...v);
    return v.map(x => x / l);
  }
  const melange = (v, w) => v[0].map((_, k) => w[0]*v[0][k] + w[1]*v[1][k] + w[2]*v[2][k]);

  B.poste[NOM] = {
    placement: { recul: [0, .35], pas: .5, souplesse: 0, rayon: .25, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, n = loin ? 16 : 64;
      const profil = loin ? LOIN : PROCHE, m = profil.length;
      const matieres = loin ? MAT_LOIN : MAT_PROCHE;
      const r = alea(graineEntiere(o.graine));
      const pieces = [], parNom = Object.create(null);
      function piece(nom) {
        if (!parNom[nom]) {
          const [mat, couleur] = PALETTE[nom];
          pieces.push(parNom[nom] = { nom: 'poste-' + NOM + '-' + nom,
            tri: [], mat, couleur: couleur.slice(), groupe: NOM });
        }
        return parNom[nom];
      }
      // Normales analytiques : bissectrice des tangentes unitaires du profil.
      // Une seule grille partagée garantit les mêmes normales aux joints de matières.
      const np = profil.map(([z, rad], j) => {
        const a = profil[(j + m - 1) % m], b = profil[(j + 1) % m];
        const u = unit([z-a[0], rad-a[1]]), v = unit([b[0]-z, b[1]-rad]);
        return unit([u[0]+v[0], -u[1]-v[1]]);
      });
      const grille = Array.from({length: n}, (_, i) => {
        const a = i * TAU / n, c = Math.cos(a), s = Math.sin(a);
        return profil.map(([z, rad], j) => ({
          p: [rad*c, .2+rad*s, z], n: [np[j][0]*c, np[j][0]*s, np[j][1]]
        }));
      });
      function triangle(nom, a, b, c) {
        piece(nom).tri.push([a.p,b.p,c.p,a.n,b.n,c.n]);
      }
      // Usure : petits transferts de gomme intégrés au maillage, pas de décalcomanie,
      // pas de surépaisseur ni de z-fighting. Une face devient sept ou neuf faces coplanaires.
      // Chaque quadrant reçoit son lot de traces, avec une sélection sans remise.
      const traces = new Map(), bandes = loin ? 1 : 4;
      for (let q = 0; q < 4; q++) {
        const choix = [];
        for (let i = q*n/4; i < (q+1)*n/4; i++) {
          for (let j = 0; j < bandes; j++) for (let f = 0; f < 2; f++) choix.push((i*m+j)*2+f);
        }
        for (let k = 0; k < (loin ? 1 : 8); k++) {
          const t = Math.floor(r()*choix.length), cle = choix[t];
          choix[t] = choix[choix.length-1]; choix.pop();
          traces.set(cle, { teinte: r(), debut: r(), fin: r(), centre: r(), largeur: r(), ecrase: !loin && k < 4 });
        }
      }
      function face(nom, a, b, c, cle) {
        const t = traces.get(cle);
        if (!t) { triangle(nom,a,b,c); return; }
        const p = [a,b,c], coords = p.map(v => v.p), normales = p.map(v => v.n);
        const debut = .66 + .26*t.debut, fin = .06 + .24*t.fin;
        const centre = .25 + .50*t.centre, largeur = (loin ? .014 : .035) + (loin ? .024 : .105)*t.largeur;
        const poids = (u, v) => [u,(1-u)*(1-v),(1-u)*v];
        const w = [poids(debut,centre),poids(fin,centre-largeur),poids(fin,centre+largeur)];
        const pts = w.map(x => ({p:melange(coords,x), n:unit(melange(normales,x))}));
        const gomme = t.teinte < .28 ? 'gommeClaire' : t.teinte < .76 ? 'gomme' : 'gommeFoncee';
        if (t.ecrase) {
          // Transfert tronqué, légèrement oblique : deux bords au lieu d'une pointe.
          const q = poids(debut-.055,centre+largeur*.48);
          const s = {p:melange(coords,q), n:unit(melange(normales,q))};
          const [u,v,w] = pts;
          triangle(nom,a,b,v); triangle(nom,a,v,u);
          triangle(nom,b,c,w); triangle(nom,b,w,v);
          triangle(nom,c,a,s); triangle(nom,c,s,w);
          triangle(nom,a,u,s);
          triangle(gomme,s,u,v); triangle(gomme,s,v,w);
          return;
        }
        for (let i = 0; i < 3; i++) {
          const j = (i+1)%3;
          triangle(nom,p[i],p[j],pts[j]);
          triangle(nom,p[i],pts[j],pts[i]);
        }
        triangle(gomme,pts[0],pts[1],pts[2]);
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const suivant = (i+1)%n, k = (j+1)%m;
        const a = grille[i][j], b = grille[suivant][j], c = grille[suivant][k], d = grille[i][k];
        const cle = (i*m+j)*2;
        face(matieres[j],a,b,c,cle);
        // Rotation cyclique : la pointe de la trace suit toujours le roulement.
        face(matieres[j],c,d,a,cle+1);
      }
      // Un pneumatique inerte ne change ni de couleur ni de forme selon la saison.
      // Budgets fixes : 64*17*2+16*6+16*8=2400 ; 16*8*2+4*6=280.
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
