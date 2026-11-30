// Prépare la 205 GTI de modeles/peugeot-205-gti/ pour le jeu et écrit src/voiture-205-data.js.
//
// David, 28/11 : « là tu as le modele temporaire, le definitif je te dirais de l'intgrer en remplacement ». Le modèle
// change encore : tout ce que le jeu en garde sort de cette commande, à relancer après chaque nouvelle livraison :
//
//   node tools/preparer-205.mjs
//
// Lit l'échange FERRO du modèle (format bitume-procedural-mesh-1, décrit dans son README), compose les matrices de ses
// groupes, soude chaque pièce rigide (caisse, vitres, habitacle, volant, roue, aiguilles) et la réduit à plusieurs niveaux par
// contraction d'arêtes (tools/simplifier.mjs). Au loin, la caisse et ses vitres deviennent une enveloppe fermée (grille
// de 2,5 cm, surface nets) réduite à quelques centaines de triangles. Les 47 matériaux sont regroupés en recettes de
// FERRO (peinture, laque, mat, métal, tissu, verre). Sommets quantifiés sur 16 bits, normales en octaèdre 2 × 16 bits.
// Déterministe : même modèle, même fichier au bit près. Le fichier écrit cite l'empreinte du modèle lu ;
// verifications/voiture-205.test.mjs refuse un fichier en retard sur le modèle.
//
// Aucune géométrie n'est inventée ici : elle vient toute du modèle de David. Seules les correspondances de matériaux
// et les tolérances de réduction sont des choix du jeu.
//
// Aiguilles (révision 6) : six groupes needle_* (pivot, axe, graduations, angle de repos). Vues du dehors, elles restent
// au repos dans l'habitacle ; vues du siège, chacune est une pièce à part dans son repère, que le jeu fait tourner.
//
//   node tools/preparer-205.mjs --dossier CHEMIN   essai d'une livraison candidate posée ailleurs (le fichier écrit
//                                                  cite alors ce chemin : à refaire depuis le dépôt avant de publier)
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import '../src/main.js';
import { souder, simplifier, normales, ecart, retirerPetits, chercheur } from './simplifier.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const I_DOSSIER = process.argv.indexOf('--dossier');
const DOSSIER = I_DOSSIER > 0 ? path.resolve(process.argv[I_DOSSIER + 1]) : path.join(RACINE, 'modeles', 'peugeot-205-gti');
const SOURCE = path.join(DOSSIER, 'peugeot-205-gti.ferro.json.gz');
const SORTIE = path.join(RACINE, 'src', 'voiture-205-data.js');
const RAPPORT = process.argv.includes('--rapport');

// Recettes de FERRO (src/moteur/renderer.js) : 0 métal brossé (couleur assombrie de 35 % par le nuanceur), 7 mat,
// 16 laque, 17 peinture satinée, 18 tissu ; dans la passe transparente, 18 est un verre (alpha de Fresnel).
const METAL = 0, MAT = 7, LAQUE = 16, PEINTURE = 17, TISSU = 18;

// Groupes de rendu : un objet FERRO par groupe et par pièce. La couleur est la moyenne, pondérée par l'aire, des
// couleurs linéaires des matériaux du groupe (sauf peinture : la livrée). fx : verre de la passe transparente.
const GROUPES = {
  peinture: { mat: PEINTURE, livree: true },
  filet: { mat: LAQUE },          // liseré rouge GTI
  noir: { mat: MAT },             // joncs, boucliers, joints, dessous
  creux: { mat: MAT },            // fonds d'ouvertures, caractères des plaques
  metal: { mat: METAL },
  chrome: { mat: METAL },
  stop: { mat: LAQUE, feuStop: true },
  striesStop: { mat: LAQUE, feuStop: true },
  antibrouillard: { mat: LAQUE },
  striesAntibrouillard: { mat: LAQUE },
  clignotantArriere: { mat: LAQUE },
  striesAmbre: { mat: LAQUE },
  recul: { mat: LAQUE },
  fondOptique: { mat: MAT },
  pareBrise: { fx: true, mat: TISSU, alpha: .3 },
  rouge: { mat: LAQUE },
  orange: { mat: LAQUE },
  optique: { mat: LAQUE },        // stries des phares et des clignotants
  phare: { fx: true, mat: TISSU, alpha: .32 },
  plaqueAvant: { mat: MAT },
  plaqueArriere: { mat: MAT },
  vitre: { fx: true, mat: TISSU, alpha: .3 },
  vitreOpaque: { mat: LAQUE },    // vitres de l'enveloppe lointaine : opaques, sinon on verrait à travers la coque
  pneu: { mat: MAT },
  jante: { mat: METAL },
  disque: { mat: METAL },
  plastique: { mat: MAT },
  tissuGris: { mat: TISSU },
  tissuSombre: { mat: TISSU },
  moquette: { mat: TISSU },
  couture: { mat: TISSU },
  cadrans: { mat: MAT },
  aiguilles: { mat: LAQUE },
  voyants: { mat: MAT },
};
const MATERIAUX = {
  Carrosserie_peinture: 'peinture', GTI_red_inlay: 'filet',
  Anthracite_mouldings: 'noir', Moulding_ridges: 'noir', Underseal: 'noir', Tire_and_seal_rubber: 'noir',
  Recesses: 'creux', Plate_characters: 'creux',
  Steel: 'metal', Bright_metal: 'metal', Badge_silver: 'chrome', Lamp_reflector: 'chrome', Mirror_silver: 'chrome',
  Red_tail_lens: 'stop', Red_lens_prisms: 'rouge', Amber_indicator: 'orange', Yellow_lens_fluting: 'optique', Headlamp_fluting: 'optique',
  Headlamp_moulded_prismatic_glass: 'phare', Headlamp_glass: 'phare', Yellow_driving_lights: 'phare',
  Front_plate: 'plaqueAvant', Rear_plate: 'plaqueArriere',
  Slight_green_glazing: 'vitre', Heated_window_filament: null,   // fils du dégivrage : trop fins pour l'écran
  Speedline_satin_alloy: 'jante', Brake_rotor: 'disque', Raised_tire_lettering: 'pneu', Tread_grooves: 'pneu',
  cabin_anthracite_plastic: 'plastique', cabin_instrument_black: 'plastique', cabin_satin_switches: 'plastique',
  cabin_moulded_rubber: 'plastique', cabin_black_bolsters: 'plastique', cabin_brushed_metal: 'metal',
  cabin_ramier_grey: 'tissuGris', cabin_ramier_grey_thread: 'tissuGris', cabin_ramier_grey_weft: 'tissuGris', cabin_headliner: 'tissuGris',
  cabin_ramier_dark: 'tissuSombre', cabin_ramier_dark_thread: 'tissuSombre', cabin_ramier_dark_weft: 'tissuSombre',
  cabin_red_carpet: 'moquette', cabin_red_stitching: 'couture',
  cabin_instrument_print: 'cadrans', cabin_instrument_needles: 'aiguilles', cabin_clock_lcd: 'voyants',
  cabin_blue_symbols: 'voyants', cabin_green_symbols: 'voyants',
};
// Sur une roue, le caoutchouc est le pneu (sur la caisse, ce sont les joints)
const MATERIAUX_ROUE = { Tire_and_seal_rubber: 'pneu', Recesses: 'creux', Steel: 'metal' };

