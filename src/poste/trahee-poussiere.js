(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Deux nappes de grains en coordonnées monde, détachées des roues dès leur naissance.
  // Temps en secondes, mètres, vitesse en m/s, couleurs RGB linéaires.
  const VIE = 2, PAS = 16, STRIDE = 10, MAX_DEBIT = 900;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut = 0) => Number.isFinite(x) ? x : defaut;
  const melange = (a, b, t) => a + (b - a) * t;
  function hash(x) {
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  const hasard = (g, n) => hash(g ^ Math.imul(n + 1, 0x9e3779b1)) / 4294967296;
  // Coefficients d'émission sèche par roue. Les sols mouillés retiennent les fines.
  function densite(sol, humidite = 0) {
    let d;
    switch (sol) {
      case 'sable': d = 1; break;
      case 'terre': d = .83; break;
      case 'gravier': d = .66; break;
      case 'herbe': d = .25; break;
      case 'boue': d = .10; break;
      case 'neige': d = .025; break;
      case 'beton': d = .045; break;
      case 'asphalte': case 'bitume': default: d = .025; break;
    }
    const sec = 1 - clamp(fini(humidite), 0, 1);
    return d * sec * sec;
  }
  function debit(vitesse, sol, humidite = 0, glissement = 0) {
    const v = Math.abs(fini(vitesse));
    const charge = clamp((v - .5) / 17, 0, 1);
    return MAX_DEBIT * densite(sol, humidite) * charge * (.78 + .22 * clamp(fini(glissement), 0, 1));
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const capacite = clamp(Math.floor(fini(o.capacite, 4096)), 1, 8192);
    return { graine: graineEntiere(o.graine), capacite, temps: 0, tete: 0, utilises: 0, nombre: 0,
      restes: new Float64Array(2), series: new Uint32Array(2),
      calendrier: new Float64Array(6),
      donnees: new Float64Array(capacite * PAS), particules: new Float32Array(capacite * STRIDE) };
  }
  function reinitialiser(e) {
    e.temps = e.tete = e.utilises = e.nombre = 0;
    e.restes.fill(0); e.series.fill(0); e.calendrier.fill(0); e.donnees.fill(0); e.particules.fill(0);
    return e;
  }
  // Enregistrement privé : naissance, x/sol/z, vitesse x/z, dérive x/z,
  // portance, diamètre initial, opacité, r/v/b, phase, orientation.
  function naissance(e, temps, x, y, z, cap, vitesse, roue, sol, humide, glisse, ventX, ventZ) {
    const id = e.series[roue]++;
    const g = hash(e.graine ^ Math.imul(id + 1, 0x85ebca6b) ^ Math.imul(roue + 1, 0xc2b2ae35));
    const a = e.donnees, p = e.tete * PAS, c = Math.cos(cap), s = Math.sin(cap), signe = roue ? 1 : -1;
    const u = hasard(g, 0), v = hasard(g, 1), w = hasard(g, 2), taille = .01 + .015 * Math.pow(hasard(g, 3), 1.4);
    const lateral = (u - .5) * .23;
    const rafale = .72 + .28 * Math.sin(temps * 11 + hasard(e.graine, roue) * 6.283185307) * Math.sin(temps * 4.7 + 1.3 * roue);
    a[p] = temps; a[p + 1] = x - c * .10 * v - s * lateral;
    a[p + 2] = y; a[p + 3] = z - s * .10 * v + c * lateral;
    const avance = vitesse * (.028 + .055 * v) - .55 * Math.sign(vitesse);
    const cote = signe * (.06 + .23 * w) + (u - .5) * (1.4 + .8 * glisse) + .27 * Math.sin(temps * 8 + roue);
    a[p + 4] = c * avance - s * cote; a[p + 5] = s * avance + c * cote;
    a[p + 6] = ventX - s * signe * .24; a[p + 7] = ventZ + c * signe * .24;
    a[p + 8] = (.28 + 2.25 * Math.pow(hasard(g, 4), 1.8)) * rafale * (1.25 - 12 * taille); a[p + 9] = taille;
    a[p + 10] = (.25 + .32 * hasard(g, 5)) * rafale * (1 - .5 * humide);
    let r = .36, b = .19, vert = .27;
    switch (sol) {
      case 'sable': r = .48; vert = .37; b = .24; break;
      case 'gravier': r = .31; vert = .28; b = .23; break;
      case 'herbe': r = .23; vert = .19; b = .11; break;
      case 'boue': r = .17; vert = .12; b = .075; break;
      case 'neige': r = .75; vert = .77; b = .79; break;
      case 'asphalte': case 'bitume': case 'beton': r = .24; vert = .23; b = .21; break;
    }
    const teinte = (.65 + .55 * hasard(g, 6)) * (1 - .22 * humide);
    a[p + 11] = r * teinte; a[p + 12] = vert * teinte; a[p + 13] = b * teinte;
    a[p + 14] = hasard(g, 7) * Math.PI * 2; a[p + 15] = hasard(g, 8) * Math.PI * 2;
    e.tete = (e.tete + 1) % e.capacite;
    if (e.utilises < e.capacite) e.utilises++;
  }
  // Calcul analytique : aucune intégration dépendante du nombre d'images.
  // Écrit uniquement dans le tampon fourni ; retourne le nombre de grains vivants.
  // Format intercalé : x, y, z, hauteur, largeur, r, v, b, alpha, angle (radians).
  function evaluer(e, temps, sortie) {
    const a = e.donnees, limite = Math.floor(sortie.length / STRIDE);
    let n = 0;
    if (!Number.isFinite(temps)) return n;
    for (let i = 0; i < e.utilises && n < limite; i++) {
      const p = i * PAS, t = temps - a[p];
      if (t < 0 || t >= VIE) continue;
      const k = n * STRIDE, phase = a[p + 14], u = t / VIE;
      const frein = -Math.expm1(-2.2 * t) / 2.2;
      const derive = t - frein, enveloppe = t * (1 - .30 * u);
      const taille = Math.min(.03, a[p + 9] * (1 + .20 * u));
      sortie[k] = a[p + 1] + a[p + 4] * frein + a[p + 6] * derive + .21 * enveloppe * Math.sin(phase + 4.1 * t);
      sortie[k + 2] = a[p + 3] + a[p + 5] * frein + a[p + 7] * derive + .28 * enveloppe * Math.cos(phase + 3.4 * t);
      const levee = a[p + 8] * t * Math.exp(-1.45 * t) * (1 - .65 * u);
      sortie[k + 1] = a[p + 2] + .5 * taille + levee * (1 + .15 * Math.sin(phase + 5 * t));
      sortie[k + 3] = taille; sortie[k + 4] = taille * (1.05 + .70 * (1 + Math.cos(phase)) / 2);
      sortie[k + 5] = a[p + 11]; sortie[k + 6] = a[p + 12]; sortie[k + 7] = a[p + 13];
      const apparition = clamp(t / .028, 0, 1), fin = 1 - u;
      sortie[k + 8] = a[p + 10] * apparition * (2 - apparition) * fin * Math.sqrt(fin);
      sortie[k + 9] = a[p + 15] + .65 * t * Math.sin(phase);
      n++;
    }
    return n;
  }
  // pose = {x,y,z,cap,voie?,recul?,auSol?,solGauche?,solDroite?} ; y est le sol sous l'essieu.
  // La pose est celle de fin d'intervalle. On remonte le déplacement à vitesse constante
  // pour éviter des paquets espacés au rythme des images. L'appelant peut réutiliser pose.
  function mettreAJour(e, dt, pose, vitesse, sol, humidite = 0, glissement = 0, ventX = 0, ventZ = 0) {
    if (!(dt > 0) || !Number.isFinite(dt)) return e.nombre;
    dt = Math.min(dt, 60);
    const debut = e.temps, fin = debut + dt;
    e.temps = fin;
    const v = clamp(fini(vitesse), -120, 120), h = clamp(fini(humidite), 0, 1), g = clamp(fini(glissement), 0, 1);
    const valide = pose && pose.auSol !== false && Number.isFinite(pose.x) && Number.isFinite(pose.y) &&
      Number.isFinite(pose.z) && Number.isFinite(pose.cap);
    if (valide) {
      const cap = pose.cap, c = Math.cos(cap), s = Math.sin(cap);
      const demiVoie = .5 * clamp(fini(pose.voie, 1.45), .2, 3), recul = clamp(fini(pose.recul, 1.15), 0, 4);
      const wx = clamp(fini(ventX), -15, 15), wz = clamp(fini(ventZ), -15, 15);
      const cal = e.calendrier;
      cal.fill(0);
      for (let roue = 0; roue < 2; roue++) {
        const terrain = (roue ? pose.solDroite : pose.solGauche) ?? sol;
        const taux = debit(v, terrain, h, g);
        if (!(taux > 0)) { e.restes[roue] = 0; continue; }
        const cumul = e.restes[roue] + taux * dt, total = Math.floor(cumul + 1e-10);
        const premier = (1 - e.restes[roue]) / taux;
        e.restes[roue] = Math.max(0, cumul - total);
        // Saut de naissances déjà mortes après une suspension du jeu ; même séquence de graines.
        const sauter = clamp(Math.floor((dt - VIE - premier) * taux) + 1, 0, total);
        e.series[roue] += sauter;
        const p = roue * 3;
        cal[p] = premier + sauter / taux; cal[p + 1] = 1 / taux; cal[p + 2] = total - sauter;
      }
      // Fusion chronologique des deux roues : même en réserve saturée, les plus anciens sortent d'abord.
      while (cal[2] > 0 || cal[5] > 0) {
        const roue = cal[2] > 0 && (cal[5] === 0 || cal[0] <= cal[3]) ? 0 : 1;
        const p = roue * 3, local = Math.min(dt, cal[p]), age = dt - local;
        const lateral = roue ? demiVoie : -demiVoie;
        const x = pose.x - c * (recul + v * age) - s * lateral;
        const z = pose.z - s * (recul + v * age) + c * lateral;
        const terrain = (roue ? pose.solDroite : pose.solGauche) ?? sol;
        naissance(e, debut + local, x, pose.y, z, cap, v, roue, terrain, h, g, wx, wz);
        cal[p] += cal[p + 1]; cal[p + 2]--;
      }
    } else { e.restes[0] = e.restes[1] = 0; }
    e.nombre = evaluer(e, fin, e.particules);
    return e.nombre;
  }
  B.poste['trahee-poussiere'] = { VIE, STRIDE, MAX_DEBIT, densite, debit, creer, reinitialiser, evaluer, mettreAJour };
})(globalThis.BITUME = globalThis.BITUME || {});
