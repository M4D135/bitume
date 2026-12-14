(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Une roue, repère local au contact du pneu : x avant, y haut, z droite.
  // Mètres, secondes, vitesse en m/s, mouille dans [0,1]. Le moteur place le
  // nuage au contact de chaque roue. type: 0 libre, 1 goutte, 2 brouillard.
  // rayon est le demi-diamètre rendu, longueur la traînée dans l'axe de v.
  // alpha est une opacité linéaire ; brume [0,1] permet de fondre la traînée
  // en sprite diffus, sans changement brutal au seuil de type. taille est
  // le rayon physique de la goutte, rayon celui du paquet en expansion.
  const PAS = 1 / 120;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const lisse = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(e) {
    e.graine = (e.graine + 0x6d2b79f5) >>> 0;
    let t = Math.imul(e.graine ^ (e.graine >>> 15), 1 | e.graine);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function creer(n, graine) {
    n = clamp(Math.floor(fini(n, 1024)), 0, 65536);
    const f = () => new Float32Array(n);
    const e = {
      n, graine: graineEntiere(graine), reste: 0, credit: 0, actifs: 0,
      x: f(), y: f(), z: f(), vx: f(), vy: f(), vz: f(),
      age: f(), duree: f(), rayon: f(), longueur: f(), alpha: f(),
      taille: f(), rupture: f(), opacite: f(), phase: f(), brume: f(), type: new Uint8Array(n),
      libres: new Uint32Array(n), nbLibres: n
    };
    for (let i = 0; i < n; i++) e.libres[i] = n - 1 - i;
    return e;
  }

  function emettre(e, v, eau) {
    const i = e.libres[--e.nbLibres];
    const r = alea(e), bord = 2 * alea(e) - 1;
    // L'eau quitte la bande de roulement et ses deux épaules : aucun disque
    // uniformément rempli ; une distribution étroite au contact s'évase.
    const epaule = alea(e) < .24;
    const recul = .045 + .13 * alea(e);
    e.y[i] = .018 + (epaule ? .14 : .065) * alea(e) ** 2;
    e.x[i] = -recul - .38 * e.y[i];
    e.z[i] = epaule ? (bord < 0 ? -1 : 1) * (.135 + .045 * alea(e)) : bord * .14;
    e.vx[i] = -v * (.24 + .38 * alea(e));
    e.vy[i] = (.45 + .18 * v) * (.22 + .95 * alea(e));
    e.vz[i] = (bord * (epaule ? .11 : .04) + .075 * (alea(e) - .5)) * v;
    const petit = r < .75;
    e.taille[i] = petit ? .00035 + .0013 * alea(e) ** 2 : .0014 + .0021 * alea(e);
    e.rupture[i] = petit ? .035 + .15 * alea(e) : 2;
    e.duree[i] = petit ? .42 + .33 * alea(e) : .24 + .30 * alea(e);
    e.phase[i] = alea(e) * Math.PI * 2;
    e.brume[i] = 0;
    e.opacite[i] = (.30 + .55 * alea(e)) * (.35 + .65 * eau);
    e.age[i] = 0;
    e.rayon[i] = e.taille[i];
    e.longueur[i] = Math.min(.09, Math.abs(e.vx[i]) * .004);
    e.alpha[i] = 0;
    e.type[i] = 1;
    e.actifs++;
  }

  function retirer(e, i) {
    e.type[i] = 0;
    e.y[i] = Math.max(0, e.y[i]);
    e.alpha[i] = 0;
    e.brume[i] = 0;
    e.rayon[i] = 0;
    e.longueur[i] = 0;
    e.libres[e.nbLibres++] = i;
    e.actifs--;
  }

  function pas(e, v, eau) {
    // Dans le repère roue, le sillage entraîne les fines particules vers -x.
    // Les grosses gouttes gardent leur inertie et retombent sous la gravité.
    for (let i = 0; i < e.n; i++) {
      if (!e.type[i]) continue;
      const a = e.age[i] + PAS, d = e.duree[i];
      e.age[i] = a;
      if (a >= d) { retirer(e, i); continue; }
      const brume = lisse((a - e.rupture[i]) / .17);
      e.brume[i] = brume;
      const phase = e.phase[i] + a * 11;
      const frein = 1 - Math.exp(-(2.5 + 6 * brume) * PAS);
      e.vx[i] += (-v * (.49 + .15 * brume) - e.vx[i]) * frein;
      e.vy[i] += (-9.81 * (1 - .94 * brume) - (1.3 + 5 * brume) * e.vy[i]
        + brume * v * (.035 + .075 * Math.sin(phase))) * PAS;
      e.vz[i] += (- (1.5 + 2.5 * brume) * e.vz[i]
        + brume * v * .12 * Math.cos(phase * .81)) * PAS;
      e.x[i] += e.vx[i] * PAS;
      e.y[i] += e.vy[i] * PAS;
      e.z[i] += e.vz[i] * PAS;
      if (e.y[i] <= 0) {
        if (brume < .18) { retirer(e, i); continue; }
        e.y[i] = .004;
        e.vy[i] = Math.max(.02, -.09 * e.vy[i]);
      }
      const fin = 1 - lisse((a / d - .53) / .47);
      const debut = lisse(a / .025);
      const expansion = brume * (.028 + .29 * a);
      e.rayon[i] = e.taille[i] + expansion;
      e.longueur[i] = Math.min(.085, Math.hypot(e.vx[i], e.vy[i], e.vz[i]) * .0036) * (1 - brume);
      // En se dilatant, la brume se raréfie ; éviter la nappe opaque au sol.
      const dilution = 1 / (1 + 1.8 * brume * a);
      const sol = 1 - .45 * brume * (1 - lisse(e.y[i] / .18));
      e.alpha[i] = e.opacite[i] * debut * fin * (1 - .80 * brume) * dilution * sol;
      if (brume >= .5) e.type[i] = 2;
    }
    // Réservoir fixe : on ne remplace jamais brutalement une particule visible.
    const intensite = lisse((v - .5) / 9) * eau * (.30 + .70 * eau) * clamp(v / 32, 0, 1.25);
    e.credit += PAS * e.n * 2.3 * intensite;
    const demande = Math.floor(e.credit);
    e.credit -= demande;
    const k = Math.min(demande, e.nbLibres);
    for (let j = 0; j < k; j++) emettre(e, v, eau);
  }

  function avancer(e, dt, vitesse, mouille) {
    // Pas fixe indépendant de la cadence, dette bornée lors d'un gel du jeu.
    // Aucune allocation ici ni dans les fonctions appelées ; état rendu en place.
    const t = clamp(fini(dt, 0), 0, .25);
    const v = clamp(fini(vitesse, 0), 0, 100);
    const eau = clamp(fini(mouille, 0), 0, 1);
    e.reste += t;
    while (e.reste + 1e-10 >= PAS) {
      pas(e, v, eau);
      e.reste = Math.max(0, e.reste - PAS);
    }
    return e;
  }

  B.poste['embruns-roue-a'] = { creer, avancer };
})(globalThis.BITUME = globalThis.BITUME || {});
