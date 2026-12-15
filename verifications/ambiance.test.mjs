import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../src/ambiance.js');
require('../src/graphismes.js');
const A = globalThis.BITUME.ambiance, G = globalThis.BITUME.graphismes;
const base = Object.freeze({ skyTop: [.09,.29,.62], skyBottom: [.62,.74,.87], fog: [.67,.75,.83],
  sunColor: [1.3,1.19,1.02], ambient: [.32,.37,.43], fogDensity: .000255,
  sunDirection: [.3,.7,-.46], biome: 'montagne', wind: .7 });
const copie = JSON.stringify(base);
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };

verifier('crépuscule couvert, reflets ambrés et lumière froide sous les arbres', () => {
  for (const montagne of [false, true]) {
    const e = A.creer(base, montagne), a = e.atmosphere;
    A.appliquer(e, 'jour', 0, undefined, 1);
    const midi = JSON.stringify(a);
    A.appliquer(e, 'crepuscule', 0, undefined, 1);
    assert.ok(a.ambient[2] > a.ambient[0] && a.skyTop[2] > a.skyTop[0]);
    assert.ok(a.skyBottom[0] > 4 * a.skyBottom[2] && a.skyBottom[0] > .60);
    assert.ok(a.sunColor[0] > 3 * a.sunColor[2] && a.fogDensity >= .002);
    A.appliquer(e, 'jour', 0, undefined, 1);
    assert.equal(JSON.stringify(a), midi, 'réglages du soir retirés à midi');
  }
});

verifier('jour/nuit sur chaque circuit, sans modifier la météo ni la densité de brume', () => {
  for (const montagne of [false, true]) {
    const e = A.creer(base, montagne);
    for (const mode of A.MODES) for (const t of [0, 60, 180, 359]) {
      A.appliquer(e, mode, t);
      assert.equal(e.atmosphere.fogDensity, base.fogDensity);
      assert.equal(e.atmosphere.wind, base.wind);
      assert.deepEqual(e.atmosphere.sunDirection, base.sunDirection);
      if (mode === 'jour') {
        assert.equal(e.nuit, 0);
        for (const cle of ['skyTop','skyBottom','fog','sunColor','ambient']) assert.deepEqual(e.atmosphere[cle],base[cle]);
      }
      if (mode === 'nuit') assert.equal(e.nuit,1);
    }
  }
  assert.equal(JSON.stringify(base),copie,'atmosphère de référence intacte');
  assert.notDeepEqual(A.appliquer(A.creer(base,true),'nuit',0).atmosphere.skyTop,
    A.appliquer(A.creer(base,false),'nuit',0).atmosphere.skyTop,'palette féerique réservée à la montagne');
});

verifier('la nuit est accessible immédiatement et le cycle garde une transition continue', () => {
  const e = A.creer(base, true);
  A.appliquer(e,'nuit',0); assert.equal(e.nuit,1);
  assert.ok(e.atmosphere.ambient[2] > .2,'éclairage nocturne lisible');
  A.appliquer(e,'crepuscule',0); assert.ok(e.nuit > .3 && e.nuit < .7);
  let avant = A.appliquer(e,'cycle',0).nuit, min = 1, max = 0;
  for (let t=.25;t<=A.DUREE_CYCLE+.25;t+=.25) {
    const n=A.appliquer(e,'cycle',t).nuit;
    assert.ok(Math.abs(n-avant)<.02,'aucun saut à la boucle ou au passage jour/nuit');
    min=Math.min(min,n);max=Math.max(max,n);avant=n;
  }
  assert.equal(min,0);assert.equal(max,1);
});

verifier('tampons partagés entre vues et actualisation de lumière bornée', () => {
  const e=A.creer(base,true), ref=e.atmosphere, couleurs=ref.skyTop;
  A.appliquer(e,'cycle',100); const rev=e.revision;
  A.appliquer(e,'cycle',100);
  assert.strictEqual(e.atmosphere,ref);assert.strictEqual(e.atmosphere.skyTop,couleurs);
  assert.equal(e.revision,rev,'une même image partagée ne renormalise pas deux fois');
  for(const mode of [null,{},'valeur obsolete']) assert.equal(A.normaliser(mode),'jour');
  A.appliquer(e,'cycle',NaN);assert.ok(Number.isFinite(e.nuit));
});

