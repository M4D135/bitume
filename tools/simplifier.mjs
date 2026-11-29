// Réduction de maillages par contraction d'arêtes et métrique d'erreur quadrique (Garland et Heckbert, 1997).
// Sert à tools/preparer-205.mjs : le modèle de la 205 GTI (395 292 triangles) doit tenir en quelques dizaines de
// milliers dans le jeu. Déterministe : mêmes entrées, mêmes sorties au bit près (aucun hasard ; les parcours suivent
// les indices). Aucune dépendance. Autocontrôle : node tools/simplifier.mjs
//
// Maillage : { positions: Float64Array(3·n), indices: Uint32Array(3·m), matieres?: Uint32Array(m) }. Une arête entre
// deux matières différentes est tenue comme un bord : la couture entre deux pièces soudées ne s'ouvre pas, et les deux
// côtés gardent les mêmes sommets (pas de fente entre la peinture et un jonc).

// Fusionne les sommets distants d'au plus eps (m). Grille de pas eps : les 27 cases voisines sont lues, une coïncidence
// à cheval sur une frontière n'est pas manquée. Écarte les triangles dégénérés et les doublons de même sens ; un doublon
// de sens opposé (face mince vue des deux côtés) est gardé.
export function souder(positions, indices, eps = 1e-6, matieres = null) {
  const n = positions.length / 3, inv = 1 / eps, eps2 = eps * eps, cases = new Map(), P = [], nouveau = new Int32Array(n);
  const cle = (i, j, k) => (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) >>> 0;
  for (let v = 0; v < n; v++) {
    const x = positions[3 * v], y = positions[3 * v + 1], z = positions[3 * v + 2];
    const i = Math.floor(x * inv), j = Math.floor(y * inv), k = Math.floor(z * inv);
    let trouve = -1;
    for (let di = -1; di <= 1 && trouve < 0; di++) for (let dj = -1; dj <= 1 && trouve < 0; dj++) for (let dk = -1; dk <= 1 && trouve < 0; dk++) {
      const liste = cases.get(cle(i + di, j + dj, k + dk));
      if (!liste) continue;
      for (const w of liste) {
        const dx = P[3 * w] - x, dy = P[3 * w + 1] - y, dz = P[3 * w + 2] - z;
        if (dx * dx + dy * dy + dz * dz <= eps2) { trouve = w; break; }
      }
    }
    if (trouve < 0) {
      trouve = P.length / 3; P.push(x, y, z);
      const c = cle(i, j, k), liste = cases.get(c);
      if (liste) liste.push(trouve); else cases.set(c, [trouve]);
    }
    nouveau[v] = trouve;
  }
  const vus = new Set(), I = [], M = [];
  for (let f = 0; f < indices.length / 3; f++) {
    const a = nouveau[indices[3 * f]], b = nouveau[indices[3 * f + 1]], c = nouveau[indices[3 * f + 2]];
    if (a === b || b === c || a === c) continue;
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
    const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (Math.hypot(cx, cy, cz) < 2e-14) continue;
    // même trio dans le même sens : rotation qui place le plus petit indice en tête
    const r = a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b], k = r[0] + ',' + r[1] + ',' + r[2];
    if (vus.has(k)) continue;
    vus.add(k); I.push(a, b, c);
    if (matieres) M.push(matieres[f]);
  }
  return { positions: Float64Array.from(P), indices: Uint32Array.from(I), matieres: matieres ? Uint32Array.from(M) : null };
}

