// Chauffe du moteur et feu de la Route sans fin (src/feu-moteur.js). David, 28/11 : « la voiture peut prendre feu si
// on est toujours à fond, si on s'arrête pas du tout ; d'abord fumée, puis petite flamme, puis ça progresse ; au
// stand, des mécanos viennent éteindre avec des extincteurs ». La chauffe monte pied au plancher et redescend pied
// levé ; le feu grandit, coûte de la puissance et finit par perdre la voiture ; au box, la poudre l'éteint puis le
// moteur refroidit ; dessin : une langue de plus par palier, objets réutilisés ; puis une vraie course.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const req = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const charger = f => req(path.join(ROOT, 'src', f));
for (const m of ['circuit', 'route-sans-fin', 'chaussee', 'pneus', 'usure-pneus', 'conduite', 'degats', 'contacts', 'strategie-stands', 'course', 'carene', 'main', 'voiture'])
  charger(m + '.js');
globalThis.window = { FRender: { forme() {} } };
charger('echappement.js');
delete globalThis.window;
charger('feu-moteur.js');
// l'explosion est celle du moteur commun (FERRO, comme dans EMPRISE)
req(path.join(ROOT, 'src', 'ferro', 'render-shared.js'));
req(path.join(ROOT, 'src', 'ferro', 'effects.js'));
const B = globalThis.BITUME, F = B.feuMoteur, P = F.PARAMS, R = B.routeSansFin;
const DT = 1 / 120;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok ' + nom); };
const rouler = (e, gaz, v, secondes, chaque) => { for (let i = 0; i < Math.round(secondes / DT); i++) { F.chauffer(e, gaz, v, DT); if (chaque) chaque(i * DT); } };

verifier('pied au plancher, le moteur fume vers 40 s et prend feu vers 50 s', () => {
  const e = { chauffe: 0, feu: 0, brasier: 0 };
  let fume = -1, feu = -1;
  rouler(e, 1, 60, 60, t => { if (fume < 0 && F.fumee(e) > 0) fume = t; if (feu < 0 && e.feu > 0) feu = t; });
  assert.ok(Math.abs(fume - 40) < .2, 'fumée à ' + fume.toFixed(2) + ' s');
  assert.ok(Math.abs(feu - 50) < .2, 'feu à ' + feu.toFixed(2) + ' s');
  assert.ok(e.feu > P.feuInitial && e.feu < .6, 'le feu a grandi trop vite : ' + e.feu.toFixed(3));
});

verifier('pied levé, la chauffe retombe ; à l’arrêt, plus vite ; mi-gaz, elle tient', () => {
  const e = { chauffe: .9, feu: 0 };
  rouler(e, 0, 60, 10);
  assert.ok(Math.abs(e.chauffe - (.9 - 10 / 30)) < 1e-6, 'pied levé : ' + e.chauffe);
  const a = { chauffe: .9, feu: 0 };
  rouler(a, 0, 0, 5);
  assert.ok(Math.abs(a.chauffe - (.9 - 5 / 30 - 5 / 20)) < 1e-6, 'arrêtée : ' + a.chauffe);
  const m = { chauffe: .5, feu: 0 };
  rouler(m, P.mi, 50, 20);
  assert.ok(Math.abs(m.chauffe - .5) < 1e-9, 'au seuil : ' + m.chauffe);
  rouler(m, 0, 0, 60);
  assert.equal(m.chauffe, 0);
});

verifier('le feu grandit de la petite flamme au brasier, coûte de la puissance, puis la voiture est perdue', () => {
  const e = { chauffe: 1, feu: P.feuInitial, brasier: 0 };
  assert.ok(F.puissance(e) > .97);
  let plein = -1;
  rouler(e, 1, 50, 40, t => { if (plein < 0 && e.feu >= 1) plein = t; });
  const attendu = (1 - P.feuInitial) / P.feuCroit;
  assert.ok(Math.abs(plein - attendu) < .1, 'brasier à ' + plein.toFixed(2) + ' s au lieu de ' + attendu.toFixed(2));
  assert.ok(Math.abs(e.brasier - P.brasier) < .1, 'brasier compté : ' + e.brasier.toFixed(2));
  assert.ok(Math.abs(F.puissance(e) - P.secours) < 1e-9);
  assert.equal(F.noire(e), true);
  // pied levé, il grandit moins vite, et la chauffe reste au plus haut
  const l = { chauffe: 1, feu: .2, brasier: 0 };
  rouler(l, 0, 0, 10);
  assert.ok(Math.abs(l.feu - (.2 + 10 * P.feuCroit * P.feuLent)) < 1e-6, 'pied levé : ' + l.feu);
  assert.equal(l.chauffe, 1);
});