verifier('ciel couvert, éclaircie et nuit gardent les couleurs de l’heure et les buffers de rendu', () => {
  const e = A.creer(base, false), a = e.atmosphere, ambiant = a.ambient;
  const jour = c => A.appliquer(e, 'jour', 10, undefined, c);
  jour(.12);
  const clair = JSON.stringify(a), soleilClair = a.sunColor[0], cielClair = a.ambient[2], brumeClaire = a.fogDensity;
  const v = e.revision;
  jour(.20); assert.equal(e.revision, v, 'les petits nuages ne republient pas la lumière');
  jour(.9);
  assert.ok(a.sunColor[0] < soleilClair * .60 && a.ambient[2] > cielClair, 'moins de lumière directe, plus de lumière du ciel');
  assert.ok(a.fogDensity > brumeClaire && a.skyTop[2] / a.skyTop[0] < 2, 'horizon brumeux, zénith désaturé');
  assert.strictEqual(a.ambient, ambiant);
  jour(.12); assert.equal(JSON.stringify(a), clair, 'aucune dérive après une éclaircie');
  A.appliquer(e, 'nuit', 10, undefined, 0); const nuit = JSON.stringify(a), vNuit = e.revision;
  A.appliquer(e, 'nuit', 10, undefined, 1); assert.equal(JSON.stringify(a), nuit); assert.equal(e.revision, vNuit);
  A.appliquer(e, 'cycle', 119, undefined, .12);
  assert.ok(a.sunColor[0] / a.sunColor[2] > e.heure.sunColor[0] / e.heure.sunColor[2]);
  assert.ok(a.ambient[2] / a.ambient[0] > e.heure.ambient[2] / e.heure.ambient[0]);
});

// Cycle de David (28/11) : « lever soleil, jour, coucher soleil, nuit ».
const CHAMPS = ['skyTop', 'skyBottom', 'fog', 'sunColor', 'ambient'];
// Hauteur du soleil telle que FERRO la rend (render-shared.js, environmentInfo : y tenu à .12 au moins, puis normé).
const hauteurFerro = d => { const y = Math.max(.12, d[1]); return y / Math.hypot(d[0], y, d[2]); };
const luminance = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
const norme = d => { const l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l]; };

verifier('le cycle passe par le coucher, la nuit, le lever et le jour, dans cet ordre, chaque moment assez long pour se voir', () => {
  const suite = [], durees = {};
  for (let t = 0; t < A.DUREE_CYCLE; t += .5) {
    const p = A.phaseCycle(t);
    if (suite[suite.length - 1] !== p) suite.push(p);
    durees[p] = (durees[p] || 0) + .5;
  }
  assert.deepEqual(suite, ['jour', 'coucher', 'crepuscule', 'nuit', 'aube', 'lever', 'jour']);
  for (const p of A.PHASES) assert.ok(durees[p] >= 20, p + ' dure ' + durees[p] + ' s');
  assert.equal(A.phaseCycle(A.DUREE_CYCLE + 10), A.phaseCycle(10), 'le cycle boucle');
  const e = A.creer(base, false);
  A.appliquer(e, 'cycle', 110); assert.equal(e.phase, 'coucher');
  A.appliquer(e, 'cycle', 200); assert.equal(e.phase, 'nuit');
  A.appliquer(e, 'nuit', 0); assert.equal(e.phase, 'nuit');
});

verifier('le soleil se couche d’un côté, se lève de l’autre et retrouve exactement sa place de midi le jour et la nuit', () => {
  const e = A.creer(base, false), d = e.atmosphere.sunDirection;
  assert.notStrictEqual(d, base.sunDirection, 'le décor garde sa direction');
  for (const t of [0, 45, 89.9, 172, 230, 281.9, 345, 359.9]) {
    A.appliquer(e, 'cycle', t);
    for (let i = 0; i < 3; i++) assert.ok(d[i] === base.sunDirection[i], 'direction de midi exacte à ' + t + ' s (carte d’ombre lointaine)');
  }
  let avant = Infinity;
  for (let t = 90; t <= 134; t += .25) {
    A.appliquer(e, 'cycle', t); const h = hauteurFerro(d);
    assert.ok(h <= avant + 1e-12, 'le soleil descend (' + t + ' s)'); avant = h;
  }
  assert.ok(Math.abs(d[1]) < 1e-9, 'le soleil touche l’horizon à 134 s');
  assert.ok(hauteurFerro(d) < .125);
  const ouest = [d[0], d[2]];
  avant = -Infinity;
  for (let t = 309; t <= 345; t += .25) {
    A.appliquer(e, 'cycle', t); const h = hauteurFerro(d);
    if (t === 309) assert.ok(Math.abs(d[1]) < 1e-9, 'le soleil paraît sur l’horizon');
    assert.ok(h >= avant - 1e-12, 'le soleil monte (' + t + ' s)'); avant = h;
    if (t === 309) assert.ok(ouest[0] * d[0] + ouest[1] * d[2] < -.99, 'il se lève à l’opposé de son coucher');
  }
  const midi = hauteurFerro(base.sunDirection);
  A.appliquer(e, 'cycle', 115); const h115 = hauteurFerro(d);
  assert.ok(h115 > .2 && h115 < midi, 'heure dorée : soleil bas mais encore haut');
});