// Niveaux de chaque pièce. tolerance (m) : écart quadratique moyen admis par la réduction ; petits (m) : morceaux
// retirés sous cette diagonale ; sans : matériaux omis. cockpit : la voiture du joueur vue de son siège.
const NIVEAUX = {
  caisse: { complet: { tolerance: .0018 }, moyen: { petits: .035, tolerance: .012 }, simple: { enveloppe: true } },
  optiquesArriere: { complet: { tolerance: .000055 }, moyen: { tolerance: .00035 } },
  vitres: { complet: { tolerance: .0005 }, moyen: { tolerance: .003 } },
  habitacle: { cockpit: { sans: ['cabin_instrument_print'], tolerance: .0017 }, complet: { petits: .019, tolerance: .008 }, moyen: { petits: .05, tolerance: .02 } },
  // graduations et chiffres des cadrans vus du siège, à part et plus fins : à 1 mm, des caractères de 5 à 7 mm
  // devenaient illisibles (« Veglia » lu « Voz a ») ; à 0,2 mm, autant de triangles qu'avant, la face arrière en moins
  inscriptions: { cockpit: { tolerance: .0002 } },
  volant: { cockpit: { tolerance: .0005 }, complet: { tolerance: .002 }, moyen: { tolerance: .01 } },
  roue: { complet: { tolerance: .003 }, moyen: { sans: ['Raised_tire_lettering'], tolerance: .010 },
    simple: { sans: ['Raised_tire_lettering', 'Steel', 'Brake_rotor'], petits: .05, tolerance: .03 } },
  // les six aiguilles au repos, avec l'habitacle vu de près (au-delà, trop petites pour l'écran) ; chacune vue du
  // siège : ajoutée après la lecture du modèle (aiguille_<cadran>, une lame et son moyeu, sans réduction)
  aiguilles: { complet: { tolerance: .0005 } },
};
const ARETE_VIVE = { optiquesArriere: 35, caisse: 35, vitres: 60, habitacle: 35, inscriptions: 35, volant: 35, roue: 30, enveloppe: 50, aiguilles: 35 };

// ---------------------------------------------------------------- lecture du modèle
const octets = readFileSync(SOURCE), empreinte = createHash('sha256').update(octets).digest('hex');
const modele = JSON.parse(gunzipSync(octets).toString('utf8'));
if (modele.format !== 'bitume-procedural-mesh-1') throw new Error('format inattendu : ' + modele.format);
const meta = JSON.parse(readFileSync(path.join(DOSSIER, 'modele.json'), 'utf8'));
const palette = JSON.parse(readFileSync(path.join(DOSSIER, 'couleurs.json'), 'utf8'));

