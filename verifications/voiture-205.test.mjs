// 205 GTI de David (modeles/peugeot-205-gti/, révision 6) : données du jeu à jour du modèle, listes de rendu, aiguilles
// des six cadrans selon la règle du modèle (integration.py, instrument_rotation), vue du siège, monoplace inchangée.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {surface, trianglesObjet, pointsIntersections} from '../tools/qualification/pilote-surfaces.mjs';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const c = vm.createContext({ console, atob: s => Buffer.from(s, 'base64').toString('binary') });
vm.runInContext('globalThis.window=globalThis;', c);
for (const file of ['moteur/renderer.js', 'carene.js', 'main.js', 'humain-donnees.js', 'humain-corps.js',
  'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'chaussee.js', 'conduite.js', 'cockpit-matieres.js', 'voiture.js',
  'voiture-205-data.js', 'voiture-205.js', 'echappement.js'])
  vm.runInContext(fs.readFileSync(path.join(racine, 'src', file), 'utf8'), c, { filename: file });
const B = c.BITUME, V = B.voiture, G = B.voiture205, D = B.donnees205;
const dossier = path.join(racine, 'modeles', 'peugeot-205-gti');
const meta = JSON.parse(fs.readFileSync(path.join(dossier, 'modele.json'), 'utf8'));

const proche = (a, b, e, quoi) => assert(Math.abs(a - b) <= e, `${quoi} : ${a} au lieu de ${b} (± ${e})`);
const ecartAngle = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const unitaire = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
// angle dans le plan du cadran, compté depuis 3 h vers 12 h pour le conducteur (axe tourné vers lui) : la droite du
// cadran est z (vers la droite de la voiture) rendu perpendiculaire à l'axe, le haut axe × droite
function angleDansCadran(d, axe) {
  const droite = unitaire([0, 1, 2].map(k => [0, 0, 1][k] - point([0, 0, 1], axe) * axe[k])), haut = croix(axe, droite);
  return Math.atan2(point(d, haut), point(d, droite)) * 180 / Math.PI;
}
// règle du modèle écrite à part, en quaternions comme integration.py : projeté, puis rotation de l'axe local
function rotationModele(a, valeur) {
  const X = a.valeurs, Y = a.angles, v = Math.min(X[X.length - 1], Math.max(X[0], valeur));
  let cible = Y[Y.length - 1];
  for (let i = 0; i < X.length - 1; i++) if (v <= X[i + 1]) { cible = Y[i] + (v - X[i]) / (X[i + 1] - X[i]) * (Y[i + 1] - Y[i]); break; }
  const projete = angle => { const r = angle * Math.PI / 180, p = Math.atan2(a.echelle * Math.sin(r), Math.cos(r)) * 180 / Math.PI; return p + 360 * Math.round((angle - p) / 360); };
  const demi = (projete(cible) - projete(a.repos)) * Math.PI / 360, s = Math.sin(demi);
  return { q: [a.axe[0] * s, a.axe[1] * s, a.axe[2] * s, Math.cos(demi)], cible, vrai: projete(cible) };
}
const tourner = (q, v) => {   // q · v · q⁻¹
  const [x, y, z, w] = q, t = croix([x, y, z], v).map(u => 2 * u), u = croix([x, y, z], t);
  return [0, 1, 2].map(k => v[k] + w * t[k] + u[k]);
};
// pointe de la lame au repos, dans le repère de l'aiguille : le sommet le plus loin du pivot
function pointe(a) {
  const f = G.FORMES.cockpit[a.partie].find(x => x.groupe === 'aiguilles');
  assert(f, 'lame de ' + a.id);
  let meilleur = null;
  for (const tri of f.tri) for (let k = 0; k < 3; k++) {
    const p = tri[k].map((x, i) => f.centre[i] + x * f.taille[i]);
    if (!meilleur || Math.hypot(...p) > Math.hypot(...meilleur)) meilleur = p;
  }
  return meilleur;
}

