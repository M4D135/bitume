/* BITUME — glissière à trois lames des maquettes, en modules de 8 m pour la course.
 * Le module remplace seulement le dessin : la boîte de collision de la lisse historique reste la même.
 * Repère local : x le long de la piste, y vers le haut, z vers le talus du côté demandé ; pied en y = 0. */
(function (B) {
  'use strict';
  if (!B.poste || !B.poste.glissiere || !globalThis.FRender || typeof FRender.forme !== 'function') return;
  const LONGUEUR = 8, modules = {};
  function module(cote, niveau) {
    const parts = new Map();
    const pieces = B.poste.glissiere.creer({ points: [[-LONGUEUR / 2, 0, 0], [LONGUEUR / 2, 0, 0]], cote, niveau, graine: 11, bouts: false });
    for (const p of pieces) {
      const role = p.mat === .25 && p.couleur[0] > .25 ? 'lames' : 'poteaux';
      if (!parts.has(role)) parts.set(role, []);
      parts.get(role).push(...p.tri);
    }
    const sortie = {};
    for (const [role, tri] of parts) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const t of tri) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], t[i][k]); max[k] = Math.max(max[k], t[i][k]); }
      // Les bouts des lames dépassent des repères de 8 m : la longueur affichée reste celle du module.
      const centre = min.map((v, k) => (v + max[k]) / 2), taille = min.map((v, k) => Math.max(.001, max[k] - v));
      const nom = 'bitume-glissiere-' + role + (cote < 0 ? '-g' : '-d') + niveau;
      FRender.forme(nom, tri.map(t => t.map((v, j) => j < 3
        ? v.map((x, k) => Math.max(-.5, Math.min(.5, (x - centre[k]) / taille[k])))
        : (n => { const l = Math.hypot(...n) || 1; return n.map(x => x / l); })(v.map((x, k) => x * taille[k])))));
      sortie[role] = { nom, centre, taille, triangles: tri.length };
    }
    return sortie;
  }
  for (const cote of [-1, 1]) for (const niveau of [0, 1, 2]) modules[cote + '|' + niveau] = module(cote, niveau);
  /* Objets d'un module posé entre deux pieds : pied milieu, axes unitaires, longueur réelle, rotation. */
  function poser(role, cote, niveau, milieu, ax, ay, az, long, rot) {
    const m = modules[cote + '|' + niveau][role];
    if (!m) return null;
    const c = m.centre, k = long / LONGUEUR;
    return { shape: m.nom, r: rot, s: [m.taille[0] * k + (role === 'lames' ? .02 : 0), m.taille[1], m.taille[2]],
      p: milieu.map((v, i) => v + ax[i] * c[0] * k + ay[i] * c[1] + az[i] * c[2]) };
  }
  B.bordPiste = { LONGUEUR, modules, poser };
})(globalThis.BITUME = globalThis.BITUME || {});
