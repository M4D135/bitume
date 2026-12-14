(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Panneau debout : face vers +x, largeur z 200 mm, hauteur y 120 mm,
  // épaisseur x 4 mm. Les profils sont exprimés en mètres.
  const W = .100, H = .060, R = .005;
  const unit = a => a.map(v => v / Math.hypot(...a));
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const piece = (nom, mat, couleur) => ({ nom: 'poste-panneau-graphite-' + nom, mat, couleur, groupe: 'panneau-graphite', tri: [] });

  // Contour parallèle : l'écart de 1 mm reste constant, même dans les coins.
  // Le LOD carré conserve les dimensions et le liseré, sans micro-arrondis.
  function contour(loin) {
    const c = [];
    for (let q = 0; q < 4; q++) {
      const a = (q + .5) * Math.PI / 2;
      const sz = Math.sign(Math.cos(a)), sy = Math.sign(Math.sin(a));
      if (loin) c.push({ sy, sz, ny: sy / Math.SQRT2, nz: sz / Math.SQRT2, carre: true });
      else for (let j = 0; j <= 7; j++) {
        const t = (q + j / 7) * Math.PI / 2;
        const nettoie = v => Math.abs(v) < 1e-14 ? 0 : v;
        c.push({ sy, sz, ny: nettoie(Math.sin(t)), nz: nettoie(Math.cos(t)), carre: false });
      }
    }
    return c;
  }
  function point(c, x, retrait) {
    if (c.carre) return [x, H + c.sy * (H-retrait), c.sz * (W-retrait)];
    return [x, H + c.sy * (H-R) + c.ny * (R-retrait), c.sz * (W-R) + c.nz * (R-retrait)];
  }
  function triangle(p, a, b, c, na, nb, nc) {
    const n = cross(sub(b, a), sub(c, a));
    if (dot(n, add(add(na, nb), nc)) < 0) p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }

  // Profil fermé CCW dans (x,retrait). Normales analytiques, lissées sur
  // le poli et séparées aux plis francs. Pas de triangulation en éventail
  // pour un anneau : son évidement est conservé sur toutes ses faces.
  function anneau(p, c, profil) {
    const k = profil.length, n = c.length;
    const positions = profil.map(([x,t]) => c.map(v => point(v,x,t)));
    const normales = profil.map(([x,t],i) => {
      const [u,v] = profil[(i+1)%k];
      return unit([v-t,x-u]);
    });
    const raccord = (a,b) => dot(a,b) > .67 ? unit(add(a,b)) : b;
    const normale = (v, f) => [f[0], -f[1]*v.ny, -f[1]*v.nz];
    for (let j = 0; j < k; j++) {
      const l = (j+1)%k;
      const f0 = raccord(normales[(j+k-1)%k],normales[j]);
      const f1 = raccord(normales[l],normales[j]);
      for (let i = 0; i < n; i++) {
        const h = (i+1)%n;
        const a = positions[j][i], b = positions[j][h], d = positions[l][i], e = positions[l][h];
        const na = normale(c[i],f0), nb = normale(c[h],f0), nd = normale(c[i],f1), ne = normale(c[h],f1);
        triangle(p,a,b,e,na,nb,ne); triangle(p,a,e,d,na,ne,nd);
      }
    }
  }

  function dalle(p, c, retrait) {
    const n = c.length, ar = c.map(v => point(v,-.002,retrait)), av = c.map(v => point(v,.002,retrait));
    const centreAr = [-.002,H,0], centreAv = [.002,H,0];
    const nAr = [-1,0,0], nAv = [1,0,0];
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n, ni = [0,c[i].ny,c[i].nz], nj = [0,c[j].ny,c[j].nz];
      triangle(p,centreAr,ar[i],ar[j],nAr,nAr,nAr);
      triangle(p,centreAv,av[i],av[j],nAv,nAv,nAv);
      triangle(p,ar[i],ar[j],av[j],ni,nj,nj);
      triangle(p,ar[i],av[j],av[i],ni,nj,ni);
    }
  }

  B.poste['panneau-graphite'] = {
    placement: { recul: [0,0], pas: .21, souplesse: 0, rayon: .101, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, c = contour(loin);
      // Le graphite est homogène, sans texture de carbone. Opacité au format
      // natif des objets FERRO : le consommateur doit la transmettre au rendu.
      const graphite = piece('graphite',17,[.079,.066,.059]);
      graphite.opacity = .68;
      const poli = piece('chant-poli',1.25,[.36,.32,.27]);
      const ambre = piece('lisere-ambre',16,[.96,.32,.045]);
      // Le liseré est encastré dans le chant, à fleur du graphite : 1 mm
      // mesuré du retrait 0,85 au retrait 1,85 mm. Trois volumes jointifs.
      dalle(graphite,c,.00185);
      anneau(poli,c,[[-.002,.00185],[-.002,.00085],[-.00195,.00055],[-.0018,.00030],[-.00135,0],
        [.00135,0],[.0018,.00030],[.00195,.00055],[.002,.00085],[.00145,.00085],[.00145,.00185]]);
      anneau(ambre,c,[[.00145,.00185],[.00145,.00085],[.002,.00085],[.002,.00185]]);
      return [graphite,poli,ambre];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