verifier('au box : les mécaniciens arrivent, la poudre éteint, puis le moteur refroidit', () => {
  const e = { chauffe: 1, feu: 1, brasier: 3 }, st = { t: 0, feuAvant: 1 };
  let poudreDebut = -1, poudreFin = -1, eteint = -1;
  for (let i = 0; i < 12 / DT; i++) {
    st.t += DT; F.eteindre(e, st, DT);
    if (st.poudre && poudreDebut < 0) poudreDebut = st.t;
    if (!st.poudre && poudreDebut >= 0 && poudreFin < 0) poudreFin = st.t;
    if (e.feu === 0 && eteint < 0) eteint = st.t;
  }
  assert.ok(Math.abs(poudreDebut - P.arrivee) < .02, 'poudre à ' + poudreDebut);
  assert.ok(Math.abs(eteint - (P.arrivee + P.eteindre)) < .03, 'éteint à ' + eteint);
  assert.ok(Math.abs(poudreFin - (eteint + P.poudre)) < .03, 'poudre jusqu’à ' + poudreFin);
  assert.equal(e.brasier, 0);
  assert.equal(e.chauffe, 0, 'chauffe restante : ' + e.chauffe);
  // moteur seulement chaud : pas de poudre, il refroidit
  const c = { chauffe: .85, feu: 0 }, s2 = { t: 0, feuAvant: 0 };
  let poudre = false;
  for (let i = 0; i < 10 / DT; i++) { s2.t += DT; F.eteindre(c, s2, DT); poudre ||= !!s2.poudre; }
  assert.equal(poudre, false);
  assert.equal(c.chauffe, 0);
});

verifier('dessin : rien sans feu, une langue (et son cœur) de plus par palier, objets réutilisés', () => {
  const Fd = F.creer(2), poses = [{ x: 10, y: 1, z: -3, cap: .4 }, { x: 0, y: 0, z: 0, cap: 0 }];
  const voitures = [{ etat: { feu: 0, v: 30 } }, { etat: { feu: 0, v: 0 } }];
  const sortie = [];
  assert.equal(F.dessiner(Fd, sortie, voitures, poses, 1.3), 0);
  const comptes = [];
  for (const feu of [.06, .2, .4, .6, .8, 1]) {
    voitures[0].etat.feu = feu; sortie.length = 0;
    comptes.push(F.dessiner(Fd, sortie, voitures, poses, 2.1));
  }
  // deux objets par langue, puis les braises passé un tiers du feu
  assert.deepEqual(comptes, [2, 4, 7, 10, 14, 17]);
  assert.equal(sortie.filter(o => o.fxFire).length, 12, 'matériau feu de FERRO sur les langues');
  assert.equal(sortie.filter(o => o.fxSpark).length, F.BRAISES, 'braises en matériau étincelle');
  const premiers = sortie.slice();
  sortie.length = 0; F.dessiner(Fd, sortie, voitures, poses, 2.2);
  assert.ok(sortie.every((o, i) => o === premiers[i]), 'objets neufs à chaque image');
  assert.ok(sortie.every(o => o.fx && o.alpha > 0 && o.emissive > 1 && o.p.every(Number.isFinite) && o.s.every(x => x > 0)));
  // la voiture exclue (vue cockpit) n'est pas dessinée ; à l'arrêt la flamme monte, lancée elle se couche vers l'arrière
  sortie.length = 0; assert.equal(F.dessiner(Fd, sortie, voitures, poses, 2.2, 0), 0);
  const hauteur = v => { voitures[0].etat.v = v; voitures[0].etat.feu = .06; sortie.length = 0; F.dessiner(Fd, sortie, voitures, poses, 3); return sortie[0].p[1] - poses[0].y; };
  assert.ok(hauteur(0) > hauteur(60) + .05, 'flamme pas plus haute à l’arrêt : ' + hauteur(0).toFixed(3) + ' / ' + hauteur(60).toFixed(3));
});

