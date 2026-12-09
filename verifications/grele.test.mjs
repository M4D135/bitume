// Grêle (lot M2) : grêlons dans l'air, rebonds, tapis au sol qui s'épaissit puis fond en eau et
// nourrit « mouille » ; budgets par palier ; déterminisme à graine ; aucun Math.random.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
for (const m of ['meteo', 'grele']) require('../src/' + m + '.js');
const G = globalThis.BITUME.grele;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };

function fixture(graine = 47) {
  const c = { graine, theme: 'foret', pas: 4 };
  const decor = { sol(x, z) { return x * .008 + z * .006; } };
  return { c, decor };
}
function tempete(grele = 1, pluie = 1) {
  return { grele, pluie, mouille: 0, ventX: 2, ventZ: -1, t: 0, phase: 'orage', nuage: 1, fixe: true };
}
const ctx = (m, x = 0, y = 1, z = 0, palier = 'high') => ({ meteo: m, dt: 1 / 60, palier, x, y, z });
function greler(e, m, pas, secondes, x = 0, y = 1, z = 0, palier = 'high') {
  for (let i = 0; i < Math.round(secondes / pas); i++) G.avancer(e, ctx(m, x, y, z, palier));
}
const etat = e => JSON.stringify({ nAir: e.nAir, air: e.air.filter(s => s.actif).map(s => [s.x, s.y, s.z, s.vx, s.vy, s.vz, s.rebons]),
  cellules: [...e.cellules.entries()].map(([k, c]) => [k, c.x, c.y, c.z, c.epaisseur, c.age]), temps: e.temps });

verifier("deux grêlons dans l'air : chute rapide, dérive au vent, rebonds sur la chaussée", () => {
  const q = fixture(), e = G.creer(q.c, q.decor), m = tempete();
  let rebonsVus = 0, enLair = 0, chuteRapide = false;
  for (let i = 0; i < 600; i++) {
    G.avancer(e, ctx(m));
    for (const s of e.air) if (s.actif) {
      enLair++; if (s.rebons > 0) rebonsVus++;
      assert(Math.abs(s.vy) <= 20.001, 'vitesse terminale bornée');
      if (s.vy < -8) chuteRapide = true;
    }
  }
  assert(enLair > 100, 'des grêlons tombent sans relâche');
  assert(chuteRapide, 'chute rapide');
  assert(rebonsVus > 0, 'des rebonds sur la chaussée');
  assert(e.cellules.size > 0, 'le tapis se dépose');
});

verifier("le tapis s'épaissit, fond en eau au bout d'un certain temps et nourrit mouille", () => {
  const q = fixture(), e = G.creer(q.c, q.decor), m = tempete();
  greler(e, m, 1 / 60, 20);
  const epaisseur = [...e.cellules.values()].reduce((s, c) => s + c.epaisseur, 0);
  assert(epaisseur > 1, "un tapis qui s'épaissit");
  assert.equal(m.mouille, 0, "pas d'eau avant la fin du délai de fonte");
  m.grele = 0; m.pluie = 0;
  for (let i = 0; i < 180 * 60; i++) G.avancer(e, ctx(m));   // trois minutes sans grêle
  assert(m.mouille > 0 && m.mouille <= 1, 'la fonte nourrit la humidité existante : ' + m.mouille);
  assert.equal(e.cellules.size, 0, 'le tapis a fondu tout entier');
  assert.equal(e.nAir, 0, "plus un grêlon en l'air");
});

verifier('budgets par palier comme la neige, et arrêt effectif', () => {
  const q = fixture(), e = G.creer(q.c, q.decor), m = tempete();
  greler(e, m, 1 / 60, 25, 0, 1, 0, 'ultra');
  let avant = -1;
  for (const qualite of ['off', 'low', 'medium', 'high', 'ultra']) {
    const out = [];
    G.dessiner(e, 13, { qualite, pose: { x: 0, y: 2, z: 0 }, vue: 0, abri: false, nuit: 0 }, out);
    if (qualite === 'off') { assert.equal(out.length, 0); continue; }
    assert(out.length > 0, qualite + ' : de la grêle visible');
    assert(out.length <= G.BUDGETS[qualite].air + G.BUDGETS[qualite].tapis, qualite + ' : budget tenu');
    assert(out.length > avant, qualite + ' : palier croissant');
    avant = out.length;
    assert(out.every(o => o.grele === 'air' || o.grele === 'tapis'));
    assert(out.every(o => o.surface === 'object' && o.overlay === false && o.fx === true && o.alpha > 0 && o.alpha <= .85));
  }
});

verifier("ni grêle au sec, ni grêle en flocons ; l'intensité suit la pluie", () => {
  assert.equal(G.intensite({ grele: 1, pluie: 0 }), 0);
  assert.equal(G.intensite({ grele: 1, pluie: 1, precipitationsNeige: true }), 0);
  assert.equal(G.intensite(null), 0);
  assert.equal(G.intensite({ grele: .5, pluie: 1 }), .5);
  assert(G.intensite({ grele: 1, pluie: .3 }) > 0 && G.intensite({ grele: 1, pluie: .3 }) < 1);
  const q = fixture(), e = G.creer(q.c, q.decor);
  for (let i = 0; i < 300; i++) G.avancer(e, ctx({ grele: 0, pluie: 1, mouille: 0, ventX: 0, ventZ: 0 }));
  assert.equal(e.nAir, 0, 'sans grêle, aucun grêlon');
});

