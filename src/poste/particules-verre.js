(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const lisse = t => t * t * (3 - 2 * t);

  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }

  // Tirages indexés : ni état aléatoire partagé ni dépendance au pas d'image.
  function tirage(cle, canal) {
    let h = (cle ^ Math.imul(canal + 1, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ h >>> 16, 0x21f0aaad);
    h = Math.imul(h ^ h >>> 15, 0x735a2d97);
    return ((h ^ h >>> 15) >>> 0) / 4294967296;
  }

  // Temps absolu en ms depuis la création ; diamètre et coordonnées en px.
  // Calcul sans état temporel caché : la seule écriture touche le tampon
  // explicitement fourni (ou celui de l'instance). Il reste stable en mémoire.
  function evaluer(etat, tempsMs, sortie = etat.points) {
    const t = borne(fini(tempsMs, 0), 0, Number.MAX_SAFE_INTEGER / 4);
    const w = etat.largeur, h = etat.hauteur;
    for (let i = 0; i < etat.nombre; i++) {
      const cle = etat.cles[i], duree = etat.durees[i];
      const temps = t + etat.phases[i];
      const cycle = Math.floor(temps / duree);
      const age = borne(temps - cycle * duree, 0, duree);
      const u = age / duree;
      const k = cle ^ Math.imul(cycle >>> 0, 0x85ebca6b);
      const q = tirage(k, 0);
      const taille = 1 + 2 * q * q;
      const vitesse = 1.5 + 3.5 * tirage(k, 1);
      const angle = TAU * tirage(k, 2);
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const marge = taille * .5 + vitesse * duree * .001;
      const mx = Math.min(w * .5, marge), my = Math.min(h * .5, marge);
      const x0 = mx + (w - 2 * mx) * tirage(k, 3);
      const y0 = my + (h - 2 * my) * tirage(k, 4);
      const trajet = vitesse * age * .001;
      sortie.x[i] = borne(x0 + dx * trajet, taille * .5, w - taille * .5);
      sortie.y[i] = borne(y0 + dy * trajet, taille * .5, h - taille * .5);
      sortie.taille[i] = taille;
      sortie.age[i] = age;
      sortie.vie[i] = duree;
      const enveloppe = lisse(borne(u / .14, 0, 1)) * lisse(borne((1 - u) / .20, 0, 1));
      const phase = TAU * (tirage(k, 5) + age * .001 * (1.1 + 1.5 * tirage(k, 6)));
      const onde = .5 + .5 * Math.sin(phase);
      const eclat = .30 + .70 * onde * onde * onde;
      sortie.opacite[i] = enveloppe * eclat * (.30 + .49 * tirage(k, 7));
      const chaleur = tirage(k, 8);
      const reflet = chaleur * chaleur;
      sortie.r[i] = 1;
      sortie.v[i] = .62 + .33 * reflet;
      sortie.b[i] = .30 + .59 * reflet;
    }
    return sortie;
  }

  B.poste['particules-verre'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const graine = graineEntiere(o.graine);
      const nombre = borne(Math.round(fini(o.nombre, 40)), 20, 60);
      const largeur = borne(fini(o.largeur, 320), 3, 16384);
      const hauteur = borne(fini(o.hauteur, 128), 3, 16384);
      const points = {};
      for (const nom of ['x', 'y', 'taille', 'age', 'vie', 'opacite', 'r', 'v', 'b']) {
        points[nom] = new Float32Array(nombre);
      }
      const etat = { graine, nombre, largeur, hauteur, points,
        cles: new Uint32Array(nombre), durees: new Float64Array(nombre), phases: new Float64Array(nombre) };
      for (let i = 0; i < nombre; i++) {
        const cle = (graine ^ Math.imul(i + 1, 0x6d2b79f5)) >>> 0;
        etat.cles[i] = cle;
        etat.durees[i] = 500 + 1500 * tirage(cle, 9);
        etat.phases[i] = etat.durees[i] * tirage(cle, 10);
      }
      evaluer(etat, 0);
      return etat;
    },
    evaluer
  };
})(globalThis.BITUME = globalThis.BITUME || {});
