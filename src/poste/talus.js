(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Bande en mètres : pied z=0, forêt z=5, répétition de huit mètres selon x.
  // La crête et sa dérivée sont périodiques ; les deux niveaux partagent les
  // mêmes sommets de bord. Les détails restent à l'intérieur de cette couture.
  const TAU = Math.PI * 2;
  const PROFIL = [0, 0.16, 0.38, 0.7, 1.1, 1.55, 2.1, 2.75, 3.5, 4.2, 5];
  const TERRE = [0.095, 0.066, 0.040];
  const RACINES = [0.060, 0.045, 0.033];
  const FEUILLES = [0.28, 0.12, 0.024];
  const PIERRE = [0.20, 0.175, 0.145];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => {
    const d = Math.hypot(a[0], a[1], a[2]);
    return d > 1e-14 ? a.map(v => v / d) : [0, 1, 0];
  };
  const smooth = t => t * t * (3 - 2 * t);

  function hash(x) {
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }

  // Tirages par identifiant : retirer un détail au niveau 1 ne décale pas les
  // autres objets. Une graine nulle est une graine à part entière.
  function tirage(graine, id, canal) {
    return hash(graine ^ Math.imul(id + 1, 0x9e3779b1) ^
      Math.imul(canal + 1, 0x85ebca6b)) / 4294967296;
  }

  function bruit(graine, x, z, nx, fz, canal) {
    const u = (((x + 4) % 8 + 8) % 8) * nx / 8;
    const v = z * fz, ix = Math.floor(u), iz = Math.floor(v);
    const a = smooth(u - ix), b = smooth(v - iz);
    const h = (i, j) => tirage(graine, ((i + nx) % nx) + j * 131, canal) * 2 - 1;
    const p = h(ix, iz) * (1 - a) + h(ix + 1, iz) * a;
    const q = h(ix, iz + 1) * (1 - a) + h(ix + 1, iz + 1) * a;
    return p * (1 - b) + q * b;
  }

  function piece(nom, mat, couleur) {
    return { nom: 'poste-talus-' + nom, tri: [], mat,
      couleur: couleur.slice(), groupe: 'talus' };
  }

  // Normales par aire aux sommets partagés, sans dépendance au moteur.
  function maillage(dest, sommets, faces, normales) {
    if (!normales) {
      normales = sommets.map(() => [0, 0, 0]);
      for (const [a, b, c] of faces) {
        const n = cross(sub(sommets[b], sommets[a]), sub(sommets[c], sommets[a]));
        for (const i of [a, b, c]) for (let k = 0; k < 3; k++) normales[i][k] += n[k];
      }
      normales = normales.map(unit);
    }
    for (const [a, b, c] of faces) {
      dest.tri.push([sommets[a], sommets[b], sommets[c], normales[a], normales[b], normales[c]]);
    }
  }

  // Volume fermé, deux couronnes irrégulières et deux pôles : pierres enfoncées
  // et petites mottes aplaties, jamais des cubes déposés sur la pente.
  function motte(dest, sol, graine, id, x, z, rx, ry, rz, segments, rotation) {
    const ca = Math.cos(rotation), sa = Math.sin(rotation);
    const y = Math.max(ry + 0.002, sol(x, z) - ry * 0.42);
    const sommets = [[x, y - ry, z]], faces = [];
    for (let rang = 0; rang < 2; rang++) {
      for (let j = 0; j < segments; j++) {
        const a = TAU * j / segments;
        const r = 0.79 + 0.16 * tirage(graine, id, 100 + j);
        const u = Math.cos(a) * rx * r, v = Math.sin(a) * rz * r;
        sommets.push([x + u * ca - v * sa,
          y + (rang ? 0.43 : -0.44) * ry + ry * 0.12 * Math.sin(a * 2 + rotation),
          z + u * sa + v * ca]);
      }
    }
    const haut = sommets.length;
    sommets.push([x + rx * 0.09 * ca, y + ry, z + rz * 0.08 * sa]);
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      const a = 1 + j, b = 1 + k, c = 1 + segments + k, d = 1 + segments + j;
      faces.push([0, a, b], [a, d, c], [a, c, b], [haut, c, d]);
    }
    maillage(dest, sommets, faces);
  }

  function tube(dest, chemin, rayon, pas, segments) {
    const sommets = [], faces = [], normales = [];
    const centres = Array.from({ length: pas + 1 }, (_, i) => chemin(i / pas));
    for (let i = 0; i <= pas; i++) {
      const t = i / pas, p = centres[i];
      const tangent = unit(sub(centres[Math.min(pas, i + 1)], centres[Math.max(0, i - 1)]));
      const u = unit(cross([0, 1, 0], tangent)), v = cross(tangent, u);
      const avant = Math.max(0, i - 1), apres = Math.min(pas, i + 1);
      const pente = (rayon(apres / pas) - rayon(avant / pas)) /
        Math.hypot(...sub(centres[apres], centres[avant]));
      for (let j = 0; j < segments; j++) {
        const a = TAU * j / segments;
        const r = rayon(t) * (1 + 0.08 * Math.cos(a * 3 + t * 9));
        const radial = u.map((q, k) => Math.cos(a) * q + Math.sin(a) * v[k]);
        sommets.push(p.map((q, k) => q + r * radial[k]));
        normales.push(unit(radial.map((q, k) => q - pente * tangent[k])));
      }
    }
    for (let i = 0; i < pas; i++) for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      const a = i * segments + j, b = i * segments + k;
      const c = (i + 1) * segments + k, d = (i + 1) * segments + j;
      faces.push([a, b, c], [a, c, d]);
    }
    // Les coupes enterrées ont leur propre bord : lisser une coupe avec la
    // longue paroi du tube retournerait certaines normales sur les petits caps.
    const debut = sommets.length;
    sommets.push(chemin(0), ...sommets.slice(0, segments).map(p => p.slice()));
    const normaleDebut = unit(sub(centres[0], centres[1]));
    for (let j = 0; j <= segments; j++) normales.push(normaleDebut.slice());
    const fin = sommets.length;
    sommets.push(chemin(1), ...sommets.slice(pas * segments, (pas + 1) * segments).map(p => p.slice()));
    const normaleFin = unit(sub(centres[pas], centres[pas - 1]));
    for (let j = 0; j <= segments; j++) normales.push(normaleFin.slice());
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      faces.push([debut, debut + 1 + k, debut + 1 + j], [fin, fin + 1 + j, fin + 1 + k]);
    }
    maillage(dest, sommets, faces, normales);
  }

  // Deux faces lissées autour d'un bord commun, avec pli et épaisseur au centre.
  // Le bord vif sépare les normales du dessus et du dessous de la feuille.
  function feuille(dest, sol, x, z, longueur, largeur, angle, courbure, fin, fragment) {
    const contour = fin ? [[0, -0.5], [0.46, 0], [0, 0.5], [-0.42, 0]] :
      fragment ? [[-0.18, -0.5], [0.47, 0.16], [-0.4, 0.45]] :
        [[0.08, -0.5], [0.31, -0.26], [0.48, 0.14], [-0.04, 0.5], [-0.32, 0.26], [-0.43, -0.16]];
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const bord = contour.map(([u, v]) => {
      const px = x + u * largeur * ca - v * longueur * sa;
      const pz = z + u * largeur * sa + v * longueur * ca;
      return [px, sol(px, pz) + 0.004 + courbure * (v * v * 4 + Math.max(0, u) * 0.65), pz];
    });
    for (let cote = 0; cote < 2; cote++) {
      const sommets = [[x, sol(x, z) + (cote ? 0.0045 : 0.0055) + courbure * 0.55, z], ...bord];
      const faces = [];
      for (let j = 0; j < bord.length; j++) {
        const a = j + 1, b = (j + 1) % bord.length + 1;
        faces.push(cote ? [0, a, b] : [0, b, a]);
      }
      maillage(dest, sommets, faces);
    }
  }

  function brin(dest, sol, x, z, angle, hauteur, largeur, inclinaison) {
    const dx = Math.cos(angle), dz = Math.sin(angle), y = sol(x, z) + 0.002;
    const bord = [[x, y, z],
      [x + dx * inclinaison * 0.5 - dz * largeur, y + hauteur * 0.5, z + dz * inclinaison * 0.5 + dx * largeur],
      [x + dx * inclinaison, y + hauteur, z + dz * inclinaison],
      [x + dx * inclinaison * 0.5 + dz * largeur, y + hauteur * 0.5, z + dz * inclinaison * 0.5 - dx * largeur]];
    // Fuseau fermé à section en losange : huit triangles, arêtes très fines.
    const centre = [x + dx * inclinaison * 0.5, y + hauteur * 0.5, z + dz * inclinaison * 0.5];
    const normal = unit([dx * hauteur, -inclinaison, dz * hauteur]);
    const sommets = [centre.map((q, k) => q + normal[k] * largeur * 0.35),
      centre.map((q, k) => q - normal[k] * largeur * 0.35), ...bord];
    const faces = [];
    for (let j = 0; j < 4; j++) {
      const a = 2 + j, b = 2 + (j + 1) % 4;
      faces.push([0, b, a], [1, a, b]);
    }
    maillage(dest, sommets, faces);
  }

  function creer(options) {
    options = options || {};
    const graine = Number.isFinite(options.graine) ? options.graine >>> 0 : 1847;
    const loin = options.niveau === 1;
    const terre = piece('terre', 25.125, TERRE), mottes = piece('mottes', 25.125, TERRE);
    const racines = piece('racines', 26.25, RACINES), cailloux = piece('cailloux', 23, PIERRE);
    const litiere = piece('litiere', 27.25, FEUILLES), touffes = piece('touffes', 27.25, FEUILLES);
    const r = (id, canal) => tirage(graine, id, canal);

    function hauteur(x, z) {
      const montee = smooth(clamp(z / 3.7, 0, 1));
      const retombee = smooth(clamp((z - 3.7) / 1.3, 0, 1));
      const enveloppe = Math.min(smooth(clamp(z / 0.7, 0, 1)), montee * 4);
      return 0.872 * montee - 0.025 * retombee + enveloppe * (
        0.10 * (1 - montee) * bruit(graine, x, z, 3, 0.7, 1) +
        0.012 * bruit(graine, x, z, 6, 0.9, 2) +
        0.006 * bruit(graine, x, z, 18, 2.1, 3) +
        (0.009 + 0.028 * (1 - montee)) * bruit(graine, x, z, 32, 6, 4));
    }

    function normale(x, z) {
      const d = 0.001;
      return unit([-(hauteur(x + d, z) - hauteur(x - d, z)) / (2 * d), 1,
        -(hauteur(x, z + d) - hauteur(x, z - d)) / (2 * d)]);
    }

    const sommets = [], normales = [], colonnes = [], faces = [], bandes = [];
    const nx = loin ? 12 : 48;
    const profilFin = [];
    for (let j = 0; j < PROFIL.length - 1; j++) {
      for (let k = 0; k < 3; k++) profilFin.push(PROFIL[j] + (PROFIL[j + 1] - PROFIL[j]) * k / 3);
    }
    profilFin.push(5);
    for (let i = 0; i <= nx; i++) {
      const x = -4 + 8 * i / nx;
      const profil = loin || i === 0 || i === nx ? PROFIL : profilFin;
      colonnes.push(profil.map(z => {
        const index = sommets.length;
        sommets.push([x, hauteur(x, z), z]);
        normales.push(normale(x, z));
        return index;
      }));
    }
    for (let i = 0; i < nx; i++) {
      const a = colonnes[i], b = colonnes[i + 1], bande = [];
      let j = 0, k = 0;
      const ajoute = f => { faces.push(f); bande.push(f); };
      while (j + 1 < a.length || k + 1 < b.length) {
        const za = j + 1 < a.length ? sommets[a[j + 1]][2] : Infinity;
        const zb = k + 1 < b.length ? sommets[b[k + 1]][2] : Infinity;
        if (za === zb) {
          if ((i + j) % 2) {
            ajoute([a[j], a[j + 1], b[k]]); ajoute([a[j + 1], b[k + 1], b[k]]);
          } else {
            ajoute([a[j], a[j + 1], b[k + 1]]); ajoute([a[j], b[k + 1], b[k]]);
          }
          j++; k++;
        } else if (za < zb) { ajoute([a[j], a[j + 1], b[k]]); j++; }
        else { ajoute([a[j], b[k + 1], b[k]]); k++; }
      }
      bandes.push(bande);
    }
    maillage(terre, sommets, faces, normales);

    // Appui sur les triangles effectivement renvoyés, même au niveau distant :
    // pas de feuilles en suspension au-dessus d'une approximation plus grossière.
    function sol(x, z) {
      const bande = bandes[clamp(Math.floor((x + 4) * nx / 8), 0, nx - 1)];
      for (const f of bande) {
        const [a, b, c] = f.map(i => sommets[i]);
        if (z < Math.min(a[2], b[2], c[2]) - 1e-8 || z > Math.max(a[2], b[2], c[2]) + 1e-8) continue;
        const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den;
        const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
        if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) return u * a[1] + v * b[1] + (1 - u - v) * c[1];
      }
      return hauteur(x, z);
    }

    for (let i = 0; i < 5; i++) {
      const x = -2.72 + i * 1.36 + (r(i, 10) - 0.5) * 0.4;
      const z = 2.4 + r(i, 11) * 1.85, longueur = Math.min(z - 0.65, 1.05 + r(i, 12) * 1.4);
      const derive = (r(i, 13) - 0.5) * 0.72, phase = r(i, 14) * TAU;
      const rayon = 0.017 + r(i, 15) * 0.012;
      const rayonA = t => rayon * (1 - 0.91 * t) * (1 + 0.09 * Math.sin(t * 19 + phase));
      const chemin = t => {
        const px = x + derive * t + 0.075 * Math.sin(t * 8 + phase) * Math.sin(Math.PI * t);
        const pz = z - longueur * t;
        return [px, sol(px, pz) - rayonA(t) * (0.4 + 0.2 * Math.cos(t * 11)), pz];
      };
      tube(racines, chemin, rayonA, loin ? 4 : 10, loin ? 4 : 6);
      for (let j = 0; j < 2; j++) {
        const t0 = 0.26 + j * 0.28, p = chemin(t0), signe = j ? 1 : -1;
        const portee = 0.35 + r(i, 17 + j) * 0.3;
        const rayonB = t => rayonA(t0) * 0.63 * (1 - t * 0.92);
        const branche = t => {
          const px = p[0] + signe * portee * t + 0.025 * Math.sin(t * 7) * t;
          const pz = p[2] - t * (0.45 + r(i, 20 + j) * 0.38);
          return [px, sol(px, pz) - rayonB(t) * 0.4, pz];
        };
        tube(racines, branche, rayonB, loin ? 2 : 5, loin ? 3 : 5);
      }
    }

    for (let i = 0; i < (loin ? 3 : 14); i++) {
      const x = -3.64 + r(i, 30) * 7.28, z = 0.72 + r(i, 31) * 3.7;
      motte(mottes, sol, graine, 100 + i, x, z, 0.055 + r(i, 32) * 0.08,
        0.024 + r(i, 33) * 0.028, 0.045 + r(i, 34) * 0.075, loin ? 4 : 8, r(i, 35) * TAU);
    }
    for (let i = 0; i < (loin ? 3 : 12); i++) {
      const x = -3.65 + r(i, 40) * 7.3, z = 0.38 + Math.pow(r(i, 41), 1.8) * 4.1;
      motte(cailloux, sol, graine, 200 + i, x, z, 0.032 + r(i, 42) * 0.065,
        0.018 + r(i, 43) * 0.035, 0.032 + r(i, 44) * 0.06, loin ? 4 : 8, r(i, 45) * TAU);
    }
    for (let i = 0; i < (loin ? 16 : 180); i++) {
      // Petites accumulations, zones dégagées entre elles, priorité au pied.
      const amas = i % 7, cx = -3.25 + r(amas, 50) * 6.5;
      const x = clamp(cx + (r(i, 51) - 0.5) * 1.75, -3.78, 3.78);
      const z = 0.18 + Math.pow(r(i, 52), 1.65) * 4.55;
      const fragment = i >= 80;
      const longueur = fragment ? 0.024 + Math.pow(r(i, 53), 2) * 0.055 : 0.07 + r(i, 53) * 0.14;
      const largeur = longueur * (0.38 + r(i, 54) * 0.27);
      const courbure = Math.pow(r(i, 56), 3) * (fragment ? 0.004 : 0.018);
      feuille(litiere, sol, x, z, longueur, largeur, r(i, 55) * TAU, courbure, loin, fragment);
    }
    for (let i = 0; i < (loin ? 4 : 12); i++) {
      const x = -3.55 + r(i, 60) * 7.1, z = 0.32 + r(i, 61) * 4.25;
      for (let j = 0; j < (loin ? 1 : 5); j++) {
        const a = r(i * 5 + j, 62) * TAU;
        brin(touffes, sol, x + Math.cos(a) * 0.012, z + Math.sin(a) * 0.012, a,
          0.085 + r(i * 5 + j, 63) * 0.12, 0.0025 + r(i * 5 + j, 64) * 0.0025,
          0.025 + r(i * 5 + j, 65) * 0.075);
      }
    }
    return [terre, mottes, racines, cailloux, litiere, touffes];
  }

  B.poste['talus'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
