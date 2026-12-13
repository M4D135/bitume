/* BITUME — pluie déposée, en mètres, sans état partagé ni dépendance au rendu.
   creer({surfaces, densite=6500, graine=1, oeil=[-.61,.779,0], niveau='auto'})
   densite : candidats par m² exposé ; niveau : 12, 32 ou 'auto' (taille à l'écran).
   Un maillage par surface, groupe conservé ; le dessous des calottes est ouvert,
   en contact avec le plan tangent interpolé. Diamètre extérieur : 1 à 7 mm.
   La densité décroît vers la verticale ; les normales descendantes sont exclues.
   Budget global : 60 000 triangles ; au plus 20 000 propositions de pose.
   Le coût dépend aussi du nombre de triangles des supports et du processeur.
   Aucun cache temporel : mêmes entrées, mêmes sommets, même ordre. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const { sin: sinus, cos: cosinus, sqrt: racineCarree, pow: puissance, hypot: norme, atan: arcTangente, tan: tangente, max: maximumDe, min: minimumDe, floor: plancher, ceil: plafond, imul: produit32 } = Math;
  const BUDGET = 60000, FOCALE = 1314, CELLULE = .0073, TAU = 2 * Math.PI;
  const ANGLE_MAX = 74.5 * Math.PI / 180, TAN_MIN = tangente(64 * Math.PI / 180);
  // Angles fixes des deux topologies : les harmoniques se déphasent par goutte,
  // sans recalculer six fonctions trigonométriques à chacun de ses sommets.
  const CERCLES = {};
  for (const compte of [3, 4, 6, 8]) {
    CERCLES[compte] = [];
    for (let j = 0; j < compte; j++) {
      const az = j * TAU / compte;
      CERCLES[compte].push([cosinus(az), sinus(az), sinus(3 * az), cosinus(3 * az), sinus(5 * az), cosinus(5 * az)]);
    }
  }
  const fini3 = p => p && p.length >= 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
  const exposition = y => y < 0 ? 0 : .26 + .74 * y * y;
  const cle = (x, y, z) => produit32(x, 73856093) ^ produit32(y, 19349663) ^ produit32(z, 83492791);

  function hasard(graine) {
    let s = Number.isFinite(graine) ? graine >>> 0 : 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = produit32(s ^ s >>> 15, 1 | s);
      t ^= t + produit32(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function profil(surface) {
    const nom = String(surface.nom || '').toLowerCase();
    // Le contrat n'impose pas de nomenclature matière des supports : les noms
    // usuels suffisent, une surface anonyme reçoit le profil peinture.
    if (/pneu|gomme|caoutchouc|slick|roulement/.test(nom)) return [2, .00235, 4.2, false];
    if (/chrome|m[eé]tal|jante|visserie|r[eé]tro|jonc|tube/.test(nom)) return [.24, .0028, 3.5, false];
    return [.7, .0035, 2.2, true];
  }

  // Calotte sphérique étirée, contour perturbé par deux harmoniques indépendantes.
  // Dérivées analytiques : les normales sont partagées aux arêtes de chaque goutte.
  function calotte(tri, p, n, rayon, minimum, detail, peint, alea) {
    const pente = racineCarree(maximumDe(0, 1 - n[1] * n[1]));
    const coule = peint && pente > .04 && rayon > minimum * 1.35 && alea() < .42;
    const allonge = coule ? 1.18 + .45 * alea() * pente : 1 + .10 * alea();
    const a = rayon, b = maximumDe(minimum, rayon / allonge);
    let tx, ty, tz;
    if (pente > 1e-7) {
      tx = n[0] * n[1] / pente; ty = -pente; tz = n[2] * n[1] / pente;
    } else { tx = 1; ty = 0; tz = 0; }
    let sx = n[1] * tz - n[2] * ty, sy = n[2] * tx - n[0] * tz, sz = n[0] * ty - n[1] * tx;
    // Les coulures suivent strictement la gravité projetée. Les perles tournent
    // librement, ce qui supprime tout motif lié aux triangles ou aux anneaux.
    if (!coule) {
      const az = alea() * TAU, c = cosinus(az), s = sinus(az);
      const ux = tx * c + sx * s, uy = ty * c + sy * s, uz = tz * c + sz * s;
      sx = sx * c - tx * s; sy = sy * c - ty * s; sz = sz * c - tz * s;
      tx = ux; ty = uy; tz = uz;
    }
    const angleMin = arcTangente((a / b) * TAN_MIN);
    const angle = angleMin + (ANGLE_MAX - angleMin) * alea();
    const sin = sinus(angle), cos = cosinus(angle), biais = coule ? .05 * pente : 0;
    const phase = alea() * TAU, phase2 = alea() * TAU;
    const cp = cosinus(phase), sp = sinus(phase), cp2 = cosinus(phase2), sp2 = sinus(phase2);
    const points = [], normales = [];
    function sommet(r, cercle, h, dh) {
      const c = cercle[0], s = cercle[1];
      const f = .96 + .025 * (cercle[2] * cp + cercle[3] * sp) + .015 * (cercle[4] * cp2 + cercle[5] * sp2);
      const df = .075 * (cercle[3] * cp - cercle[2] * sp) + .075 * (cercle[5] * cp2 - cercle[4] * sp2);
      const u = a * r * f * c + biais * h, v = b * r * f * s;
      let nx = -dh * b * (df * s + f * c), ny = dh * a * (df * c - f * s), nz = a * b * f * f;
      nz -= biais * nx;
      const il = 1 / racineCarree(nx * nx + ny * ny + nz * nz);
      nx *= il; ny *= il; nz *= il;
      points.push([p[0] + tx * u + sx * v + n[0] * h, p[1] + ty * u + sy * v + n[1] * h, p[2] + tz * u + sz * v + n[2] * h]);
      normales.push([tx * nx + sx * ny + n[0] * nz, ty * nx + sy * ny + n[1] * nz, tz * nx + sz * ny + n[2] * nz]);
      return points.length - 1;
    }
    function anneau(compte, r) {
      const debut = points.length;
      const q = racineCarree(1 - r * r * sin * sin), h = b * (q - cos) / sin, dh = -b * r * sin / q;
      for (let j = 0; j < compte; j++) sommet(r, CERCLES[compte][j], h, dh);
      return { debut, compte };
    }
    function face(i, j, k) { tri.push([points[i], points[j], points[k], normales[i], normales[j], normales[k]]); }
    function relier(exterieur, interieur) {
      const m = interieur.compte, o = exterieur.debut, q = interieur.debut;
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        if (exterieur.compte === m) {
          face(q + j, o + j, o + k); face(q + j, o + k, q + k);
        } else {
          const a0 = o + 2 * j, a1 = a0 + 1, a2 = o + (2 * j + 2) % (2 * m);
          face(q + j, a0, a1); face(q + j, a1, q + k); face(q + k, a1, a2);
        }
      }
    }
    const bord = anneau(detail === 32 ? 8 : 6, 1);
    let coeur = anneau(detail === 32 ? 8 : 3, detail === 32 ? .64 : .48);
    relier(bord, coeur);
    if (detail === 32) { const haut = anneau(4, .28); relier(coeur, haut); coeur = haut; }
    const pole = sommet(0, CERCLES[3][0], b * (1 - cos) / sin, 0);
    for (let j = 0; j < coeur.compte; j++) face(pole, coeur.debut + j, coeur.debut + (j + 1) % coeur.compte);
  }

  function creer(options = {}) {
    const surfaces = Array.isArray(options.surfaces) ? options.surfaces : [];
    const densite = options.densite === undefined ? 6500 : options.densite;
    if (!(Number.isFinite(densite) && densite > 0) || !surfaces.length) return [];
    const oeil = fini3(options.oeil) ? options.oeil : [-.61, .779, 0];
    const alea = hasard(options.graine), candidats = [], sorties = [], maillages = new Map();
    let aire = 0;
    for (let si = 0; si < surfaces.length; si++) {
      const surface = surfaces[si];
      if (!surface || !Array.isArray(surface.tri)) continue;
      const pr = profil(surface);
      for (const t of surface.tri) {
        if (!t || !fini3(t[0]) || !fini3(t[1]) || !fini3(t[2])) continue;
        const a = t[0], b = t[1], c = t[2];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx, longueur = racineCarree(gx * gx + gy * gy + gz * gz);
        if (!(longueur > 1e-14 && Number.isFinite(longueur))) continue;
        const face = [gx / longueur, gy / longueur, gz / longueur];
        const ns = [3, 4, 5].map(i => {
          const v = t[i], l = fini3(v) ? norme(v[0], v[1], v[2]) : 0;
          return l > 1e-12 ? [v[0] / l, v[1] / l, v[2] / l] : face;
        });
        if (maximumDe(ns[0][1], ns[1][1], ns[2][1]) < 0) continue;
        // Aire réelle, et non nombre de triangles : aucun effet de la tessellation.
        const poids = longueur * .5 * pr[0];
        aire += poids;
        if (!Number.isFinite(aire)) return [];
        candidats.push({ t, ns, face, pr, si, fin: aire });
      }
    }
    if (!candidats.length) return [];
    const cellules = new Map(), poses = [];
    const essais = minimumDe(20000, plafond(aire * densite));
    let triangles = 0;
    for (let essai = 0; essai < essais && triangles + 12 <= BUDGET; essai++) {
      const choix = alea() * aire;
      let lo = 0, hi = candidats.length - 1;
      while (lo < hi) { const mi = (lo + hi) >>> 1; if (candidats[mi].fin <= choix) lo = mi + 1; else hi = mi; }
      const support = candidats[lo], t = support.t, ns = support.ns;
      const racine = racineCarree(alea()), b = racine * alea(), a = 1 - racine, c = racine - b;
      let nx = a * ns[0][0] + b * ns[1][0] + c * ns[2][0], ny = a * ns[0][1] + b * ns[1][1] + c * ns[2][1], nz = a * ns[0][2] + b * ns[1][2] + c * ns[2][2];
      const nl = racineCarree(nx * nx + ny * ny + nz * nz);
      if (nl < 1e-10) { nx = support.face[0]; ny = support.face[1]; nz = support.face[2]; }
      else { nx /= nl; ny /= nl; nz /= nl; }
      if (ny < 0 || alea() >= exposition(ny)) continue;
      const px = a * t[0][0] + b * t[1][0] + c * t[2][0], py = a * t[0][1] + b * t[1][1] + c * t[2][1], pz = a * t[0][2] + b * t[1][2] + c * t[2][2];
      const dx = px - oeil[0], dy = py - oeil[1], dz = pz - oeil[2], distance = racineCarree(dx * dx + dy * dy + dz * dz);
      // Marge pour contour irrégulier et silhouette polygonale : aucune poussière
      // sous le pixel. Au loin, omettre plutôt que grossir au-delà de 7 mm.
      const minimum = maximumDe(.00060, .70 * distance / FOCALE);
      const maximum = maximumDe(support.pr[1], minimumDe(.0035, minimum * 1.5));
      if (!(minimum <= .0035)) continue;
      const rayon = minimum + (maximum - minimum) * puissance(alea(), support.pr[2]);
      const ix = plancher(px / CELLULE), iy = plancher(py / CELLULE), iz = plancher(pz / CELLULE);
      let libre = true;
      // Disques variables dans un hachage 3D ; les voisins de triangles et pièces
      // distincts se voient aussi, donc aucune couture de semis ni superposition.
      voisinage: for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) for (let z = iz - 1; z <= iz + 1; z++) {
        let j = cellules.get(cle(x, y, z));
        while (j !== undefined) {
          const q = poses[j], sx = px - q.x, sy = py - q.y, sz = pz - q.z, ecart = rayon + q.r + .00012;
          if (sx * sx + sy * sy + sz * sz < ecart * ecart) { libre = false; break voisinage; }
          j = q.suivant;
        }
      }
      if (!libre) continue;
      let detail = options.niveau === 32 ? 32 : options.niveau === 12 ? 12 : 2 * rayon * FOCALE / maximumDe(distance, .001) >= 3.2 ? 32 : 12;
      if (triangles + detail > BUDGET) { if (options.niveau === 32) break; detail = 12; }
      const k = cle(ix, iy, iz);
      poses.push({ x: px, y: py, z: pz, r: rayon, suivant: cellules.get(k) }); cellules.set(k, poses.length - 1);
      let piece = maillages.get(support.si);
      if (!piece) {
        const surface = surfaces[support.si];
        piece = { nom: 'gouttes-' + (surface.nom || support.si) + '-' + support.si, tri: [], mat: 1.25, couleur: [.80, .82, .84], groupe: surface.groupe };
        maillages.set(support.si, piece); sorties.push(piece);
      }
      calotte(piece.tri, [px, py, pz], [nx, ny, nz], rayon, minimum, detail, support.pr[3], alea);
      triangles += detail;
    }
    return sorties;
  }

  B.poste.gouttes = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
