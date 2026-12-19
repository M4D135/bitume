// Poste de pilotage FerroView : caméra de la maquette 05-pause, pièces réunies, commandes animées, forêt derrière les limites.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => fs.readFileSync(path.join(racine, 'src', f), 'utf8');
const c = vm.createContext({ console });
vm.runInContext('globalThis.window = globalThis;', c);
const formes = new Map();
c.FRender = { forme: (nom, tri) => formes.set(nom, tri) };
for (const f of ['carene.js', 'main.js', 'poste/coque.js', 'poste/cuve.js', 'poste/cadrans.js', 'poste/volant.js', 'poste/gants.js', 'poste/retroviseurs.js', 'poste/suspension.js', 'poste/pneus.js', 'poste/gouttes.js', 'poste/arbres.js', 'poste/lisiere.js', 'lisiere-route.js', 'poste-pilotage.js'])
  vm.runInContext(lire(f), c, { filename: f });
const B = c.BITUME, P = B.postePilotage;

test('le poste est actif et ses pièces tiennent dans un nombre raisonnable d\'objets', () => {
  assert(P.actif);
  const m = P.creer({ couleur: [.8, .1, .08], seconde: [.9, .88, .8] });
  assert(m.pieces.length > 20 && m.pieces.length <= 110, 'objets : ' + m.pieces.length);
  for (const [nom, tri] of formes) for (const t of tri) for (const v of t) assert(v.every(Number.isFinite), nom);
});
test('chaque pièce livrée a son groupe et une matière', () => {
  for (const n of ['coque', 'cadrans', 'volant', 'gants', 'retroviseurs', 'suspension', 'pneus'])
    for (const p of B.poste[n].creer({})) { assert(Number.isFinite(p.mat), p.nom); assert(p.couleur.length >= 3, p.nom); }
});
test('chaque roue assemblée conserve sa bande de contact sur tout le tour et ses flancs', () => {
  const H = P.creer({});
  for (const cote of ['g', 'd']) {
    const roue = H.pieces.filter(p => p.g.nom === 'roue-' + cote && p.objet.shape.startsWith('bitume-poste-pneus-'));
    assert(roue.some(p => p.objet.mat === 7.25), 'flanc');
    const bande = roue.find(p => p.objet.mat === 7);
    assert(bande && bande.objet.s[2] > .22, 'bande de contact');
    const angles = new Set();
    for (const tri of formes.get(bande.objet.shape)) for (const [x, y] of tri.slice(0, 3)) {
      angles.add(Math.floor((Math.PI + Math.atan2(y, x)) * 16 / Math.PI) % 32);
    }
    assert.equal(angles.size, 32, 'tour complet');
  }
});
test('le grain de la bande de roulement revient au séchage sans modifier les flancs ni les rainures', () => {
  const H = P.creer({}), I = [1,0,0, 0,1,0, 0,0,1];
  const pneus = H.pieces.map(p => p.objet).filter(o => o.shape.startsWith('bitume-poste-pneus-'));
  const bandes = pneus.filter(o => o.mat === 7), flancs = pneus.filter(o => o.mat === 7.25);
  assert.equal(bandes.length, 2);
  for (const mouille of [0, .8, .05]) {
    const sortie = [];
    P.poser(H, I, { p: [0,0,0] }, sortie, { volant: 0, passage: 0, mouille }, 'pluie');
    assert(bandes.every(o => sortie.includes(o) && o.mat === (mouille > .05 ? 7 : 7.25)));
    assert(flancs.every(o => o.mat === 7.25));
    assert.equal(sortie.filter(o => o.shape.startsWith('bitume-poste-sculpture-pluie-') && o.mat === 7).length, 2);
  }
});
test('la bande se mouille progressivement sans dérive de couleur ni contamination du second pilote', () => {
  const H = P.creer({}), voisin = P.creer({}), I = [1,0,0, 0,1,0, 0,0,1];
  const bandes = h => h.pieces.map(p => p.objet).filter(o => o.mat === 7 && o.shape.startsWith('bitume-poste-pneus-'));
  const a = bandes(H), b = bandes(voisin), sec = a.map(o => o.color.slice()), tampons = a.map(o => o.color);
  const poser = mouille => {
    P.poser(H, I, { p: [0,0,0] }, [], { volant: 0, passage: 0, mouille }, 'pluie');
    return a.map(o => o.color.slice());
  };
  const trempe = poser(1), milieu = poser(.5);
  for (let i = 0; i < 2; i++) {
    assert.equal(a[i].color, tampons[i]);
    assert.deepEqual(b[i].color, sec[i]);
    for (let k = 0; k < 3; k++) {
      assert.ok(trempe[i][k] > 0 && trempe[i][k] < sec[i][k]);
      assert.ok(Math.abs(2 * milieu[i][k] - sec[i][k] - trempe[i][k]) < 1e-10);
    }
  }
  assert.deepEqual(poser(2), trempe);
  assert.deepEqual(poser(.5), milieu);
  assert.deepEqual(poser(0), sec);
});
test('les perles laissent voir la livrée sans recolorer leurs éclats ni les pneus', () => {
  const creer = couleur => P.creer({ couleur, seconde: [.84,.79,.69] });
  const rouge = creer([.8,.02,.01]), bleu = creer([.01,.02,.8]);
  let laque = 0, gomme = 0, reflets = 0;
  assert.equal(rouge.perles.length, bleu.perles.length);
  for (let i=0; i<rouge.perles.length; i++) {
    const rayon = rouge.perles[i], a = rayon.objet, b = bleu.perles[i].objet;
    assert.equal(a.shape, b.shape);
    assert.equal(a.mat, a.emissive ? 1.25 : 19.375);
    assert.equal(a.mat, b.mat);
    if (a.emissive || rayon.g.nom.startsWith('roue-')) {
      assert.deepEqual(a.color, b.color);
      if (a.emissive) reflets++;
      else gomme++;
    } else if (a.color[0] !== b.color[0]) {
      assert(a.color[0] > a.color[2] && b.color[2] > b.color[0]);
      laque++;
    }
  }
  assert(laque && gomme && reflets);
});
test('les bandes de la coque suivent la couleur secondaire sans perdre leur patine', () => {
  const teintes = P.creer({ couleur: [.7,.03,.01], seconde: [.05,.06,.8] }).pieces
    .map(p => p.objet).filter(p => p.shape.startsWith('bitume-poste-coque-') && p.mat === 17.125 && p.color[2] > .5);
  assert(new Set(teintes.map(p => p.color[2])).size >= 3);
});