verifier('aux bascules, la lumière est presque éteinte et la lune ne paraît jamais à la place du soleil', () => {
  for (const montagne of [false, true]) {
    const e = A.creer(base, montagne);
    for (const centre of [142, 305]) for (let t = centre - .6; t <= centre + .6; t += .05) {
      A.appliquer(e, 'cycle', t);
      assert.ok(luminance(e.atmosphere.sunColor) < .05, 'lumière à ' + t.toFixed(2) + ' s');
    }
    for (let t = 90; t < 345; t += .25) {
      A.appliquer(e, 'cycle', t);
      const loinDeMidi = e.atmosphere.sunDirection.some((v, i) => v !== base.sunDirection[i]);
      if (loinDeMidi) assert.equal(e.nuit, 0, 'pas de lune sur le soleil à ' + t + ' s');
    }
  }
});

verifier('couleurs et lumière continues sur tout le cycle, boucle comprise ; le soleil ne saute qu’éteint', () => {
  for (const montagne of [false, true]) {
    const e = A.creer(base, montagne);
    A.appliquer(e, 'cycle', 0);
    let prec = JSON.parse(JSON.stringify(e.atmosphere)), sautsSoleil = 0;
    for (let t = .25; t <= 2 * A.DUREE_CYCLE; t += .25) {
      A.appliquer(e, 'cycle', t);
      const a = e.atmosphere;
      for (const cle of CHAMPS) for (let i = 0; i < 3; i++)
        assert.ok(Math.abs(a[cle][i] - prec[cle][i]) < .06, cle + '[' + i + '] saute à ' + t + ' s');
      const n1 = norme(a.sunDirection), n0 = norme(prec.sunDirection), ecart = Math.hypot(n1[0] - n0[0], n1[1] - n0[1], n1[2] - n0[2]);
      if (ecart > .02) { sautsSoleil++; assert.ok(luminance(a.sunColor) < .05, 'saut du soleil éclairé à ' + t + ' s'); }
      prec = JSON.parse(JSON.stringify(a));
    }
    assert.equal(sautsSoleil, 4, 'deux bascules par tour de cycle');
  }
});

verifier('ciel chaud au couchant et au levant, bleu à l’heure bleue ; Haut-Col garde sa palette féerique', () => {
  const e = A.creer(base, false), a = e.atmosphere;
  A.appliquer(e, 'cycle', 132); assert.ok(a.skyBottom[0] > 2 * a.skyBottom[2], 'horizon orangé au couchant');
  assert.ok(a.sunColor[0] > 1.5 * a.sunColor[2], 'soleil rouge au couchant');
  A.appliquer(e, 'cycle', 155); assert.ok(a.skyTop[2] > 2 * a.skyTop[0], 'zénith bleu à l’heure bleue');
  A.appliquer(e, 'cycle', 307); assert.ok(a.skyBottom[0] > a.skyBottom[2] && a.skyBottom[1] > .4, 'horizon rose pêche au levant');
  A.appliquer(e, 'cycle', 220); assert.ok(luminance(a.skyTop) < .02 && e.nuit === 1, 'nuit noire');
  const f = A.creer(base, true);
  A.appliquer(f, 'cycle', 132);
  assert.notDeepEqual(f.atmosphere.skyBottom, A.appliquer(A.creer(base, false), 'cycle', 132).atmosphere.skyBottom, 'couchant féerique à Haut-Col');
});

