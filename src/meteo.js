(function (B) {
  'use strict';
  // BITUME : pluie volumique projetée dans la vue, rendue sur le GPU de la course.
  // EMPRISE inspire les graines stables, les rafales et le mouillage ; voir docs/METEO.md.
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const modulo = (x, n) => x - Math.floor(x / n) * n;
  const PHASES = ['clair', 'couvre', 'pluie', 'orage'];
  const DUREES = [26, 12, 22, 16], PLUIE = [0, 0, .75, 1], NUAGES = [.12, .6, .85, 1];
  function hasard(n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // Copie bornée des seules observations utiles au jeu ; aucun lieu ni coordonnées dans l’état de course.
  function depuisReel(source) {
    if (!source || source.reel !== true) return null;
    const nombre = (cle, a, b, defaut) => Number.isFinite(source[cle]) ? clamp(source[cle], a, b) : defaut;
    return { reel: true, fixe: true, phase: PHASES.includes(source.phase) ? source.phase : 'couvre',
      pluie: nombre('pluie', 0, 1, 0), nuage: nombre('nuage', 0, 1, .4), mouille: nombre('mouille', 0, 1, 0),
      ventX: nombre('ventX', -60, 60, 0), ventZ: nombre('ventZ', -60, 60, 0),
      neige: source.neige === true, t: 0, tp: 0, eclair: 0,
      prochainEclair: source.phase === 'orage' ? 3 : 0 };
  }
  // Vent du jeu et sa dérive (intégrale exacte), analytiques en t : la pluie ne saute pas quand le vent change. Sans
  // furie, les formules d'origine ; la furie du déluge (constante pendant une course) multiplie le vent et ajoute des
  // rafales lentes qui couchent la pluie. `bonus` (facultatif, lot S1) renforce le vent du climat automnal et
  // hivernal : 1 + bonus, borné à 5 fois ; absent ou nul, les formules d'origine à bit près.
  // `choisi` (facultatif, m/s) : le vent réglé au menu remplace le tout ; direction constante (`cap`, en radians), rafales dans le sens du
  // vent et léger balayage en travers, eux aussi intégrés exactement.
  // sortie = [ventX, ventZ, deriveX, deriveZ].
  const COS1 = Math.cos(1), COS2 = Math.cos(2);
  const CAP_VENT = Math.hypot(1.8, .55), CAP_X = 1.8 / CAP_VENT, CAP_Z = .55 / CAP_VENT;
  const ventChoisiDe = m => m && Number.isFinite(m.ventChoisi) ? clamp(m.ventChoisi, 0, 40) : undefined;
  function ventJeu(t, furie, sortie, bonus, choisi, cap) {
    if (Number.isFinite(choisi)) {
      const cx = Number.isFinite(cap) ? Math.cos(cap) : CAP_X, cz = Number.isFinite(cap) ? Math.sin(cap) : CAP_Z;
      const v = clamp(choisi, 0, 40);
      const long = v * (1 + .24 * Math.sin(t * .61) + .12 * Math.sin(t * 1.47)), travers = v * .14 * Math.sin(t * .43);
      const deriveLong = v * (t + .24 / .61 * (1 - Math.cos(t * .61)) + .12 / 1.47 * (1 - Math.cos(t * 1.47)));
      const deriveTravers = v * .14 / .43 * (1 - Math.cos(t * .43));
      sortie[0] = cx * long - cz * travers; sortie[1] = cz * long + cx * travers;
      sortie[2] = cx * deriveLong - cz * deriveTravers; sortie[3] = cz * deriveLong + cx * deriveTravers;
      return sortie;
    }
    const e = 1 + (Number.isFinite(bonus) && bonus > 0 ? Math.min(4, bonus) : 0);
    const k = 1 + 3.2 * furie, g = 4.5 * furie;
    sortie[0] = k * (1.8 + .9 * Math.sin(t * .61) + .5 * Math.sin(t * 1.47)) + g * (Math.sin(t * .37) + .6 * Math.sin(t * .91 + 1));
    sortie[1] = k * (.55 + .35 * Math.cos(t * .43)) + g * .5 * Math.sin(t * .29 + 2);
    sortie[2] = k * (1.8 * t + .9 / .61 * (1 - Math.cos(t * .61)) + .5 / 1.47 * (1 - Math.cos(t * 1.47)))
      + g * ((1 - Math.cos(t * .37)) / .37 + .6 * (COS1 - Math.cos(t * .91 + 1)) / .91);
    sortie[3] = k * (.55 * t + .35 / .43 * Math.sin(t * .43)) + g * .5 * (COS2 - Math.cos(t * .29 + 2)) / .29;
    // Le renfort du climat porte tout le vent, rafales comprises : l'intégrale exacte reste exacte.
    if (e !== 1) { sortie[0] *= e; sortie[1] *= e; sortie[2] *= e; sortie[3] *= e; }
    return sortie;
  }
  // Direction du vent d'une course, tirée de sa graine : la même pour tous les pilotes d'une salle.
  const capVent = graine => 2 * Math.PI * hasard((Number(graine) >>> 0) ^ 0x5bd1e995);
  const furieDe = m => clamp(Number(m && m.furie) || 0, 0, 1);
  // Force du grand vent, de 0 à 1, constante pendant la séance : rien sous 2 m/s, la tempête à 23. C'est elle qui couche
  // arbres et herbes ; le déluge au vent naturel a déjà ses rafales. Le vent mesuré donne la sienne.
  function forceVent(m) {
    if (!m) return 0;
    const choisi = ventChoisiDe(m);
    const v = choisi !== undefined ? choisi : m.reel ? Math.hypot(m.ventX || 0, m.ventZ || 0) : 2 + 9 * furieDe(m);
    return clamp((v - 2) / 21, 0, 1);
  }
  function integrerMouille(mouille, apport, sechageSousPluie, fractionSeche, pas) {
    const exposant = .012 * fractionSeche * pas;
    const variation = Math.expm1(-exposant);
    const poidsApport = exposant > 0 ? -variation / exposant : 1;
    const apportNet = apport - (1 - fractionSeche) * sechageSousPluie;
    return clamp(mouille + mouille * variation + apportNet * poidsApport, 0, 1);
  }
  const VENT_METEO = [0, 0, 0, 0];
  function avancer(S, dt) {
    const m = S.meteo || (S.meteo = { t: 0, phase: 'clair', tp: 0, pluie: 0, nuage: .12,
      eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9 });
    if (!(dt > 0) || !Number.isFinite(dt)) return m;
    if (!Number.isFinite(m.mouille)) m.mouille = 0;
    if (m.reel) {
      // Le temps et l’eau évoluent ; les observations ne deviennent pas une météo variable de jeu.
      const pas = Math.min(.1, dt);
      m.t += pas; m.tp += pas; m.eclair = Math.max(0, m.eclair - pas * 6);
      const flocons = typeof m.precipitationsNeige === 'boolean' ? m.precipitationsNeige : m.neige === true;
      const pluieLiquide = flocons ? 0 : m.pluie;
      const apport = pluieLiquide * .039 * pas;
      const sechageSousPluie = Math.min(apport, .004 * pas);
      const fractionSeche = pluieLiquide > 0 ? 0 : 1;
      m.mouille = integrerMouille(m.mouille, apport, sechageSousPluie, fractionSeche, pas);
      if (m.phase === 'orage' && m.t >= m.prochainEclair) {
        m.eclair = 1; m.prochainEclair = m.t + 2.8 + hasard(Math.round(m.t * 1000)) * 4.2;
      }
      return m;
    }
    const fixe = m.fixe === true;
    let reste = Math.min(.1, dt);
    // Découper aux frontières conserve le reliquat de chaque pas.
    while (reste > 1e-12) {
      const p = Math.max(0, PHASES.indexOf(m.phase));
      const pas = fixe ? reste : Math.min(reste, Math.max(0, DUREES[p] - m.tp));
      // La force manuelle reste constante toute la course ; le cycle variable garde ses cibles.
      const ciblePluie = fixe && Number.isFinite(m.pluieFixe) ? clamp(m.pluieFixe, 0, 1) : PLUIE[p];
      const k = -Math.expm1(-pas / 2.5), anciennePluie = m.pluie;
      m.pluie += (ciblePluie - m.pluie) * k;
      m.nuage += (NUAGES[p] - m.nuage) * k;
      // Intégrale de la pluie interpolée, avec un poids positif pour chaque intensité.
      const pluieLiquide = m.precipitationsNeige !== true;
      const poidsAncien = clamp(2.5 * k, 0, pas);
      const eau = pluieLiquide ? anciennePluie * poidsAncien + ciblePluie * (pas - poidsAncien) : 0;
      // le déluge noie la piste presque deux fois plus vite
      const apport = eau * .039 * (1 + .8 * furieDe(m));
      const sechageSousPluie = Math.min(apport, .004 * pas);
      // Après l'averse, reprendre le séchage à sec sous le seuil d'affichage des gouttes.
      const fractionSeche = !pluieLiquide ? 1 : (pas === 0 || ciblePluie > 0) ? 0 : clamp(1 - eau / (.025 * pas), 0, 1);
      m.mouille = integrerMouille(m.mouille, apport, sechageSousPluie, fractionSeche, pas);
      m.t += pas; m.tp += pas; reste -= pas;
      m.eclair = Math.max(0, m.eclair - pas * 6);
      if (p === 3 && m.prochainEclair > 0 && m.t + 1e-10 >= m.prochainEclair) {
        const frappe = m.prochainEclair;
        m.eclair = Math.max(0, 1 - (m.t - frappe) * 6);
        m.prochainEclair = frappe + 2.8 + hasard(Math.round(frappe * 1000)) * 4.2;
      }
      if (!fixe && m.tp + 1e-10 >= DUREES[p]) {
        m.tp = 0;
        // une cible imposée par le monde (relief de la Route sans fin) prend le pas sur le cycle
        m.phase = PHASES.includes(m.cible) ? m.cible : PHASES[(p + 1) % PHASES.length];
        if (m.phase === 'orage') m.prochainEclair = m.t + 1.2;
      }
    }
    const v = ventJeu(m.t, furieDe(m), VENT_METEO, m.vent, ventChoisiDe(m), m.capVent);
    m.ventX = v[0]; m.ventZ = v[1]; m.deriveX = v[2]; m.deriveZ = v[3];
    return m;
  }
  // Éloignement du dernier éclair, de 0 (tout près) à 1 : fixé par le coup, donc commun à l'image, au son et aux vues.
  const distanceEclair = m => hasard(Math.round((m && m.prochainEclair || 0) * 1000) ^ 0x2f6b);
  function ambiance(m, sortie = {}) {
    // Humidité résiduelle = brume légère ; aucun reflet de sol n'est simulé par cet overlay.
    const flocons = typeof m.precipitationsNeige === 'boolean' ? m.precipitationsNeige : m.reel && m.neige;
    const furie = furieDe(m);
    sortie.pluie = Math.max(flocons ? 0 : m.pluie * (.72 + .28 * furie), (m.mouille || 0) * .14); sortie.nuage = m.nuage * (.86 + .14 * furie);
    sortie.eclair = m.eclair * (.30 + .2 * Math.max(furie, ventChoisiDe(m) > 18 ? 1 : 0)); sortie.mouille = m.mouille || 0;
    sortie.ventX = m.ventX || 0; sortie.ventZ = m.ventZ || 0;
    // Les nuages suivent la dérive, pas la rafale de l'instant.
    sortie.deriveX = m.reel ? (m.t || 0) * sortie.ventX : m.deriveX || 0; sortie.deriveZ = m.reel ? (m.t || 0) * sortie.ventZ : m.deriveZ || 0;
    const grand = sortie.grandVent || (sortie.grandVent = [0, 0, 0]), force = forceVent(m);
    sortie.orage = force * clamp(((m.pluie || 0) - .2) / .5, 0, 1) * (ventChoisiDe(m) === undefined ? .6 : 1);
    sortie.foudre = null;   // rempli par B.tempete.lumiere pendant un éclair seulement
    const cap = ventChoisiDe(m) !== undefined && Number.isFinite(m.capVent);
    grand[0] = m.reel && force > 0 ? sortie.ventX : cap ? Math.cos(m.capVent) : CAP_X;
    grand[1] = m.reel && force > 0 ? sortie.ventZ : cap ? Math.sin(m.capVent) : CAP_Z; grand[2] = force;
    return sortie;
  }

  const N = 840, LARGEUR = 48, HAUTEUR = 18, EXPOSITION = 1 / 90, MAX_PIXELS = 2000000;
  // Le déluge double les gouttes du palier (jusqu'à N_MAX), les allonge, les épaissit et les fait tomber plus vite.
  const N_MAX = 2 * N;
  // Gouttes par palier graphique, seulement si l'appelant le donne : les premières graines sont gardées,
  // un palier bas montre donc une partie des mêmes gouttes. Sans palier : les 840 gouttes.
  const BUDGETS = Object.freeze(Object.assign(Object.create(null), { low: 420, medium: 630, high: N, ultra: N }));
  const SANS_OPTIONS = Object.freeze({});
  const BOITES_COUVERTS = new WeakMap(), VIDE = Object.freeze([]), HAUT = Object.freeze([0, 1, 0]);
  const RAYON_TOIT = Object.freeze({ mask: 2, staticOnly: true }), RAYON_VUE = Object.freeze({ mask: 3, staticOnly: true });
  const GENRE_TOIT = /^(voute-(tunnel|galerie)|portail-tunnel)$/;
  const HIT_CAMERA = {};
  // Ces boîtes servent uniquement à éviter les requêtes loin des ouvrages. Elles ne décident
  // jamais qu'une paroi est opaque : cette décision vient des primitives visibles installées dans PhysX.
  function boitesCouverts(c) {
    if (!B.couverts || !c || !B.couverts.liste(c).length) return VIDE;
    const prepare = B.couverts.preparer(c), ancien = BOITES_COUVERTS.get(c);
    if (ancien?.prepare === prepare) return ancien.boites;
    const boites = prepare.blocs.map(({ t, axe }) => {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      let devers = 0;
      for (let k = 0; k < axe.length; k += 5) {
        for (let j = 0; j < 3; j++) { min[j] = Math.min(min[j], axe[k + j]); max[j] = Math.max(max[j], axe[k + j]); }
        devers = Math.max(devers, Math.abs(Math.sin(axe[k + 4])) * t.mur);
      }
      const marge = t.mur + 3; min[0] -= marge; max[0] += marge; min[2] -= marge; max[2] += marge;
      min[1] -= .12 + devers; max[1] += t.hauteur + 2 + devers;
      return { min, max, logique: true };
    });
    // Les façades des tunnels sont plus larges et hautes que la voûte.
    // Enveloppes des primitives de decor.js (portails : côtés M+7,3 ±7,
    // sommet H+4,5 ±3,5 et côtés 7,5 ±7,75). Elles ne masquent rien :
    // elles garantissent seulement que le vrai raycast ne sera pas sauté.
    const q = {};
    for (let i = 0; i < prepare.blocs.length; i++) {
      const { t, axe } = prepare.blocs[i];
      if (B.couverts.type(t) !== 'tunnel') continue;
      for (let bout = 0; bout < 2; bout++) {
        B.circuit.echantillon(c, axe[bout ? axe.length - 2 : 3], q);
        const ca = Math.abs(Math.cos(q.cap)), sa = Math.abs(Math.sin(q.cap));
        const lateral = t.mur + 14.3, longitudinal = 2.01;
        const ex = ca * longitudinal + sa * lateral, ez = sa * longitudinal + ca * lateral;
        boites.push({ min: [q.x - ex, q.y - .26, q.z - ez],
          max: [q.x + ex, q.y + Math.max(t.hauteur + 8, 15.25) + .01, q.z + ez] });
      }
    }
    BOITES_COUVERTS.set(c, { prepare, boites }); return boites;
  }
  const FONDU_COUVERT = 1;
  function visibiliteBordCouvert(point, queue, boites) {
    const minX = Math.min(point[0], queue[0]), maxX = Math.max(point[0], queue[0]);
    const minY = Math.min(point[1], queue[1]), maxY = Math.max(point[1], queue[1]);
    const minZ = Math.min(point[2], queue[2]), maxZ = Math.max(point[2], queue[2]);
    let distance = FONDU_COUVERT;
    for (let i = 0; i < boites.length; i++) {
      const b = boites[i];
      const dx = Math.max(b.min[0] - maxX, minX - b.max[0], 0);
      const dy = Math.max(b.min[1] - maxY, minY - b.max[1], 0);
      const dz = Math.max(b.min[2] - maxZ, minZ - b.max[2], 0);
      if (dx >= distance || dy >= distance || dz >= distance) continue;
      if (dx || dy || dz) {
        distance = Math.min(distance, Math.hypot(dx, dy, dz));
      } else {
        // Dans la boîte, prendre la face la plus proche. À cheval sur une face, la distance vaut zéro.
        distance = Math.min(distance, Math.max(0, Math.min(
          minX - b.min[0], b.max[0] - maxX, minY - b.min[1], b.max[1] - maxY,
          minZ - b.min[2], b.max[2] - maxZ)));
        if (distance === 0) return 0;
      }
    }
    const u = distance / FONDU_COUVERT;
    return u * u * (3 - 2 * u);
  }
  function contient(p, b) {
    return p[0] >= b.min[0] && p[0] <= b.max[0] && p[1] >= b.min[1] && p[1] <= b.max[1] && p[2] >= b.min[2] && p[2] <= b.max[2];
  }
  function sousCouvert(c, p, boites) {
    // Un rayon peut partir d'un abri et finir loin dehors. Dans ce cas il n'est
    // pas nécessaire de parcourir tout l'axe des ouvrages pour sa destination.
    for (let i = 0; i < boites.length; i++) if (boites[i].logique && contient(p, boites[i])) return B.couverts.abri(c, p);
    return false;
  }
  function presDuCouvert(cam, point, queue, boites) {
    // Rejet conservateur du faisceau entier. Deux seuls rayons de bord peuvent
    // manquer un coin de boîte alors qu'il coupe le milieu du trait affiché.
    const minX = Math.min(cam[0], point[0], queue[0]), maxX = Math.max(cam[0], point[0], queue[0]);
    const minY = Math.min(cam[1], point[1], queue[1]), maxY = Math.max(cam[1], point[1], queue[1]);
    const minZ = Math.min(cam[2], point[2], queue[2]), maxZ = Math.max(cam[2], point[2], queue[2]);
    for (let i = 0; i < boites.length; i++) {
      const b = boites[i];
      if (maxX >= b.min[0] && minX <= b.max[0] && maxY >= b.min[1] && minY <= b.max[1] && maxZ >= b.min[2] && minZ <= b.max[2]) return true;
    }
    return false;
  }
  function sousToitReel(p, physique, boites, hit, stats) {
    if (!physique?.world?.raycast || !physique.solids?.acteurs) return false;
    let distance = 0;
    for (let i = 0; i < boites.length; i++) if (contient(p, boites[i])) distance = Math.max(distance, boites[i].max[1] - p[1]);
    if (!(distance > .01)) return false;
    if (stats) stats.rayons++;
    physique.world.raycast(p, HAUT, distance, RAYON_TOIT, hit);
    const genre = hit.hit && physique.solids.acteurs.get(hit.body)?.genre;
    return !!genre && GENRE_TOIT.test(genre);
  }
  // L'abri logique reste la référence de l'intérieur. La sonde complète seulement les débords
  // réellement dessinés (linteaux et rives du toit) ; géométrie et éclairage anciens sont conservés.
  function abriCouverts(c, p, physique) {
    return !!B.couverts?.abri(c, p) || sousToitReel(p, physique, boitesCouverts(c), HIT_CAMERA);
  }
  function creerPluie(canvas, options) {
    const presentation = options?.presentation || B.pluieWebGPU?.creer(canvas, options?.gpu, N_MAX);
    const graines = new Float64Array(N_MAX * 4), graineMasque = new Float64Array(N_MAX), segments = new Float32Array(N_MAX * 4);
    const lots = new Uint8Array(N_MAX), transparences = new Uint8Array(N_MAX), comptes = new Uint16Array(3);
    const vent = [0, 0, 0, 0];
    const largeurs = new Float64Array(3), opacites = new Float64Array(3);
    const stats = { candidats: 0, visibles: 0, traits: 0, lots: 0, lectures: 0, pixels: 0, propre: true, masquee: false,
      spatiaux: 0, abrites: 0, occultes: 0, rayons: 0 };
    const point = [0, 0, 0], queue = [0, 0, 0], milieu = [0, 0, 0], direction = [0, 0, 0], hit = {};
    const boitesLocales = [];
    function occulte(a, b, physique) {
      if (!physique?.world?.raycast) return false;
      for (let k = 0; k < 3; k++) direction[k] = b[k] - a[k];
      const distance = Math.hypot(direction[0], direction[1], direction[2]);
      if (!(distance > 0)) return false;
      stats.rayons++; physique.world.raycast(a, direction, distance, RAYON_VUE, hit);
      return hit.hit;
    }
    for (let i = 0; i < N_MAX; i++) {
      graines[i * 4] = hasard(i * 4 + 1) * LARGEUR;
      graines[i * 4 + 1] = hasard(i * 4 + 2) * HAUTEUR;
      graines[i * 4 + 2] = hasard(i * 4 + 3) * LARGEUR;
      graines[i * 4 + 3] = 12 + hasard(i * 4 + 4) * 4;
      graineMasque[i] = hasard(i + 4001);
    }
    let px = 0, py = 0, pz = 0, ancienYaw = 0, vx = 0, vy = 0, vz = 0, precedente = false;
    // propre : la toile ne contient aucun pixel. Masquée (visibility et non display, qui annulerait la taille
    // lue), elle n'est plus composée au-dessus de la scène ; elle ne réapparaît qu'avec un premier trait.
    let propre = true, masquee = false, w = 0, h = 0, dpr = 1;
    function montrer(visible) {
      if (masquee === !visible) return;
      masquee = !visible; stats.masquee = masquee;
      if (canvas && canvas.style) canvas.style.visibility = visible ? '' : 'hidden';
    }
    function vider() {
      presentation.effacer();
      propre = true;
    }
    // Taille CSS donnée par l'appelant (relevée au redimensionnement) ou, à défaut, relue sur la toile ;
    // sec, la dernière taille connue suffit, puisqu'elle ne sert alors qu'à garder le suivi de vitesse.
    function mesurer(o, sec) {
      const lw = Number(o.largeur), lh = Number(o.hauteur);
      if (lw > 0 && lh > 0) { w = lw; h = lh; return; }
      if (sec && w > 0 && h > 0) return;
      w = canvas.clientWidth; h = canvas.clientHeight; stats.lectures++;
    }
    // Définition : devicePixelRatio borné à 1,5, puis plafond de 2 Mpx commun avec la visière.
    function dimensionner(o) {
      dpr = clamp(o.dpr || 1, 1, 1.5);
      const plafond = Math.sqrt(MAX_PIXELS / (w * h));
      let largeur = Math.round(w * dpr), hauteur = Math.round(h * dpr);
      if (dpr > plafond) { dpr = plafond; largeur = Math.max(1, Math.floor(w * dpr)); hauteur = Math.max(1, Math.floor(h * dpr)); }
      if (canvas.width !== largeur || canvas.height !== hauteur) { canvas.width = largeur; canvas.height = hauteur; propre = true; }
      stats.pixels = canvas.width * canvas.height;
    }
    montrer(false); // toile neuve, vide : rien à composer avant la première goutte
    function dessiner(m, cam, dt, options) {
      const o = options || SANS_OPTIONS;
      stats.candidats = stats.visibles = stats.traits = stats.lots = stats.spatiaux = stats.abrites = stats.occultes = stats.rayons = 0;
      if (!presentation || !canvas || !cam) return stats;
      const pluie = clamp(m.pluie || 0, 0, 1), sec = pluie < .025;
      mesurer(o, sec);
      if (!(w > 0 && h > 0)) return stats;
      const pos = cam.pos, yaw = cam.yaw || 0, pitch = cam.pitch || 0, roll = cam.roll || 0;
      if (dt > 0 && precedente) {
        const dx = pos[0] - px, dy = pos[1] - py, dz = pos[2] - pz;
        const distance = Math.hypot(dx, dy, dz), virage = Math.abs(Math.atan2(Math.sin(yaw - ancienYaw), Math.cos(yaw - ancienYaw)));
        // Une coupe de caméra ne devient pas une rafale. La pause conserve le dernier flou de mouvement.
        if (distance > 20 || distance / dt > 150 || virage > .7) vx = vy = vz = 0;
        else { vx = dx / dt; vy = dy / dt; vz = dz / dt; }
      }
      if (dt > 0 || !precedente) { px = pos[0]; py = pos[1]; pz = pos[2]; ancienYaw = yaw; precedente = true; }
      // Au sec : effacer une seule fois puis masquer ; ensuite ni mise en page, ni effacement, ni composition.
      if (sec) { if (!propre) vider(); montrer(false); stats.propre = propre; return stats; }
      dimensionner(o);
      comptes.fill(0);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      // Convention exacte FERRO (projection verticale, y vers le haut).
      const rx = cy * cr - sy * sp * sr, ry = cp * sr, rz = sy * cr + cy * sp * sr;
      const ux = -sy * sp * cr - cy * sr, uy = cp * cr, uz = cy * sp * cr - sy * sr;
      const fx = sy * cp, fy = sp, fz = -cy * cp;
      const focale = h / (2 * Math.tan(clamp(cam.fov || 60, 10, 110) * Math.PI / 360));
      const t = m.t || 0;
      // Intégrales analytiques du vent, sans saut lorsque sa vitesse change.
      const furie = m.reel ? 0 : furieDe(m), chuteFurie = 1 + .3 * furie;
      if (!m.reel) ventJeu(t, furie, vent, m.vent, ventChoisiDe(m), m.capVent);
      const ventX = m.reel ? m.ventX || 0 : vent[0];
      const ventZ = m.reel ? m.ventZ || 0 : vent[1];
      const deriveX = m.reel ? t * ventX : vent[2];
      const deriveZ = m.reel ? t * ventZ : vent[3];
      const intensite = clamp((pluie - .35) / .65, 0, 1), averse = intensite * intensite * (3 - 2 * intensite);
      // Sous le grand vent choisi, la pluie file couchée : traits plus longs, plus serrés.
      const fouet = ventChoisiDe(m) === undefined ? 0 : forceVent(m);
      const exposition = EXPOSITION * (1 + .45 * averse) * (1 + .5 * Math.max(furie, fouet)), maximum = Math.min(18, h * .025) * (1 + .30 * averse) * (1 + .7 * furie + .9 * fouet);
      const cible = Math.min(N_MAX, Math.round((BUDGETS[o.palier] || N) * pluie * (1 + Math.max(furie, .6 * fouet))));
      // Inclure les têtes, les queues et la bande de fondu autour de leur enveloppe.
      const ouvrages = boitesCouverts(o.circuit), boites = boitesLocales;
      const mx = LARGEUR / 2 + Math.abs(ventX - vx) * exposition + FONDU_COUVERT;
      const mz = LARGEUR / 2 + Math.abs(ventZ - vz) * exposition + FONDU_COUVERT;
      const my = HAUTEUR / 2 + (16 + Math.abs(vy)) * exposition + FONDU_COUVERT;
      let nbBoites = 0;
      for (let j = 0; j < ouvrages.length; j++) {
        const b = ouvrages[j];
        if (b.max[0] >= pos[0]-mx && b.min[0] <= pos[0]+mx && b.max[2] >= pos[2]-mz && b.min[2] <= pos[2]+mz &&
            b.max[1] >= pos[1]-my && b.min[1] <= pos[1]+my) boites[nbBoites++] = b;
      }
      boites.length = nbBoites;
      stats.candidats = cible;
      for (let i = 0; i < cible; i++) {
        const k = i * 4, chute = graines[k + 3] * chuteFurie;
        // Champ périodique ancré au monde, recentré par cellules autour de la caméra.
        const x = modulo(graines[k] + deriveX - pos[0] + LARGEUR / 2, LARGEUR) - LARGEUR / 2;
        const y = modulo(graines[k + 1] - chute * t - pos[1] + HAUTEUR / 2, HAUTEUR) - HAUTEUR / 2;
        const z = modulo(graines[k + 2] + deriveZ - pos[2] + LARGEUR / 2, LARGEUR) - LARGEUR / 2;
        const profondeur = x * fx + y * fy + z * fz;
        if (profondeur < .8) continue;
        const ex = w * .5 + (x * rx + y * ry + z * rz) * focale / profondeur;
        const ey = h * .5 - (x * ux + y * uy + z * uz) * focale / profondeur;
        if (ex < -20 || ex > w + 20 || ey < -20 || ey > h + 20) continue;
        const proche = clamp((profondeur - .8) / 2, 0, 1);
        const loin = clamp((30 - profondeur) / 10, 0, 1);
        if (graineMasque[i] >= proche * loin || (o.cockpit && ey >= h * .86)) continue;
        if (boites.length) {
          point[0] = pos[0] + x; point[1] = pos[1] + y; point[2] = pos[2] + z;
          if (sousCouvert(o.circuit, point, boites)) {
            stats.spatiaux++; stats.abrites++; continue;
          }
        }
        // La vitesse relative produit une vraie expansion à grande vitesse, même droit devant.
        const tx = x - (ventX - vx) * exposition, ty = y + (chute + vy) * exposition, tz = z - (ventZ - vz) * exposition;
        const dp = tx * fx + ty * fy + tz * fz;
        if (dp < .8) continue;
        let dx = w * .5 + (tx * rx + ty * ry + tz * rz) * focale / dp - ex;
        let dy = h * .5 - (tx * ux + ty * uy + tz * uz) * focale / dp - ey;
        const longueur = Math.hypot(dx, dy);
        const fractionEcran = longueur > maximum ? maximum / longueur : 1;
        if (fractionEcran < 1) { dx *= fractionEcran; dy *= fractionEcran; }
        if (o.cockpit) {
          // La partie la plus basse du trait gouverne le masque, également sous forte averse.
          const bas = clamp(((ey + Math.max(0, dy)) / h - .49) / .37, 0, 1);
          if (graineMasque[i] >= (1 - bas * bas * (3 - 2 * bas)) * proche * loin) continue;
        }
        // Ne requêter que des traits déjà projetés dans le cadre et dont le rayon rencontre un
        // couvert. Aucun quota aléatoire : tous ces traits ont la même protection, même en Légère.
        // Deux extrémités sèches et trois lignes de vue protègent aussi le flou près d'un pilier.
        if (boites.length) {
          // La limite en pixels raccourcit le trait. Sa fraction dans le monde n'est pas
          // linéaire en perspective : sonder la queue entière manquerait un portail situé
          // au milieu de la seule portion réellement dessinée, surtout à grande vitesse.
          const fractionMonde = fractionEcran * profondeur / (dp * (1 - fractionEcran) + fractionEcran * profondeur);
          const profondeurQueue = profondeur + (dp - profondeur) * fractionMonde;
          queue[0] = point[0] + (tx - x) * fractionMonde;
          queue[1] = point[1] + (ty - y) * fractionMonde;
          queue[2] = point[2] + (tz - z) * fractionMonde;
          if (presDuCouvert(pos, point, queue, boites)) {
            stats.spatiaux++;
            if (sousCouvert(o.circuit, queue, boites)) { stats.abrites++; continue; }
            // Une paroi coupe le trait avant toute sonde verticale ou supplémentaire.
            if (occulte(pos, point, o.physique)) { stats.occultes++; continue; }
            if (sousToitReel(point, o.physique, boites, hit, stats) || sousToitReel(queue, o.physique, boites, hit, stats)) { stats.abrites++; continue; }
            const fractionMilieu = profondeur / (profondeur + profondeurQueue);
            for (let k = 0; k < 3; k++) milieu[k] = point[k] + (queue[k] - point[k]) * fractionMilieu;
            if (occulte(pos, queue, o.physique) || occulte(pos, milieu, o.physique)) { stats.occultes++; continue; }
          }
        }
        const opacite = boites.length ? Math.round(63 * visibiliteBordCouvert(point, queue, boites)) : 63;
        if (opacite === 0) continue;
        const j = stats.visibles++, o4 = j * 4;
        segments[o4] = ex; segments[o4 + 1] = ey; segments[o4 + 2] = ex + dx; segments[o4 + 3] = ey + dy;
        const lot = profondeur < 8 ? 0 : profondeur < 17 ? 1 : 2;
        lots[j] = lot; transparences[j] = opacite; comptes[lot]++;
      }
      if (stats.visibles) {
        for (let lot = 0; lot < 3; lot++) {
          largeurs[lot] = (lot === 0 ? 1 : lot === 1 ? .75 : .5) + .25 * averse + (lot === 0 ? .45 : .3) * furie;
          // au déluge, les traits lointains se tiennent en rideaux
          opacites[lot] = Math.min(1, ((lot === 0 ? .28 : lot === 1 ? .21 : .14) + (lot === 2 ? .17 : .21) * averse) * (.55 + pluie * .45) * (1 + (lot === 2 ? .45 : .25) * furie));
        }
        if (presentation.tracer(segments, lots, stats.visibles, comptes, largeurs, opacites, dpr, !propre, transparences)) {
          stats.traits = stats.visibles;
          stats.lots = Number(comptes[0] > 0) + Number(comptes[1] > 0) + Number(comptes[2] > 0);
          propre = false;
        }
      }
      if (!stats.traits && !propre) vider();
      montrer(stats.traits > 0);
      stats.propre = propre;
      return stats;
    }
    // Exercer le pipeline de la même vue sous le voile de chargement.
    function prechauffer(options) {
      const o = options || SANS_OPTIONS;
      if (!presentation || !canvas) return false;
      mesurer(o, false);
      if (!(w > 0 && h > 0)) return false;
      dimensionner(o);
      segments[0] = w * .5; segments[1] = h * .5;
      segments[2] = segments[0] + 1; segments[3] = segments[1] + 8;
      lots[0] = 0; transparences[0] = 63; comptes.fill(0); comptes[0] = 1; largeurs[0] = 1; opacites[0] = 1 / 255;
      if (!presentation.tracer(segments, lots, 1, comptes, largeurs, opacites, dpr, !propre, transparences)) return false;
      propre = false; stats.propre = false; montrer(true);
      return true;
    }
    return { dessiner, prechauffer, stats };
  }
  // Hasard à graine (mulberry32), comme src/grele.js : jamais de Math.random dans les comportements de jeu.
  function mulberry32(graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Climat d'une saison tirée (lot S1, David 28/11 : « oui tu fais genre les 4 saisons avec un climat différent
  // selon saison etc ») : giboulées au printemps, orages et grêle l'été, pluie et vent l'automne, neige l'hiver
  // (le profil de chaussée hivernal en fait de la neige, sauf au Sud). Même graine, même climat tiré.
  function initialSaison(graine, saison) {
    const tirage = mulberry32(graine >>> 0);
    const base = { t: 0, tp: 0, eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9 };
    if (saison === 'printemps') {
      // Giboulées : le cycle variable complet, départ clair ; pluie brève et éclaircies se succèdent.
      return Object.assign(base, { phase: 'clair', pluie: 0, nuage: .12, fixe: false, giboulees: 1 });
    }
    if (saison === 'ete') {
      const r = tirage();
      if (r < .5) {
        // Orage et grêle, fixes toute la course : la grêle va de quelques grelons à un vrai chord.
        const force = .75 + .25 * tirage();
        return Object.assign(base, { phase: 'orage', pluie: force, pluieFixe: force, nuage: 1,
          fixe: true, grele: .3 + .7 * tirage(), prochainEclair: 1.2 });
      }
      if (r < .8) return Object.assign(base, { phase: 'clair', pluie: 0, nuage: .12, fixe: false }); // passe d'averse
      return Object.assign(base, { phase: 'clair', pluie: 0, pluieFixe: 0, nuage: .08, fixe: true }); // vague de chaleur
    }
    if (saison === 'automne') {
      const r = tirage(), force = .55 + .45 * tirage(), vent = .6 + .5 * tirage();
      if (r < .75) return Object.assign(base, { phase: 'pluie', pluie: force, pluieFixe: force, nuage: .85, fixe: true, vent });
      return Object.assign(base, { phase: 'clair', pluie: 0, nuage: .12, fixe: false, vent });
    }
    // Hiver : neige (ou pluie douce au Sud, selon le profil de chaussée) sous un ciel couvert.
    const force = .35 + .4 * tirage(), vent = .3 + .4 * tirage();
    return Object.assign(base, { phase: 'pluie', pluie: force, pluieFixe: force, nuage: .85, fixe: true, vent });
  }
  function initial(graine, saison) {
    if (saison && ['printemps', 'ete', 'automne', 'hiver'].includes(saison)) return initialSaison(graine, saison);
    const r = hasard((graine >>> 0) + 1);
    const phase = r < 1 / 3 ? 'clair' : r < 2 / 3 ? 'pluie' : 'clair';
    const fixe = r >= 2 / 3 ? false : true;
    // variable (ni soleil ni pluie fixe) : cycle complet, départ clair
    const phaseFinale = fixe ? phase : 'clair';
    const idx = Math.max(0, PHASES.indexOf(phaseFinale));
    return { t: 0, phase: phaseFinale, tp: 0, pluie: PLUIE[idx], nuage: NUAGES[idx],
      eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9, fixe };
  }
  function pour(mode) {
    if (mode === 'soleil') return { t: 0, phase: 'clair', tp: 0, pluie: 0, nuage: .12, eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9, fixe: true };
    if (mode === 'pluie') return { t: 0, phase: 'pluie', tp: 0, pluie: .75, nuage: .85, eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9, fixe: true };
    if (mode === 'variable') return { t: 0, phase: 'clair', tp: 0, pluie: 0, nuage: .12, eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9, fixe: false };
    return null;
  }
  B.meteo = { avancer, ambiance, creerPluie, abriCouverts, initial, pour, depuisReel, ventJeu, forceVent, capVent, distanceEclair, mulberry32, GOUTTES: BUDGETS, GOUTTES_MAX: N_MAX, MAX_PIXELS };
})(globalThis.BITUME = globalThis.BITUME || {});