// W(groupe) = W(parent) × matrice (colonne par colonne)
const groupes = new Map(modele.groups.map(g => [g.name, g])), mondes = new Map();
const produit = (A, B) => { const C = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) C[4 * c + r] += A[4 * k + r] * B[4 * c + k]; return C; };
function monde(nom) {
  if (mondes.has(nom)) return mondes.get(nom);
  const g = groupes.get(nom);
  if (!g) throw new Error('groupe inconnu : ' + nom);
  const w = g.parent ? produit(monde(g.parent), g.matrix) : g.matrix.slice();
  mondes.set(nom, w); return w;
}
const appliquer = (w, x, y, z) => [w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]];
const pres = (a, b, e = 1e-9) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= e);
// Les roues et la caisse ne tournent pas au repos : la préparation l'exige (sinon les repères seraient à revoir)
for (const nom of ['body', 'glazing', 'interior', 'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR']) {
  const w = monde(nom);
  if (!pres([w[0], w[1], w[2], w[4], w[5], w[6], w[8], w[9], w[10]], [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-6)) throw new Error('groupe tourné au repos : ' + nom);
}
const pivot = nom => { const w = monde(nom); return [w[12], w[13], w[14]]; };
const ROUE = pivot('wheel_FL');
for (const [nom, sx, sz] of [['wheel_FR', 1, -1], ['wheel_RL', -1, 1], ['wheel_RR', -1, -1]]) {
  const p = pivot(nom);
  if (!pres(p, [sx * ROUE[0], ROUE[1], sz * ROUE[2]], 1e-6)) throw new Error('roues non symétriques : ' + nom);
}
// Aiguilles : groupes needle_<cadran> (révision 6), enfants de l'habitacle. Repère de repos m (colonnes), pivot, axe
// unitaire dans leur repère et graduations, tels que le modèle les donne (integration.py, ferro_instrument_metadata)
const AIGUILLES = modele.groups.filter(g => g.name.startsWith('needle_')).map(g => {
  const w = monde(g.name), I = g.instrument, a = g.rotation_axis_vector_local, l = Math.hypot(a[0], a[1], a[2]);
  if (!I || !(Math.abs(l - 1) < 1e-4)) throw new Error('aiguille sans graduations ni axe unitaire : ' + g.name);
  if (I.rotation_rule !== 'rest_matrix * local_axis_rotation(projected(target_angle) - projected(rest_angle))') throw new Error('règle de rotation inconnue : ' + g.name);
  const m = [[w[0], w[1], w[2]], [w[4], w[5], w[6]], [w[8], w[9], w[10]]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const d = m[i][0] * m[j][0] + m[i][1] * m[j][1] + m[i][2] * m[j][2];
    if (Math.abs(d - (i === j ? 1 : 0)) > 1e-6) throw new Error('repère d\'aiguille non orthonormé : ' + g.name);
  }
  NIVEAUX['aiguille_' + I.id] = { cockpit: { tolerance: 1e-5 } };
  return { id: I.id, partie: 'aiguille_' + I.id, groupe: g.name, unite: I.unit, valeurs: I.value_knots.slice(), angles: I.angle_knots_degrees.slice(),
    repos: I.rest_angle_degrees, echelle: I.angle_projection_scale, pivot: [w[12], w[13], w[14]], m, axe: a.map(v => v / l) };
});
const PARTIE_AIGUILLE = new Map(AIGUILLES.map(a => [a.groupe, a.partie])), AXE_AIGUILLE = new Map(AIGUILLES.map(a => [a.groupe, a.axe]));
const W_VOLANT = monde('steering_wheel');
const VOLANT = { pivot: [W_VOLANT[12], W_VOLANT[13], W_VOLANT[14]], m: [[W_VOLANT[0], W_VOLANT[1], W_VOLANT[2]], [W_VOLANT[4], W_VOLANT[5], W_VOLANT[6]], [W_VOLANT[8], W_VOLANT[9], W_VOLANT[10]]] };

// Pièces rigides. Caisse, vitres, habitacle : repère de la voiture. Volant : son repère (pivot à l'origine, il tourne
// autour de son axe y). Roue : celle d'avant gauche, moyeu à l'origine ; le jeu en tire les trois autres (à droite,
// la même jante retournée d'un demi-tour autour de la verticale : la roue avant droite du modèle l'est aussi).
const couleurDe = nom => { const m = modele.materials[nom]; if (!m) throw new Error('matériau inconnu : ' + nom); return m.baseColor.slice(0, 3); };
// Une aiguille va dans deux pièces : au repos dans le repère de la voiture (aiguilles), et dans son propre repère
// (aiguille_<cadran>), comme le volant et la roue
function partiesDe(forme) {
  const g = forme.group;
  if (g === 'body') return ['caisse'];
  if (g === 'glazing') return ['vitres'];
  if (g === 'interior') return forme.material === 'cabin_instrument_print' ? ['habitacle', 'inscriptions'] : ['habitacle'];
  if (g === 'steering_wheel') return ['volant'];
  if (g === 'wheel_FL') return ['roue'];
  if (/^wheel_(FR|RL|RR)$/.test(g)) return [];   // copies de la roue avant gauche
  if (PARTIE_AIGUILLE.has(g)) return ['aiguilles', PARTIE_AIGUILLE.get(g)];
  throw new Error('groupe sans pièce : ' + g);
}
// Les quatre éléments mobiles du modèle r6 sont soudés par matériau à la caisse.
// Séparer leurs composantes connexes entières avant la réduction préserve les pivots et la baie.
function balaisImportes(forme) {
  if (forme.group !== 'body' || forme.material !== 'Anthracite_mouldings') return null;
  const sommets = new Map(), parents = new Map(), candidats = [];
  const racine = t => { while (parents.get(t) !== t) t = parents.get(t); return t; };
  for (const t of forme.triangles) {
    const points = t.slice(0,3).map(p => p.map((v,k) => forme.centre[k]+v*forme.taille[k]));
    if (!points.every(([x,y]) => x>.59 && x<.80 && y>.90 && y<1.09)) continue;
    parents.set(t,t); candidats.push([t,points]);
    for (const p of t.slice(0,3)) {
      const cle = p.join(',');
      if (sommets.has(cle)) parents.set(racine(t),racine(sommets.get(cle))); else sommets.set(cle,t);
    }
  }
  const groupes = new Map(), resultat = new Set();
  for (const [t,pts] of candidats) {
    const cle=racine(t); let g=groupes.get(cle);
    if (!g) groupes.set(cle,g={tri:[],lo:Infinity,hi:-Infinity});
    g.tri.push(t); for (const p of pts) {g.lo=Math.min(g.lo,p[2]);g.hi=Math.max(g.hi,p[2]);}
  }
  const cibles=[[-.516,-.340],[-.613,-.322],[.068,.258],[-.029,.268]];
  for (const [lo,hi] of cibles) {
    const matches=[...groupes.values()].filter(g => Math.abs(g.lo-lo)<.005 && Math.abs(g.hi-hi)<.005);
    if (matches.length!==1) throw Error('Bras ou lame avant de la 205 non identifié');
    for (const t of matches[0].tri) resultat.add(t);
  }
  return resultat;
}

const pieces = {};
const inconnus = new Set();
for (const forme of modele.shapes) for (const partie of partiesDe(forme)) {
  const groupe = partie === 'roue' && MATERIAUX_ROUE[forme.material] ? MATERIAUX_ROUE[forme.material] : MATERIAUX[forme.material];
  if (groupe === undefined) { inconnus.add(forme.material); continue; }
  if (groupe === null) continue;
  const q = pieces[partie] || (pieces[partie] = { P: [], I: [], G: [], S: [], aires: {} });
  const propre = partie === 'roue' || partie === 'volant' || partie.startsWith('aiguille_');   // dans le repère du groupe
  const w = propre ? null : monde(forme.group);
  const c = forme.centre, t = forme.taille, axe = AXE_AIGUILLE.get(forme.group);
  const balais = balaisImportes(forme);
  for (const tri of forme.triangles) {
    if (balais?.has(tri)) continue;
    // tri : trois positions puis trois normales (que la préparation recalcule)
    const base = q.P.length / 3, L = [0, 1, 2].map(k => [c[0] + t[0] * tri[k][0], c[1] + t[1] * tri[k][1], c[2] + t[2] * tri[k][2]]);
    // Le boîtier et le verre du miroir intérieur sont reposés ensemble sur la rotule.
    // Le pied d’origine reste relié au pavillon.
    if (forme.group === 'interior' && (forme.material === 'Mirror_silver' ||
        (forme.material === 'cabin_satin_switches' && L.every(([x,y,z]) =>
          x>.207 && x<.265 && y>1.119 && y<1.21 && Math.abs(z)<.115)))) continue;
    // Lames des aiguilles : un triangle seul, que le modèle montre des deux côtés (Blender, glTF). FERRO élimine les
    // faces arrière : tournées vers le conducteur (sens de l'axe du cadran), sinon quatre lames sur six disparaissent.
    // Le repère du groupe est orthonormé direct : retourner ici, c'est retourner dans la voiture.
    if (axe) {
      const u = [0, 1, 2].map(k => L[1][k] - L[0][k]), v = [0, 1, 2].map(k => L[2][k] - L[0][k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n[0] * axe[0] + n[1] * axe[1] + n[2] * axe[2] < -.5 * Math.hypot(...n)) L.reverse();
    }
    for (const [x, y, z] of L) if (w) q.P.push(...appliquer(w, x, y, z)); else q.P.push(x, y, z);
    q.I.push(base, base + 1, base + 2); // La source regroupe la face avant et la poupe par matériau. Séparer les cabochons arrière
    // avant la décimation permet de conserver les reliefs moulés de quelques dixièmes de millimètre.
    let rendu = groupe;
    if (partie === 'caisse' && q.P[base * 3] < -1.6) {
      const bas = q.P[base * 3 + 1] < .45;
      if (forme.material === 'Red_tail_lens') rendu = bas ? 'antibrouillard' : 'stop';
      if (forme.material === 'Red_lens_prisms') rendu = bas ? 'striesAntibrouillard' : 'striesStop';
      if (forme.material === 'Amber_indicator') rendu = 'clignotantArriere';
      if (forme.material === 'Yellow_lens_fluting') rendu = 'striesAmbre';
      if (forme.material === 'Headlamp_glass' || forme.material === 'Headlamp_moulded_prismatic_glass') rendu = 'recul';
      if (forme.material === 'Lamp_reflector') rendu = 'fondOptique';
    }
    q.G.push(rendu); q.S.push(forme.material);
  }
}
if (inconnus.size) throw new Error('matériaux sans groupe de rendu : ' + [...inconnus].join(', '));

// Couleur de chaque groupe, par pièce : moyenne des couleurs de ses matériaux pondérée par l'aire
function aireTriangle(P, i) {
  const ux = P[3 * i + 3] - P[3 * i], uy = P[3 * i + 4] - P[3 * i + 1], uz = P[3 * i + 5] - P[3 * i + 2];
  const vx = P[3 * i + 6] - P[3 * i], vy = P[3 * i + 7] - P[3 * i + 1], vz = P[3 * i + 8] - P[3 * i + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
}
const couleurs = {};
for (const [partie, q] of Object.entries(pieces)) {
  const somme = {};
  for (let f = 0; f < q.G.length; f++) {
    const a = aireTriangle(q.P, 3 * f), g = q.G[f], c = couleurDe(q.S[f]), s = somme[g] || (somme[g] = [0, 0, 0, 0]);
    s[0] += a * c[0]; s[1] += a * c[1]; s[2] += a * c[2]; s[3] += a;
  }
  couleurs[partie] = {};
  for (const [g, s] of Object.entries(somme)) couleurs[partie][g] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
}
const couleurGroupe = (partie, g) => {
  // vitres de l'enveloppe lointaine : la glace teintée devant l'habitacle sombre
  if (g === 'vitreOpaque') return couleurs.vitres.vitre.map(v => v * .06);
  if (g === 'pareBrise') return couleurs.vitres.vitre;
  if (g === 'fondOptique') return [.045, .05, .055];
  if (g === 'recul') return [.63, .67, .68];
  const c = couleurs[partie]?.[g] || couleurs.caisse[g];
  if (!c) throw new Error('couleur inconnue : ' + partie + '/' + g);
  // le nuanceur du métal (recette 0) assombrit sa teinte de 35 % : la compenser rend l'albédo du modèle
  return GROUPES[g].mat === METAL && !GROUPES[g].fx ? c.map(v => Math.min(1, v / .65)) : c;
};

// ---------------------------------------------------------------- maillages
const NOMS_GROUPES = Object.keys(GROUPES), INDICE_GROUPE = new Map(NOMS_GROUPES.map((g, i) => [g, i]));
const OPTIQUES_ARRIERE = new Set(['stop', 'striesStop', 'antibrouillard', 'striesAntibrouillard', 'clignotantArriere', 'striesAmbre', 'recul', 'fondOptique']);
function maillageDe(partie, sans = [], enveloppe = false) {
  const q = pieces[partie === 'optiquesArriere' ? 'caisse' : partie], P = [], I = [], M = [];
  for (let f = 0; f < q.G.length; f++) {
    if (sans.includes(q.S[f])) continue;
    if (!enveloppe && (partie === 'caisse' || partie === 'optiquesArriere')
      && OPTIQUES_ARRIERE.has(q.G[f]) !== (partie === 'optiquesArriere')) continue;
    const b = P.length / 3;
    for (let k = 0; k < 9; k++) P.push(q.P[9 * f + k]);
    I.push(b, b + 1, b + 2); M.push(INDICE_GROUPE.get(q.G[f]));
  }
  return souder(Float64Array.from(P), Uint32Array.from(I), 1e-6, Uint32Array.from(M));
}
// Axe de plus faible étendue d'un nuage de points (c : covariance 3 × 3) : vecteur propre de la plus petite valeur
// propre, par itération inverse
const axeFaible = c => {
  let v = [1, 1, 1];
  const tr = c[0] + c[4] + c[8], A = Array.from(c);
  for (let i = 0; i < 3; i++) A[4 * i] += 1e-12 * tr;
  const inv = (() => {
    const [a, b, cc, d, e, f, g, h, k] = A, C0 = e * k - f * h, C1 = f * g - d * k, C2 = d * h - e * g, det = a * C0 + b * C1 + cc * C2;
    return [C0 / det, (cc * h - b * k) / det, (b * f - cc * e) / det, C1 / det, (a * k - cc * g) / det, (cc * d - a * f) / det, C2 / det, (b * g - a * h) / det, (a * e - b * d) / det];
  })();
  for (let it = 0; it < 40; it++) {
    const w = [inv[0] * v[0] + inv[1] * v[1] + inv[2] * v[2], inv[3] * v[0] + inv[4] * v[1] + inv[5] * v[2], inv[6] * v[0] + inv[7] * v[1] + inv[8] * v[2]];
    const l = Math.hypot(...w); v = w.map(x => x / l);
  }
  return v;
};
// Vitres : chaque glace est une plaque épaisse presque fermée, que la contraction d'arêtes réduit mal (ses deux
// faces se replient l'une sur l'autre). Garder ses deux feuillets, faces tournées vers l'extérieur et vers
// l'habitacle (le moteur élimine les faces arrière : chacune ne se voit que de son côté), sans la tranche.
function feuillets(m) {
  const P = m.positions, I = m.indices, n = P.length / 3, nf = I.length / 3, parent = new Int32Array(n);
  for (let v = 0; v < n; v++) parent[v] = v;
  const racine = v => { while (parent[v] !== v) { parent[v] = parent[parent[v]]; v = parent[v]; } return v; };
  for (let f = 0; f < nf; f++) { const a = racine(I[3 * f]), b = racine(I[3 * f + 1]), c = racine(I[3 * f + 2]), r = Math.min(a, b, c); parent[a] = r; parent[b] = r; parent[c] = r; }
  // normale de chaque glace : axe de plus faible étendue de ses sommets (analyse en composantes principales)
  const stats = new Map();
  for (let v = 0; v < n; v++) {
    const r = racine(v), s = stats.get(r) || (stats.set(r, { n: 0, m: [0, 0, 0], c: new Float64Array(9) }), stats.get(r));
    s.n++; for (let k = 0; k < 3; k++) s.m[k] += P[3 * v + k];
  }
  for (const s of stats.values()) for (let k = 0; k < 3; k++) s.m[k] /= s.n;
  for (let v = 0; v < n; v++) {
    const s = stats.get(racine(v)), d = [P[3 * v] - s.m[0], P[3 * v + 1] - s.m[1], P[3 * v + 2] - s.m[2]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s.c[3 * i + j] += d[i] * d[j];
  }
  for (const s of stats.values()) s.axe = axeFaible(s.c);
  const P2 = [], I2 = [], M2 = [], cote = [];
  for (let f = 0; f < nf; f++) {
    const a = I[3 * f], b = I[3 * f + 1], c = I[3 * f + 2], s = stats.get(racine(a));
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
    const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    const d = (nx * s.axe[0] + ny * s.axe[1] + nz * s.axe[2]) / l;
    if (Math.abs(d) < .5) continue;    // tranche
    cote.push(d > 0 ? 1 : 0);
    const base = P2.length / 3;
    for (const v of [a, b, c]) P2.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]);
    I2.push(base, base + 1, base + 2); M2.push(s.m[0] > 0 && Math.abs(s.m[2]) < .1 ? INDICE_GROUPE.get('pareBrise') : m.matieres[f]);
  }
  // les deux feuillets d'une glace partagent ses bords : les séparer avant de souder (matière distincte par côté)
  const M3 = M2.map((g, i) => g * 2 + cote[i]);
  const s = souder(Float64Array.from(P2), Uint32Array.from(I2), 1e-6, Uint32Array.from(M3));
  return s;
}

// Enveloppe lointaine : surfaces de la caisse et des vitres rangées dans une grille de pas h et dilatées de r cases,
// puis coque visuelle : la voiture vue de profil, de dessus et de face, chaque ombre bouchée depuis ses bords ; une
// case est pleine quand les trois ombres la couvrent. Érosion de r cases, champ lissé, puis surface nets (un sommet
// par case traversée, un quadrilatère par arête de la grille qui change de côté). Un volume fermé : la contraction
// d'arêtes le réduit sans peine. Le remplissage de l'air en volume, d'abord essayé, entrait dans l'habitacle par le
// dessous et les passages de roue : il ne restait qu'une tôle mince, que la réduction à 700 triangles déchirait (toit
// percé, faces retournées, captures du 28/11). La matière de chaque face est la plus fréquente parmi les triangles
// d'origine les plus proches de sept points de la face.
function enveloppe(sources, h, r, cible) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of sources) for (let i = 0; i < m.positions.length; i += 3) for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k], m.positions[i + k]); hi[k] = Math.max(hi[k], m.positions[i + k]);
  }
  lo = lo.map(v => v - (r + 3) * h); hi = hi.map(v => v + (r + 3) * h);
  const N = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), [nx, ny, nz] = N, total = nx * ny * nz;
  const id = (i, j, k) => (k * ny + j) * nx + i;
  const occupe = new Uint8Array(total);
  for (const m of sources) {
    const P = m.positions, I = m.indices;
    for (let f = 0; f < I.length / 3; f++) {
      const a = 3 * I[3 * f], b = 3 * I[3 * f + 1], c = 3 * I[3 * f + 2];
      const L = Math.max(Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]), Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]));
      const n = Math.max(1, Math.ceil(L / (h * .45)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const s = u / n, t = v / n, w = 1 - s - t;
        const x = w * P[a] + s * P[b] + t * P[c], y = w * P[a + 1] + s * P[b + 1] + t * P[c + 1], z = w * P[a + 2] + s * P[b + 2] + t * P[c + 2];
        occupe[id(Math.round((x - lo[0]) / h), Math.round((y - lo[1]) / h), Math.round((z - lo[2]) / h))] = 1;
      }
    }
  }
  // filtre min/max séparable (cube de côté 2r + 1)
  function filtre(src, max) {
    let a = src, b = new Uint8Array(total);
    const pas = [1, nx, nx * ny];
    for (let axe = 0; axe < 3; axe++) {
      const n = N[axe], p = pas[axe];
      for (let q = 0; q < total; q++) {
        const i = axe === 0 ? q % nx : axe === 1 ? Math.floor(q / nx) % ny : Math.floor(q / (nx * ny));
        let v = max ? 0 : 1;
        for (let d = -r; d <= r; d++) {
          const j = i + d;
          const x = j < 0 || j >= n ? (max ? 0 : 1) : a[q + d * p];
          v = max ? Math.max(v, x) : Math.min(v, x);
        }
        b[q] = v;
      }
      [a, b] = [b, a === src ? new Uint8Array(total) : a];
    }
    return a;
  }
  const dilate = filtre(occupe, true);
  // ombres de la surface dilatée : profil (x, y), dessus (x, z), face (y, z)
  const profil = new Uint8Array(nx * ny), dessus = new Uint8Array(nx * nz), face = new Uint8Array(ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    if (dilate[id(i, j, k)]) { profil[j * nx + i] = 1; dessus[k * nx + i] = 1; face[k * ny + j] = 1; }
  // une ombre bouchée : l'air entre par ses bords et suit les cases vides ; tout le reste est plein
  function boucher(s, na, nb) {
    const dehors = new Uint8Array(na * nb), file = new Int32Array(na * nb);
    let tete = 0, queue = 0;
    for (let b = 0; b < nb; b++) for (let a = 0; a < na; a++) {
      const p = b * na + a;
      if ((a === 0 || b === 0 || a === na - 1 || b === nb - 1) && !s[p]) { dehors[p] = 1; file[queue++] = p; }
    }
    while (tete < queue) {
      const p = file[tete++], a = p % na, b = (p - a) / na;
      for (const v of [a > 0 ? p - 1 : -1, a < na - 1 ? p + 1 : -1, b > 0 ? p - na : -1, b < nb - 1 ? p + na : -1])
        if (v >= 0 && !dehors[v] && !s[v]) { dehors[v] = 1; file[queue++] = v; }
    }
    for (let p = 0; p < na * nb; p++) s[p] = dehors[p] ? 0 : 1;
  }
  boucher(profil, nx, ny); boucher(dessus, nx, nz); boucher(face, ny, nz);
  const plein = new Uint8Array(total);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    plein[id(i, j, k)] = profil[j * nx + i] & dessus[k * nx + i] & face[k * ny + j];
  const solide = filtre(plein, false);
  // champ lissé (deux passes d'une moyenne 3 × 3 × 3)
  let champ = Float32Array.from(solide);
  for (let passe = 0; passe < 2; passe++) {
    for (const p of [1, nx, nx * ny]) {
      const sortie = new Float32Array(total);
      for (let q = 0; q < total; q++) sortie[q] = (champ[q] + (q - p >= 0 ? champ[q - p] : 0) + (q + p < total ? champ[q + p] : 0)) / 3;
      champ = sortie;
    }
  }
  // surface nets
  const sommet = new Int32Array(total).fill(-1), P = [];
  const iso = .5, coins = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const aretesCube = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = coins.map(c => champ[id(i + c[0], j + c[1], k + c[2])]);
    let dedans = 0;
    for (const x of v) if (x > iso) dedans++;
    if (dedans === 0 || dedans === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of aretesCube) {
      if ((v[a] > iso) === (v[b] > iso)) continue;
      const t = (iso - v[a]) / (v[b] - v[a]);
      sx += coins[a][0] + t * (coins[b][0] - coins[a][0]); sy += coins[a][1] + t * (coins[b][1] - coins[a][1]); sz += coins[a][2] + t * (coins[b][2] - coins[a][2]); n++;
    }
    sommet[id(i, j, k)] = P.length / 3;
    P.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
  }
  const I = [];
  const quad = (a, b, c, d, sens) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (!sens) [b, d] = [d, b];
    const L = (u, v) => Math.hypot(P[3 * u] - P[3 * v], P[3 * u + 1] - P[3 * v + 1], P[3 * u + 2] - P[3 * v + 2]);
    if (L(a, c) <= L(b, d)) I.push(a, b, c, a, c, d); else I.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = id(i, j, k), dedans = champ[q] > iso;
    if (dedans !== champ[id(i + 1, j, k)] > iso) quad(sommet[id(i, j - 1, k - 1)], sommet[id(i, j, k - 1)], sommet[id(i, j, k)], sommet[id(i, j - 1, k)], dedans);
    if (dedans !== champ[id(i, j + 1, k)] > iso) quad(sommet[id(i - 1, j, k - 1)], sommet[id(i - 1, j, k)], sommet[id(i, j, k)], sommet[id(i, j, k - 1)], dedans);
    if (dedans !== champ[id(i, j, k + 1)] > iso) quad(sommet[id(i - 1, j - 1, k)], sommet[id(i, j - 1, k)], sommet[id(i, j, k)], sommet[id(i - 1, j, k)], dedans);
  }
  const brut = souder(Float64Array.from(P), Uint32Array.from(I), 1e-9);
  const reduit = simplifier(brut, { cible, poidsBord: 10 });
  // matière : vote des triangles d'origine les plus proches de sept points de chaque face (centre, milieux des côtés,
  // points vers les coins) ; à égalité, la peinture. Une grande face lointaine prend ainsi la matière qui la couvre,
  // pas celle d'une poignée ou d'un jonc voisin de son centre.
  const tout = fusionner(sources), proche = chercheur(tout), M = new Uint32Array(reduit.indices.length / 3);
  const POIDS = [[1 / 3, 1 / 3, 1 / 3], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.7, .15, .15], [.15, .7, .15], [.15, .15, .7]];
  const matiereLointaine = g => { const nom = NOMS_GROUPES[g] ?? 'noir'; return INDICE_GROUPE.get(nom === 'vitre' ? 'vitreOpaque' : nom === 'phare' ? 'optique' : GROUPES[nom].fx ? 'noir' : nom); };
  const peinture = INDICE_GROUPE.get('peinture');
  for (let f = 0; f < M.length; f++) {
    const a = 3 * reduit.indices[3 * f], b = 3 * reduit.indices[3 * f + 1], c = 3 * reduit.indices[3 * f + 2], R = reduit.positions;
    const voix = new Map();
    for (const [u, v, w] of POIDS) {
      const g = matiereLointaine(tout.matieres[proche(u * R[a] + v * R[b] + w * R[c], u * R[a + 1] + v * R[b + 1] + w * R[c + 1], u * R[a + 2] + v * R[b + 2] + w * R[c + 2]).face]);
      voix.set(g, (voix.get(g) || 0) + 1);
    }
    let choix = peinture, meilleur = voix.get(peinture) || 0;
    for (const [g, n] of voix) if (n > meilleur || (n === meilleur && g < choix && choix !== peinture)) { choix = g; meilleur = n; }
    M[f] = choix;
  }
  return { positions: reduit.positions, indices: reduit.indices, matieres: M, brut: brut.indices.length / 3, grille: N };
}
function fusionner(liste) {
  const P = [], I = [], M = [];
  for (const m of liste) {
    const b = P.length / 3;
    for (const v of m.positions) P.push(v);
    for (const i of m.indices) I.push(i + b);
    for (const g of m.matieres) M.push(g);
  }
  return { positions: Float64Array.from(P), indices: Uint32Array.from(I), matieres: Uint32Array.from(M) };
}

