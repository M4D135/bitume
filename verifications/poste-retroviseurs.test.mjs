// BITUME — réception des deux rétroviseurs : géométrie pure, glaces et projection du poste.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/retroviseurs.js', import.meta.url), 'utf8');
const maths = Object.create(Math);
Object.defineProperty(maths, 'random', { value() { throw new Error('Math.random interdit'); } });
const contexte = { Math: maths, BITUME: {} };
for (const nom of ['window', 'document', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Image', 'OffscreenCanvas']) {
  Object.defineProperty(contexte, nom, { get() { throw new Error(`${nom} interdit`); } });
}
vm.runInNewContext(source, contexte, { filename: 'retroviseurs.js', timeout: 5000 });
const R = contexte.BITUME.poste.retroviseurs;
const copie = valeur => JSON.parse(JSON.stringify(valeur));
const glacesInitiales = copie(R.glaces);
const options = Object.freeze({});
const pieces = copie(R.creer(options));
const glaces = copie(R.glaces);
const sous = (a, b) => a.map((v, i) => v - b[i]);
const scal = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const proche = (a, b, e = 1e-10) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b} (±${e})`);
const vecteur = (a, b, e = 1e-10) => a.forEach((v, i) => proche(v, b[i], e));
const fini = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
const cle = a => a.map(v => v.toFixed(12)).join(',');
const projection = ([x, y, z]) => {
  const X = x + .61, Y = y - .779, p = .02245;
  const d = X * Math.cos(p) + Y * Math.sin(p), u = -X * Math.sin(p) + Y * Math.cos(p);
  assert.ok(d > 0);
  return [840 + 1314 * z / d, 470.5 - 1314 * u / d];
};
let controles = 0;
function verifier(nom, essai) {
  try { essai(); controles++; console.log(`ok  ${nom}`); }
  catch (erreur) { console.error(`FAIL ${nom}: ${erreur.stack}`); process.exit(1); }
}

verifier('module autonome : aucune dépendance au navigateur, au réseau ou au hasard', () => {
  assert.equal(typeof R.creer, 'function');
  assert.ok(Array.isArray(pieces) && pieces.length > 2);
  assert.deepEqual(options, {});
  assert.deepEqual(glacesInitiales, glaces, 'repères disponibles dès le chargement');
  assert.deepEqual(copie(R.creer()), pieces, 'deux générations identiques');
  assert.deepEqual(copie(R.creer(options)), pieces, 'options vides conservées');
  assert.deepEqual(copie(R.glaces), glaces, 'repères stables après chaque génération');
});

verifier('pièces séparées, noms uniques, une matière et une couleur linéaire par pièce', () => {
  const noms = new Set(), groupes = new Set(['caisse', 'glace-g', 'glace-d']);
  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string');
    assert.ok(piece.nom.length > 0 && !noms.has(piece.nom), piece.nom);
    noms.add(piece.nom);
    assert.ok(groupes.has(piece.groupe), piece.groupe);
    assert.ok(Number.isFinite(piece.mat), `${piece.nom} : matière`);
    assert.ok(fini(piece.couleur) && piece.couleur.every(v => v >= 0 && v <= 1), `${piece.nom} : couleur`);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : triangles`);
  }
  for (const cote of ['g', 'd']) {
    const miroir = pieces.filter(p => p.groupe === `glace-${cote}`);
    assert.equal(miroir.length, 1);
    assert.equal(miroir[0].nom, `retroviseur-glace-${cote}`);
  }
});

const triangles = pieces.reduce((n, p) => n + p.tri.length, 0);
verifier('budget total inférieur ou égal à 8 000 triangles', () => {
  assert.ok(triangles > 64 && triangles <= 8000, `${triangles} triangles`);
});

verifier('sommets finis, faces non dégénérées, normales unitaires du côté des faces', () => {
  for (const piece of pieces) for (const triangle of piece.tri) {
    assert.equal(triangle.length, 6, piece.nom);
    assert.ok(triangle.every(fini), `${piece.nom} : NaN, infini ou vecteur mal formé`);
    const face = croix(sous(triangle[1], triangle[0]), sous(triangle[2], triangle[0]));
    assert.ok(Math.hypot(...face) > 1e-14, `${piece.nom} : triangle nul`);
    for (const normale of triangle.slice(3)) {
      proche(Math.hypot(...normale), 1, 1e-9);
      assert.ok(scal(face, normale) > 0, `${piece.nom} : normale rentrée`);
    }
  }
});

