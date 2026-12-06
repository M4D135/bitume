// Mission spark-dessous-v9-2026-12-06, étape 3 : parcourir les deux rives de tous les circuits
// du catalogue et relever toute plage où le pied de la jupe (arête extérieure basse de l'accotement)
// flotte à plus de 0,30 m au-dessus du terrain réellement rendu (terrain.solRendu) sans soutènement.
// Hors ponts, couverts, sauts, croisement du Grand Huit (voie basse comprise) et ranges où le décor
// coupe l'accotement. Été, qualité high, organique ; la neige monterait les jupes d'environ 0,5 m.
//
//   node scan-jupes.mjs [fichier-sortant.json]
//
// Le pied de jupe est recalculé comme src/decor.js (emettreRangee, bande « jupe ») :
// ext = limite + 4, pied à 2,6 m sous le bord extérieur de l'herbe, d = ±(ext + 4).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'marseille', 'larche-vinadio',
  'circuit-raccords', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords', 'virages',
  'lieux', 'decor', 'obstacles', 'solides-physx'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;
const { catalogueJeu, creerCircuitCatalogue } =
  await import('../../../../../tools/qualification/circuit-catalogue.mjs');

const SEUIL = 0.30;
const largeurBord = 1.2;
const rapport = { seuil: SEUIL, saisons: 'ete', qualite: 'high', circuits: [] };

function zonesExclues(c) {
  const zones = [];
  const ajout = (debut, fin, motif, cote) => zones.push({ debut, fin, motif, cote });
  for (const p of c.ponts || []) ajout(p.debut - 6, p.fin + 6, 'pont');
  for (const p of c.couverts || []) ajout(p.debut - 6, p.fin + 6, 'couvert');
  for (const p of c.sauts || []) ajout(p.debut - 20, p.fin + 20, 'saut');
  if (c.croisement) {
    ajout(c.croisement.haut - 80, c.croisement.haut + 80, 'saut-croisement-haut');
    ajout(c.croisement.bas - 80, c.croisement.bas + 80, 'voie-basse');
  }
  if (c.stands?.detachee) ajout(c.stands.debut - 130, c.stands.fin + 130, 'stands-detaches', c.stands.cote);
  return zones;
}

function dansExclusion(zones, s, cote) {
  for (const z of zones) {
    if (z.cote !== undefined && z.cote !== cote) continue;
    if (s >= z.debut && s <= z.fin) return z.motif;
  }
  return null;
}

// Pied de jupe, formules de src/decor.js (emettreRangee, branche finale « jupe »), été.
function piedJupe(c, lim, i, cote) {
  const bord = cote < 0 ? -1 : 1;
  const limite = cote < 0 ? lim.G[i] : lim.D[i];
  const ext = limite + 4;
  const w = c.largeur / 2;
  const tanDevers = Math.tan(c.devers[i]);
  const yBord = c.y[i] - bord * w * tanDevers;
  const fortExt = bord > 0 && Math.abs(c.devers[i]) > .12 && (-bord * tanDevers) > 0;
  let yHaut;
  if (fortExt) {
    const penteExt = -bord * tanDevers;
    const dBordBank = Math.min(.85, largeurBord * penteExt * .75);
    const dHerbeBank = Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2)));
    yHaut = yBord - .015 + dBordBank + dHerbeBank;
  } else yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d];
}

function plusProcheAxe(c, x, z) {
  let best = Infinity;
  for (let i = 0; i < c.n; i++) {
    const d = Math.hypot(c.x[i] - x, c.z[i] - z);
    if (d < best) best = d;
  }
  return best;
}