// options : cible (triangles visés), tolerance (m : écart quadratique moyen admis, pondéré par l'aire), poidsBord (10 :
// un bord ou une couture tient d'autant plus que la surface), seuilRetournement (0,2 : cosinus minimal entre l'ancienne
// et la nouvelle normale d'une face), figes (Uint8Array, un octet par sommet : un sommet figé ne bouge jamais). Le coût
// d'une contraction est l'erreur quadrique divisée par l'aire cumulée de ses faces : un carré de distance, comparable
// d'une pièce à l'autre. Rend { positions, indices, matieres, erreur } ; sommets inutilisés retirés, renumérotés dans
// l'ordre de première apparition ; erreur : racine du plus grand coût accepté (m).
export function simplifier(maillage, options = {}) {
  const cible = options.cible ?? 0, tolerance = options.tolerance ?? Infinity, erreurMax = tolerance * tolerance;
  const poidsBord = options.poidsBord ?? 10, seuil = options.seuilRetournement ?? .2, pincer = options.pincer ?? true, stats = options.stats || null;
  const P = Float64Array.from(maillage.positions), n = P.length / 3;
  const F = Int32Array.from(maillage.indices), m = F.length / 3;
  const MAT = maillage.matieres ? Uint32Array.from(maillage.matieres) : null;
  const fige = options.figes ? Uint8Array.from(options.figes) : new Uint8Array(n);
  const Q = new Float64Array(10 * n), W = new Float64Array(n), vivant = new Uint8Array(n).fill(1), version = new Uint32Array(n), bord = new Uint8Array(n);
  const vivante = new Uint8Array(m).fill(1);
  let faces = m;
  const vf = new Array(n);
  for (let v = 0; v < n; v++) vf[v] = [];
  for (let f = 0; f < m; f++) for (let k = 0; k < 3; k++) vf[F[3 * f + k]].push(f);

  // Quadrique d'un plan (a, b, c, d) de poids w, ajoutée au sommet v
  function ajouterPlan(v, a, b, c, d, w) {
    const o = 10 * v;
    Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d; Q[o + 4] += w * b * b;
    Q[o + 5] += w * b * c; Q[o + 6] += w * b * d; Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d;
  }
  const NF = new Float64Array(3 * m);
  for (let f = 0; f < m; f++) {
    const i0 = 3 * F[3 * f], i1 = 3 * F[3 * f + 1], i2 = 3 * F[3 * f + 2];
    const ux = P[i1] - P[i0], uy = P[i1 + 1] - P[i0 + 1], uz = P[i1 + 2] - P[i0 + 2];
    const vx = P[i2] - P[i0], vy = P[i2 + 1] - P[i0 + 1], vz = P[i2 + 2] - P[i0 + 2];
    let a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx;
    const l = Math.hypot(a, b, c);
    if (!(l > 0)) continue;
    a /= l; b /= l; c /= l; NF[3 * f] = a; NF[3 * f + 1] = b; NF[3 * f + 2] = c;
    const d = -(a * P[i0] + b * P[i0 + 1] + c * P[i0 + 2]), w = l / 2;
    for (let k = 0; k < 3; k++) { ajouterPlan(F[3 * f + k], a, b, c, d, w); W[F[3 * f + k]] += w; }
  }
  // Arêtes : bords (une face), coutures entre matières, arêtes à plus de deux faces. Le plan qui contient l'arête,
  // perpendiculaire à chacune de ses faces, retient ses extrémités ; poids proportionnel au carré de sa longueur.
  const aretes = new Map(), EA = [], EB = [], EF = [];
  for (let f = 0; f < m; f++) for (let k = 0; k < 3; k++) {
    const u = F[3 * f + k], v = F[3 * f + (k + 1) % 3], a = u < v ? u : v, b = u < v ? v : u, cle = a * n + b;
    let e = aretes.get(cle);
    if (e === undefined) { e = EA.length; aretes.set(cle, e); EA.push(a); EB.push(b); EF.push([f]); } else EF[e].push(f);
  }
  for (let e = 0; e < EA.length; e++) {
    const fs = EF[e], a = EA[e], b = EB[e];
    const contrainte = fs.length !== 2 || (MAT && MAT[fs[0]] !== MAT[fs[1]]);
    if (!contrainte) continue;
    bord[a] = 1; bord[b] = 1;
    const dx = P[3 * b] - P[3 * a], dy = P[3 * b + 1] - P[3 * a + 1], dz = P[3 * b + 2] - P[3 * a + 2], l2 = dx * dx + dy * dy + dz * dz;
    if (!(l2 > 0)) continue;
    for (const f of fs) {
      const fx = NF[3 * f], fy = NF[3 * f + 1], fz = NF[3 * f + 2];
      let px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx;
      const l = Math.hypot(px, py, pz);
      if (!(l > 0)) continue;
      px /= l; py /= l; pz /= l;
      const d = -(px * P[3 * a] + py * P[3 * a + 1] + pz * P[3 * a + 2]);
      ajouterPlan(a, px, py, pz, d, poidsBord * l2); ajouterPlan(b, px, py, pz, d, poidsBord * l2);
    }
  }

  // Coût de la contraction de (a, b) et position retenue (T). Système 3×3 de la quadrique somme ; s'il est mal
  // conditionné ou si sa solution s'éloigne de l'arête, la meilleure de a, b et du milieu.
  const T = new Float64Array(3);
  function evaluer(a, b) {
    if (fige[a] && fige[b]) return Infinity;
    const oa = 10 * a, ob = 10 * b;
    const q0 = Q[oa] + Q[ob], q1 = Q[oa + 1] + Q[ob + 1], q2 = Q[oa + 2] + Q[ob + 2], q3 = Q[oa + 3] + Q[ob + 3], q4 = Q[oa + 4] + Q[ob + 4];
    const q5 = Q[oa + 5] + Q[ob + 5], q6 = Q[oa + 6] + Q[ob + 6], q7 = Q[oa + 7] + Q[ob + 7], q8 = Q[oa + 8] + Q[ob + 8], q9 = Q[oa + 9] + Q[ob + 9];
    const aire = W[a] + W[b] > 1e-30 ? W[a] + W[b] : 1e-30;
    const err = (x, y, z) => (q0 * x * x + 2 * q1 * x * y + 2 * q2 * x * z + 2 * q3 * x + q4 * y * y + 2 * q5 * y * z + 2 * q6 * y + q7 * z * z + 2 * q8 * z + q9) / aire;
    const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2], bx = P[3 * b], by = P[3 * b + 1], bz = P[3 * b + 2];
    if (fige[a] || fige[b]) {
      const x = fige[a] ? ax : bx, y = fige[a] ? ay : by, z = fige[a] ? az : bz;
      T[0] = x; T[1] = y; T[2] = z; return Math.max(0, err(x, y, z));
    }
    const c00 = q4 * q7 - q5 * q5, c01 = q2 * q5 - q1 * q7, c02 = q1 * q5 - q2 * q4;
    const det = q0 * c00 + q1 * c01 + q2 * c02, echelle = Math.abs(q0) + Math.abs(q4) + Math.abs(q7);
    if (echelle > 0 && Math.abs(det) > 1e-12 * echelle * echelle * echelle) {
      const c11 = q0 * q7 - q2 * q2, c12 = q1 * q2 - q0 * q5, c22 = q0 * q4 - q1 * q1;
      const x = -(c00 * q3 + c01 * q6 + c02 * q8) / det, y = -(c01 * q3 + c11 * q6 + c12 * q8) / det, z = -(c02 * q3 + c12 * q6 + c22 * q8) / det;
      const L = Math.hypot(bx - ax, by - ay, bz - az);
      if (Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2, z - (az + bz) / 2) <= L) {
        T[0] = x; T[1] = y; T[2] = z; return Math.max(0, err(x, y, z));
      }
    }
    const ea = err(ax, ay, az), eb = err(bx, by, bz), mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2, em = err(mx, my, mz);
    if (ea <= eb && ea <= em) { T[0] = ax; T[1] = ay; T[2] = az; return Math.max(0, ea); }
    if (eb <= em) { T[0] = bx; T[1] = by; T[2] = bz; return Math.max(0, eb); }
    T[0] = mx; T[1] = my; T[2] = mz; return Math.max(0, em);
  }

  // Tas binaire minimal sur tableaux typés ; invalidation paresseuse par numéro de version des deux sommets.
  let cap = 1024, taille = 0;
  let HC = new Float64Array(cap), HA = new Int32Array(cap), HB = new Int32Array(cap), HVA = new Uint32Array(cap), HVB = new Uint32Array(cap);
  const avant = (i, j) => HC[i] < HC[j] || (HC[i] === HC[j] && (HA[i] < HA[j] || (HA[i] === HA[j] && HB[i] < HB[j])));
  function echanger(i, j) {
    let t = HC[i]; HC[i] = HC[j]; HC[j] = t; t = HA[i]; HA[i] = HA[j]; HA[j] = t; t = HB[i]; HB[i] = HB[j]; HB[j] = t;
    t = HVA[i]; HVA[i] = HVA[j]; HVA[j] = t; t = HVB[i]; HVB[i] = HVB[j]; HVB[j] = t;
  }
  function pousser(a, b) {
    const c = evaluer(a, b);
    if (!(c < Infinity)) return;
    if (taille === cap) {
      cap *= 2;
      const g = (A, C) => { const N = new C(cap); N.set(A); return N; };
      HC = g(HC, Float64Array); HA = g(HA, Int32Array); HB = g(HB, Int32Array); HVA = g(HVA, Uint32Array); HVB = g(HVB, Uint32Array);
    }
    let i = taille++;
    HC[i] = c; HA[i] = a; HB[i] = b; HVA[i] = version[a]; HVB[i] = version[b];
    while (i > 0) { const p = (i - 1) >> 1; if (!avant(i, p)) break; echanger(i, p); i = p; }
  }
  function retirer() {
    taille--;
    if (taille === 0) return;
    HC[0] = HC[taille]; HA[0] = HA[taille]; HB[0] = HB[taille]; HVA[0] = HVA[taille]; HVB[0] = HVB[taille];
    let i = 0;
    for (;;) {
      const g = 2 * i + 1, d = g + 1;
      let k = i;
      if (g < taille && avant(g, k)) k = g;
      if (d < taille && avant(d, k)) k = d;
      if (k === i) break;
      echanger(i, k); i = k;
    }
  }
  for (let e = 0; e < EA.length; e++) pousser(EA[e], EB[e]);
  aretes.clear(); EF.length = 0;

  // Contrôles d'une contraction de b vers a (position T)
  const voisin = new Uint32Array(n), vu = new Uint32Array(n), vuOppose = new Uint32Array(n);
  let jeton = 0;
  function lienValide(a, b) {
    // Variété : les voisins communs de a et b sont exactement les sommets opposés des faces de l'arête (a, b).
    // Deux sommets de bord reliés par une arête intérieure ne se rejoignent pas (le maillage se pincerait).
    const ja = ++jeton, jc = ++jeton, jo = ++jeton;
    for (const f of vf[a]) if (vivante[f]) for (let k = 0; k < 3; k++) { const x = F[3 * f + k]; if (x !== a) voisin[x] = ja; }
    let communs = 0, opposes = 0, facesArete = 0, mat0 = -1, coutureArete = false;
    for (const f of vf[b]) {
      if (!vivante[f]) continue;
      const o = 3 * f, avecA = F[o] === a || F[o + 1] === a || F[o + 2] === a;
      if (avecA) {
        facesArete++;
        if (MAT) { if (mat0 < 0) mat0 = MAT[f]; else if (MAT[f] !== mat0) coutureArete = true; }
      }
      for (let k = 0; k < 3; k++) {
        const x = F[o + k];
        if (x === a || x === b) continue;
        if (voisin[x] === ja && vu[x] !== jc) { vu[x] = jc; communs++; }
        if (avecA && vuOppose[x] !== jo) { vuOppose[x] = jo; opposes++; }
      }
    }
    if (communs !== opposes) return false;
    const areteDeBord = facesArete !== 2 || coutureArete;
    return !(pincer === false && bord[a] && bord[b] && !areteDeBord);
  }
  function sansRetournement(a, b) {
    for (let passe = 0; passe < 2; passe++) {
      const s = passe ? b : a, autre = passe ? a : b;
      for (const f of vf[s]) {
        if (!vivante[f]) continue;
        const o = 3 * f, x0 = F[o], x1 = F[o + 1], x2 = F[o + 2];
        if (x0 === autre || x1 === autre || x2 === autre) continue;   // face de l'arête : elle disparaît
        const p0 = 3 * x0, p1 = 3 * x1, p2 = 3 * x2;
        let ux = P[p1] - P[p0], uy = P[p1 + 1] - P[p0 + 1], uz = P[p1 + 2] - P[p0 + 2];
        let vx = P[p2] - P[p0], vy = P[p2 + 1] - P[p0 + 1], vz = P[p2 + 2] - P[p0 + 2];
        const ax = uy * vz - uz * vy, ay = uz * vx - ux * vz, az = ux * vy - uy * vx;
        // mêmes arêtes avec s placé en T
        const q0x = x0 === s ? T[0] : P[p0], q0y = x0 === s ? T[1] : P[p0 + 1], q0z = x0 === s ? T[2] : P[p0 + 2];
        const q1x = x1 === s ? T[0] : P[p1], q1y = x1 === s ? T[1] : P[p1 + 1], q1z = x1 === s ? T[2] : P[p1 + 2];
        const q2x = x2 === s ? T[0] : P[p2], q2y = x2 === s ? T[1] : P[p2 + 1], q2z = x2 === s ? T[2] : P[p2 + 2];
        ux = q1x - q0x; uy = q1y - q0y; uz = q1z - q0z; vx = q2x - q0x; vy = q2y - q0y; vz = q2z - q0z;
        const bx = uy * vz - uz * vy, by = uz * vx - ux * vz, bz = ux * vy - uy * vx;
        const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz);
        if (!(lb > 2e-14)) return false;
        if (la > 0 && ax * bx + ay * by + az * bz < seuil * la * lb) return false;
      }
    }
    return true;
  }
  function contracter(a, b) {
    P[3 * a] = T[0]; P[3 * a + 1] = T[1]; P[3 * a + 2] = T[2];
    for (let k = 0; k < 10; k++) Q[10 * a + k] += Q[10 * b + k];
    W[a] += W[b];
    vivant[b] = 0; bord[a] |= bord[b];
    const la = vf[a];
    for (const f of vf[b]) {
      if (!vivante[f]) continue;
      const o = 3 * f;
      if (F[o] === a || F[o + 1] === a || F[o + 2] === a) { vivante[f] = 0; faces--; continue; }
      for (let k = 0; k < 3; k++) if (F[o + k] === b) F[o + k] = a;
      la.push(f);
    }
    vf[b] = null;
    let w = 0;
    for (let i = 0; i < la.length; i++) if (vivante[la[i]]) la[w++] = la[i];
    la.length = w;
    version[a]++;
    const j = ++jeton;
    for (const f of la) for (let k = 0; k < 3; k++) {
      const x = F[3 * f + k];
      if (x === a || voisin[x] === j) continue;
      voisin[x] = j;
      if (x < a) pousser(x, a); else pousser(a, x);
    }
  }

  let erreur = 0;
  while (taille > 0 && faces > cible) {
    const c = HC[0], a = HA[0], b = HB[0], va = HVA[0], vb = HVB[0];
    retirer();
    if (!vivant[a] || !vivant[b] || version[a] !== va || version[b] !== vb) continue;
    if (c > erreurMax) { if (stats) stats.tolerance++; break; }
    evaluer(a, b);
    const garde = fige[b] ? b : a, part = garde === a ? b : a;
    if (!lienValide(garde, part)) { if (stats) stats.lien++; continue; }
    if (!sansRetournement(garde, part)) { if (stats) stats.retournement++; continue; }
    contracter(garde, part);
    if (c > erreur) erreur = c;
  }

  const nouveau = new Int32Array(n).fill(-1), pos = [], idx = [], mats = [];
  for (let f = 0; f < m; f++) {
    if (!vivante[f]) continue;
    for (let k = 0; k < 3; k++) {
      const x = F[3 * f + k];
      if (nouveau[x] < 0) { nouveau[x] = pos.length / 3; pos.push(P[3 * x], P[3 * x + 1], P[3 * x + 2]); }
      idx.push(nouveau[x]);
    }
    if (MAT) mats.push(MAT[f]);
  }
  return { positions: Float64Array.from(pos), indices: Uint32Array.from(idx), matieres: MAT ? Uint32Array.from(mats) : null, erreur: Math.sqrt(erreur) };
}

