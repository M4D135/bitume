// Placement de lisière : contrôle indépendant, sans renderer ni grille du module.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const require = createRequire(import.meta.url);
const aleaInitial = Math.random;
Math.random = () => { throw new Error('La lisière ne doit pas appeler Math.random'); };

const EPS = 1e-6;
let controles = 0;
const verifier = (nom, fn) => { fn(); controles++; console.log('ok ' + nom); };
const moyenne = valeurs => valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
const variance = valeurs => {
  const m = moyenne(valeurs);
  return moyenne(valeurs.map(v => (v - m) ** 2));
};
const droite = longueur => Array.from({ length: longueur / 2 + 1 }, (_, i) => [i * 2, 0, 0]);

function mesurerTrace(points, ferme = false) {
  const segments = [];
  let longueur = 0;
  for (let i = 0; i < points.length - 1 + Number(ferme); i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const norme2 = dx * dx + dz * dz;
    const taille = Math.hypot(dx, dy, dz);
    if (norme2 > 0) segments.push({ a, dx, dy, dz, norme2, taille, debut: longueur });
    longueur += taille;
  }
  return { segments, longueur };
}

// Balayage exhaustif de tous les segments, volontairement sans accélération spatiale.
function projeter(arbre, trace) {
  let distance2 = Infinity, abscisse = 0, altitude = 0;
  for (const seg of trace.segments) {
    const t = Math.max(0, Math.min(1,
      ((arbre.x - seg.a[0]) * seg.dx + (arbre.z - seg.a[2]) * seg.dz) / seg.norme2));
    const dx = arbre.x - seg.a[0] - t * seg.dx;
    const dz = arbre.z - seg.a[2] - t * seg.dz;
    const d2 = dx * dx + dz * dz;
    if (d2 < distance2) {
      distance2 = d2;
      abscisse = seg.debut + t * seg.taille;
      altitude = seg.a[1] + t * seg.dy;
    }
  }
  return { bord: Math.sqrt(distance2), abscisse, altitude };
}

function verifierTrace(arbres, points, largeur, ferme = false, terrain = null) {
  const trace = mesurerTrace(points, ferme);
  const bornes = [[5.5, 9], [9, 18], [18, 30], [30, 45]];
  for (const a of arbres) {
    for (const nom of ['x', 'y', 'z', 'graine', 'echelle', 'cap', 'rang', 'distance']) {
      assert(Number.isFinite(a[nom]), nom + ' doit être fini');
    }
    assert(Number.isInteger(a.graine), 'graine entière par arbre');
    assert(a.echelle >= .75 && a.echelle <= 1.3, 'échelle .75..1.3');
    assert(Number.isInteger(a.rang) && a.rang >= 0 && a.rang < 4, 'rang 0..3');
    const p = projeter(a, trace), bord = p.bord - largeur / 2;
    assert(bord >= 5.5 - EPS, 'tronc trop proche d’un segment : ' + bord);
    assert(bord <= 45 + EPS, 'tronc au-delà de la lisière : ' + bord);
    assert(bord >= bornes[a.rang][0] - EPS && bord <= bornes[a.rang][1] + EPS,
      'rang mesuré depuis le bord réellement le plus proche');
    assert(Math.abs(a.distance - p.abscisse) < EPS,
      'distance doit suivre la projection la plus proche sur tout le tracé');
    assert(a.distance >= 0 && a.distance <= trace.longueur + EPS, 'abscisse bornée');
    const altitude = terrain ? terrain(a.x, a.z) : p.altitude;
    assert(Math.abs(a.y - altitude) < EPS, 'altitude du sol ou de la piste interpolée');
  }
}

function voisins(arbres) {
  const distances2 = new Float64Array(arbres.length).fill(Infinity);
  const indices = new Int32Array(arbres.length).fill(-1);
  for (let i = 0; i < arbres.length; i++) {
    for (let j = i + 1; j < arbres.length; j++) {
      const d2 = (arbres[i].x - arbres[j].x) ** 2 + (arbres[i].z - arbres[j].z) ** 2;
      if (d2 < distances2[i]) { distances2[i] = d2; indices[i] = j; }
      if (d2 < distances2[j]) { distances2[j] = d2; indices[j] = i; }
    }
  }
  return { distances: Array.from(distances2, Math.sqrt), indices };
}