test('données du jeu tirées du modèle présent dans le dépôt (relancer tools/preparer-205.mjs sinon)', () => {
  const octets = fs.readFileSync(path.join(dossier, 'peugeot-205-gti.ferro.json.gz'));
  assert.equal(D.source.fichier, 'modeles/peugeot-205-gti/peugeot-205-gti.ferro.json.gz');
  assert.equal(D.source.sha256, createHash('sha256').update(octets).digest('hex'), 'src/voiture-205-data.js en retard sur le modèle');
  assert.equal(D.source.revision, meta.asset_revision);
  assert.equal(D.couleurs.length, 6);
  for (const n of ['cockpit', 'complet', 'moyen', 'simple']) assert(D.triangles[n] > 0, 'niveau ' + n);
  assert(D.triangles.simple < D.triangles.moyen && D.triangles.moyen < D.triangles.complet, 'niveaux décroissants');
});

test('surfaces ouvertes doublées au chargement : faces retournées, normales opposées', () => {
  let doublees = 0;
  for (const pc of D.pieces) {
    if (!pc.doubles) continue;
    const f = G.FORMES[pc.niveau][pc.partie].find(x => x.groupe === pc.groupe), quoi = pc.niveau + ' ' + pc.partie + ' ' + pc.groupe;
    assert.equal(f.triangles, pc.triangles + pc.doubles, quoi);
    for (const j of [0, pc.doubles - 1]) {
      const a = f.tri[j], b = f.tri[pc.triangles + j];
      assert(b[0] === a[0] && b[1] === a[2] && b[2] === a[1], quoi + ' : sens opposé');
      for (const [k, l] of [[3, 3], [4, 5], [5, 4]]) for (let x = 0; x < 3; x++) assert.equal(b[k][x], -a[l][x], quoi + ' : normale opposée');
    }
    doublees += pc.doubles;
  }
  assert(doublees > 0, 'des surfaces ouvertes à doubler');
  // vitres (leurs deux feuillets) et inscriptions (vues de face) restent simples
  assert(!D.pieces.some(p => p.doubles && (p.partie === 'vitres' || p.partie === 'inscriptions')));
});

test('listes de rendu : aiguilles au repos vues du dehors, à part vues du siège', () => {
  const mod = G.modele({ teinte: 'bleu-topaze' });
  for (const liste of ['corps', 'moyens', 'simples', 'epave', 'interieur']) assert(mod[liste].length > 0, liste);
  assert(mod.corps.some(p => p.shape.includes('-complet-aiguilles-')), 'aiguilles au repos dans la voiture vue de près');
  assert(!mod.interieur.some(p => p.shape.includes('aiguille')), 'vue du siège : les aiguilles ne sont pas figées dans l’habitacle');
  if (meta.asset_revision >= 6) {
    // tableaux recopiés hors du contexte du jeu (prototypes différents)
    assert.deepEqual(Array.from(mod.aiguilles, a => a.pieces.length), [2, 2, 2, 2, 2, 2], 'six aiguilles, lame et moyeu');
    assert.deepEqual(Array.from(G.AIGUILLES, a => a.id).sort(), ['fuel', 'oil_pressure', 'oil_temperature', 'speedometer', 'tachometer', 'water_temperature']);
  }
  const monoplace = V.modele({ couleur: [.82, .12, .08], combinaison: [.88, .84, .72], numero: 27 });
  assert.equal(monoplace.aiguilles, undefined, 'la monoplace garde son habitacle procédural');
});