verifier('braises : elles montent au-dessus du moteur et, lancées, filent vers l’arrière', () => {
  const Fd = F.creer(1), poses = [{ x: 0, y: 0, z: 0, cap: 0 }], sortie = [];
  const voitures = [{ etat: { feu: 1, v: 0 } }];
  const avancee = [];
  for (const v of [0, 70]) {
    voitures[0].etat.v = v;
    let somme = 0, haut = 0, nb = 0;
    for (let t = 0; t < 3; t += 1 / 60) {
      sortie.length = 0; F.dessiner(Fd, sortie, voitures, poses, t);
      for (const o of sortie) if (o.fxSpark) {
        nb++; haut = Math.max(haut, o.p[1]);
        // le cap 0 met l'avant de la voiture vers +x (B.echappement.attitudeDans)
        somme += o.p[0];
        assert.ok(o.alpha >= 0 && o.alpha <= .9 && o.r.every(Number.isFinite) && o.s[1] > o.s[0]);
      }
    }
    assert.ok(haut > 2, 'braises trop basses : ' + haut.toFixed(2));
    avancee.push(somme / nb);
  }
  assert.ok(avancee[1] < avancee[0] - .5, 'pas emportées par la vitesse : ' + avancee.map(x => x.toFixed(2)).join(' / '));
});

verifier('lampe du feu : une par voiture en feu, plus forte avec le brasier, objets réutilisés', () => {
  const Fd = F.creer(2), poses = [{ x: 4, y: 1, z: 2, cap: 0 }, { x: 0, y: 0, z: 0, cap: 0 }];
  const voitures = [{ etat: { feu: 0, v: 0 } }, { etat: { feu: 0, v: 0 } }];
  const l = [];
  assert.equal(F.lumieres(Fd, voitures, poses, 1, l), 0);
  voitures[0].etat.feu = .06;
  assert.equal(F.lumieres(Fd, voitures, poses, 1, l), 1);
  const petite = l[0].power, lampe = l[0];
  assert.ok(l[0].p[1] > 1.5 && Math.abs(l[0].p[2] - 2) < .5 && l[0].range === F.LAMPE.portee && l[0].color[0] === 1);
  voitures[0].etat.feu = 1; l.length = 0;
  F.lumieres(Fd, voitures, poses, 1, l);
  assert.ok(l[0] === lampe && l[0].power > 2.5 * petite && l[0].power <= F.LAMPE.puissance, 'puissance ' + petite.toFixed(1) + ' → ' + l[0].power.toFixed(1));
});

verifier('explosion de FERRO : boule de feu, éclair, lumière, puis plus rien après 2,4 s', () => {
  const Fd = F.creer(1), oeil = [0, 2, -12];
  assert.equal(F.dessinerExplosions(Fd, [], 5, oeil), 0);
  assert.equal(F.eclair(Fd, 5, oeil), 0);
  assert.ok(F.exploser(Fd, 0, 0, 0, 5, 7));
  const sortie = [];
  const n0 = F.dessinerExplosions(Fd, sortie, 5.02, oeil, 'high');
  assert.ok(n0 > 8 && sortie.some(o => o.fxFire) && sortie.every(o => o.fx && o.p.every(Number.isFinite)), n0 + ' objets');
  assert.ok(F.eclair(Fd, 5.02, oeil) > .05, 'pas d’éclair');   // faible à 12 m : FERRO le règle pour l'œil d'un piéton
  const l = [];
  assert.ok(F.lumieresExplosions(Fd, 5.05, oeil, l) >= 1 && l[0].power > 10, 'pas de lumière');
  sortie.length = 0; F.dessinerExplosions(Fd, sortie, 6.2, oeil, 'high');
  assert.ok(sortie.some(o => o.fxSmoke), 'pas de fumée après la boule de feu');
  assert.equal(F.eclair(Fd, 6.2, oeil), 0);
  sortie.length = 0;
  assert.equal(F.dessinerExplosions(Fd, sortie, 7.5, oeil), 0);
  assert.equal(Fd.explosions.length, 0, 'explosion finie gardée');
  for (let i = 0; i < 6; i++) F.exploser(Fd, i, 0, 0, 8, i);
  assert.equal(Fd.explosions.length, F.EXPLOSION.max);
});

