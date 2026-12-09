// Grêle sur la Route sans fin (lot grele-suite) : la fenêtre glissante rebâtit le circuit à chaque
// bascule ; le tapis déposé et les grêlons en l'air vivent en coordonnées absolues et sont gardés,
// seul le masque de chaussée se remplace (adopter, ou ctx.circuit/ctx.decor passés à chaque image).
// Vrai mode Route sans fin : circuits de fenêtres réels (route-sans-fin.js + ...-fenetre.js).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const m of ['circuit', 'couverts', 'route-sans-fin', 'route-sans-fin-fenetre', 'meteo', 'grele'])
  require('../src/' + m + '.js');
const B = globalThis.BITUME;
const G = B.grele, F = B.routeSansFinFenetre, C = B.circuit;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };

const PAS = 1 / 60, VITESSE = 100;   // 100 m/s : une bascule tous les ~1 450 m, soit ~14,5 s
// Décor synthétique : le terrain hors masque est NaN — ni grêle ni dépôt en dehors de la chaussée
// du masque. Tout dépôt prouve donc que le masque de route a été lu, celui du circuit courant.
const decor = { sol: () => NaN };
const tempete = () => ({ grele: .6, pluie: .75, mouille: 0, ventX: 2, ventZ: -1, t: 0, phase: 'orage', nuage: 1, fixe: true });

// Conduit la fenêtre et la grêle ; séquence de positions et de pas fixée : la déterminisme prouvé
// est celui-là (même graine, même conduite, mêmes bascules → même grêle, bascule comprise).
function conduire(graine, { adopter = true, secondes = 120 } = {}) {
  const f = F.creer(graine);
  const e = G.creer(f.c, decor);
  const m = tempete();
  let enAttente = null;   // instantané d'avant adoption, vérifié après l'avancer de la même frame
  let s = 0, bascules = 0, creesRecentes = 0, nAirFin = 0, dernierCircuit = f.c;
  let vus = new Set();
  const pas = Math.round(secondes / PAS);
  for (let i = 0; i < pas; i++) {
    s += VITESSE * PAS;
    const c = F.avancer(f, [s]);
    const bascule = c !== dernierCircuit;
    if (bascule) {
      bascules++;
      // instantané pris avant l'adoption de la première bascule : le tapis doit survivre intact
      if (adopter && bascules === 1) {
        enAttente = [];
        for (const [cle, cell] of e.cellules)
          enAttente.push({ cle, x: cell.x, y: cell.y, z: cell.z, epaisseur: cell.epaisseur });
      }
      dernierCircuit = c;
    }
    const sRel = Math.min(Math.max(s - c.sansFinFenetre.sOrigine, 0), c.longueur - 1);
    const q = C.echantillon(c, sRel);
    const ctx = { meteo: m, dt: PAS, palier: 'ultra', x: q.x, y: q.y + 1, z: q.z, decor };
    if (adopter) ctx.circuit = c;   // sans adoption : le vieux masque reste, la grêle meurt avec lui
    const st = G.avancer(e, ctx);
    for (const cle of e.cellules.keys()) if (!vus.has(cle)) { vus.add(cle); if (i > pas - 600) creesRecentes++; }
    nAirFin = st.air;
    if (enAttente) {
      // la même frame : adoption comprise. Une cellule ne bouge pas d'un millimètre ; son eau ne
      // diminue que par la fonte méritée (âge au-delà du délai) ou par expulsion (cap de mémoire).
      for (const avant of enAttente) {
        const cell = e.cellules.get(avant.cle);
        if (!cell) continue;   // expulsée ou fondue à ras : les seules disparitions légitimes
        assert.equal(cell.x, avant.x, 'cellule conservée en x à la bascule');
        assert.equal(cell.y, avant.y, 'cellule conservée en hauteur à la bascule');
        assert.equal(cell.z, avant.z, 'cellule conservée en z à la bascule');
        assert.ok(cell.epaisseur >= avant.epaisseur || cell.age > G.DELAI_FONTE,
          'épaisseur conservée ou accrue à la bascule (fonte seule)');
      }
      enAttente = null;
    }
  }
  return { e, m, bascules, creesRecentes, nAirFin, s };
}

