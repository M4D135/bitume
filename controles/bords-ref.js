// Exécute couverts.js et bords.js d'origine, intacts, sur les neuf circuits du catalogue, des circuits
// tirés au hasard et des pistes fabriquées, puis écrit les entrées et les sorties en doubles 64 bits.
// Le même fichier tourne sous Node (référence V8) et sous jsc (référence JavaScriptCore) :
//   node bords-ref.js SOURCES DOSSIER [GRAINE]        jsc bords-ref.js -- SOURCES DOSSIER [GRAINE]
'use strict';
(function () {
  const node = typeof process !== 'undefined';
  const [sources, dossier, graine] = node ? process.argv.slice(2) : globalThis.arguments;
  const fs = node ? require('node:fs') : null, vm = node ? require('node:vm') : null;
  const lireTexte = f => node ? fs.readFileSync(f, 'utf8') : readFile(f);
  const charger = f => node ? vm.runInThisContext(lireTexte(f), { filename: 'file://' + f }) : load(f);
  const ecrire = (f, t) => {
    const o = new Uint8Array(t.buffer, t.byteOffset, t.byteLength);
    if (node) fs.writeFileSync(f, o); else writeFile(f, o);
  };
  for (const m of ['carene', 'circuit', 'couverts', 'circuit-raccords-data', 'circuit-raccords', 'route-des-cimes', 'marseille', 'virages', 'bords'])
    charger(sources + '/' + m + '.js');
  const B = globalThis.BITUME, C = B.couverts;
  const catalogue = (0, eval)(lireTexte(sources + '/jeu.js').match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1]);

  // -------------------------------------------------------------- flux
  function flux() {
    let t = new Float64Array(1 << 20), n = 0;
    const f = {
      n(...v) { for (const x of v) f.un(x); },
      un(x) {
        if (typeof x === 'boolean') x = +x;
        if (typeof x !== 'number') throw new Error('valeur non numérique : ' + x);
        if (n === t.length) { const u = new Float64Array(2 * n); u.set(t); t = u; }
        t[n++] = x === x ? x : NaN; // le signe et la charge d'un NaN dépendent du compilateur à la volée, pas du jeu
      },
      tab(v) { f.un(v.length); for (let i = 0; i < v.length; i++) f.un(v[i]); },
      texte(s) { f.un(s.length); for (let i = 0; i < s.length; i++) f.un(s.charCodeAt(i)); },
      option(v, g) { f.un(v !== undefined && v !== null); if (v !== undefined && v !== null) g(v); },
      liste(v, g) { f.un(v.length); for (const x of v) g(x); },
      fin() { return t.subarray(0, n); }
    };
    return f;
  }
  const E = flux(), S = flux();
  let etat = Number(graine || 20261222) >>> 0;
  function r() {
    etat = (etat + 0x6D2B79F5) >>> 0;
    let t = etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const entre = (a, b) => a + (b - a) * r(), entier = n => Math.floor(r() * n), choix = v => v[entier(v.length)];
  const TYPES = ['arbres', 'fosse', 'vide', 'muret', 'rochers'];
  const GENRES = ['tunnel', 'galerie'];
  const compte = { circuits: 0, plans: 0, listes: 0, erreurs: 0, segments: 0, points: 0, abrites: 0, galeries: 0, sorties: 0, fonctions: 0 };

  // -------------------------------------------------------------- entrées
  // Colonnes d'un circuit : elles valent pour les cas qui suivent.
  function colonnes(c) {
    compte.circuits++;
    E.n(1, c.n, c.pas, c.longueur, c.largeur, !!c.ouvert, c.type === 'trace-explicite', c.limiteG instanceof Float32Array);
    for (const k of ['x', 'y', 'z', 'cap', 'devers', 'courbure', 'pente', 'limiteG', 'limiteD']) E.tab(c[k]);
  }
  function ouvrages(liste) {
    E.liste(liste, t => {
      const genre = t.type === undefined ? 0 : GENRES.indexOf(t.type);
      E.n(genre, t.ouvert === 'G' ? 1 : t.ouvert === 'D' ? 2 : 0, t.debut, t.fin, t.mur ?? NaN, t.hauteur ?? NaN);
      E.option(t.id, E.texte);
    });
  }
  const zone = z => E.n(z.debut, z.fin);

  // -------------------------------------------------------------- bords.js
  function plan(c) {
    compte.plans++;
    E.n(2, c.graine >>> 0, c.partition === 'ovale-des-forges');
    E.texte(c.theme || '');
    E.option(c.ligneDroite, zone);
    E.option(c.stands, s => E.n(s.cote ?? 1, !!s.detachee, s.debut, s.fin, s.mur0, s.mur1, s.garage0, s.garage1, s.d, s.demi, s.dFond));
    ouvrages(c.couverts || (c.tunnel ? [c.tunnel] : []));
    E.liste(c.ponts || [], zone); E.liste(c.sauts || [], zone);
    E.liste(c.bords || [], b => { E.n(TYPES.indexOf(b.type), b.cote === 'G'); zone(b); E.texte(b.nom); });

    // Circuit neuf : ni plan gardé, ni limites déjà resserrées.
    c = { ...c, limiteG: c.limiteG.slice(), limiteD: c.limiteD.slice() };
    const p = B.bords.planifier(c);
    S.n(p.graine, B.bords.graineBords(c));
    S.liste(p.marques, S.texte);
    S.liste(p.dangers, d => {
      const b = B.bords.bornes(c, d);
      S.n(TYPES.indexOf(d.type), d.cote, d.debut, d.fin, b.i0, b.i1); S.texte(d.nom);
    });
    S.liste(p.bandeaux, b => { S.n(b.i, b.cote); S.texte(b.marque); });
    S.liste(p.affiches, a => { S.n(a.s, a.cote); S.texte(a.marque); });
    S.liste(p.passerelles, a => { S.n(a.s); S.texte(a.marque); });
    S.n(B.bords.limites(c, p));
    S.tab(c.limiteG); S.tab(c.limiteD);
    for (let i = -9; i < c.n + 9; i++) S.n(B.bords.sansGlissiere(c, i, -1), B.bords.sansGlissiere(c, i, 1));
  }
  function identite(nom) {
    E.n(4); E.texte(nom);
    const v = B.bords.identite(nom);
    S.n(...v.fond, ...v.accent, ...v.texte); S.texte(v.embleme); S.tab(v.lettres);
  }

  // -------------------------------------------------------------- couverts.js
  function erreur(f) {
    try { f(); S.n(0); return false; } catch (e) {
      compte.erreurs++;
      S.n(e instanceof RangeError ? 2 : 1); S.texte(e.message); return true;
    }
  }
  function boites(objets) {
    S.liste(objets, o => {
      if (o.shape !== 'box' || o.outdoor !== true || o.surface !== 'object') throw new Error('objet inattendu');
      S.n(...o.p, ...o.s, ...o.r, o.mat, ...o.color);
      S.option(o.emissive, S.un);
      S.option(o.solidePhysX, x => { S.texte(x.genre); S.n(x.groupe); S.option(x.surface, S.texte); });
    });
  }
  const suivant = x => { const f = new Float64Array([x]), u = new BigUint64Array(f.buffer); u[0]++; return f[0]; };
  const precedent = x => { const f = new Float64Array([x]), u = new BigUint64Array(f.buffer); u[0]--; return f[0]; };
  function pointSur(c, s, d, h) {
    const q = B.circuit.echantillon(c, s);
    return [q.x - Math.sin(q.cap) * d, q.y - d * Math.tan(q.devers) + h, q.z + Math.cos(q.cap) * d];
  }
  function couverts(c, points, segments = 40) {
    c = { ...c };
    const liste = C.liste(c), L = c.longueur;
    compte.listes++;
    E.n(3); ouvrages(liste);
    S.n(liste.length);
    for (const t of liste) S.n(C.longueur(c, t), ...Object.values(C.politique(t)));
    // abscisses : portails et leurs voisins immédiats, puis tirage
    const cas = [];
    for (const t of liste) for (const x of [t.debut, t.fin]) if (Number.isFinite(x)) for (const m of [0, 3, -2])
      for (const s of [x, suivant(x), precedent(x), x - .01, x + .01, x + L, x - L, x - m, x + m]) cas.push([s, m, entier(3)]);
    for (let i = 0; i < segments; i++) cas.push([entre(-L, 2 * L), choix([0, 0, 25, -4, 600]), entier(3)]);
    cas.push([NaN, 0, 0], [10, NaN, 0], [Infinity, 0, 0], [10, L, 0], [10, -L, 0]);
    E.liste(cas, k => E.n(...k)); compte.segments += cas.length;
    for (const [s, m, g] of cas) {
      const t = C.segment(c, s, m, [null, ...GENRES][g]);
      S.n(t ? liste.indexOf(t) : -1, C.dansTunnel(c, s, m));
    }
    const sorties = [[NaN, 25, 5], [0, -1, 5], [0, 25, 0], [0, NaN, 5], [0, 25, NaN]];
    for (let i = 0; i < 24; i++) sorties.push([entre(-L, 2 * L), choix([25, 0, 60]), choix([5, 12.5, 30])]);
    for (const t of liste) if (Number.isFinite(t.debut)) sorties.push([t.debut + 1, 25, 5]);
    E.liste(sorties, k => E.n(...k)); compte.sorties += sorties.length;
    for (const k of sorties) S.option(C.sortie(c, ...k), S.un);

    if (erreur(() => C.valider(c))) { E.n(0); return; }
    C.invalider(c);
    if (erreur(() => C.preparer(c))) { E.n(0); return; }
    E.n(1);
    const blocs = C.preparer(c).blocs, emprise = e => S.n(e.debut, e.fin, e.x0, e.x1, e.z0, e.z1);
    S.liste(blocs, b => { S.tab(b.axe); S.liste(b.tranches, emprise); emprise(b.emprise); });

    const P = points(c, liste); compte.points += P.length;
    E.liste(P, p => E.n(...p));
    for (const p of P) {
      const q = {}, rendu = C.position(c, p, q);
      if (rendu) compte.abrites++;
      S.n(rendu !== null, q.couvert ? liste.indexOf(q.couvert) : -1, GENRES.indexOf(q.type), q.s, q.d, q.sol, q.hauteur,
        q.abri, q.interieur, q.echo, q.exposition, q.ouvert === null ? 0 : q.ouvert === 'G' ? 1 : 2);
      const e = C.eclairage(c, p);
      S.n(C.abri(c, p), C.interieur(c, p), e.abri, e.exposition);
    }
    galeries(c, liste);
  }
  function galeries(c, liste) {
    for (const t of liste) {
      if (erreur(() => C.construireGalerie(c, t))) continue;
      const g = C.construireGalerie(c, t);
      compte.galeries++;
      S.liste(g.lots, l => { boites(l.objets); boites(l.loin); S.n(l.x, l.z); });
      S.liste(g.lampes, l => S.n(...l));
    }
  }
  // Points autour de chaque ouvrage, à ses limites exactes, puis partout sur le circuit.
  const nuage = nombre => (c, liste) => {
    const P = [[NaN, 0, 0], [0, Infinity, 0], [0, 0, NaN]];
    for (const t of liste) {
      const l = C.longueur(c, t);
      for (const s of [t.debut, t.debut + .01, t.debut - .01, t.fin, t.fin - .01, t.fin + .01, t.debut + l / 2])
        for (const [d, h] of [[0, 1.2], [t.mur, 1], [-t.mur, 1], [t.mur + .01, 1], [0, 0], [0, -.12], [0, -.13], [0, t.hauteur], [0, t.hauteur - .001]])
          P.push(pointSur(c, s, d, h));
      for (let i = 0; i < nombre; i++)
        P.push(pointSur(c, t.debut + entre(-12, l + 12), entre(-1.15, 1.15) * t.mur, entre(-.6, t.hauteur + .6)));
    }
    for (let i = 0; i < nombre / 4; i++) P.push(pointSur(c, entre(0, c.longueur), entre(-20, 20), entre(-3, 12)));
    return P;
  };

  // -------------------------------------------------------------- les neuf circuits, montés comme la course native
  function monter(k) {
    const c = k.troncons ? B.raccords.creer(k) : k.id === 'marseille' ? B.marseille.creer(k.graine)
      : B.circuit.creer(k.graine, { theme: k.theme, longueur: k.longueur, nom: k.nom, partition: k.partition });
    c.nom = k.nom;
    c.reliefAdouci = B.circuit.adoucirRelief(c, c.croisement ?
      { garder: [{ debut: c.croisement.haut - 63, fin: c.croisement.haut + 63 }] } : undefined);
    if (k.sauts) B.circuit.poserSauts(c, typeof k.sauts === 'number' ? { nombre: k.sauts } : k.sauts);
    return c;
  }
  const neuf = catalogue.map(monter);
  if (neuf.length !== 9) throw new Error('neuf circuits attendus');
  const ouvrage = (c, debut, long, options = {}) => ({ type: choix(GENRES), debut, fin: debut + long, mur: entre(5, 9), hauteur: entre(4.5, 7), ouvert: choix(['G', 'D']), ...options });
  for (const c of neuf) {
    colonnes(c); plan(c); couverts(c, nuage(1500));
    // graines, thèmes et mobilier tirés sur la même géométrie
    for (let i = 0; i < 24; i++) plan({ ...c, graine: Math.floor(r() * 4294967296) });
    const L = c.longueur, liste = [];
    for (let i = 0; i < 4; i++) liste.push(ouvrage(c, (i + entre(.1, .6)) * L / 4, entre(20, 220), { id: 'o' + i }));
    liste[1].type = 'galerie'; liste[2].type = 'galerie';
    if (!c.ouvert) { liste[3].debut = L - entre(10, 60); liste[3].fin = entre(5, 60); }
    couverts({ ...c, couverts: liste }, nuage(400));
    plan({ ...c, couverts: liste, bords: undefined });
  }

  // -------------------------------------------------------------- circuits tirés
  const THEMES = ['foret', 'cote', 'montagne', 'islande', 'desert', 'asie', 'pacifique', 'baikal', 'sierra', 'fjord', 'corail'];
  for (let i = 0; i < 44; i++) {
    const c = B.circuit.creer(1 + entier(1e6), { theme: THEMES[i % 11], longueur: 3000 + 200 * entier(16), nom: 'tirage' });
    colonnes(c);
    plan(c);
    if (c.tunnel) couverts(c, nuage(120));
    for (let j = 0; j < 14; j++) {
      const L = c.longueur, d = { ...c, graine: Math.floor(r() * 4294967296), theme: choix([...THEMES, 'baikal', 'baikal', '', undefined, 'inconnu']) };
      if (r() < .3) d.ligneDroite = choix([undefined, { debut: -100, fin: 280 }, { debut: -40, fin: 281 }, { debut: 0, fin: 900 }]);
      if (r() < .3) d.ponts = [{ debut: r() * L, fin: 0 }].map(p => ({ ...p, fin: p.debut + 90 }));
      if (r() < .3) d.sauts = [{ debut: r() * L, fin: 0 }].map(p => ({ ...p, fin: p.debut + 40 }));
      if (r() < .3) d.couverts = [ouvrage(c, r() * L, 150)];
      if (r() < .15) d.stands = null;
      else if (r() < .5) d.stands = { ...c.stands, cote: choix([-1, 1]), detachee: r() < .5 };
      if (d.stands && r() < .5) { const s = d.stands, de = entre(0, L - 400); for (const k of ['debut', 'fin', 'mur0', 'mur1', 'garage0', 'garage1']) s[k] += de; }
      if (d.stands?.cote < 0) { d.stands.d *= -1; d.stands.dFond *= -1; }
      if (r() < .25) d.bords = Array.from({ length: 1 + entier(5) }, () => {
        const debut = r() < .5 && d.stands ? d.stands.debut + entre(-60, 60) : r() * L;
        return { type: choix(TYPES), cote: choix(['G', 'D']), debut, fin: debut + entre(20, 300), nom: choix(['Balcon', 'Forêt noire', '']) };
      });
      plan(d);
    }
  }

  // -------------------------------------------------------------- pistes fabriquées : croisements, arrêts sur place, refus
  function piste(n, pas, options) {
    const c = { n, pas, longueur: n * pas, largeur: 12, ...options };
    for (const k of ['x', 'y', 'z', 'cap', 'devers', 'courbure', 'pente', 'limiteG', 'limiteD', 'ligne', 'vitesse', 'largeurG', 'largeurD']) c[k] = new Float64Array(n);
    const a = entre(40, 90), b = entre(20, 60), pli = choix([1, 2, 2]);
    for (let i = 0; i < n; i++) {
      const u = 2 * Math.PI * i / n, v = 2 * Math.PI * (i + 1) / n;
      c.x[i] = a * Math.sin(u); c.z[i] = b * Math.sin(pli * u) + (pli === 1 ? a * Math.cos(u) : 0);
      const x = a * Math.sin(v), z = b * Math.sin(pli * v) + (pli === 1 ? a * Math.cos(v) : 0);
      c.y[i] = 7 * Math.cos(u); c.cap[i] = Math.atan2(z - c.z[i], x - c.x[i]); c.devers[i] = r() < .1 ? -0 : .3 * Math.sin(3 * u);
      c.courbure[i] = .02 * Math.sin(5 * u); c.pente[i] = .03 * Math.cos(u); c.limiteG[i] = c.limiteD[i] = 20;
    }
    return c;
  }
  for (let i = 0; i < 60; i++) {
    const c = piste(60 + entier(200), choix([1, 2, 1.9998, 5]), choix([{}, { type: 'trace-explicite' }, { type: 'trace-explicite', ouvert: true }, { ouvert: true }]));
    const L = c.longueur;
    if (i % 5 === 1) for (let k = 10; k < 30; k++) { c.x[k] = c.x[10]; c.z[k] = c.z[10]; }
    colonnes(c);
    const liste = [];
    for (let k = 0; k < 1 + entier(4); k++) {
      const debut = r() * L, t = ouvrage(c, debut, 0);
      t.fin = r() < .3 ? (debut + entre(.1, .9) * L) % L : debut + entre(.05, .5) * L;
      if (t.type === 'tunnel') { if (r() < .5) delete t.type; if (r() < .7) delete t.ouvert; }
      if (r() < .4) t.id = 'x' + k;
      liste.push(t);
    }
    if (i % 5 === 1) liste.push({ type: 'galerie', ouvert: 'D', debut: 11 * c.pas, fin: 24 * c.pas, mur: 6, hauteur: 5 });
    couverts({ ...c, couverts: liste }, nuage(60), 12);
    if (i % 3 === 0) couverts({ ...c, tunnel: liste[0] }, nuage(20), 4);
    plan({ ...c, graine: i, bords: [{ type: 'fosse', cote: 'G', debut: L - 20, fin: L + 30, nom: 'raccord' }, { type: 'muret', cote: 'D', debut: 4, fin: 30, nom: 'début' }] });
  }
  const c = piste(100, 2, {});
  colonnes(c);
  const bon = { type: 'galerie', debut: 20, fin: 60, mur: 6, hauteur: 5, ouvert: 'G' };
  for (const liste of [[], [bon], [{ ...bon, type: 'pont' }], [{ ...bon, debut: NaN }], [{ ...bon, fin: Infinity }], [{ ...bon, fin: 20 }],
    [{ ...bon, fin: 220 }], [{ ...bon, fin: 500 }], [{ ...bon, fin: 218 }], [{ ...bon, mur: 0 }], [{ ...bon, mur: undefined }], [{ ...bon, hauteur: -1 }],
    [{ ...bon, hauteur: Infinity }], [{ ...bon, ouvert: undefined }], [{ ...bon, id: '' }], [{ ...bon, id: 'a' }, { ...bon, id: 'a' }],
    [{ ...bon, id: 'a' }, { ...bon, id: 'é' }, bon, bon]])
    couverts({ ...c, couverts: liste }, nuage(20), 6);
  for (const [k, v] of [['longueur', 0], ['longueur', NaN], ['longueur', -4], ['pas', NaN], ['pas', -2], ['pas', 0]]) {
    const d = { ...c, [k]: v, couverts: [bon] };
    colonnes(d); couverts(d, nuage(5), 2);
  }
  for (const k of ['x', 'y', 'z', 'devers']) {
    const d = { ...c, [k]: c[k].slice(), couverts: [bon] };
    d[k][15] = choix([NaN, Infinity]);
    colonnes(d); couverts(d, nuage(5), 2);
  }
  { const d = { ...c, couverts: [bon] }; for (const k of ['x', 'cap']) d[k] = c[k].slice(0, 20); colonnes(d); couverts(d, nuage(5), 2); }

  // -------------------------------------------------------------- limites du domaine
  // Galeries sur un axe non fini : construireGalerie ne passe pas par le contrôle de preparer.
  for (const k of ['x', 'y', 'z', 'cap', 'devers']) for (const v of [NaN, Infinity, -Infinity, 1e200, 1e-200, -0, .6]) {
    const d = { ...c, [k]: c[k].slice() };
    for (let i = 12; i < 24; i += 1 + entier(3)) d[k][i] = v;
    colonnes(d); E.n(6); ouvrages([bon, { ...bon, ouvert: 'D' }]); galeries(d, [bon, { ...bon, ouvert: 'D' }]);
  }
  // Pistes minuscules.
  for (let n = 1; n <= 12; n++) {
    const d = piste(n, 5, choix([{}, { type: 'trace-explicite' }, { type: 'trace-explicite', ouvert: true }])), L = d.longueur;
    colonnes(d);
    plan({ ...d, graine: n, ligneDroite: { debut: 0, fin: -100 } });
    couverts({ ...d, couverts: [ouvrage(d, r() * L, .4 * L), ouvrage(d, 0, 1e-20)] }, nuage(30), 6);
  }
  // Paliers de courbure exactement sur les seuils et à un bit d'eux ; limites et stands hors norme.
  const SEUILS = [0, 0, 0, 1 / 800, 1 / 600, 1 / 300, 1 / 100].flatMap(v => v ? [v, suivant(v), precedent(v), -v, -suivant(v), -precedent(v)] : [v, -0]);
  for (let i = 0; i < 40; i++) {
    const n = 900 + entier(1500), pas = choix([2, 2, 1.9998, 2.5]), d = piste(n, pas, {}), L = d.longueur;
    for (let j = 0; j < n;) { const v = choix(SEUILS), fin = Math.min(n, j + choix([1, 4, 60, 130, 150, 151, 200, 400])); while (j < fin) d.courbure[j++] = v; }
    for (let j = 0; j < n; j++) d.pente[j] = r() < .001 ? choix([.025, -.025, suivant(.025), -suivant(.025), NaN]) : 0;
    for (const k of ['limiteG', 'limiteD']) for (let j = 0; j < 40; j++) d[k][entier(n)] = choix([NaN, Infinity, -Infinity, 0, -0, 7, 6.4]);
    if (i % 2) for (const k of ['limiteG', 'limiteD']) d[k] = Float32Array.from(d[k]);
    if (i % 9 === 8) d.largeur = NaN;
    colonnes(d);
    for (let j = 0; j < 6; j++) {
      const stands = { cote: 1, detachee: j % 2 > 0, debut: 100, fin: 500, mur0: 160, mur1: 440, garage0: 220, garage1: 380, d: 14, demi: 3, dFond: 24 };
      if (j > 1) stands[choix(['mur0', 'mur1', 'garage0', 'garage1', 'd', 'demi', 'dFond', 'debut', 'fin'])] = choix([NaN, Infinity, -Infinity, 100, 500]);
      const e = { ...d, graine: Math.floor(r() * 4294967296), theme: choix(['baikal', 'cote', 'montagne', 'asie', 'foret']), ligneDroite: { debut: 0, fin: entier(400) } };
      plan(e);
      const portion = cote => { const debut = entre(-60, 520); return { type: choix(['vide', 'muret', 'fosse']), cote, debut, fin: debut + entre(0, 300), nom: 'p' }; };
      plan({ ...e, stands, bords: [portion('D'), portion('D'), portion('G')] });
    }
  }
  // Fonctions Math des deux moteurs, dans leur domaine utile puis à leurs limites.
  function fonctions(rang, f, cas) {
    E.n(5, rang); E.liste(cas, a => E.n(...a)); compte.fonctions += cas.length;
    for (const a of cas) S.n(f(...a));
  }
  const bords = [0, -0, 1, -1, .5, -.5, NaN, Infinity, -Infinity, 5e-324, 1e-300, 1e-200, -1e-170, 1e-9, 1e155, 1.3407807929942597e154, 1e200, 1.7976931348623157e308];
  const tirer = (n, f) => Array.from({ length: n }, f), petit = () => choix([1, 1, 1e-3, 1e-7]);
  const triplets = bords.flatMap(x => bords.flatMap(y => bords.map(z => [x, y, z])));
  const angles = tirer(60000, () => [entre(-1, 1) * choix([.1, .8, 3.2, 7, 60]) * petit(), 0, 0]);
  fonctions(0, Math.sin, angles); fonctions(1, Math.cos, angles);
  fonctions(2, Math.tan, tirer(60000, () => [entre(-.67, .67) * petit(), 0, 0]));
  fonctions(3, Math.asin, [...bords.map(x => [x, 0, 0]), ...tirer(60000, () => [entre(-1, 1) * petit(), 0, 0])]);
  fonctions(4, Math.atan2, [...bords.flatMap(x => bords.map(y => [x, y, 0])), ...tirer(60000, () => [entre(-9, 9) * petit(), entre(-9, 9) * petit(), 0])]);
  fonctions(5, Math.hypot, [...triplets, ...tirer(60000, () => { const e = choix([1, 1, 1e-160, 1e160]); return [entre(-9, 9) * petit() * e, entre(-9, 9) * petit() * e, entre(-9, 9) * petit() * e]; })]);

  for (const m of B.bords.MARQUES) identite(m.nom);
  for (let i = 0; i < 400; i++) identite(Array.from({ length: entier(12) }, () => String.fromCharCode(choix([65 + entier(26), 192 + entier(64), 0x4e00 + entier(900)]))).join(''));
  identite('\u{1F3C1} DRAPEAU');

  const entrees = E.fin(), sorties = S.fin();
  ecrire(dossier + '/entrees.f64', entrees); ecrire(dossier + '/reference.f64', sorties);
  (node ? console.log : print)(JSON.stringify({ moteur: node ? 'V8 ' + process.versions.v8 : 'JavaScriptCore', ...compte, valeursEntree: entrees.length, valeursComparees: sorties.length }));
})();