// Lot F1 (liste de David, 29/11 : « anneau de l'onde de choc des explosions ») : un anneau net qui se dilate au
// sol et un anneau dans l'air autour de la boule de feu, avec fondu ; objets du moteur seuls, aucun solide PhysX.
verifier('anneau de l’onde de choc : net au sol et dans l’air, il se dilate et s’efface en fondant', () => {
  const Fd = F.creer(1), oeil = [0, 2, -14];
  assert.equal(F.dessinerExplosions(Fd, [], 5, oeil), 0, 'rien avant l’explosion');
  F.exploser(Fd, 0, 0, 0, 5, 7);
  const sortie = [];
  const n0 = F.dessinerExplosions(Fd, sortie, 5.2, oeil, 'high');
  const anneaux = sortie.filter(o => o.shape === 'ring' && Fd.anneaux.includes(o));
  assert.equal(anneaux.length, 2, 'l’anneau du sol et l’anneau de l’air');
  assert.ok(anneaux.every(o => o.fx && o.innerRatio > 0 && o.innerRatio < 1 && o.alpha > 0 && o.alpha <= .6),
    'anneaux transparents, en objet du moteur');
  const sol = anneaux.find(o => o.p[1] < .2), air = anneaux.find(o => o.p[1] >= .2);
  assert.ok(sol && air, 'un anneau au sol, un dans l’air');
  assert.ok(Math.abs(sol.p[1] - .05) < 1e-9, 'l’anneau du sol aplati au-dessus de la piste : ' + sol.p[1]);
  assert.ok(Math.abs(air.p[1] - .8) < 1e-9, 'l’anneau de l’air au centre de la boule de feu : ' + air.p[1]);
  assert.equal(sol.r[0] + sol.r[1] + sol.r[2], 0, 'l’anneau du sol est plat');
  // il se dilate et il fondu : plus grand et plus pâle à 0,35 s qu’à 0,2 s
  const r0 = sol.s[0], a0 = sol.alpha, ra0 = air.s[0], aa0 = air.alpha;
  sortie.length = 0;
  F.dessinerExplosions(Fd, sortie, 5.35, oeil, 'high');
  const ensuite = sortie.filter(o => o.shape === 'ring' && Fd.anneaux.includes(o));
  const sol5 = ensuite.find(o => o.p[1] < .2), air5 = ensuite.find(o => o.p[1] >= .2);
  assert.ok(sol5 && air5, 'les deux anneaux encore là à 0,35 s');
  assert.ok(sol5.s[0] > r0 && air5.s[0] > ra0, 'les anneaux se dilatent : ' + r0.toFixed(2) + ' → ' + sol5.s[0].toFixed(2));
  assert.ok(sol5.alpha < a0 && air5.alpha < aa0, 'les anneaux fondent');
  assert.ok(sol5.innerRatio > .8, 'l’anneau du sol s’amincit en se dilatant : ' + sol5.innerRatio);
  // l’anneau de l’air fait face à l’œil : son axe suit la direction de la boule de feu vers la caméra
  const dx = oeil[0] - 0, dy = oeil[1] - .8, dz = oeil[2] - 0, nd = Math.hypot(dx, dy, dz);
  assert.ok(Math.abs(air.r[0] - Math.acos(dy / nd)) < 1e-12 && Math.abs(air.r[1] - Math.atan2(dx, dz)) < 1e-12,
    'l’anneau de l’air face à l’œil');
  // puis s’efface avant la fin de l’explosion
  sortie.length = 0;
  F.dessinerExplosions(Fd, sortie, 6.6, oeil, 'high');
  assert.ok(!sortie.some(o => o.shape === 'ring' && Fd.anneaux.includes(o)), 'les anneaux s’effacent avant la boule de feu');
  assert.equal(Fd.anneaux.length, 2 * F.EXPLOSION.max, 'objets préparés une fois');
  // déterminisme : même graine, même âge, mêmes anneaux
  const Gd = F.creer(1), s1 = [], s2 = [];
  F.exploser(Gd, 0, 0, 0, 5, 7);
  F.dessinerExplosions(Gd, s1, 5.35, oeil, 'high');
  F.dessinerExplosions(Gd, s2, 5.35, oeil, 'high');
  const rings = (s, inst) => JSON.stringify(s.filter(o => o.shape === 'ring' && inst.anneaux.includes(o)).map(o => [o.p, o.s, o.r, o.alpha, o.innerRatio]));
  assert.ok(rings(s1, Gd).length > 2 && rings(s1, Gd) === rings(s2, Gd), 'même graine, mêmes anneaux');
  const Hd = F.creer(1), s3 = [];
  F.exploser(Hd, 0, 0, 0, 5, 8);
  F.dessinerExplosions(Hd, s3, 5.35, oeil, 'high');
  assert.notEqual(rings(s3, Hd), rings(s1, Gd), 'la graine doit agir sur l’anneau');
});