verifier('la faune voit la même nuit ; mêmes tableaux tout le cycle ; une seule écriture par jour et par nuit', () => {
  const e = A.creer(base, false), a = e.atmosphere, refs = CHAMPS.map(c => a[c]), soleil = a.sunDirection;
  for (let t = 0; t < A.DUREE_CYCLE; t += 1.7) { A.appliquer(e, 'cycle', t); assert.equal(e.nuit, A.nuitCycle(t)); }
  assert.strictEqual(e.atmosphere, a); assert.strictEqual(a.sunDirection, soleil);
  CHAMPS.forEach((c, k) => assert.strictEqual(a[c], refs[k]));
  A.appliquer(e, 'cycle', 1); const r = e.revision;
  for (let t = 1; t < 89; t += 1 / 60) A.appliquer(e, 'cycle', t);
  assert.equal(e.revision, r, 'jour : rien à réécrire');
  A.appliquer(e, 'cycle', 175); const r2 = e.revision;
  for (let t = 175; t < 280; t += 1 / 60) A.appliquer(e, 'cycle', t);
  assert.equal(e.revision, r2, 'nuit : rien à réécrire');
  const sans = A.creer({ ...base, sunDirection: undefined }, false);
  for (const t of [0, 120, 200, 320]) assert.doesNotThrow(() => A.appliquer(sans, 'cycle', t));
});

verifier('lumière photographique : dorée avec le soleil, jamais avec la lune, sans saut dans le cycle ni entre deux tronçons', () => {
  const cles = ['skyTop', 'skyBottom', 'fog', 'sunColor', 'ambient'];
  for (const montagne of [false, true]) for (const nuage of [.12, .6]) {
    const e = A.creer(base, montagne), a = e.atmosphere;
    let prec = null, pic = 0;
    for (let t = 0; t <= A.DUREE_CYCLE + 1; t += .25) {
      A.appliquer(e, 'cycle', t, undefined, nuage);
      pic = Math.max(pic, a.sunColor[0]);
      if (t >= 143 && t < 304) assert.ok(a.sunColor[0] < a.sunColor[2], 'lune dorée à ' + t + ' s');
      // Seuil relatif pour le soleil, trois fois plus fort qu'avant : 6 % de son maximum par quart de seconde.
      if (prec) for (const c of cles) for (let i = 0; i < 3; i++)
        assert.ok(Math.abs(a[c][i] - prec[c][i]) < (c === 'sunColor' ? .06 * 4.4 : .06), c + '[' + i + '] saute à ' + t + ' s');
      prec = JSON.parse(JSON.stringify(a));
    }
    assert.ok(pic > 2.5, 'le soir éclaire franchement');
    A.appliquer(e, 'crepuscule', 0, undefined, nuage);
    assert.ok(a.sunColor[0] > 2 * a.sunColor[2], 'soir doré, montagne comprise');
  }
  for (const [mode, t0] of [['cycle', 118], ['cycle', 136], ['crepuscule', 50], ['jour', 50]]) {
    const vieux = A.creer(base, true), neuf = A.creer({ ...base, skyTop: [.05, .44, .78], fogDensity: .00072 }, false);
    A.appliquer(vieux, mode, t0, undefined, .2); const avant = JSON.parse(JSON.stringify(vieux.atmosphere));
    A.relayer(neuf, vieux); A.appliquer(neuf, mode, t0, undefined, .2);
    for (const c of cles) for (let i = 0; i < 3; i++) assert.ok(Math.abs(neuf.atmosphere[c][i] - avant[c][i]) < .02, mode + ' ' + t0 + ' : ' + c + ' saute à la bascule');
  }
});

