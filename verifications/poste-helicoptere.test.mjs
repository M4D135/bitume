// Mission 22 : contrat des pièces, deux niveaux, cotes et géométrie de l'hélicoptère.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/poste/helicoptere.js', import.meta.url), 'utf8');
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const GROUPES = new Set(['helicoptere', 'rotor', 'rotor-queue']);
const sous = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nombreTriangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');

function charger() {
  const maths = Object.create(null, Object.getOwnPropertyDescriptors(Math));
  maths.random = () => { throw new Error('Le générateur ne doit pas appeler Math.random'); };
  const temoin = Object.freeze({ intact: true });
  const contexte = {
    Math: Object.freeze(maths),
    Date: undefined,
    BITUME: { temoin, poste: { temoin } }
  };
  runInNewContext(source, contexte, { filename: 'helicoptere.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin, 'les autres modules doivent être préservés');
  assert.equal(contexte.BITUME.poste.temoin, temoin, 'les autres pièces doivent être préservées');
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['helicoptere', 'temoin']);
  assert.equal(typeof contexte.BITUME.poste.helicoptere.creer, 'function');
  return contexte.BITUME.poste.helicoptere;
}

function boite(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], tri[i][k]);
      max[k] = Math.max(max[k], tri[i][k]);
    }
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}

function proche(obtenu, attendu, tolerance, message) {
  assert.ok(Math.abs(obtenu - attendu) <= tolerance, `${message} : ${obtenu}, attendu ${attendu} ± ${tolerance}`);
}

function trouver(pieces, nom) {
  const piece = pieces.find(p => p.nom === 'poste-helicoptere-' + nom);
  assert.ok(piece, `pièce nécessaire absente : ${nom}`);
  return piece;
}

let compte = 0;
function verifier(nom, action) {
  action();
  compte++;
  console.log(`ok  ${nom}`);
}

const H = charger();
const niveaux = [0, 1].map(niveau => H.creer(Object.freeze({ niveau })));