test('les deux glaces ont quatre coins et sont devant l\'œil', () => {
  const g = Object.values(P.glaces); assert.equal(g.length, 2);
  for (const q of g) { assert.equal(q.coins.length, 4); for (const v of q.coins) assert(v[0] > P.OEIL[0], 'glace derrière l\'œil'); }
});
test('les formes de la forêt existent dès le chargement, aux deux niveaux', () => {
  const noms = [...formes.keys()].filter(n => n.startsWith('lisiere-'));
  assert(noms.length >= 36, 'formes : ' + noms.length);
  assert(noms.some(n => /-1-tronc$/.test(n)) && noms.some(n => /-2-tronc$/.test(n)));
});

test('les matières du poste suivent la livrée et conservent les reflets des pièces mobiles', () => {
  const modele = c => P.creer({ couleur: c, seconde: [.9, .88, .8] }).pieces.map(p => p.objet);
  const a = modele([.8, .03, .03]), b = modele([.03, .03, .8]);
  for (const [famille, mat] of [['gants', 28.25], ['volant', 28.25], ['volant', 1.4375],
    ['volant', 1.375], ['suspension', 17.375], ['pneus', 7.25], ['coque', 1.375]]) {
    assert(a.some(p => p.shape.startsWith('bitume-poste-' + famille + '-') && p.mat === mat), famille + ' ' + mat);
  }
  const miroir = liste => liste.filter(p => p.shape.startsWith('bitume-poste-retroviseurs-') && p.mat === 17.125);
  assert(miroir(a).length && miroir(a).every(p => p.color[0] > p.color[2]));
  assert(miroir(b).length && miroir(b).every(p => p.color[0] < p.color[2]));
  const retour = liste => liste.find(p => p.shape.startsWith('bitume-poste-coque-') && p.mat === 17.25);
  assert(retour(a).color[0] > retour(a).color[2] && retour(b).color[0] < retour(b).color[2]);
  const chrome = liste => liste.filter(p => p.shape.startsWith('bitume-poste-retroviseurs-') && p.mat === 17.375);
  assert(chrome(a).length && chrome(a).every(p => !p.emissive));
  assert.deepEqual(chrome(a).map(p=>p.color), chrome(b).map(p=>p.color));
});