// Retire les morceaux (faces reliées par leurs sommets) dont la boîte a une diagonale sous tailleMin (m) : lettres,
// vis et nervures, invisibles au loin, qu'aucune contraction ne peut faire disparaître (un morceau fermé garde au
// moins quatre faces).
export function retirerPetits(maillage, tailleMin) {
  const P = maillage.positions, I = maillage.indices, m = I.length / 3, n = P.length / 3, parent = new Int32Array(n);
  for (let v = 0; v < n; v++) parent[v] = v;
  const racine = v => { while (parent[v] !== v) { parent[v] = parent[parent[v]]; v = parent[v]; } return v; };
  for (let f = 0; f < m; f++) {
    const a = racine(I[3 * f]), b = racine(I[3 * f + 1]), c = racine(I[3 * f + 2]);
    const r = Math.min(a, b, c); parent[a] = r; parent[b] = r; parent[c] = r;
  }
  const lo = new Float64Array(3 * n).fill(Infinity), hi = new Float64Array(3 * n).fill(-Infinity);
  for (let v = 0; v < n; v++) {
    const r = racine(v);
    for (let k = 0; k < 3; k++) { lo[3 * r + k] = Math.min(lo[3 * r + k], P[3 * v + k]); hi[3 * r + k] = Math.max(hi[3 * r + k], P[3 * v + k]); }
  }
  const garder = r => Math.hypot(hi[3 * r] - lo[3 * r], hi[3 * r + 1] - lo[3 * r + 1], hi[3 * r + 2] - lo[3 * r + 2]) >= tailleMin;
  const nouveau = new Int32Array(n).fill(-1), pos = [], idx = [], mats = [], M = maillage.matieres;
  for (let f = 0; f < m; f++) {
    if (!garder(racine(I[3 * f]))) continue;
    for (let k = 0; k < 3; k++) {
      const x = I[3 * f + k];
      if (nouveau[x] < 0) { nouveau[x] = pos.length / 3; pos.push(P[3 * x], P[3 * x + 1], P[3 * x + 2]); }
      idx.push(nouveau[x]);
    }
    if (M) mats.push(M[f]);
  }
  return { positions: Float64Array.from(pos), indices: Uint32Array.from(idx), matieres: M ? Uint32Array.from(mats) : null };
}

