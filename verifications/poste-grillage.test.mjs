// Réception autonome du grillage : géométrie réelle en mètres, sans renderer ni DOM.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/poste/grillage.js', import.meta.url), 'utf8');
const temoin = Object.freeze({ intact: true });
const contexte = { BITUME: { temoin, poste: { temoin } }, Math: Object.create(Math) };
contexte.Math.random = () => { throw new Error('Le grillage doit être déterministe.'); };
for (const nom of ['window', 'document', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Image', 'require']) {
  Object.defineProperty(contexte, nom, { get() { throw new Error(`Dépendance interdite : ${nom}`); } });
}
runInNewContext(source, contexte, { filename: 'src/poste/grillage.js', timeout: 1000 });
const G = contexte.BITUME.poste.grillage;

let controles = 0;
function verifier(nom, action) {
  action();
  controles++;
  console.log(`ok  ${nom}`);
}
const soustraire = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const produit = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const normaleFace = t => croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
const cle = p => p.map(v => Math.round(v * 1e8)).join(',');
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const points = pieces => pieces.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
function boite(pieces) {
  const bas = [Infinity, Infinity, Infinity], haut = [-Infinity, -Infinity, -Infinity];
  for (const p of points(pieces)) for (let k = 0; k < 3; k++) {
    bas[k] = Math.min(bas[k], p[k]);
    haut[k] = Math.max(haut[k], p[k]);
  }
  return { bas, haut, taille: haut.map((v, k) => v - bas[k]) };
}
function aretesOuvertes(triangles) {
  const solde = new Map();
  for (const t of triangles) for (let k = 0; k < 3; k++) {
    const a = cle(t[k]), b = cle(t[(k + 1) % 3]);
    const key = a < b ? `${a}>${b}` : `${b}>${a}`;
    solde.set(key, (solde.get(key) || 0) + (a < b ? 1 : -1));
  }
  return [...solde.values()].filter(n => n !== 0).length;
}
const volume = tris => tris.reduce((v, t) => v + produit(t[0], croix(t[1], t[2])) / 6, 0);

verifier('chargement isolé, espace BITUME préservé et API creer disponible', () => {
  assert.equal(typeof G?.creer, 'function');
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.doesNotMatch(source, /\bMath\s*\.\s*random\s*\(/);
  assert.equal(JSON.stringify(G.creer()), JSON.stringify(G.creer({ niveau: 0 })));
});

const niveaux = [G.creer(Object.freeze({ niveau: 0 })), G.creer(Object.freeze({ niveau: 1 }))];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);

for (const [niveau, pieces] of niveaux.entries()) {
  verifier(`niveau ${niveau} : pièces, matières et couleurs valides ; budget tenu`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.match(p.nom, /^poste-grillage-[a-z0-9-]+$/);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`);
      noms.add(p.nom);
      assert.equal(p.groupe, 'grillage');
      assert.ok(matieres.has(p.mat), `matière inconnue : ${p.mat}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `couleur : ${p.nom}`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `pièce vide : ${p.nom}`);
    }
    assert.ok(nombre(pieces) <= [3000, 200][niveau], `${nombre(pieces)} triangles`);
  });

  verifier(`niveau ${niveau} : aucun NaN, triangles non dégénérés, normales unitaires et orientées`, () => {
    for (const p of pieces) for (const [i, t] of p.tri.entries()) {
      const lieu = `${p.nom} triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, lieu);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, lieu);
        assert.ok(v.every(Number.isFinite), `coordonnée non finie : ${lieu}`);
      }
      const nf = normaleFace(t), aireDouble = Math.hypot(...nf);
      assert.ok(aireDouble > 1e-12, `triangle dégénéré : ${lieu}`);
      for (const n of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-8, `normale non unitaire : ${lieu}`);
        assert.ok(produit(n, nf) / aireDouble > 1e-6, `normale opposée au winding : ${lieu}`);
      }
    }
  });

  verifier(`niveau ${niveau} : module de 4 m, hauteur 3,2 m et pieds au sol`, () => {
    const b = boite(pieces);
    assert.ok(Math.abs(b.bas[0] + 2) <= 0.01 && Math.abs(b.haut[0] - 2) <= 0.01, `x : ${b.bas[0]} à ${b.haut[0]}`);
    assert.ok(Math.abs(b.bas[1]) < 1e-6, `sol : ${b.bas[1]}`);
    assert.ok(Math.abs(b.haut[1] - 3.2) <= 0.03, `hauteur : ${b.haut[1]}`);
    assert.ok(b.taille[2] > 0.3 && b.taille[2] < 0.9, `déport de tête : ${b.taille[2]}`);
  });

  verifier(`niveau ${niveau} : deux poteaux penchés, trois câbles tendus et attaches présents`, () => {
    const poteaux = pieces.filter(p => /^poste-grillage-poteau-[gd]$/.test(p.nom));
    const cables = pieces.filter(p => /^poste-grillage-cable-(bas|milieu|haut)$/.test(p.nom));
    assert.equal(poteaux.length, 2);
    assert.equal(cables.length, 3);
    const hauteurs = [];
    for (const p of poteaux) {
      const sommets = points([p]);
      const pied = sommets.filter(v => v[1] < 0.2), tete = sommets.filter(v => v[1] > 3.0);
      assert.ok(pied.length > 0 && tete.length > 0, p.nom);
      const moyenneZ = ps => ps.reduce((s, v) => s + v[2], 0) / ps.length;
      assert.ok(moyenneZ(tete) < moyenneZ(pied) - 0.25, `tête non rabattue : ${p.nom}`);
      assert.equal(p.mat, 1.125, `galvanisation : ${p.nom}`);
    }
    for (const p of cables) {
      const b = boite([p]);
      assert.ok(b.taille[0] > 3.7, `câble interrompu : ${p.nom}`);
      assert.ok(b.taille[1] < 0.04 && b.taille[2] < 0.04, `câble détendu ou trop épais : ${p.nom}`);
      hauteurs.push((b.bas[1] + b.haut[1]) / 2);
    }
    hauteurs.sort((a, b) => a - b);
    assert.ok(hauteurs[1] - hauteurs[0] > 0.5 && hauteurs[2] - hauteurs[1] > 0.5, 'câbles confondus');
    assert.ok(pieces.filter(p => p.nom.startsWith('poste-grillage-attache-')).length >= 2, 'attaches manquantes');
  });

  verifier(`niveau ${niveau} : poteaux et câbles fermés, faces vers l'extérieur, normales lissées`, () => {
    const tubes = pieces.filter(p => /^poste-grillage-(poteau-[gd]|cable-(bas|milieu|haut))$/.test(p.nom));
    let lisses = 0;
    for (const p of tubes) {
      assert.equal(aretesOuvertes(p.tri), 0, `tube ouvert : ${p.nom}`);
      assert.ok(volume(p.tri) > 1e-8, `volume inversé : ${p.nom}`);
      const b = boite([p]), parSommet = new Map();
      for (const t of p.tri) for (let i = 0; i < 3; i++) {
        // Les bouchons possèdent leurs propres normales ; seul le flanc est lissé.
        const axe = p.nom.includes('-cable-') ? 0 : 1;
        if (t[i][axe] < b.bas[axe] + 0.08 || t[i][axe] > b.haut[axe] - 0.08) continue;
        const key = cle(t[i]);
        if (!parSommet.has(key)) parSommet.set(key, []);
        parSommet.get(key).push(t[i + 3]);
      }
      for (const ns of parSommet.values()) {
        if (ns.length < 2) continue;
        for (const n of ns) assert.ok(produit(n, ns[0]) > 1 - 1e-8, `normale cassée : ${p.nom}`);
        lisses++;
      }
    }
    assert.ok(lisses > 0, 'aucune jonction lissée');
  });

  verifier(`niveau ${niveau} : losanges ajourés en fils fins et visibles des deux côtés`, () => {
    const maille = pieces.filter(p => p.nom.startsWith('poste-grillage-maille-'));
    assert.ok(maille.length > 0, 'maille absente');
    let montantes = 0, descendantes = 0, devant = 0, derriere = 0, surfaceDouble = 0;
    for (const p of maille) for (const t of p.tri) {
      const nf = normaleFace(t);
      surfaceDouble += Math.abs(nf[2]) / 2;
      if (t[3][2] > 0.5) devant++;
      if (t[3][2] < -0.5) derriere++;
      const aretes = [soustraire(t[1], t[0]), soustraire(t[2], t[1]), soustraire(t[0], t[2])];
      aretes.sort((a, b) => Math.hypot(...b) - Math.hypot(...a));
      const d = aretes[0];
      if (Math.abs(d[0]) > 0.02 && Math.abs(d[1]) > 0.02) {
        if (d[0] * d[1] > 0) montantes++;
        else descendantes++;
      }
      assert.ok(Math.min(...aretes.map(v => Math.hypot(...v))) < 0.012, 'fil trop épais');
    }
    assert.ok(montantes >= 4 && descendantes >= 4, 'une famille de diagonales manque');
    assert.ok(devant > 0 && derriere > 0, 'maille invisible depuis un côté');
    // Deux peaux pour chaque fil : enlever ce facteur deux avant de mesurer l'opacité.
    const couverture = surfaceDouble / 2 / (4 * 3.2);
    assert.ok(couverture > 0 && couverture < 0.12, `treillis trop opaque : ${couverture}`);
    const b = boite(maille);
    assert.ok(b.taille[0] > 3.7 && b.taille[1] > 2.8, 'maille tronquée');
  });

  verifier(`niveau ${niveau} : déterminisme et absence de cache mutable partagé`, () => {
    const attendu = JSON.stringify(pieces);
    assert.equal(JSON.stringify(G.creer({ niveau })), attendu);
    const modifiable = G.creer({ niveau });
    modifiable[0].tri[0][0][0] += 42;
    modifiable[0].couleur[0] = 42;
    modifiable[0].tri.pop();
    assert.equal(JSON.stringify(G.creer({ niveau })), attendu);
    assert.equal(JSON.stringify(pieces), attendu, 'une autre instance a été altérée');
  });
}

verifier('le niveau lointain réduit effectivement les triangles sans changer les dimensions', () => {
  assert.ok(nombre(niveaux[1]) < nombre(niveaux[0]));
  const fine = boite(niveaux[0]), loin = boite(niveaux[1]);
  for (let k = 0; k < 3; k++) {
    assert.ok(Math.abs(fine.bas[k] - loin.bas[k]) <= 0.03, `borne basse axe ${k}`);
    assert.ok(Math.abs(fine.haut[k] - loin.haut[k]) <= 0.03, `borne haute axe ${k}`);
  }
});

console.log(`Grillage : ${controles} contrôles réussis ; niveaux 0/1 = ${niveaux.map(nombre).join('/')} triangles.`);