test('le cuir mat, la patine et le lustre du volant restent distincts sans lumière émise', () => {
  const volant = P.creer({}).pieces.map(p => p.objet)
    .filter(p => p.shape.startsWith('bitume-poste-volant-') && p.mat === 28.25);
  const niveaux = new Set(volant.map(p => p.color.join(',')));
  assert.equal(niveaux.size, 3);
  assert(volant.every(p => !p.emissive && p.color.every(c => c > 0 && c < .25)));
});

test('la laque et ses perles gardent la chromaticité de la livrée extérieure jusque dans les tons sombres', () => {
  const lineaire = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const rouge = P.creer({ couleur: [1, 0, 0], seconde: [.9, .88, .8] });
  const k = rouge.pieces.findIndex(({ objet: o }) => o.mat === 17.125 && o.shape.startsWith('bitume-poste-coque-') && o.color[1] === 0);
  assert.ok(k >= 0);
  for (const couleur of [[.86, .10, .08], [.03, .15, .95], [0, 0, 0]]) {
    const h = P.creer({ couleur, seconde: [.9, .88, .8] });
    const teinte = h.pieces[k].objet.color, m = Math.max(...couleur);
    assert.ok(teinte.every(Number.isFinite));
    assert.ok(Math.abs(Math.max(...teinte) - .76 * m) < 1e-10);
    for (let j = 0; j < 3; j++) assert.ok(Math.abs(teinte[j] * lineaire(m) - .76 * m * lineaire(couleur[j])) < 1e-10);
    assert.ok(h.perles.some(({ objet: o }) => o.mat === 19.375 && o.color.every((v, j) => Math.abs(v - (.006 + .92 * teinte[j])) < 1e-10)));
  }
});

test('la face satinée des branches et le moyeu gardent de la marge pour les reflets des chanfreins', () => {
  const volant = P.creer({}).pieces.map(p => p.objet).filter(o => o.shape.startsWith('bitume-poste-volant-'));
  const pic = mat => Math.max(...volant.filter(o => o.mat === mat).map(o => o.color[0]));
  const poli = pic(17.375);
  for (const mat of [1.375, 1.4375]) assert.ok(pic(mat) > .4 * poli && pic(mat) < .7 * poli);
});

test('chaque glace renvoie son côté de piste et les deux couvrent le poursuivant', () => {
  for (const glace of Object.values(P.glaces)) {
    const d = glace.c.map((q, i) => q - P.OEIL[i]), l = Math.hypot(...d);
    const n = glace.optique, dot = d.reduce((t, v, i) => t + v * n[i], 0);
    const [x, y, z] = d.map((q, i) => (q - 2 * dot * n[i]) / l);
    assert.ok(x < -.95 && y < 0 && y > -.11, 'angle de la piste derrière');
    assert.ok(z * Math.sign(glace.c[2]) > .10, 'ouvrir la vue côté extérieur');
    const angle = Math.abs(Math.atan2(z, -x)) * 180 / Math.PI;
    assert.ok(Math.abs(2 * (13 - angle) - 14) < 1e-6, 'recouvrement arrière de 14° pour deux champs de 26°');
  }
});

test('les trois fonds de cadran gardent chacun leur propre centre de réflexion', () => {
  const fonds = P.creer({}).pieces.map(p => p.objet).filter(p => p.mat === 18.0625);
  assert.equal(fonds.length, 3);
  assert.equal(new Set(fonds.map(p => p.shape)).size, 3);
  for (const p of fonds) {
    assert.ok(p.shape.startsWith('bitume-poste-cadrans-'));
    assert.ok(!p.emissive && p.s[1] > .035 && p.s[1] < .11);
  }
});

test('les trois lunettes et les cinq vis gardent leur relief sans film de gomme sur les instruments', () => {
  const pieces = P.creer({}).pieces.map(p => p.objet).filter(o => o.shape.startsWith('bitume-poste-cadrans-'));
  const sources = B.poste.cadrans.creer({});
  const nombre = (liste, compter) => liste.reduce((s, p) => s + compter(p), 0);
  const emis = liste => nombre(liste, o => formes.get(o.shape).length);
  const prevus = re => nombre(sources.filter(p => re.test(p.nom)), p => p.tri.length);
  assert.equal(emis(pieces), prevus(/./));
  assert.ok(pieces.length <= 16 && pieces.every(o => o.mat !== 7 && o.mat !== 7.25));
  const anneaux = pieces.filter(o => o.mat === 17.375).sort((a,b) => b.s[1] - a.s[1]);
  assert.equal(anneaux.length, 2);
  assert.equal(emis([anneaux[0]]), prevus(/^tours-lunette$/));
  assert.equal(emis([anneaux[1]]), prevus(/^(eau|huile)-lunette$/));
  assert.ok(anneaux[0].color.every((v,k) => v > anneaux[1].color[k]));
  const vis = pieces.filter(o => o.mat === 1.375);
  assert.equal(emis(vis), prevus(/-tete$/));
  assert.equal(emis(pieces.filter(o => o.mat === 7.375)), prevus(/^planche-grain/));
  assert.ok([...vis, ...anneaux].every(o => !o.emissive));
});

