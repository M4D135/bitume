(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI, TAU = 2 * PI;
  const imul = Math.imul, max = Math.max, min = Math.min, abs = Math.abs;
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function melange(x) {
    x = imul(x ^ (x >>> 16), 0x7feb352d);
    x = imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Number.isFinite(o.taux) ? min(192000, max(8000, Math.round(o.taux))) : 48000;
    const force = Number.isFinite(o.force) ? max(0, min(1, o.force)) : .65;
    const graine = melange(entier(o.graine, 445) ^ melange(entier(o.variante, 0)));
    const n = taux * 10, gauche = new Float32Array(n), droite = new Float32Array(n);
    if (!force) return { gauche, droite };
    let etat = graine;
    const r = () => { etat = (etat + 0x9e3779b9) >>> 0; return melange(etat) / 4294967296; };
    const coef = f => 1 - Math.exp(-TAU * f / taux);
    const sin = Math.sin, exp = Math.exp, sqrt = Math.sqrt;
    // Courbes circulaires de rafales : aucune remise à zéro au raccord.
    function courbe(m, bas, haut) {
      const a = Array.from({ length: m }, () => bas + (haut - bas) * r());
      const b = new Float32Array(1001);
      for (let i = 0; i <= 1000; i++) {
        const x = i * m / 1000, j = x | 0, f = x - j, u = f * f * (3 - 2 * f);
        b[i] = a[j % m] + (a[(j + 1) % m] - a[j % m]) * u;
      }
      return b;
    }
    const souffle = courbe(13, .25, 1), houppierG = courbe(27, .12, 1), houppierD = courbe(23, .15, .95);
    const frissonG = courbe(83, .25, 1), frissonD = courbe(71, .22, 1);
    const c0 = coef(48), c1 = coef(410), c2 = coef(1150), c3 = coef(min(5400, taux * .43)), c4 = coef(min(7600, taux * .45));
    const cleG = melange(graine ^ 0x2cab6781), cleD = melange(graine ^ 0x9a2875ec);
    let aG = 0, bG = 0, cG = 0, dG = 0, eG = 0, aD = 0, bD = 0, cD = 0, dD = 0, eD = 0;
    // Préchauffage par les échantillons de la fin de la boucle, plutôt qu'un fondu au silence.
    const pre = Math.ceil(taux * .25), pas = 1000 / n;
    for (let i = -pre; i < n; i++) {
      const j = i < 0 ? i + n : i;
      const k = imul(j + 1, 0x9e3779b9);
      const l = melange(k ^ cleG) / 2147483648 - 1;
      const rr = melange(k ^ cleD) / 2147483648 - 1;
      aG += c0 * (l - aG); bG += c1 * (l - bG); cG += c2 * (l - cG); eG += c4 * (l - eG); dG += c3 * (eG - dG);
      aD += c0 * (rr - aD); bD += c1 * (rr - bD); cD += c2 * (rr - cD); eD += c4 * (rr - eD); dD += c3 * (eD - dD);
      if (i < 0) continue;
      const x = i * pas, ix = x | 0, f = x - ix;
      const v = souffle[ix] + (souffle[ix + 1] - souffle[ix]) * f;
      const g = houppierG[ix] + (houppierG[ix + 1] - houppierG[ix]) * f;
      const d = houppierD[ix] + (houppierD[ix + 1] - houppierD[ix]) * f;
      const fg = frissonG[ix] + (frissonG[ix + 1] - frissonG[ix]) * f;
      const fd = frissonD[ix] + (frissonD[ix + 1] - frissonD[ix]) * f;
      const wG = bG - aG, wD = bD - aD;
      const secG = dG - cG, secD = dD - cD;
      const bruitG = (wG * .74 + wD * .26) * (.09 + .29 * v);
      const bruitD = (wD * .76 + wG * .24) * (.08 + .27 * v);
      gauche[i] = bruitG + (secG * .79 + secD * .21) * (.06 + .30 * v * g * fg) + .038 * (cG - bG);
      droite[i] = bruitD + (secD * .83 + secG * .17) * (.055 + .31 * v * d * fd) + .034 * (cD - bD);
    }
    function poser(debut, duree, pan, forme, gain) {
      const offset = Math.floor(debut * taux), m = max(2, Math.floor(duree * taux));
      const gl = sqrt((1 - pan) * .5) * gain, gd = sqrt((1 + pan) * .5) * gain;
      for (let i = 0; i < m; i++) {
        const j = (offset + i) % n, y = forme(i / taux, i / (m - 1));
        gauche[j] += gl * y; droite[j] += gd * y;
      }
    }
    // Petits froissements groupés, à différentes profondeurs et sans cadence.
    let temps = r() * .23;
    while (temps < 10) {
      const pan = r() * 1.7 - .85, duree = .032 + .135 * r(), amp = .032 + .105 * r();
      const pli = .20 + .49 * r(), largeur = .06 + .15 * r(), second = .35 + .5 * r();
      let lo = 0, hi = 0;
      const al = coef(620 + r() * 1400), ah = coef(min(taux * .44, 3200 + r() * 3700));
      poser(temps, duree, pan, (t, u) => {
        const bruit = r() * 2 - 1;
        lo += al * (bruit - lo); hi += ah * (bruit - hi);
        const attaque = min(1, u * 18) * (1 - u) ** 3;
        const v = max(0, 1 - abs(u - pli) / largeur);
        const env = .65 * attaque + second * v * v * (1 - u);
        return (hi - lo) * env;
      }, amp);
      temps += .030 + .45 * r() * r() + .16 * r();
    }
    // Un seul craquement de branche, fracture puis deux éclats plus discrets.
    const debut = 4.65 + r() * 1.05, panBois = -.30 - .32 * r();
    for (const [retard, duree, gain] of [[0, .145, .20], [.019 + .014 * r(), .108, .115], [.092 + .035 * r(), .092, .066]]) {
      const f1 = 410 + 260 * r(), f2 = 1180 + 500 * r(), f3 = 2310 + 540 * r();
      let lp = 0; const c = coef(850);
      poser(debut + retard, duree, panBois + retard, (t, u) => {
        const z = r() * 2 - 1; lp += c * (z - lp);
        const env = min(1, t * 1200) * (1 - u) ** 2;
        const reson = .44 * sin(TAU * f1 * t) + .20 * sin(TAU * f2 * t) + .09 * sin(TAU * f3 * t);
        return env * (exp(-t * 115) * (z - lp) + exp(-t * 34) * reson);
      }, gain);
    }
    // Deux oiseaux éloignés, espèces non imposées : phrasés et pans distincts.
    function oiseau(debut, pan, notes, gain) {
      for (const [retard, duree, f0, f1, courbure] of notes) {
        const a = f0 * (.94 + .12 * r()), b = f1 * (.94 + .12 * r());
        const limite = min(1, taux * .38 / max(a, b));
        const freq = a * limite, delta = (b - a) * limite, arc = courbure * limite;
        const phase0 = TAU * r(), vibrato = 12 + 15 * r();
        const harmonique = max(a, b) * limite * 2.2 < taux * .48 ? .065 : 0;
        const onde = (t, u) => {
          const phase = phase0 + TAU * (freq * t + .5 * delta * t * u + arc * t * u * (.5 - u / 3)) + .15 * sin(TAU * vibrato * t);
          const env = sin(PI * u) ** 2;
          return env * (sin(phase) + harmonique * sin(2 * phase + .6));
        };
        poser(debut + retard, duree, pan, onde, gain * (.78 + .22 * r()));
        // Réflexion diffuse, plus faible et décentrée (lisière distante).
        poser(debut + retard + .047, duree, -pan * .34, onde, gain * .13);
      }
    }
    oiseau(1.38 + .54 * r(), -.58, [[0,.105,2520,3270,350],[.164,.138,3410,2630,-420],[.384,.088,2860,3510,180]], .039);
    oiseau(7.05 + .59 * r(), .67, [[0,.19,1730,2250,420],[.29,.116,2390,1840,260]], .036);
    // Retrait exact de la composante continue, gain commun aux deux canaux.
    let mg = 0, md = 0, pic = 0;
    for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
    mg /= n; md /= n;
    for (let i = 0; i < n; i++) {
      gauche[i] -= mg; droite[i] -= md;
      pic = max(pic, abs(gauche[i]), abs(droite[i]));
    }
    const gain = min(1.28 * force, .875 / max(pic, 1e-12));
    for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
    return { gauche, droite };
  }
  B.poste['foret-automne-b'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