test('aiguilles : repos du modèle, règle de rotation et sens des cadrans', () => {
  assert.equal(G.AIGUILLES.length, meta.asset_revision >= 6 ? 6 : 0);
  const M = new Float64Array(9);
  for (const a of G.AIGUILLES) {
    const d = pointe(a), I = meta.instruments.find(x => x.id === a.id);
    assert(I, 'cadran décrit dans modele.json : ' + a.id);
    assert.deepEqual([...a.valeurs], I.value_knots); assert.deepEqual([...a.angles], I.angle_knots_degrees);
    proche(a.repos, I.rest_angle_degrees, 1e-9, 'repos ' + a.id);
    // la lame, un triangle seul, fait face au conducteur (FERRO élimine les faces arrière)
    const lame = G.FORMES.cockpit[a.partie].find(x => x.groupe === 'aiguilles'), [p0, p1, p2] = lame.tri[0].slice(0, 3).map(s => s.map((x, i) => x * lame.taille[i]));
    assert(point(croix(p1.map((x, i) => x - p0[i]), p2.map((x, i) => x - p0[i])), a.axe) > 0, 'lame de ' + a.id + ' tournée vers le conducteur');
    // la lame du modèle est posée à son angle de repos (projeté dans le plan du cadran)
    assert(ecartAngle(angleDansCadran(d, a.axe), G.projete(a, a.repos)) < 2, `${a.id} : lame à ${angleDansCadran(d, a.axe).toFixed(1)}°, repos ${a.repos}°`);
    for (let i = 0; i <= 8; i++) {
      const v = a.valeurs[0] + (a.valeurs[a.valeurs.length - 1] - a.valeurs[0]) * i / 8, ref = rotationModele(a, v);
      proche(G.angleImprime(a, v), ref.cible, 1e-9, a.id + ' imprimé à ' + v);
      // même rotation que la règle du modèle, et la pointe tombe sur la graduation visée
      V.matriceAiguille(M, a.m, a.axe, G.angleAiguille(a, v));
      const p = [0, 1, 2].map(k => M[k] * d[0] + M[3 + k] * d[1] + M[6 + k] * d[2]), q = tourner(ref.q, d);
      for (let k = 0; k < 3; k++) proche(p[k], q[k], 1e-9, a.id + ' rotation à ' + v);
      assert(ecartAngle(angleDansCadran(p, a.axe), ref.vrai) < 2, `${a.id} à ${v} ${a.unite} : pointe à ${angleDansCadran(p, a.axe).toFixed(1)}°, graduation ${ref.vrai.toFixed(1)}°`);
    }
  }
  if (!G.AIGUILLES.length) return;
  // compteur : 0 en bas à gauche, 110 km/h en haut, 220 en bas à droite (sens des aiguilles d'une montre)
  const compteur = G.AIGUILLES.find(a => a.id === 'speedometer'), d = pointe(compteur), dir = v => {
    V.matriceAiguille(M, compteur.m, compteur.axe, G.angleAiguille(compteur, v));
    return angleDansCadran([0, 1, 2].map(k => M[k] * d[0] + M[3 + k] * d[1] + M[6 + k] * d[2]), compteur.axe);
  };
  assert(ecartAngle(dir(0), 225) < 2 && ecartAngle(dir(110), 90) < 2 && ecartAngle(dir(220), -45) < 2, [dir(0), dir(110), dir(220)].join(' '));
  assert(G.angleAiguille(compteur, 50) < 0, 'la vitesse fait tourner l’aiguille dans le sens des aiguilles d’une montre');
  // compte-tours : le régime de la 205 elle-même (lot G4), jamais sous son ralenti, jusqu'à sa coupure
  const P = B.conduite.PARAMS_205;
  proche(G.regime205(0), 900, 1e-9, 'ralenti'); proche(G.regime205(P.ralenti), 900, 1e-9, 'ralenti');
  proche(G.regime205(6200), 6200, 1e-9, 'zone rouge'); proche(G.regime205(P.maxUtile), 6900, 1e-9, 'coupure');
});

test('vue du siège : chaque aiguille posée sur son pivot, tournée selon l’état du cockpit', () => {
  if (!G.AIGUILLES.length) return;
  const geometrie = c.FRender.shared.geometry(false), mod = G.modele({ teinte: 'rouge-vallelunga' });
  const pose = { p: [10, 2, -3], cap: .7, tangage: .02, roulis: -.01, braquage: 0, roule: 0, v: 0 };
  const etat = { regime: B.conduite.PARAMS_205.maxUtile, kmh: 110, volant: 0, braquage: 0, rapport: 3, casse: false };
  const sortie = []; V.cockpit(mod, pose, sortie, etat);
  const M = V.attitude(pose.cap, pose.tangage, pose.roulis);   // M[a] : axe a de la voiture dans le monde
  for (const [i, a] of G.AIGUILLES.entries()) {
    const objets = sortie.filter(o => mod.aiguilles[i].pieces.some(p => p.shape === o.shape));
    assert.equal(objets.length, 2, 'lame et moyeu de ' + a.id);
    const pivot = [0, 1, 2].map(k => pose.p[k] + point(a.o, [M[0][k], M[1][k], M[2][k]]));
    for (const o of objets) for (let k = 0; k < 3; k++) proche(o.p[k], pivot[k], 1e-9, a.id + ' sur son pivot');
    const lame = objets.find(o => o.shape.endsWith('-aiguilles')), r = geometrie.ranges[lame.shape], E = V.euler(...lame.r);
    assert(r, 'lame enregistrée auprès de FERRO');
    let loin = null;
    for (let j = r.offset / 4; j < r.offset / 4 + r.count; j++) {
      const n = geometrie.indices[j] * 6, l = Array.from(geometrie.vertices.slice(n, n + 3));
      const p = [0, 1, 2].map(k => l.reduce((s, x, b) => s + x * lame.s[b] * E[b][k], 0));
      if (!loin || Math.hypot(...p) > Math.hypot(...loin)) loin = p;
    }
    const attendu = G.projete(a, G.angleImprime(a, a.lire(etat)));
    // angle lu dans le repère de la voiture : la pose du cockpit ne change rien au cadran
    const local = [0, 1, 2].map(k => point(loin, [M[k][0], M[k][1], M[k][2]]));
    assert(ecartAngle(angleDansCadran(local, a.axe), attendu) < 2, `${a.id} : ${angleDansCadran(local, a.axe).toFixed(1)}° au lieu de ${attendu.toFixed(1)}°`);
  }
  // casse : plus d'aiguilles (la voiture est une épave)
  const epave = []; V.cockpit(mod, pose, epave, Object.assign({}, etat, { casse: true }));
  assert(!epave.some(o => o.shape.includes('aiguille_')), 'épave sans aiguilles');
});