test('les deux poignets restent emboîtés dans les manchettes au braquage et au changement de rapport', () => {
  const H = P.creer({}), I = [1,0,0, 0,1,0, 0,0,1], ev = { p: [0,0,0] };
  const attaches = B.poste.gants.creer().filter(p => p.poignet);
  assert.equal(attaches.length, 2);
  assert.equal(new Set(attaches.map(p => p.groupe)).size, 2);
  const position = (g, q) => g.place.map((p, k) => p + q.reduce((s, v, i) => s + (v - g.pivot[i]) * g.m[3 * i + k], 0));
  const distance = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
  for (const piece of attaches) {
    // L'ancrage est bien le centre du maillage du revers, pas un point arbitraire sur le dos du gant.
    assert.ok(piece.tri.some(t => t.slice(0, 3).some(q => distance(q, piece.poignet) < 1e-8)));
    const cote = piece.groupe.at(-1), bras = H.groupes.get('bras-' + cote), avant = H.groupes.get('avant-bras-' + cote);
    const main = H.groupes.get(piece.groupe);
    for (let i = -20; i <= 20; i++) for (const passage of [0, .18, .5, .82, 1]) {
      P.poser(H, I, ev, [], { volant: i / 20, passage }, 'pluie');
      assert.ok(main.visible && bras.visible && avant.visible);
      const poignet = position(main, piece.poignet), coude = avant.place;
      assert.ok(distance(position(bras, [.40, 0, 0]), coude) < 1e-6);
      assert.ok(distance(position(avant, [.365, 0, 0]), poignet) < 1e-6, 'poignet ' + cote + ', volant ' + i / 20 + ', passage ' + passage);
    }
  }
  P.poser(H, I, { ...ev, pilote: { dehors: true } }, [], { volant: 1 }, 'pluie');
  for (const g of H.liste.filter(g => /^(?:main|bras|avant-bras)-/.test(g.nom))) assert.equal(g.visible, false);
});

test('le passage de rapport se joue avec la phase nulle du jeu et rejoint le même point à tout braquage', () => {
  const H = P.creer({}), I = [1,0,0, 0,1,0, 0,0,1], ev = { p: [0,0,0] };
  const piece = B.poste.gants.creer().find(p => p.poignet && p.groupe === 'main-d');
  const main = H.groupes.get('main-d'), gauche = H.groupes.get('main-g');
  const position = (g, q) => g.place.map((p, k) => p + q.reduce((s, v, i) => s + (v - g.pivot[i]) * g.m[3 * i + k], 0));
  const proche = (a, b, e) => Math.hypot(...a.map((v, k) => v - b[k])) < e;
  // jeu.js fournit toujours passageVisuel, à null hors geste interrompu : la phase de la simulation doit alors jouer.
  P.poser(H, I, ev, [], { volant: 0, passage: 1, passageVisuel: null }, 'pluie');
  const repos = position(main, piece.poignet), reposGauche = [...gauche.place];
  assert.ok(proche(repos, [.1690, .4644, .1361], 1e-3), 'poignet droit au repos : ' + repos);
  P.poser(H, I, ev, [], { volant: 0, passage: .5, passageVisuel: null }, 'pluie');
  const creux = position(main, piece.poignet);
  assert.ok(proche(creux, [.1340, .3394, .1911], 1e-3), 'la main droite descend vers le levier : ' + creux);
  assert.deepEqual([...gauche.place], reposGauche, 'la main gauche reste sur la jante');
  // Au creux du geste, la main est au même point de la caisse quelle que soit la position du volant.
  for (const volant of [-1, -.5, .5, 1]) {
    P.poser(H, I, ev, [], { volant, passage: .5, passageVisuel: null }, 'pluie');
    assert.ok(proche(position(main, piece.poignet), creux, 1e-9), 'volant ' + volant);
  }
  // En chemin, la main passe devant le boudin : elle s'écarte du plan de la jante vers le pilote.
  const centre = [.308, .513, 0], axe = [-.9605, .2783, 0], vers = q => q.reduce((s, v, k) => s + (v - centre[k]) * axe[k], 0);
  P.poser(H, I, ev, [], { volant: -.6, passage: .2, passageVisuel: null }, 'pluie');
  const enRoute = position(main, piece.poignet);
  P.poser(H, I, ev, [], { volant: -.6, passage: 1 }, 'pluie');
  assert.ok(vers(enRoute) > vers(position(main, piece.poignet)) + .02, 'recul vers le pilote pendant le trajet');
  // Un nombre dans passageVisuel remplace la phase de la simulation (émote interrompue par un passage).
  P.poser(H, I, ev, [], { volant: 0, passage: .5, passageVisuel: 1 }, 'pluie');
  assert.ok(proche(position(main, piece.poignet), repos, 1e-9));
  // Départ et fin du geste : retour exact sur la jante, y compris en butée.
  for (const passage of [0, 1]) for (const volant of [-1, 0, 1]) {
    P.poser(H, I, ev, [], { volant, passage: 1 }, 'pluie');
    const attendu = position(main, piece.poignet);
    P.poser(H, I, ev, [], { volant, passage, passageVisuel: null }, 'pluie');
    assert.ok(proche(position(main, piece.poignet), attendu, 1e-12), 'volant ' + volant + ', passage ' + passage);
  }
});

