(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Eau seule, en mètres. L'éclairage de la scène fournit les reflets dorés.
  // L'axe définit une chaussée sans dévers : altitude interpolée entre stations.
  // Les deux niveaux gardent toutes les stations, même aux ruptures de pente.
  const PI = Math.PI, EPS = 1e-10, BORD = 0.00015;
  const melange = (a, b, t) => a + (b - a) * t;
  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let n = Math.imul(s ^ (s >>> 15), 1 | s);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  function preparer(points) {
    if (!Array.isArray(points) || points.length < 2) return null;
    const p = [], s = [0], t = [], n = [];
    for (const q of points) {
      if (!Array.isArray(q) || q.length < 3 || !q.slice(0, 3).every(Number.isFinite)) return null;
      const a = p[p.length - 1];
      if (a && Math.hypot(q[0] - a[0], q[2] - a[2]) < 1e-7) {
        if (Math.abs(q[1] - a[1]) > 1e-7) return null;
        continue;
      }
      p.push(q.slice(0, 3));
    }
    if (p.length < 2) return null;
    for (let i = 1; i < p.length; i++) {
      const dx = p[i][0] - p[i - 1][0], dz = p[i][2] - p[i - 1][2];
      const l = Math.hypot(dx, dz);
      s.push(s[i - 1] + l); t.push([dx / l, dz / l]);
    }
    for (let i = 0; i < p.length; i++) {
      const a = t[Math.max(0, i - 1)], b = t[Math.min(t.length - 1, i)];
      const dx = a[0] + b[0], dz = a[1] + b[1], l = Math.hypot(dx, dz);
      if (l < 1e-6) return null;
      n.push([-dz / l, dx / l]);
    }
    const longueur = s[s.length - 1];
    if (!Number.isFinite(longueur) || longueur < 0.5) return null;
    function segment(u) {
      let a = 0, b = s.length - 1;
      while (b - a > 1) {
        const m = (a + b) >>> 1;
        if (s[m] <= u) a = m; else b = m;
      }
      return Math.min(a, p.length - 2);
    }
    return { s, longueur,
      tourner(u) {
        const i = segment(u), a = t[Math.max(0, i - 1)], b = t[Math.min(t.length - 1, i + 1)];
        return a[0] * b[1] - a[1] * b[0];
      },
      poser(u, d, h) {
        const i = segment(u), f = (u - s[i]) / (s[i + 1] - s[i]);
        return [melange(p[i][0], p[i + 1][0], f) + d * melange(n[i][0], n[i + 1][0], f),
          melange(p[i][1], p[i + 1][1], f) + h,
          melange(p[i][2], p[i + 1][2], f) + d * melange(n[i][1], n[i + 1][1], f)];
      }
    };
  }

  const orientation = (a, b, c) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
  function croise(a, b, c, d) {
    const ab = orientation(a, b, c), ac = orientation(a, b, d);
    const cd = orientation(c, d, a), ce = orientation(c, d, b);
    return ((ab > EPS && ac < -EPS) || (ab < -EPS && ac > EPS)) &&
      ((cd > EPS && ce < -EPS) || (cd < -EPS && ce > EPS));
  }
  function contient(poly, p) {
    let dedans = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[2] > p[2]) !== (b[2] > p[2]) &&
          p[0] < (b[0] - a[0]) * (p[2] - a[2]) / (b[2] - a[2]) + a[0]) dedans = !dedans;
    }
    return dedans;
  }
  function seTouchent(a, b) {
    if (a.boite[0] >= b.boite[2] || b.boite[0] >= a.boite[2] ||
        a.boite[1] >= b.boite[3] || b.boite[1] >= a.boite[3]) return false;
    for (let i = 0; i < a.contour.length; i++) {
      for (let j = 0; j < b.contour.length; j++) {
        if (croise(a.contour[i], a.contour[(i + 1) % a.contour.length],
          b.contour[j], b.contour[(j + 1) % b.contour.length])) return true;
      }
    }
    return contient(a.contour, b.contour[0]) || contient(b.contour, a.contour[0]);
  }

  function sections(axe, f, niveau) {
    const s = [f.a, (f.a + f.b) / 2, f.b];
    // Couper exactement aux stations : pas de facette qui traverse un changement d'altitude.
    for (const u of axe.s) if (u > f.a + 1e-7 && u < f.b - 1e-7) s.push(u);
    if (niveau === 0) {
      const nb = Math.max(4, Math.ceil((f.b - f.a) / (f.petite ? 0.22 : 0.65)));
      for (let i = 1; i < nb; i++) s.push(melange(f.a, f.b, i / nb));
    }
    return s.sort((a, b) => a - b).filter((u, i, liste) => !i || u - liste[i - 1] > 1e-7);
  }
  function forme(axe, f) {
    const lignes = f.sections.map((s, i, liste) => {
      const t = (s - f.a) / (f.b - f.a);
      const enveloppe = i === 0 || i === liste.length - 1 ? 0 : Math.pow(Math.sin(PI * t), 0.40);
      const derive = 0.035 * f.largeur * (Math.sin(2 * PI * t + f.phase) - Math.sin(f.phase));
      const court = f.b - f.a < 2, moyen = f.b - f.a < 6;
      const gauche = enveloppe * (court ? 0.97 + 0.03 * Math.sin(2 * PI * t + f.phase) :
        moyen ? 0.87 + 0.08 * Math.sin(2 * PI * t + f.phase) + 0.05 * Math.sin(4 * PI * t + f.phase) :
          0.72 + 0.18 * Math.sin(4 * PI * t + f.phase) + 0.10 * Math.sin(8 * PI * t + f.phase));
      const droite = enveloppe * (court ? 0.97 + 0.03 * Math.cos(2 * PI * t - f.phase) :
        moyen ? 0.87 + 0.08 * Math.cos(2 * PI * t - f.phase) + 0.05 * Math.sin(4 * PI * t - f.phase) :
          0.72 + 0.16 * Math.cos(6 * PI * t + f.phase) + 0.12 * Math.sin(10 * PI * t - f.phase));
      return [s, f.d + derive - f.largeur * gauche / 2, f.d + derive + f.largeur * droite / 2];
    });
    const contour = lignes.map(q => axe.poser(q[0], q[1], 0));
    for (let i = lignes.length - 2; i > 0; i--) contour.push(axe.poser(lignes[i][0], lignes[i][2], 0));
    let aire = 0;
    const origine = contour[0], boite = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < contour.length; i++) {
      const p = contour[i];
      aire += orientation(origine, p, contour[(i + 1) % contour.length]);
      boite[0] = Math.min(boite[0], p[0]); boite[1] = Math.min(boite[1], p[2]);
      boite[2] = Math.max(boite[2], p[0]); boite[3] = Math.max(boite[3], p[2]);
    }
    return { lignes, contour, boite, aire: Math.abs(aire) / 2 };
  }

  function mailler(axe, f, dessin) {
    const sommets = [], normales = [], faces = [], rangees = [];
    function sommet(p) { sommets.push(p); normales.push([0, 0, 0]); return sommets.length - 1; }
    for (const q of dessin.lignes) {
      if (q[2] - q[1] < EPS) {
        const i = sommet(axe.poser(q[0], q[1], BORD)); rangees.push([i, i, i, i]);
      } else {
        const biseau = Math.min(0.065, (q[2] - q[1]) * 0.12);
        const h = f.hauteur + 0.00006 * Math.sin((q[0] - f.a) * 1.7 + f.phase);
        rangees.push([sommet(axe.poser(q[0], q[1], BORD)), sommet(axe.poser(q[0], q[1] + biseau, h)),
          sommet(axe.poser(q[0], q[2] - biseau, h)), sommet(axe.poser(q[0], q[2], BORD))]);
      }
    }
    let valide = true;
    function triangle(a, b, c) {
      if (a === b || b === c || c === a) return;
      const p = sommets[a], q = sommets[b], r = sommets[c];
      const u = q.map((v, k) => v - p[k]), v = r.map((v, k) => v - p[k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      // Une face retournée signale un ruban replié : ne pas masquer le défaut en inversant ses sommets.
      if (n[1] <= 1e-12) { valide = false; return; }
      faces.push([a, b, c]);
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) normales[i][k] += n[k];
    }
    for (let i = 1; i < rangees.length; i++) {
      const a = rangees[i - 1], b = rangees[i];
      for (let j = 0; j < 3; j++) { triangle(a[j], b[j + 1], b[j]); triangle(a[j], a[j + 1], b[j + 1]); }
    }
    if (!valide) return null;
    for (let i = 0; i < dessin.contour.length; i++) {
      for (let j = i + 2; j < dessin.contour.length; j++) {
        if (i === 0 && j === dessin.contour.length - 1) continue;
        if (croise(dessin.contour[i], dessin.contour[(i + 1) % dessin.contour.length],
          dessin.contour[j], dessin.contour[(j + 1) % dessin.contour.length])) return null;
      }
    }
    for (const n of normales) {
      const l = Math.hypot(n[0], n[1], n[2]);
      if (!Number.isFinite(l) || l < 1e-15) return null;
      for (let k = 0; k < 3; k++) n[k] /= l;
    }
    return { nom: f.nom, tri: faces.map(([a, b, c]) => [sommets[a], sommets[b], sommets[c], normales[a], normales[b], normales[c]]),
      mat: 16, couleur: [0.030, 0.028, 0.026], groupe: 'flaques' };
  }

  B.poste['flaques'] = {
    creer(options) {
      options = options || {};
      const largeur = options.largeur === undefined ? 8 : options.largeur;
      if (!Number.isFinite(largeur) || largeur <= 0) return [];
      const axe = preparer(options.points);
      if (!axe) return [];
      const niveau = options.niveau >= 1 ? 1 : 0, alea = hasard(Number.isFinite(options.graine) ? options.graine : 1);
      const budget = Math.floor(axe.longueur * (niveau ? 12 : 60));
      const pieces = [], occupation = new Map(), maille = Math.max(8, largeur), demi = largeur / 2;
      let triangles = 0;
      function cases(boite) {
        const cles = [];
        for (let x = Math.floor(boite[0] / maille); x <= Math.floor(boite[2] / maille); x++) {
          for (let z = Math.floor(boite[1] / maille); z <= Math.floor(boite[3] / maille); z++) cles.push(x + ':' + z);
        }
        return cles;
      }
      function ajouter(f) {
        const dessin = forme(axe, f), cles = cases(dessin.boite), voisins = new Set();
        for (const cle of cles) for (const v of occupation.get(cle) || []) voisins.add(v);
        for (const v of voisins) if (seTouchent(dessin, v)) return;
        const piece = mailler(axe, f, dessin);
        if (!piece || !piece.tri.length || triangles + piece.tri.length > budget) return;
        triangles += piece.tri.length; pieces.push(piece);
        for (const cle of cles) {
          if (!occupation.has(cle)) occupation.set(cle, []);
          occupation.get(cle).push(dessin);
        }
      }
      function definir(nom, a, b, d, w, petite, hauteur) {
        const f = { nom, a, b, d, largeur: w, petite, hauteur, phase: alea() * 2 * PI };
        f.sections = sections(axe, f, niveau); return f;
      }
      // Cellules de longueurs inégales, espaces secs entre les nappes : aucune grille visible.
      const nombre = Math.max(1, Math.floor(axe.longueur / 14)), bornes = [0];
      for (let i = 1; i < nombre; i++) bornes.push(axe.longueur * (i + (alea() - 0.5) * 0.3) / nombre);
      bornes.push(axe.longueur);
      const principales = [], satellites = [];
      for (let i = 0; i < nombre; i++) {
        const debut = bornes[i], longueur = bornes[i + 1] - debut, courbe = axe.tourner(debut + longueur / 2);
        const cote = Math.abs(courbe) > 1e-5 ? Math.sign(courbe) : (alea() < 0.5 ? -1 : 1);
        const traces = [], petites = [], etroit = largeur < 5;
        if (largeur >= 2) for (const c of [-1, 1]) {
          const a = debut + longueur * (0.035 + alea() * 0.10), b = debut + longueur * (0.87 + alea() * 0.09);
          traces.push(definir('poste-flaques-trace-' + (c < 0 ? 'g-' : 'd-') + i, a, b, c * 0.85,
            Math.min(0.58, largeur * 0.07) * (0.84 + alea() * 0.16), false, 0.0019 + alea() * 0.0006));
        }
        const limite = etroit ? 0 : 1.23, marge = Math.min(0.16, largeur * 0.04);
        // Sur une route étroite, l'espace entre les roues accueille la nappe principale.
        const disponible = etroit ? (traces.length ? 2 * (0.85 - Math.min(0.58, largeur * 0.07) * 0.57 - 0.06) :
          largeur - 2 * marge) : demi - marge - limite;
        const centre = etroit ? 0 : cote * (limite + disponible * (0.48 + alea() * 0.04));
        const debutNappe = longueur < 8 ? 0.10 : 0.15 + alea() * 0.05;
        const finNappe = longueur < 8 ? 0.94 : 0.85 + alea() * 0.04;
        const grande = definir('poste-flaques-nappe-' + i, debut + longueur * debutNappe,
          debut + longueur * finNappe, centre, disponible * 0.84, false, 0.0030 + alea() * 0.0011);
        for (let k = 0; k < (longueur >= 8 ? 2 : 1); k++) {
          const position = k === 0 ? 0.025 + alea() * 0.055 : 0.92 + alea() * 0.025;
          const l = longueur * (0.022 + alea() * 0.012), a = debut + longueur * position;
          const d = centre + (alea() - 0.5) * disponible * 0.45;
          petites.push(definir('poste-flaques-perle-' + i + '-' + k, a, Math.min(debut + longueur * 0.99, a + l),
            d, Math.min(0.46, disponible * 0.32) * (0.65 + alea() * 0.35), true, 0.0011 + alea() * 0.0007));
        }
        const fixe = traces.concat(petites).reduce((s, f) => s + forme(axe, f).aire, 0);
        const cible = Math.max(0, longueur * largeur * 0.15 - fixe);
        let bas = 0, haut = grande.largeur;
        // Réglage sur l'aire réelle XZ ; le virage intérieur raccourcit les nappes.
        for (let k = 0; k < 18; k++) {
          grande.largeur = (bas + haut) / 2;
          if (forme(axe, grande).aire < cible) bas = grande.largeur; else haut = grande.largeur;
        }
        grande.largeur = (bas + haut) / 2;
        // Quelques petites poches latérales, dans les creux du contour, rompent l'alignement des perles.
        if (longueur >= 8) {
          const lignes = forme(axe, grande).lignes;
          for (let k = 0; k < 2; k++) {
            const q = lignes[Math.max(1, Math.min(lignes.length - 2,
              Math.floor(lignes.length * (0.22 + alea() * 0.56))))];
            const cotePerle = k === 0 ? -1 : 1, w = Math.min(0.26, disponible * 0.15) * (0.7 + alea() * 0.3);
            const d = q[cotePerle < 0 ? 1 : 2] + cotePerle * (0.06 + w * 0.6);
            if (Math.abs(d) + w * 0.57 > demi - marge || (!etroit && Math.abs(d) - w * 0.57 < limite)) continue;
            const l = Math.min(longueur * 0.05, 0.35 + alea() * 0.35);
            petites.push(definir('poste-flaques-perle-' + i + '-' + (k + 2), q[0] - l / 2, q[0] + l / 2,
              d, w, true, 0.0011 + alea() * 0.0007));
          }
        }
        principales.push(...traces, grande); satellites.push(...petites);
      }
      // Priorité aux surfaces utiles ; les perles cèdent la place si un petit tronçon serre le budget.
      // Un axe qui se recoupe peut perdre de la couverture : conserver seulement la géométrie valide.
      for (const f of principales.concat(satellites)) ajouter(f);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
