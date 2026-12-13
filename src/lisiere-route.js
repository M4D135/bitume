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
    for (const essence of ['chene', 'hetre', 'erable']) GRAINES.forEach((graine, v) => (v ? [1, 2] : [0, 1, 2]).forEach(niveau => {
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
  // Emprises à 2 m près : la grille de 16 m des bosquets fermait toute la bande qui longe la glissière.
  const PAS_CASE = 2, MATIERES = new Set([9, 12, 13, 22, 23]);
  function emprises(lots, terrain) {
    const cases = new Set(), cle = (i, j) => (i + 1048576) * 2097152 + j + 1048576;
    const masquer = (x0, z0, x1, z1) => {
      for (let i = Math.floor(x0 / PAS_CASE); i <= Math.floor(x1 / PAS_CASE); i++)
        for (let j = Math.floor(z0 / PAS_CASE); j <= Math.floor(z1 / PAS_CASE); j++) cases.add(cle(i, j));
    };
    for (const l of lots) for (const o of l.objets) {
      if (o.trianglesMasque) {
        for (const t of o.trianglesMasque) masquer(Math.min(t[0][0], t[1][0], t[2][0]), Math.min(t[0][2], t[1][2], t[2][2]), Math.max(t[0][0], t[1][0], t[2][0]), Math.max(t[0][2], t[1][2], t[2][2]));
        continue;
      }
      if (o.partieArbre && o.collision !== 'tronc') continue;
      if (!o.collision && !o.solidePhysX && !o.masqueHerbier && !MATIERES.has(Math.floor(o.mat || 0))) continue;
      const s = o.s || [1, 1, 1], r = o.r || [0, 0, 0], co = Math.abs(Math.cos(r[1] || 0)), si = Math.abs(Math.sin(r[1] || 0));
      const penche = Math.abs(r[0] || 0) + Math.abs(r[2] || 0) > .3, d = Math.hypot(s[0], s[1], s[2]) / 2;
      const ex = penche ? d : (s[0] * co + s[2] * si) / 2, ez = penche ? d : (s[0] * si + s[2] * co) / 2;
      masquer(o.p[0] - ex, o.p[2] - ez, o.p[0] + ex, o.p[2] + ez);
    }
    for (const n of terrain.liste) {
      if (n.surfaceType !== 'eau' || (Number.isFinite(terrain.niveauEau) && n !== terrain.lagon?.eau)) continue;
      const V = n.sommets, I = n.indices;
      for (let k = 0; k < I.length; k += 3) {
        const a = I[k] * 13, b = I[k + 1] * 13, d = I[k + 2] * 13;
        masquer(Math.min(V[a], V[b], V[d]), Math.min(V[a + 2], V[b + 2], V[d + 2]), Math.max(V[a], V[b], V[d]), Math.max(V[a + 2], V[b + 2], V[d + 2]));
      }
    }
    return (x, z, r) => {
      for (let i = Math.floor((x - r) / PAS_CASE); i <= Math.floor((x + r) / PAS_CASE); i++)
        for (let j = Math.floor((z - r) / PAS_CASE); j <= Math.floor((z + r) / PAS_CASE); j++) if (cases.has(cle(i, j))) return true;
      return false;
    };
  }
  // Rend des lots prêts pour decor.lots ; vide hors des thèmes boisés ou sans les modules de la maquette.
  function construire(c, terrain, lots, interroger, limites, saison, qualite) {
    const L = B.poste && B.poste.lisiere, theme = THEMES[c.theme];
    if (!L || !theme || !theme[saison ? saison.id : 'ete'] || !limites || !(DENSITES[qualite] > 0) || !preparer()) return [];
    const points = [], saut = Math.max(1, Math.round(2 / c.pas));
    for (let i = 0; i < c.n; i += saut) points.push([c.x[i], c.y[i], c.z[i]]);
    const occupe = emprises(lots, terrain), q = {}, refus = construire.refus = { emprise: 0, eau: 0, limite: 0 };
    const interdits = (x, z, r) => {
      if (occupe(x, z, 1.6)) { refus.emprise++; return true; }
      if (Number.isFinite(terrain.niveauEau) && terrain.sol(x, z) < terrain.niveauEau + 1) { refus.eau++; return true; }
      const p = interroger.dansRayon(x, z, 70, q);
      if (p.i < 0) return false;
      // Derrière le mur ou la glissière, sur le bras de piste le plus proche comme sur celui d'en face.
      const a = c.cap[p.i], d = -(x - c.x[p.i]) * Math.sin(a) + (z - c.z[p.i]) * Math.cos(a);
      const trop = Math.abs(d) < (d < 0 ? limites.G : limites.D)[p.i] + MARGE || !!B.circuit.dansCouvert?.(c, p.i * c.pas, 24);
      if (trop) refus.limite++;
      return trop;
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
      const lot = { objets: [], loin: [], centre: [0, 0, 0], rayon: 0, portee: 900, bascule: 55, arbres: true, hauteurArbres: 16, lodBlend: true, lodReferenceFov: 60, lodReferenceHeight: 1080 };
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
  // Pièces d'un arbre pour une scène posée à la main (accueil) ; niveau 0 : le plus détaillé, une seule graine.
  const pieces = (essence, variante, niveau) => preparer() ? formes.get(essence + (niveau ? variante % GRAINES.length : 0) + niveau) || null : null;
  B.lisiereRoute = { construire, preparer, pieces };
})(globalThis.BITUME = globalThis.BITUME || {});