test('feu : foyers posés sur le capot, entre le pied du pare-brise et les phares, et portés par le modèle', () => {
  const F = G.FOYERS_FEU;
  assert(F.length >= 3, 'foyers : ' + F.length);
  for (const [x, y, z] of F) {
    assert(x > .75 && x < 1.84, 'foyer hors du capot en x : ' + x);
    assert(y > .78 && y < .96, 'foyer hors du capot en hauteur : ' + y);
    assert(Math.abs(z) < .6, 'foyer hors du capot en z : ' + z);
  }
  assert.strictEqual(G.modele({ teinte: 'bleu-topaze' }).foyersFeu, F);
});

test('optique arrière de la 205 : les freins allument les cabochons et leurs stries, puis rendent leur couleur', () => {
  const mod = G.modele({teinte:'bleu-topaze'});
  const pose = {p:[0,0,0], cap:0, tangage:0, roulis:0, roule:0, braquage:0};
  for (const detail of ['complet', 'moyen']) {
    const formes = G.FORMES[detail].optiquesArriere;
    for (const groupe of ['stop','striesStop','antibrouillard','clignotantArriere','recul','fondOptique'])
      assert(formes.some(f => f.groupe === groupe), detail + ' ' + groupe);
    const freins = formes.filter(f => ['stop','striesStop'].includes(f.groupe));
    assert(freins.every(f => f.triangles > 8));
    const arret = []; pose.feuStop = false; V.poser(mod, pose, arret, {detail});
    const couleurRepos = new Map(formes.map(f => [f.nom, [...arret.find(o => o.shape === f.nom).color]]));
    for (const freiner of [true,false]) {
      const objets = []; pose.feuStop = freiner; V.poser(mod, pose, objets, {detail});
      for (const f of formes) {
        const o = objets.find(objet => objet.shape === f.nom);
        if (freiner && freins.includes(f)) assert(o.emissive > 1, f.groupe);
        else { assert(!o.emissive, f.groupe); assert.deepEqual([...o.color], couleurRepos.get(f.nom)); }
      }
    }
  }
});

test('veilleuses, stop et recul suivent leurs circuits et laissent les prismes visibles', () => {
  const mod = G.modele({teinte:'rouge-vallelunga'});
  const ev = {p:[0,0,0], cap:0, tangage:0, roulis:0, roule:0, braquage:0};
  for (const detail of ['complet','moyen']) {
    const poser = (route, frein, recul) => {
      Object.assign(ev, {feuxRoute:route, feuStop:frein, marcheArriere:recul});
      const o = []; V.poser(mod, ev, o, {detail});
      return Object.fromEntries(o.filter(x => /^bitume-205-(complet|moyen)-(optiquesArriere|caisse)-/.test(x.shape))
        .map(x => [x.shape.split('-').pop(), x.emissive || 0]));
    };
    const repos = poser(0,false,false), nuit = poser(1,false,false);
    const frein = poser(1,true,false), recul = poser(0,false,true);
    assert.equal(repos.stop + repos.phare + repos.recul, 0);
    assert(nuit.phare > 1 && nuit.stop > 0 && nuit.striesStop > nuit.stop && !nuit.recul);
    assert(frein.striesStop > frein.stop && frein.stop > nuit.striesStop && !frein.antibrouillard);
    assert(recul.recul > 1 && !recul.stop && !recul.phare && !recul.clignotantArriere);
    ev.salissure = .9;
    assert(poser(1,true,false).stop < frein.stop, 'la boue masque une partie de la lumière');
    ev.salissure = 0;
    assert.deepEqual(poser(0,false,false), repos);
  }
});

