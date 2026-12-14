(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, PAS = 10, MAX = 1500;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const nombre = (v, d) => Number.isFinite(v) ? v : d;
  const doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  function graine(v) {
    if (Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return 13;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  B.poste.embruns = {
    // Instances en mètres, x avant, y haut, z droite. Quad doux ou volume
    // gaussien, alpha non prémultiplié ; axe horizontal (dx,dz) unitaire.
    // [x,y,z,dx,dz,longueur,hauteur,largeur,opacite,teinte]
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const n = borne(Math.floor(nombre(o.nombre, 900)), 0, MAX);
      let s = graine(o.graine);
      function r() {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }
      // Sources humides locales : ellipse x/z, altitude de l'eau, type.
      // Par défaut une flaque de 4 x 1,4 m ; une vague émet davantage.
      const sources = Array.isArray(o.sources) && o.sources.length ? o.sources : [o];
      const instances = new Float32Array(n * PAS);
      const etat = new Float64Array(n * 14);
      let wx = 0, wz = 0, intensite = 0, temps = 0, initialise = false;
      for (let i = 0; i < n; i++) {
        const k = i * 14, a = sources[i % sources.length] || {};
        const angle = TAU * r(), rayon = Math.sqrt(r());
        const rx = borne(nombre(a.rayonX, 2), .01, 100);
        const rz = borne(nombre(a.rayonZ, .7), .01, 100);
        etat[k] = borne(nombre(a.x, 0), -1e6, 1e6) + rx * rayon * Math.cos(angle);
        etat[k+1] = borne(nombre(a.y, 0), -1e5, 1e5);
        etat[k+2] = borne(nombre(a.z, 0), -1e6, 1e6) + rz * rayon * Math.sin(angle);
        etat[k+3] = 1.1 + 1.9 * r(); // durée de vie
        etat[k+4] = r() * etat[k+3]; // âges distribués sans flash initial
        etat[k+5] = TAU * r();
        etat[k+6] = .45 + .85 * r(); // réponse aérodynamique
        etat[k+7] = .45 + .9 * r(); // taille
        etat[k+8] = .6 + .4 * r(); // teinte claire
        etat[k+9] = a.type === 'vague' ? 1 : .55;
        etat[k+10] = etat[k]; // position advectée
        etat[k+11] = etat[k+2];
        etat[k+12] = 0; // vitesse latérale propre
        etat[k+13] = r(); // variation densité
      }
      function pas(dt, vent) {
        // Une pause du moteur ne doit pas produire un saut de plusieurs mètres.
        dt = borne(nombre(dt, 0), 0, .25);
        if (dt === 0 && initialise) return instances;
        let vx = 0, vz = 0;
        if (typeof vent === 'number') vx = 24 * borne(nombre(vent, 0), 0, 1);
        else if (vent && typeof vent === 'object') {
          if (Number.isFinite(vent.vx) || Number.isFinite(vent.vz)) {
            vx = nombre(vent.vx, 0); vz = nombre(vent.vz, 0);
          } else {
            const v = borne(nombre(vent.vitesse, 24 * borne(nombre(vent.force, 0), 0, 1)), 0, 36);
            const a = nombre(vent.direction, 0);
            vx = v * Math.cos(a); vz = v * Math.sin(a);
          }
        }
        vx = borne(vx, -36, 36); vz = borne(vz, -36, 36);
        const m = Math.hypot(vx, vz);
        if (m > 36) { vx *= 36 / m; vz *= 36 / m; }
        const f = -Math.expm1(-dt * 4), frottement = -Math.expm1(-dt * 5);
        wx += (vx - wx) * f; wz += (vz - wz) * f;
        const v = Math.hypot(wx, wz), dx = v > 1e-5 ? wx / v : 1, dz = v > 1e-5 ? wz / v : 0;
        intensite += (doux((v - 2) / 15) - intensite) * (-Math.expm1(-dt * 2.5));
        temps = (temps + dt) % (TAU * 1000);
        for (let i = 0; i < n; i++) {
          const k = i * 14, j = i * PAS, vie = etat[k+3];
          let age = etat[k+4] + dt, avance = dt;
          if (age >= vie) {
            age %= vie; avance = age;
            etat[k+10] = etat[k]; etat[k+11] = etat[k+2]; etat[k+12] = 0;
          }
          etat[k+4] = age;
          const u = age / vie, phase = etat[k+5];
          const rafale = .72 + .28 * Math.sin(.73 * temps - .085 * (etat[k+10] * dx + etat[k+11] * dz));
          const paquet = .30 + .70 * doux(.5 + .5 * Math.sin(1.7 * (temps - age) + .9 * (etat[k] * dx + etat[k+2] * dz)));
          const lat = (.16 + .095 * v) * (.55 * Math.sin(phase) + .45 * Math.sin(phase + 2.1 * age + .7 * temps));
          etat[k+12] += (lat - etat[k+12]) * (avance === dt ? frottement : -Math.expm1(-avance * 5));
          const speed = (.36 + .24 * u) * etat[k+6] * rafale;
          etat[k+10] += avance * (wx * speed - dz * etat[k+12]);
          etat[k+11] += avance * (wz * speed + dx * etat[k+12]);
          const taille = etat[k+7], eau = etat[k+9];
          const couche = (1 - .6 * intensite) * (.25 + .75 * eau);
          const fin = etat[k+13] > .88;
          const y = .025 + couche * (.075 + (.20 + .36 * etat[k+13] + (fin ? .16 : 0)) * Math.sin(Math.PI * u)) * taille;
          const h = (.025 + .19 * u) * taille * couche;
          const longueur = (.10 + .52 * u + .085 * v) * taille * (fin ? .52 : 1);
          const lateral = etat[k+12] / Math.max(2, v * speed);
          const inv = 1 / Math.hypot(1, lateral);
          const alpha = .062 * eau * (.25 + .75 * etat[k+13]) * intensite * rafale * paquet * (fin ? .67 : 1) * doux(u / .13) * doux((1 - u) / .35);
          instances[j] = etat[k+10]; instances[j+1] = etat[k+1] + y;
          instances[j+2] = etat[k+11]; instances[j+3] = (dx - dz * lateral) * inv; instances[j+4] = (dz + dx * lateral) * inv;
          instances[j+5] = longueur; instances[j+6] = h * (fin ? .55 : 1);
          instances[j+7] = (.065 + .35 * u) * taille;
          instances[j+8] = alpha; instances[j+9] = etat[k+8];
        }
        initialise = true;
        return instances;
      }
      pas(0, 0);
      return { instances, nombre: n, stride: PAS, pas };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