verifier('bascule de la Route sans fin : le nouveau ciel part de l’ancien et le rejoint en six secondes', () => {
  const autre = Object.freeze({ ...base, skyTop: [.05, .44, .78], skyBottom: [.70, .86, .93], fog: [.66, .82, .89],
    sunColor: [1.38, 1.28, 1.04], ambient: [.35, .41, .44], fogDensity: .00072, biome: 'cote' });
  const cles = ['skyTop', 'skyBottom', 'fog', 'sunColor', 'ambient'];
  const ecart = (x, y) => Math.max(...cles.flatMap(k => [0, 1, 2].map(i => Math.abs(x[k][i] - y[k][i]))));
  // cycle : en plein jour, dans le coucher, de nuit, au lever ; mode fixe ; horloge réelle (taux de nuit .4)
  for (const [mode, t0, taux] of [['cycle', 40], ['cycle', 118], ['cycle', 200], ['cycle', 312], ['jour', 50], ['crepuscule', 50], ['reel', 50, .4]]) {
    const vieux = A.creer(base, true), neuf = A.creer(autre, false), seul = A.creer(autre, false);
    const app = (e, t) => mode === 'reel' ? A.appliquerReel(e, taux, t) : A.appliquer(e, mode, t);
    for (let t = t0 - 3; t < t0; t += 1 / 60) app(vieux, t);
    const avant = JSON.parse(JSON.stringify(vieux.atmosphere)), tableaux = cles.map(k => neuf.atmosphere[k]);
    A.relayer(neuf, vieux);
    app(neuf, t0);
    assert.ok(ecart(neuf.atmosphere, avant) < .004, mode + ' ' + t0 + ' : le ciel saute à la bascule (' + ecart(neuf.atmosphere, avant) + ')');
    assert.ok(Math.abs(neuf.atmosphere.fogDensity - base.fogDensity) < 1e-12, mode + ' : la brume saute à la bascule');
    let prec = JSON.parse(JSON.stringify(neuf.atmosphere)), rev = neuf.revision, pire = 0;
    for (let t = t0 + 1 / 60; t <= t0 + A.FONDU + .5; t += 1 / 60) {
      app(neuf, t); app(seul, t);
      pire = Math.max(pire, ecart(neuf.atmosphere, prec));
      assert.deepEqual(neuf.atmosphere.sunDirection, seul.atmosphere.sunDirection, mode + ' : le soleil suit l’heure');
      assert.equal(neuf.nuit, seul.nuit);
      prec = JSON.parse(JSON.stringify(neuf.atmosphere));
      if (t < t0 + A.FONDU - .02) { assert.ok(neuf.revision > rev, mode + ' : le fondu se réapplique à chaque image'); rev = neuf.revision; }
    }
    assert.ok(pire < .012, mode + ' ' + t0 + ' : fondu trop brusque (' + pire + ' par image)');
    assert.equal(neuf.relais, null, mode + ' : le relais doit finir');
    assert.ok(ecart(neuf.atmosphere, seul.atmosphere) < 1e-12, mode + ' : après le fondu, le ciel du nouveau tronçon');
    assert.equal(neuf.atmosphere.fogDensity, autre.fogDensity, mode + ' : après le fondu, sa brume');
    cles.forEach((k, j) => assert.strictEqual(neuf.atmosphere[k], tableaux[j], 'tableaux remplacés'));
    if (mode !== 'cycle' || t0 === 40 || t0 === 200) {
      const r = neuf.revision; app(neuf, t0 + A.FONDU + 1); assert.equal(neuf.revision, r, mode + ' : plateau sans réécriture');
    }
  }
  // chaîne de relais bornée, et relais abandonné sans horloge
  const a = A.creer(base, false), b = A.creer(autre, false), c = A.creer(base, false), d = A.creer(autre, false);
  A.relayer(b, a); A.relayer(c, b); A.relayer(d, c);
  assert.equal(b.relais, null); assert.equal(c.relais.ancien, b);
  A.relayer(a, A.creer(autre, false)); A.appliquer(a, 'jour', undefined);
  assert.equal(a.relais, null); assert.equal(a.atmosphere.fogDensity, base.fogDensity);
  assert.deepEqual(a.atmosphere.skyTop, base.skyTop);
});

verifier('petit profil sans faune, maximum manuel conservé et prairie adaptée à Auto', () => {
  assert.equal(G.melange('low',0).faune,'low');
  assert.equal(G.melange('auto',4).faune,'low');
  for(let n=0;n<=4;n++) {
    const p=G.melange('auto',n,{options:{vegetation:'ultra',faune:'ultra'}});
    assert.equal(p.faune,'ultra');assert.strictEqual(p.groundCover,G.PRAIRIE.ultra);
  }
  assert.ok(G.melange('auto',4).groundCover.distance[1] < G.melange('auto',0).groundCover.distance[1]);
  assert.equal(G.melange('high',0,{options:{faune:'off'}}).faune,'off');
});
console.log(`${controles} contrôles ambiance/nature réussis.`);