test('la prise de volant réduite garde une surface fermée dans les deux mains', () => {
  const lire = x => new Uint16Array(Uint8Array.from(Buffer.from(x, 'base64')).buffer);
  const base = lire(B.main.donneesGant.i), coins = lire(D.coinsGantMoyen);
  assert(coins.length < base.length/4);
  const aretes = new Map();
  for (let t = 0; t < coins.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = base[coins[t+k]], b = base[coins[t+(k+1)%3]];
    assert.notEqual(a,b);
    const cle = Math.min(a,b)*65536+Math.max(a,b);
    aretes.set(cle,(aretes.get(cle)||0)+1);
  }
  assert([...aretes.values()].every(n => n===2));
  const mod = G.modele({}), ev = {p:[0,0,0],cap:0,roule:0,tangage:0,roulis:0,braquage:.22};
  for (const detail of ['moyen', 'complet', 'moyen']) {
    const o = []; V.poser(mod,ev,o,{detail});
    assert.equal(o.filter(p=>p.shape.startsWith('bitume-main-gant-')).length,2);
    assert.equal(o.filter(p=>p.shape.endsWith('-205-moyen')).length, detail==='moyen' ? 2 : 0);
  }
});

test('pilote assis à gauche, mains mobiles sur le volant, tête visible de dehors et habitacle vide après évacuation', () => {
  const mod = G.modele({teinte:'rouge-vallelunga'}), pilote = mod.conducteur;
  const pose = {p:[0,0,0], cap:0, tangage:0, roulis:0, roule:0, braquage:0};
  const gant = pilote.mains[0].shape, tete = pilote.tete[0].shape;
  function objets(cockpit, angle, dehors = false) {
    const sortie = []; pose.braquage=angle; pose.pilote={dehors};
    if (cockpit) V.cockpit(mod, pose, sortie, {braquage:angle,regime:900,kmh:0,rapport:1});
    else V.poser(mod, pose, sortie, {detail:'complet'});
    return sortie;
  }
  assert(mod.oeil[2] < 0); assert.equal(pilote.mains.length, 2);
  const profil = objets(false,0); assert(profil.some(o => o.shape === tete));
  assert(pilote.mains.every(main => profil.some(o => o.shape === main.shape)));
  const dedans = objets(true,0); assert(!dedans.some(o => o.shape === tete));
  const neutre = [...dedans.find(o => o.shape === gant).p];
  const tourne = objets(true,.18).find(o => pilote.mains[0].prises.some(f=>f.shape===o.shape));
  assert(Math.hypot(...tourne.p.map((x,i) => x-neutre[i])) > .03);
  for (const cockpit of [true,false]) assert(!objets(cockpit,0,true).some(o => o.shape === gant || o.shape === tete));
  assert(!mod.epave.some(p => p.pilote));
});