verifier('chargement autonome, sans dépendance, DOM, réseau ni hasard global', () => {
  // Le contexte ci-dessus ne fournit ni module, ni require, ni navigateur.
  const executable = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(executable, /\bMath\s*\.\s*random\s*\(/);
  assert.doesNotMatch(executable, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.doesNotMatch(executable, /\b(?:import|export)\s/);
});

for (let niveau = 0; niveau <= 1; niveau++) {
  const pieces = niveaux[niveau];

  verifier(`niveau ${niveau} : format, matériaux, couleurs linéaires et groupes`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set(), groupes = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-helicoptere-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
      noms.add(piece.nom);
      assert.ok(MATIERES.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
      assert.ok(GROUPES.has(piece.groupe), `${piece.nom} : groupe ${piece.groupe}`);
      groupes.add(piece.groupe);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, `${piece.nom} : RGB`);
      for (const v of piece.couleur) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${piece.nom} : couleur hors [0,1]`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : géométrie vide`);
    }
    assert.deepEqual([...groupes].sort(), [...GROUPES].sort());
  });

  verifier(`niveau ${niveau} : aucun NaN, triangles non dégénérés, normales unitaires et orientées`, () => {
    let lisses = 0;
    for (const piece of pieces) for (let index = 0; index < piece.tri.length; index++) {
      const tri = piece.tri[index], ou = `${piece.nom}, triangle ${index}`;
      assert.ok(Array.isArray(tri) && tri.length === 6, `${ou} : format [A,B,C,nA,nB,nC]`);
      for (const v of tri) {
        assert.ok(Array.isArray(v) && v.length === 3, `${ou} : vecteur XYZ`);
        for (const c of v) assert.ok(Number.isFinite(c), `${ou} : coordonnée non finie`);
      }
      const face = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${ou} : face dégénérée`);
      for (let i = 3; i < 6; i++) {
        proche(Math.hypot(...tri[i]), 1, 1e-8, `${ou} : normale ${i - 3}`);
        assert.ok(scal(face, tri[i]) / aireDouble > 1e-7, `${ou} : normale opposée ou tangente à la face`);
      }
      if (scal(tri[3], tri[4]) < .99999 || scal(tri[3], tri[5]) < .99999) lisses++;
    }
    assert.ok(lisses > 50, 'les surfaces courbes doivent porter des normales lissées');
  });

  verifier(`niveau ${niveau} : budget de triangles`, () => {
    const budget = niveau === 0 ? 9000 : 1200, total = nombreTriangles(pieces);
    assert.ok(total > 0 && total <= budget, `${total} triangles pour un budget de ${budget}`);
  });

  verifier(`niveau ${niveau} : 9 m de longueur, patins au sol et encombrement cohérent`, () => {
    const b = boite(pieces);
    proche(b.taille[0], 9, 1e-7, 'longueur hors tout, rotors au repos');
    proche(b.min[0], -5.90, 1e-7, 'extrémité arrière');
    proche(b.max[0], 3.10, 1e-7, 'nez vers +x');
    proche(b.min[1], 0, 1e-7, 'sol y = 0');
    assert.ok(b.max[1] > 3 && b.max[1] < 4.2, `hauteur : ${b.max[1]}`);
    assert.ok(b.taille[2] > 7 && b.taille[2] < 8.5, `envergure rotor : ${b.taille[2]}`);
  });

  verifier(`niveau ${niveau} : rotor principal et anti-couple séparés`, () => {
    const principal = boite(pieces.filter(p => p.groupe === 'rotor'));
    const queue = boite(pieces.filter(p => p.groupe === 'rotor-queue'));
    assert.ok(principal.taille[2] > 7 && principal.taille[0] < 2, 'rotor principal transversal au repos');
    assert.ok(principal.min[1] > 2.8, 'rotor principal au-dessus de la cabine');
    assert.ok(queue.max[0] < -4, 'anti-couple sur la queue');
    assert.ok(queue.taille[2] < .6, 'anti-couple dans le plan xy, axe z');
    assert.ok(queue.taille[0] > 1.2 && queue.taille[1] > .1, 'vraies pales anti-couple');
  });

  verifier(`niveau ${niveau} : verrière courbe, poutre, patins symétriques et caméra sous le nez`, () => {
    const verre = boite([trouver(pieces, 'verriere-bulle')]);
    assert.ok(verre.max[0] > 2.9 && verre.taille[0] > 2 && verre.taille[1] > 1 && verre.taille[2] > 1.3, 'bulle vitrée en volume');
    const poutre = boite([trouver(pieces, 'poutre-fuselee')]);
    assert.ok(poutre.min[0] < -5.3 && poutre.max[0] < -1, 'poutre tournée vers l’arrière');
    const patins = trouver(pieces, 'patins-tubes');
    const gauche = [], droite = [];
    for (const t of patins.tri) for (const p of t.slice(0, 3)) (p[2] < 0 ? gauche : droite).push(p);
    assert.ok(gauche.length > 0 && droite.length > 0, 'deux patins distincts');
    const cle = p => p.map(v => Math.round(v * 1e7)).join(',');
    const pointsDroite = new Set(droite.map(cle));
    for (const p of gauche) assert.ok(pointsDroite.has(cle([p[0], p[1], -p[2]])), 'patins symétriques');
    proche(Math.min(...gauche.map(p => p[1])), 0, 1e-7, 'contact patin gauche');
    proche(Math.min(...droite.map(p => p[1])), 0, 1e-7, 'contact patin droit');
    const camera = boite([trouver(pieces, 'camera-boule')]);
    assert.ok(camera.min[0] > 1 && camera.min[1] > 0 && camera.max[1] < 1, 'caméra suspendue sous l’avant');
    for (const dimension of camera.taille) assert.ok(dimension > .60 && dimension < .75, 'caméra ronde');
    const objectif = boite([trouver(pieces, 'camera-lentille')]);
    assert.ok(objectif.max[0] > camera.max[0], 'objectif tourné vers +x');
    assert.equal(trouver(pieces, 'camera-fourche').groupe, 'helicoptere');
  });

  verifier(`niveau ${niveau} : faces de la caméra tournées hors du volume`, () => {
    // Contrôle indépendant des normales déclarées : la caméra sphérique est
    // centrée sur [1.65, 0.53, 0], la normale géométrique doit en sortir.
    const centre = [1.65, .53, 0];
    for (const tri of trouver(pieces, 'camera-boule').tri) {
      const face = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
      const milieu = [0, 1, 2].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3);
      assert.ok(scal(face, sous(milieu, centre)) > 0, 'face de la boule dirigée vers son intérieur');
      for (let i = 0; i < 3; i++) {
        const rayon = sous(tri[i], centre);
        proche(Math.hypot(...rayon), .34, 1e-8, 'rayon de la caméra');
        proche(scal(rayon, tri[i + 3]), .34, 1e-8, 'normale lissée de la caméra');
      }
    }
  });

  verifier(`niveau ${niveau} : pales et normales symétriques par demi-tour autour des pivots`, () => {
    const cle = p => p.map(v => Math.round(v * 1e8)).join(',');
    const rotors = [
      { noms: ['rotor-pales', 'rotor-bouts-jaunes'], pivot: [-.8, 3.35, 0], axe: 1 },
      { noms: ['rotor-queue-pales', 'rotor-queue-bouts'], pivot: [-5.15, 1.98, .43], axe: 2 }
    ];
    for (const { noms, pivot, axe } of rotors) {
      const pales = noms.map(nom => trouver(pieces, nom));
      const normalesParPoint = new Map();
      for (const pale of pales) for (const tri of pale.tri) for (let i = 0; i < 3; i++) {
        const k = cle(tri[i]);
        if (!normalesParPoint.has(k)) normalesParPoint.set(k, []);
        normalesParPoint.get(k).push(tri[i + 3]);
      }
      for (const pale of pales) for (const tri of pale.tri) for (let i = 0; i < 3; i++) {
        const oppose = tri[i].map((v, k) => k === axe ? v : 2 * pivot[k] - v);
        const normale = tri[i + 3].map((v, k) => k === axe ? v : -v);
        const candidates = normalesParPoint.get(cle(oppose));
        assert.ok(candidates, `${pale.nom} : sommet sans homologue après demi-tour`);
        assert.ok(candidates.some(n => Math.hypot(...sous(n, normale)) < 1e-7), `${pale.nom} : normale sans homologue après demi-tour`);
      }
    }
  });

  verifier(`niveau ${niveau} : stabilisateurs hors du disque anti-couple`, () => {
    const tournant = pieces.filter(p => p.groupe === 'rotor-queue');
    let rayon = 0;
    for (const piece of tournant) for (const tri of piece.tri) for (const p of tri.slice(0, 3)) {
      rayon = Math.max(rayon, Math.hypot(p[0] + 5.15, p[1] - 1.98));
    }
    const stabilisateurs = boite([trouver(pieces, 'stabilisateurs')]);
    assert.ok(stabilisateurs.min[0] - (-5.15 + rayon) > .15, 'au moins 15 cm de dégagement pour toute rotation');
  });

  verifier(`niveau ${niveau} : déterminisme après alternance et nouveau contexte`, () => {
    const attendu = empreinte(pieces);
    H.creer({ niveau: 1 - niveau });
    assert.equal(empreinte(H.creer({ niveau })), attendu, 'les appels précédents ne changent pas le résultat');
    assert.equal(empreinte(charger().creer({ niveau })), attendu, 'même géométrie dans un contexte neuf');
  });
}

verifier('le niveau 1 allège le modèle et préserve son encombrement', () => {
  assert.ok(nombreTriangles(niveaux[1]) < nombreTriangles(niveaux[0]));
  const a = boite(niveaux[0]), b = boite(niveaux[1]);
  for (let k = 0; k < 3; k++) {
    proche(b.min[k], a.min[k], .035, `borne basse axe ${k}`);
    proche(b.max[k], a.max[k], .035, `borne haute axe ${k}`);
  }
});

verifier('la bande rouge de dérive conserve ses limites entre les deux niveaux', () => {
  const a = boite([trouver(niveaux[0], 'derive-sommet-rouge')]);
  const b = boite([trouver(niveaux[1], 'derive-sommet-rouge')]);
  proche(b.min[1], a.min[1], 1e-8, 'limite basse de la bande');
  proche(b.max[1], a.max[1], 1e-8, 'limite haute de la bande');
  assert.ok(a.min[1] > 2.8, 'le rouge reste au sommet de la dérive');
});

verifier('le niveau par défaut est 0, avec ou sans objet d’options', () => {
  const attendu = empreinte(niveaux[0]);
  assert.equal(empreinte(H.creer()), attendu);
  assert.equal(empreinte(H.creer(null)), attendu);
  assert.equal(empreinte(H.creer({})), attendu);
});

console.log(`hélicoptère : ${compte} vérifications passées ; niveau 0 ${nombreTriangles(niveaux[0])}/9000, niveau 1 ${nombreTriangles(niveaux[1])}/1200 triangles`);
