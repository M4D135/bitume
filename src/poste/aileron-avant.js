/* BITUME — aileron avant autonome, mètres, x avant / y haut / z droite.
 * Référence : docs/design/ferroview-20261213/references/01-accueil.png, 1672×941.
 * Relevé (±2 px) : aileron x=953..1582, pneus avant x=812..1532 ;
 * rapport des largeurs apparentes 629/720=0,874. Ce rapport perspectif
 * n'est pas une cote 3D : l'envergure retenue est 1,480 m, borne demandée,
 * soit 74,75 % des 1,980 m hors-tout des roues (essieu avant x=1,35).
 * Dérives : sommets arrière (970,604)/(1493,592), coins avant
 * (1016,704)/(1580,692). Deux profils bas, dérives triangulaires fines.
 * creer({niveau:0|1}) ; défaut 0. Les deux niveaux gardent les mêmes cotes.
 * Couleurs déjà linéaires. Les frontières alu/carbone partagent les sommets
 * et les normales ; elles ne superposent pas de peaux coplanaires.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const ALU = [0.58, 0.61, 0.65];
  const POLI = [0.67, 0.70, 0.74];
  const CARBONE = [0.018, 0.022, 0.027];
  const ROUGE = [0.48, 0.014, 0.010];
  const TAU = 2 * Math.PI;
  const soustraire = (a, b) => a.map((v, k) => v - b[k]);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unitaire = v => { const l = Math.hypot(...v); return v.map(x => x / l); };

  function face(p, a, b, c, na, nb, nc) {
    const n = croix(soustraire(b, a), soustraire(c, a));
    na = na || unitaire(n); nb = nb || na; nc = nc || na;
    const dehors = na.map((v, k) => v + nb[k] + nc[k]);
    if (produit(n, dehors) < 0) p.tri.push([a, c, b, na, nc, nb]);
    else p.tri.push([a, b, c, na, nb, nc]);
  }
  function quad(p, a, b, c, d, na, nb, nc, nd) {
    face(p, a, b, c, na, nb, nc); face(p, a, c, d, na, nc, nd);
  }

  // Découpe des bouchons concaves dans le plan xy, sans éventail traversant le profil.
  function decouper(points) {
    const croise = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const indices = points.map((_, i) => i), faces = [];
    while (indices.length > 3) {
      let coupe = false;
      for (let j = 0; j < indices.length; j++) {
        const a = indices[(j + indices.length - 1) % indices.length], b = indices[j], c = indices[(j + 1) % indices.length];
        if (croise(points[a], points[b], points[c]) <= 1e-14) continue;
        const contient = indices.some(k => k !== a && k !== b && k !== c &&
          croise(points[a], points[b], points[k]) >= -1e-14 &&
          croise(points[b], points[c], points[k]) >= -1e-14 &&
          croise(points[c], points[a], points[k]) >= -1e-14);
        if (contient) continue;
        faces.push([a, b, c]); indices.splice(j, 1); coupe = true; break;
      }
      if (!coupe) throw new Error('Contour d’aileron non triangulable');
    }
    faces.push(indices.slice()); return faces;
  }

  function arrondir(contour, rayon, pas) {
    const resultat = [];
    for (let i = 0; i < contour.length; i++) {
      const a = contour[(i + contour.length - 1) % contour.length], b = contour[i], c = contour[(i + 1) % contour.length];
      const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), cb = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const r = Math.min(rayon, ab * 0.2, cb * 0.2);
      const debut = b.map((v, k) => v + (a[k] - v) * r / ab), fin = b.map((v, k) => v + (c[k] - v) * r / cb);
      for (let j = 0; j <= pas; j++) {
        const t = j / pas;
        resultat.push(b.map((v, k) => (1 - t) ** 2 * debut[k] + 2 * t * (1 - t) * v + t * t * fin[k]));
      }
    }
    return resultat;
  }

  function creer(options) {
    const simple = !!options && options.niveau === 1;
    const pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-aileron-avant-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'aileron-avant' };
      pieces.push(p); return p;
    }

    // Profil fermé arrondi au bord d'attaque et très fin au bord de fuite.
    // Le léger dévers et la flèche sont identiques aux deux niveaux.
    function profil(nom, reglage) {
      const dessus = piece(nom + '-aluminium', 1.125, ALU);
      const dessous = piece(nom + '-carbone', 7.125, CARBONE);
      const attaque = piece(nom + '-bord-attaque', 1.25, POLI);
      const m = simple ? 24 : 48, trav = simple ? 4 : 18, demi = 0.730;
      const rangees = [], normales = [];
      for (let j = 0; j <= trav; j++) {
        const z = -demi + 2 * demi * j / trav, s = z / demi;
        const ligne = [], ns = [];
        for (let i = 0; i < m; i++) {
          const a = TAU * i / m, co = Math.cos(a), si = Math.sin(a), t = (1 - co) / 2;
          const x = reglage.x - reglage.corde * t - 0.010 * s * s;
          const y = reglage.y + reglage.pente * t - reglage.cambre * Math.sin(Math.PI * t) +
            reglage.epaisseur * si * (1 - 0.82 * t) + 0.004 * s * s;
          ligne.push([x, y, z]);
        }
        // Bissectrices du profil échantillonné : au bord de fuite très fin,
        // une tangente analytique peut sortir de l'hémisphère du triangle LOD.
        const dzx = -0.020 * z / (demi * demi), dzy = 0.008 * z / (demi * demi);
        for (let i = 0; i < m; i++) {
          const a = ligne[(i + m - 1) % m], b = ligne[i], c = ligne[(i + 1) % m];
          const avant = unitaire([b[1] - a[1], a[0] - b[0], 0]);
          const apres = unitaire([c[1] - b[1], b[0] - c[0], 0]);
          const nx = avant[0] + apres[0], ny = avant[1] + apres[1];
          ns.push(unitaire([nx, ny, -nx * dzx - ny * dzy]));
        }
        rangees.push(ligne); normales.push(ns);
      }
      for (let j = 0; j < trav; j++) for (let i = 0; i < m; i++) {
        // Bande de métal poli sur le nez arrondi du profil, sans surépaisseur.
        const k = (i + 1) % m;
        const p = i < m / 12 || i >= m - m / 12 ? attaque : i < m / 2 ? dessus : dessous;
        quad(p, rangees[j][i], rangees[j][k], rangees[j + 1][k], rangees[j + 1][i],
          normales[j][i], normales[j][k], normales[j + 1][k], normales[j + 1][i]);
      }
      for (const j of [0, trav]) {
        const n = [0, 0, j === 0 ? -1 : 1];
        for (const [a, b, c] of decouper(rangees[j])) face(dessus, rangees[j][a], rangees[j][b], rangees[j][c], n, n, n);
      }
    }

    // Plaque à chants biseautés. La normale reste franche entre face et chant.
    function plaque(nom, contour, z0, z1, mat, couleur, faceInterieure) {
      const p = piece(nom, mat, couleur);
      const interieur = faceInterieure ? piece(nom + '-interieur', 7.125, CARBONE) : p;
      const pts = simple ? contour : arrondir(contour, 0.005, 2);
      const n = pts.length, centre = [0, 1].map(k => pts.reduce((s, v) => s + v[k], 0) / n);
      const biseau = Math.min(0.001, (z1 - z0) / 4);
      const rentre = pts.map(v => {
        const d = Math.hypot(v[0] - centre[0], v[1] - centre[1]);
        return v.map((x, k) => x + (centre[k] - x) * biseau / d);
      });
      const anneaux = [rentre, pts, pts, rentre].map((r, j) => r.map(v => [v[0], v[1], [z0, z0 + biseau, z1 - biseau, z1][j]]));
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, dx = pts[k][0] - pts[i][0], dy = pts[k][1] - pts[i][1];
        const normal = unitaire([dy, -dx, j === 0 ? -Math.hypot(dx, dy) : j === 2 ? Math.hypot(dx, dy) : 0]);
        quad(p, anneaux[j][i], anneaux[j][k], anneaux[j + 1][k], anneaux[j + 1][i], normal, normal, normal, normal);
      }
      for (const j of [0, 3]) {
        const normal = [0, 0, j === 0 ? -1 : 1];
        const cible = faceInterieure && ((z0 > 0 && j === 0) || (z0 < 0 && j === 3)) ? interieur : p;
        for (const [a, b, c] of decouper(rentre)) face(cible, anneaux[j][a], anneaux[j][b], anneaux[j][c], normal, normal, normal);
      }
    }

    profil('plan-principal', { x: 2.300, y: 0.112, corde: 0.275, pente: 0.015, cambre: 0.008, epaisseur: 0.018 });
    profil('volet', { x: 2.035, y: 0.153, corde: 0.165, pente: 0.052, cambre: 0.006, epaisseur: 0.010 });

    const derive = [[2.310, 0.068], [2.310, 0.125], [2.295, 0.142], [1.884, 0.260], [1.870, 0.258], [1.855, 0.082]];
    // Les pieds pénètrent légèrement l'extrados : aucun support suspendu.
    const support = [[2.145, 0.116], [2.150, 0.141], [2.055, 0.239], [1.978, 0.239], [2.040, 0.123]];
    const attache = [[1.958, 0.235], [2.072, 0.235], [2.072, 0.243], [1.958, 0.243]];
    for (const sens of [-1, 1]) {
      const cote = sens < 0 ? 'gauche' : 'droite';
      plaque('derive-' + cote, derive, sens * 0.734 - 0.004, sens * 0.734 + 0.004, 1.125, [0.47, 0.50, 0.54], true);
      plaque('support-' + cote, support, sens * 0.078 - 0.006, sens * 0.078 + 0.006, 7.125, CARBONE, false);
      plaque('attache-nez-' + cote, attache, sens * 0.078 - 0.019, sens * 0.078 + 0.019, 16, ROUGE, false);
    }

    // Têtes de fixation de 8 mm ; leur point extérieur fixe la cote ±0,740.
    // Un seul volume par rivet, également présent dans le niveau simplifié.
    const rivets = piece('fixations', 1.25, POLI), segments = simple ? 6 : 12;
    for (const sens of [-1, 1]) {
      const centres = [[2.280, 0.116], [1.910, 0.198]];
      if (!simple) centres.push([2.080, 0.148]);
      for (const [x, y] of centres) {
        const rings = [0, 1, 2].map(j => Array.from({ length: segments }, (_, i) => {
          const a = TAU * i / segments, r = [0.0038, 0.0038, 0.0028][j];
          return [x + r * Math.cos(a), y + r * Math.sin(a), sens * [0.7378, 0.739, 0.740][j]];
        }));
        for (let j = 0; j < 2; j++) for (let i = 0; i < segments; i++) {
          const k = (i + 1) % segments;
          const ns = [i, k].map(v => unitaire([Math.cos(TAU * v / segments), Math.sin(TAU * v / segments), j === 1 ? sens : 0]));
          quad(rivets, rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i], ns[0], ns[1], ns[1], ns[0]);
        }
        for (const j of [0, 2]) {
          const n = [0, 0, sens * (j === 0 ? -1 : 1)], centre = [x, y, rings[j][0][2]];
          for (let i = 0; i < segments; i++) face(rivets, centre, rings[j][i], rings[j][(i + 1) % segments], n, n, n);
        }
      }
    }
    return pieces;
  }

  B.poste['aileron-avant'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