test('205 : coude articulé, doigts déliés au passage et reprise du volant dans les deux vues', () => {
  const mod = G.modele({teinte:'bleu-topaze'}), v = {p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:.04};
  function poses(passage, cockpit) {
    const objets = [], etat = { passage, braquage:.04, rapport:3, kmh:80 };
    v.pilote = etat;
    if (cockpit) V.cockpit(mod,v,objets,etat); else V.poser(mod,v,objets,{detail:'complet'});
    const p = o => Array.from(o.p), ref = mod.conducteur.mains.find(m => m.cote>0);
    return { g: p(objets.find(o => mod.conducteur.mains[0].prises.some(f=>f.shape===o.shape))),
      d: p(objets.find(o => o.shape === ref.shape || ref.prises.some(f => f?.shape === o.shape))),
      manches: objets.filter(o => o.shape.startsWith('bitume-205-manche-avant-bras-')).map(o => o.s[1]) };
  }
  const dist = (a,b) => Math.hypot(...a.map((x,i)=>x-b[i]));
  // Section des vrais triangles du thorax à la hauteur et à la largeur de chaque
  // épaule. Les deux articulations doivent se trouver à l’intérieur du tissu.
  const thorax = V.FORMES['pilote-buste-205'];
  for (const [x,y,z] of mod.conducteur.epaules) {
    const coupes = [];
    for (const t of thorax.tri) {
      const [a,b,c] = t.slice(0,3).map(p => p.map((v,i) => v*thorax.taille[i] + thorax.centre[i]));
      const dy = y-a[1], dz = z-mod.oeil[2]-a[2], by = b[1]-a[1], bz=b[2]-a[2], cy=c[1]-a[1], cz=c[2]-a[2];
      const det=by*cz-bz*cy; if(Math.abs(det)<1e-10) continue;
      const u=(dy*cz-dz*cy)/det, v=(by*dz-bz*dy)/det;
      if(u>=0 && v>=0 && u+v<=1) coupes.push(a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]));
    }
    assert(coupes.length>=2 && Math.min(...coupes)<x-.018 && x+.018<Math.max(...coupes));
  }
  let avant;
  for (let k=0; k<=100; k++) {
    const t = k/100, vue = poses(t,true), ext = poses(t,false);
    assert.deepEqual(vue,ext);
    assert.equal(vue.manches.length,2);
    assert(vue.manches.every(l => Math.abs(l - .285) < .012));
    if (avant) assert(dist(vue.d,avant.d) < .031);
    assert(dist(vue.g,poses(0,true).g) < 1e-8);
    if (k===50) assert(dist(vue.d,mod.conducteur.pommeau)<.075);
    if (k===100) assert(dist(vue.d,poses(0,true).d)<1e-8);
    avant=vue;
  }
});

test('la colonne garde son inclinaison et le motif du volant tourne en vues cockpit, complète et moyenne', () => {
  const mod=G.modele({teinte:'bleu-topaze'});
  for(const detail of ['cockpit','complet','moyen']) for(const cap of [0,Math.PI/2,-Math.PI/2,Math.PI,.71]) {
    const pose={p:[0,0,0],cap,tangage:cap===.71?.12:0,roulis:cap===.71?-.08:0,roule:0};
    const M=V.attitude(pose.cap,pose.tangage,pose.roulis), attendu=V.mul(M,G.VOLANT_M[1]);
    const originale=V.mul(M,G.VOLANT_M[0]);
    for(const braquage of [0,.05,-.09]){
      const objets=[];pose.braquage=braquage;
      if(detail==='cockpit')V.cockpit(mod,pose,objets,{braquage,regime:900,kmh:0,rapport:1});else V.poser(mod,pose,objets,{detail});
      const o=objets.find(o=>o.shape===G.FORMES[detail].volant[0].nom), axes=V.euler(...o.r);
      assert(Math.hypot(...axes[1].map((x,i)=>x-attendu[i]))<1e-5);
      const dot=axes[0].reduce((v,x,i)=>v+x*originale[i],0);
      assert(Math.abs(dot-Math.cos(braquage*G.RAPPORT_DIRECTION))<1e-5);
    }
  }
});

test('rétroviseurs 205 : le suiveur plein axe et celui qui dépasse à gauche se projettent au centre de leur glace', () => {
  const mod = G.modele({numero: 7}), pose = {p:[0,0,0],cap:0}, glaces = V.glacesCockpit(pose,null,mod);
  assert.deepEqual(Array.from(glaces,g=>g.k),[-1,1,0]);
  for (const g of glaces) {
    const incident = unitaire(Array.from(g.centre,(v,k)=>v-G.OEIL[k]));
    const projection = point(incident,g.normale);
    const rayon = incident.map((v,k)=>v-2*projection*g.normale[k]);
    const suiveur = unitaire([-18,1.02,g.k*3.4].map((v,k)=>v-g.centre[k]));
    assert(point(rayon,suiveur)>.99999);
  }
  assert.strictEqual(V.glacesCockpit(pose,glaces).length,2);
  assert.strictEqual(V.glacesCockpit(pose,glaces,mod).length,3);
});

