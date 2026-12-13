/* BITUME — la forêt serre la route (maquettes FerroView 01 et 05). Les arbres de src/poste/arbres.js sont plantés
   par src/poste/lisiere.js juste derrière les limites de piste : aucun tronc n'est atteignable par une voiture,
   aucun solide n'est donc ajouté. Lots de 40 m de piste, deux niveaux de détail, instances partagées. */
(function (B) {
  'use strict';
  const PIECES = ['tronc', 'or', 'orange', 'olive'], GRAINES = [3, 11], MARGE = 1.6, RAYON = 9;
  const THEMES = { foret: { automne: 1, ete: 1, printemps: 1 } };
  const DENSITES = { low: .30, medium: .55, high: .85, ultra: 1 };
  const formes = new Map();
  let FORMES_PRETES = false;
  function preparer() {
    if (FORMES_PRETES) return true;
    const R = globalThis.FRender, A = B.poste && B.poste.arbres;
    if (!R || !A) return false;
    for (const essence of ['chene', 'hetre', 'erable']) GRAINES.forEach((graine, v) => [1, 2].forEach(niveau => {
      const pieces = [];
      for (const p of A.creer({ essence, graine, niveau })) {
        if (!p.tri.length) continue;
        const nom = 'lisiere-' + essence + '-' + v + '-' + niveau + '-' + p.nom.split('-').pop();
        R.forme(nom, p.tri);
        pieces.push({ shape: nom, mat: p.mat, couleur: p.couleur, bois: /tronc/.test(p.nom) });
      }
      formes.set(essence + v + niveau, pieces);
    }));
    return FORMES_PRETES = true;
  }
  // Rend des lots prêts pour decor.lots ; vide hors des thèmes boisés ou sans les modules de la maquette.
  function construire(c, terrain, lots, interroger, limites, saison, qualite) {
    const L = B.poste && B.poste.lisiere, theme = THEMES[c.theme];
    if (!L || !theme || !theme[saison ? saison.id : 'ete'] || !limites || !(DENSITES[qualite] > 0) || !preparer()) return [];
    const points = [], saut = Math.max(1, Math.round(2 / c.pas));
    for (let i = 0; i < c.n; i += saut) points.push([c.x[i], c.y[i], c.z[i]]);
    const occupe = B.bosquets.zonesProtegees(lots, terrain), q = {};
    const interdits = (x, z, r) => {
      if (occupe(x, z, Math.max(2, r || 0))) return true;
      if (Number.isFinite(terrain.niveauEau) && terrain.sol(x, z) < terrain.niveauEau + 1) return true;
      const p = interroger.dansRayon(x, z, 70, q);
      if (p.i < 0) return false;
      // Derrière le mur ou la glissière, sur le bras de piste le plus proche comme sur celui d'en face.
      const a = c.cap[p.i], d = -(x - c.x[p.i]) * Math.sin(a) + (z - c.z[p.i]) * Math.cos(a);
      return Math.abs(d) < (d < 0 ? limites.G : limites.D)[p.i] + MARGE || !!B.circuit.dansCouvert?.(c, p.i * c.pas, 24);
    };
    const arbres = L.planter({ points, largeur: c.largeur, ferme: !c.ouvert, graine: c.graine, densite: DENSITES[qualite], interdits, sol: terrain.solRendu || terrain.sol });
    const cases = new Map();
    for (const a of arbres) {
      const cle = Math.floor(a.x / 40) + ',' + Math.floor(a.z / 40);
      let l = cases.get(cle);
      if (!l) cases.set(cle, l = []);
      l.push(a);
    }
    const sortie = [];
    for (const groupe of cases.values()) {
      const lot = { objets: [], loin: [], centre: [0, 0, 0], rayon: 0, portee: 900, bascule: 55, vegetation: true, lodBlend: true, lodReferenceFov: 60, lodReferenceHeight: 1080 };
      for (const a of groupe) { lot.centre[0] += a.x / groupe.length; lot.centre[1] += (a.y + 8) / groupe.length; lot.centre[2] += a.z / groupe.length; }
      for (const a of groupe) {
        const v = (a.graine >>> 0) % GRAINES.length, k = a.echelle, nuance = .78 + .44 * (((a.graine >>> 8) & 255) / 255);
        [1, 2].forEach(niveau => {
          for (const f of formes.get(a.essence + v + niveau) || []) {
            let color = f.couleur.map(t => t * nuance);
            if (!f.bois && saison && saison.id !== 'automne') color = B.saisons.teinte(saison, 'feuillage-caduque', [.10 * nuance, .19 * nuance, .05 * nuance], a.x, a.z);
            (niveau === 1 ? lot.objets : lot.loin).push({ shape: f.shape, p: [a.x, a.y - .12, a.z], r: [0, a.cap, 0], s: [k, k, k], color, mat: f.mat, partieArbre: f.bois ? 'bois' : 'feuillage', boisArbre: f.bois });
          }
        });
        lot.rayon = Math.max(lot.rayon, Math.hypot(a.x - lot.centre[0], a.z - lot.centre[2]) + RAYON * k + 4);
      }
      sortie.push(lot);
    }
    construire.dernier = { arbres: arbres.length, lots: sortie.length };
    return sortie;
  }
  // Le moteur fige la liste des formes à son ouverture, et le décor peut naître ailleurs : enregistrer au chargement.
  preparer();
  B.lisiereRoute = { construire, preparer };
})(globalThis.BITUME = globalThis.BITUME || {});