const etatComplet = r => JSON.stringify({
  nAir: r.e.nAir, temps: r.e.temps, perteEp: r.e.perteEp, mouille: r.m.mouille,
  air: r.e.air.filter(x => x.actif).map(x => [x.x, x.y, x.z, x.vx, x.vy, x.vz, x.rebons]),
  cellules: [...r.e.cellules.entries()].map(([k, c]) => [k, c.x, c.y, c.z, c.epaisseur, c.age]),
});

verifier('la fenêtre glissante bascule : la grêle suit la position absolue du joueur', () => {
  const r = conduire(7, { adopter: true, secondes: 120 });
  assert.ok(r.bascules >= 3, 'la fenêtre a rebâti le circuit plusieurs fois (' + r.bascules + ')');
  assert.ok(r.nAirFin > 0, 'des grêlons naissent encore sur la route devant la voiture (' + r.nAirFin + ')');
  assert.ok(r.creesRecentes > 20, 'le tapis se dépose sur les nouveaux tronçons (' + r.creesRecentes + ' cellules récentes)');
  assert.ok(r.e.route.size > 0, 'le masque de route du circuit courant est en place');
  assert.equal(r.e.interdits.size, 0, "la Route sans fin n'a pas de voûte : aucune cellule interdite");
  for (const cell of r.e.cellules.values()) assert(Number.isFinite(cell.y), 'hauteur de sol finie');
});

verifier("sans adoption, la grêle meurt avec le vieux masque (la bascule impose d'adopter)", () => {
  const r = conduire(7, { adopter: false, secondes: 120 });
  assert.ok(r.bascules >= 3, 'mêmes bascules : les positions font mouvoir la fenêtre');
  assert.equal(r.nAirFin, 0, 'plus un grêlon : la naissance est refusée hors du vieux masque');
  assert.equal(r.creesRecentes, 0, 'plus aucun dépôt sur les nouveaux tronçons');
});

verifier('déterminisme : même graine et même séquence de positions, même grêle basculée ; Math.random interdit', () => {
  const alea = Math.random;
  try {
    Math.random = () => { throw Error('Math.random interdit dans la grêle'); };
    const a = conduire(7, { adopter: true, secondes: 60 });
    const b = conduire(7, { adopter: true, secondes: 60 });
    assert.equal(etatComplet(a), etatComplet(b), 'même graine, même grêle, bascules comprises');
    const c = conduire(8, { adopter: true, secondes: 60 });
    assert.notEqual(etatComplet(a), etatComplet(c), 'une autre graine, une autre route, une autre grêle');
  } finally { Math.random = alea; }
});

verifier('adopter au mot : masque neuf, tapis et hasard intacts', () => {
  const f1 = F.creer(7), f2 = F.creer(7);
  F.avancer(f2, [6000]);   // la fenêtre a bougé : autre circuit, mêmes coordonnées absolues
  assert.notEqual(f2.c, f1.c, 'deux fenêtres bâties différemment');
  const e = G.creer(f1.c, decor);
  const m = tempete();
  for (let i = 0; i < 600; i++) {
    const q = C.echantillon(f1.c, Math.min(i * VITESSE * PAS, f1.c.longueur - 1));
    G.avancer(e, { meteo: m, dt: PAS, palier: 'ultra', x: q.x, y: q.y + 1, z: q.z });
  }
  assert.ok(e.cellules.size > 0, 'du tapis déposé avant la bascule');
  const tirage = e.tirage, cellules = e.cellules, temps = e.temps, graine = e.graine;
  const avant = [...e.cellules.values()].map(c => [c.x, c.y, c.z, c.epaisseur]);
  G.adopter(e, f2.c, decor);
  assert.equal(e.preparation.circuit, f2.c, 'le masque passe au nouveau circuit');
  assert.equal(e.tirage, tirage, "le hasard n'est pas réarmé");
  assert.equal(e.cellules, cellules, 'le tapis est le même objet');
  assert.equal(e.temps, temps, "l'horloge n'a pas bougé");
  assert.equal(e.graine, graine, 'la graine de la séance est gardée');
  const apres = [...e.cellules.values()].map(c => [c.x, c.y, c.z, c.epaisseur]);
  assert.deepEqual(apres, avant, 'chaque cellule gardée à l’identique');
  assert.ok(e.route.size > 0, 'le masque du nouveau circuit est plein');
});

console.log('grele-fenetre : ' + controles + ' contrôles passés');