(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { sin, cos, exp, sqrt, abs, min, max, round } = Math;
  const borne = (x, a, b) => min(b, max(a, x));
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let z = Math.imul(s ^ (s >>> 15), 1 | s);
      z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
      return ((z ^ (z >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  B.poste['raclement-glissiere-b'] = {
    creer: function creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : 1;
      const graine = entier(o.graine, 446) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1);
      const n = round(taux * 1.8), gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      // Au-delà de 48 kHz, la bande audible ne gagne rien à multiplier les modes.
      // Interpolation linéaire sans image spectrale forte, durée et continu corrigés.
      if (taux > 48000) {
        const s = creer({ taux: 48000, graine: o.graine, variante: o.variante, force });
        const ratio = (s.gauche.length-1)/(n-1);
        for (const [source, cible] of [[s.gauche,gauche],[s.droite,droite]]) {
          let somme = 0, poids = 0;
          for (let i = 1; i < n-1; i++) {
            const p = i*ratio, j = p|0, u = p-j;
            cible[i] = source[j] + u*(source[j+1]-source[j]); somme += cible[i];
            poids += min(1,i/64,(n-1-i)/64);
          }
          const dc = somme/poids;
          for (let i = 1; i < n-1; i++) cible[i] -= dc*min(1,i/64,(n-1-i)/64);
        }
        return { gauche, droite };
      }
      const hasard = alea(graine), bruit = alea(graine ^ 0x76b7d913), cote = alea(graine ^ 0x49ea89ab);
      // Pression de la tôle contre la lisse : décrochements et reprises non périodiques.
      // Les points intermédiaires sont perturbés indépendamment, sans motif répété.
      const contacts = [[0,0],[.012,.72],[.052,1],[.14,.63],[.23,.86],[.31,.10],
        [.345,.94],[.43,.57],[.54,.79],[.61,.21],[.665,.88],[.77,.62],
        [.88,.08],[.91,.73],[1.02,.92],[1.13,.37],[1.21,.69],[1.29,.17],
        [1.35,.61],[1.46,.42],[1.53,.10],[1.59,0],[1.8,0]];
      for (let j = 1; j < contacts.length - 2; j++) {
        contacts[j][0] += hasard() * (j === 1 ? .002 : .009);
        contacts[j][1] = borne(contacts[j][1] * (1 + .21 * hasard()), .02, 1);
      }
      // Chaque heurt a une intensité, un instant et une réponse de lisse propres.
      const chocs = [[.014,.86],[.337,.63],[.65,.34],[.904,.79],[1.205,.47],[1.346,.31],[1.51,.22]]
        .map(([t,a],j) => [round(taux * (t + hasard() * (j ? .011 : .003))), a * (1 + .23 * hasard())]);
      // Modes amortis d'une poutre d'acier profilée, non harmoniques et légèrement désaccordés.
      const modes = [[378,.084,.085],[731,.068,.09],[1247,.057,.12],[2183,.045,.12],[3649,.032,.11],[5633,.022,.065]];
      const co = [], r2 = [], gain = [], frappe = [], pan = [], y1 = [], y2 = [];
      for (const [f, duree, poids] of modes) {
        const frequence = f * (1 + .053 * hasard());
        if (frequence > taux * .43) continue;
        const w = TAU * frequence / taux, r = exp(-1 / (taux * duree)), s = sin(w);
        co.push(2 * r * cos(w)); r2.push(r * r);
        gain.push(poids * s * sqrt(1 - r * r) * .85);
        frappe.push(poids * s * (.72 + .26 * hasard()));
        pan.push(.38 * hasard()); y1.push(0); y2.push(0);
      }
      const signatures = chocs.map(() => modes.map(() => .65 + .35 * hasard()));
      const aGrave = 1 - exp(-TAU * 220 / taux), aRugueux = 1 - exp(-TAU * 1150 / taux);
      const aAigu = 1 - exp(-TAU * min(6400, taux * .39) / taux);
      const aDerive = 1 - exp(-TAU * 140 / taux), aPan = 1 - exp(-TAU * 2.8 / taux), aRape = 1 - exp(-TAU * 450 / taux);
      const amortiChoc = exp(-1 / (.008 * taux)), amortiGrain = exp(-1 / (.0015 * taux));
      const fondu = max(2, round(.012 * taux)), fin = max(2, round(.065 * taux));
      let j = 0, k = 0, grave = 0, rugueux = 0, aigu = 0, derive = 0, position = 0, rape = 0;
      let phase = hasard() * TAU, phase2 = hasard() * TAU, choc = 0, grain = 0, signe = 1;
      let sommeG = 0, sommeD = 0, sommeFenetre = 0;
      for (let i = 0; i < n; i++) {
        const t = i / taux;
        while (j < contacts.length - 2 && t >= contacts[j+1][0]) j++;
        const u = borne((t - contacts[j][0]) / (contacts[j+1][0] - contacts[j][0]), 0, 1);
        const lisse = u*u*(3-2*u);
        const p = contacts[j][1] + (contacts[j+1][1] - contacts[j][1]) * lisse;
        const b = bruit(), c = cote();
        grave += aGrave * (b - grave); rugueux += aRugueux * (b - rugueux); aigu += aAigu * (b - aigu);
        derive += aDerive * (c - derive); position += aPan * (c - position); rape += aRape * (c - rape);
        let impulsion = 0;
        if (k < chocs.length && i >= chocs[k][0]) {
          impulsion = chocs[k++][1]; choc += impulsion;
        }
        choc *= amortiChoc;
        // Accrocs microscopiques : processus stochastique, pas de train d'impulsions régulier.
        if (p > .06 && abs(b) > 1 - (45 + 110*p)/taux) { grain += .18 + .22*p; signe = c < 0 ? -1 : 1; }
        grain *= amortiGrain;
        const traction = p * (.87 + .45 * derive + .68 * rape);
        const excitation = traction * (.65*b + .35*(b-rugueux)) + choc*b*.7 + grain*signe*.24;
        let metalG = 0, metalD = 0;
        for (let m = 0; m < co.length; m++) {
          const y = co[m]*y1[m] - r2[m]*y2[m] + gain[m]*excitation + frappe[m]*impulsion*(impulsion ? signatures[k-1][m] : 0);
          y2[m] = y1[m]; y1[m] = y;
          metalG += y*(1-pan[m]); metalD += y*(1+pan[m]);
        }
        // Stick-slip : deux stries instables glissent en fréquence avec la pression.
        const f = min(taux*.36, 1250 + 1870*p + 1550*derive + 260*t);
        phase += TAU*f/taux; if (phase > TAU) phase -= TAU;
        phase2 += TAU*min(taux*.42, f*1.67 + 680*derive)/taux; if (phase2 > TAU) phase2 -= TAU;
        const cri = traction*traction*(.14*sin(phase) + .047*sin(phase2))*(.62 + .38*abs(b));
        const frottement = traction*(.34*(aigu-rugueux) + .27*(b-aigu) + .13*(rugueux-grave) + .13*grave);
        const impact = choc*(.42*(b-rugueux) + .27*grave) + grain*signe*.16;
        const large = traction*.075*(c-.6*b) + choc*.055*c;
        const panContact = borne(-.17 + .28*t/1.8 + .6*position, -.45, .45);
        const w = min(1,i/fondu,(n-1-i)/fin);
        const fenetre = w*w*(3-2*w);
        const l = ((frottement+cri+impact)*(1-panContact) + metalG + large)*fenetre;
        const r = ((frottement+cri+impact)*(1+panContact) + metalD - large)*fenetre;
        gauche[i] = l; droite[i] = r; sommeG += gauche[i]; sommeD += droite[i]; sommeFenetre += fenetre;
      }
      // Retire le continu en préservant les extrémités nulles, puis gain commun stéréo.
      const dcG = sommeG/sommeFenetre, dcD = sommeD/sommeFenetre;
      let crete = 0;
      for (let i = 0; i < n; i++) {
        const u = min(1,i/fondu,(n-1-i)/fin), w = u*u*(3-2*u);
        gauche[i] -= dcG*w; droite[i] -= dcD*w;
        crete = max(crete,abs(gauche[i]),abs(droite[i]));
      }
      const volume = min(1.7,.83/max(1e-12,crete))*force;
      for (let i = 0; i < n; i++) { gauche[i] *= volume; droite[i] *= volume; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
