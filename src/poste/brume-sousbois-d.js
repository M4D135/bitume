(function(B){'use strict';B.poste=B.poste||{};
  // Brume d'automne. Coordonnées locales en mètres (y au-dessus du sol),
  // temps en secondes ; densité = coefficient d'extinction en m^-1.
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const mel = (a, b, t) => a + (b - a) * t;
  const lisse = t => t * t * (3 - 2 * t);
  function seuil(a, b, x) { return lisse(borne((x - a) / (b - a), 0, 1)); }
  function h(x, z, sel) {
    let n = Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495) ^ sel;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function bruit(x, z, sel) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = lisse(x - i), v = lisse(z - j);
    return mel(mel(h(i,j,sel), h(i+1,j,sel), u),
      mel(h(i,j+1,sel), h(i+1,j+1,sel), u), v);
  }
  function densite(x, y, z, temps = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
        !Number.isFinite(temps) || y < 0 || y >= 3.2 ||
        Math.abs(x) > 1e9 || Math.abs(z) > 1e9 || Math.abs(temps) > 1e9) return 0;
    // Transport en bloc à 13 cm/s, léger cisaillement avec l'altitude.
    const a = x - temps * (.12 + .015 * y), b = z - temps * .047;
    const pli = bruit(a * .035, b * .057, 0x1b72c58) - .5;
    const u = (.91 * a + .414 * b) * .067 + 1.30 * pli;
    const v = (-.414 * a + .91 * b) * .19 + 2.25 * pli;
    const masse = bruit(u, v, 0x725ec1);
    const drape = bruit(u * 2.05 + y * .21, v * 1.88 - y * .39, 0x45ba12);
    const fil = bruit(u * 4.1 + y * .45, v * 3.9 + y * .64, 0x17a63f);
    // Plancher irrégulier : poches froides et lambeaux suspendus, pas de plan opaque.
    const base = .12 + .32 * bruit(a * .096, b * .11, 0x318e7);
    const hauteur = .26 + .85 * masse + .45 * drape + .24 * pli;
    const sol = (.42 + .58 * seuil(0, .26, y)) * (1 - seuil(base, hauteur + .37, y));
    const centre = .38 + .92 * masse + .42 * pli;
    const voile = seuil(centre - .42, centre, y) * (1 - seuil(centre, centre + .92, y));
    const poche = seuil(.31, .75, .58 * masse + .32 * drape + .10 * fil);
    const trouees = .28 + .72 * seuil(.24,.62,bruit(a * .043,b * .039,0x68fb32));
    return seuil(0,.085,y) * trouees * ((.002 + .122 * poche) * sol +
      .048 * seuil(.47,.91,drape) * voile * (.22 + .78 * masse));
  }
  // Soleil : vecteur x/y/z (tableau, vue typée ou objet), ou élévation
  // normalisée seule [-1,1]. La profondeur est une distance en mètres.
  function elevation(s) {
    if (typeof s === 'number') return Number.isFinite(s) ? borne(s,-1,1) : .22;
    if (s && typeof s === 'object') {
      const x = s[0] ?? s.x, y = s[1] ?? s.y, z = s[2] ?? s.z;
      if (Number.isFinite(y)) {
        if (Number.isFinite(x) && Number.isFinite(z)) {
          const l = Math.hypot(x,y,z);
          if (l > 0 && Number.isFinite(l)) return borne(y/l,-1,1);
        }
        return borne(y,-1,1);
      }
    }
    return .22;
  }
  // Table immutable partagée, créée une seule fois à l'enregistrement.
  // Un tampon fourni par l'appelant permet le calcul analytique sans
  // quantification, pour une variation continue au lever/coucher du soleil.
  const ND = 192, NS = 128;
  function teinte(d, s, out) {
    const jour = seuil(-.13,.09,s), or = jour * (1 - seuil(.23,.72,s));
    const loin = 1 - Math.exp(-d / 28);
    // Ombre olive-grise, poussière dorée diffusée, soleil bas sans orange saturé.
    const r = mel(.044,.30,jour) + .105 * or + (.046 + .152 * or) * loin * jour;
    const v = mel(.052,.28,jour) + .028 * or + (.048 + .082 * or) * loin * jour;
    const b = mel(.061,.227,jour) - .069 * or + (.039 + .002 * or) * loin * jour;
    out[0] = r; out[1] = v; out[2] = b;
    return out;
  }
  const palette = new Array((ND+1)*(NS+1));
  for (let j=0;j<=NS;j++) for (let i=0;i<=ND;i++) {
    const d = 150*i/ND, s = -.20 + 1.20*j/NS;
    palette[j*(ND+1)+i] = Object.freeze(teinte(d,s,[0,0,0]));
  }
  function couleur(profondeur, soleil, destination) {
    const d = Number.isFinite(profondeur) ? borne(profondeur,0,150) : 0;
    const s = borne(elevation(soleil),-.20,1);
    if (destination) return teinte(d,s,destination);
    return palette[Math.round((s+.20)*NS/1.20)*(ND+1)+Math.round(d*ND/150)];
  }
  B.poste['brume-sousbois-d'] = Object.freeze({densite,couleur});
})(globalThis.BITUME=globalThis.BITUME||{});