// Normales par coin de triangle : moyenne, pondérée par l'angle du coin, des normales des faces du sommet qui
// s'écartent de moins de angleArete degrés de la face du coin. Les arêtes vives restent vives. Rend Float64Array(9·m).
export function normales(maillage, angleArete = 40) {
  const P = maillage.positions, I = maillage.indices, m = I.length / 3, n = P.length / 3, seuil = Math.cos(angleArete * Math.PI / 180);
  const NF = new Float64Array(3 * m), A = new Float64Array(3 * m), debut = new Uint32Array(n + 1);
  for (let f = 0; f < m; f++) {
    const s = [I[3 * f], I[3 * f + 1], I[3 * f + 2]];
    const ux = P[3 * s[1]] - P[3 * s[0]], uy = P[3 * s[1] + 1] - P[3 * s[0] + 1], uz = P[3 * s[1] + 2] - P[3 * s[0] + 2];
    const vx = P[3 * s[2]] - P[3 * s[0]], vy = P[3 * s[2] + 1] - P[3 * s[0] + 1], vz = P[3 * s[2] + 2] - P[3 * s[0] + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, l = Math.hypot(cx, cy, cz) || 1;
    NF[3 * f] = cx / l; NF[3 * f + 1] = cy / l; NF[3 * f + 2] = cz / l;
    for (let k = 0; k < 3; k++) {
      const o = s[k], p = s[(k + 1) % 3], q = s[(k + 2) % 3];
      const ex = P[3 * p] - P[3 * o], ey = P[3 * p + 1] - P[3 * o + 1], ez = P[3 * p + 2] - P[3 * o + 2];
      const gx = P[3 * q] - P[3 * o], gy = P[3 * q + 1] - P[3 * o + 1], gz = P[3 * q + 2] - P[3 * o + 2];
      const le = Math.hypot(ex, ey, ez), lg = Math.hypot(gx, gy, gz);
      A[3 * f + k] = le > 0 && lg > 0 ? Math.acos(Math.max(-1, Math.min(1, (ex * gx + ey * gy + ez * gz) / (le * lg)))) : 0;
      debut[o + 1]++;
    }
  }
  for (let v = 0; v < n; v++) debut[v + 1] += debut[v];
  const coins = new Uint32Array(3 * m), rempli = debut.slice(0, n);
  for (let c = 0; c < 3 * m; c++) coins[rempli[I[c]]++] = c;
  const N = new Float64Array(9 * m);
  for (let c = 0; c < 3 * m; c++) {
    const f = (c / 3) | 0, v = I[c], fx = NF[3 * f], fy = NF[3 * f + 1], fz = NF[3 * f + 2];
    let x = 0, y = 0, z = 0;
    for (let i = debut[v]; i < debut[v + 1]; i++) {
      const d = coins[i], g = (d / 3) | 0, gx = NF[3 * g], gy = NF[3 * g + 1], gz = NF[3 * g + 2];
      if (fx * gx + fy * gy + fz * gz < seuil) continue;
      x += gx * A[d]; y += gy * A[d]; z += gz * A[d];
    }
    const l = Math.hypot(x, y, z);
    if (l > 1e-12) { N[3 * c] = x / l; N[3 * c + 1] = y / l; N[3 * c + 2] = z / l; } else { N[3 * c] = fx; N[3 * c + 1] = fy; N[3 * c + 2] = fz; }
  }
  return N;
}

// Distance exacte d'un point à un triangle (Ericson, Real-Time Collision Detection, 5.1.5), au carré
function distance2Triangle(px, py, pz, P, i0, i1, i2) {
  const ax = P[i0], ay = P[i0 + 1], az = P[i0 + 2];
  const abx = P[i1] - ax, aby = P[i1 + 1] - ay, abz = P[i1 + 2] - az, acx = P[i2] - ax, acy = P[i2 + 1] - ay, acz = P[i2 + 2] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  const d = (x, y, z) => x * x + y * y + z * z;
  if (d1 <= 0 && d2 <= 0) return d(apx, apy, apz);
  const bpx = px - P[i1], bpy = py - P[i1 + 1], bpz = pz - P[i1 + 2];
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return d(bpx, bpy, bpz);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return d(apx - v * abx, apy - v * aby, apz - v * abz); }
  const cpx = px - P[i2], cpy = py - P[i2 + 1], cpz = pz - P[i2 + 2];
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return d(cpx, cpy, cpz);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return d(apx - w * acx, apy - w * acy, apz - w * acz); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
    return d(bpx - w * (P[i2] - P[i1]), bpy - w * (P[i2 + 1] - P[i1 + 1]), bpz - w * (P[i2 + 2] - P[i1 + 2]));
  }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return d(apx - v * abx - w * acx, apy - v * aby - w * acy, apz - v * abz - w * acz);
}