// ------------------------------------------------------------------ une vraie course
const GRAINE = 31415;
function avancer(co, cmd, secondes, ev) {
  for (let i = 0; i < Math.round(secondes / DT); i++) for (const x of B.course.pas(co, [cmd], DT)) if (ev) ev.push(x);
}
function creerCourse() {
  const trace = R.creerTrace(0, 4, GRAINE);
  const c = B.circuit.creerDepuisTrace(trace, { topologie: 'ouvert' });
  B.circuit.preparerParcours(c);
  const st = R.stationsEntre(0, c.longueur, GRAINE)[0];
  c.stands = { debut: st.debutAbs, fin: st.finAbs, garage0: st.garage0, garage1: st.garage1, cote: st.cote, vitesse: 11 };
  B.circuit.preparerStands(c);
  const co = B.course.creer(c, { mode: 'sans-fin', rivaux: 0, graine: 5, checkpoints: [{ s: 3000 }],
    humains: { noms: ['A'], locaux: [0], hote: true, enLigne: false }, sansFin: { temps: 300, bonus: 30, conso: 20 } });
  avancer(co, FREIN, 20);
  return { c, co, v: co.voitures[0], e: co.voitures[0].etat, S: c.stands };
}
const GAZ = { gaz: 1, frein: 0, embrayage: 0, derive: false, rapport: 2, marcheArriere: true };
const FREIN = { gaz: 0, frein: 1, embrayage: 0, derive: false, rapport: 2, marcheArriere: true };
function poser(e, s, d, v) { e.s = s; e.d = d; e.psi = 0; e.v = v; e.rapport = 1; e.freinRecul = 0; }

verifier('en course : moteur froid au départ, feu au plein de chauffe, puissance réduite', () => {
  const { co, e, S } = creerCourse();
  assert.equal(e.feu, 0); assert.ok(e.chauffe >= 0 && e.chauffe < .01, 'chauffe au départ : ' + e.chauffe);
  poser(e, Math.max(200, S.debut - 1500), 0, 30);
  e.chauffe = .995;
  avancer(co, GAZ, 1);
  assert.ok(e.feu > 0, 'pas de feu après une seconde pied au plancher à 0,995 de chauffe');
  // la voiture en feu va moins vite qu'une voiture saine, au même endroit
  const sain = creerCourse();
  poser(e, Math.max(200, S.debut - 1500), 0, 30); e.feu = 1; e.brasier = 0;
  poser(sain.e, Math.max(200, sain.S.debut - 1500), 0, 30);
  avancer(co, GAZ, 3); avancer(sain.co, GAZ, 3);
  assert.ok(e.v < sain.e.v - 1, 'en feu ' + e.v.toFixed(1) + ' m/s, saine ' + sain.e.v.toFixed(1));
});

verifier('en course : la voiture que mène l’ordinateur ne chauffe pas', () => {
  const { co, e, S } = creerCourse();
  co.sansFin.essenceLibre = true;
  poser(e, Math.max(200, S.debut - 1500), 0, 30);
  e.chauffe = .5;
  avancer(co, GAZ, 3);
  assert.equal(e.chauffe, .5);
});

verifier('en course : un brasier tenu trop longtemps perd la voiture (cause « feu »)', () => {
  const { co, v, e, S } = creerCourse();
  poser(e, Math.max(200, S.debut - 1500), 0, 0);
  e.chauffe = 1; e.feu = 1; e.brasier = P.brasier - .5;
  const ev = [];
  avancer(co, FREIN, 1, ev);
  const el = ev.find(x => x.type === 'elimine' && x.id === v.id);
  assert.ok(el && el.cause === 'feu' && v.sansFin.cause === 'feu', 'cause : ' + (el && el.cause));
  // la voiture saute, une fois
  assert.equal(ev.filter(x => x.type === 'explosion' && x.id === v.id).length, 1);
  assert.ok(e.feu > 0, 'l’épave doit continuer de brûler');
  // moteur mort : même pied au plancher, l'épave ralentit et s'arrête
  e.v = 25; avancer(co, GAZ, 6);
  assert.ok(Math.abs(e.v) < 1, 'l’épave roule encore à ' + e.v.toFixed(1) + ' m/s');
});

