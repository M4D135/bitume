// Lot G4 : châssis PhysX de la 205 GTI (src/physique.js, PROFIL_205, ROUES_205) sur le vrai solveur. 955 kg, 62 % sur
// l'avant, centre de gravité à 0,50 m, suspensions de route : la caisse prend du roulis et plonge au freinage, nettement
// plus que la monoplace ; elle accélère comme sa fiche.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chargerPhysX } from './helpers/physx-runtime.mjs';
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'conduite', 'degats', 'contacts', 'obstacles', 'course', 'solides-physx', 'physique', 'son', 'carene', 'main', 'voiture', 'traces']) require('../src/' + f + '.js');
const B = globalThis.BITUME, X = globalThis.FPhysX = await chargerPhysX(), DT = 1 / 120, deg = 180 / Math.PI;
const NEUTRE = { gaz: 0, frein: 0, volant: 0, aide: .35, guidage: 0, boite: 'auto' };
let n = 0;
const near = (a, b, e, texte = '') => assert.ok(Math.abs(a - b) <= e, texte + ` ${a} / ${b} (±${e})`);
function test(nom, f) { try { f(); n++; console.log('ok  ' + nom); } catch (e) { console.error('KO  ' + nom); throw e; } }

// sol plat ; ligne droite, ou cercle de rayon R
function fixture(vehicule, R = 0) {
  const pas = 2, N = R ? Math.round(2 * Math.PI * R / pas) : 3000, c = { n: N, pas, longueur: N * pas, largeur: 14, graine: 7, theme: 'foret', depart: 0 };
  for (const k of ['x', 'y', 'z', 'cap', 'courbure', 'pente', 'devers', 'ligne', 'vitesse', 'limiteG', 'limiteD']) c[k] = new Float64Array(N);
  c.vibreur = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (R) { const th = i * pas / R; c.x[i] = R * Math.sin(th); c.z[i] = R * (1 - Math.cos(th)); c.cap[i] = th; c.courbure[i] = 1 / R; }
    else c.x[i] = i * pas;
    c.vitesse[i] = 75; c.limiteG[i] = c.limiteD[i] = 100;
  }
  const sommets = [], indices = [], e = R + 80, nx = R ? Math.ceil(2 * e / 10) + 1 : 610, nz = R ? nx : 9, x0 = R ? -e : -50, z0 = R ? R - e : -40;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    sommets.push(x0 + ix * 10, 0, z0 + iz * 10, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    if (ix && iz) { const d = iz * nx + ix, a = d - nx - 1, b = d - nx, c0 = d - 1; indices.push(a, c0, b, b, c0, d); }
  }
  const decor = { nappes: [{ sommets: new Float32Array(sommets), indices: new Uint32Array(indices), surfaceType: 'accotement' }], lots: [], obstacles: [] };
  c.obstacles = B.obstacles.creer([]);
  const co = B.course.creer(c, { mode: 'chrono', rivaux: 0, tours: 10, graine: 1, vehicule });
  co.phase = 'course';
  const v = co.voitures[0]; v.etat.s = 20; v.etat.d = 0; v.joueur = true;
  B.physique.installer(co, decor);
  return { co, e: v.etat, ph: v.etat._physx, p: co.physique };
}
function avancer(s, secondes, cmd, observer) { for (let i = 0; i < secondes / DT; i++) { B.course.pas(s.co, cmd, DT, []); observer?.(i * DT); } }

test('la 205 est un acteur PhysX de 955 kg, centre de gravité haut et avancé, inerties de berline', () => {
  const s = fixture('205');
  try {
    const actor = s.p.world._bodies.get(s.ph.id).actor, cg = actor.getCMassLocalPose().get_p(), I = actor.getMassSpaceInertiaTensor();
    near(actor.getMass(), 955, .01); near(cg.get_y(), .50, 1e-6); near(cg.get_x(), 2.42 * (.62 - .5), 1e-6);
    near(I.get_x(), 290, .01); near(I.get_y(), 1300, .01); near(I.get_z(), 1200, .01);
    assert.equal(s.ph.profil, B.physique.PROFIL_205); assert.equal(s.ph.roues, B.physique.ROUES_205);
    assert.deepEqual(s.ph.contacts.map(w => [w.roue.x, w.roue.z]), [[1.21, -.691], [1.21, .691], [-1.21, -.6695], [-1.21, .6695]]);
    const f1 = fixture();
    try { assert.equal(f1.ph.profil, B.physique.PROFIL); near(f1.p.world._bodies.get(f1.ph.id).actor.getMass(), 600, .01); }
    finally { B.physique.liberer(f1.co); }
  } finally { B.physique.liberer(s.co); }
});

