/* BITUME — collines boisées du fond, géométrie originale et déterministe.
   Mètres, y vertical ; secteur est un azimut en radians : 0 = +x, pi/2 = +z.
   rayon situe la première crête (420 m), les autres suivent les rapports 620/420
   et 900/420. hauteur est le plafond des cimes (120 m). Chaque couronne est
   fermée, avec ses pieds à -12 m ; elle se place autour du centre du circuit.
   Les trois plans gardent chacun une seule matière/couleur, en espace linéaire.
   Le raccord 360° réutilise les sommets : aucune couture ni panneau croisé. */
(function (B) {
  'use strict';

  const TAU = Math.PI * 2;
  const DEMI_CREUX = 12.5 * Math.PI / 180;
  const COULEURS = [[0.060, 0.066, 0.022], [0.085, 0.086, 0.045], [0.125, 0.120, 0.095]];
  const RANGS = [-1, -0.9, -0.8, -0.7, -0.6, -0.5, -0.4, -0.3, -0.2, -0.1, 0, 0.25, 0.62, 1];
  const DENSITES = [128, 256, 256, 256, 256, 256, 256, 256, 256, 512, 1024, 256, 128, 128];

  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => typeof x === 'number' && Number.isFinite(x) ? x : defaut;
  const modulo = (x, n) => ((x % n) + n) % n;
  const unitaire = n => {
    const l = Math.hypot(n[0], n[1], n[2]);
    return [n[0] / l, n[1] / l, n[2] / l];
  };

  // Hachage entier, indépendant de tout état global et de l'ordre des appels.
  function hasard(i, sel) {
    let h = Math.imul(i ^ sel, 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Bruit périodique C2 : les grandes crêtes n'ont pas de pointes en dents de scie.
  function bruit(a, nombre, sel) {
    const u = modulo(a / TAU, 1) * nombre;
    const i = Math.floor(u), t = u - i;
    const s = t * t * t * (t * (t * 6 - 15) + 10);
    return hasard(i, sel) * (1 - s) + hasard((i + 1) % nombre, sel) * s;
  }

  function construire(plan, graine, rayon, hauteur, secteur) {
    const R = rayon * [1, 620 / 420, 900 / 420][plan];
    const largeur = R * 0.22;
    const sel = (graine ^ Math.imul(plan + 1, 0x9e3779b9)) >>> 0;
    const bas = Math.min(35, hauteur - 6), amplitude = hauteur - 6 - bas;
    const niveaux = [[0.02, 0.22], [0.29, 0.62], [0.85, 1]][plan];
    const cimes = [192, 256, 320][plan];
    const points = [], faces = [], anneaux = [];

    function crete(a) {
      const relief = 0.60 * bruit(a + 0.41, 7, sel)
        + 0.28 * bruit(a - 0.72, 13, sel ^ 1853)
        + 0.12 * bruit(a + 1.37, 23, sel ^ 5399);
      const h = bas + amplitude * (niveaux[0] + (niveaux[1] - niveaux[0]) * relief);
      const d = Math.abs(modulo(a - secteur + Math.PI, TAU) - Math.PI);
      // Fenêtre compacte : 25 degrés au total, les trois plans restent continus.
      const creux = d < DEMI_CREUX ? 0.5 + 0.5 * Math.cos(Math.PI * d / DEMI_CREUX) : 0;
      return h + (bas - h) * creux;
    }

    function canopee(a, t) {
      // Frange de petites cimes, arrondies et hautes de 2 à 6 m.
      const u = modulo(a / TAU * cimes + 0.3 * bruit(a, 31, sel), cimes);
      const k = Math.floor(u), f = u - k;
      const frange = 2 + (1 + 3 * hasard(k, sel ^ 911)) * Math.sin(Math.PI * f) ** 2;
      // Sur la pente, les houppiers sont des dômes elliptiques en deux dimensions.
      // Positions, largeurs et hauteurs varient par bosquet. Les rangs décalés
      // ne prolongent donc pas les petites cimes en cannelures jusqu'au pied.
      const nombre = [88, 128, 176][plan];
      let masse = 0;
      for (let rang = 0; rang < 6; rang++) {
        const cle = sel ^ Math.imul(rang + 1 + (t > 0 ? 7 : 0), 1223);
        const v = modulo(a / TAU * nombre + hasard(rang, sel ^ 1553), nombre);
        const cellule = Math.floor(v);
        for (let voisin = -1; voisin <= 1; voisin++) {
          const index = cellule + voisin, hache = modulo(index, nombre);
          const centre = index + 0.2 + 0.6 * hasard(hache, cle);
          const transversal = 0.12 + rang * 0.16 + 0.05 * (hasard(hache, cle ^ 683) - 0.5);
          const dx = (v - centre) / (0.54 + 0.20 * hasard(hache, cle ^ 197));
          const dz = (Math.abs(t) - transversal) / 0.14;
          const d2 = dx * dx + dz * dz;
          if (d2 < 1) masse = Math.max(masse, (3 + 3 * hasard(hache, cle ^ 391)) * (1 - d2) ** 1.2);
        }
      }
      const bord = Math.exp(-t * t / 0.01);
      return (frange * bord + (2 + masse) * (1 - bord)) * (1 - Math.abs(t) ** 4);
    }

    for (let j = 0; j < RANGS.length; j++) {
      const t = RANGS[j], n = DENSITES[j], anneau = [];
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n;
        const ondulation = largeur * 0.095 * (2 * bruit(a + 0.4, 9, sel ^ 733) - 1);
        const r = R + largeur * t + ondulation * (1 - t * t);
        const profil = Math.cos(t * Math.PI / 2) ** 2.05;
        const y = j === 0 || j === RANGS.length - 1 ? -12
          : Math.min(hauteur, -12 + (crete(a) + 12) * profil + canopee(a, t));
        anneau.push(points.length);
        points.push([r * Math.cos(a), y, r * Math.sin(a)]);
      }
      anneaux.push(anneau);
    }

    // Couture entre anneaux de densités différentes. Toutes les arêtes sont
    // partagées, même aux transitions 128/256/512/1024 et au retour de 2pi à zéro.
    function relier(interieur, exterieur, dessous) {
      const m = interieur.length, n = exterieur.length;
      let i = 0, j = 0;
      function face(a, b, c) { faces.push(dessous ? [a, c, b] : [a, b, c]); }
      while (i < m || j < n) {
        const a = interieur[i % m], b = exterieur[j % n];
        const prochainI = (i + 1) * n, prochainJ = (j + 1) * m;
        if (prochainI === prochainJ) {
          const c = interieur[(i + 1) % m], d = exterieur[(j + 1) % n];
          face(a, c, b); face(c, d, b); i++; j++;
        } else if (prochainI < prochainJ) {
          face(a, interieur[(i + 1) % m], b); i++;
        } else {
          face(a, exterieur[(j + 1) % n], b); j++;
        }
      }
    }

    for (let j = 0; j < anneaux.length - 1; j++) relier(anneaux[j], anneaux[j + 1], false);
    relier(anneaux[0], anneaux[anneaux.length - 1], true);

    const sommes = points.map(() => [0, 0, 0]), incidentes = points.map(() => []);
    for (const f of faces) {
      const a = points[f[0]], b = points[f[1]], c = points[f[2]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const k of f) {
        incidentes[k].push(n);
        for (let axe = 0; axe < 3; axe++) sommes[k][axe] += n[axe];
      }
    }
    // Normale commune aux coins de chaque sommet, y compris à la couture.
    // Sous le sol, une normale de rive évite d'aplatir les pieds contre le fond.
    for (const j of [0, anneaux.length - 1]) for (const k of anneaux[j]) {
      const p = points[k], r = Math.hypot(p[0], p[2]), sens = j === 0 ? -1 : 1;
      sommes[k] = [sens * p[0] / r, -1e-6, sens * p[2] / r];
    }
    const normales = sommes.map((s, k) => {
      // Aux petits rayons, un houppier de 6 m peut être très pentu. Relever
      // seulement la normale moyenne nécessaire pour rester dans l'hémisphère
      // de chacune des faces incidentes, sans casser le lissage aux sommets.
      const n = unitaire(s);
      if (points[k][1] > -12) for (const f of incidentes[k]) {
        const dot = n[0] * f[0] + n[1] * f[1] + n[2] * f[2];
        if (dot <= 0) n[1] += -dot / f[1] + 1e-6;
      }
      return unitaire(n);
    });
    return {
      nom: 'poste-lointains-plan-' + (plan + 1),
      tri: faces.map(f => [points[f[0]], points[f[1]], points[f[2]], normales[f[0]], normales[f[1]], normales[f[2]]]),
      mat: plan === 2 ? 18 : 27.25,
      couleur: COULEURS[plan].slice(),
      groupe: 'lointains'
    };
  }

  B.poste = B.poste || {};
  B.poste['lointains'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const graine = fini(o.graine, 173) >>> 0;
      const rayon = borner(fini(o.rayon, 420), 200, 5000);
      const hauteur = borner(fini(o.hauteur, 120), 35, 120);
      const secteur = modulo(fini(o.secteur, 0), TAU);
      return [0, 1, 2].map(plan => construire(plan, graine, rayon, hauteur, secteur));
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
