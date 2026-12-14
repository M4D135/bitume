(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Repère local d'une roue : x avant, y haut, z droite, contact (0,0,0).
  // Vitesse en m/s, dt en s, mouille dans [0,1]. Le moteur place le nuage
  // au contact de chaque roue. SoA réutilisable : phase 0/1/2 = libre/goutte/brume.
  // Rayon en mètres, opacité linéaire, allongement suivant la vitesse locale.
  const H = 1 / 120;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const doux = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 529;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(e) {
    e.graine = (e.graine + 0x6d2b79f5) >>> 0;
    let t = Math.imul(e.graine ^ (e.graine >>> 15), 1 | e.graine);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function creer(n = 768, graine = 529) {
    n = clamp(Math.floor(fini(n, 768)), 0, 32768);
    const e = { n, graine: graineEntiere(graine), reste: 0, credit: 0, curseur: 0,
      actifs: 0, temps: 0, phase: new Uint8Array(n) };
    for (const k of ['x','y','z','vx','vy','vz','age','duree','rayon','opacite',
      'allongement','brume','rayonInitial','rupture','teinte','tourbillon']) e[k] = new Float32Array(n);
    return e;
  }
  function naitre(e, i, v, eau) {
    // Les deux épaules du pneu éjectent des filets plus latéraux ; au centre,
    // l'eau est arrachée par la rotation et forme des cordons dans le sillage.
    const s = alea(e) * 2 - 1, bord = Math.abs(s), signe = s < 0 ? -1 : 1;
    const a = alea(e), b = alea(e), c = alea(e), d = alea(e), f = alea(e);
    const gros = a < .22;
    e.phase[i] = 1;
    e.age[i] = 0;
    e.x[i] = -.13 - .13 * b;
    e.y[i] = .018 + .18 * b * b;
    e.z[i] = .155 * s;
    e.vx[i] = -v * (.24 + .37 * c);
    e.vy[i] = .35 + v * (.025 + .125 * d) * (1 - .27 * bord);
    e.vz[i] = signe * v * (.008 + .080 * bord * bord * bord) * (.5 + .8 * f) + (alea(e) - .5) * .35;
    const r = gros ? .0022 + .0036 * a / .22 : .00055 + .00165 * c * c;
    e.rayonInitial[i] = e.rayon[i] = r;
    e.rupture[i] = gros ? .32 + .19 * f : .065 + .14 * d;
    e.duree[i] = e.rupture[i] + .38 + .60 * alea(e);
    e.brume[i] = 0;
    e.opacite[i] = 0;
    e.allongement[i] = 1;
    e.teinte[i] = (.72 + .28 * alea(e)) * (.45 + .55 * eau);
    e.tourbillon[i] = alea(e) * Math.PI * 2;
  }
  function pas(e, v, eau) {
    const n = e.n;
    e.temps += H;
    const t = e.temps;
    let actifs = 0;
    for (let i = 0; i < n; i++) {
      if (!e.phase[i]) continue;
      const a = e.age[i] + H, duree = e.duree[i];
      if (a >= duree) { e.phase[i] = 0; e.opacite[i] = 0; continue; }
      e.age[i] = a;
      // Fragmentation progressive : petits volumes, puis noyau diffus gonflé.
      // Une grosse goutte peut rejoindre le sol avant de s'atomiser.
      const m = doux((a - e.rupture[i]) / .23);
      e.brume[i] = m;
      if (m >= .5) e.phase[i] = 2;
      const k = .8 + 5.2 * m;
      const amorti = 1 / (1 + k * H);
      const phi = e.tourbillon[i];
      const tour = Math.sin(t * 3.2 + e.x[i] * .18 + phi);
      const tour2 = Math.cos(t * 2.4 + e.z[i] * 1.8 + phi);
      const air = -v * (.54 + .16 * m);
      e.vx[i] = air + (e.vx[i] - air) * amorti;
      e.vy[i] = (e.vy[i] + H * (-9.81 * (1 - .94 * m) + m * (.56 + .72 * tour))) * amorti;
      e.vz[i] = (e.vz[i] + H * m * (1.65 * tour2 + .62 * (e.z[i] < 0 ? -1 : 1))) * amorti;
      e.x[i] += H * e.vx[i];
      e.y[i] += H * e.vy[i];
      e.z[i] += H * e.vz[i];
      if (e.y[i] < 0) {
        if (m < .18) { e.phase[i] = 0; e.opacite[i] = 0; continue; }
        e.y[i] = 0;
        e.vy[i] = Math.abs(e.vy[i]) * .18;
      }
      const u = clamp((a - e.rupture[i]) / Math.max(.1, duree - e.rupture[i]), 0, 1);
      const r = e.rayonInitial[i];
      e.rayon[i] = r * (1 - .65 * m) + m * (.012 + (.12 + .20 * e.teinte[i]) * u * u);
      e.allongement[i] = 1 + (1 - m) * clamp(Math.hypot(e.vx[i], e.vy[i], e.vz[i]) * .13, 0, 4) + m * .55;
      e.opacite[i] = e.teinte[i] * doux(a / .035) * (1 - doux((a / duree - .56) / .44)) * ((.48 + .34 * clamp(r / .0035, 0, 1)) * (1 - m) + .105 * m);
      actifs++;
    }
    // Débit proportionnel à l'eau et à la vitesse, nul à l'arrêt ; la
    // fragmentation existante se poursuit quand la piste redevient sèche.
    const debit = n * 1.18 * eau * doux(v / 22) *
      (.88 + .12 * Math.sin(t * (6 + v * .55)) + .10 * Math.sin(t * 11.7));
    e.credit += debit * H;
    let emettre = Math.floor(e.credit + 1e-10);
    e.credit = Math.max(0, e.credit - emettre);
    let vus = 0;
    while (emettre > 0 && vus < n) {
      const i = e.curseur;
      e.curseur = (i + 1) % n;
      vus++;
      if (e.phase[i]) continue;
      naitre(e, i, v, eau);
      actifs++;
      emettre--;
    }
    e.actifs = actifs;
  }
  function avancer(e, dt, vitesse, mouille) {
    // Pas fixe pour une simulation déterministe entre 30, 60 et 120 Hz.
    // Une reprise après suspension ne doit pas engendrer un immense saut.
    const d = clamp(fini(dt, 0), 0, .25);
    const v = clamp(fini(vitesse, 0), 0, 120);
    const eau = clamp(fini(mouille, 0), 0, 1);
    if (!d || !e.n) return e;
    e.reste += d;
    const nb = Math.floor((e.reste + 1e-10) / H);
    e.reste = Math.max(0, e.reste - nb * H);
    for (let j = 0; j < nb; j++) pas(e, v, eau);
    return e;
  }
  B.poste['embruns-roue-c'] = { creer, avancer };
})(globalThis.BITUME = globalThis.BITUME || {});