// Recherche du triangle de a le plus proche d'un point : grille uniforme ; chaque triangle est rangé dans toutes les
// cases que sa boîte touche, la recherche s'élargit par couronnes. Rend (x, y, z) → { face, distance }.
export function chercheur(a) {
  const PA = a.positions, IA = a.indices, ma = IA.length / 3;
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < PA.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], PA[i + k]); hi[k] = Math.max(hi[k], PA[i + k]); }
  const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, h = diag / 48;
  const grille = new Map(), cle = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);
  for (let f = 0; f < ma; f++) {
    const i0 = 3 * IA[3 * f], i1 = 3 * IA[3 * f + 1], i2 = 3 * IA[3 * f + 2], c0 = [], c1 = [];
    for (let k = 0; k < 3; k++) {
      c0[k] = Math.floor((Math.min(PA[i0 + k], PA[i1 + k], PA[i2 + k]) - lo[k]) / h);
      c1[k] = Math.floor((Math.max(PA[i0 + k], PA[i1 + k], PA[i2 + k]) - lo[k]) / h);
    }
    for (let i = c0[0]; i <= c1[0]; i++) for (let j = c0[1]; j <= c1[1]; j++) for (let k = c0[2]; k <= c1[2]; k++) {
      const c = cle(i, j, k), l = grille.get(c);
      if (l) l.push(f); else grille.set(c, [f]);
    }
  }
  const marque = new Uint32Array(ma), resultat = { face: -1, distance: Infinity };
  let tour = 0;
  return function proche(px, py, pz) {
    const ci = Math.floor((px - lo[0]) / h), cj = Math.floor((py - lo[1]) / h), ck = Math.floor((pz - lo[2]) / h);
    let best = Infinity, face = -1; tour++;
    for (let r = 0; r <= 64; r++) {
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (let k = ck - r; k <= ck + r; k++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj), Math.abs(k - ck)) !== r) continue;
        const l = grille.get(cle(i, j, k));
        if (!l) continue;
        for (const f of l) {
          if (marque[f] === tour) continue;
          marque[f] = tour;
          const d = distance2Triangle(px, py, pz, PA, 3 * IA[3 * f], 3 * IA[3 * f + 1], 3 * IA[3 * f + 2]);
          if (d < best) { best = d; face = f; }
        }
      }
      if (best < Infinity && Math.sqrt(best) <= r * h) break;
    }
    resultat.face = face; resultat.distance = Math.sqrt(best);
    return resultat;
  };
}