verifier('volumes fermés : arêtes appariées et orientation globale vers l’extérieur', () => {
  for (const piece of pieces.filter(p => p.groupe === 'caisse' && !p.nom.includes('-coque-'))) {
    const aretes = new Map();
    let volume = 0;
    for (const t of piece.tri) {
      volume += scal(t[0], croix(t[1], t[2])) / 6;
      for (let i = 0; i < 3; i++) {
        const a = cle(t[i]), b = cle(t[(i + 1) % 3]);
        const ordre = a < b, identifiant = ordre ? `${a}>${b}` : `${b}>${a}`;
        const compte = aretes.get(identifiant) || [0, 0];
        compte[0]++; compte[1] += ordre ? 1 : -1;
        aretes.set(identifiant, compte);
      }
    }
    assert.ok([...aretes.values()].every(([nombre, sens]) => nombre === 2 && sens === 0), `${piece.nom} : arête ouverte ou retournée`);
    assert.ok(volume > 1e-12, `${piece.nom} : volume signé ${volume}`);
  }
});

verifier('coques et joncs : normale continue aux sommets partagés, y compris au raccord du tour', () => {
  for (const piece of pieces.filter(p => /-(coque|jonc|gorge)-/.test(p.nom))) {
    const normales = new Map();
    for (const triangle of piece.tri) for (let i = 0; i < 3; i++) {
      const sommet = cle(triangle[i]), n = triangle[i + 3];
      if (normales.has(sommet)) vecteur(n, normales.get(sommet));
      else normales.set(sommet, n);
    }
    assert.ok(normales.size > 64, `${piece.nom} : pas assez de sommets lissés`);
  }
});

verifier('retours mutables : chaque génération, chaque couleur et les repères restent indépendants', () => {
  const premiere = R.creer(), reperes = R.glaces;
  const seconde = R.creer();
  const secondeAvant = copie(seconde), reperesAvant = copie(R.glaces);
  premiere[0].tri[0][0][0] = 123;
  premiere[0].tri[0][3][0] = 123;
  premiere[0].couleur[0] = 123;
  const miroir = premiere.find(p => p.groupe === 'glace-g');
  miroir.tri[0][1][0] = 123;
  assert.notEqual(reperes.g.contour[0][0], 123, 'le masque doit être indépendant du maillage');
  reperes.g.contour[0][0] = 456;
  reperes.g.coins[0][0] = 456;
  reperes.g.centre[0] = 456;
  reperes.g.normale[0] = 456;
  assert.deepEqual(copie(seconde), secondeAvant);
  assert.deepEqual(copie(R.glaces), reperesAvant);
  assert.deepEqual(copie(R.creer()), pieces, 'aucune constante contaminée par un retour modifié');
  const frais = R.creer(), rouge = frais.filter(p => p.mat === 16);
  assert.ok(rouge.length >= 2);
  rouge[0].couleur[0] = 456;
  assert.ok(rouge.slice(1).every(p => p.couleur[0] === .62), 'couleurs indépendantes entre pièces');
});