// ---------------------------------------------------------------- codage
const B64 = u8 => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64');
function octaedre(x, y, z) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / s, v = y / s;
  if (z < 0) { const pu = u, pv = v; u = (1 - Math.abs(pv)) * (pu >= 0 ? 1 : -1); v = (1 - Math.abs(pu)) * (pv >= 0 ? 1 : -1); }
  return [Math.round(Math.max(-1, Math.min(1, u)) * 32767), Math.round(Math.max(-1, Math.min(1, v)) * 32767)];
}
// Une pièce : faces d'un groupe, sommets uniques (position, normale) dans l'ordre de première apparition. ouv
// (facesOuvertes) : les faces des surfaces ouvertes passent en tête, leur nombre est écrit dans doubles.
function coder(m, N, groupe, ouv) {
  const cles = new Map(), pos = [], nor = [], idx = [];
  let doubles = 0;
  for (const tour of ouv ? [1, 0] : [0]) for (let f = 0; f < m.indices.length / 3; f++) {
    if (m.matieres[f] !== groupe || (ouv && ouv[f] !== tour)) continue;
    if (tour) doubles++;
    for (let k = 0; k < 3; k++) {
      const c = 3 * f + k, v = m.indices[c], o = octaedre(N[3 * c], N[3 * c + 1], N[3 * c + 2]), cle = v * 4294967296 + ((o[0] + 32768) * 65536 + (o[1] + 32768));
      let i = cles.get(cle);
      if (i === undefined) { i = pos.length / 3; cles.set(cle, i); pos.push(m.positions[3 * v], m.positions[3 * v + 1], m.positions[3 * v + 2]); nor.push(o[0], o[1]); }
      idx.push(i);
    }
  }
  if (!idx.length) return null;
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < lo[k]) lo[k] = pos[i]; if (pos[i] > hi[k]) hi[k] = pos[i]; }
  lo = lo.map(v => Math.floor(v * 1e6) / 1e6); hi = hi.map(v => Math.ceil(v * 1e6) / 1e6);   // bornes écrites telles quelles
  const q = new Uint16Array(pos.length);
  for (let i = 0; i < pos.length; i++) { const k = i % 3, e = hi[k] - lo[k]; q[i] = e > 0 ? Math.max(0, Math.min(65535, Math.round((pos[i] - lo[k]) / e * 65535))) : 0; }
  const n = pos.length / 3, indices = n <= 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx);
  return { lo, hi, sommets: n, triangles: idx.length / 3, ...(doubles ? { doubles } : {}),
    p: B64(new Uint8Array(q.buffer)), n: B64(new Uint8Array(Int16Array.from(nor).buffer)), i: B64(new Uint8Array(indices.buffer)), i32: n > 65536 };
}