verifier('en course : au box, le feu s’éteint et le moteur refroidit pendant le service', () => {
  const { co, v, e, S } = creerCourse();
  poser(e, S.garage0 + 2, S.dBox, 0);
  e.chauffe = 1; e.feu = .7; e.brasier = 0;
  const ev = [];
  let service = null, poudre = false;
  for (let i = 0; i < Math.round(100 / DT); i++) {
    const reste = B.circuit.ecart(co.c, e.s, S.sBox);
    for (const x of B.course.pas(co, [service || reste <= 1.2 ? FREIN : GAZ], DT)) {
      ev.push(x);
      if (x.type === 'stand' && x.phase === 'service') service = x;
    }
    poudre ||= !!e.stands?.poudre;
    if (e.stands?.phase==='service' && (e.feu>0 || e.stands.poudre))
      assert.equal(e.carburant,e.stands.carburantAvant,'pas de plein pendant les flammes ou la poudre');
    if (e.stands?.repare) break;
  }
  assert.ok(service, 'pas de service');
  assert.ok(poudre, 'les extincteurs n’ont rien craché');
  assert.ok(e.stands?.repare,'service mené au feu vert');assert.equal(F.puissance(e),1);
  assert.equal(e.feu, 0, 'feu après le service : ' + e.feu);
  assert.ok(e.chauffe < .05, 'chauffe après le service : ' + e.chauffe.toFixed(3));
  assert.equal(v.sansFin.elimine, false);
});

verifier('foyers : toujours ceux de la monoplace, même avec une liste propre', () => {
  assert.equal(F.foyers({}), F.FOYERS_MONOPLACE);
  assert.equal(F.foyers({ foyersFeu: [] }), F.FOYERS_MONOPLACE);
  const avant = [[1.55, .62, 0]];
  assert.equal(F.foyers({ foyersFeu: avant }), F.FOYERS_MONOPLACE);
  const Fd = F.creer(1), sortie = [];
  assert.equal(F.dessiner(Fd, sortie, [{ etat: { feu: 1, v: 20 }, foyersFeu: [] }], [{ x: 0, y: 0, z: 0, cap: 0 }], 1), F.OBJETS_PAR_VOITURE);
  assert.ok(sortie.every(o => o.p.every(Number.isFinite)));
});

verifier('traînée du brasier lancé à fond : la réserve ne recycle aucune bouffée encore en vie', () => {
  charger('traces.js');
  const T = B.traces, fx = T.creer(1, 5), R0 = 400;
  const et = { s: 0, d: 0, v: 75, beta: 0, bond: 0, surface: 'piste', choc: 0, chauffe: 1, feu: 1, roues: [0, 1, 2, 3].map(() => ({ glisse: 0 })) };
  const co = { c: { longueur: 2 * Math.PI * R0 }, voitures: [{ etat: et }] }, poses = [{ x: R0, y: 0, z: 0, cap: Math.PI / 2, tangage: 0, roulis: 0 }];
  let pic = 0;
  for (let i = 0; i < Math.round(5 / DT); i++) {
    et.s += et.v * DT;
    const a = et.s / R0, p = poses[0];
    p.x = R0 * Math.cos(a); p.z = R0 * Math.sin(a); p.cap = a + Math.PI / 2;
    T.pas(fx, co, poses, 0, DT, null);
    let vivantes = 0;
    for (const f of fx.fumeesMoteur) if (f.actif) vivantes++;
    if (vivantes > pic) pic = vivantes;
  }
  assert.ok(pic > 100, 'traînée trop maigre : ' + pic + ' bouffées');
  assert.ok(pic < fx.fumeesMoteur.length, 'réserve pleine : ' + pic + ' / ' + fx.fumeesMoteur.length);
});