// Écart de la surface b à la surface a : points répartis sur b selon l'aire (suite de Halton, déterministe), distance
// exacte au triangle le plus proche de a. Rend { max, moyenne } en unités du maillage.
export function ecart(a, b, echantillons = 20000) {
  const PB = b.positions, IB = b.indices, ma = a.indices.length / 3, mb = IB.length / 3;
  if (!ma || !mb) return { max: ma === mb ? 0 : Infinity, moyenne: ma === mb ? 0 : Infinity };
  const proche = chercheur(a);
  const cumul = new Float64Array(mb);
  let total = 0;
  for (let f = 0; f < mb; f++) {
    const i0 = 3 * IB[3 * f], i1 = 3 * IB[3 * f + 1], i2 = 3 * IB[3 * f + 2];
    const ux = PB[i1] - PB[i0], uy = PB[i1 + 1] - PB[i0 + 1], uz = PB[i1 + 2] - PB[i0 + 2], vx = PB[i2] - PB[i0], vy = PB[i2 + 1] - PB[i0 + 1], vz = PB[i2 + 2] - PB[i0 + 2];
    total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; cumul[f] = total;
  }
  const halton = (i, base) => { let r = 0, f = 1 / base; while (i > 0) { r += f * (i % base); i = Math.floor(i / base); f /= base; } return r; };
  let max = 0, somme = 0;
  for (let s = 0; s < echantillons; s++) {
    const cible = (s + .5) / echantillons * total;
    let g = 0, d = mb - 1;
    while (g < d) { const mi = (g + d) >> 1; if (cumul[mi] < cible) g = mi + 1; else d = mi; }
    let u = halton(s + 1, 2), v = halton(s + 1, 3);
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const i0 = 3 * IB[3 * g], i1 = 3 * IB[3 * g + 1], i2 = 3 * IB[3 * g + 2], w = 1 - u - v;
    const x = w * PB[i0] + u * PB[i1] + v * PB[i2], y = w * PB[i0 + 1] + u * PB[i1 + 1] + v * PB[i2 + 1], z = w * PB[i0 + 2] + u * PB[i1 + 2] + v * PB[i2 + 2];
    const e = proche(x, y, z).distance;
    if (e > max) max = e;
    somme += e;
  }
  return { max, moyenne: somme / echantillons };
}