// Le modèle se montre des deux côtés : ses 55 matériaux glTF sont à double face (doubleSided), ce que l'échange FERRO
// ne dit pas, et FERRO élimine les faces arrière de ses formes libres. Une surface ouverte (au moins une arête sans
// face voisine : anneau de la visière du combiné, tôles et garnitures d'une seule épaisseur) est donc doublée au
// chargement (src/voiture-205.js), chaque face retournée avec ses normales opposées ; un volume fermé n'en a pas
// besoin, ses faces arrière ne se voient pas. Les données n'en portent que le nombre : la copie retournée doublerait
// sommets et indices pour rien. Composantes par arêtes partagées, sommets soudés par position (souder) : une couture
// de matières n'ouvre rien.
function facesOuvertes(m) {
  const I = m.indices, nf = I.length / 3, parent = new Int32Array(nf), compte = new Map(), premiere = new Map();
  for (let f = 0; f < nf; f++) parent[f] = f;
  const racine = f => { while (parent[f] !== f) { parent[f] = parent[parent[f]]; f = parent[f]; } return f; };
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const a = I[3 * f + k], b = I[3 * f + (k + 1) % 3], c = a < b ? a * 4294967296 + b : b * 4294967296 + a;
    compte.set(c, (compte.get(c) || 0) + 1);
    const g = premiere.get(c);
    if (g === undefined) premiere.set(c, f); else { const r = racine(f), s = racine(g); if (r !== s) parent[r] = s; }
  }
  const ouverte = new Uint8Array(nf), faces = new Uint8Array(nf);
  for (const [c, n] of compte) if (n === 1) ouverte[racine(premiere.get(c))] = 1;
  for (let f = 0; f < nf; f++) faces[f] = ouverte[racine(f)];
  return faces;
}