verifier('santé : 1 sans feu, la chauffe seule n’abîme rien ; le feu l’entame comme la puissance, le brasier la mène à 0', () => {
  assert.equal(F.sante({ chauffe: 0, feu: 0, brasier: 0 }), 1);
  assert.equal(F.sante({ chauffe: 1, feu: 0, brasier: 0 }), 1, 'la chauffe seule n’abîme rien');
  const petite = { chauffe: 1, feu: P.feuInitial, brasier: 0 };
  assert.ok(F.sante(petite) < 1, 'en feu, la santé n’est plus entière');
  assert.ok(Math.abs(F.sante(petite) - F.puissance(petite)) < 1e-12, 'avant le brasier, elle suit la puissance');
  assert.ok(Math.abs(F.sante({ chauffe: 1, feu: 1, brasier: 0 }) - (1 - P.perte)) < 1e-12);
  let avant = 1 - P.perte;
  for (const b of [1, 5, 10, 14.9]) {
    const s = F.sante({ chauffe: 1, feu: 1, brasier: b });
    assert.ok(s < avant && s > 0, 'brasier ' + b + ' s : ' + s); avant = s;
  }
  assert.equal(F.sante({ chauffe: 1, feu: 1, brasier: P.brasier }), 0, 'à la voiture perdue, plus rien');
  assert.equal(F.sante({ chauffe: 1, feu: 1, brasier: P.brasier + 3 }), 0);
  // en roulant pied au plancher : elle ne remonte jamais tant que le feu brûle, et tombe à 0 avec le brasier
  const e = { chauffe: 1, feu: P.feuInitial, brasier: 0 };
  let pire = F.sante(e);
  rouler(e, 1, 60, 40, () => { const s = F.sante(e); assert.ok(s <= pire + 1e-12, 'la santé remonte : ' + s); pire = s; });
  assert.equal(F.sante(e), 0);
});

// ------------------------------------------------------------------ gros chocs (David, 29/11 : « lors de gros crash
// aussi ça doit péter bruler etc »)
verifier('gros choc : la casse met le feu, plus grand quand le choc est plus violent ; le plus violent fait sauter la voiture', () => {
  const e = { chauffe: .2, feu: 0, brasier: 0 };
  assert.equal(F.enflammer(e, P.chocFeu - .1), false);
  assert.equal(e.feu, 0); assert.ok(!e.feuChoc);
  assert.equal(F.enflammer(e, P.chocFeu), false);
  assert.ok(Math.abs(e.feu - P.feuChoc) < 1e-12 && e.feuChoc === true, 'feu à la casse : ' + e.feu);
  const plus = { feu: 0 };
  F.enflammer(plus, (P.chocFeu + P.chocExplosion) / 2);
  assert.ok(plus.feu > P.feuChoc && plus.feu < 1, 'feu au milieu : ' + plus.feu);
  const saute = { feu: 0 };
  assert.equal(F.enflammer(saute, P.chocExplosion), true);
  assert.equal(saute.feu, 1);
  // un second choc, moins fort, ne fait pas baisser le feu
  F.enflammer(saute, P.chocFeu); assert.equal(saute.feu, 1);
  // un feu moteur déjà pris reste un feu moteur, grandi, avec son brasier
  const moteur = { chauffe: 1, feu: .2, brasier: 3 };
  F.enflammer(moteur, P.chocExplosion - .5);
  assert.ok(!moteur.feuChoc && moteur.feu > .2 && moteur.brasier === 3);
  assert.equal(F.enflammer(null, 50), false);
  assert.equal(F.enflammer({ feu: 0 }, NaN), false);
});

verifier('à l’arrêt hors du box, le feu du choc gagne ; la poudre seule ne répare pas le moteur', () => {
  const e={};F.enflammer(e,P.chocFeu);
  const debut=e.feu, puissance=F.puissance(e);
  for(let i=0;i<10/DT;i++) F.bruler(e,DT,0);
  assert.ok(e.feu>debut && F.puissance(e)<puissance);
  let saute=0;
  for(let i=0;i<45/DT;i++) if(F.bruler(e,DT,0)&&!saute) saute=10+i*DT;
  assert.equal(e.feu,1);assert.ok(Math.abs(F.puissance(e)-P.secours)<1e-10);
  // David, 22/12 : le feu que le box n'éteint pas à temps fait sauter la voiture, et le dit au pas où elle saute
  const attendu=(1-P.feuChoc)/(P.feuCroit*P.feuLent)+P.brasierCircuit;
  assert.ok(Math.abs(saute-attendu)<.1,'explosion à '+saute.toFixed(1)+' s au lieu de '+attendu.toFixed(1));
  const st={t:0,feuAvant:e.feu};
  for(let i=0;i<6/DT;i++){st.t+=DT;F.eteindre(e,st,DT);}
  assert.equal(e.feu,0);assert.equal(e.feuChoc,false);
  assert.ok(Math.abs(F.puissance(e)-P.secours)<1e-10,'une intervention interrompue garde la perte de puissance');
  F.reparer(e);assert.equal(F.puissance(e),1);
});

