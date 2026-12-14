(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'replay-speculum';
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };

  // Contours dans le plan YZ ; ordre antihoraire vu depuis le pilote (-X).
  // Chaque quart possède ses deux tangences exactes avec les côtés droits.
  function contour([x, largeur, hauteur, rayon], pas) {
    const p = [], t = [];
    for (let q = 0; q < 4; q++) {
      const sy = q < 2 ? 1 : -1, sz = q === 0 || q === 3 ? 1 : -1;
      if (pas === 1) { p.push([x, .03 + sy*hauteur/2, sz*largeur/2]); continue; }
      for (let k = 0; k < pas; k++) {
        const a = (q + k/(pas-1))*Math.PI/2;
        const s = Math.sin(a), c = Math.cos(a);
        p.push([x, .03 + sy*(hauteur/2-rayon) + rayon*s, sz*(largeur/2-rayon) + rayon*c]);
        t.push([0, c, -s]);
      }
    }
    return {p, t};
  }
  // Profil fermé, y compris le fond du logement concave. Le sens est donné
  // par le chemin du profil (pas par un centre, incorrect pour une lèvre).
  // La glace conserve ses normales optiques planes aux deux faces.
  function volume(piece, profil, pas) {
    const rings = profil.map(r => contour(r, pas));
    const n = rings[0].p.length, m = rings.length;
    const bandes = [];
    for (let k = 0; k < m-1; k++) {
      const a = rings[k], b = rings[k+1];
      bandes.push(a.p.map((p, i) => unit(cross(sub(b.p[i], p),
        pas === 1 ? sub(a.p[(i+1)%n], p) : a.t[i]))));
    }
    function normale(k, i, autre) {
      const a = bandes[k][i];
      if (pas === 1 || autre < 0 || autre >= bandes.length) return a;
      const b = bandes[autre][i];
      return dot(a,b) > .6 ? unit(add(a,b)) : a;
    }
    const face = (a,b,c,na,nb,nc) => piece.tri.push([a,b,c,na,nb,nc]);
    for (let k = 0; k < m-1; k++) {
      const a = rings[k].p, b = rings[k+1].p;
      for (let i = 0; i < n; i++) {
        const j = (i+1)%n;
        if (pas === 1) {
          const u = unit(cross(sub(b[i],a[i]),sub(b[j],a[i])));
          const v = unit(cross(sub(b[j],a[i]),sub(a[j],a[i])));
          face(a[i],b[i],b[j],u,u,u); face(a[i],b[j],a[j],v,v,v);
        } else {
          const ai = normale(k,i,k-1), aj = normale(k,j,k-1);
          const bi = normale(k,i,k+1), bj = normale(k,j,k+1);
          face(a[i],b[i],b[j],ai,bi,bj); face(a[i],b[j],a[j],ai,bj,aj);
        }
      }
    }
    const a = rings[0].p, b = rings[m-1].p, avant = [-1,0,0], arriere = [1,0,0];
    for (let i = 1; i < n-1; i++) {
      face(a[0],a[i],a[i+1],avant,avant,avant);
      face(b[0],b[i+1],b[i],arriere,arriere,arriere);
    }
  }

  B.poste[NOM] = {
    // Pièce embarquée : origine au bas du cadre, montage par l'intégrateur.
    placement: { recul:[0,0], pas:.2, souplesse:0, rayon:.105, raccord:0 },
    creer(options) {
      const loin = options && options.niveau === 1;
      const pieces = [];
      function piece(nom, mat, couleur, profil, pas) {
        const p = { nom:'poste-'+NOM+'-'+nom, tri:[], mat, couleur, groupe:NOM };
        volume(p, profil, pas); pieces.push(p);
      }
      // Coque noire injectée, gorge de la glace, rayon de lèvre et dos aminci.
      piece('cadre', 7.375, [.018,.019,.021], loin ? [
        [-.0035,.2,.06,.008],[.012,.188,.048,.006]
      ] : [
        [.0021,.1885,.0485,.0045],[-.0036,.190,.050,.0055],
        [-.0045,.195,.055,.0065],[-.001,.2,.06,.008],
        [.0075,.199,.059,.008], [.012,.188,.048,.006]
      ], loin ? 2 : 5);
      // Matériau poli autorisé. Aucun motif peint ni courbure sur le miroir :
      // le reflet réel dépend du renderer FERRO et de son environnement.
      piece('miroir', 1.25, [.78,.79,.80], loin ? [
        [-.004,.188,.048,0],[-.0035,.188,.048,0]
      ] : [
        [-.0031,.1886,.0486,.005],[-.00275,.189,.049,.0052],
        [.002,.188,.048,.0047]
      ], loin ? 1 : 5);
      // Patin adhésif central, côté pare-brise, caché derrière la coque.
      // Omission à distance : ni silhouette ni face optique modifiées.
      if (!loin) piece('adhesif', 7.25, [.018,.019,.020], [
        [.012,.038,.024,.004],[.014,.038,.024,.004]
      ], 3);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
