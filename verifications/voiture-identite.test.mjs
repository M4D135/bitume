// 0.2.388 : peau unique commune, prises et branches du volant des deux cockpits.
// 0.2.386 : teinte unie des gants dans toutes les poses ; référence 0.2.382 conservée.
// 0.2.382 : disposition des afficheurs et manches plissées du pilote ; oracle précédent conservé.
// Identité de la pose des voitures (src/voiture.js) : poser, cockpit, fantôme et glaces du cockpit, sur un jeu de
// poses et d'états variés, en empreinte arrondie au nanomètre (1e-9), comparée à la référence FIXTURE ci-dessous.
// L'empreinte a été figée avec src/voiture.js du commit 54e98c9, qui créait des objets neufs à chaque pose : ce que
// le moteur lit de chaque objet (forme, place, taille, rotation, matière, couleur, drapeaux, émission) ne doit pas
// changer, même quand les appels s'entrelacent entre voitures et variantes (cockpit, rétroviseur, vue extérieure,
// épave) comme dans jeu.js.
// Référence visuelle renouvelée pour 0.2.69 (voiture.js du candidat 7999de5, blob 50a2d151) : thorax fermé,
// assise abaissée, cavité réelle et géométrie commune aux vues, avec les quatre roues posées en cockpit.
// Les cotes/maillages de roue et leurs poses extérieures restent identiques à main fee69c5 ; les groupes
// fantôme et glaces conservent leurs empreintes d'objets. Les tolérances et contrôles d'entrelacement sont inchangés.
// Référence renouvelée pour le correctif cockpit 0.2.70 : volant/tableau abaissés, montage et face des rétros
// corrigés, levier et trajectoires des bras adaptés. 84/134 groupes changent dans chaque configuration ;
// leurs nombres d'objets et d'appels restent identiques, ainsi que toutes les empreintes de roues.
// Seuls les maillages retro-boitier et console-levier-pilote changent. Voir le rapport COCKPIT-PLUIE/IDENTITE.
// Référence renouvelée pour 0.2.78, à partir du poste .77 f596ac4 : nez/pontons et leurs filets,
// nouvelles prises frontales ; le numéro du nez suit la nouvelle peau. 117/134 groupes changent
// dans chaque configuration. Ancrages, roues et pièces du poste identiques ; aucun seuil changé.
// Voir preuves/CARROSSERIE-126CK-0278/assemblage/invariants.json et l'outil raccord-carrosserie-126ck.
// Les prises d’air arrière suivent le ponton resserré. Le recalage du fond change les bornes du seul
// maillage pontons-conduits. Après neutralisation de sa position et de sa taille, les 134 groupes de
// chaque configuration rendent la même empreinte qu’avant le recalage.
// 0.2.396 : l’émail des panneaux emploie le matériau 17.125. En remettant
// uniquement ce matériau à 17, les 268 groupes retrouvent la référence 0.2.388.
// 0.2.478 : catalogue de matières FERRO. Gomme des pneus 7.25, plastique grainé 7.375 et carbone tissé 7.125
// (famille mat 7) ; baquet en alcantara 29.25 et harnais en sangle 29.375 (au lieu du tissu 18). En ramenant
// uniquement ces matériaux à 7 et à 18, les 268 groupes retrouvent la référence 0.2.396.
//   node verifications/voiture-identite.test.mjs                  vérifier
//   BITUME_FIGER=1 node verifications/voiture-identite.test.mjs   réécrire l'empreinte : seulement pour un changement
//                                                                 d'image voulu, à dire dans le commit
// Deux configurations : sans les modules du pilote d'EMPRISE (comme les autres tests Node) et avec (comme la page).
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url)), src = path.join(ici, '..', 'src');
// 0.2.522. Comparaison avec la 0.2.517 (6bdfa240) sur les 2 630 appels de pose.
// L'ouverture de la cuve modifie les joints et le saute-vent. Les deux boîtiers et leurs
// pattes suivent désormais l'écartement des rétroviseurs de la vue cockpit.
// Le siège, le thorax, les épaules et le casque ont été ajustés au poste. La traverse
// est plus étroite et les branches du volant changent d'angle. Les gants et les manches
// suivent le nouveau centre du volant, la prise et la trajectoire jusqu'au levier.
// Les avant-bras ont été affinés et les coudes hauts rentrés pour dégager la jante.
// 132 groupes sur 134 changent par configuration. Pour les 408 414 objets, seules
// les positions, rotations et tailles changent. Effectifs, teintes, matières, roues,
// fantôme et glaces restent identiques. Témoin calculé sur Node 24.18.0 arm64.
// 0.2.533. Les jambes arrière de l'arceau descendent sous la peau du capot et les quatre pieds
// reçoivent une platine : le maillage robe-arceau s'allonge. Comparaison objet par objet avec la
// 0.2.530 (e922085b) : seules sa position et sa taille changent, 1 218 poses par configuration ;
// tous les autres objets restent identiques. 124 groupes sur 134 changent. Référence 0.2.522 conservée.
const FIXTURE = path.join(ici, 'fixtures', 'voiture-identite-0533.json');
const figer = process.env.BITUME_FIGER === '1';