test('deux balais sur leurs pivots, vitesse selon la précipitation, retour au repos et dépôts localisés en WebGL2', () => {
  const mod = G.modele({numero:7}), e=mod.surfaceVerre, lent={}, rapide={};
  G.avancerBalais(e,.2,0);assert.equal(e.cycleBalais,0);
  G.avancerBalais(lent,.2,.15);G.avancerBalais(rapide,.2,.95);
  assert(rapide.cycleBalais>lent.cycleBalais);
  const points=(i,t)=>{const a=[],b=[];G.segmentBalai(mod.balais[i],G.angleBalais(t),a,b);return [a,b];};
  for(const i of [0,7]) {
    assert.deepEqual(points(i,0)[0],points(i,.5)[0]);
    assert(points(i+6,.5)[1][1]>points(i+6,0)[1][1]+.15);
    for(let t=0;t<=1;t+=.025) for(const p of points(i+6,t)) {
      assert(Math.abs(p[2])<.72 && p[1]<1.35 && p[1]>.89);
    }
  }
  G.avancerBalais(e,.3,1);G.avancerBalais(e,1,0);assert.equal(G.angleBalais(e.cycleBalais),G.angleBalais(0));
  vm.runInContext(fs.readFileSync(path.join(racine,'src/saute-vent-webgpu.js'),'utf8'),c);
  const W=B.sauteVentWebGPU;W.preparerWebGL();
  e.cycleBalais=.26;e.mouillage=e.neige=1;
  const vitre={surfaceVerre:e,p:[0,0,0],r:[0,0,0],s:[1,1,1],overlay:true}, sortie=[vitre];
  W.ajouterWebGL(sortie,e);
  for(const mat of [7,19]){
    const lots=sortie.filter(v=>v.mat===mat);assert(lots.length>=5);
    const intact=lots.find(v=>v.secteur===-1);
    assert(intact && lots.some(v=>v.alpha<intact.alpha*.12));
    assert(lots.every(v=>v.overlay && v.p===vitre.p));
  }
});


test('205 : les deux peaux des gants partagent la même couleur et le même tissu', () => {
  const pieces=G.modele({numero:7}).conducteur.mains;
  assert.equal(pieces.length,2);
  for(const p of pieces) {
    assert.strictEqual(p.couleur,B.main.couleurGant);
    assert.equal(p.mat,B.cockpitMatieres.tissu);
  }
});

test('gant 205 : surface fermée d’un seul tenant, les quatre doigts pincent le cercle de cuir', () => {
  const octets = b64 => Uint8Array.from(Buffer.from(b64,'base64')).buffer;
  const p=new Int16Array(octets(B.main.donneesGant.p)), indices=new Uint16Array(octets(B.main.donneesGant.i)), n=p.length/3;
  const parents=Array.from({length:n},(_,i)=>i), aretes=new Map(), contacts=[0,0,0,0];
  function racine(i) {while(parents[i]!==i) i=parents[i]=parents[parents[i]];return i;}
  for(let t=0;t<indices.length;t+=3) {
    for(let k=0;k<3;k++) {
      const a=indices[t+k],b=indices[t+(k+1)%3],cle=Math.min(a,b)*n+Math.max(a,b);
      parents[racine(a)]=racine(b);
      aretes.set(cle,1+(aretes.get(cle)||0));
    }
  }
  assert.equal(new Set(parents.map(racine)).size,1);
  assert([...aretes.values()].every(n=>n===2),'chaque arête appartient à deux triangles');
  for(let j=0;j<p.length;j+=3) {
    const x=p[j]*.0001,y=p[j+1]*.0001,z=p[j+2]*.0001;
    const section=Math.hypot(x/.0165,(Math.hypot(y,z-.1525)-.1525)/.0175);
    if(x<.003 && (section-1)*.0165<.002) {
      assert((section-1)*.0165>-.001,'pénétration du cuir de la jante inférieure à 1 mm');
      contacts[Math.max(0,Math.min(3,Math.floor((y+.04)/.02)))]++;
    }
  }
  assert(contacts.every(n=>n>10),'les quatre doigts atteignent la face arrière de la jante');
});


