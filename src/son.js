(function (B) {
  'use strict';
  // BITUME : tout le son est synthétisé par Web Audio, sans aucun fichier audio.
  // Premier jet : Spark (KBZA, 12/11/2026). Repris par Claude : moteurs audibles (le mélangeur
  // était à gain nul), saturation à courbe fixe et attaque variable, modulation d'allumage,
  // voix des rivaux attribuées de façon stable avec fondu, vibreur à modulation bornée,
  // coupures sans minuterie, clic et bips correctement programmés, volumes à zéro exact.
  // Aucun AudioContext avant demarrer() ; dans Node, seules les fonctions pures servent.

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  const frequenceAllumage = regime => regime / 60 * 4; // V8 quatre temps : 4 allumages par tour (ancienne voix)
  // Douze-cylindres à plat, quatre temps : un cycle moteur dure deux tours ; douze allumages par cycle.
  const frequenceCycle = regime => Math.max(0, regime) / 120;
  // Spectre d'un cycle moteur (amplitudes des harmoniques de la fréquence de cycle, 1 à n) : ordres d'allumage
  // (12, 24…) forts, demi-ordres d'un banc à l'autre (6, 18…), ordres de vilebrequin pairs pour le corps, quelques
  // impairs pour la rugosité d'un cylindre à l'autre ; une petite inégalité fixe casse la perfection.
  function spectreMoteur(n = 64) {
    const a = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) {
      const v = k % 12 === 0 ? .6 / Math.pow(k / 12, .9) : k % 6 === 0 ? .8 / Math.pow(k / 6, .85)
        : k % 4 === 0 ? .42 / Math.pow(k / 4, .6) : k % 2 === 0 ? .36 / Math.pow(k / 2, .5) : .09 / Math.pow(k, .35);
      a[k] = v * (1 + .22 * Math.sin(k * 2.3));
    }
    return a;
  }
  // voix du moteur : allumages par cycle, régime du haut de l'échelle, râpe, ouverture du filtre par tour/min
  const VOIX = Object.freeze({
    12: Object.freeze({ allumages: 12, regimeHaut: 13000, rape: 1, ouverture: .3, coupure: 1 })
  });
  const voixDe = () => VOIX[12];
  const coupure = (gaz, regime) => clamp(700 + 2600 * gaz + 0.22 * regime, 600, 6500);
  const gainDistance = d => clamp(1 / Math.pow(1 + Math.max(0, d) / 14, 2), 0, 1);
  const doppler = vRel => 343 / (343 - clamp(vRel, -120, 120));
  const panoramique = angle => clamp(Math.sin(angle), -1, 1);
  const MAX_RIVAUX = 3;

  // Claquements d'échappement (lot 20 ; décidés par src/echappement.js) : tampons synthétisés hors ligne, une fois au
  // démarrage. Bruit blanc d'un hasard propre (jamais Math.random : deux démarrages donnent les mêmes sons), filtres
  // biquadratiques (formules de R. Bristow-Johnson), enveloppes brèves ; chaque composante est ramenée à une crête de 1
  // avant le mélange, pour doser à l'oreille et non au hasard des gains de filtre. Aucune hauteur jouée : du bruit
  // mis en forme (règle « pas de musique en course »).
  // - détonation (passage) : coup sourd du corps (passe-bas résonant 85 à 150 Hz), anneau du tube (passe-bande), attaque
  //   sèche (bruit aigu très bref) ; une variante sur deux claque en deux temps (« ba-bang ») ;
  // - crépitement (pied levé) : grappe de deux à quatre claquements très brefs sur un petit pop sourd ;
  // - raté (rupteur) : « bouf » étouffé, attaque lente, presque sans aigu.
  function synthEchappement(sr = 48000) {
    let x = 0x2F6B1D35;
    const bruit = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 2147483648 - 1; };
    function biquad(type, f, q) {
      const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * q);
      const b0 = type === 'pb' ? (1 - cw) / 2 : type === 'ph' ? (1 + cw) / 2 : al;
      const b1 = type === 'pb' ? 1 - cw : type === 'ph' ? -(1 + cw) : 0, b2 = type === 'pbd' ? -al : b0;
      const a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      return v => { const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; };
    }
    const crete = (d, c) => { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= c / m; return d; };
    // une composante : bruit filtré par la chaîne `filtres`, porté par l'enveloppe env(t), crête 1
    const composante = (n, filtres, env) => {
      const d = new Float32Array(n);
      for (let i = 0; i < n; i++) { let v = bruit(); for (let j = 0; j < filtres.length; j++) v = filtres[j](v); d[i] = v * env(i / sr); }
      return crete(d, 1);
    };
    const coup = (t, a, b) => t < 0 ? 0 : (1 - Math.exp(-t / a)) * Math.exp(-t / b);      // montée a, chute b
    const melanger = (n, parts, c) => { const d = new Float32Array(n); for (const [p, g] of parts) for (let i = 0; i < n; i++) d[i] += g * p[i]; return crete(d, c); };
    const detonation = v => {
      const n = Math.round(.17 * sr), double = v % 2 === 1, t2 = .016 + .006 * v;
      const env = (a, b) => t => coup(t, a, b) + (double ? .55 * coup(t - t2, a, b * .8) : 0);
      const corps = composante(n, [biquad('pb', 85 + 22 * v, 2.2)], env(.0015, .045));
      const tube = composante(n, [biquad('pbd', 380 + 70 * ((v * 3) % 4), 3)], env(.001, .022));
      const sec = composante(n, [biquad('ph', 900, .7), biquad('pb', 5200, .7)], t => Math.exp(-t / .005) + (double && t > t2 ? .6 * Math.exp(-(t - t2) / .004) : 0));
      return melanger(n, [[corps, .75], [tube, .3], [sec, .4]], .95);
    };
    const crepitement = v => {
      const n = Math.round(.07 * sr), k = 2 + v % 3, instants = [0];
      for (let j = 1; j < k; j++) instants.push(instants[j - 1] + .004 + .012 * (bruit() * .5 + .5));
      const clics = composante(n, [biquad('pbd', 1600 + 450 * v, 1.2)], t => { let e = 0; for (let j = 0; j < k; j++) e += Math.pow(.7, j) * (t >= instants[j] ? Math.exp(-(t - instants[j]) / .0012) : 0); return e; });
      const pop = composante(n, [biquad('pb', 230 + 40 * v, 1.5)], t => coup(t, .001, .012));
      return melanger(n, [[clics, .6], [pop, .5]], .9);
    };
    const rate = v => {
      const n = Math.round(.13 * sr);
      const sourd = composante(n, [biquad('pb', 160 + 40 * v, 1.8)], t => coup(t, .004, .05));
      const souffle = composante(n, [biquad('pbd', 700 + 150 * v, .8)], t => coup(t, .002, .02));
      return melanger(n, [[sourd, .85], [souffle, .2]], .9);
    };
    return { detonation: [0, 1, 2, 3].map(detonation), crepitement: [0, 1, 2, 3, 4, 5].map(crepitement), rate: [0, 1, 2].map(rate) };
  }
  const GENRES_ECH = ['detonation', 'crepitement', 'rate'];
  const NIVEAU_ECH = { detonation: .42, crepitement: .24, rate: .3 };   // à pleine force, voiture tout près
  const ECH_VOIX = 6, ECH_PAR_IMAGE = 6, ECH_LATENCE = .035;

  // Emote Troll : le même événement du jeu porte le geste et ce timbre. Trois tampons courts,
  // synthétisés une fois avant la course ; aucun fichier, oscillateur permanent ni minuteur ajouté.
  // La brève sonnerie de mariage est l'exception demandée à la musique réservée au titre.
  const KLAXONS = Object.freeze(['classique', 'ancien', 'mariage']);
  const DUREES_KLAXON = Object.freeze({ classique: .42, ancien: .56, mariage: .96 });
  // Quatre pilotes humains simultanés, plus une IA (cadence automatique > durée maximale).
  const KLAXON_VOIX = 5, NIVEAU_KLAXON = .32;
  function normaliserKlaxon(type) {
    return KLAXONS.includes(type) ? type : Number.isInteger(type) && type >= 0 && type < KLAXONS.length ? KLAXONS[type] : 'classique';
  }
  function synthKlaxons(sr = 48000) {
    if (!Number.isInteger(sr) || sr < 8000 || sr > 192000) throw new Error('Fréquence audio invalide');
    const resultat = {}, TAU = Math.PI * 2;
    const enveloppe = (t, d, attaque, fin) => {
      if (t <= 0 || t >= d) return 0;
      const x = Math.min(1, t / attaque, (d - t) / fin);
      return .5 - .5 * Math.cos(Math.PI * x);
    };
    // Une membrane excite le pavillon : les harmoniques paires et la zone médium portent
    // le mordant d'un avertisseur. Les anciens sinus à trois partiels sonnaient comme un bip.
    // Synthèse originale, sans enregistrement ; les partiels au-delà de la bande audio sont retirés.
    const trompe = [.62, .95, .72, .44, .28, .18, .12, .075, .05, .03, .018, .01];
    const mecanique = [1, .82, .76, .54, .39, .28, .20, .14, .09, .055, .03, .018];
    function ajouterPavillon(d, debut, longueur, frequence, niveau, graine, ancien = false) {
      const spectre = ancien ? mecanique : trompe, fMax = ancien ? 340 : frequence * 1.002;
      const partiels = Math.min(spectre.length, Math.floor(sr * .45 / fMax));
      const a = 1 - Math.exp(-TAU * Math.min(4200, sr * .3) / sr), b = 1 - Math.exp(-TAU * 650 / sr);
      let phase = 0, souffle = 0, grave = 0, hasard = graine >>> 0;
      const premier = Math.ceil(debut * sr), dernier = Math.min(d.length, Math.ceil((debut + longueur) * sr));
      for (let i = premier; i < dernier; i++) {
        const t = i / sr - debut;
        hasard = (Math.imul(hasard, 1664525) + 1013904223) >>> 0;
        souffle += a * (hasard / 2147483648 - 1 - souffle);
        grave += b * (souffle - grave);
        // Brève mise en pression ; le modèle ancien garde sa montée et sa retombée mécaniques.
        const f = ancien ? 225 + 110 * (1 - Math.exp(-t / .025)) * Math.exp(-t / .3)
          : frequence * (1 - .012 * Math.exp(-t / .008));
        phase += TAU * f * (1 + .001 * grave) / sr;
        if (phase >= TAU) phase -= TAU;
        const s = Math.sin(phase), c = Math.cos(phase);
        let sn = s, cn = c, onde = 0;
        for (let h = 0; h < partiels; h++) {
          onde += spectre[h] * sn;
          const suivant = sn * c + cn * s; cn = cn * c - sn * s; sn = suivant;
        }
        // Faible souffle filtré et contact de départ : matière sonore, sans bruit blanc dominant.
        const contact = (.025 + .14 * Math.exp(-t / .008)) * (souffle - grave);
        const pression = 1 + .018 * grave;
        d[i] += niveau * (onde * pression + contact) * enveloppe(t, longueur, ancien ? .018 : .006, ancien ? .055 : .022);
      }
    }
    // Motif original de quatre appels, sans accompagnement ni boucle ; moins d'une seconde en tout.
    const mariage = [[0, .115, 392], [.16, .115, 493.88], [.32, .19, 587.33], [.56, .36, 783.99]];
    for (const type of KLAXONS) {
      const duree = DUREES_KLAXON[type], d = new Float32Array(Math.ceil(duree * sr));
      if (type === 'classique') {
        // Paire grave/aiguë 400/500 Hz, accord fixe d'avertisseur à deux trompes.
        // Quelques millisecondes séparent leurs attaques, sans succession de notes.
        ajouterPavillon(d, 0, duree, 400, .55, 0x40c11);
        ajouterPavillon(d, .006, duree - .006, 500, .45, 0x50c11);
      } else if (type === 'ancien') ajouterPavillon(d, 0, duree, 0, 1, 0xa009a, true);
      else for (let k = 0; k < mariage.length; k++) {
        const [debut, longueur, f] = mariage[k];
        ajouterPavillon(d, debut, longueur, f, 1, 0x6a71a9e + k);
      }
      let pic = 0;
      for (let i = 0; i < d.length; i++) pic = Math.max(pic, Math.abs(d[i]));
      if (pic) for (let i = 0; i < d.length; i++) d[i] *= .85 / pic;
      d[0] = d[d.length - 1] = 0;
      resultat[type] = d;
    }
    return resultat;
  }

  // Trois références dans un tampon réutilisé : pas de copie, tri global ni objet temporaire par image.
  // Les ids départagent les distances égales, indépendamment de l'ordre de parcours des voitures.
  function selectionnerRivaux(rivaux, sortie, joueur = -1, joueur2 = -1, limite = MAX_RIVAUX) {
    sortie.length = 0;
    if (!rivaux) return sortie;
    for (let i = 0; i < rivaux.length; i++) {
      const r = rivaux[i];
      if (!r || r.id === joueur || r.id === joueur2 || !Number.isFinite(r.id) || r.id < 0 || !Number.isFinite(r.distance) || r.distance < 0) continue;
      let place = 0, doublon = false;
      for (let k = 0; k < sortie.length; k++) if (sortie[k].id === r.id) { doublon = true; break; }
      if (doublon) continue;
      while (place < sortie.length && (sortie[place].distance < r.distance || (sortie[place].distance === r.distance && sortie[place].id < r.id))) place++;
      if (place >= limite) continue;
      const n = Math.min(limite - 1, sortie.length);
      for (let k = n; k > place; k--) sortie[k] = sortie[k - 1];
      sortie[place] = r;
    }
    return sortie;
  }

  function courbeTanh(k) {
    const n = 2048, c = new Float32Array(n), kh = Math.tanh(k);
    for (let i = 0; i < n; i++) c[i] = Math.tanh((i / (n - 1) * 2 - 1) * k) / kh;
    return c;
  }

  // ---------------------------------------------------------------- thème de l'écran titre
  // Seule musique du jeu (David, 12/11/2026 : « pas de musique sauf à l'écran titre »). Thème original en la mineur,
  // 126 battements par minute, seize mesures en boucle : basse en octaves, arpège en écho, batterie de bruit, nappe,
  // et mélodie sur les huit dernières mesures. Accords : racine MIDI et intervalles, une mesure chacun.
  const THEME = {
    tempo: 126,
    accords: [[33, 0, 3, 7], [33, 0, 3, 7], [29, 0, 4, 7], [29, 0, 4, 7], [36, 0, 4, 7], [36, 0, 4, 7], [31, 0, 4, 7], [31, 0, 4, 7]],
    // [note MIDI (0 : silence), durée en doubles croches] ; seize doubles croches par mesure, huit mesures
    melodie: [[76, 4], [74, 2], [72, 2], [74, 4], [76, 4], [69, 8], [0, 4], [72, 2], [74, 2], [77, 4], [76, 2], [74, 2], [72, 4], [69, 4],
      [72, 6], [74, 2], [72, 4], [0, 4], [79, 4], [76, 2], [74, 2], [76, 4], [79, 4], [76, 8], [0, 4], [74, 2], [76, 2],
      [74, 4], [71, 2], [67, 2], [71, 4], [74, 4], [76, 12], [0, 4]],
    basse: [0, 0, 12, 0, 0, 12, 7, 12],          // décalage de la basse à chaque croche
    arpege: [0, 1, 2, 3, 2, 1, 2, 3]              // degré de l'accord (3 : octave) à chaque double croche
  };
  const MELODIE_PAS = (() => { const t = new Array(128).fill(null); let k = 0; for (const [n, d] of THEME.melodie) { if (n) t[k] = [n, d]; k += d; } return t; })();
  // Radio de la Route sans fin. Notes et rythmes originaux en doubles croches.
  const RADIOS = Object.freeze([
    { nom: 'Traversée de nuit', tempo: 108, timbre: 'triangle', racines: [38, 34, 41, 36],
      basse: [0, 0, 7, 12, 0, 7, 12, 7], grosse: [0, 7, 10], motif: [0, null, 3, 7, null, 10, 7, 3] },
    { nom: 'Ligne de crête', tempo: 126, timbre: 'sawtooth', racines: [33, 36, 38, 31],
      basse: [0, 12, 0, 7, 0, 12, 7, 10], grosse: [0, 4, 8, 12], motif: [7, 12, null, 10, 7, 3, null, 5] },
    { nom: 'Les feux du port', tempo: 96, timbre: 'sine', racines: [40, 38, 36, 35],
      basse: [0, 7, 12, 7, 0, 3, 5, 7], grosse: [0, 6, 9], motif: [12, null, 7, null, 3, 5, 7, null] }
  ]);
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  // Genres attribués aux acteurs par le décor. Un autre solide, le terrain ou une voiture
  // conservent leur choc ordinaire ; ils n'alimentent pas le raclement de bord de piste.
  function matiereRaclement(genre) {
    switch (genre) {
      case 'glissiere': case 'poteau-glissiere': return 'metal';
      case 'muret': case 'parapet': case 'mur-tunnel': case 'mur-galerie': return 'mur';
      default: return '';
    }
  }
  function creerRaclement(ecoute = 0) {
    return { ecoute, acteur: null, debut: 0, dernier: -Infinity, duree: 0, matiere: '', paroi: '', nx: 0, nz: 0, vitesse: 0, coupJoue: false };
  }
  // Lecture des points natifs du dernier pas. La vitesse tangentielle du centre de la voiture est mesurée
  // dans le plan horizontal de la paroi. Aucun rayon, impulsion ou écriture dans la simulation.
  function suivreRaclement(r, ph, temps) {
    r.matiere = ''; r.vitesse = 0; r.duree = 0;
    function reinitialiserEpisode() {
      r.dernier = -Infinity;
      r.paroi = '';
      r.debut = 0;
    }
    if (r.acteur !== ph) {
      r.acteur = ph;
      reinitialiserEpisode();
    }
    if (!ph || ph.distant || ph.v.fini || ph.v.abandon || ph.e.recuperation ||
        !ph.course.co._obstacleMemo?.[ph.v.id]?.size) {
      reinitialiserEpisode();
      return;
    }
    const contacts = ph.world.contacts, solides = ph.course.solids.acteurs;
    let nx = 0, nz = 0;
    for (let i = 0; i < contacts.count; i++) {
      const c = contacts.points[i], autre = c.a === ph.id ? c.b : c.b === ph.id ? c.a : 0;
      if (!autre || Math.abs(c.ny) > .65) continue;
      if (c.separation > .002 && !c.ix && !c.iy && !c.iz) continue; // point prédictif encore séparé
      const matiere = matiereRaclement(solides.get(autre)?.genre);
      if (!matiere) continue;
      const norme = Math.hypot(c.nx, c.nz);
      const vitesse = Math.abs(ph.velocity[0] * c.nz - ph.velocity[2] * c.nx) / norme;
      if (!r.matiere || vitesse > r.vitesse) { r.matiere = matiere; r.vitesse = vitesse; nx = c.nx / norme; nz = c.nz / norme; }
    }
    if (!r.matiere) {
      reinitialiserEpisode();
      return;
    }
    // Un joint franchi sans perte de contact peut prolonger le même épisode.
    if (temps - r.dernier > .05 || temps < r.dernier || r.paroi !== r.matiere || Math.abs(nx * r.nx + nz * r.nz) < .75) {
      r.debut = temps; r.coupJoue = false;
    }
    r.paroi = r.matiere; r.nx = nx; r.nz = nz; r.dernier = temps; r.duree = temps - r.debut;
  }

  function creer() {
    let ctx = null, pret = false, enPause = false, coupFin = 0;
    let musiqueOn = false, pisteRadio = null, minuteur = null, pas = 0, prochain = 0, busMus = null, echo = null;
    const vols = { general: 1, moteur: 1, effets: 1 };
    let maitre = null, busMot = null, busEff = null, bruit = null, m = null, m2 = null, vib = null, herbe = null, fouleNoeud = null, pluieNoeud = null;
    let deuxJoueurs = false, joueur2LibereA = 0, limiteRivaux = MAX_RIVAUX;
    const voix = [], proches = [], vents = [], pneus = [], raclements = [];
    let grain = null;
    // échappement : voix préparées, tampons, lecture de la file de src/echappement.js
    const voixEch = [], tamponsEch = {};
    let echFile = null, echLu = 0, echVu = -1, echJoues = 0, echIgnores = 0;
    const voixKlaxon = [], tamponsKlaxon = {};
    let klaxonsJoues = 0, klaxonsIgnores = 0;

    // rampe linéaire courte vers une valeur exacte (un 0 coupe vraiment)
    function rampe(p, v, t, d) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + d); }
    function vise(p, v, t, tc) { p.setTargetAtTime(v, t, tc); }
    function bruitEnBoucle() { const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true; return s; }
    function filtre(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
    function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
    function osc(type, f, detune) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune || 0; return o; }

    // Onde d'un cycle moteur (voir spectreMoteur), phases tirées une fois pour toutes : pas de pointe trop aiguë.
    const ondes = {};
    function ondeMoteur() {
      if (ondes[12]) return ondes[12];
      const a = spectreMoteur(64), re = new Float32Array(a.length), im = new Float32Array(a.length);
      let x = 0x2545F491;
      for (let k = 1; k < a.length; k++) { x = Math.imul(x ^ x >>> 15, 0x2C1B3C6D) >>> 0; const ph = x / 4294967296 * 2 * Math.PI; re[k] = a[k] * Math.cos(ph); im[k] = a[k] * Math.sin(ph); }
      return (ondes[12] = ctx.createPeriodicWave(re, im));
    }
    // change l'onde des oscillateurs d'une voix quand son moteur change de nombre de cylindres
    function accorder(v, oscillateurs) {
      const c = 12;
      if (v.cylindres === c) return;
      for (const o of oscillateurs) o.setPeriodicWave(ondeMoteur());
      v.cylindres = c;
    }
    function crete(f, gainDb, q) { const b = filtre('peaking', f, q); b.gain.value = gainDb; return b; }

    // Moteur du joueur (David, 16/11 : « gros point, là on dirait un moustique ») : un douze-cylindres à plat de 1980.
    // Deux bancs (onde d'un cycle complet, fondamentale = régime/120) légèrement désaccordés qui battent, vibrato
    // lent ; grondement du vilebrequin au ralenti ; saturation qui suit la charge ; résonances FIXES d'échappement et
    // d'admission (les harmoniques les traversent quand le régime monte) ; râpe de combustion : bruit modulé à la
    // fréquence d'allumage. Vue cockpit : plus d'admission et de râpe ; dehors : plus d'échappement.
    function moteur() {
      const t = ctx.currentTime, w = ondeMoteur();
      const oA = ctx.createOscillator(), oB = ctx.createOscillator();
      oA.setPeriodicWave(w); oB.setPeriodicWave(w); oA.frequency.value = oB.frequency.value = 33; oB.detune.value = 9;
      const vib = osc('sine', 5.7), vibG = gain(5), vib2 = osc('sine', .83), vib2G = gain(7);
      vib.connect(vibG); vib2.connect(vib2G);
      for (const o of [oA, oB]) { vibG.connect(o.detune); vib2G.connect(o.detune); }
      const gA = gain(.55), gB = gain(.45), oSub = osc('sine', 67), gSub = gain(.2);
      const attaque = gain(1.2);
      oA.connect(gA).connect(attaque); oB.connect(gB).connect(attaque); oSub.connect(gSub).connect(attaque);
      const sat = ctx.createWaveShaper(); sat.curve = courbeTanh(2.2); sat.oversample = '2x';
      const ph = filtre('highpass', 32, .7), echap = crete(210, 8, .9), basse = crete(520, 3, 1.2), adm = crete(1400, 2, 2);
      const doux = filtre('highshelf', 4200, .7); doux.gain.value = -4;
      const pb = filtre('lowpass', 3000, .7), sortie = gain(0), pan = ctx.createStereoPanner();
      pan.pan.value = 0; pan.connect(busMot);
      // râpe : bruit en bande large, porte ouverte et fermée à chaque allumage
      const ns = bruitEnBoucle(), rapeF = filtre('bandpass', 2600, .9), rape = gain(0), am = osc('square', 400), amG = gain(.5);
      am.connect(amG).connect(rape.gain);
      ns.connect(rapeF).connect(rape).connect(pb);
      attaque.connect(sat).connect(ph).connect(echap).connect(basse).connect(adm).connect(doux).connect(pb).connect(sortie).connect(pan);
      // tunnel : le moteur revient des murs (deux échos courts qui se nourrissent, assourdis)
      const echo = ctx.createDelay(.2), echo2 = ctx.createDelay(.2), retour = gain(.38), sourd = filtre('lowpass', 2600, .7), echoG = gain(0);
      echo.delayTime.value = .043; echo2.delayTime.value = .071;
      sortie.connect(echo); sortie.connect(echo2); echo.connect(sourd); echo2.connect(sourd); sourd.connect(retour); retour.connect(echo);
      sourd.connect(echoG).connect(pan);
      for (const o of [oA, oB, vib, vib2, oSub, ns, am]) o.start(t);
      return { oA, oB, oSub, gSub, am, attaque, echap, adm, pb, rape, sortie, echoG, pan, cylindres: 12 };
    }

    // Voix d'un rival : la même onde de cycle, filtrée plus fermée, panoramique.
    function voixRival() {
      const t = ctx.currentTime, o1 = ctx.createOscillator();
      o1.setPeriodicWave(ondeMoteur()); o1.frequency.value = 50;
      const g1 = gain(.9), pb = filtre('lowpass', 1600, .8), corps = crete(170, 5, 1.1), pan = ctx.createStereoPanner(), sortie = gain(0);
      o1.connect(g1).connect(corps).connect(pb).connect(pan).connect(sortie).connect(busMot);
      o1.start(t);
      return { o1, pb, pan, sortie, id: -1, idSortant: -1, libereA: 0, cylindres: 12 };
    }

    // Air au casque : deux bandes de bruit, sans note ni impulsion déclenchée. Le souffle aigu se ferme dans
    // le sillage tandis que le grondement turbulent monte. Les deux auditeurs sont prêts avant la course ;
    // leurs boucles décalées évitent de doubler un même bruit au centre en écran partagé.
    function vent(numero) {
      const s = bruitEnBoucle(), ph = filtre('highpass', 110, .7), pb = filtre('lowpass', 2500, .7);
      const grave = filtre('lowpass', 420, .7), aiguG = gain(0), graveG = gain(0), pan = ctx.createStereoPanner();
      s.connect(ph); ph.connect(pb).connect(aiguG).connect(pan); ph.connect(grave).connect(graveG).connect(pan);
      pan.connect(busEff); s.start(ctx.currentTime, numero ? .73 : .13);
      return { pb, aiguG, graveG, pan };
    }

    // Deux bandes par pilote, sur le panoramique d’effets de sa vue. En duo les boucles sont décalées.
    function bruitPneus(numero) {
      const s = bruitEnBoucle(), lateral = filtre('bandpass', 350, 1.4), longitudinal = filtre('bandpass', 760, 4);
      const gl = gain(0), gx = gain(0), pan = vents[numero].pan;
      const eau = filtre('bandpass', 2400, .62), ge = gain(0);
      s.connect(lateral).connect(gl).connect(pan); s.connect(longitudinal).connect(gx).connect(pan);
      s.connect(eau).connect(ge).connect(pan);
      s.start(ctx.currentTime, numero ? .83 : 0);
      return { lateral, longitudinal, gl, gx, eau, ge, actif: false, mouille: false };
    }

    function eteindrePneus(p, t) {
      if (!p.actif) return;
      vise(p.gl.gain, 0, t, .03); vise(p.gx.gain, 0, t, .03);
      p.actif = false;
    }

    // L'eau chassée par le pneu s'entend aussi en ligne droite, sur la boucle déjà utilisée par ce pilote.
    function reglerRoulementMouille(p, j, t, silence, poids) {
      const eau = !silence && Number.isFinite(j?.eauRoulement) ? clamp(j.eauRoulement, 0, 1) : 0;
      const vitesse = eau && Number.isFinite(j.v) ? clamp((Math.abs(j.v) - .5) / 58, 0, 1) : 0;
      const micro = j?.muet ? clamp(+j.microRoulement || 0, 0, 1) : 1;
      if (!(vitesse * micro > 0)) {
        if (p.mouille) rampe(p.ge.gain, 0, t, .035);
        p.mouille = false; return;
      }
      const cockpit = j.vue === 'cockpit';
      vise(p.eau.frequency, (cockpit ? 850 : 1300) + (cockpit ? 1800 : 2900) * vitesse, t, .09);
      vise(p.ge.gain, .34 * eau * vitesse * poids * micro * (cockpit ? .78 : 1), t, .065);
      p.mouille = true;
    }

    function reglerPneus(p, j, t, silence, poids) {
      reglerRoulementMouille(p, j, t, silence, poids);
      if (silence || !j || j.muet || j.contactPneus === false || j.surface === 'herbe') return eteindrePneus(p, t);
      const vitesse = clamp((Math.abs(+j.v || 0) - 1) / 8, 0, 1);
      // Les angles sont ceux des essieux rapportés à leur pic. L’ancienne entrée glisse reste utilisable.
      const glisse = clamp(+j.glisse || 0, 0, 1);
      const angle = Number.isFinite(j.deriveRelative) ? j.deriveRelative : glisse ? .8 + .8 * glisse : 0;
      const limite = clamp((angle - .65) / .35, 0, 1), derive = clamp((angle - 1) / .65, 0, 1);
      const patinage = clamp(+j.patinage || 0, 0, 1), blocage = vitesse * clamp(+j.blocage || 0, 0, 1);
      const lateral = vitesse * (.085 * limite + .43 * derive), longitudinal = Math.max(.41 * patinage, .39 * blocage);
      if (!lateral && !longitudinal) return eteindrePneus(p, t);
      p.actif = true;
      // Frottement doux à l’approche du pic, sifflement médium en travers, râpe grave des roues motrices
      // et crissement aigu des roues bloquées. Les efforts longitudinal et latéral peuvent coexister.
      if (lateral) {
        vise(p.lateral.frequency, 330 + 110 * limite + 1190 * derive, t, .045);
        vise(p.lateral.Q, 1.4 + 3.4 * derive, t, .045);
      }
      if (longitudinal) {
        const frein = blocage / (blocage + patinage);
        vise(p.longitudinal.frequency, lerp(650 + 200 * patinage, 2700 + 500 * blocage, frein), t, .035);
      }
      vise(p.gl.gain, poids * lateral, t, .03); vise(p.gx.gain, poids * longitudinal, t, .03);
    }

    function voixRaclement(numero) {
      const sr = ctx.sampleRate, n = Math.round(sr * .7);
      if (!grain) {
        grain = ctx.createBuffer(1, n, sr);
        const pcm = grain.getChannelData(0), blanc = bruit.getChannelData(0), chute = Math.exp(-1 / (sr * .0028));
        let reste = 0, attaque = 0;
        for (let i = 0; i < n; i++) {
          if (--reste <= 0) { reste = Math.round(sr * (.009 + .005 * blanc[n + i])); attaque = .65 + .35 * blanc[n - i]; }
          pcm[i] = blanc[i] * (.11 + attaque) * Math.min(1, i / (sr * .003), (n - 1 - i) / (sr * .003));
          attaque *= chute;
        }
      }
      const s = ctx.createBufferSource(), filtreMur = filtre('lowpass', 900, .75), g = gain(0);
      s.buffer = grain; s.loop = true; s.connect(filtreMur).connect(g).connect(vents[numero].pan);
      s.start(ctx.currentTime, numero ? .31 : 0);
      return { s, f: filtreMur, g, actif: false };
    }
    function reglerRaclement(voix, r, poids, t) {
      const allure = r && r.duree >= .05 && r.matiere ? clamp((r.vitesse - 1.5) / 28, 0, 1) : 0;
      if (!allure) {
        if (voix.actif) vise(voix.g.gain, 0, t, .018);
        voix.actif = false; return;
      }
      voix.actif = true;
      const metal = r.matiere === 'metal';
      vise(voix.f.frequency, metal ? 1950 + 1300 * allure : 530 + 420 * allure, t, .035);
      vise(voix.f.Q, metal ? 2.6 : .75, t, .035);
      vise(voix.s.playbackRate, .72 + .65 * allure, t, .045);
      vise(voix.g.gain, poids * allure * (metal ? .26 : .5), t, .035);
    }
    function couperRaclements() {
      if (pret) for (const v of raclements) reglerRaclement(v, null, 0, ctx.currentTime);
    }

    function init() {
      const t = ctx.currentTime;
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12;
      maitre = gain(vols.general * 0.8); maitre.connect(lim).connect(ctx.destination);
      busMot = gain(vols.moteur); busMot.connect(maitre);
      busEff = gain(vols.effets); busEff.connect(maitre);
      const n = Math.floor(ctx.sampleRate * 2);
      bruit = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = bruit.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      m = moteur();
      // Une réserve permet de faire entrer les nouveaux rivaux pendant le fondu des sortants.
      for (let i = 0; i < 2 * MAX_RIVAUX; i++) voix.push(voixRival());
      { // vibreur : scie à 34 Hz modulée à 18 Hz (profondeur bornée), puis porte de niveau
        const o = osc('sawtooth', 34), am = gain(0.5), lfo = osc('sine', 18), lfoG = gain(0.5), g = gain(0);
        lfo.connect(lfoG).connect(am.gain); o.connect(am).connect(g).connect(busEff); o.start(t); lfo.start(t);
        vib = { g };
      }
      { // herbe : bruit sourd
        const s = bruitEnBoucle(), pb = filtre('lowpass', 400, 0.7), g = gain(0);
        s.connect(pb).connect(g).connect(busEff); s.start(t);
        herbe = { g };
      }
      { // pluie (100 % procédurale) : un crépitement aigu, un souffle médium et un grondement grave de bruit filtré, que
        // la force de la pluie dose ; deux départs différents dans le même bruit pour qu'ils ne se répondent pas
        const sA = bruitEnBoucle(), hp = filtre('bandpass', 4600, 0.35), gA = gain(0); // pas de passe-haut : c'est la signature des souffles
        const sM = bruitEnBoucle(), bp = filtre('bandpass', 1300, 0.45), gM = gain(0);
        const sG = bruitEnBoucle(), pb = filtre('lowpass', 420, 0.7), gG = gain(0);
        const master = gain(0), etouffe = filtre('lowpass', 20000, 0.5);
        sA.connect(hp).connect(gA).connect(master); sM.connect(bp).connect(gM).connect(master); sG.connect(pb).connect(gG).connect(master);
        master.connect(etouffe).connect(busEff);
        sA.start(t, .41); sM.start(t, 1.07); sG.start(t, .77);
        pluieNoeud = { master, gA, gM, gG, etouffe };
      }
      { // foule / clameurs public au passage devant les tribunes (100 % procédural)
        let seed = 0xB17E5A1C;
        const rnd = () => {
          seed = (seed + 0x6D2B79F5) | 0;
          let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
          return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
        };
        const sr = ctx.sampleRate, len = Math.floor(sr * 3);
        const bufF = ctx.createBuffer(1, len, sr), ch = bufF.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = rnd() * 2 - 1;
          b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759;
          b2 = .96900 * b2 + w * .1538520; b3 = .86650 * b3 + w * .3104856;
          b4 = .55000 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .0168980;
          ch[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .12;
          b6 = w * .115926;
        }
        const s = ctx.createBufferSource(); s.buffer = bufF; s.loop = true;
        const fG = filtre('bandpass', 680, 2.6), fA = filtre('bandpass', 1520, 3.4), fHP = filtre('highpass', 3100, .7);
        const lfo = osc('sine', .42), lfoG = gain(55); lfo.connect(lfoG).connect(fG.frequency);
        const lfoC = osc('sine', 8.5), lfoCG = gain(750); lfoC.connect(lfoCG).connect(fHP.frequency);
        const gG = gain(.42), gA = gain(.24), gHP = gain(.14), master = gain(0);
        s.connect(fG).connect(gG).connect(master);
        s.connect(fA).connect(gA).connect(master);
        s.connect(fHP).connect(gHP).connect(master);
        master.connect(busEff);
        s.start(t); lfo.start(t); lfoC.start(t);
        fouleNoeud = { master, gA, gHP };
      }
      vents.push(vent(0), vent(1));
      pneus.push(bruitPneus(0)); raclements.push(voixRaclement(0));
      { // échappement : tampons et voix préparés ici, avant le départ (rien n'est construit en course)
        const sr = ctx.sampleRate, synth = synthEchappement(sr);
        for (const genre of GENRES_ECH) tamponsEch[genre] = synth[genre].map(d => {
          const b = ctx.createBuffer(1, d.length, sr);
          b.getChannelData(0).set(d);
          return { buffer: b, duree: d.length / sr };
        });
        // sur le bus moteur : le curseur « moteur » les règle et le thème du titre les couvre comme les moteurs
        for (let i = 0; i < ECH_VOIX; i++) {
          const pb = filtre('lowpass', 8000, .7), g = gain(0), pan = ctx.createStereoPanner();
          pb.connect(g).connect(pan).connect(busMot);
          voixEch.push({ pb, g, pan, source: null, finA: 0, niveau: 0, duree: 1 });
        }
      }
      {
        const sr = ctx.sampleRate, synth = synthKlaxons(sr);
        for (const type of KLAXONS) {
          const d = synth[type], b = ctx.createBuffer(1, d.length, sr);
          b.getChannelData(0).set(d); tamponsKlaxon[type] = { buffer: b, duree: d.length / sr };
        }
        for (let i = 0; i < KLAXON_VOIX; i++) {
          const g = gain(0), pan = ctx.createStereoPanner();
          g.connect(pan).connect(busEff); voixKlaxon.push({ g, pan, source: null, finA: 0 });
        }
      }
    }

    function demarrer() {
      if (pret) { if (ctx.state === 'suspended') { viderKlaxons(); ctx.resume(); } return; }
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      try {
        ctx = new AC(); if (ctx.state === 'suspended') ctx.resume(); init(); pret = true;
        ctx.onstatechange = () => { if (ctx && ctx.state !== 'running') viderKlaxons(); };
      }
      catch (e) { ctx = null; pret = false; }
    }

    function regler(o) {
      if (!o) return;
      for (const k of ['general', 'moteur', 'effets']) if (o[k] != null) vols[k] = clamp(+o[k] || 0, 0, 1);
      if (!pret) return;
      const t = ctx.currentTime;
      rampe(maitre.gain, vols.general * 0.8, t, 0.05); rampe(busMot.gain, vols.moteur * (musiqueOn && !pisteRadio ? SOUS_MUSIQUE : 1), t, 0.05); rampe(busEff.gain, vols.effets, t, 0.05);
    }

    function reglerMoteur(moteur, j, t, silence, poids, pan) {
      const tc = .015;
      const muet = silence || !!j.muet; // vue extérieure : la voiture du joueur passe par une voix de rival
      accorder(moteur, [moteur.oA, moteur.oB]);
      const V = voixDe();
      const gaz = clamp(+j.gaz || 0, 0, 1), regime = Math.max(0, +j.regime || 0), fc = frequenceCycle(regime), r = clamp(regime / V.regimeHaut, 0, 1);
      const bord = j.vue !== 'poursuite';
      vise(moteur.oA.frequency, fc, t, tc); vise(moteur.oB.frequency, fc, t, tc); vise(moteur.oSub.frequency, 2 * fc, t, tc); vise(moteur.am.frequency, V.allumages * fc, t, tc);
      vise(moteur.gSub.gain, .07 + .26 * (1 - r), t, .05);
      vise(moteur.attaque.gain, lerp(1.0, 2.9, gaz) * (.8 + .4 * r) + (j.turbo ? .4 : 0), t, .03);
      vise(moteur.pb.frequency, clamp(1300 + 3400 * gaz + V.ouverture * regime, 900, 8500) * (bord ? .92 : 1), t, tc);
      vise(moteur.rape.gain, (.02 + .12 * gaz + (j.turbo ? .04 : 0)) * (.35 + .65 * r) * (bord ? 1.25 : .8) * V.rape, t, .03);
      vise(moteur.echap.gain, bord ? 6.5 : 9, t, .1); vise(moteur.adm.gain, bord ? 3.5 : 1, t, .1);
      vise(moteur.echoG.gain, j.tunnel && !muet ? .55 : 0, t, .12);
      vise(moteur.pan.pan, pan, t, .08);
      // le gain de sortie est réduit car la saturation remonte le niveau
      const vol = muet ? 0 : lerp(0.5, 0.9, gaz) * 0.34 * poids;
      if (moteur !== m || t >= coupFin) vise(moteur.sortie.gain, vol, t, muet ? 0.03 : tc);
    }

    function reglerVent(vent, j, t, silence, poids, pan) {
      const present = !!j, proche = present && (j.vue === 'cockpit' || j.vue === 'poursuite');
      const actif = !silence && present && (j.ventActif == null ? proche : !!j.ventActif);
      const vitesse = present && Number.isFinite(+j.v) ? Math.abs(+j.v) : 0;
      const air = clamp((vitesse - 8) / 80, 0, 1);
      const aspiration = present && Number.isFinite(+j.aspiration) ? clamp(+j.aspiration, 0, 1) : 0;
      const niveau = actif ? air * air * poids * (j.vue === 'poursuite' ? .7 : 1) : 0;
      // Aucune mémoire d'événement : une coupe de démo ou un changement d'auditeur ne rejoue rien. La
      // progression est celle de la vraie aspiration, lissée par AudioParam, indépendamment du nombre d'images.
      vise(vent.pb.frequency, lerp(2500 + 2000 * air, 900 + 900 * air, aspiration), t, .14);
      vise(vent.aiguG.gain, niveau * .20 * (1 - .58 * aspiration), t, actif ? .12 : .03);
      vise(vent.graveG.gain, niveau * (.04 + .26 * aspiration), t, actif ? .16 : .03);
      vise(vent.pan.pan, pan, t, .08);
    }

    // etat = { pause, joueur: { id, regime, gaz, rapport, v, glisse, deriveRelative, patinage, blocage, contactPneus, surface, eauRoulement, microRoulement, turbo, vue, muet, aspiration, ventActif },
    //          joueur2: même structure ou null, rivaux: [{ id, distance, angle, regime, gaz, vRel }] }
    // En duo les distances des rivaux viennent de la caméra humaine la plus proche (adaptateur du jeu).
    function mettreAJour(etat) {
      if (!pret || !etat) return;
      const t = ctx.currentTime, tc = .015, j = etat.joueur || {}, j2 = etat.joueur2 || null;
      const silence = enPause || !!etat.pause, muet = silence || !!j.muet;
      // Le second graphe est créé une seule fois, après le premier geste audio et seulement si J2 existe. Les
      // séances suivantes réutilisent ce graphe ; sa distance à J1 ne peut jamais le sortir du budget.
      if (j2 && !m2) { m2 = moteur(); pneus.push(bruitPneus(1)); raclements.push(voixRaclement(1)); }
      if (!j2 && deuxJoueurs) { vise(m2.sortie.gain, 0, t, .03); vise(m2.echoG.gain, 0, t, .03); joueur2LibereA = t + .12; }
      deuxJoueurs = !!j2;
      reglerMoteur(m, j, t, silence, j2 ? Math.SQRT1_2 : 1, j2 ? -.24 : 0);
      if (j2) reglerMoteur(m2, j2, t, silence, Math.SQRT1_2, .24);
      reglerVent(vents[0], j, t, silence, j2 ? Math.SQRT1_2 : 1, j2 ? -.24 : 0);
      reglerVent(vents[1], j2, t, silence, Math.SQRT1_2, .24);

      // Depuis le bord de piste, toutes les voitures qui passent devant le
      // micro peuvent se faire entendre. En course, garder le budget habituel.
      limiteRivaux = etat.micro ? 12 : MAX_RIVAUX;
      selectionnerRivaux(etat.rivaux, proches, j.muet ? -1 : j.id, j2 && !j2.muet ? j2.id : -1, limiteRivaux);
      while (voix.length < proches.length) voix.push(voixRival());
      for (const vx of voix) if (vx.id >= 0) {
        let garde = false;
        for (let i = 0; i < proches.length; i++) if (proches[i].id === vx.id) { garde = true; break; }
        if (!garde) {
          vx.idSortant = vx.id;
          vx.id = -1;
          vx.libereA = t + 0.1;
          // Huit constantes de temps laissent un résidu négligeable avant le zéro exact.
          vise(vx.sortie.gain, 0, t, 0.1 / 8);
          vx.sortie.gain.setValueAtTime(0, vx.libereA);
        }
      }
      for (const r of proches) {
        let vx = voix.find(v => v.id === r.id);
        if (!vx) {
          vx = voix.find(v => v.id < 0 && v.idSortant === r.id && v.libereA > t);
          if (vx) vx.sortie.gain.cancelScheduledValues(t);
        }
        const nouvelleVoix = !vx;
        if (nouvelleVoix) {
          vx = voix.find(v => v.id < 0 && v.libereA <= t);
          if (!vx) continue;
        }
        vx.id = r.id;
        vx.idSortant = -1;
        vx.libereA = 0;
        accorder(vx, [vx.o1]);
        const regime = +r.regime || 0;
        const frequence = frequenceCycle(regime) * doppler(+r.vRel || 0);
        const filtre = coupure(clamp(+r.gaz || 0, 0, 1), regime * voixDe().coupure) * 0.75;
        const pan = panoramique(+r.angle || 0);
        const niveau = silence ? 0 : gainDistance(r.distance) * 0.5 * 0.42;
        if (nouvelleVoix) {
          vx.o1.frequency.cancelScheduledValues(t);
          vx.pb.frequency.cancelScheduledValues(t);
          vx.pan.pan.cancelScheduledValues(t);
          vx.o1.frequency.setValueAtTime(frequence, t);
          vx.pb.frequency.setValueAtTime(filtre, t);
          vx.pan.pan.setValueAtTime(pan, t);
        } else {
          vise(vx.o1.frequency, frequence, t, tc);
          vise(vx.pb.frequency, filtre, t, tc);
          vise(vx.pan.pan, pan, t, 0.05);
        }
        vise(vx.sortie.gain, niveau, t, 0.1 / 3);
      }

      reglerRaclement(raclements[0], !muet && j.raclement, j2 ? Math.SQRT1_2 : 1, t);
      if (raclements[1]) reglerRaclement(raclements[1], !silence && j2 && !j2.muet && j2.raclement, Math.SQRT1_2, t);
      reglerPneus(pneus[0], j, t, silence, j2 ? Math.SQRT1_2 : 1);
      if (pneus[1]) reglerPneus(pneus[1], j2, t, silence, Math.SQRT1_2);
      vise(vib.g.gain, !muet && j.surface === 'vibreur' ? 0.22 : 0, t, 0.02);
      vise(herbe.g.gain, !muet && j.surface === 'herbe' ? clamp((+j.v || 0) / 60, 0, 1) * 0.25 : 0, t, 0.03);
    }

    // coupure brève du moteur du joueur (passage de rapport, rupteur)
    function coupureMoteur(t) {
      const p = m.sortie.gain;
      p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + 0.004);
      coupFin = t + 0.04;
    }
    function ponctuelle(source, noeuds, t, duree) {
      source.start(t); source.stop(t + duree + 0.02);
      source.onended = () => { for (const x of [source, ...noeuds]) { try { x.disconnect(); } catch (e) { /* déjà débranché */ } } };
    }
    function detonation(t, force) {
      const s = ctx.createBufferSource(); s.buffer = bruit;
      const pb = filtre('lowpass', 520, 0.8), g = gain(0);
      g.gain.setValueAtTime(0.45 * force, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      s.connect(pb).connect(g).connect(busEff);
      ponctuelle(s, [pb, g], t + Math.random() * 0.01, 0.07);
    }
    function ton(t, freq, duree, amp, type) {
      const o = osc(type || 'sine', freq), g = gain(0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.01, duree / 4));
      g.gain.setValueAtTime(amp, t + duree * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g).connect(busEff);
      ponctuelle(o, [g], t, duree);
    }
    // Clameur des tribunes au drapeau : bruit large qui monte puis s'éteint, sans hauteur.
    function clameur(t) {
      const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true;
      const bp = filtre('bandpass', 900, 0.5), g = gain(0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.45);
      g.gain.setValueAtTime(0.22, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      s.connect(bp).connect(g).connect(busEff);
      ponctuelle(s, [bp, g], t, 2.6);
    }
    function clic(t) {
      const o = osc('square', 1800), g = gain(0);
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.003);
      o.connect(g).connect(busEff);
      ponctuelle(o, [g], t, 0.004);
    }
    function choc(t, force, sortie = busEff) {
      const duree = lerp(0.08, 0.22, force);
      const s = ctx.createBufferSource(); s.buffer = bruit;
      const pb = filtre('lowpass', 900, 0.7), g = gain(0);
      g.gain.setValueAtTime(0.55 * force + 0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
      s.connect(pb).connect(g).connect(sortie);
      ponctuelle(s, [pb, g], t, duree);
      const o = osc('sine', 70), og = gain(0);
      o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(40, t + duree);
      og.gain.setValueAtTime(0.6 * force + 0.05, t); og.gain.exponentialRampToValueAtTime(0.001, t + duree);
      o.connect(og).connect(sortie);
      ponctuelle(o, [og], t, duree);
    }
    // La voiture en feu saute (src/feu-moteur.js) : claquement, puis un grondement de bruit grave qui s'assourdit en
    // 1,8 s, sous une onde à 55 Hz qui tombe à 26 Hz.
    // fort : 1 tout près, moins pour une voiture qui saute plus loin (jeu.js, entendreExplosion)
    function explosion(t, fort = 1) {
      choc(t, fort); detonation(t, fort); detonation(t + 0.04, 0.8 * fort);
      const s = ctx.createBufferSource(); s.buffer = bruit;
      const pb = filtre('lowpass', 1600, 0.9), g = gain(0);
      pb.frequency.setValueAtTime(1600, t); pb.frequency.exponentialRampToValueAtTime(110, t + 1.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.002, 0.95 * fort), t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      s.connect(pb).connect(g).connect(busEff);
      ponctuelle(s, [pb, g], t, 1.85);
      const o = osc('sine', 55), og = gain(0);
      o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.2);
      og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(Math.max(.002, 0.9 * fort), t + 0.02);
      og.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
      o.connect(og).connect(busEff);
      ponctuelle(o, [og], t, 1.35);
    }
    // Tonnerre : proche, un claquement sec puis un roulement ; loin, seulement le roulement, plus grave, plus long et
    // plus sourd. Bruit filtré qui roule en trois bosses, sous une onde grave qui descend.
    function tonnerre(t, distance) {
      const proche = 1 - distance, duree = 3.4 + 2.8 * distance;
      if (proche > .6) { detonation(t, .7 + .3 * proche); choc(t + .02, .5 + .5 * proche); }
      const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true;
      const pb = filtre('lowpass', 300 + 1100 * proche, 0.8), g = gain(0), fort = .32 + .5 * proche;
      pb.frequency.setValueAtTime(300 + 1100 * proche, t); pb.frequency.exponentialRampToValueAtTime(80, t + duree);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fort, t + .04 + .3 * distance);
      g.gain.exponentialRampToValueAtTime(fort * .45, t + duree * .28); g.gain.exponentialRampToValueAtTime(fort * .8, t + duree * .42);
      g.gain.exponentialRampToValueAtTime(fort * .3, t + duree * .62); g.gain.exponentialRampToValueAtTime(fort * .42, t + duree * .72);
      g.gain.exponentialRampToValueAtTime(0.001, t + duree);
      s.connect(pb).connect(g).connect(busEff);
      ponctuelle(s, [pb, g], t, duree);
      const o = osc('sine', 52), og = gain(0);
      o.frequency.setValueAtTime(52, t); o.frequency.exponentialRampToValueAtTime(27, t + duree * .8);
      og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(.35 + .45 * proche, t + .08 + .3 * distance);
      og.gain.exponentialRampToValueAtTime(0.001, t + duree * .85);
      o.connect(og).connect(busEff);
      ponctuelle(o, [og], t, duree * .85);
    }
    // Grand vent et orage (David, 14/12 : « tempête orages éclairs, avec les sons etc ») : boucles et coups synthétisés par
    // src/poste/son-*.js, à 24 kHz. Préparés derrière le voile de chargement ; à défaut, un tampon par image.
    const SONS_CLIMAT = { vent: ['son-vent', { force: 1 }], feuillage: ['son-feuillage', { force: 1 }], sifflement: ['son-sifflement', { force: 1 }], trombe: ['son-pluie-forte', { force: 1 }],
      proche0: ['son-tonnerre-proche', { graine: 3 }], proche1: ['son-tonnerre-proche', { graine: 11 }], loin0: ['son-tonnerre-loin', { graine: 5 }], loin1: ['son-tonnerre-loin', { graine: 19 }] };
    const tamponsClimat = {}, bouclesClimat = {};
    function tamponClimat(nom) {
      if (tamponsClimat[nom] !== undefined) return tamponsClimat[nom];
      const [piece, options] = SONS_CLIMAT[nom], module = B.poste && B.poste[piece];
      let b = null;
      if (module) try {
        const onde = module.creer({ taux: 24000, graine: 7, ...options });
        b = ctx.createBuffer(2, onde.gauche.length, 24000);
        b.getChannelData(0).set(onde.gauche); b.getChannelData(1).set(onde.droite);
      } catch (e) { b = null; }
      return tamponsClimat[nom] = b;
    }
    function preparerClimat() { if (pret) for (const nom in SONS_CLIMAT) tamponClimat(nom); }
    function boucleClimat(nom, niveau, hauteur, coupe, t) {
      let v = bouclesClimat[nom];
      if (!v) {
        if (niveau < .004) return;
        const b = tamponClimat(nom); if (!b) return;
        const s = ctx.createBufferSource(), pb = filtre('lowpass', 18000, .5), g = gain(0);
        s.buffer = b; s.loop = true; s.connect(pb).connect(g).connect(busEff); s.start(t);
        v = bouclesClimat[nom] = { s, pb, g };
      }
      vise(v.g.gain, niveau, t, .22); vise(v.s.playbackRate, hauteur, t, .5); vise(v.pb.frequency, coupe, t, .25);
    }
    // Appelé à chaque image. force : grand vent 0..1 ; rafale : vent de l'instant / vent moyen ; feuilles : densité des
    // arbres 0..1 ; pluie 0..1 ; abri : tunnel ou toit ; dedans : casque et habitacle.
    function climat(force, rafale, feuilles, pluieForce, abri, dedans) {
      if (!pret || !ctx.createBuffer) return;
      const f = enPause ? 0 : clamp(force || 0, 0, 1), r = clamp(rafale || 1, 0, 2);
      if (f < .03 && !bouclesClimat.vent) return;
      const t = ctx.currentTime, pousse = Math.pow(f, 1.2) * (.45 + .55 * r * r), ferme = (abri ? .35 : 1) * (dedans ? .72 : 1), coupe = abri ? 700 : dedans ? 5200 : 16000;
      boucleClimat('vent', .95 * pousse * ferme, .82 + .22 * r, coupe, t);
      boucleClimat('feuillage', .62 * pousse * clamp(feuilles || 0, 0, 1) * ferme, .9 + .16 * r, coupe, t);
      boucleClimat('sifflement', 1.1 * Math.max(0, pousse - .22) * ferme, .78 + .30 * r, coupe, t);
      boucleClimat('trombe', .55 * clamp((pluieForce || 0) - .3, 0, 1) * (.4 + f) * ferme, 1, coupe, t);
    }
    function coupDeTonnerre(t, distance) {
      const proche = distance < .42, b = tamponClimat((proche ? 'proche' : 'loin') + (Math.round(distance * 997) % 2));
      if (!b) return;
      const s = ctx.createBufferSource(), pb = filtre('lowpass', proche ? 16000 : 9000 - 6500 * distance, .5), g = gain(proche ? 1.15 - .6 * distance : 1.05 - .45 * distance);
      s.buffer = b; s.playbackRate.value = .86 + .22 * ((distance * 7919) % 1);
      s.connect(pb).connect(g).connect(busEff); ponctuelle(s, [pb, g], t, b.duration / .86);
    }
    // Bruit de la pluie, appelé à chaque image : force 0..1, furie du déluge 0..1, abri (toit, tunnel) qui l'étouffe.
    function pluie(force, furie, abri) {
      if (!pret || !pluieNoeud) return;
      const t = ctx.currentTime, f = enPause ? 0 : clamp(force || 0, 0, 1), u = clamp(furie || 0, 0, 1);
      const cible = f > .01 ? (.1 + .3 * Math.pow(f, .8) + .16 * u) * (abri ? .45 : 1) : 0;
      vise(pluieNoeud.master.gain, cible, t, cible > pluieNoeud.master.gain.value ? .6 : .9);
      vise(pluieNoeud.gA.gain, .32 + .22 * f, t, .4);
      vise(pluieNoeud.gM.gain, .1 + .3 * f * f + .2 * u, t, .4);
      vise(pluieNoeud.gG.gain, .04 + .3 * f * f + .55 * u, t, .5);
      vise(pluieNoeud.etouffe.frequency, abri ? 900 : 18000, t, .25);
    }
    function souffle(t, niveau, parfait) {
      const s = ctx.createBufferSource(); s.buffer = bruit;
      const ph = filtre('highpass', 400, 0.7), g = gain(0);
      ph.frequency.setValueAtTime(400, t); ph.frequency.exponentialRampToValueAtTime(parfait ? 3200 : 2200, t + 0.4);
      const amp = (parfait ? 0.4 : 0.26) * (0.6 + 0.4 * clamp((niveau || 1) / 3, 0, 1));
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.12); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      s.connect(ph).connect(g).connect(busEff);
      ponctuelle(s, [ph, g], t, 0.45);
    }

    // ---------------------------------------------------------------- échappement
    // Une source à usage unique sur un tampon préparé, branchée sur une voix préparée ; elle se débranche seule.
    function finSource() { try { this.disconnect(); } catch (e) { /* déjà débranchée */ } }
    // Voix libre, sinon la plus faible de celles qui sonnent encore, si elle l'est nettement plus que le nouveau son.
    function voixPour(t, niveau) {
      let libre = null, faible = null, reste = Infinity;
      for (const v of voixEch) {
        if (v.finA <= t) { libre = libre || v; continue; }
        const r = v.niveau * (v.finA - t) / v.duree;
        if (r < reste) { reste = r; faible = v; }
      }
      return libre || (faible && reste < niveau * .7 ? faible : null);
    }
    function jouerEchappement(v, tampon, hauteur, quand, niveau, frequence, pan) {
      if (v.source) { try { v.source.stop(quand); } catch (e) { /* déjà finie */ } }
      const s = ctx.createBufferSource();
      s.buffer = tampon.buffer;
      if (s.playbackRate) s.playbackRate.value = hauteur;
      s.connect(v.pb); s.onended = finSource;
      const g = v.g.gain;
      g.cancelScheduledValues(quand); g.setValueAtTime(niveau, quand);
      v.pb.frequency.setValueAtTime(frequence, quand); v.pan.pan.setValueAtTime(pan, quand);
      const duree = tampon.duree / hauteur;
      s.start(quand); s.stop(quand + duree + .01);
      v.source = s; v.finA = quand + duree; v.niveau = niveau; v.duree = duree;
    }
    // Joue les claquements nouveaux de la file F de src/echappement.js (circulaire : n, taille, liste, horloge).
    // ecoute : par voiture (adaptateur du jeu, majSon) { dedans: 1 pour la voiture entendue du cockpit, distance (m, < 0
    // inconnue), angle (rad, 0 devant, positif à droite) }. Placés dans le temps comme dans la course, avec un léger
    // retard constant (ECH_LATENCE) qui garde l'écart entre deux claquements d'une même image ; atténués et assourdis
    // par la distance, placés par l'angle ; vus du cockpit, étouffés par la caisse. Six voix au plus, six départs par
    // image au plus : le reste est compté comme ignoré.
    function echappement(F, ecoute) {
      if (!pret || !F || !F.liste) return;
      const t = ctx.currentTime;
      echVu = t;
      if (F !== echFile) { echFile = F; echLu = Math.max(0, F.n - F.taille); }
      if (enPause) { echLu = F.n; return; }
      let joues = 0;
      for (let i = Math.max(echLu, F.n - F.taille); i < F.n; i++) {
        const e = F.liste[i % F.taille], k = e.voiture, retard = e.t - F.horloge;
        const tampons = tamponsEch[e.genre];
        if (!tampons || retard < -.25 || joues >= ECH_PAR_IMAGE) { echIgnores++; continue; }   // trop vieux : pas de rattrapage
        const dedans = !!(ecoute && ecoute.dedans && ecoute.dedans[k]);
        const d = dedans ? 0 : ecoute && ecoute.distance ? ecoute.distance[k] : 0;
        const niveau = NIVEAU_ECH[e.genre] * clamp(+e.force || 0, 0, 1.2) * (dedans ? .7 : gainDistance(d));
        if (!(d >= 0) || !(niveau >= .004)) { echIgnores++; continue; }
        const v = voixPour(t, niveau);
        if (!v) { echIgnores++; continue; }
        const frequence = dedans ? 2600 : clamp(9500 / (1 + d / 35), 700, 9500);
        const pan = dedans ? 0 : panoramique(ecoute && ecoute.angle ? +ecoute.angle[k] || 0 : 0) * .9;
        jouerEchappement(v, tampons[(e.variante >>> 0) % tampons.length], clamp(+e.hauteur || 1, .8, 1.25), Math.max(t, t + ECH_LATENCE + retard), niveau, frequence, pan);
        joues++; echJoues++;
      }
      echLu = F.n;
    }

    // Une horloge audio suspendue ne peut pas exécuter un fondu futur. Débrancher les sources
    // immédiatement empêche leur fin de reprendre au retour de l'onglet ou du périphérique.
    function viderKlaxons() {
      if (!ctx) return;
      const t = ctx.currentTime;
      for (const v of voixKlaxon) if (v.source) {
        const s = v.source; v.source = null; v.finA = 0;
        v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(0, t);
        try { s.stop(t); } catch (e) { /* source déjà terminée */ }
        s.disconnect();
      }
    }

    // Le jeu spatialise l'unique événement Troll et décide quand l'accepter (réseau, IA, cadence).
    // Une préécoute explicite emploie aussi cette méthode, même lorsque les moteurs sont en pause.
    // true = source programmée ; false = audio verrouillé, volume nul ou budget déjà occupé.
    function klaxon(type = 'classique', p = {}) {
      if (!pret) return false;
      // Ne pas mettre en file un ancien Troll quand le navigateur suspend/interrompt l'audio.
      // Le coordinateur consomme l'événement même dans ce cas, sans le rejouer au réveil.
      if (ctx.state !== 'running') { viderKlaxons(); klaxonsIgnores++; return false; }
      p = p || {};
      const niveau = p.gain == null ? 1 : Number.isFinite(+p.gain) ? clamp(+p.gain, 0, 1) : 0;
      if (!niveau || !vols.general || !vols.effets) { klaxonsIgnores++; return false; }
      const t = ctx.currentTime, v = voixKlaxon.find(v => v.finA <= t);
      if (!v) { klaxonsIgnores++; return false; }
      if (v.source) { try { v.source.disconnect(); } catch (e) { /* fin déjà rendue */ } }
      const tampon = tamponsKlaxon[normaliserKlaxon(type)], s = ctx.createBufferSource();
      s.buffer = tampon.buffer; s.loop = false; s.connect(v.g);
      v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(NIVEAU_KLAXON * niveau, t);
      v.pan.pan.setValueAtTime(Number.isFinite(+p.pan) ? clamp(+p.pan, -1, 1) : 0, t);
      s.onended = () => { finSource.call(s); if (v.source === s) { v.source = null; v.finA = 0; } };
      s.start(t); s.stop(t + tampon.duree + .005);
      v.source = s; v.finA = t + tampon.duree; klaxonsJoues++;
      return true;
    }

    function evenement(nom, p, raclement) {
      if (!pret) return;
      p = p || {};
      const t = ctx.currentTime;
      // quand src/echappement.js mène les claquements (appel récent d'echappement), le passage et le rupteur ne
      // coupent plus que le moteur : le claquement vient de la file, au même instant que la flamme
      const echappe = echVu >= 0 && t - echVu < .5;
      switch (nom) {
        case 'troll': return klaxon(p.klaxon, p);
        case 'rapport': coupureMoteur(t); if (!echappe) detonation(t, p.haut ? 0.7 : 0.5); break;
        case 'rupteur': coupureMoteur(t); if (!echappe) detonation(t, 0.8); break;
        case 'choc':
          if (raclement?.matiere && raclement.matiere === matiereRaclement(p.obstacle)) {
            if (raclement.coupJoue) break;
            raclement.coupJoue = true;
          }
          if (!enPause && (typeof document === 'undefined' || !document.hidden))
            choc(t, clamp((p.force ?? 8) / 12, .2, 1), vents[raclement?.ecoute]?.pan);
          break;
        case 'contact': choc(t, clamp((p.force ?? 3) / 8, 0.15, 1) * 0.8); break;    // vitesse de rapprochement, m/s
        case 'reception': choc(t, clamp(0.3 + (p.force ?? 1) / 8, 0.2, 0.7)); break;  // la caisse retombe de son saut
        case 'roue': choc(t, 0.8); ton(t, 170, 0.32, 0.3, 'sawtooth'); break;         // une roue se détache
        case 'casse': choc(t, 1); detonation(t, 0.9); break;                           // la caisse casse, rentre au stand
        case 'tonneau': choc(t, 1); detonation(t, 1); break;                           // tonneau à la réception
        case 'explosion': explosion(t, clamp(p?.proche ?? 1, .05, 1)); break;             // une voiture saute (feu, gros choc)
        case 'tonnerre': if (!enPause) { const loin = clamp(p.distance ?? .5, 0, 1), quand = t + clamp(p.delai ?? 0, 0, 6); tonnerre(quand, loin); coupDeTonnerre(quand, loin); } break; // après l'éclair
        case 'reparation': choc(t, 0.5); for (let i = 0; i < 3; i++) ton(t + i * 0.12, 300 + i * 90, 0.05, 0.18, 'square'); break; // clics d'outillage à l'arrêt
        case 'repare': ton(t, 720, 0.1, 0.24); ton(t + 0.12, 1080, 0.12, 0.26); break;  // roue remise, on repart
        case 'feu': ton(t, 620, 0.22, 0.3); break;
        case 'vert': ton(t, 1240, 0.22, 0.35); break;
        case 'niveau': { const n = clamp(p.niveau || 1, 1, 3); for (let i = 0; i < n; i++) ton(t + i * 0.07, 1500, 0.03, 0.2, 'square'); break; } // tics comptés
        case 'fenetre': ton(t, 2000, 0.025, 0.2); break;
        case 'turbo': souffle(t, p.niveau, !!p.parfait); break;
        case 'tour': ton(t, 880, 0.12, 0.24); if (p.meilleur) ton(t + 0.18, 880, 0.12, 0.24); break; // bip, double au meilleur tour
        case 'arrivee': clameur(t); break;
        case 'clic': clic(t); break;
        default: break; // 'derive', 'deriveAnnulee' : le crissement suit etat.joueur.glisse
      }
    }

    // ---------------------------------------------------------------- musique de l'écran titre
    const DOUBLE = 60 / THEME.tempo / 4;      // durée d'une double croche
    const SOUS_MUSIQUE = 0.4;                 // les moteurs de la vitrine passent derrière le thème
    function initMusique() {
      busMus = gain(0); busMus.connect(maitre);
      echo = ctx.createDelay(1); echo.delayTime.value = DOUBLE * 3;  // écho de l'arpège à trois doubles croches
      const retour = gain(0.32), pb = filtre('lowpass', 2400, 0.7), sortieEcho = gain(0.5);
      echo.connect(pb).connect(retour).connect(echo); echo.connect(sortieEcho).connect(busMus);
    }
    function note(t, type, f, duree, amp, passeBas, attaque, versEcho, detune) {
      const o = osc(type, f, detune), pb = filtre('lowpass', passeBas, 0.8), g = gain(0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + (attaque || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(pb).connect(g).connect(busMus); if (versEcho) g.connect(echo);
      ponctuelle(o, [pb, g], t, duree);
    }
    function frappe(t, sorte) {
      if (sorte === 'g') { // grosse caisse : sinus qui plonge
        const o = osc('sine', 150), g = gain(0);
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g).connect(busMus); ponctuelle(o, [g], t, 0.3);
        return;
      }
      const s = ctx.createBufferSource(); s.buffer = bruit;
      const caisse = sorte === 'c', f = filtre('highpass', caisse ? 1200 : 7000, 0.7), g = gain(0);
      const a = caisse ? 0.4 : sorte === 'o' ? 0.11 : 0.08, d = caisse ? 0.16 : sorte === 'o' ? 0.2 : 0.045;
      g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      s.connect(f).connect(g).connect(busMus);
      s.start(t, Math.random() * 1.5); s.stop(t + d + 0.02);
      s.onended = () => { for (const x of [s, f, g]) { try { x.disconnect(); } catch (e) { /* déjà débranché */ } } };
    }
    function jouerPas(i, t) {
      const mesure = Math.floor(i / 16), k = i % 16, [racine, ...iv] = THEME.accords[mesure % 8];
      if (k === 0 || k === 6 || k === 8 || (k === 14 && mesure % 2)) frappe(t, 'g');
      if (k === 4 || k === 12) frappe(t, 'c');
      if (k % 2 === 0) frappe(t, k === 14 ? 'o' : 'h');
      if (k % 2 === 0) note(t, 'sawtooth', hz(racine + THEME.basse[k / 2]), DOUBLE * 1.7, 0.3, 650);
      const d = THEME.arpege[k % 8];
      note(t, 'square', hz(racine + 24 + (d === 3 ? 12 : iv[d])), DOUBLE * 0.9, 0.05, 2600, 0.005, true);
      if (k === 0 && mesure % 2 === 0) for (const v of iv) note(t, 'sawtooth', hz(racine + 12 + v), DOUBLE * 31, 0.03, 1100, 0.35, false, v ? 6 : -6);
      const m = mesure >= 8 ? MELODIE_PAS[(mesure - 8) * 16 + k] : null;
      if (m) note(t, 'triangle', hz(m[0]), DOUBLE * m[1] * 0.95, 0.16, 3200, 0.012, true);
    }
    function jouerRadio(i, t, duree) {
      const piste = pisteRadio, mesure = Math.floor(i / 16), k = i % 16;
      const racine = piste.racines[Math.floor(mesure / 2) % piste.racines.length];
      if (piste.grosse.includes(k)) frappe(t, 'g');
      if (k === 4 || k === 12) frappe(t, 'c');
      if (k % 4 === 2) frappe(t, 'h');
      if (k % 2) return;
      const croche = k / 2;
      note(t, 'triangle', hz(racine + piste.basse[croche]), duree * 1.5, .27, 780);
      const melodie = piste.motif[(croche + (mesure % 2) * 2) % 8];
      if (melodie !== null) note(t, piste.timbre, hz(racine + 24 + melodie), duree * 1.6, .10, 2400, .012, true);
    }
    function tic() {
      if (!musiqueOn || !pret) return;
      const maintenant = ctx.currentTime, duree = pisteRadio ? 15 / pisteRadio.tempo : DOUBLE;
      if (prochain < maintenant - 0.2) prochain = maintenant + 0.05;
      while (prochain < maintenant + 0.15) {
        if (pisteRadio) jouerRadio(pas, prochain, duree);
        else jouerPas(pas, prochain);
        pas = (pas + 1) % 256; prochain += duree;
      }
    }
    function musique(titre, station = 0) {
      if (!pret) return;
      const piste = titre ? null : RADIOS[station - 1] || null;
      const active = !!(titre || piste), t = ctx.currentTime;
      if (active === musiqueOn && piste === pisteRadio) return;
      pisteRadio = piste; musiqueOn = active;
      if (active) {
        if (!busMus) initMusique();
        pas = 0; prochain = t + .06;
        echo.delayTime.value = (piste ? 15 / piste.tempo : DOUBLE) * 3;
        rampe(busMus.gain, piste ? .30 : .9, t, piste ? .30 : .6);
        rampe(busMot.gain, vols.moteur * (piste ? 1 : SOUS_MUSIQUE), t, .6);
        if (minuteur === null) minuteur = setInterval(tic, 25);
        tic();
      } else {
        clearInterval(minuteur); minuteur = null;
        rampe(busMus.gain, 0, t, .5); rampe(busMot.gain, vols.moteur, t, .5);
      }
    }

    function foule(intensite, vitesse) {
      if (!pret || !fouleNoeud) return;
      const t = ctx.currentTime;
      const niv = enPause ? 0 : Math.max(0, Math.min(1, intensite || 0));
      const vFac = Math.max(0, Math.min(1, (vitesse || 0) / 80));
      const cible = niv * (0.45 + 0.55 * vFac) * 0.58;
      const tau = cible > 0.02 ? 0.14 : 0.35;
      vise(fouleNoeud.master.gain, cible, t, tau);
      vise(fouleNoeud.gA.gain, 0.14 + 0.30 * niv, t, 0.15);
      vise(fouleNoeud.gHP.gain, 0.06 + 0.22 * vFac * niv, t, 0.12);
    }

    function suspendre() {
      enPause = true;
      if (!pret) return;
      const t = ctx.currentTime;
      for (const g of [m.sortie.gain, m.echoG.gain, vib.g.gain, herbe.g.gain]) vise(g, 0, t, 0.03);
      for (const p of pneus) { eteindrePneus(p, t); reglerRoulementMouille(p, null, t, true, 0); }
      couperRaclements();
      if (fouleNoeud) vise(fouleNoeud.master.gain, 0, t, 0.05);
      if (pluieNoeud) vise(pluieNoeud.master.gain, 0, t, 0.08);
      for (const nom in bouclesClimat) vise(bouclesClimat[nom].g.gain, 0, t, .08);
      if (m2) { vise(m2.sortie.gain, 0, t, .03); vise(m2.echoG.gain, 0, t, .03); }
      for (const v of vents) { vise(v.aiguG.gain, 0, t, .03); vise(v.graveG.gain, 0, t, .03); }
      for (const v of voix) vise(v.sortie.gain, 0, t, .03);
      for (const v of voixEch) vise(v.g.gain, 0, t, .03);
      if (ctx.state !== 'running') viderKlaxons();
      else for (const v of voixKlaxon) if (v.source && v.finA > t) {
        rampe(v.g.gain, 0, t, .012);
        v.source.stop(t + .015); v.finA = Math.min(v.finA, t + .015);
      }
    }
    function reprendre() {
      // Les préécoutes du menu ne doivent ni continuer en course ni occuper les voix
      // des premiers Troll. Les reprises répétées en course conservent les sons actifs.
      if (enPause) viderKlaxons();
      enPause = false;
    }
    function stats() {
      let rivaux = 0, fondus = 0, actives = 0, klaxonsActifs = 0;
      if (pret) for (const v of voix) { if (v.id >= 0) rivaux++; else if (ctx.currentTime < v.libereA) fondus++; }
      if (pret) for (const v of voixEch) if (ctx.currentTime < v.finA) actives++;
      if (pret) for (const v of voixKlaxon) if (ctx.currentTime < v.finA) klaxonsActifs++;
      const joueurs = pret ? 1 + (deuxJoueurs || ctx.currentTime < joueur2LibereA ? 1 : 0) : 0;
      // les claquements d'échappement ont leur propre budget, à part de celui des moteurs
      return { actif: pret, voix: joueurs + rivaux + fondus, joueurs, rivaux, fondus, budget: 2 + limiteRivaux, musique: musiqueOn && !pisteRadio, radio: pisteRadio?.nom || null,
        echappement: { voix: pret ? voixEch.length : 0, actives, budget: ECH_VOIX, parImage: ECH_PAR_IMAGE, joues: echJoues, ignores: echIgnores },
        klaxons: { voix: pret ? voixKlaxon.length : 0, actives: klaxonsActifs, budget: KLAXON_VOIX, dureeMax: DUREES_KLAXON.mariage, joues: klaxonsJoues, ignores: klaxonsIgnores } };
    }

    return { demarrer, regler, mettreAJour, couperRaclements, evenement, echappement, klaxon, musique, foule, pluie, climat, preparerClimat, suspendre, reprendre, stats };
  }

  B.son = { creer, creerRaclement, suivreRaclement, matiereRaclement, frequenceAllumage, frequenceCycle, spectreMoteur, coupure, gainDistance, doppler, panoramique, selectionnerRivaux, MAX_RIVAUX, THEME, RADIOS,
    synthEchappement, NIVEAU_ECH, ECH_VOIX, ECH_PAR_IMAGE, ECH_LATENCE,
    KLAXONS, DUREES_KLAXON, KLAXON_VOIX, NIVEAU_KLAXON, normaliserKlaxon, synthKlaxons };
})(globalThis.BITUME = globalThis.BITUME || {});
