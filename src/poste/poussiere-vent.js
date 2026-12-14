(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2, MAX = 1200, STRIDE = 12;
  const fini = (v, d) => Number.isFinite(v) ? v : d;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const doux = v => { v = borne(v, 0, 1); return v * v * (3 - 2 * v); };
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 14;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(g) {
    let s = g;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // x avant, y haut, z droite. Vent en m/s, direction 0 = +x.
  // Instances : x,y,z,longueur,hauteur,largeur,azimut,opacite,R,V,B,grain.
  // Dimensions entières en mètres; RGB linéaire, opacité non prémultipliée.
  // Grain 0 = poussière douce, 1 = sable près du sol. Le rendu compose
  // des ellipsoïdes à densité radiale douce, sans texture ni quad opaque.
  B.poste['poussiere-vent'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const nombre = borne(Math.floor(fini(o.nombre, 960)), 0, MAX);
      const rayon = borne(fini(o.rayon, 34), 8, 120);
      const cx = borne(fini(o.x, 0), -1e6, 1e6), cz = borne(fini(o.z, 0), -1e6, 1e6);
      const sec = borne(fini(o.secheresse, 1), 0, 1);
      const r = alea(graineEntiere(o.graine));
      const instances = new Float32Array(nombre * STRIDE);
      const groupes = Math.min(16, Math.ceil(nombre / 60));
      const phases = new Float64Array(groupes), laterales = new Float64Array(groupes);
      const frequences = new Float64Array(groupes), amplitudes = new Float64Array(groupes);
      const decalages = new Float64Array(groupes), centres = new Float64Array(groupes);
      const ages = new Float64Array(nombre), vies = new Float64Array(nombre);
      const offsets = new Float64Array(nombre), ecarts = new Float64Array(nombre);
      const grains = new Float64Array(nombre), teintes = new Float64Array(nombre);
      const naissances = new Float64Array(nombre);
      for (let k = 0; k < groupes; k++) {
        phases[k] = r() * TAU;
        laterales[k] = ((k + .5) / groupes * 2 - 1) * rayon * .65 + (r() - .5) * 4;
        frequences[k] = .19 + .18 * r();
        amplitudes[k] = 1.6 + 3.6 * r();
        decalages[k] = r() * TAU; centres[k] = r();
      }
      for (let i = 0; i < nombre; i++) {
        vies[i] = 4 + 3 * r(); ages[i] = ((centres[i % groupes] + (r() + r() - 1) * .24 + 1) % 1) * vies[i];
        offsets[i] = (r() - .5) * 2.8; ecarts[i] = (r() + r() - 1) * 2.4;
        grains[i] = r() < .24 ? 1 : 0; teintes[i] = r();
        naissances[i] = r() * TAU;
      }
      let t = 0, dx = 1, dz = 0, vitesse = 0, force = 0;
      function lireVent(vent) {
        let v = vent;
        if (typeof v === 'function') v = v(cx, cz);
        let x = 0, z = 0, f = -1;
        if (typeof v === 'number') x = fini(v, 0);
        else if (v && typeof v === 'object') {
          if (Number.isFinite(v.vx) || Number.isFinite(v.vz)) {
            x = fini(v.vx, 0); z = fini(v.vz, 0);
          } else {
            const a = fini(v.direction, 0), s = borne(fini(v.vitesse, fini(v.force, 0) * 14), 0, 40);
            x = Math.cos(a) * s; z = Math.sin(a) * s;
          }
          f = borne(fini(v.force, -1), -1, 1);
        }
        x = borne(x, -40, 40); z = borne(z, -40, 40);
        const n = Math.hypot(x, z);
        const ux = n > 1e-8 ? x / n : dx, uz = n > 1e-8 ? z / n : dz;
        // La direction et l'intensité sont filtrées dans pas(), pas ici.
        cibleX = fini(ux, dx); cibleZ = fini(uz, dz);
        cibleV = borne(n, 0, 40); cibleF = (f >= 0 ? f : 1) * doux((cibleV - 1.5) / 10);
      }
      let cibleX = 1, cibleZ = 0, cibleV = 0, cibleF = 0;
      function actualiser(solEn) {
        for (let i = 0; i < nombre; i++) {
          const k = i % groupes, j = i * STRIDE;
          const u = ages[i] / vies[i], enveloppe = doux(u / .16) * doux((1 - u) / .23);
          const p = phases[k] + t * frequences[k] * TAU;
          const theta = p - u * 8 + decalages[k];
          const onde = Math.sin(theta) + .28 * Math.sin(2 * theta + phases[k]);
          const ventile = .48 + .52 * doux(.5 + .5 * Math.sin(p * .61 + .9 * Math.sin(p)));
          const long = (2 * u - 1) * rayon + offsets[i] + Math.sin(naissances[i] + p) * .32;
          const cote = laterales[k] + amplitudes[k] * onde + ecarts[i] * (.35 + 1.1 * u);
          const x = cx + dx * long - dz * cote, z = cz + dz * long + dx * cote;
          const grain = grains[i], ySol = typeof solEn === 'function' ? borne(fini(solEn(x, z), 0), -1e6, 1e6) : 0;
          const profil = Math.sin(Math.PI * u);
          const hauteur = grain ? .018 + .044 * profil : .065 + .30 * profil * (.45 + .55 * force);
          const y = ySol + hauteur * .5 + (grain ? .015 : .025 + .09 * profil * ventile);
          const angle = Math.atan2(dz, dx) + Math.atan2(-8 * amplitudes[k] * (Math.cos(theta) + .56 * Math.cos(2 * theta + phases[k])), 2 * rayon);
          const densite = .72 + .28 * Math.sin(naissances[i] + theta * 1.7);
          const alpha = sec * force * enveloppe * ventile * (grain ? .34 : .25) * densite;
          const teinte = teintes[i];
          instances[j] = x; instances[j + 1] = y; instances[j + 2] = z;
          instances[j + 3] = grain ? .09 + .24 * force : 1.15 + 2.5 * force + 1.2 * u + teinte;
          instances[j + 4] = hauteur;
          instances[j + 5] = grain ? .035 + .035 * profil : .65 + .95 * u + .3 * teinte;
          instances[j + 6] = angle; instances[j + 7] = alpha;
          instances[j + 8] = .34 + .16 * teinte;
          instances[j + 9] = .20 + .12 * teinte;
          instances[j + 10] = .105 + .08 * teinte;
          instances[j + 11] = grain;
        }
      }
      function pas(dt, vent, solEn) {
        dt = borne(fini(dt, 0), 0, 1);
        lireVent(vent);
        if (dt > 0) {
          const a = -Math.expm1(-dt * 2.2);
          const distance = cibleV * dt + (vitesse - cibleV) * a / 2.2;
          const angle = Math.atan2(dx * cibleZ - dz * cibleX, dx * cibleX + dz * cibleZ) * a;
          const x = dx * Math.cos(angle) - dz * Math.sin(angle);
          dz = dx * Math.sin(angle) + dz * Math.cos(angle); dx = x;
          vitesse += (cibleV - vitesse) * a; force += (cibleF - force) * a;
          t += dt;
          for (let i = 0; i < nombre; i++) ages[i] = (ages[i] + distance * vies[i] / (2 * rayon)) % vies[i];
        }
        actualiser(solEn);
        return instances;
      }
      actualiser();
      return { instances, nombre, stride: STRIDE, pas };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