// Les normales FERRO du modèle r6 décrivent la courbure de la tôle entre les arches de roues.
// Les recalculer sur les triangles réduits imprime leur diagonale dans le reflet du vernis.
// Reporter aussi le galbe du verre et des jantes. Le transfert se fait dans le repère en mètres,
// par matière, afin de ne jamais emprunter la normale d'un joint ou du pneu voisin.
const SURFACES_REFLET = {
  caisse: ['body', 'Carrosserie_peinture', ['peinture']],
  vitres: ['glazing', 'Slight_green_glazing', ['vitre', 'pareBrise']],
  roue: ['wheel_FL', 'Speedline_satin_alloy', ['jante']],
};
const sourcesReflet = new Map();
function sourceReflet(partie) {
  if (sourcesReflet.has(partie)) return sourcesReflet.get(partie);
  const [groupe, matiere, recettes] = SURFACES_REFLET[partie];
  const points = [], axes = [];
  for (const f of modele.shapes.filter(s => s.group === groupe && s.material === matiere)) {
    for (const tri of f.triangles) for (let coin = 0; coin < 3; coin++) {
      const local = tri[coin].map((x, k) => f.centre[k] + x * f.taille[k]);
      points.push(...(partie === 'roue' ? local : appliquer(monde(groupe), ...local)));
      // Le format exprime la normale dans le cube normalisé. Les groupes de ces pièces
      // ont une base identité, contrôlée à la lecture du modèle.
      const n = tri[coin+3].map((x, k) => x / f.taille[k]), l = Math.hypot(...n);
      axes.push(n.map(x => x / l));
    }
  }
  const indices = Uint32Array.from({ length: axes.length }, (_, i) => i);
  const source = { points, axes, proche: chercheur({ positions: points, indices }), groupes: new Set(recettes.map(n => INDICE_GROUPE.get(n))) };
  sourcesReflet.set(partie, source);
  return source;
}
function reporterReflets(partie, m, N) {
  const source = sourceReflet(partie), P = m.positions, projections = new Map(), A = source.points;
  const produit = (u, v) => u[0]*v[0] + u[1]*v[1] + u[2]*v[2];
  for (let c = 0; c < m.indices.length; c++) {
    if (!source.groupes.has(m.matieres[Math.floor(c/3)])) continue;
    const v = m.indices[c], n = 3*c, j = 3*v;
    if (!projections.has(v)) {
      const {face} = source.proche(P[j], P[j+1], P[j+2]), a = 9*face;
      const u = [], w = [], t = [];
      for (let k = 0; k < 3; k++) {
        u.push(A[a+3+k]-A[a+k]); w.push(A[a+6+k]-A[a+k]); t.push(P[j+k]-A[a+k]);
      }
      const uu = produit(u,u), uw = produit(u,w), ww = produit(w,w), tu = produit(t,u), tw = produit(t,w);
      const det = uu*ww-uw*uw;
      let normale = null;
      if (det > 1e-20) {
        const b = Math.max(0, (tu*ww-tw*uw)/det), d = Math.max(0, (tw*uu-tu*uw)/det);
        const premier = Math.max(0, 1-b-d), tri = 3*face;
        normale = [0,1,2].map(k => premier*source.axes[tri][k] + b*source.axes[tri+1][k] + d*source.axes[tri+2][k]);
        const l = Math.hypot(...normale); normale = l > 1e-8 ? normale.map(x => x/l) : null;
      }
      projections.set(v, normale);
    }
    const normale = projections.get(v);
    // Face opposée d'une tôle mince ou arête franche : préférer la normale géométrique de ce côté.
    if (normale && normale[0]*N[n] + normale[1]*N[n+1] + normale[2]*N[n+2] > .80)
      N.set(normale, n);
  }
}
// ---------------------------------------------------------------- niveaux
const sortie = [], bilan = [], debut = performance.now();
const origines = {};
for (const [partie, niveaux] of Object.entries(NIVEAUX)) {
  if (!pieces[partie] && partie !== 'optiquesArriere') continue;   // aiguilles d'une révision qui n'en a pas (avant la 6)
  for (const [niveau, regle] of Object.entries(niveaux)) {
    let m;
    if (regle.enveloppe) {
      const sources = [maillageDe('caisse', [], true), origines.vitres || (origines.vitres = maillageDe('vitres'))];
      m = enveloppe(sources, .025, 2, 700);
      bilan.push({ partie, niveau, triangles: m.indices.length / 3, note: `enveloppe ${m.grille.join('×')}, ${m.brut} triangles avant réduction` });
    } else {
      const base0 = regle.sans ? maillageDe(partie, regle.sans) : origines[partie] || (origines[partie] = maillageDe(partie));
      let base = partie === 'vitres' ? feuillets(base0) : base0;
      if (regle.petits) base = retirerPetits(base, regle.petits);
      m = simplifier(base, { tolerance: regle.tolerance });
      if (partie === 'vitres') m.matieres = m.matieres.map(g => g >> 1);
      const ref = origines[partie] || base0, e = RAPPORT ? ecart(ref, m, 20000) : null;
      bilan.push({ partie, niveau, triangles: m.indices.length / 3, note: e ? `écart max ${(e.max * 1000).toFixed(1)} mm, moyen ${(e.moyenne * 1000).toFixed(2)} mm` : '' });
    }
    const N = normales(m, ARETE_VIVE[regle.enveloppe ? 'enveloppe' : partie.startsWith('aiguille_') ? 'aiguilles' : partie]);
    if (SURFACES_REFLET[partie] && niveau !== 'simple') reporterReflets(partie, m, N);
    // double face : partout sauf les vitres (leurs deux feuillets sont gardés), les inscriptions (vues de face) et
    // l'enveloppe lointaine (fermée)
    const ouv = partie === 'vitres' || partie === 'inscriptions' || regle.enveloppe ? null : facesOuvertes(m);
    const nd = ouv ? ouv.reduce((s, v) => s + v, 0) : 0;
    if (nd) bilan[bilan.length - 1].note += (bilan[bilan.length - 1].note ? ', ' : '') + `+${nd} faces retournées au chargement (surfaces ouvertes)`;
    const presents = [...new Set(m.matieres)].sort((a, b) => a - b);
    for (const g of presents) {
      const c = coder(m, N, g, nd ? ouv : null), nom = NOMS_GROUPES[g];
      if (!c) continue;
      const def = GROUPES[nom];
      sortie.push(Object.assign({ niveau, partie, groupe: nom, mat: def.mat }, def.livree ? { livree: true } : { couleur: couleurGroupe(partie === 'caisse' && regle.enveloppe ? 'caisse' : partie, nom).map(v => +v.toFixed(4)) },
        def.fx ? { fx: true, alpha: def.alpha } : {}, def.feuStop ? { feuStop: true } : {}, c));
    }
  }
}

