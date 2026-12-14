/* BITUME — réception v4 de la coque seule, référence 05-pause, 1672 × 941.
   Repères lus indépendamment à gauche et à droite ; aucun miroir artificiel. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const code = readFileSync(new URL('../src/poste/coque.js', import.meta.url), 'utf8');
function charger() {
  const math = Object.create(Math);
  math.random = () => { throw new Error('Tirage non déterministe interdit.'); };
  const voisin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: math, BITUME: { poste: { voisin } } });
  vm.runInContext(code, contexte, { filename: 'src/poste/coque.js', timeout: 2000 });
  assert.equal(contexte.BITUME.poste.voisin, voisin, 'Le chargement écrase un autre module.');
  return contexte.BITUME.poste.coque;
}
const coque = charger(), pieces = coque.creer();
const peinture = pieces.filter(p => p.mat === 16);
const parNom = nom => {
  const p = pieces.find(p => p.nom === nom);
  assert.ok(p, 'Pièce absente : ' + nom);
  return p;
};
const sommets = ps => ps.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const points = sommets(pieces), pointsPeints = sommets(peinture);
const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
const sous = (a, b) => a.map((v, i) => v - b[i]);
const scal = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const distance = (a, b) => Math.hypot(...sous(a, b));
const normale = t => croix(sous(t[1], t[0]), sous(t[2], t[0]));
const uniques = vs => [...new Map(vs.map(v => [cle(v), v])).values()];
function projeter([x, y, z]) {
  const X = x + .61, Y = y - .779, c = Math.cos(.02245), s = Math.sin(.02245);
  const d = X * c + Y * s;
  assert.ok(d > 0, 'Un sommet est derrière la caméra de réception.');
  return [840 + 1314 * z / d, 470.5 - 1314 * (-X * s + Y * c) / d];
}
function contient(cible, liste, tolerance = 1e-8) {
  assert.ok(liste.some(p => distance(p, cible) <= tolerance), 'Cote physique absente : ' + cible);
}
function resume(nom, valeurs) {
  console.log(nom + ' : maximum ' + Math.max(...valeurs).toFixed(3) + ' px ; moyenne '
    + (valeurs.reduce((a, b) => a + b, 0) / valeurs.length).toFixed(3) + ' px.');
}
function aretesProjetees(ps) {
  return ps.flatMap(p => p.tri.flatMap(t => {
    const v = t.slice(0, 3).map(projeter);
    return [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]];
  }));
}

test('API autonome, déterminisme et créations sans état partagé', () => {
  assert.equal(typeof coque.creer, 'function');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random\s*\(|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|require)\b|\bimport\s*(?:\(|[{*'"])/);
  const original = JSON.stringify(pieces);
  const options = Object.freeze({ graine: 11, dimensions: Object.freeze([1, 2, 3]) });
  assert.equal(JSON.stringify(coque.creer(options)), original);
  assert.equal(JSON.stringify(charger().creer()), original);
  const autre = coque.creer();
  autre[0].tri[0][0][0] += 1;
  autre[0].tri[0][3][0] += 1;
  autre[0].couleur[0] = 0;
  assert.equal(JSON.stringify(pieces), original, 'Une création partage sa géométrie ou sa couleur.');
});

test('format conservé, 14 000 triangles au plus, nombres finis et normales orientées', () => {
  const noms = new Set();
  let total = 0;
  for (const p of pieces) {
    assert.equal(typeof p.nom, 'string');
    assert.ok(p.nom.startsWith('coque-') && !noms.has(p.nom), 'Nom absent ou dupliqué : ' + p.nom);
    noms.add(p.nom);
    assert.equal(p.groupe, 'caisse');
    assert.ok([16, 1.125, 1.25, 7, 17.125].includes(p.mat), 'Matière inattendue : ' + p.mat);
    assert.equal(p.couleur.length, 3);
    assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(Array.isArray(p.tri) && p.tri.length > 0);
    total += p.tri.length;
    for (const t of p.tri) {
      assert.equal(t.length, 6, p.nom);
      for (const v of t) {
        assert.equal(v.length, 3, p.nom);
        assert.ok(v.every(Number.isFinite), p.nom + ' : NaN ou infini.');
      }
      const n = normale(t), aire = Math.hypot(...n);
      assert.ok(aire > 1e-14, p.nom + ' : triangle dégénéré.');
      for (const v of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-8, p.nom + ' : normale non unitaire.');
        assert.ok(scal(n, v) / aire > 0, p.nom + ' : normale opposée au winding.');
      }
      if (p.mat === 16 || p.nom === 'coque-plaque-grise') {
        assert.ok(n[1] / aire >= -1e-8, p.nom + ' : peau extérieure tournée vers le bas.');
        if (p.mat === 16 && Math.abs(n[1]) / aire < 1e-8) {
          if (Math.abs(n[0]) / aire > .999) {
            assert.ok(Math.abs(t[0][0] + .20) < 1e-8 || Math.abs(t[0][0] - .90) < 1e-8);
            assert.ok(n[0] * (t[0][0] < 0 ? -1 : 1) > 0, 'Extrémité du roulé inversée.');
          } else {
            assert.ok(n[2] * (t[0][2] + t[1][2] + t[2][2]) > 0, 'Chant extérieur inversé.');
          }
        }
      }
      if (p.nom === 'coque-interieur-mat') assert.ok(n[1] / aire <= 1e-8, 'Doublure inversée.');
    }
  }
  assert.ok(total > 0 && total <= 14000, total + ' triangles pour un budget de 14000.');
  for (const nom of ['coque-capot-rouge', 'coque-bande-gauche', 'coque-bande-droite',
    'coque-flanc-gauche-rouge', 'coque-flanc-droit-rouge', 'coque-interieur-mat',
    'coque-jonc-aluminium', 'coque-plaque-grise', 'coque-rivets', 'coque-vis-creuses', 'coque-fonds-vis']) parNom(nom);
  console.log('Coque : ' + total + ' triangles, ' + pieces.length + ' pièces.');
});

test('cotes en mètres, prolongements fermés et galbe dissymétrique', () => {
  const mini = [0, 1, 2].map(k => Math.min(...points.map(p => p[k])));
  const maxi = [0, 1, 2].map(k => Math.max(...points.map(p => p[k])));
  assert.ok(Math.abs(mini[0] + .20) < 1e-8 && Math.abs(maxi[0] - 1.9) < 1e-8, 'Longueur de coque incorrecte.');
  assert.ok(Math.abs(mini[2] + .257) < 1e-6 && Math.abs(maxi[2] - .257) < 1e-6, 'Largeur avec bord roulé incorrecte.');
  assert.ok(mini[1] >= 0 && maxi[1] >= .631 && maxi[1] <= .635, 'Hauteur du capot incorrecte.');
  const interieur = sommets([parNom('coque-interieur-mat')]);
  for (const [cote, nom] of [[-1, 'coque-flanc-gauche-rouge'], [1, 'coque-flanc-droit-rouge']]) {
    const flanc = parNom(nom);
    assert.ok(flanc.tri.some(t => t.slice(0, 3).every(v => v[0] <= .15) && t.some(v => v[0] === -.20)), 'Prolongement peint absent.');
    contient([-.20, .51, cote * .235], pointsPeints);
    contient([-.20, .48, cote * .235], interieur);
    assert.ok(parNom('coque-interieur-mat').tri.some(t =>
      t.slice(0, 3).every(v => Math.abs(v[0] + .20) < 1e-8 && v[2] * cote > .23)),
    'Extrémité arrière du flanc ouverte.');
  }
  for (const [x, sommet, largeur] of [[1.3, .57, .2], [1.9, .35, .12]]) {
    contient([x, sommet, 0], pointsPeints);
    const section = pointsPeints.filter(p => Math.abs(p[0] - x) < 1e-9);
    assert.ok(Math.abs(Math.max(...section.map(p => Math.abs(p[2]))) - largeur) < 1e-8);
  }
  contient([.64, .575, 0], interieur); // Doublure sous l'arche : 30 mm.
  const g = pointsPeints.filter(p => Math.abs(p[0] - .89) < 1e-9 && Math.abs(p[2] + .256) < 1e-9);
  const d = pointsPeints.filter(p => Math.abs(p[0] - .89) < 1e-9 && Math.abs(p[2] - .256) < 1e-9);
  assert.ok(g.length && d.length);
  assert.ok(Math.max(...g.map(p => p[1])) - Math.max(...d.map(p => p[1])) > .008, 'Le galbe a été remplacé par un miroir.');
});

test('bandes gris sale, plaque sombre vitrée et peintures sans faces superposées', () => {
  const gris = [.42, .40, .37];
  for (const nom of ['coque-bande-gauche', 'coque-bande-droite'])
    assert.equal(JSON.stringify(parNom(nom).couleur), JSON.stringify(gris), 'Teinte nominale de bande modifiée.');
  for (const cote of ['gauche', 'droite']) {
    const patines = peinture.filter(p => p.nom.startsWith('coque-patine-' + cote));
    assert.ok(patines.length >= 2 && new Set(patines.map(p => JSON.stringify(p.couleur))).size >= 2, 'Bande redevenue un aplat.');
    for (const p of patines) {
      const facteur = p.couleur[0] / gris[0];
      assert.ok(facteur >= .90 && facteur < 1, 'Patine trop claire ou trop sombre.');
      assert.ok(p.couleur.every((v, i) => Math.abs(v / gris[i] - facteur) < 1e-10));
    }
  }
  const plaque = parNom('coque-plaque-grise');
  assert.equal(plaque.mat, 17.125, 'La plaque a perdu sa matière vitrée.');
  assert.ok(plaque.couleur.every(v => v >= .03 && v <= .10), 'La plaque est trop claire.');
  assert.ok(parNom('coque-interieur-mat').couleur.every(v => v < .02), 'Le chant intérieur doit rester noir.');
  const faces = new Set(), aretes = new Map();
  for (const p of peinture) for (const t of p.tri) {
    const ids = t.slice(0, 3).map(cle), id = ids.slice().sort().join('|');
    assert.ok(!faces.has(id), 'Faces de peinture superposées.');
    faces.add(id);
    for (let i = 0; i < 3; i++) {
      const k = [ids[i], ids[(i + 1) % 3]].sort().join('|');
      aretes.set(k, (aretes.get(k) || 0) + 1);
    }
  }
  assert.ok([...aretes.values()].every(n => n <= 2), 'Arête peinte non manifold.');
});

test('joints de tôle et logement de plaque réellement descendus de 1 mm', () => {
  // Les arêtes des parois relient la peau peinte au fond en creux.
  // Une simple ligne sombre, sans profondeur, ne fournit aucune de ces arêtes.
  const peau = new Set(pointsPeints.map(cle)), mesurées = new Map();
  for (const t of parNom('coque-joints-toles').tri) for (let i = 0; i < 3; i++) {
    let a = t[i], b = t[(i + 1) % 3];
    if (!peau.has(cle(a)) && peau.has(cle(b))) [a, b] = [b, a];
    if (peau.has(cle(a)) && !peau.has(cle(b)) && b[1] < a[1] && Math.abs(distance(a, b) - .001) < 1e-8)
      mesurées.set(cle(b), b);
  }
  const bas = [...mesurées.values()];
  assert.ok(bas.filter(p => p[2] < -.23).length >= 6, 'Joint gauche sans profondeur de 1 mm.');
  assert.ok(bas.filter(p => p[2] > .23).length >= 6, 'Joint droit sans profondeur de 1 mm.');
  assert.ok(bas.filter(p => Math.abs(p[2]) < .12 && p[0] > .8).length >= 12, 'Logement vitré sans profondeur de 1 mm.');
});

test('enveloppe extérieure projetée à moins de 2 px des 20 repères indépendants', () => {
  const aretes = aretesProjetees([...peinture, parNom('coque-plaque-grise')]);
  // Contour externe lu dans 05-pause.png, sans symétrisation ni repère masqué.
  const cibles = [[700, 675], [725, 659], [750, 646], [775, 635], [800, 630],
    [825, 628], [850, 628], [875, 631], [900, 636], [925, 648], [950, 663], [975, 681],
    [660, 694], [615, 720], [570, 754], [525, 793],
    [1010, 698], [1050, 722], [1090, 749], [1130, 780]];
  const ecarts = cibles.map(([u, v]) => {
    const proches = aretes.filter(([a, b]) => Math.min(a[0], b[0]) <= u + 2 && Math.max(a[0], b[0]) >= u - 2);
    let ecart = Infinity;
    // À chaque abscisse, seule l'enveloppe haute de l'union des triangles
    // compte : aucune arête interne ou située derrière la coque ne suffit.
    for (let i = -200; i <= 200; i++) {
      const x = u + i * .01;
      let haut = Infinity;
      for (const [a, b] of proches) {
        if (x < Math.min(a[0], b[0]) - 1e-10 || x > Math.max(a[0], b[0]) + 1e-10) continue;
        const dx = b[0] - a[0];
        haut = Math.min(haut, Math.abs(dx) < 1e-12 ? Math.min(a[1], b[1]) : a[1] + (b[1] - a[1]) * (x - a[0]) / dx);
      }
      ecart = Math.min(ecart, Math.hypot(x - u, haut - v));
    }
    assert.ok(ecart <= 2, 'Contour (' + u + ',' + v + ') : ' + ecart.toFixed(3) + ' px.');
    return ecart;
  });
  resume('Contour, 20 repères, pas 0,01 px', ecarts);
});

test('sept vis creuses aux positions relevées, avec fond et parois', () => {
  // Composantes connexes des fonds, indépendantes de l'ordre des triangles.
  const fonds = parNom('coque-fonds-vis').tri, parSommet = new Map();
  fonds.forEach((t, i) => t.slice(0, 3).forEach(v => {
    const k = cle(v);
    if (!parSommet.has(k)) parSommet.set(k, []);
    parSommet.get(k).push(i);
  }));
  const visites = new Set(), trous = [];
  for (let debut = 0; debut < fonds.length; debut++) {
    if (visites.has(debut)) continue;
    const pile = [debut], composante = [];
    while (pile.length) {
      const i = pile.pop();
      if (visites.has(i)) continue;
      visites.add(i); composante.push(fonds[i]);
      for (const v of fonds[i].slice(0, 3)) for (const voisin of parSommet.get(cle(v))) if (!visites.has(voisin)) pile.push(voisin);
    }
    let aire = 0, centre = [0, 0, 0], n = [0, 0, 0];
    for (const t of composante) {
      const fn = normale(t), poids = Math.hypot(...fn);
      aire += poids;
      centre = centre.map((v, k) => v + poids * (t[0][k] + t[1][k] + t[2][k]) / 3);
      n = n.map((v, k) => v + fn[k]);
    }
    centre = centre.map(v => v / aire);
    n = n.map(v => v / Math.hypot(...n));
    trous.push({ centre, n });
  }
  assert.equal(trous.length, 7, 'Deux vis supérieures, quatre intérieures et une vis de plaque attendues.');
  const cibles = [[539, 795], [1147, 805], [554, 844], [508, 893], [1120, 851], [1183, 906], [839, 633]];
  const libres = new Set(trous.map((_, i) => i)), ecarts = [];
  for (const cible of cibles) {
    const candidat = [...libres].map(i => ({ i, ecart: distance(projeter(trous[i].centre), cible) })).sort((a, b) => a.ecart - b.ecart)[0];
    assert.ok(candidat && candidat.ecart <= 2, 'Centre de vis ' + cible + ' décalé de plus de 2 px.');
    libres.delete(candidat.i); ecarts.push(candidat.ecart);
  }
  const tetes = uniques(sommets([parNom('coque-vis-creuses')]));
  for (const { centre, n } of trous) {
    const voisins = tetes.filter(p => distance(p, centre) < .008);
    assert.ok(voisins.length >= 12, 'Fond sans tête ni alésage.');
    const hauteurs = voisins.map(p => scal(sous(p, centre), n));
    const profondeur = Math.max(...hauteurs);
    assert.ok(profondeur >= .0016 && profondeur <= .0021, 'Alésage aplati ou profondeur incorrecte.');
    assert.ok(hauteurs.some(h => Math.abs(h) < 1e-8), 'Aucune paroi ne rejoint le fond.');
  }
  resume('Centres des sept vis', ecarts);
});

