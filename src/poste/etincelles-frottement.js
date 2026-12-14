(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const DUREE = .3, GRAVITE = 9.81, DEBIT = 240;
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const fini = (v, d) => Number.isFinite(v) ? v : d;
  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine !== 'string') return 46;
    let n = 2166136261;
    for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
    return n >>> 0;
  }
  function tirage(graine, indice, canal) {
    let n = graine ^ Math.imul(indice | 0, 0x9e3779b1) ^ Math.imul(Math.floor(indice / 4294967296), 0x85ebca6b) ^ Math.imul(canal + 1, 0xc2b2ae35);
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // Un émetteur par contact. Le préfixe [0,nombre) est seul valide.
  // Positions/têtes, traînées/queues et couleurs RGB linéaires : triplets.
  // Largeur en m, âge en s, émission multiplicative HDR, opacité 0..1.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : null;
    const capacite = borne(Math.floor(fini(o && o.capacite, 72)), 1, 72);
    const sortie = { nombre: 0, capacite,
      positions: new Float32Array(3 * capacite), trainees: new Float32Array(3 * capacite),
      couleurs: new Float32Array(3 * capacite), largeurs: new Float32Array(capacite),
      opacites: new Float32Array(capacite), emissions: new Float32Array(capacite),
      ages: new Float32Array(capacite), ids: new Float64Array(capacite) };
    return { graine: graineEntiere(o && o.graine), capacite, sortie };
  }
  // Évaluation analytique sans mémoire temporelle ni allocation. Seule la
  // sortie fournie (ou celle réservée par creer) est écrite. t en secondes.
  // contact : type disque/pedale/jante, force 0..1, vitesse de glissement m/s,
  // x/y/z à instant (défaut t), vx/vy/vz vitesse mondiale de ce contact,
  // dx/dz direction d'éjection (défaut -x), sol (défaut 0), debut/fin en s.
  // Pour laisser mourir une raclade, conserver ses paramètres et fixer fin.
  // L'approximation de mouvement uniforme couvre les dernières 300 ms.
  function evaluer(etat, t, contact, sortie) {
    const s = sortie || etat.sortie;
    s.nombre = 0;
    if (!contact || !Number.isFinite(t) || Math.abs(t) > 1e9) return s;
    const force = borne(fini(contact.force, 0), 0, 1);
    const vitesse = borne(fini(contact.vitesse, 0), 0, 100);
    if (!force || !vitesse) return s;
    const debut = fini(contact.debut, 0), fin = fini(contact.fin, Infinity);
    if (fin <= debut || t < debut || t - fin >= DUREE) return s;
    const jante = contact.type !== 'disque' && contact.type !== 'pedale';
    const densite = Math.min(1, force * Math.min(1, vitesse / (jante ? 12 : 5)));
    const vitesseJet = jante ? 3.2 + Math.min(14, vitesse * .24) : 1.8 + Math.min(7, vitesse * .20);
    let dx = borne(fini(contact.dx, -1), -1e4, 1e4), dz = borne(fini(contact.dz, 0), -1e4, 1e4);
    const norme = Math.hypot(dx, dz);
    if (norme > 1e-8) { dx /= norme; dz /= norme; } else { dx = -1; dz = 0; }
    const x = borne(fini(contact.x, 0), -1e6, 1e6), y = borne(fini(contact.y, 0), -1e6, 1e6), z = borne(fini(contact.z, 0), -1e6, 1e6);
    const vx = borne(fini(contact.vx, 0), -150, 150), vy = borne(fini(contact.vy, 0), -150, 150), vz = borne(fini(contact.vz, 0), -150, 150);
    const instant = fini(contact.instant, t), sol = borne(fini(contact.sol, 0), -1e6, 1e6);
    const capacite = Math.min(etat.capacite, s.capacite);
    const graine = etat.graine, dernier = Math.floor(t * DEBIT);
    for (let k = 0; k <= 72 && s.nombre < capacite; k++) {
      const id = dernier - k;
      // Une naissance irrégulière par cellule temporelle, jamais de salve synchrone.
      const naissance = (id + tirage(graine, id, 0) * .94) / DEBIT;
      const age = t - naissance;
      if (age < 0 || age >= DUREE || naissance < debut || naissance >= fin || tirage(graine, id, 1) >= densite) continue;
      const decalage = borne(naissance - instant, -1e9, 1e9);
      const disper = (tirage(graine, id, 2) - .5) * (jante ? .75 : 1.5);
      const c = Math.cos(disper), sn = Math.sin(disper);
      const ejection = vitesseJet * (.28 + .92 * tirage(graine, id, 3));
      const u = vx + ejection * (dx * c - dz * sn), w = vz + ejection * (dz * c + dx * sn);
      const ascension = Math.max(.5 * GRAVITE * DUREE + .03, vy + (jante ? 1.5 : 1.2) + tirage(graine, id, 4) ** 2 * (jante ? 2.3 : 2.4));
      const taille = .00055 + .00165 * tirage(graine, id, 5) ** 2;
      const ox = x + vx * decalage + (tirage(graine, id, 6) - .5) * .012;
      const oy = Math.max(sol + .001, y + vy * decalage + tirage(graine, id, 7) * .007);
      const oz = z + vz * decalage + (tirage(graine, id, 8) - .5) * .012;
      const a = age / DUREE, reste = 1 - a;
      const chaleur = Math.pow(reste, 1.65);
      const variation = .65 + .35 * tirage(graine, id, 9);
      // La queue représente une courte pose, et suit la même parabole.
      const queue = Math.max(0, age - (.006 + .012 * tirage(graine, id, 10)) * (.45 + .55 * reste));
      const i = s.nombre++, p = i * 3;
      s.positions[p] = ox + u * age;
      s.positions[p + 1] = oy + ascension * age - .5 * GRAVITE * age * age;
      s.positions[p + 2] = oz + w * age;
      s.trainees[p] = ox + u * queue;
      s.trainees[p + 1] = oy + ascension * queue - .5 * GRAVITE * queue * queue;
      s.trainees[p + 2] = oz + w * queue;
      s.couleurs[p] = 1;
      s.couleurs[p + 1] = .035 + .47 * chaleur * variation;
      s.couleurs[p + 2] = .002 + .12 * chaleur * chaleur * variation;
      s.largeurs[i] = taille * (.25 + .75 * reste);
      s.opacites[i] = Math.min(1, reste * 3) * Math.sqrt(reste) * variation;
      s.emissions[i] = (1.1 + 6.2 * chaleur) * variation * (.6 + .4 * force);
      s.ages[i] = age;
      s.ids[i] = id;
    }
    return s;
  }
  B.poste['etincelles-frottement'] = { creer, evaluer, duree: DUREE, gravite: GRAVITE };
})(globalThis.BITUME = globalThis.BITUME || {});