for (const [cote, k, centre, pixel] of [
  ['g', -1, [.295, .5605, -.335], [351, 819]],
  ['d', 1, [.295, .557, .3377], [1333, 824]]
]) {
  const a = .179, b = .12;
  const normale = [-Math.cos(a) * Math.cos(b), Math.sin(b), -k * Math.sin(a) * Math.cos(b)];
  const horizontal = [-k * Math.sin(a), 0, Math.cos(a)];
  const vertical = [Math.cos(a) * Math.sin(b), Math.cos(b), k * Math.sin(a) * Math.sin(b)];
  const glace = glaces[cote];
  const piece = pieces.find(p => p.groupe === `glace-${cote}`);

  verifier(`embase ${cote} : joint posé sur l’ancrage de coque et métal au-dessus`, () => {
    const ancrage = [.275, .533, k * .2565], n = [0, Math.sqrt(.75), k * .5];
    const joint = pieces.find(p => p.nom === `retroviseur-joint-embase-${cote}`);
    const metal = pieces.find(p => p.nom === `retroviseur-embase-${cote}`);
    assert.ok(joint && metal);
    const points = joint.tri.flatMap(t => t.slice(0, 3));
    assert.ok(points.some(p => Math.hypot(...sous(p, ancrage)) < 1e-10), 'centre de face inférieure sur l’ancrage');
    const hauteurs = points.map(p => scal(sous(p, ancrage), n));
    proche(Math.min(...hauteurs), 0);
    proche(Math.max(...hauteurs), .0012);
    const metalH = metal.tri.flatMap(t => t.slice(0, 3)).map(p => scal(sous(p, ancrage), n));
    proche(Math.min(...metalH), .00085);
    proche(Math.max(...metalH), .00395);
  });

  verifier(`glace ${cote} : centre et normale imposés, repère projeté à moins de 3 px`, () => {
    assert.ok(glace && fini(glace.centre) && fini(glace.normale));
    vecteur(glace.centre, centre);
    vecteur(glace.normale, normale);
    const obtenu = projection(glace.centre);
    assert.ok(Math.hypot(obtenu[0] - pixel[0], obtenu[1] - pixel[1]) <= 3, `${obtenu} / ${pixel}`);
    proche(glace.largeur, .093);
    proche(glace.hauteur, .056);
  });

  verifier(`glace ${cote} : contour fermé de 32 points coplanaires et coins utilisables pour la scène arrière`, () => {
    assert.equal(glace.contour.length, 32);
    assert.equal(new Set(glace.contour.map(cle)).size, 32);
    assert.equal(glace.coins.length, 4);
    for (const point of [...glace.contour, ...glace.coins]) {
      assert.ok(fini(point));
      proche(scal(sous(point, centre), normale), 0);
    }
    const us = glace.contour.map(p => scal(sous(p, centre), horizontal));
    const vs = glace.contour.map(p => scal(sous(p, centre), vertical));
    proche(Math.max(...us) - Math.min(...us), .093);
    proche(Math.max(...vs) - Math.min(...vs), .056);
    const cibles = [[-.0465, .028], [.0465, .028], [.0465, -.028], [-.0465, -.028]];
    glace.coins.forEach((p, i) => {
      proche(scal(sous(p, centre), horizontal), cibles[i][0]);
      proche(scal(sous(p, centre), vertical), cibles[i][1]);
    });
    // Le contour tourne dans le sens sortant et reste convexe : aucune dent dans le masque.
    for (let i = 0; i < 32; i++) {
      const p = glace.contour[i], q = glace.contour[(i + 1) % 32], r = glace.contour[(i + 2) % 32];
      assert.ok(scal(croix(sous(q, p), sous(r, q)), normale) > 0, `contour ${i}`);
    }
  });

  verifier(`glace ${cote} : maillage exactement dans le plan et raccordé au contour exporté`, () => {
    assert.equal(piece.tri.length, 32);
    const permis = new Set([...glace.contour, centre].map(cle));
    const rencontres = new Set();
    for (const triangle of piece.tri) {
      for (const point of triangle.slice(0, 3)) {
        assert.ok(permis.has(cle(point)), 'sommet en dehors du contour exporté');
        rencontres.add(cle(point));
        proche(scal(sous(point, centre), normale), 0);
      }
      for (const n of triangle.slice(3)) vecteur(n, normale);
    }
    assert.equal(rencontres.size, 33);
  });
}

verifier('pieds et colliers : aucune face devant la glace dans son cône de vision', () => {
  const oeil = [-.61, .779, 0];
  for (const [cote, glace] of Object.entries(glaces)) {
    // Chaque arête du contour et l'œil définissent une limite du cône. Le
    // découpage des triangles détecte aussi une intrusion entre leurs sommets.
    const plans = glace.contour.map((p, i) => {
      let n = croix(sous(p, oeil), sous(glace.contour[(i + 1) % 32], oeil));
      const norme = Math.hypot(...n), signe = scal(n, sous(glace.centre, oeil)) >= 0 ? 1 : -1;
      return n.map(v => signe * v / norme);
    });
    for (const piece of pieces.filter(p => new RegExp(`-(pied|collier)-${cote}$`).test(p.nom))) {
      for (const triangle of piece.tri) {
        let polygone = triangle.slice(0, 3);
        for (const n of plans) {
          const coupe = [];
          for (let i = 0; i < polygone.length; i++) {
            const a = polygone[i], b = polygone[(i + 1) % polygone.length];
            const da = scal(sous(a, oeil), n), db = scal(sous(b, oeil), n);
            if (da >= 0) coupe.push(a);
            if ((da >= 0) !== (db >= 0)) {
              const t = da / (da - db);
              coupe.push(a.map((v, j) => v + t * (b[j] - v)));
            }
          }
          polygone = coupe;
          if (!polygone.length) break;
        }
        for (const p of polygone) {
          assert.ok(scal(sous(p, glace.centre), glace.normale) <= 1e-10, `${piece.nom} : face occultant la glace`);
        }
      }
    }
  }
});

console.log(`${controles} contrôles rétroviseurs réussis — ${triangles} triangles.`);