verifier("sous une voûte ni grêle ni dépôt ; au-dessus de l'eau rien ne se pose", () => {
  const B = globalThis.BITUME, ancien = B.circuit;
  try {
    B.circuit = { dansTunnel: () => true };
    const q = fixture();
    // Une grille de points sous la voûte : les cellules interdites couvrent tout le disque de naissance.
    const axe = [];
    for (let v = -48; v <= 48; v += 8) for (let w = -48; w <= 48; w += 8) axe.push([v, w]);
    const c = { ...q.c, x: axe.map(p => p[0]), y: axe.map(() => 0), z: axe.map(p => p[1]) };
    const e = G.creer(c, q.decor), m = tempete();
    greler(e, m, 1 / 60, 10);
    assert.equal(e.nAir, 0); assert.equal(e.cellules.size, 0);
  } finally { B.circuit = ancien; }
  const q = fixture(), e = G.creer(q.c, { sol() { return 0; }, niveauEau: 1 });
  const m = tempete();
  greler(e, m, 1 / 60, 10);
  assert.equal(e.nAir, 0, "pas de grêle sur l'eau");
});

verifier('déterminisme : même graine, même grêle ; Math.random jamais appelé', () => {
  const alea = Math.random;
  const courir = graine => {
    const q = fixture(graine), e = G.creer(q.c, q.decor), m = tempete();
    const etats = [];
    for (let i = 0; i < 900; i++) {
      G.avancer(e, ctx(m, i * .05, 1, 0));
      if (i % 90 === 0) etats.push(etat(e) + '|' + m.mouille);
    }
    return etats;
  };
  let a, b;
  try {
    Math.random = () => { throw Error('Math.random interdit dans la grêle'); };
    a = courir(42); b = courir(42);
  } finally { Math.random = alea; }
  assert.deepEqual(a, b, 'même graine, même grêle');
  assert.notDeepEqual(a, courir(43), 'une autre graine, une autre grêle');
});

verifier('le contrat de jeu.js : majMeteo déléguée intacte, la grêle branchée à côté', () => {
  const source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
  assert.ok(source.includes('  function majMeteo(S, dt) { return B.meteo.avancer(S, dt); }'), 'la ligne déléguée est exacte');
  assert.ok(source.includes('B.grele.avancer(S.grele, ctxGrele)'), 'la grêle avance à côté de la météo');
  assert.ok(source.includes('B.grele.dessiner(S.grele, horlogeReelle, contexteGrele, sortie)'), 'la grêle se dessine dans les vues lourdes');
  assert.ok(source.includes('B.meteo.initial(graine, k.saison)'), 'le climat de saison est tiré à la préparation');
  const i = source.indexOf('function majMeteo');
  assert.ok(!source.slice(i, i + 80).includes('grele'), "aucun hook dans la ligne déléguée");
});

verifier('vrais décors : la grêle tient la chaussée et disparaît du tunnel', () => {
  for (const n of ['circuit', 'carene', 'ecologie', 'saisons', 'vegetation', 'decor']) require('../src/' + n + '.js');
  const B = globalThis.BITUME;
  for (const [graine, theme] of [[11, 'foret'], [47, 'montagne']]) {
    const c = B.circuit.creer(graine, { theme, longueur: 4200 });
    const decor = B.decor.construire(c, { qualite: 'low', vegetation: false, saison: 'ete' });
    const e = G.creer(c, decor), m = tempete();
    let nb = 0;
    for (const f of [.1, .3, .5, .7, .9]) {
      const p = B.circuit.echantillon(c, c.longueur * f);
      greler(e, m, 1 / 60, 4, p.x, p.y + 1, p.z);
      const out = [];
      G.dessiner(e, 5, { qualite: 'ultra', pose: { x: p.x, y: p.y + 2, z: p.z }, vue: 0, abri: false, nuit: 0 }, out);
      nb += out.length;
      assert(out.every(o => Number.isFinite(o.p[0]) && Number.isFinite(o.p[1]) && Number.isFinite(o.p[2])));
    }
    assert(nb > 20, theme + ' : de la grêle visible sur le décor réel (' + nb + ')');
    if (theme === 'montagne' && c.tunnel) {
      const p = B.circuit.echantillon(c, (c.tunnel.debut + c.tunnel.fin) / 2);
      const e2 = G.creer(c, decor), m2 = tempete();
      greler(e2, m2, 1 / 60, 8, p.x, p.y + 1, p.z);
      // Aucun grêlon sous la voûte : les cellules interdites (couloir du tunnel) en sont vides ;
      // la grêle ne tombe que sur le terrain extérieur, que la paroi masque à la profondeur.
      const cle = (x, z) => (Math.floor(x / G.CELLULE) + 32768) * 65536 + Math.floor(z / G.CELLULE) + 32768;
      for (const s of e2.air) if (s.actif) assert(!e2.interdits.has(cle(s.x, s.z)), 'pas de grêlon sous la voûte');
      for (const cell of e2.cellules.values()) assert(!e2.interdits.has(cle(cell.x, cell.z)), 'pas de dépôt sous la voûte');
      const out = [];
      G.dessiner(e2, 9, { qualite: 'ultra', pose: { x: p.x, y: p.y + 2, z: p.z }, vue: 0, abri: true, nuit: 0 }, out);
      assert.equal(out.length, 0, 'rien sous un abri');
    }
  }
});

console.log('grele : ' + controles + ' contrôles passés');