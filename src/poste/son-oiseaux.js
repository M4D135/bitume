(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const borner = (x, a, b) => Math.min(b, Math.max(a, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Un syrinx : glissement de hauteur continu, deux/trois harmoniques et souffle
  // filtré. La distance atténue le son direct, les aigus et élargit ses réflexions.
  function syllabe(ctx, debut, duree, f0, f1, courbe, force, distance, azimut, genre) {
    const { gauche, droite, taux } = ctx;
    // Le bruit par syllabe a son propre flux : le score reste stable au taux choisi.
    const r = alea((ctx.r() * 4294967296) >>> 0);
    const n = Math.round(duree * taux), depart = Math.round(debut * taux);
    const retard = Math.round(taux * .00055 * azimut);
    const dl = Math.max(0, retard), dr = Math.max(0, -retard);
    const gl = Math.sqrt((1 - azimut * .70) / 2), gr = Math.sqrt((1 + azimut * .70) / 2);
    const echo1 = Math.round(taux * (.026 + .035 * distance));
    const echo2 = Math.round(taux * (.068 + .062 * distance));
    const echo3 = Math.round(taux * (.101 + .075 * distance));
    const coupeEcho = 1 - Math.exp(-TAU * Math.min(.25 * taux, 3100 / (1 + distance)) / taux);
    const gain = force / (1 + 3.2 * distance);
    const air = 1 - .63 * distance;
    const reflexion = .09 + .24 * distance;
    const coupe = 1 - Math.exp(-TAU * Math.min(.38 * taux, 9500 / (1 + 2.8 * distance)) / taux);
    const souffleHaut = 1 - Math.exp(-TAU * Math.min(.38 * taux, 6100) / taux);
    const souffleBas = 1 - Math.exp(-TAU * Math.min(.15 * taux, 900) / taux);
    const vibrato = genre === 0 ? 8 + r() * 12 : genre === 1 ? 29 + r() * 14 : 16 + r() * 7;
    const profondeur = genre === 0 ? .009 : genre === 1 ? .041 : .024;
    const grain = genre === 0 ? .018 : genre === 1 ? .27 : .19;
    const h2 = genre === 0 ? .12 : genre === 1 ? .68 : .43;
    const h3 = genre === 0 ? .028 : genre === 1 ? .25 : .16;
    const attaque = genre === 0 ? .09 : .13, relache = genre === 0 ? .23 : .28;
    let phase = r() * TAU, lp = 0, haut = 0, bas = 0, instable = 0, diffus = 0;
    const vphase = r() * TAU;
    const vitesse = TAU * vibrato / taux, errance = TAU * (2.1 + r() * 2.7) / taux;
    const limite = taux * .44;
    const echelle = Math.min(1, limite * .86 / (Math.max(f0, f1) + Math.abs(courbe)));
    f0 *= echelle; f1 *= echelle; courbe *= echelle;
    for (let i = 0; i < n; i++) {
      const u = i / Math.max(1, n - 1);
      const v = Math.sin(vphase + vitesse * i + .83 * Math.sin(errance * i + vphase));
      const blanc = r() * 2 - 1;
      instable += Math.min(.09, 600 / taux) * (blanc - instable);
      const f = borner((f0 + (f1 - f0) * u + courbe * 4 * u * (1 - u)) * (1 + profondeur * v * (.35 + .65 * u) + (genre ? .09 : .025) * instable), 100, limite * .93);
      phase += TAU * f / taux;
      const s = Math.sin(phase), c = Math.cos(phase);
      const a2 = borner((limite - 2 * f) / (taux * .055), 0, 1);
      const a3 = borner((limite - 3 * f) / (taux * .055), 0, 1);
      haut += souffleHaut * (blanc - haut);
      bas += souffleBas * (blanc - bas);
      const bruit = haut - bas;
      const attaqueU = Math.min(1, u / attaque), relacheU = Math.min(1, (1 - u) / relache);
      const e = attaqueU * attaqueU * (3 - 2 * attaqueU) * relacheU * relacheU * (3 - 2 * relacheU);
      const rugosite = genre === 0 ? 1 : .81 + .13 * v + .26 * instable;
      const brut = s + air * (h2 * a2 * 2 * s * c * (1 + .18 * v) + h3 * a3 * s * (3 - 4 * s * s)) + grain * air * bruit;
      lp += coupe * (brut - lp);
      const x = e * gain * rugosite * lp;
      diffus += coupeEcho * (lp - diffus);
      const reflet = e * gain * rugosite * diffus * reflexion;
      const j = depart + i;
      // Les événements restent à l'intérieur de la fenêtre, queues comprises.
      if (j + dl < gauche.length) gauche[j + dl] += x * gl;
      if (j + dr < droite.length) droite[j + dr] += x * gr;
      if (j + echo1 < gauche.length) gauche[j + echo1] += reflet * (.54 + .12 * azimut);
      if (j + echo2 < droite.length) droite[j + echo2] += reflet * (.54 - .12 * azimut);
      if (j + echo3 < gauche.length) {
        gauche[j + echo3] += reflet * .23;
        droite[j + echo3] += reflet * .18;
      }
    }
  }

  function foret(ctx, force) {
    const r = ctx.r;
    // Trois chanteurs imaginaires, chacun garde sa place et sa signature.
    const oiseaux = [[2900, -.67, .18], [4300, .54, .58], [2200, .19, .37]];
    const rendezVous = [[.48, 0], [2.15, 1], [4.95, 2], [6.8, 0], [7.95, 1], [11.8, 2], [15.1, 0], [17.4, 1]];
    for (const [instant, id] of rendezVous) {
      const [base, pan, loin] = oiseaux[id];
      let t = instant + .72 * r();
      const f = base * (.88 + .24 * r());
      const distance = borner(loin + (r() - .5) * .32, .03, .92);
      const azimut = borner(pan + (r() - .5) * .23, -1, 1);
      const amp = force * (.32 + .15 * r());
      const notes = id === 0 ? 2 + Math.floor(r() * 3) : id === 1 ? 4 + Math.floor(r() * 4) : 2 + Math.floor(r() * 2);
      for (let j = 0; j < notes; j++) {
        const d = id === 1 ? .055 + .045 * r() : .13 + .15 * r();
        const a = f * (id === 0 ? .87 + .10 * j : id === 1 ? 1.10 - .085 * j : 1.05 - .17 * j);
        const b = a * (id === 1 ? .84 : id === 2 ? 1.27 : 1.07);
        syllabe(ctx, t, d, a, b, (r() - .40) * a * .25, amp * (.74 + .26 * r()), distance, azimut, 0);
        t += d + (id === 1 ? .035 + .04 * r() : .08 + .12 * r());
      }
    }
  }

  function cri(ctx, force, mouette) {
    const r = ctx.r, azimut = (r() - .5) * 1.5, distance = .12 + r() * .28;
    const f = (mouette ? 1130 : 2400) * (.93 + .14 * r());
    if (mouette) {
      syllabe(ctx, .18, .42, f * .72, f * 1.02, f * .35, force * .47, distance, azimut, 1);
      syllabe(ctx, .69, .65, f * 1.14, f * .79, f * .30, force * .56, distance, azimut, 1);
      syllabe(ctx, 1.46, .33, f * .93, f * .64, f * .13, force * .36, distance, azimut, 1);
    } else {
      syllabe(ctx, .19, 1.10, f * 1.12, f * .55, f * .22, force * .57, distance, azimut, 2);
      syllabe(ctx, 1.42, .39, f * .92, f * .59, -f * .04, force * .27, distance, azimut, 2);
    }
  }

  B.poste['son-oiseaux'] = {
    // foret : ambiance bouclable de 20 s ; mouette et rapace : cris isolés de 2,4 s.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borner(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .8;
      const variante = o.variante === 'mouette' || o.variante === 1 ? 1 : o.variante === 'rapace' || o.variante === 2 ? 2 : 0;
      const n = Math.round(taux * (variante ? 2.4 : 20));
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      const ctx = { gauche, droite, taux, r: alea(graineEntiere(o.graine)) };
      if (force > 0) {
        if (variante) cri(ctx, force, variante === 1);
        else foret(ctx, force);
      }
      // Retrait exact de la moyenne et plafond commun : aucun écrêtage ni
      // normalisation qui ferait disparaître le réglage de force.
      let mg = 0, md = 0, pic = 0;
      for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
      mg /= n; md /= n;
      for (let i = 0; i < n; i++) pic = Math.max(pic, Math.abs(gauche[i] - mg), Math.abs(droite[i] - md));
      const g = pic > .85 ? .85 / pic : 1;
      for (let i = 0; i < n; i++) { gauche[i] = (gauche[i] - mg) * g; droite[i] = (droite[i] - md) * g; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