test('205 : les deux gants laissent passer les branches pendant le braquage et le passage au levier',()=>{
  const mod=G.modele({teinte:'bleu-topaze'}), formes=new Map(), volant=G.FORMES.cockpit.volant;
  for(const f of volant) {
    // Les branches rejoignent le moyeu à l'intérieur du rayon de la couronne.
    // Conserver leurs faces entières, y compris leurs extrémités à la jante.
    const branches=f.tri.filter(t=>t.slice(0,3).some(p=>Math.hypot(
      f.centre[0]+p[0]*f.taille[0], f.centre[2]+p[2]*f.taille[2])<.129));
    formes.set(f.nom,branches.map(t=>t.slice(0,3)));
  }
  for(const main of mod.conducteur.mains) for(const f of main.prises) formes.set(f.shape,f.tri.map(t=>t.slice(0,3)));
  let poses=0;
  for(let i=-40;i<=40;i++) {
    const braquage=i*.014,ev={p:[0,0,0],cap:0,tangage:0,roulis:0,roule:0,braquage};
    let branches;
    for(const passage of [0,.05,.08,.10,.13,.16,.18,.21,.24,.30,.42,.80,.94,1]) {
      const etat={passage,braquage,regime:4000,rapport:3,kmh:70},sortie=[];
      ev.pilote=etat; V.cockpit(mod,ev,sortie,etat);
      branches ||= surface(sortie.filter(o=>volant.some(f=>f.nom===o.shape)).flatMap(o=>trianglesObjet(o,formes,V)));
      const gants=sortie.filter(o=>o.shape.startsWith('bitume-main-gant-'));
      assert.equal(gants.length,2);
      for(const o of gants) assert.equal(pointsIntersections(trianglesObjet(o,formes,V),branches.arbre).length,0,
        o.shape+' dans une branche : '+JSON.stringify({braquage,passage}));
      poses++;
    }
  }
  assert.equal(poses,1134);
});

test("la GTI crache de son unique sortie à haut régime et réserve deux objets par voiture", () => {
  const effet = B.echappement, bouche = G.SORTIE_ECHAPPEMENT;
  const bord = new Set();
  const metal = G.FORMES.complet.caisse.find(piece => piece.groupe === 'metal');
  for (const triangle of metal.tri) {
    for (const point of triangle.slice(0, 3)) {
      const [x, y, z] = point.map((v, i) => metal.centre[i] + v * metal.taille[i]);
      const rayon = Math.hypot(y - bouche.y, z - bouche.z);
      if (Math.abs(x - bouche.x) < .002 && rayon > bouche.r && rayon < bouche.r + .011)
        bord.add(Math.round(Math.atan2(y - bouche.y, z - bouche.z) * 16));
    }
  }
  assert.ok(bord.size >= 6, "l'embouchure coïncide avec le maillage livré : " + bord.size);
  function passages(regime) {
    const etat = effet.creer(12, 35, '205');
    assert.equal(etat.objets.length, 24);
    assert.equal(etat.impT0.length, 12 * effet.IMPULSIONS);
    assert.equal(etat.rapportDuree, B.conduite.PARAMS_205.rapportDuree);
    const conduite = { regime, rapport: 2, gaz: 1, v: 29 };
    const pose = { x: 0, y: 0, z: 0, cap: 0 };
    let images = 0;
    for (let pas = 0; pas < 1800; pas++) {
      conduite.rapport = 2 + Math.floor(pas / 30) % 2;
      const temps = pas / 120;
      effet.pas(etat, [conduite], temps);
      const liste = [];
      effet.dessiner(etat, liste, [pose], temps);
      if (!liste.length) continue;
      images++;
      assert.ok(liste.length <= 2);
      for (const o of liste) {
        assert.ok(o.p[0] <= bouche.x + .016 && o.p[0] > bouche.x - .25);
        assert.ok(Math.abs(o.p[1] - bouche.y) < .08 && Math.abs(o.p[2] - bouche.z) < .05);
      }
      assert.equal(effet.dessiner(etat, [], [pose], temps, 0), 0);
    }
    return { images, sons: etat.son.n };
  }
  assert.deepEqual(passages(4500), { images: 0, sons: 0 });
  const haut = passages(B.conduite.PARAMS_205.monteeAuto);
  assert.ok(haut.images > 0 && haut.sons > 0 && haut.sons < 59);
  assert.deepEqual(passages(B.conduite.PARAMS_205.monteeAuto), haut);
});