test('les deux calottes de chaque coude se recouvrent même en flexion', () => {
  // Les deux repères rigides partagent le centre du coude à toutes les poses.
  // Vérifier aussi la matière autour du centre, sur les triangles du jeu.
  const H = P.creer({});
  const produit = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const vecteur = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const moins = (a,b) => a.map((v,k) => v-b[k]);
  function distance([a,b,c], rayon) {
    const u = moins(b,a), v = moins(c,a), p = vecteur(rayon,v), det = produit(u,p);
    if (Math.abs(det) < 1e-12) return Infinity;
    const t = a.map(x => -x), q = vecteur(t,u);
    const i = produit(t,p)/det, j = produit(rayon,q)/det, d = produit(v,q)/det;
    return i >= -1e-8 && j >= -1e-8 && i+j <= 1+1e-8 && d >= 0 ? d : Infinity;
  }
  for (const cote of ['g','d']) for (const [groupe, x, sens] of [['bras-', .4, 1], ['avant-bras-', 0, -1]]) {
    const faces = [];
    for (const { g, o, objet } of H.pieces) if (g.nom === groupe+cote) {
      for (const t of formes.get(objet.shape)) {
        const face = t.slice(0,3).map(v => v.map((a,k) => a*objet.s[k]+o[k]-(k === 0 ? x : 0)));
        if (face.some(v => sens*v[0] >= -1e-6)) faces.push(face);
      }
    }
    for (let i=0; i<96; i++) {
      const z = i/95, r = Math.sqrt(1-z*z), a = i * 2.399963;
      const rayon = [sens*z, r*Math.cos(a), r*Math.sin(a)];
      const d = faces.reduce((best, f) => Math.min(best, distance(f,rayon)), Infinity);
      assert.ok(d > .045 && d < .065, groupe+cote+' rayon '+i+' à '+d+' m');
    }
  }
});

test('la toile plissée et sa couture forment une surface fermée qui se resserre au poignet', () => {
  const H = P.creer({});
  for (const cote of ['g', 'd']) {
    const pieces = H.pieces.filter(p => p.g.nom === 'avant-bras-' + cote);
    assert.ok(pieces.some(p => p.objet.shape.includes('couture')));
    const aretes = new Map(), rayons = [];
    for (const { o, objet } of pieces) {
      for (const t of formes.get(objet.shape)) {
        const points = t.slice(0, 3).map(v => v.map((x, k) => x * objet.s[k] + o[k]));
        const cles = points.map(v => v.map(x => Math.round(x * 1e6)).join(','));
        for (let i = 0; i < 3; i++) {
          const cle = [cles[i], cles[(i + 1) % 3]].sort().join('|');
          aretes.set(cle, (aretes.get(cle) || 0) + 1);
          const [x, y, z] = points[i];
          if (x >= .365 - 1e-8) rayons.push(Math.hypot(y, z));
        }
      }
    }
    assert.ok(aretes.size > 0 && [...aretes.values()].every(n => n === 2), 'pas de fente le long des bandes');
    assert.ok(rayons.length && Math.max(...rayons) < .023, 'bout de manche plus petit que le revers en cuir');
  }
});
