(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { sin, exp, sqrt, abs, max, min, round, floor, imul } = Math;
  const borne = (x, a, b) => min(b, max(a, x));
  const fini = (x, d) => typeof x === 'number' && Number.isFinite(x) ? x : d;
  function graineEntiere(x, d) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return d;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = round(borne(fini(o.taux, 48000), 8000, 192000));
    const force = borne(fini(o.force, 1), 0, 1);
    const g = graineEntiere(o.graine, 536), v = graineEntiere(o.variante, 0);
    const n = taux * 5, gauche = new Float32Array(n), droite = new Float32Array(n);
    if (force === 0) return { gauche, droite };
    const r = alea(g ^ imul(v + 1, 0x9e3779b1));
    const phase = r() * TAU, phase2 = r() * TAU, phase3 = r() * TAU;
    const q = v === 0 ? .5 : alea(v)();
    const coeff = f => 1 - exp(-TAU * min(f, .45 * taux) / taux);
    // Transmission commune des pneus par le plancher : graves et frottement.
    // Deux gerbes latérales indépendantes filtrées par les passages de roue.
    const c90 = coeff(90), c330 = coeff(330), c1450 = coeff(1450);
    const c800 = coeff(800), c5200 = coeff(4200 + 1000 * q);
    const c230 = coeff(230), c2100 = coeff(2100);
    let bas = 0, corps = 0, milieu = 0, gl = 0, gh = 0, dl = 0, dh = 0;
    let ga = 0, gb = 0, da = 0, db = 0, feutreG = 0, feutreD = 0;
    const cCabine = coeff(5800);
    const fondu = round(taux * .075);
    const preroll = round(taux * .12);
    const cycles = 48 + floor(q * 36);
    const a = TAU / n, compensation = sqrt(taux / 48000);
    // Enveloppes à cadence de contrôle, interpolation échantillon par échantillon.
    const pas = 64;
    function enveloppes(i) {
      const t = a * i;
      const nappe = 1 + .20 * sin(3 * t + phase) + .11 * sin(7 * t + phase2) + .07 * sin(13 * t + phase3);
      return [1 + .075 * sin(cycles * t + .8 * sin(4 * t + phase2)),
        nappe * (1 + .15 * sin(5 * t + phase2)), nappe * (1 + .15 * sin(6 * t + phase3))];
    }
    let enveloppe = enveloppes(0), suiv = enveloppes(pas), profil = enveloppe[0], lev = enveloppe[1], der = enveloppe[2];
    let dp = (suiv[0] - profil) / pas, dlv = (suiv[1] - lev) / pas, drv = (suiv[2] - der) / pas;
    for (let i = -preroll; i < n + fondu; i++) {
      const x = 2 * r() - 1, l = 2 * r() - 1, d = 2 * r() - 1;
      bas += c90 * (x - bas); corps += c330 * (x - corps); milieu += c1450 * (x - milieu);
      gl += c800 * (l - gl); gh += c5200 * (l - gh);
      dl += c800 * (d - dl); dh += c5200 * (d - dh);
      ga += c230 * (l - ga); gb += c2100 * (l - gb);
      da += c230 * (d - da); db += c2100 * (d - db);
      feutreG += cCabine * (gh - gl - feutreG); feutreD += cCabine * (dh - dl - feutreD);
      if (i < 0) continue;
      if (i && (i & (pas - 1)) === 0) {
        enveloppe = suiv; suiv = enveloppes(i + pas);
        profil = enveloppe[0]; lev = enveloppe[1]; der = enveloppe[2];
        dp = (suiv[0] - profil) / pas; dlv = (suiv[1] - lev) / pas; drv = (suiv[2] - der) / pas;
      }
      const commun = (.72 * (corps - bas) + .31 * (milieu - corps)) * profil;
      const g1 = lev * (.40 * feutreG + .24 * (gb - ga));
      const d1 = der * (.40 * feutreD + .24 * (db - da));
      profil += dp; lev += dlv; der += drv;
      const yL = compensation * (commun + .86 * g1 + .14 * d1);
      const yR = compensation * (commun + .86 * d1 + .14 * g1);
      if (i < n) { gauche[i] = yL; droite[i] = yR; }
      else {
        // Le début reçoit la continuation exacte de la fin, puis s'efface
        // progressivement. Les deux dérivées du fondu sont nulles aux bords.
        const j = i - n, u = j / (fondu - 1), w = u * u * (3 - 2 * u);
        gauche[j] = w * gauche[j] + (1 - w) * yL;
        droite[j] = w * droite[j] + (1 - w) * yR;
      }
    }
    // Impacts sur les flancs : bruit d'impact humide et deux modes amortis
    // de la tôle/plastique. Chaque événement traverse la couture modulo n.
    const e = alea(g ^ imul(v + 7, 0x85ebca6b));
    const nombre = round(82 + 75 * force);
    for (let k = 0; k < nombre; k++) {
      const debut = floor(e() * n);
      const gros = e() < .20, cote = e() < .5;
      const duree = gros ? .022 + .026 * e() : .005 + .011 * e();
      const m = round(duree * taux), attaque = max(2, round(taux * (gros ? .0013 : .00055)));
      const retard = round(taux * (.00025 + .00045 * e()));
      const amplitude = (gros ? .56 : .25) * (.30 + .70 * e());
      const f1 = (gros ? 290 : 560) + 620 * e();
      const f2 = f1 * (1.7 + .45 * e());
      const w1 = TAU * f1 / taux, w2 = TAU * f2 / taux;
      const p1 = e() * TAU, p2 = e() * TAU;
      const proche = cote ? gauche : droite, loin = cote ? droite : gauche;
      let grave = 0, aigu = 0;
      for (let j = 0; j < m; j++) {
        const bruit = 2 * e() - 1;
        grave += c330 * (bruit - grave); aigu += c5200 * (bruit - aigu);
        const u = min(1, j / attaque), z = j / (m - 1);
        const env = u * u * (3 - 2 * u) * (1 - z) * (1 - z) * (1 - z);
        const res = .43 * sin(w1 * j + p1) + .13 * sin(w2 * j + p2);
        const y = amplitude * env * (.62 * (aigu - grave) + res);
        const id = (debut + j) % n, id2 = (debut + j + retard) % n;
        proche[id] += y;
        loin[id2] += amplitude * env * (.15 * (aigu - grave) + .31 * res);
      }
    }
    // Centrage par canal, gain commun pour conserver la perspective stéréo.
    let mg = 0, md = 0;
    for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
    mg /= n; md /= n;
    let pic = 0;
    for (let i = 0; i < n; i++) {
      gauche[i] -= mg; droite[i] -= md;
      pic = max(pic, abs(gauche[i]), abs(droite[i]));
    }
    const gain = force * min(1.65, .86 / max(pic, 1e-12));
    for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
    return { gauche, droite };
  }
  B.poste['pneus-mouille-c'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