// Arêtes portées par plus de deux faces (0 pour une variété)
export function aretesNonVarietes(maillage) {
  const I = maillage.indices, n = maillage.positions.length / 3, compte = new Map();
  for (let f = 0; f < I.length / 3; f++) for (let k = 0; k < 3; k++) {
    const u = I[3 * f + k], v = I[3 * f + (k + 1) % 3], c = Math.min(u, v) * n + Math.max(u, v);
    compte.set(c, (compte.get(c) || 0) + 1);
  }
  let k = 0;
  for (const v of compte.values()) if (v > 2) k++;
  return k;
}

// ---------------------------------------------------------------- autocontrôle
function sphere(rayon, anneaux, secteurs, ouverte = false) {
  const P = [], I = [], dernier = ouverte ? anneaux / 2 : anneaux;
  P.push(0, rayon, 0);
  for (let i = 1; i < anneaux; i++) for (let j = 0; j < secteurs; j++) {
    const t = Math.PI * i / anneaux, p = 2 * Math.PI * j / secteurs;
    P.push(rayon * Math.sin(t) * Math.cos(p), rayon * Math.cos(t), rayon * Math.sin(t) * Math.sin(p));
  }
  P.push(0, -rayon, 0);
  const s = (i, j) => 1 + (i - 1) * secteurs + (j % secteurs), bas = P.length / 3 - 1;
  for (let j = 0; j < secteurs; j++) I.push(0, s(1, j + 1), s(1, j));
  for (let i = 1; i < Math.min(dernier, anneaux - 1); i++) for (let j = 0; j < secteurs; j++) {
    I.push(s(i, j), s(i, j + 1), s(i + 1, j + 1), s(i, j), s(i + 1, j + 1), s(i + 1, j));
  }
  if (!ouverte) for (let j = 0; j < secteurs; j++) I.push(bas, s(anneaux - 1, j), s(anneaux - 1, j + 1));
  return { positions: Float64Array.from(P), indices: Uint32Array.from(I) };
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const assert = (c, m) => { if (!c) { console.error('ÉCHEC : ' + m); process.exitCode = 1; } else console.log('ok : ' + m); };
  const S = sphere(1, 100, 200);
  const s = souder(S.positions, S.indices, 1e-9);
  let t0 = performance.now();
  const r = simplifier(s, { cible: 2000 });
  const duree = performance.now() - t0, e = ecart(s, r, 20000), e2 = ecart(r, s, 20000);
  console.log(`sphère : ${s.indices.length / 3} → ${r.indices.length / 3} triangles en ${duree.toFixed(0)} ms ; écart ${e.max.toFixed(5)} / ${e2.max.toFixed(5)} (moyenne ${e.moyenne.toFixed(5)})`);
  assert(r.indices.length / 3 <= 2000 && r.indices.length / 3 >= 1990, 'nombre de triangles visé');
  assert(Math.max(e.max, e2.max) < .01, 'écart sous 1 % du rayon');
  assert(aretesNonVarietes(r) === 0, 'aucune arête à plus de deux faces');
  const N = normales(r, 40);
  let mauvaises = 0;
  for (let c = 0; c < r.indices.length; c++) {
    const v = r.indices[c], x = r.positions[3 * v], y = r.positions[3 * v + 1], z = r.positions[3 * v + 2], l = Math.hypot(x, y, z);
    if ((N[3 * c] * x + N[3 * c + 1] * y + N[3 * c + 2] * z) / l < .98) mauvaises++;
  }
  assert(mauvaises === 0, 'normales lissées vers l\'extérieur');
  // Hémisphère ouverte : le bord reste sur l'équateur
  const H = souder(sphere(1, 100, 200, true).positions, sphere(1, 100, 200, true).indices, 1e-9);
  const rh = simplifier(H, { cible: 1000 });
  let hors = 0;
  for (let i = 0; i < rh.positions.length; i += 3) if (Math.abs(Math.hypot(rh.positions[i], rh.positions[i + 1], rh.positions[i + 2]) - 1) > .01) hors++;
  let minY = Infinity;
  for (let i = 1; i < rh.positions.length; i += 3) minY = Math.min(minY, rh.positions[i]);
  assert(hors === 0 && Math.abs(minY) < .01, `hémisphère : bord tenu (y min ${minY.toFixed(4)}, ${rh.indices.length / 3} triangles)`);
  // Deux matières : la couture garde ses sommets
  const mat = new Uint32Array(s.indices.length / 3);
  for (let f = 0; f < mat.length; f++) { const v = s.indices[3 * f]; mat[f] = s.positions[3 * v] > 0 ? 1 : 0; }
  const rm = simplifier({ positions: s.positions, indices: s.indices, matieres: mat }, { cible: 3000 });
  assert(aretesNonVarietes(rm) === 0 && rm.matieres.length === rm.indices.length / 3, 'deux matières : variété conservée');
  // Déterminisme
  const r2 = simplifier(s, { cible: 2000 });
  assert(r2.indices.length === r.indices.length && r2.indices.every((v, i) => v === r.indices[i]) && r2.positions.every((v, i) => Object.is(v, r.positions[i])), 'déterministe au bit près');
  t0 = performance.now();
  const G = souder(sphere(1, 400, 500).positions, sphere(1, 400, 500).indices, 1e-9);
  const rg = simplifier(G, { cible: 30000 });
  console.log(`grande sphère : ${G.indices.length / 3} → ${rg.indices.length / 3} en ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