function charger(fichiers) {
  const ctx = vm.createContext({ console });
  for (const f of fichiers) vm.runInContext(fs.readFileSync(path.join(src, f), 'utf8'), ctx, { filename: f });
  return ctx.BITUME;
}
const CONFIGURATIONS = {
  primitives: ['carene.js', 'main.js', 'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'conduite.js', 'voiture.js'],
  emprise: ['carene.js', 'main.js', 'world/ferro-human.js', 'pilote-anatomie.js', 'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'conduite.js', 'voiture.js']
};

// ---------------------------------------------------------------- empreinte
// Propriétés lues par le moteur (renderer.js : répartition, empaquetage des instances et des effets). Une propriété
// absente et une propriété valant undefined se lisent pareil ; toute autre propriété définie entre dans l'empreinte.
const CLES = ['shape', 'mat', 'surface', 'fx', 'alpha', 'overlay', 'emissive'], VECTEURS = ['p', 's', 'r', 'color'];
const CONNUES = new Set([...CLES, ...VECTEURS]);
const nombre = x => typeof x === 'number' ? String(Math.round(x * 1e9)) : x === undefined ? '~' : JSON.stringify(x);
function texte(o) {
  let t = CLES.map(k => nombre(o[k])).join(';');
  for (const k of VECTEURS) t += '|' + (o[k] === undefined ? '~' : Array.from(o[k], nombre).join(','));
  for (const k of Object.keys(o).sort()) if (!CONNUES.has(k) && o[k] !== undefined) t += '|' + k + '=' + JSON.stringify(o[k]);
  return t;
}
const textes = liste => liste.map(texte).join('\n');
function groupe() {
  const h = crypto.createHash('sha256'); let n = 0, appels = 0;
  return { ajouter(liste) { h.update(textes(liste) + '\n#\n'); n += liste.length; appels++; }, fin() { return { appels, objets: n, h: h.digest('hex').slice(0, 24) }; } };
}

// ---------------------------------------------------------------- jeu d'essai
function alea(graine) {
  let a = graine >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function poseAuHasard(a) {
  const ev = { p: [(a() - .5) * 4000, (a() - .3) * 200, (a() - .5) * 4000], cap: (a() - .5) * 20, tangage: (a() - .5) * .3, roulis: (a() - .5) * .3,
    braquage: (a() - .5) * 1.1, roule: a() * 5000, v: a() * 90 };
  if (a() < .6) ev.rebond = [0, 1, 2, 3].map(() => (a() - .5) * .008);
  return ev;
}
// Poses particulières : zéros signés (cap 0 et −0 ne donnent pas les mêmes zéros dans les matrices), quarts de tour,
// braquage sous et sur le seuil d'Ackermann, champs absents, rebond partiel, vitesses sous et au-dessus du flou (30 m/s).
const POSES_FIXES = [
  { p: [0, 0, 0], cap: 0 },
  { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 0 },
  { p: [0, 0, 0], cap: -0, tangage: -0, roulis: -0, braquage: -0, roule: -0, v: 0 },
  { p: [12.5, 3, -7], cap: Math.PI, tangage: 0, roulis: 0, braquage: 5e-6, roule: .07, v: 10 },
  { p: [-300, 40, 250], cap: -Math.PI, tangage: .02, roulis: -.04, braquage: -5e-6, roule: 1.3, v: 30 },
  { p: [1000, -20, -1000], cap: Math.PI / 2, tangage: -.05, roulis: .08, braquage: 1e-5, roule: 250, v: 31, rebond: [.003] },
  { p: [5, 0, 5], cap: -Math.PI / 2, tangage: .1, roulis: .1, braquage: .6, roule: 12, v: 50, rebond: [.001, -.002, .0035, -.0035] },
  { p: [-1500, 120, 1800], cap: 31.4, tangage: -.12, roulis: -.12, braquage: -.45, roule: 4321.5, v: 88 }
];
const OPTIONS_POSER = [undefined, {}, { simple: true }, { casse: true }, { roues: [true, false, false, true] }, { roues: [false, true, true, false], simple: true },
  { casse: true, roues: [true, true, true, true] }, { cockpit: true, overlay: true }, { overlay: true }, { cockpit: true },
  { cockpit: true, overlay: true, roues: [false, false, false, true] }, { cockpit: true, overlay: true, casse: true }];
const SUIVEURS = [{ x: -8, z: -1.5, couleur: [.1, .3, .8] }, { x: -12, z: 0, couleur: [.9, .1, .1] }, { x: -30, z: 4, couleur: [.2, .8, .2] },
  { x: -200, z: 0, couleur: [1, 1, 0] }, { x: -1.5, z: 0, couleur: [0, 0, 0] }, { x: -5, z: -2.5 }, { x: -60, z: -9, couleur: [.5, .5, .5] },
  { x: -18, z: 2, couleur: [.7, .2, .7] }, { x: -25, z: -3, couleur: [.3, .3, .9] }, { x: -9, z: 1.2, couleur: [.95, .6, .1] }];
const ETATS = [
  { regime: 9000, volant: 0, rapport: 3, kmh: 180 },
  { regime: 3000, volant: -1, rapport: 0, kmh: 0 },
  { regime: 12400, volant: .7, rapport: 4, kmh: 245.6 },
  { regime: 12400, volant: .7, rapport: 6, kmh: 300 },
  { regime: 12700, volant: 1.5, rapport: -1, kmh: 7 },
  { regime: 8000, volant: -.4, rapport: 2, kmh: 42, passage: .45, rapportAvant: 1 },
  { regime: 8000, volant: .3, rapport: 3, kmh: 99.6, passage: .1, rapportAvant: 2 },
  { regime: 8000, volant: -1, rapport: 3, kmh: 120, passage: .8, rapportAvant: 2 },
  { regime: 8000, volant: 0, rapport: 5, kmh: 1500, passage: 0, rapportAvant: 4 },
  { regime: 6000, volant: .2, rapport: 1, kmh: -3, passage: .2 },
  { regime: 8000, volant: .6, rapport: 3, kmh: 160, passage: .3, rapportAvant: 4 },
  { regime: 10000, volant: 0, rapport: 3, kmh: 150, derriere: SUIVEURS.slice(0, 5) },
  { regime: 10000, volant: -.2, rapport: 4, kmh: 151, derriere: SUIVEURS },
  { regime: 10000, volant: .1, rapport: 4, kmh: 10, derriere: SUIVEURS.slice(4), ciel: [.5, .6, .7], brume: [.4, .45, .5] },
  { regime: 10000, volant: 0, rapport: 3, kmh: 150, derriere: SUIVEURS, glaceVive: true },
  { regime: 7000, volant: .5, rapport: 2, kmh: 90, roues: [true, false, false, false] },
  { regime: 7000, volant: -.5, rapport: 2, kmh: 90, casse: true, roues: [true, true, true, true] },
  { regime: 9500, volant: 0, rapport: 7, kmh: 9 },
  {},
  { regime: NaN, volant: NaN, rapport: NaN, kmh: NaN }
];
const LIVREES = [
  { couleur: [.86, .1, .08], seconde: [.95, .93, .88], casque: [.95, .93, .88], combinaison: [.95, .93, .88], numero: 27, pneus: 'slicks' },
  { couleur: [.92, .9, .84], seconde: [.1, .1, .12], numero: 1, pneus: 'pluie' },          // livrée claire
  { couleur: [.1, .3, .8], numero: 108, pneus: 'inter' },                                   // sans seconde couleur
  { couleur: [.2, .6, .2], casque: [.9, .8, .1], pneus: 'neige' }                           // visuel préparé, hors choix p9, sans numéro
];
// Filtre des rétroviseurs de jeu.js (majGlaces) : ne garder de la voiture suivie que ce qui est près de l'essieu arrière.
function filtreRetro(V, objets, n0, ev) {
  const ca = Math.cos(ev.cap), sa = Math.sin(ev.cap);
  for (let k = objets.length - 1; k >= n0; k--) {
    const o = objets[k], dx = o.p[0] - ev.p[0], dz = o.p[2] - ev.p[2], x = dx * ca + dz * sa, z = dz * ca - dx * sa;
    if (!(Math.abs(x - V.ROUES[2].x) < .5 && Math.abs(z) > .55)) objets.splice(k, 1);
  }
}

// Seule la définition des deux pièces remplacées par le feu de freinage .118 est historique.
// Ces bornes sont les sommets extrêmes des deux plaques de a7469d6 dans src/voiture.js, juste
// avant e3dc543. On les remet dans le modèle fourni à la pose actuelle ; les pièces non visées
// (y compris les numéros et toute la carrosserie) passent intégralement dans l'ancien SHA.
const LAMPES_ACTUELLES = ['bitume-feu-stop-boitier','bitume-feu-stop-lentille'];
function modeleDuTemoin(V,livree) {
  const mod=V.modele(livree);
  const [boitier,lentille]=LAMPES_ACTUELLES.map(nom=>{
    const pieces=mod.corps.filter(pc=>pc.shape===nom);
    assert.equal(pieces.length,1,nom);
    return pieces[0];
  });
  const lampeAncienne=(piece,nom,min,max,couleur)=>{
    const {feuStop,...base}=piece;
    return {...base,shape:nom,o:min.map((v,k)=>(v+max[k])/2),s:min.map((v,k)=>max[k]-v),color:couleur};
  };
  const boite=lampeAncienne(boitier,'bitume-feu-pluie-boitier',[-1.815,.258,-.030],[-1.765,.322,.030],boitier.color);
  const led=lampeAncienne(lentille,'bitume-feu-pluie-led',[-1.822,.266,-.022],[-1.812,.314,.022],[.96,.08,.05]);
  led.emissive=1.8;
  mod.corps=mod.corps.map(pc=>pc===boitier?boite:pc===lentille?led:pc);
  // Les deux pièces venaient exclusivement du modèle détaillé avant la .118.
  mod.moyens=mod.moyens.filter(pc=>pc!==boitier && pc!==lentille);
  mod.simples=mod.simples.filter(pc=>pc!==boitier && pc!==lentille);
  return mod;
}

function empreintes(B) {
  const V = B.voiture, R = {}, a = alea(20261118);
  const modeles = LIVREES.map(l => modeleDuTemoin(V,l));
  const poses = POSES_FIXES.concat(Array.from({ length: 8 }, () => poseAuHasard(a)));
  // poser : chaque voiture, chaque pose, chaque jeu d'options
  modeles.forEach((mod, i) => OPTIONS_POSER.forEach((options, j) => {
    const g = groupe();
    for (const ev of poses) { const sortie = []; options === undefined ? V.poser(mod, ev, sortie) : V.poser(mod, ev, sortie, options); g.ajouter(sortie); }
    R[`poser/${i}/${j}`] = g.fin();
  }));
  // cockpit : chaque voiture, chaque état, quelques poses
  const posesCockpit = poses.slice(0, 3).concat(poses.slice(-3));
  modeles.forEach((mod, i) => ETATS.forEach((etat, j) => {
    const g = groupe();
    for (const ev of posesCockpit) { const sortie = []; V.cockpit(mod, ev, sortie, etat); g.ajouter(sortie); }
    R[`cockpit/${i}/${j}`] = g.fin();
  }));
  // fantôme et glaces du cockpit
  { const g = groupe(); for (const ev of poses) { const sortie = []; V.fantome(ev, sortie); g.ajouter(sortie); } R.fantome = g.fin(); }
  { const g = groupe(); for (const ev of poses) g.ajouter(V.glacesCockpit(ev).flatMap(q => [{ shape: 'k' + q.k, p: q.centre, s: q.normale, r: q.droite }, ...q.coins.map(c => ({ shape: 'coin', p: c }))])); R.glaces = g.fin(); }
  // Images entrelacées, dans l'ordre de jeu.js : vue du joueur 2 (voiture du joueur 1 vue de dehors), vue du joueur 1 en
  // cockpit, puis sa glace (objets de la vue hors habitacle et roue arrière de sa voiture), d'image en image.
  const b = alea(77), vue = groupe(), glace = groupe(), glaceNeuve = groupe(), vueJ2 = groupe();
  for (let f = 0; f < 10; f++) {
    const ev = modeles.map(() => poseAuHasard(b)), etat = ETATS[(f * 7) % ETATS.length];
    const j2 = [];
    V.poser(modeles[0], ev[0], j2, { simple: f % 3 === 2 });
    V.cockpit(modeles[1], ev[1], j2, ETATS[(f * 3 + 1) % ETATS.length]);
    V.poser(modeles[2], ev[2], j2, { casse: f === 4 });
    V.poser(modeles[3], ev[3], j2, { roues: [f % 2 === 0, false, f === 5, false] });
    vueJ2.ajouter(j2);
    const sortie = [];
    V.cockpit(modeles[0], ev[0], sortie, etat);
    for (let k = 1; k < 4; k++) V.poser(modeles[k], ev[k], sortie, { simple: (f + k) % 4 === 0, casse: f === 7 && k === 2 });
    V.fantome(poseAuHasard(b), sortie);
    vue.ajouter(sortie);
    const objets = sortie.filter(o => !o.overlay), n0 = objets.length;
    V.poser(modeles[0], ev[0], objets, { roues: etat.roues, casse: !!etat.casse });
    filtreRetro(V, objets, n0, ev[0]);
    glace.ajouter(objets);
    // la pose réduite des rétroviseurs, quand elle existe, doit rendre exactement les mêmes objets
    if (V.poserRetro) {
      const neuve = sortie.filter(o => !o.overlay);
      V.poserRetro(modeles[0], ev[0], neuve, { roues: etat.roues, casse: !!etat.casse });
      glaceNeuve.ajouter(neuve);
    }
  }
  R['images/vue'] = vue.fin(); R['images/glace'] = glace.fin(); R['images/joueur2'] = vueJ2.fin();
  const neuve = glaceNeuve.fin();
  // Entrelacement d'une même voiture : dehors, cockpit, par-dessus, dehors encore ; la dernière pose rend la première.
  {
    const mod = modeles[0], ev1 = poses[9], ev2 = poses[10], g = groupe(), l1 = [], l2 = [], l3 = [], l4 = [], l5 = [];
    V.poser(mod, ev1, l1); const t1 = textes(l1); g.ajouter(l1);
    V.cockpit(mod, ev2, l2, ETATS[4]); g.ajouter(l2);
    V.poser(mod, ev1, l3, { overlay: true }); g.ajouter(l3);
    V.cockpit(mod, ev2, l5, ETATS[0]); g.ajouter(l5);
    V.poser(mod, ev1, l4); g.ajouter(l4);
    assert.equal(textes(l4), t1, 'la même pose rend la même sortie');
    R['entrelacement'] = g.fin();
  }
  return { R, verif: { V, modeles, poses, neuve } };
}

// ---------------------------------------------------------------- vérification
let compte = 0;
function verifier(nom, f) {
  try { f(); compte++; console.log(`ok  ${nom}`); } catch (e) { console.error(`FAIL ${nom}: ${e.message}`); process.exit(1); }
}
const t0 = performance.now(), calcul = {};
for (const [nom, fichiers] of Object.entries(CONFIGURATIONS)) calcul[nom] = empreintes(charger(fichiers));

// La pose réduite des rétroviseurs est comparée à la pose entière filtrée, image par image, dans la même exécution.
for (const [nom, { R, verif }] of Object.entries(calcul)) {
  const { V, modeles, neuve } = verif;
  if (!V.poserRetro) continue;
  verifier(`${nom} : glace des images entrelacées, pose réduite identique à la pose entière filtrée`, () => {
    assert.equal(neuve.appels, R['images/glace'].appels);
    assert.equal(neuve.objets, R['images/glace'].objets);
    assert.equal(neuve.h, R['images/glace'].h);
  });
  verifier(`${nom} : la pose réduite des rétroviseurs rend la roue arrière de la pose entière filtrée`, () => {
    const b = alea(99);
    for (let f = 0; f < 60; f++) {
      const mod = modeles[f % modeles.length], ev = poseAuHasard(b), etat = ETATS[f % ETATS.length];
      const entiere = [];
      V.poser(mod, ev, entiere, { roues: etat.roues, casse: !!etat.casse });
      filtreRetro(V, entiere, 0, ev);
      const attendu = textes(entiere), reduite = [];
      V.poserRetro(mod, ev, reduite, { roues: etat.roues, casse: !!etat.casse });
      assert.equal(textes(reduite), attendu, `image ${f}`);
    }
  });
}

const obtenu = Object.fromEntries(Object.entries(calcul).map(([nom, { R }]) => [nom, Object.fromEntries(Object.entries(R).filter(([, v]) => v))]));
if (figer) {
  fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
  fs.writeFileSync(FIXTURE, JSON.stringify({ arrondi: 1e-9, configurations: obtenu }, null, 1) + '\n');
  console.log(`empreinte écrite : ${FIXTURE}`);
}
const attendu = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
for (const nom of Object.keys(CONFIGURATIONS)) {
  verifier(`${nom} : ${Object.keys(attendu.configurations[nom]).length} groupes de poses identiques à l'empreinte`, () => {
    const a = attendu.configurations[nom], o = obtenu[nom], differents = [];
    for (const cle of Object.keys(a)) if (!o[cle] || o[cle].h !== a[cle].h || o[cle].objets !== a[cle].objets || o[cle].appels !== a[cle].appels) differents.push(`${cle} (${o[cle] ? o[cle].objets : '—'} objets, ${a[cle].objets} attendus)`);
    assert.deepEqual(Object.keys(o).sort(), Object.keys(a).sort(), 'mêmes groupes');
    assert.equal(differents.length, 0, `${differents.length} groupes différents : ${differents.slice(0, 8).join(', ')}`);
  });
}
console.log(`${compte} vérifications réussies (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
