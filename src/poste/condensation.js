(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Temps absolu en ms, coordonnées locales en pixels. Aucune horloge interne.
  const PERIODE = 8000, MONTEE = 3000, PALIER = 5200, MAX = .7, SEUIL = .42;
  const borner = x => Math.max(0, Math.min(1, x));
  const fini = (x, repli) => Number.isFinite(x) ? x : repli;
  const doux = x => { x = borner(x); return x * x * (3 - 2 * x); };
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function hachage(g, x, y, canal) {
    let h = g ^ Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca6b) ^ Math.imul(canal + 1, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function phase(t) { return ((Math.max(0, fini(t, 0)) % PERIODE) + PERIODE) % PERIODE; }
  function opacite(t) {
    const p = phase(t);
    if (p <= MONTEE) return MAX * doux(p / MONTEE);
    if (p <= PALIER) return MAX;
    return MAX * (1 - doux((p - PALIER) / (PERIODE - PALIER)));
  }
  // Bruit de densité continu (pas de grille visible), indépendant du temps.
  function bruit(g, x, y, pas, canal) {
    const u = x / pas, v = y / pas, i = Math.floor(u), j = Math.floor(v);
    const a = doux(u - i), b = doux(v - j);
    const p = hachage(g, i, j, canal), q = hachage(g, i + 1, j, canal);
    const r = hachage(g, i, j + 1, canal), s = hachage(g, i + 1, j + 1, canal);
    return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const largeur = Math.max(1, Math.min(4096, fini(o.largeur, 320)));
    const hauteur = Math.max(1, Math.min(4096, fini(o.hauteur, 180)));
    const graine = graineEntiere(o.graine), pas = Math.max(12, Math.sqrt(largeur * hauteur / 190), largeur / 190, hauteur / 190);
    const nx = Math.ceil(largeur / pas), ny = Math.ceil(hauteur / pas);
    const gouttes = new Float32Array(nx * ny * 5);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 5;
      const w = Math.min(pas, largeur - i * pas), h = Math.min(pas, hauteur - j * pas);
      gouttes[k] = i * pas + w * (.035 + .93 * hachage(graine, i, j, 0));
      gouttes[k + 1] = j * pas + h * (.035 + .93 * hachage(graine, i, j, 1));
      gouttes[k + 2] = .5 + 2.8 * hachage(graine, i, j, 2) ** 2.6;
      gouttes[k + 3] = .06 + .78 * hachage(graine, i, j, 3);
      if (bruit(graine, gouttes[k], gouttes[k + 1], 47, 8) < .35) gouttes[k + 3] = 1;
      gouttes[k + 4] = .72 + .28 * hachage(graine, i, j, 4);
    }
    return { largeur, hauteur, graine, pas, nx, ny, gouttes,
      rayonDoigt: Math.max(3, Math.min(100, fini(o.rayonDoigt, 15))), sortie: new Float32Array(5) };
  }
  // Traces explicites, par groupes [x0,y0,x1,y1,tempsMs]. Un point est un
  // segment de longueur nulle. Retour à l'état non essuyé en 1800 ms.
  function essuyage(t, x, y, traces, rayon) {
    let efface = 0;
    if (!traces) return efface;
    for (let i = 0; i + 4 < traces.length; i += 5) {
      const age = t - traces[i + 4];
      if (!(age >= 0 && age < 1800)) continue;
      const ax = traces[i], ay = traces[i + 1], dx = traces[i + 2] - ax, dy = traces[i + 3] - ay;
      const l2 = dx * dx + dy * dy;
      const u = l2 > 0 ? borner(((x - ax) * dx + (y - ay) * dy) / l2) : 0;
      const d = Math.hypot(x - ax - u * dx, y - ay - u * dy);
      if (!Number.isFinite(d) || d >= rayon) continue;
      const bord = 1 - doux((d / rayon - .55) / .45);
      efface = Math.max(efface, bord * (1 - doux(age / 1800)));
    }
    return efface;
  }
  // Echantillon déterministe à sortie fournie (ou tampon réservé par creer) : [buée alpha, goutte alpha, reflet,
  // normale X, normale Y]. Les normales sont des pentes optiques signées.
  // Le consommateur choisit le flou/réfraction du fond selon ces canaux.
  function evaluer(m, t, x, y, traces, sortie) {
    const out = sortie || m.sortie;
    t = Math.max(0, fini(t, 0)); x = fini(x, 0); y = fini(y, 0);
    out[0] = out[1] = out[2] = out[3] = out[4] = 0;
    if (x < 0 || y < 0 || x >= m.largeur || y >= m.hauteur) return out;
    const alpha = opacite(t);
    if (alpha <= 0) return out;
    const rayon = traces ? m.rayonDoigt * (.92 + .16 * bruit(m.graine, x, y, 4, 10)) : m.rayonDoigt;
    const reste = 1 - essuyage(t, x, y, traces, rayon);
    if (reste <= 0) return out;
    const densite = .72 + .16 * bruit(m.graine, x, y, 43, 6)
      + .06 * bruit(m.graine, x, y, 9, 9) + .06 * bruit(m.graine, x, y, 1.7, 7);
    let trou = 0, goutte = 0, reflet = 0, normaleX = 0, normaleY = 0;
    if (alpha > SEUIL) {
      const force = doux((alpha - SEUIL) / (MAX - SEUIL));
      const cx = Math.floor(x / m.pas), cy = Math.floor(y / m.pas);
      for (let j = Math.max(0, cy - 1); j <= Math.min(m.ny - 1, cy + 1); j++) {
        for (let i = Math.max(0, cx - 1); i <= Math.min(m.nx - 1, cx + 1); i++) {
          const k = (j * m.nx + i) * 5, g = m.gouttes;
          const vie = doux((force - g[k + 3]) / .27);
          if (vie <= 0) continue;
          const r = g[k + 2] * (.45 + .55 * vie);
          const gravite = vie * r / 3.3;
          const dx = (x - g[k]) / r, dy = (y - g[k + 1] - 1.4 * gravite) / (r * (1 + .46 * gravite));
          const d = Math.hypot(dx, dy);
          if (d >= 1.48) continue;
          trou = Math.max(trou, vie * (1 - doux((d - .83) / .65)));
          const corps = vie * (1 - doux((d - .78) / .28));
          if (corps <= goutte) continue;
          goutte = corps;
          normaleX = dx * corps; normaleY = dy * corps;
          const spec = Math.max(0, 1 - Math.hypot(dx + .30, dy + .40) / .50);
          const arc = Math.max(0, 1 - Math.abs(d - .77) / .20) * borner((-dx - dy) * .78);
          reflet = corps * g[k + 4] * Math.min(1, spec * spec + .24 * arc);
        }
      }
    }
    out[0] = alpha * densite * reste * (1 - .93 * trou);
    out[1] = goutte * reste; out[2] = reflet * reste;
    out[3] = normaleX * reste; out[4] = normaleY * reste;
    return out;
  }
  B.poste.condensation = { creer, opacite, essuyage, evaluer, periode: PERIODE, seuil: SEUIL };
})(globalThis.BITUME = globalThis.BITUME || {});
