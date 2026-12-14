(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, PAS_INSTANCE = 8, MAX = 6000;
  const fini = (v, d = 0) => Number.isFinite(v) ? v : d;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const doux = v => { v = borne(v, 0, 1); return v * v * (3 - 2 * v); };
  const coord = (v, d = 0) => borne(fini(v, d), -1e9, 1e9);
  const boucle = (v, demi) => v - 2 * demi * Math.floor((v + demi) / (2 * demi));
  function semence(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 3;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function tirage(g) {
    let s = g;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // x avant, y haut, z droite. Toutes les valeurs spatiales sont en mètres.
  // instances : [x,y,z, tx,ty,tz, opacite, largeur] ; xyz = tête relative à
  // l'œil, txyz = vecteur tête -> queue (longueur de traînée), largeur en m.
  // Trois plages contiguës, à dessiner de loin en proche via couches/ordre.
  // pas(dt, vent, oeil, voiture, pluie) écrit DANS le même Float32Array.
  // vent={vx,vz,rafales}, oeil={x,y,z}, voiture={vx,vy,vz} (m/s).
  // Voiture omise : vitesse déduite du déplacement de l'œil. pluie : 0..1.
  // Les références aux arguments ne sont pas conservées. Pas de DOM ni GPU.
  function creer(options) {
    const o = options || {};
    const nombre = borne(Math.floor(fini(o.nombre, MAX)), 0, MAX);
    const r = tirage(semence(o.graine));
    const instances = new Float32Array(nombre * PAS_INSTANCE);
    const positions = new Float64Array(nombre * 3);
    const chute = new Float32Array(nombre), largeur = new Float32Array(nombre);
    const phases = new Float32Array(nombre), luminosite = new Float32Array(nombre);
    // Volumes emboîtés, extinction intérieure et aux faces de recyclage.
    const n0 = Math.round(nombre * .15), n1 = Math.round(nombre * .35);
    const couches = Object.freeze([
      Object.freeze({ debut: 0, nombre: n0, rayon: 9, hauteur: 7, interieur: .75, extinction: 1.8, alpha: .83 }),
      Object.freeze({ debut: n0, nombre: Math.min(n1, nombre - n0), rayon: 25, hauteur: 15, interieur: 5, extinction: 4, alpha: .72 }),
      Object.freeze({ debut: n0 + Math.min(n1, nombre - n0), nombre: Math.max(0, nombre - n0 - n1), rayon: 56, hauteur: 30, interieur: 16, extinction: 7, alpha: .58 })
    ]);
    const ordre = Object.freeze([2, 1, 0]);
    const phaseA = r() * TAU, phaseB = r() * TAU, phaseC = r() * TAU;
    let x0 = coord(o.oeil?.x), y0 = coord(o.oeil?.y), z0 = coord(o.oeil?.z);
    let temps = 0, advectionX = 0, advectionZ = 0;
    const pluieInitiale = borne(fini(o.pluie, 1), 0, 1);
    for (const c of couches) {
      for (let i = c.debut; i < c.debut + c.nombre; i++) {
        const p = i * 3, taille = r();
        positions[p] = (2 * r() - 1) * c.rayon;
        positions[p + 1] = (2 * r() - 1) * c.hauteur;
        positions[p + 2] = (2 * r() - 1) * c.rayon;
        chute[i] = 4.2 + 5.1 * Math.sqrt(taille);
        largeur[i] = .0011 + .0027 * taille;
        phases[i] = r() * TAU;
        luminosite[i] = (.60 + .40 * r()) * (.72 + .28 * taille);
      }
    }

    function pas(dt, vent, oeil, voiture, pluie) {
      dt = borne(fini(dt), 0, 1);
      const x = coord(oeil?.x, x0), y = coord(oeil?.y, y0), z = coord(oeil?.z, z0);
      const dx = x - x0, dy = y - y0, dz = z - z0;
      const cvx = borne(fini(voiture?.vx, dt > 0 ? dx / dt : 0), -160, 160);
      const cvy = borne(fini(voiture?.vy, dt > 0 ? dy / dt : 0), -160, 160);
      const cvz = borne(fini(voiture?.vz, dt > 0 ? dz / dt : 0), -160, 160);
      const wx = borne(fini(vent?.vx), -65, 65), wz = borne(fini(vent?.vz), -65, 65);
      const rafales = borne(fini(vent?.rafales, fini(vent?.force, .6)), 0, 1);
      const intensite = borne(fini(pluie, pluieInitiale), 0, 1);
      const vitesse = Math.hypot(wx, wz);
      const ux = vitesse > .001 ? wx / vitesse : 1, uz = vitesse > .001 ? wz / vitesse : 0;
      // Phase transportée par le vent moyen, en coordonnées monde. Le biais
      // secondaire oblique casse l'aspect de bandes parallèles régulières.
      temps += dt;
      advectionX += wx * dt;
      advectionZ += wz * dt;
      x0 = x; y0 = y; z0 = z;
      for (let k = 0; k < 3; k++) {
        const c = couches[k];
        for (let i = c.debut, fin = i + c.nombre; i < fin; i++) {
          const p = i * 3, j = i * PAS_INSTANCE;
          let px = boucle(positions[p] - dx, c.rayon);
          let py = boucle(positions[p + 1] - dy, c.hauteur);
          let pz = boucle(positions[p + 2] - dz, c.rayon);
          const ax = px + x - advectionX, az = pz + z - advectionZ;
          const leLong = ax * ux + az * uz, travers = -ax * uz + az * ux;
          const a = Math.sin(.32 * leLong + .065 * travers + phaseA + .33 * Math.sin(.13 * travers + phaseB));
          const b = Math.sin(.079 * leLong - .19 * travers + phaseC + .21 * temps);
          const nappe = doux(.5 + .39 * a + .11 * b);
          const gust = 1 + rafales * (.95 * (nappe - .5));
          const tour = rafales * (.25 + .035 * vitesse) * Math.sin(.68 * leLong + .53 * travers + phases[i] + 1.7 * temps);
          const vx = wx * gust - uz * tour, vz = wz * gust + ux * tour;
          const vy = -chute[i];
          px = boucle(px + vx * dt, c.rayon);
          py = boucle(py + vy * dt, c.hauteur);
          pz = boucle(pz + vz * dt, c.rayon);
          positions[p] = px; positions[p + 1] = py; positions[p + 2] = pz;
          // Inclinaison physique : atan2(hypot(vx,vz), chute).
          // L'exposition dépend du mouvement relatif, mais ne change pas
          // l'axe physique de chute (l'optique peut le reprojeter ensuite).
          const norme = Math.hypot(vx, vy, vz);
          const relative = Math.hypot(vx - cvx, vy - cvy, vz - cvz);
          const longueur = borne(relative * (.020 + .012 * (chute[i] - 4.2) / 5.1), .065, 2.2);
          const q = -longueur / norme;
          const tx = vx * q, ty = vy * q, tz = vz * q;
          // Les DEUX extrémités s'éteignent avant le recyclage torique.
          const bord = Math.min(c.rayon - Math.max(Math.abs(px), Math.abs(px + tx)),
            c.rayon - Math.max(Math.abs(pz), Math.abs(pz + tz)),
            c.hauteur - Math.max(Math.abs(py), Math.abs(py + ty)));
          const distance = Math.hypot(px, py, pz);
          const interieur = doux((distance - c.interieur) / (k === 0 ? 1.2 : c.extinction));
          const alpha = c.alpha * luminosite[i] * intensite * interieur * doux(bord / c.extinction)
            * (1 - rafales * .81 + rafales * .81 * nappe);
          instances[j] = px; instances[j + 1] = py; instances[j + 2] = pz;
          instances[j + 3] = tx; instances[j + 4] = ty; instances[j + 5] = tz;
          instances[j + 6] = alpha; instances[j + 7] = largeur[i];
        }
      }
      return instances;
    }
    pas(0, o.vent, o.oeil, o.voiture, pluieInitiale);
    return { nombre, pasInstance: PAS_INSTANCE, instances, couches, ordre, pas };
  }
  B.poste['pluie-vent'] = Object.freeze({ creer });
})(globalThis.BITUME = globalThis.BITUME || {});