try {
  require('../src/poste/lisiere.js');
  const { planter, tronçons } = globalThis.BITUME.poste.lisiere;
  const points = Object.freeze(droite(6000).map(Object.freeze));
  const essences = Object.freeze(['chene', 'hetre', 'erable']);
  const options = Object.freeze({ points, largeur: 8, ferme: false, graine: 413, essences, densite: 1 });
  const debut = performance.now();
  const arbres = planter(options);
  const froid = performance.now() - debut;
  let duree = 0;

  verifier('6 km : coordonnées, échelles et distances exactes au tracé entier', () => {
    assert(arbres.length > 2000, 'la lisière de référence doit être peuplée');
    verifierTrace(arbres, points, 8);
    assert(arbres.every(a => essences.includes(a.essence)), 'essences fournies conservées');
    assert.equal(new Set(arbres.map(a => a.x + ':' + a.z)).size, arbres.length, 'aucun doublon');
  });

  verifier('déterminisme, autre graine et entrées gelées', () => {
    assert.deepEqual(planter(options), arbres);
    assert.notDeepEqual(planter({ ...options, graine: 414 }), arbres);
    assert.equal(points.length, 3001);
    assert.deepEqual(points[1500], [3000, 0, 0]);
  });

  verifier('densité : environ 220 arbres/km/côté, moitié et zéro', () => {
    for (const signe of [-1, 1]) {
      const n = arbres.filter(a => a.z * signe > 0).length / 6;
      assert(n >= 220 * .85 && n <= 220 * 1.15, n + ' arbres/km/côté');
    }
    const moitie = planter({ ...options, densite: .5 }).length / arbres.length;
    assert(moitie >= .40 && moitie <= .60, 'densité .5 : rapport ' + moitie);
    assert.deepEqual(planter({ ...options, densite: 0 }), []);
    const quantites = [0, 1, 2, 3].map(r => arbres.filter(a => a.rang === r).length);
    const parMetre = quantites.map((n, r) => n / [3.5, 9, 12, 15][r]);
    assert(parMetre[0] > parMetre[1] && parMetre[1] > parMetre[2] && parMetre[2] > parMetre[3],
      'densité surfacique décroissante vers le fond');
  });

  verifier('disques de Poisson et essences par taches', () => {
    const proches = voisins(arbres);
    assert(Math.min(...proches.distances) >= 2.5 - EPS, 'distance minimale entre tous les troncs');
    assert(variance(proches.distances) > .3, 'espacements réellement variables');
    const semblables = arbres.filter((a, i) => a.essence === arbres[proches.indices[i]].essence).length;
    assert(semblables / arbres.length > .52, 'essences regroupées, pas un tirage indépendant par arbre');
  });

  verifier('premier rang irrégulier, bosquets et trouées de 8 à 25 m', () => {
    for (const signe of [-1, 1]) {
      const proches = arbres.filter(a => a.rang === 0 && a.z * signe > 0).sort((a, b) => a.distance - b.distance);
      assert(proches.length > 100, 'premier rang présent des deux côtés');
      const ecarts = proches.slice(1).map((a, i) => a.distance - proches[i].distance);
      assert(variance(proches.map(a => Math.abs(a.z))) > .45, 'pas de ligne parallèle à la route');
      assert(Math.sqrt(variance(ecarts)) / moyenne(ecarts) > .3, 'pas de plantation à pas régulier');
      assert(ecarts.filter(v => v >= 8 && v <= 25).length > 12, 'trouées visibles entre les bosquets');
    }
  });

  verifier('interdits, rayons variables et altitude exacte du sol', () => {
    const appels = new Map(), rayons = [];
    const terrain = (x, z) => 3 + .025 * x - .012 * z;
    const interdits = (x, z, r) => {
      assert(r >= 2.5 && r <= 7, 'rayon transmis 2.5..7 m');
      appels.set(x + ':' + z, r); rayons.push(r);
      return Math.hypot(x - 300, z - 22) < 14 + r;
    };
    const p = droite(600);
    const lot = planter({ points: p, largeur: 8, graine: 81, essences, sol: terrain, interdits });
    assert(lot.length > 100, 'les emplacements libres restent plantés');
    verifierTrace(lot, p, 8, false, terrain);
    assert(Math.max(...rayons) - Math.min(...rayons) > 1, 'disques de plusieurs tailles');
    for (let i = 0; i < lot.length; i++) {
      const a = lot[i], ra = appels.get(a.x + ':' + a.z);
      assert(Number.isFinite(ra), 'chaque arbre est soumis à interdits');
      assert(Math.hypot(a.x - 300, a.z - 22) >= 14 + ra - EPS, 'disque hors zone occupée');
      for (let j = i + 1; j < lot.length; j++) {
        const b = lot[j], rb = appels.get(b.x + ':' + b.z);
        assert(Math.hypot(a.x - b.x, a.z - b.z) >= Math.max(ra, rb) - EPS, 'exclusion mutuelle des disques');
      }
    }
    assert.deepEqual(planter({ points: p, largeur: 8, interdits: () => true }), []);
  });

  verifier('boucle en huit : aucun arbre sur la branche qui croise', () => {
    const p = Array.from({ length: 600 }, (_, i) => {
      const t = i * Math.PI * 2 / 600;
      return [140 * Math.sin(t), 0, 80 * Math.sin(2 * t)];
    });
    const lot = planter({ points: p, largeur: 8, ferme: true, graine: 71, essences });
    assert(lot.length > 100);
    verifierTrace(lot, p, 8, true);
    assert(Math.min(...voisins(lot).distances) >= 2.5 - EPS, 'disques communs aux deux branches');
  });

  verifier('épingle : ni tronc sur le retour ni remplissage de la corde étroite', () => {
    const p = droite(500);
    for (let i = 1; i <= 16; i++) {
      const t = -Math.PI / 2 + i * Math.PI / 16;
      p.push([500 + 8 * Math.cos(t), 0, 8 + 8 * Math.sin(t)]);
    }
    for (let x = 498; x >= 0; x -= 2) p.push([x, 0, 16]);
    const lot = planter({ points: p, largeur: 8, graine: 123, essences });
    assert(lot.length > 100);
    verifierTrace(lot, p, 8);
    assert(!lot.some(a => a.x >= 0 && a.x <= 500 && a.z >= 0 && a.z <= 16), 'corde dégagée');
  });

  verifier('boucle fermée sans point final répété : dernier segment protégé et planté', () => {
    const p = droite(200);
    for (let z = 2; z <= 120; z += 2) p.push([200, 0, z]);
    for (let x = 198; x >= 0; x -= 2) p.push([x, 0, 120]);
    const lot = planter({ points: p, largeur: 8, ferme: true, graine: 511, essences });
    verifierTrace(lot, p, 8, true);
    assert(lot.some(a => a.distance > 540 && a.distance < 620), 'arbres rattachés au dernier segment');
  });

  verifier('terrain absent : altitude interpolée et distance en mètres sur une pente', () => {
    const p = droite(400).map(([x, , z]) => [x, x / 10, z]);
    const lot = planter({ points: p, largeur: 8, graine: 33, essences });
    assert(lot.length > 100);
    verifierTrace(lot, p, 8);
  });

  verifier('virage : grands arbres favorisés dehors et intérieur plus ouvert', () => {
    const rayon = 100;
    const p = Array.from({ length: 360 }, (_, i) => {
      const t = i * Math.PI * 2 / 360;
      return [rayon * Math.cos(t), 0, rayon * Math.sin(t)];
    });
    const lot = planter({ points: p, largeur: 8, ferme: true, graine: 101, essences });
    const dehors = lot.filter(a => Math.hypot(a.x, a.z) > rayon);
    const dedans = lot.filter(a => Math.hypot(a.x, a.z) < rayon);
    assert(dehors.length > dedans.length, 'intérieur du virage moins rempli');
    assert(moyenne(dehors.map(a => a.echelle)) > moyenne(dedans.map(a => a.echelle)) + .025,
      'échelle moyenne supérieure à l’extérieur');
    assert(dehors.filter(a => a.echelle >= 1.15).length > dedans.filter(a => a.echelle >= 1.15).length,
      'plus de grands arbres à l’extérieur');
  });

  verifier('tronçons : bornes exactes de 40 m, tri, conservation et pas personnalisé', () => {
    const entree = Object.freeze([80, 39.999, 40, 0, 120, 79.9].map(distance => Object.freeze({ distance })));
    const groupes = tronçons(entree);
    assert.deepEqual(groupes.map(g => [g.debut, g.fin]), [[0, 40], [40, 80], [80, 120], [120, 160]]);
    assert.equal(groupes.flatMap(g => g.arbres).length, entree.length);
    for (const groupe of groupes) {
      assert(groupe.arbres.every(a => entree.includes(a)), 'objets conservés');
      assert(groupe.arbres.every(a => a.distance >= groupe.debut && a.distance < groupe.fin), 'bonne tranche');
    }
    assert.equal(new Set(groupes.flatMap(g => g.arbres)).size, entree.length);
    assert.deepEqual(tronçons([], 40), []);
    assert.deepEqual(tronçons([{ distance: 23 }, { distance: 3 }], 10).map(g => [g.debut, g.fin]), [[0, 10], [20, 30]]);
    assert.equal(tronçons(arbres, 40).flatMap(g => g.arbres).length, arbres.length);
  });

  verifier('6 km / 3001 points : médiane de cinq placements inférieure à 150 ms', () => {
    planter(options); // Chauffe explicite ; ni vérifications exhaustives ni dessin dans le chronomètre.
    const temps = [];
    for (let i = 0; i < 5; i++) {
      const t = performance.now();
      const lot = planter(options);
      temps.push(performance.now() - t);
      assert.equal(lot.length, arbres.length);
    }
    temps.sort((a, b) => a - b);
    duree = temps[2];
    assert(duree < 150, '6 km : ' + duree.toFixed(2) + ' ms');
    console.log('   6 km : ' + arbres.length + ' arbres ; ' + (arbres.length / 12).toFixed(1)
      + '/km/côté ; froid ' + froid.toFixed(2) + ' ms ; médiane ' + duree.toFixed(2) + ' ms');
  });

  console.log(controles + ' contrôles lisière ; ' + (arbres.length / 12).toFixed(1)
    + ' arbres/km/côté ; 6 km en ' + duree.toFixed(2) + ' ms');
} finally {
  Math.random = aleaInitial;
}