test('les quatre formes mobiles de la 205 suivent leurs roues sans déplacer le pavillon', () => {
  const s=fixture('205'), indices=new Set(), ecrire=s.p.world.setShapePose;
  let appels=0;
  s.p.world.setShapePose=function(id,i,pose) {
    if(id===s.ph.id) {indices.add(i); appels++;}
    return ecrire.call(this,id,i,pose);
  };
  try {
    avancer(s,2,{...NEUTRE,frein:1});
    assert.deepEqual([...indices].sort(),[2,3,4,5]);
    appels=0;
    avancer(s,1,{...NEUTRE,frein:1});
    assert(appels<12,'quatre pneus immobiles déclenchent '+appels+' déplacements natifs en une seconde');
    const corps=s.p.world._bodies.get(s.ph.id), toit=corps.shapes[1].getLocalPose().get_p();
    near(toit.get_x(),-.40,1e-6);near(toit.get_y(),1.10,1e-6);near(toit.get_z(),0,1e-6);
  } finally {B.physique.liberer(s.co);}
});

test('au repos, les quatre ressorts portent 955 kg, 62 % sur l’avant, caisse à sa hauteur', () => {
  const s = fixture('205');
  try {
    avancer(s, 3, { ...NEUTRE, frein: 1 });
    const q = s.ph.contacts.map(w => w.load), tot = q.reduce((a, b) => a + b, 0);
    near(tot, 955 * 9.81, 150, 'poids'); near((q[0] + q[1]) / tot, .62, .01, 'part de l’avant'); near(s.e.y, 0, .025, 'garde au sol');
  } finally { B.physique.liberer(s.co); }
});

const mesures = {};
for (const vehicule of ['205', undefined]) {
  const s = fixture(vehicule);
  try {
    avancer(s, 3, { ...NEUTRE, frein: 1 });
    let t100 = null, cabre = 0;
    avancer(s, 12, { ...NEUTRE, gaz: 1 }, t => { if (t100 === null && s.e.v >= 100 / 3.6) t100 = t; cabre = Math.max(cabre, s.e.tangage); });
    let plonge = 0;
    avancer(s, 2, { ...NEUTRE, frein: 1 }, () => { plonge = Math.min(plonge, s.e.tangage); });
    mesures[vehicule || 'f1'] = { t100, cabre: cabre * deg, plonge: -plonge * deg };
  } finally { B.physique.liberer(s.co); }
  const r = fixture(vehicule, 60), vc = vehicule ? 19.5 : 30, cmd = { ...NEUTRE };
  try {
    avancer(r, 1, { ...NEUTRE, frein: 1 });
    let roulis = 0, g = 0;
    avancer(r, 25, cmd, t => {
      const e = r.e, la = 8 + .45 * Math.max(e.v, 5), kDes = 1 / 60 + 2.2 * (Math.atan2(-e.d, la) - e.psi) / 10;
      cmd.volant = Math.max(-1, Math.min(1, B.conduite.volantPour(e, kDes)));
      cmd.gaz = Math.max(0, Math.min(1, (vc - e.v) * .8 + .35)); cmd.frein = Math.max(0, Math.min(1, (e.v - vc - 1) * .3));
      if (t > 15) { roulis = Math.max(roulis, Math.abs(e.roulis)); g = e.v * e.v / 60 / 9.81; }
    });
    Object.assign(mesures[vehicule || 'f1'], { roulis: roulis * deg, g, d: Math.abs(r.e.d) });
  } finally { B.physique.liberer(r.co); }
}
const M = mesures['205'], F = mesures.f1;
console.log(`    205 : 0-100 ${M.t100.toFixed(2)} s, cabrage ${M.cabre.toFixed(2)}°, plongée ${M.plonge.toFixed(2)}°, roulis ${M.roulis.toFixed(2)}° à ${M.g.toFixed(2)} g`);
console.log(`    F1  : 0-100 ${F.t100.toFixed(2)} s, cabrage ${F.cabre.toFixed(2)}°, plongée ${F.plonge.toFixed(2)}°, roulis ${F.roulis.toFixed(2)}° à ${F.g.toFixed(2)} g`);
test('sous PhysX, la 205 fait son 0-100 km/h de la fiche, à quelques dixièmes près', () => {
  assert.ok(M.t100 >= 7.6 && M.t100 <= 8.6, M.t100); assert.ok(F.t100 < 3, 'la monoplace reste la monoplace : ' + F.t100);
});
test('caisse de route : roulis et plongée nets, bien au-delà de la monoplace', () => {
  assert.ok(M.d < 1.5, 'le virage est tenu');
  assert.ok(M.roulis >= 2 && M.roulis <= 5, 'roulis ' + M.roulis);
  assert.ok(M.roulis / M.g > 2.5 * F.roulis / F.g, 'roulis par g');
  assert.ok(M.plonge > 1.5 * F.plonge && M.plonge < 4, 'plongée ' + M.plonge);
  assert.ok(M.cabre > F.cabre, 'cabrage');
});
console.log(n + ' vérifications passées');