// ---------------------------------------------------------------- fichier
// Le niveau moyen garde le contour de chaque doigt et les neuf prises de la main de course.
// Réduire la prise neutre une fois, puis rattacher chaque sommet réduit au sommet d'origine
// le plus proche. Les autres poses retrouveront ainsi exactement le même point sur leur peau.
function coinsDuGantMoyen() {
  const {p, i} = globalThis.BITUME.main.donneesGant;
  const octets = code => Uint8Array.from(Buffer.from(code, 'base64')).buffer;
  const positions = Float64Array.from(new Int16Array(octets(p)), x => x * .0001);
  const indices = new Uint16Array(octets(i)), premierCoin = [];
  indices.forEach((v, coin) => { premierCoin[v] ??= coin; });
  const reduit = simplifier({ positions, indices }, { tolerance: .002 });
  const coins = [];
  for (let j = 0; j < reduit.positions.length; j += 3) {
    let minimum = Infinity, meilleur;
    for (let k = 0; k < positions.length; k += 3) {
      const d = (positions[k] - reduit.positions[j]) ** 2 + (positions[k+1] - reduit.positions[j+1]) ** 2 + (positions[k+2] - reduit.positions[j+2]) ** 2;
      if (d < minimum) { minimum = d; meilleur = premierCoin[k/3]; }
    }
    coins.push(meilleur);
  }
  const triangles = [];
  for (let j = 0; j < reduit.indices.length; j += 3) {
    const a = coins[reduit.indices[j]], b = coins[reduit.indices[j+1]], c = coins[reduit.indices[j+2]];
    if (a !== b && a !== c && b !== c) triangles.push(a, b, c);
  }
  return Buffer.from(Uint16Array.from(triangles).buffer).toString('base64');
}