// course ordinaire sur un circuit fermé, grille et feux passés
function courseOrdinaire(rivaux) {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const co = B.course.creer(c, { mode: 'course', graine: 42, rivaux });
  for (let i = 0; i < Math.round(12 / DT) && co.phase !== 'course'; i++) B.course.pas(co, [FREIN], DT);
  assert.equal(co.phase, 'course');
  return co;
}
// lancée à 250 km/h, le nez à 40° vers le rail droit : rend les événements du choc
function droitAuRail(co, v, secondes = 1) {
  const e = v.etat, ev = [];
  e.v = 70; e.psi = .7; e.beta = 0; e.omega = 0; e.d = 0; e.immunite = 0;
  for (let i = 0; i < Math.round(secondes / DT); i++) for (const x of B.course.pas(co, [GAZ], DT)) ev.push(x);
  return ev;
}
verifier('en course sans éjection : un gros choc au rail fait sauter la voiture, qui revient en piste neuve et éteinte', () => {
  const co = courseOrdinaire(0), v = co.joueur, e = v.etat;
  const ev = droitAuRail(co, v);
  const casse = ev.find(x => x.type === 'casse' && x.id === v.id);
  assert.ok(casse, 'pas de casse : ' + ev.filter(x => x.id === v.id).map(x => x.type + (x.force ? ' ' + x.force.toFixed(1) : '')).join(', '));
  assert.ok(casse.force >= P.chocExplosion, 'choc de ' + casse.force.toFixed(1) + ' m/s');
  const ex = ev.filter(x => x.type === 'explosion' && x.id === v.id);
  assert.equal(ex.length, 1, 'explosions : ' + ex.length);
  assert.ok(ex[0].choc && ex[0].force === casse.force);
  assert.ok(e.feuChoc && e.feu > .9, 'feu ' + e.feu);
  // remise en piste : rien ne brûle plus, sinon la voiture sauterait de nouveau sans nouveau choc
  const suite = [];
  for (let i = 0; i < Math.round(40 / DT); i++) for (const x of B.course.pas(co, [FREIN], DT)) if (x.id === v.id) suite.push(x.type);
  assert.ok(!e.recuperation, 'toujours en récupération');
  assert.equal(e.feu, 0); assert.equal(F.puissance(e), 1); assert.equal(B.degats.sante(v.degats), 1);
  assert.ok(!suite.includes('explosion'), 'seconde explosion sans choc');
  assert.equal(v.abandon, false);
});

verifier('en course : la voiture que mène l’ordinateur brûle aussi après un gros choc, et ralentit', () => {
  const co = courseOrdinaire(1), r = co.voitures.find(v => !v.joueur), e = r.etat;
  const ev = droitAuRail(co, r);
  assert.ok(ev.some(x => x.type === 'casse' && x.id === r.id), 'pas de casse');
  assert.ok(e.feu > 0 && e.feuChoc);
  for (let i = 0; i < Math.round(2 / DT); i++) B.course.pas(co, [FREIN], DT);
  assert.ok(r._commandeFeu && r._commandeFeu.gaz <= (1 - P.perte * e.feu) + 1e-9, 'gaz ' + (r._commandeFeu && r._commandeFeu.gaz));
});

verifier('le pair reçoit le feu du propriétaire et reprend le même moteur dégradé après sa déconnexion', () => {
  charger('reseau.js');
  const envoyer=B.reseau.stands.joindre, lire=B.reseau.stands.lire;
  const source=courseOrdinaire(1), cible=courseOrdinaire(1), e=source.voitures[1].etat, distant=cible.voitures[1].etat;
  F.enflammer(e,P.chocFeu);F.bruler(e,1,1);
  const packet={voitures:[[0],[1]]};envoyer(packet,source);
  lire(packet,cible,[0]);assert.equal(distant.feu,undefined,'une ligne non autorisée ne déclenche pas de feu');
  lire(packet,cible,[1]);assert.equal(distant.feu,e.feu);assert.equal(distant.integriteMoteur,e.integriteMoteur);
  assert.equal(distant.feuChoc,true);
  F.bruler(e,DT,0);F.bruler(distant,DT,0);assert.equal(F.puissance(e),F.puissance(distant));
  const malforme=structuredClone(packet);malforme.moteurs[1][1]=NaN;
  lire(malforme,cible,[1]);assert.ok(Number.isFinite(distant.integriteMoteur));
  e.feu=0;e.feuChoc=false;F.reparer(e);envoyer(packet,source);lire(packet,cible,[1]);
  assert.equal(distant.feu,0);assert.equal(F.puissance(distant),1);
});

console.log(n + ' contrôles du feu moteur passés');
