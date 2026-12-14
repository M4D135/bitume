(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { sin, cos, exp, sqrt, abs, min, max, round } = Math;
  const borne = (x, a, b) => min(b, max(a, x));
  const doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };

  function entier(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Réponse impulsionnelle de la tôle/lisse : modes inharmoniques amortis.
  // Un coup sec excite la lisse entière ; le frottement l'entretient faiblement.
  function mode(f, duree, poids, taux) {
    f = min(f, .40 * taux);
    const w = TAU * f / taux, r = exp(-1 / (duree * taux));
    const a = 2 * r * cos(w), b = r * r, g = sin(w) * poids;
    let y1 = 0, y2 = 0;
    return x => { const y = a * y1 - b * y2 + g * x; y2 = y1; y1 = y; return y; };
  }

  function creer(options = {}) {
    const { taux = 48000, graine = 46, force = 1, variante = 0 } = options || {};
    const hz = Number.isFinite(taux) ? round(borne(taux, 8000, 192000)) : 48000;
    const intensite = Number.isFinite(force) ? borne(force, 0, 1) : 1;
    // Au-delà de 48 kHz, la bande audible ne gagne rien à recalculer la friction.
    // Interpolation du rendu interne : même geste, durée exacte, crête conservée.
    const interne = min(hz, 48000);
    const son = synthetiser(interne, graine, intensite, variante);
    if (hz === interne) return son;
    const n = round(1.8 * hz), gauche = new Float32Array(n), droite = new Float32Array(n);
    const rapport = (son.gauche.length - 1) / (n - 1);
    for (let i = 1; i < n - 1; i++) {
      const p = i * rapport, k = p | 0, f = p - k;
      gauche[i] = son.gauche[k] + f * (son.gauche[k + 1] - son.gauche[k]);
      droite[i] = son.droite[k] + f * (son.droite[k + 1] - son.droite[k]);
    }
    return { gauche, droite };
  }

  function synthetiser(hz, graine, intensite, variante) {
    const n = round(1.8 * hz), gauche = new Float32Array(n), droite = new Float32Array(n);
    if (!intensite) return { gauche, droite };
    const hasard = alea(entier(graine) ^ Math.imul(entier(variante), 0x9e3779b1));
    const bruit = alea(entier(graine) ^ Math.imul(entier(variante), 0x85ebca6b) ^ 0x6c8e9cf5);
    const cote = hasard() < .5 ? -1 : 1;
    const accord = .91 + .18 * hasard();
    // Reprises de contact de la carrosserie sur les montants, espacements irréguliers.
    const instants = [.025, .24, .52, .78, 1.035, 1.285, 1.49];
    const poids = [.76, .64, .93, .53, .78, .43, .29];
    const chocs = instants.map((t, j) => ({
      i: round((t + (hasard() - .5) * (j ? .048 : .012)) * hz),
      a: poids[j] * (.82 + .36 * hasard()),
      second: round((.012 + .020 * hasard()) * hz)
    }));
    const lisse = [
      mode(183 * accord, .095, .20, hz), mode(437 * accord, .071, .20, hz),
      mode(793 * accord, .057, .17, hz), mode(1361 * accord, .040, .15, hz),
      mode(2393 * accord, .030, .11, hz), mode(3491 * accord, .019, .070, hz)
    ];
    const alpha = f => 1 - exp(-TAU * f / hz);
    const aGrave = alpha(270), aGrain = alpha(1750), aAigu = alpha(min(6200, hz * .37));
    const aStereo = alpha(2000), aLent = alpha(38), aPression = alpha(8);
    const decChoc = exp(-1 / (.009 * hz)), decCreux = exp(-1 / (.038 * hz));
    const decMicro = exp(-1 / (.0016 * hz));
    let bas = 0, milieu = 0, haut = 0, lateral = 0, lent = 0, pression = 0;
    let impact = 0, creux = 0, micro = 0, phase = hasard() * TAU, phase2 = hasard() * TAU;
    let j = 0, sec = 0, sommeG = 0, sommeD = 0, sommeFenetre = 0;
    const p0 = hasard() * TAU, p1 = hasard() * TAU;
    const pas = 1 / hz, dt = TAU * pas;
    // Les modulations lentes sont interpolées à 1,5 kHz au taux usuel.
    let onde0 = sin(p0), onde1 = sin(p1), onde2 = 0, onde3 = sin(p1);
    let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
    const bloc = 32 * pas;
    // Une faible réflexion retardée sur la lisse s'étend du côté opposé.
    const retour = new Float32Array(max(1, round(.0031 * hz)));
    let indexRetour = 0;
    for (let i = 0; i < n; i++) {
      const t = i * pas;
      if ((i & 31) === 0) {
        const u = t + bloc;
        d0 = (sin(18 * u + p0) - onde0) / 32;
        d1 = (sin(11 * u + p1) - onde1) / 32;
        d2 = (sin(23 * u) - onde2) / 32;
        d3 = (sin(4.4 * u + p1) - onde3) / 32;
      }
      onde0 += d0; onde1 += d1; onde2 += d2; onde3 += d3;
      const w = 2 * bruit() - 1, w2 = 2 * bruit() - 1;
      bas += aGrave * (w - bas); milieu += aGrain * (w - milieu);
      haut += aAigu * (w - haut); lateral += aStereo * (w2 - lateral);
      lent += aLent * (w - lent); pression += aPression * (w2 - pression);
      let impulsion = 0;
      if (j < chocs.length && i === chocs[j].i) {
        impulsion = chocs[j].a; impact += impulsion; creux = .96; j++;
      }
      if (sec < chocs.length && i === chocs[sec].i + chocs[sec].second) {
        impulsion += .25 * chocs[sec].a; impact += .32 * chocs[sec].a; creux = max(creux, .55); sec++;
      }
      // Relâchement après chaque choc, puis pression croissante en glissement.
      const contact = doux((t - .009) / .033) * (1 - doux((t - 1.43) / .17));
      const charge = contact * (1 - .86 * creux) * borne(.70 + .14 * onde0 + .07 * onde2 + 5.2 * pression, .15, 1);
      // Aspérités individuelles : impulsions courtes et granulation de l'acier.
      if (bruit() < (190 + 340 * charge) * pas) micro += charge * (.18 + .82 * bruit());
      const abrasif = .43 * (milieu - bas) + .61 * (haut - milieu) + .20 * (w - haut);
      const rugueux = charge * (abrasif * (.78 + .48 * micro) + .24 * bas + .11 * micro * (w2 - lateral));
      // Stick-slip : deux crissements non accordés, brisés par la pression réelle.
      const f = accord * (1010 + 420 * charge + 215 * onde1 + 720 * lent + 155 * micro);
      phase += dt * borne(f, 480, hz * .19);
      phase2 += dt * borne(f * 1.53 + 130 * onde2 + 550 * pression, 650, hz * .32);
      if (phase > TAU) phase -= TAU;
      if (phase2 > TAU) phase2 -= TAU;
      const accroche = doux((charge - .30) / .52) * borne(.7 + 4 * lent, .1, 1);
      const cri = accroche * (.155 * sin(phase + 1.65 * micro) + .080 * sin(phase2));
      const excitation = impulsion + .0038 * charge * w + .003 * micro * w2;
      let acier = 0;
      for (let k = 0; k < lisse.length; k++) acier += lisse[k](excitation);
      const claquement = impact * (.49 * (haut - bas) + .25 * bas + .18 * (w - haut));
      const direct = rugueux + cri + acier + claquement;
      const echo = retour[indexRetour];
      retour[indexRetour] = acier;
      if (++indexRetour === retour.length) indexRetour = 0;
      const diffusion = .13 * charge * (w2 - lateral) + .065 * impact * (w2 - lateral);
      const pan = cote * (.18 + .055 * onde3);
      const fenetre = doux(t / .007) * (1 - doux((t - 1.64) / .159));
      gauche[i] = fenetre * (direct * (1 + pan) + diffusion + (.08 - .04 * cote) * echo);
      droite[i] = fenetre * (direct * (1 - pan) - .8 * diffusion + (.08 + .04 * cote) * echo);
      sommeG += gauche[i]; sommeD += droite[i]; sommeFenetre += fenetre;
      impact *= decChoc; creux *= decCreux; micro *= decMicro;
    }
    // Retrait exact de la composante continue, sans ressaut aux extrémités.
    const dcG = sommeG / sommeFenetre, dcD = sommeD / sommeFenetre;
    let pic = 0;
    for (let i = 0; i < n; i++) {
      const t = i * pas, fenetre = doux(t / .007) * (1 - doux((t - 1.64) / .159));
      gauche[i] -= dcG * fenetre; droite[i] -= dcD * fenetre;
      pic = max(pic, abs(gauche[i]), abs(droite[i]));
    }
    const gain = min(1.65, .86 / max(pic, 1e-12)) * intensite;
    for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
    gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
    return { gauche, droite };
  }
  B.poste['raclement-glissiere-c'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