// triangles dessinés : faces des données et leurs copies retournées au chargement (doubles)
const total = niveau => sortie.filter(p => p.niveau === niveau).reduce((s, p) => s + (p.triangles + (p.doubles || 0)) * (p.partie === 'roue' ? 4 : 1), 0);
const donnees = {
  source: { fichier: path.relative(RACINE, SOURCE).split(path.sep).join('/'), sha256: empreinte, revision: meta.asset_revision ?? null, nom: meta.name },
  dimensions: meta.nominal_dimensions_m,
  roue: { x: ROUE[0], y: ROUE[1], z: ROUE[2], rayon: meta.nominal_dimensions_m.tire_radius },
  volant: VOLANT, coinsGantMoyen: coinsDuGantMoyen(),
  // aiguilles des cadrans (vide avant la révision 6) : la pièce aiguille_<cadran> du niveau cockpit tourne autour de axe
  aiguilles: AIGUILLES.map(({ groupe, ...a }) => a),
  oeil: meta.driver_eye_gltf, cible: meta.driver_target_gltf,
  // rétroviseurs extérieurs : centre, largeur, hauteur et orientation de la glace (relevés sur Mirror_silver)
  retroviseurs: retroviseurs(),
  couleurs: palette.palette.map(c => ({ id: c.id, nom: c.name, couleur: c.baseColor.slice(0, 3).map(v => +v.toFixed(5)), metal: c.metallic })),
  couleurDefaut: palette.default,
  triangles: { cockpit: total('cockpit'), complet: total('complet'), moyen: total('moyen'), simple: total('simple') },
  pieces: sortie,
};
// Glaces des rétroviseurs (matériau Mirror_silver) : centre, normale tournée vers l'arrière, largeur et hauteur dans
// leur plan. Rangées par position : gauche (z < −0,4), droite (z > 0,4), intérieur (au milieu).
function retroviseurs() {
  const cotes = { gauche: [], droit: [], interieur: [] };
  for (const forme of modele.shapes) {
    if (forme.material !== 'Mirror_silver') continue;
    const w = monde(forme.group), c = forme.centre, t = forme.taille;
    for (const tri of forme.triangles) {
      const p = [0, 1, 2].map(k => appliquer(w, c[0] + t[0] * tri[k][0], c[1] + t[1] * tri[k][1], c[2] + t[2] * tri[k][2]));
      const z = (p[0][2] + p[1][2] + p[2][2]) / 3;
      (z < -.4 ? cotes.gauche : z > .4 ? cotes.droit : cotes.interieur).push(...p);
    }
  }
  const mesure = pts => {
    if (!pts.length) return null;
    const m = [0, 0, 0];
    for (const p of pts) for (let k = 0; k < 3; k++) m[k] += p[k] / pts.length;
    const C = new Float64Array(9);
    for (const p of pts) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[3 * i + j] += (p[i] - m[i]) * (p[j] - m[j]);
    let n = axeFaible(C);
    if (n[0] > 0) n = n.map(v => -v);
    const lu = Math.hypot(n[2], n[0]), u = [n[2] / lu, 0, -n[0] / lu], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of pts) {
      const d = [p[0] - m[0], p[1] - m[1], p[2] - m[2]], a = d[0] * u[0] + d[2] * u[2], b = d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
      u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b);
    }
    const centre = [0, 1, 2].map(k => m[k] + u[k] * (u0 + u1) / 2 + v[k] * (v0 + v1) / 2);
    const r = x => +x.toFixed(4);
    return { centre: centre.map(r), normale: n.map(r), l: r(u1 - u0), h: r(v1 - v0) };
  };
  return { gauche: mesure(cotes.gauche), droit: mesure(cotes.droit), interieur: mesure(cotes.interieur) };
}
const corps = JSON.stringify(donnees);
const texte = `// Généré par tools/preparer-205.mjs depuis ${donnees.source.fichier} (sha256 ${empreinte.slice(0, 16)}…) : ne pas éditer.
// Modèle de David (révision ${donnees.source.revision}) réduit pour le jeu : ${donnees.triangles.complet} triangles de près, ${donnees.triangles.moyen} au
// niveau moyen, ${donnees.triangles.simple} au loin, ${donnees.triangles.cockpit} vu du siège (quatre roues comprises). Relancer l'outil après
// chaque livraison du modèle.
(function (B) {
  'use strict';
  B.donnees205 = ${corps};
})(globalThis.BITUME = globalThis.BITUME || {});
`;
writeFileSync(SORTIE, texte);
for (const b of bilan) console.log(`${b.partie.padEnd(10)} ${b.niveau.padEnd(8)} ${String(b.triangles).padStart(6)} triangles ${b.note}`);
console.log('par niveau (quatre roues) :', JSON.stringify(donnees.triangles));
console.log(`ÉCRIT ${path.relative(RACINE, SORTIE)} : ${sortie.length} pièces, ${texte.length} octets, ${(performance.now() - debut) / 1000 | 0} s ; source ${empreinte.slice(0, 16)}`);
