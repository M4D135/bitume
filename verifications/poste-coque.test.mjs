/* BITUME — réception autonome de la coque du poste, caméra 1672 × 941. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const code = readFileSync(new URL('../src/poste/coque.js', import.meta.url), 'utf8');
function charger() {
  const math = Object.create(Math);
  math.random = () => { throw new Error('Un module de géométrie ne doit pas tirer au hasard.'); };
  const contexte = vm.createContext({ Math: math });
  vm.runInContext(code, contexte, { filename: 'src/poste/coque.js', timeout: 2000 });
  return contexte.BITUME.poste.coque;
}
const coque = charger();
const pieces = coque.creer();
const peinture = pieces.filter(p => p.mat === 16);
const points = pieces.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const pointsPeints = peinture.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
const sous = (a, b) => a.map((v, i) => v - b[i]);
const scal = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const distance = (a, b) => Math.hypot(...sous(a, b));
function contient(cible, liste = pointsPeints, tolerance = 1e-8) {
  assert.ok(liste.some(p => distance(p, cible) <= tolerance), `Sommet physique absent : ${cible}`);
}
function projeter([x, y, z]) {
  const X = x + .61, Y = y - .779, c = Math.cos(.02245), s = Math.sin(.02245);
  const d = X * c + Y * s;
  assert.ok(d > 0, 'Un sommet est derrière la caméra de réception.');
  return [840 + 1314 * z / d, 470.5 - 1314 * (-X * s + Y * c) / d];
}

test('API autonome, déterministe et sans mutation des résultats précédents', () => {
  assert.equal(typeof coque.creer, 'function');
  const copie = JSON.stringify(pieces);
  const options = Object.freeze({});
  assert.equal(JSON.stringify(coque.creer(options)), copie);
  assert.equal(JSON.stringify(charger().creer()), copie);
  const autre = coque.creer();
  autre[0].tri[0][0][0] += 1;
  assert.equal(JSON.stringify(pieces), copie, 'Deux créations partagent des sommets mutables.');
});

test('contrat de pièces, nombres finis, normales unitaires et faces orientées', () => {
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  const noms = new Set();
  let triangles = 0;
  for (const p of pieces) {
    assert.equal(typeof p.nom, 'string');
    assert.ok(p.nom.length && !noms.has(p.nom), `Nom absent ou dupliqué : ${p.nom}`);
    noms.add(p.nom);
    assert.equal(p.groupe, 'caisse');
    assert.ok([16, 1.125, 1.25, 7.25, 7.375, 28.125, 29.125, 7].includes(p.mat), `Matière ${p.mat}`);
    assert.equal(p.couleur.length, 3);
    assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(Array.isArray(p.tri) && p.tri.length > 0, p.nom);
    triangles += p.tri.length;
    for (const t of p.tri) {
      assert.equal(t.length, 6, p.nom);
      for (const v of t) {
        assert.equal(v.length, 3, p.nom);
        assert.ok(v.every(Number.isFinite), `${p.nom} contient une coordonnée non finie.`);
      }
      const face = croix(sous(t[1], t[0]), sous(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-14, `${p.nom} contient une face dégénérée.`);
      if (p.mat === 16) {
        assert.ok(face[1] / aireDouble >= -1e-8, `${p.nom} : peau extérieure tournée vers le bas.`);
        if (Math.abs(face[1] / aireDouble) < 1e-8) {
          if (Math.abs(face[0]) / aireDouble > .999) {
            // Bouchons des deux extrémités du bord roulé.
            const x = t[0][0];
            assert.ok(Math.abs(x - .15) < 1e-8 || Math.abs(x - .90) < 1e-8);
            assert.ok(face[0] * (x < .5 ? -1 : 1) > 0, 'Bouchon du roulé inversé.');
          } else {
            const z = (t[0][2] + t[1][2] + t[2][2]) / 3;
            assert.ok(face[2] * z > 0, `${p.nom} : chant extérieur tourné vers le cockpit.`);
          }
        }
      }
      if (p.nom === 'coque-interieur-mat') {
        assert.ok(face[1] / aireDouble <= 1e-8, 'La doublure doit présenter sa face inférieure.');
      }
      for (const n of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-8, `${p.nom} : normale non unitaire.`);
        assert.ok(scal(face, n) / aireDouble > 0, `${p.nom} : normale opposée à la face.`);
      }
    }
  }
  assert.ok(triangles <= 12000, `${triangles} triangles pour un budget de 12000.`);
  console.log(`Coque : ${triangles} triangles, ${pieces.length} pièces.`);
});

test('sections, arche, largeur, rails et épaisseur restent en mètres', () => {
  const section = [[0, .634], [.049, .631], [.095, .616], [.137, .594], [.171, .569], [.22, .55], [.256, .532]];
  const arche = [[0, .605], [.079, .594], [.121, .577], [.165, .563], [.2, .541], [.235, .51]];
  for (const sens of [-1, 1]) {
    for (const [z, y] of section) contient([.89, y, sens * z]);
    for (const [z, y] of arche) contient([.64, y, sens * z]);
    for (const x of [.15, .90]) contient([x, .533, sens * .256]);
    contient([.15, .51, sens * .235]);
  }
  for (const [x, sommet, largeur] of [[1.3, .57, .2], [1.9, .35, .12]]) {
    contient([x, sommet, 0]);
    const sectionX = pointsPeints.filter(p => Math.abs(p[0] - x) < 1e-9);
    assert.ok(Math.abs(Math.max(...sectionX.map(p => Math.abs(p[2]))) - largeur) < 1e-8);
  }
  // La doublure à 3 cm est mesurée sous l'arche, pas sur l'axe du jonc.
  contient([.64, .605 - .03, 0], points);
  assert.ok(points.every(p => p[1] >= 0), 'La coque passe sous le sol.');
});

test('peinture bord à bord, couleurs linéaires et normales continues aux joints', () => {
  const rouge = JSON.stringify([.62, .035, .018]), blanc = JSON.stringify([.72, .68, .62]);
  const faces = new Set(), aretes = new Map();
  assert.ok(peinture.some(p => JSON.stringify(p.couleur) === rouge));
  assert.ok(peinture.some(p => JSON.stringify(p.couleur) === blanc));
  for (const p of peinture) {
    const couleur = JSON.stringify(p.couleur);
    assert.ok(couleur === rouge || couleur === blanc, `Peinture inattendue sur ${p.nom}`);
    for (const t of p.tri) {
      const ids = t.slice(0, 3).map(cle);
      const face = croix(sous(t[1], t[0]), sous(t[2], t[0]));
      const normaleFace = face.map(v => v / Math.hypot(...face));
      const id = [...ids].sort().join('|');
      assert.ok(!faces.has(id), 'Deux triangles peints se superposent.');
      faces.add(id);
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3, k = [ids[i], ids[j]].sort().join('|');
        if (!aretes.has(k)) aretes.set(k, []);
        aretes.get(k).push({ couleur, normaleFace, normales: new Map([[ids[i], t[3 + i]], [ids[j], t[3 + j]]]) });
      }
    }
  }
  let joints = 0;
  for (const [id, usages] of aretes) {
    assert.ok(usages.length <= 2, `Plus de deux faces partagent une arête peinte : ${id}`);
    if (usages.length !== 2 || usages[0].couleur === usages[1].couleur) continue;
    // Un chant vertical peut rejoindre une bande claire par une vraie arête
    // vive. Seules les coutures dans une même peau doivent rester lissées.
    if (scal(usages[0].normaleFace, usages[1].normaleFace) < Math.cos(Math.PI / 4)) continue;
    joints++;
    for (const [sommet, normale] of usages[0].normales) {
      assert.ok(scal(normale, usages[1].normales.get(sommet)) > 1 - 1e-8, 'Le joint de peinture produit une cassure de normale.');
    }
  }
  assert.ok(joints >= 8, 'Les bandes doivent partager les arêtes de la coque rouge.');
});

test('silhouette peinte réelle à moins de 3 px des seize repères symétriques', () => {
  // Enveloppe supérieure de toutes les faces peintes projetées : une arête
  // interne ou masquée ne peut pas faire passer ce contrôle de silhouette.
  const aretes = peinture.flatMap(p => p.tri.flatMap(t => {
    const v = t.slice(0, 3).map(projeter);
    return [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]];
  }));
  const cibles = [[838, 628], [757, 643], [720, 662], [690, 684], [647, 700], [597, 732], [533, 790], [417, 903]];
  const ecarts = [];
  for (const cible of cibles) for (const cote of [-1, 1]) {
    const u = 840 + cote * (cible[0] - 840), v = cible[1];
    const proches = aretes.filter(([a, b]) => Math.min(a[0], b[0]) <= u + 3 && Math.max(a[0], b[0]) >= u - 3);
    let ecart = Infinity;
    for (let i = -150; i <= 150; i++) {
      const x = u + i * .02;
      let haut = Infinity;
      for (const [a, b] of proches) {
        if (x < Math.min(a[0], b[0]) - 1e-10 || x > Math.max(a[0], b[0]) + 1e-10) continue;
        const dx = b[0] - a[0];
        haut = Math.min(haut, Math.abs(dx) < 1e-12 ? Math.min(a[1], b[1]) : a[1] + (b[1] - a[1]) * (x - a[0]) / dx);
      }
      ecart = Math.min(ecart, Math.hypot(x - u, haut - v));
    }
    ecarts.push(ecart);
    assert.ok(ecart <= 3, `Silhouette (${u},${v}) : ${ecart.toFixed(3)} px.`);
  }
  console.log(`Silhouette : maximum ${Math.max(...ecarts).toFixed(3)} px ; moyenne ${(ecarts.reduce((a, b) => a + b, 0) / ecarts.length).toFixed(3)} px (pas de mesure 0,02 px).`);
});
