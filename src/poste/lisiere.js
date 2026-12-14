(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Placement seulement. Distances de sécurité en XZ ; distance = abscisse 3D de
  // la projection la plus proche sur TOUT le tracé, utilisable pour l'affichage.
  // rang : 0 = 5,5..9 m du bord, puis 9..18, 18..30 et 30..45 m.
  // Les callbacks doivent être purs pour conserver le déterminisme.
  const BORDS = [5.5, 9, 18, 30, 45];
  const DEFAUT = ['chene', 'hetre', 'erable'];
  const borner = (v, a, b) => Math.max(a, Math.min(b, v));

  function melanger(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return (n ^ (n >>> 16)) >>> 0;
  }
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    let h = 2166136261;
    for (const c of String(g === undefined ? 1 : g)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  }
  function aleatoire(g) {
    return function () {
      g = (g + 0x6d2b79f5) | 0;
      let n = Math.imul(g ^ (g >>> 15), g | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hachage = (x, z, g) => melanger(Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ g);

  function bruit(x, z, g) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let u = x - ix, v = z - iz;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hachage(ix, iz, g) / 4294967296, b = hachage(ix + 1, iz, g) / 4294967296;
    const c = hachage(ix, iz + 1, g) / 4294967296, d = hachage(ix + 1, iz + 1, g) / 4294967296;
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }

  // Cellules de Voronoï perturbées : les taches ne suivent ni les rangs ni la route.
  function essenceLocale(x, z, g, essences) {
    const ix = Math.floor(x / 43), iz = Math.floor(z / 43);
    let mieux = Infinity, choix = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const h = hachage(ix + dx, iz + dz, g);
      const px = (ix + dx + .2 + .6 * (h & 65535) / 65536) * 43;
      const pz = (iz + dz + .2 + .6 * (h >>> 16) / 65536) * 43;
      const d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < mieux) { mieux = d2; choix = melanger(h) % essences.length; }
    }
    return essences[choix];
  }

  function planter(options = {}) {
    const o = options || {}, points = o.points || [];
    const largeur = o.largeur === undefined ? 8 : o.largeur;
    // bords : mêmes quatre rangs, posés ailleurs (rideau du fond) ; trouees false : aucune ouverture.
    const bords = Array.isArray(o.bords) && o.bords.length === 5 ? o.bords : BORDS, pres = bords[0], fond = bords[4];
    const densite = o.densite === undefined ? 1 : o.densite;
    if (!Number.isFinite(largeur) || largeur < 0) throw new RangeError('largeur doit être positive ou nulle');
    if (!Number.isFinite(densite) || densite < 0) throw new RangeError('densite doit être positive ou nulle');
    if (!Array.isArray(points)) throw new TypeError('points doit être un tableau');
    if (o.sol !== undefined && typeof o.sol !== 'function') throw new TypeError('sol doit être une fonction');
    if (o.interdits !== undefined && typeof o.interdits !== 'function') throw new TypeError('interdits doit être une fonction');
    if (points.length < 2 || densite === 0) return [];
    const essences = o.essences === undefined ? DEFAUT : o.essences;
    if (!Array.isArray(essences) || !essences.length) return [];
    const ferme = !!o.ferme, g = graineEntiere(o.graine), hasard = aleatoire(g);
    const demi = largeur / 2, portee = demi + fond, securite2 = (demi + pres) ** 2;
    let xmin = Infinity, xmax = -Infinity, zmin = Infinity;
    for (const p of points) {
      if (!p || p.length < 3 || !p.every(Number.isFinite)) throw new TypeError('point [x,y,z] non fini');
      xmin = Math.min(xmin, p[0]); xmax = Math.max(xmax, p[0]); zmin = Math.min(zmin, p[2]);
    }

    // Deux grilles distinctes : segments de piste (16 m), disques plantés (7 m).
    // Marge double : la recherche autour d'un candidat peut dépasser la lisière.
    const marge = 2 * portee + 16;
    function grille(pas) {
      return { pas, ox: xmin - marge, oz: zmin - marge,
        nx: Math.ceil((xmax - xmin + 2 * marge) / pas) + 2, cases: new Map() };
    }
    function ajouter(gr, x, z, valeur) {
      const cle = Math.floor((x - gr.ox) / gr.pas) + Math.floor((z - gr.oz) / gr.pas) * gr.nx;
      const cellule = gr.cases.get(cle);
      if (cellule) cellule.push(valeur); else gr.cases.set(cle, [valeur]);
    }
    const piste = grille(16), foret = grille(7), segments = [];
    let longueur = 0;
    for (let i = 0; i < points.length - 1 + Number(ferme); i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const horizontal = Math.hypot(dx, dz);
      if (horizontal < 1e-9) continue;
      // Même les tracés peu échantillonnés restent linéaires à indexer : pas de
      // rectangle géant parcouru pour un long segment diagonal.
      const n = Math.ceil(horizontal / 16), taille = Math.hypot(dx, dy, dz) / n;
      for (let j = 0; j < n; j++) {
        const seg = { x: a[0] + dx * j / n, y: a[1] + dy * j / n, z: a[2] + dz * j / n,
          dx: dx / n, dy: dy / n, dz: dz / n, taille, s: longueur,
          tx: dx / horizontal, tz: dz / horizontal, courbe: 0 };
        seg.norme2 = seg.dx * seg.dx + seg.dz * seg.dz;
        const id = segments.length; segments.push(seg); longueur += taille;
        const x0 = Math.floor((Math.min(seg.x, seg.x + seg.dx) - piste.ox) / piste.pas);
        const x1 = Math.floor((Math.max(seg.x, seg.x + seg.dx) - piste.ox) / piste.pas);
        const z0 = Math.floor((Math.min(seg.z, seg.z + seg.dz) - piste.oz) / piste.pas);
        const z1 = Math.floor((Math.max(seg.z, seg.z + seg.dz) - piste.oz) / piste.pas);
        for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
          const cle = ix + iz * piste.nx, cellule = piste.cases.get(cle);
          if (cellule) cellule.push(id); else piste.cases.set(cle, [id]);
        }
      }
    }
    if (!segments.length) return [];
    function segmentA(s) {
      s = ferme ? ((s % longueur) + longueur) % longueur : borner(s, 0, longueur);
      let a = 0, b = segments.length - 1;
      while (a < b) {
        const m = (a + b + 1) >>> 1;
        if (segments[m].s <= s) a = m; else b = m - 1;
      }
      return segments[a];
    }
    for (const seg of segments) {
      const s = seg.s + seg.taille / 2, avant = segmentA(s - 12), apres = segmentA(s + 12);
      seg.courbe = borner(Math.atan2(avant.tx * apres.tz - avant.tz * apres.tx,
        avant.tx * apres.tx + avant.tz * apres.tz) * 65 / Math.min(24, longueur), -1, 1);
    }

    // Ouvertures de 8..25 m, séparées par des bosquets de longueur irrégulière.
    // Chaque rive a sa phase ; la couture d'une boucle reste dans un bosquet.
    const trouees = [-1, 1].map(cote => {
      const r = aleatoire(g ^ (cote < 0 ? 0x6e624eb7 : 0x738a4f19)), liste = [];
      let s = 25 + r() * 60;
      while (s < longueur - 12.5) {
        const largeurTrouee = 8 + 17 * r(), debut = s - largeurTrouee / 2, fin = s + largeurTrouee / 2;
        if (fin > longueur - 8) break;
        liste.push({ debut, fin }); s = fin + 40 + 80 * r();
      }
      return liste;
    });
    function dansTrouee(s, cote) {
      const liste = trouees[cote < 0 ? 0 : 1];
      let a = 0, b = liste.length;
      while (a < b) { const m = (a + b) >>> 1; if (liste[m].fin < s) a = m + 1; else b = m; }
      return a < liste.length && s >= liste[a].debut && s <= liste[a].fin;
    }
    const visites = new Uint32Array(segments.length);
    let visite = 0;
    function projeter(x, z, rayon) {
      visite++;
      let d2 = (rayon + 1e-6) ** 2, meilleur = -1, tMeilleur = 0;
      const x0 = Math.floor((x - rayon - piste.ox) / piste.pas), x1 = Math.floor((x + rayon - piste.ox) / piste.pas);
      const z0 = Math.floor((z - rayon - piste.oz) / piste.pas), z1 = Math.floor((z + rayon - piste.oz) / piste.pas);
      for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
        const cellule = piste.cases.get(ix + iz * piste.nx);
        if (!cellule) continue;
        for (const id of cellule) {
          if (visites[id] === visite) continue;
          visites[id] = visite;
          const seg = segments[id];
          const t = borner(((x - seg.x) * seg.dx + (z - seg.z) * seg.dz) / seg.norme2, 0, 1);
          const dd = (x - seg.x - t * seg.dx) ** 2 + (z - seg.z - t * seg.dz) ** 2;
          if (dd < securite2) return null;
          if (dd < d2 || (dd === d2 && id < meilleur)) { d2 = dd; meilleur = id; tMeilleur = t; }
        }
      }
      return meilleur < 0 ? null : { seg: segments[meilleur], t: tMeilleur, d2 };
    }

    const arbres = [], rayons = [];
    const cible = Math.round(longueur * .44 * densite);
    // Borne déterministe : une emprise entièrement occupée termine aussi.
    // Les refus de sécurité priment toujours sur le nombre demandé.
    const essais = Math.ceil(Math.min(cible * 32, longueur * 16 + 256));
    for (let tentative = 0; tentative < essais && arbres.length < cible; tentative++) {
      const s = hasard() * longueur, coteSource = hasard() < .5 ? -1 : 1;
      if (o.trouees !== false && dansTrouee(s, coteSource)) continue;
      const tirage = hasard(), rangSource = tirage < .57 ? 0 : tirage < .79 ? 1 : tirage < .92 ? 2 : 3;
      const recul = bords[rangSource] + (bords[rangSource + 1] - bords[rangSource]) * hasard();
      const source = segmentA(s), t = (s - source.s) / source.taille, rayonRoute = demi + recul;
      const x = source.x + t * source.dx - source.tz * coteSource * rayonRoute;
      const z = source.z + t * source.dz + source.tx * coteSource * rayonRoute;
      const p = projeter(x, z, rayonRoute);
      if (!p) continue;
      const bord = Math.sqrt(p.d2) - demi;
      if (bord < pres || bord > fond) continue;
      const seg = p.seg, px = seg.x + p.t * seg.dx, pz = seg.z + p.t * seg.dz;
      const cote = seg.tx * (z - pz) - seg.tz * (x - px) < 0 ? -1 : 1;
      let distance = seg.s + p.t * seg.taille;
      if (ferme && distance >= longueur) distance = 0;
      if (o.trouees !== false && dansTrouee(distance, cote)) continue;
      const exterieur = -cote * seg.courbe, proximite = 1 - bord / fond;
      const bosquet = .35 + .65 * bruit(x / 27, z / 27, g ^ 0xb5297a4d);
      if (hasard() > bosquet * (.7 + .3 * exterieur * (.25 + .75 * proximite))) continue;
      const echelle = borner(.78 + .42 * hasard() + .10 * proximite + .13 * exterieur, .75, 1.3);
      const rayon = 2.5 + 4.5 * (.6 * hasard() + .4 * (echelle - .75) / .55);
      if (o.interdits && o.interdits(x, z, rayon)) continue;
      // Rayon d'exclusion variable : distance >= max(rA,rB). Chercher toujours
      // jusqu'à 7 m, même autour d'un petit arbre, pour ne pas manquer un grand.
      const ix = Math.floor((x - foret.ox) / foret.pas), iz = Math.floor((z - foret.oz) / foret.pas);
      let libre = true;
      for (let dz = -1; dz <= 1 && libre; dz++) for (let dx = -1; dx <= 1 && libre; dx++) {
        const cellule = foret.cases.get(ix + dx + (iz + dz) * foret.nx);
        if (!cellule) continue;
        for (const id of cellule) {
          const autre = arbres[id], minimum = Math.max(rayon, rayons[id]);
          if ((x - autre.x) ** 2 + (z - autre.z) ** 2 < minimum * minimum) { libre = false; break; }
        }
      }
      if (!libre) continue;
      const y = o.sol ? o.sol(x, z) : seg.y + p.t * seg.dy;
      if (!Number.isFinite(y)) continue;
      const essence = hasard() < .10 ? essences[Math.floor(hasard() * essences.length)] : essenceLocale(x, z, g, essences);
      const rang = bord <= 9 ? 0 : bord <= 18 ? 1 : bord <= 30 ? 2 : 3;
      ajouter(foret, x, z, arbres.length); rayons.push(rayon);
      arbres.push({ x, y, z, essence, graine: Math.floor(hasard() * 4294967296), echelle,
        cap: hasard() * Math.PI * 2, rang, distance });
    }
    return arbres.sort((a, b) => a.distance - b.distance || a.x - b.x || a.z - b.z);
  }

  // Tranches occupées [debut,fin), triées, sans copier ni modifier les arbres.
  function tronçons(arbres, pas = 40) {
    if (!Number.isFinite(pas) || pas <= 0) throw new RangeError('pas doit être strictement positif');
    const groupes = new Map();
    for (const arbre of arbres) {
      if (!Number.isFinite(arbre.distance) || arbre.distance < 0) throw new RangeError('distance non valide');
      const indice = Math.floor(arbre.distance / pas);
      if (!groupes.has(indice)) groupes.set(indice, { debut: indice * pas, fin: (indice + 1) * pas, arbres: [] });
      groupes.get(indice).arbres.push(arbre);
    }
    return Array.from(groupes.values()).sort((a, b) => a.debut - b.debut);
  }

  B.poste.lisiere = { planter, tronçons };
})(globalThis.BITUME = globalThis.BITUME || {});
