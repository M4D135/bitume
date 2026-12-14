(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function cle(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function bruit(i, k) {
    let h = Math.imul(i ^ k, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  }
  const coef = (hz, taux) => 1 - Math.exp(-TAU * hz / taux);
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Number.isFinite(o.taux) ? Math.round(clamp(o.taux, 8000, 192000)) : 48000;
    const force = Number.isFinite(o.force) ? clamp(o.force, 0, 1) : .65;
    const n = taux * 10, gauche = new Float32Array(n), droite = new Float32Array(n);
    if (!force) return { gauche, droite };
    const k = cle(o.graine, 631) ^ Math.imul(cle(o.variante, 0), 0x6d2b79f5);
    let compteur = 0;
    const r = () => .5 + .5 * bruit(++compteur, k ^ 0x3c6ef372);
    const p0 = r() * TAU, p1 = r() * TAU, p2 = r() * TAU;
    const c0 = coef(28, taux), c1 = coef(175, taux), c2 = coef(760, taux);
    const c3 = coef(2900, taux), c4 = coef(Math.min(5900, taux * .43), taux);
    let bas = 0, souffle = 0, milieu = 0, l1 = 0, l2 = 0, l3 = 0, d1 = 0, d2 = 0, d3 = 0;
    // Le filtre lit la fin de la même période avant son premier échantillon.
    // 0,35 s > 60 constantes de temps du filtre le plus lent.
    for (let i = -Math.ceil(.35 * taux); i < n; i++) {
      const j = i < 0 ? n + i : i;
      const w = bruit(j, k), l = bruit(j, k ^ 0x726a8f3d), d = bruit(j, k ^ 0x19b831af);
      bas += c0 * (w - bas); souffle += c1 * (w - souffle); milieu += c2 * (w - milieu);
      l1 += c2 * (l - l1); l2 += c3 * (l - l2); l3 += c4 * (l - l3);
      d1 += c2 * (d - d1); d2 += c3 * (d - d2); d3 += c4 * (d - d3);
      if (i < 0) continue;
      const a = TAU * i / n;
      // Rafales non synchrones, houppier au loin et lisière proche indépendante.
      const vent = .53 + .24 * Math.sin(2*a+p0) + .15 * Math.sin(3*a+p1) + .095 * Math.cos(7*a+p2);
      const fl = .75 + .23 * Math.sin(5*a+p2), fd = .75 + .23 * Math.cos(4*a+p1);
      const commun = (.29 * (souffle-bas) + .13 * (milieu-souffle)) * vent;
      const derives = .055 * (l1-d1) * vent;
      const secL = (.21 * (l2-l1) + .095 * (l3-l2)) * fl;
      const secD = (.21 * (d2-d1) + .095 * (d3-d2)) * fd;
      gauche[i] = commun + derives + (.86*secL+.14*secD) * (.28+vent);
      droite[i] = commun - derives + (.86*secD+.14*secL) * (.28+vent);
    }
    function ajouter(debut, duree, pan, echantillon) {
      const depart = Math.floor(debut * taux), m = Math.floor(duree * taux);
      const gl = Math.sqrt((1-pan)*.5), gd = Math.sqrt((1+pan)*.5);
      for (let j = 0; j < m; j++) {
        const v = echantillon(j / taux, j, m);
        const i = (depart+j) % n;
        gauche[i] += v*gl; droite[i] += v*gd;
      }
    }
    // Petits froissements : feuilles cassantes en paquets, et non souffle blanc uniforme.
    for (let g = 0; g < 13; g++) {
      const debut = 10*r(), pan = 1.65*r()-.825, quantite = 7+Math.floor(9*r());
      for (let j = 0; j < quantite; j++) {
        const t = debut+.55*r(), duree = .018+.065*r(), amp = .105+.12*r();
        const salt = cle(r()*4294967296, 0), fc = coef(1200+1800*r(), taux);
        let z = 0, y = 0;
        ajouter(t, duree, clamp(pan+.35*(r()-.5), -.95,.95), (u, i, m) => {
          const w = bruit(i,salt); z += fc*(w-z); y += c4*(w-y);
          const e = Math.sin(Math.PI*i/m);
          return (y-z)*e*e*amp*(.76+.24*Math.cos(95*u));
        });
      }
    }
    // Une branche cède sous la contrainte : fentes courtes, claquement, bois résonnant.
    const branche = 3.75+.8*r(), panBois = -.50+.20*r();
    for (let j = 0; j < 5; j++) {
      const debut = branche + [0,.027,.063,.107,.166][j];
      const amp = [.12,.22,.46,.19,.09][j]*(.86+.25*r());
      const salt = cle(r()*4294967296, 0), f = 230+170*r();
      let z = 0;
      ajouter(debut, .14, panBois, (t,i,m) => {
        const w = bruit(i,salt); z += c3*(w-z);
        const e = Math.min(1,t/.0015)*Math.exp(-t*48)*(1-i/m);
        const bois = .48*z+.22*w+.20*Math.sin(TAU*f*t)*Math.exp(-t*24)
          +.10*Math.sin(TAU*2.71*f*t)*Math.exp(-t*57);
        return amp*e*bois;
      });
    }
    // Deux oiseaux éloignés, chacun sa phrase, petites inflexions et queue diffuse.
    for (let b = 0; b < 2; b++) {
      const debut = (b ? 6.55 : 1.15)+.48*r(), pan = b ? .58 : -.63;
      for (let j = 0; j < (b ? 3 : 2); j++) {
        const duree = .105+.085*r(), f = (b ? 2180 : 3060)+260*r()-j*115;
        const sweep = (b ? 470 : -640)*(.8+.4*r());
        const amp = .040+.012*r(), debutNote = debut+j*(b ? .23 : .28);
        const harmonique = 2*(f+Math.max(0,sweep)+120) < .44*taux ? .075 : 0;
        ajouter(debutNote, duree, pan, (t,i,m) => {
          const u = i/m, e = Math.sin(Math.PI*u)**1.6*(1-.35*u);
          const phase = TAU*(f*t+sweep*t*u*.5+(b ? 120 : -85)*t*u*u/3)
            +.50*Math.sin(TAU*(b ? 31 : 22)*t);
          return amp*e*(Math.sin(phase)+harmonique*Math.sin(2*phase)+.025*bruit(i,k^b));
        });
        ajouter(debutNote+.047, duree, -pan*.35, (t,i,m) => {
          const e = Math.sin(Math.PI*i/m)**2;
          return amp*.16*e*Math.sin(TAU*(f*t+sweep*t*i/m*.5));
        });
      }
    }
    // Retrait de la composante continue avant une éventuelle réduction de crête.
    let sg = 0, sd = 0, max = 0;
    for (let i = 0; i < n; i++) { sg += gauche[i]; sd += droite[i]; }
    sg /= n; sd /= n;
    for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(gauche[i]-sg), Math.abs(droite[i]-sd));
    const gain = Math.min(1.65*force, .87/Math.max(max,1e-9));
    for (let i = 0; i < n; i++) { gauche[i]=(gauche[i]-sg)*gain; droite[i]=(droite[i]-sd)*gain; }
    return { gauche, droite };
  }
  B.poste['foret-automne-d'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