for (const def of catalogueJeu) {
  const t0 = Date.now();
  const c = creerCircuitCatalogue(B, def);
  const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
  const lim = B.decor.limites(c);
  // Vérité du sol = la surface réellement rendue (triangles émis), comme l'exige la
  // mission (terrain.solRendu). Pour marseille, decor.sol est la hauteur analytique,
  // pas la surface des tuiles dessinées (jusqu'à 10 m plus haute près de la chaussée).
  const casesSol = new Map(), MAILLE_SOL = 32;
  const ptSommet = (v, i) => Array.from(v.subarray(13 * i, 13 * i + 3));
  for (const n of decor.nappes) {
    if (n.surfaceType !== 'terrain') continue;
    for (let k = 0; k < n.indices.length; k += 3) {
      const t = [ptSommet(n.sommets, n.indices[k]), ptSommet(n.sommets, n.indices[k + 1]), ptSommet(n.sommets, n.indices[k + 2])];
      const minX = Math.floor(Math.min(...t.map(p => p[0])) / MAILLE_SOL), maxX = Math.floor(Math.max(...t.map(p => p[0])) / MAILLE_SOL);
      const minZ = Math.floor(Math.min(...t.map(p => p[2])) / MAILLE_SOL), maxZ = Math.floor(Math.max(...t.map(p => p[2])) / MAILLE_SOL);
      for (let i = minX; i <= maxX; i++) for (let j = minZ; j <= maxZ; j++) {
        const cle = i + ',' + j, liste = casesSol.get(cle) || []; if (!casesSol.has(cle)) casesSol.set(cle, liste); liste.push(t);
      }
    }
  }
  const solRendu = (x, z) => {
    let h = -Infinity;
    for (const [a, b, cc] of casesSol.get(Math.floor(x / MAILLE_SOL) + ',' + Math.floor(z / MAILLE_SOL)) || []) {
      const det = (b[2] - cc[2]) * (a[0] - cc[0]) + (cc[0] - b[0]) * (a[2] - cc[2]);
      if (Math.abs(det) < 1e-10) continue;
      const u = ((b[2] - cc[2]) * (x - cc[0]) + (cc[0] - b[0]) * (z - cc[2])) / det;
      const v = ((cc[2] - a[2]) * (x - cc[0]) + (a[0] - cc[0]) * (z - cc[2])) / det, w = 1 - u - v;
      if (Math.min(u, v, w) >= -1e-6) h = Math.max(h, u * a[1] + v * b[1] + w * cc[1]);
    }
    return h;
  };
  const zones = zonesExclues(c);
  const coupeAccotement = (B.cimesDecor || B.larcheDecor || B.marseilleDecor)
    ? (B.cimesDecor?.couperAccotement || B.larcheDecor?.couperAccotement || B.marseilleDecor?.couperAccotement) : null;
  const decoupe = s => {
    if (B.cimesDecor?.couperAccotement && c.id === 'route-des-cimes') return B.cimesDecor.couperAccotement(c, s, 'jupe');
    if (B.larcheDecor?.couperAccotement && c.id === 'larche') return B.larcheDecor.couperAccotement(c, s, 'jupe');
    if (B.marseilleDecor?.couperAccotement && c.id === 'marseille') return B.marseilleDecor.couperAccotement(c, s, 'jupe');
    return false;
  };

  // Soutènements construits : depuis la généralisation, tous les circuits peuvent en produire.
  const plages = [];
  for (const n of decor.nappes) if (n.surfaceType === 'soutenement')
    for (const p of n.plagesSoutenement) plages.push({ debut: p.debut, fin: p.fin, cote: p.cote });
  const surChemin = c.rallye && B.rallye?.emprise(c);

  const entree = { id: def.id, nom: def.nom, longueur: c.longueur, ouvert: !!c.ouvert, ranges: [], sansTerrain: 0, secondes: (Date.now() - t0) / 1000 };
  const n = c.ouvert ? c.n : c.n;
  for (const cote of [-1, 1]) {
    let courant = null;
    const borner = s => c.ouvert ? Math.max(0, Math.min(c.n - 1, s)) : ((s % c.n) + c.n) % c.n;
    for (let j = 0; j < n; j++) {
      const i = j;
      const s = i * c.pas;
      // decor.js émet la rangée du segment [s-pas, s] seulement si l'accotement n'est pas coupé
      // au MILIEU du segment (ligne 677) : le test porte donc sur s - pas/2, comme la collecte des rives.
      const raison = dansExclusion(zones, s, cote) || (decoupe(s - c.pas / 2) ? 'accotement-coupe' : null);
      const p = piedJupe(c, lim, i, cote);
      const sol = solRendu(p[0], p[2]);
      const flotte = Number.isFinite(sol) && p[1] - sol > SEUIL;
      if (!Number.isFinite(sol)) entree.sansTerrain++;
      if (raison || !flotte) {
        if (courant) { entree.ranges.push(courant); courant = null; }
        continue;
      }
      if (!courant || courant.cote !== cote || courant.finProchain < s - 1e-6) {
        if (courant) entree.ranges.push(courant);
        courant = { cote, debut: s, fin: s, max: p[1] - sol, somme: p[1] - sol, nb: 1, motifs: new Set() };
      }
      courant.fin = s;
      courant.max = Math.max(courant.max, p[1] - sol);
      courant.somme += p[1] - sol;
      courant.nb++;
      courant.finProchain = s + c.pas;
      courant.motifs.add(raison || 'vide');
    }
    if (courant) entree.ranges.push(courant);
  }
  // Couverture réelle des soutènements : les plages sont émises par sous-segment de grille
  // (2 à 4 m), il faut donc l'UNION des plages du même côté, pas une plage unique.
  // Pour chaque sommet flottant s, le pied est fermé si une plage du côté atteint s.
  const ouvrages = [...(c.couverts || []), ...(c.ponts || []), ...(c.sauts || [])];
  const raisonRive = (s, cote) => {
    if (decoupe(s - c.pas / 2)) return 'accotement-coupe';
    for (const o of ouvrages) if (s >= o.debut - c.pas && s <= o.fin + c.pas) return 'ouvrage';
    for (const s3 of [s - c.pas, s - c.pas / 2, s]) {
      const k = ((Math.round(s3 / c.pas) % c.n) + c.n) % c.n;
      const pp = piedJupe(c, lim, k, cote);
      if (plusProcheAxe(c, pp[0], pp[2]) < c.largeur / 2 + 3.2) return 'autre-branche';
      if (surChemin && surChemin(pp[0], pp[2], 1)) return 'chemin';
    }
    return 'inconnu';
  };
  for (const r of entree.ranges) {
    r.moyen = +(r.somme / r.nb).toFixed(2);
    r.max = +r.max.toFixed(2);
    r.longueur = +(r.fin - r.debut).toFixed(1);
    const non = [];
    for (let s = r.debut; s <= r.fin + 1e-9; s += c.pas) {
      const couvert = plages.some(pl => pl.cote === r.cote && pl.debut <= s + 1e-6 && pl.fin >= s - 1e-6);
      if (!couvert) non.push({ s: +s.toFixed(1), raison: raisonRive(s, r.cote) });
    }
    r.couvert = non.length === 0;
    r.nonCouvert = non.length ? { debut: non[0].s, fin: non[non.length - 1].s, longueurs: non.length * c.pas } : null;
    if (non.length) {
      const parRaison = {};
      for (const n of non) parRaison[n.raison] = (parRaison[n.raison] || 0) + 1;
      r.raisons = parRaison;
    }
    delete r.motifs; delete r.finProchain; delete r.somme; delete r.nb;
  }
  entree.ranges.sort((a, b) => b.max - a.max);
  rapport.circuits.push(entree);
  console.log(`${def.id} : ${entree.ranges.length} plages flottantes > ${SEUIL} m, ${entree.sansTerrain} points sans terrain, ${entree.secondes.toFixed(1)} s`);
  for (const r of entree.ranges.slice(0, 10)) {
    console.log(`   cote ${r.cote > 0 ? 'D' : 'G'} s=${r.debut.toFixed(0)}..${r.fin.toFixed(0)} (${r.longueur} m) max ${r.max} m moyen ${r.moyen} m` +
      ` couvert=${r.couvert ? 'OUI' : 'NON'}` +
      (r.nonCouvert ? ` non-couvertes s=${r.nonCouvert.debut.toFixed(0)}..${r.nonCouvert.fin.toFixed(0)} (${r.nonCouvert.longueurs} m) ${JSON.stringify(r.raisons)}` : ''));
  }
}

const sortie = process.argv[2] || new URL('../scan-jupes.json', import.meta.url).pathname;
writeFileSync(sortie, JSON.stringify(rapport, null, 1));
console.log('écrit :', sortie);