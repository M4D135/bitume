/* BITUME — sous-bois d'automne original, construit en mètres, sans ressource externe.
   Repère : x transversal, y vertical, z le long de la route. Le module ne pose ni
   chaussée, ni glissière, ni grands arbres : il remplit les bandes au-delà de bord.

   creer({ graine: 130612, longueur: 24, largeur: 3.2, bord: 3.8, debut: -2,
           cote: 'deux', densite: 1, detail: 'fin', origine: [0,0,0], cap: 0,
           terrain: (x,z) => 0 })
   graine (alias seed) accepte 0. cote : deux/gauche/droite. detail : fin/moyen/leger.
   largeur est celle d'UNE bande. densite=0 conserve seulement l'humus ; une dimension
   nulle rend []. Limites de construction : longueur 80 m, largeur 12 m, densite 2.
   terrain reçoit des coordonnées locales, avant origine/cap, et doit rester pur ;
   il est échantillonné sur la grille d'humus, puis interpolé entre ses triangles.
   Le petit relief d'humus (moins de 2 cm) est partagé par toutes les racines.
   cap : x'=cos(cap)*x+sin(cap)*z ; z'=-sin(cap)*x+cos(cap)*z.

   Retour : [{nom, tri:[[A,B,C,nA,nB,nC]], color:[r,g,b], mat:0, rugosite}].
   Géométrie réelle, non normalisée ; à passer à B.carene.normaliser pour FRender.
   Les limbes ont deux faces opposées pour les moteurs qui éliminent les dos.
   Pièces regroupées par côté, famille et teinte ; aucune instance par feuille.
   Les niveaux de détail sont des choix de construction, pas une bascule à distance.
   Aucune dépendance à B.carene ; les autres modules B.poste restent intacts. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const nombre = (v, d, a, b) => Number.isFinite(v) ? borne(v, a, b) : d;
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => { const l = Math.hypot(...a); return l > 1e-14 ? fois(a, 1 / l) : [0, 1, 0]; };

  function hasard(graine) {
    let s = graine >>> 0;
    return () => {
      let t = s = (s + 0x6d2b79f5) >>> 0;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function melanger(a, b) {
    let h = (a ^ Math.imul(b, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ h >>> 16, 0x21f0aaad);
    h = Math.imul(h ^ h >>> 15, 0x735a2d97);
    return (h ^ h >>> 15) >>> 0;
  }

  // Les palettes sont des réflectances sombres : les éclats dorés viennent du soleil.
  const TEINTES = {
    humus: [[.027,.017,.009], [.030,.019,.010], [.033,.021,.011], [.029,.021,.010]],
    feuilles: [[.13,.072,.027], [.20,.108,.038], [.29,.159,.052], [.37,.215,.077],
      [.17,.12,.046], [.25,.18,.065], [.42,.284,.11], [.10,.068,.035],
      [.066,.036,.016], [.093,.054,.023], [.125,.078,.035]],
    fougeres: [[.23,.118,.043], [.32,.178,.065], [.38,.225,.086], [.16,.142,.054]],
    buissons: [[.10,.12,.032], [.155,.17,.041], [.225,.20,.060], [.28,.19,.052], [.14,.089,.030]],
    tiges: [[.105,.075,.039], [.17,.122,.062], [.30,.205,.083]],
    branches: [[.075,.055,.034], [.12,.087,.050], [.205,.149,.081], [.085,.093,.041]]
  };

  function face(tris, a, b, c, double = false, ns) {
    const n0 = croix(moins(b, a), moins(c, a)), l = Math.hypot(...n0);
    if (l < 1e-13) return;
    const n = fois(n0, 1 / l);
    const normales = ns ? ns.map(v => produit(v, n) > .001 ? v : n) : [n, n, n];
    tris.push([a, b, c, ...normales]);
    if (double) tris.push([a, c, b, fois(normales[0], -1), fois(normales[2], -1), fois(normales[1], -1)]);
  }
  function quad(tris, a, b, c, d, double = false) {
    face(tris, a, b, c, double); face(tris, a, c, d, double);
  }

  // Tube effilé en anneaux, normales radiales ; capots séparés des faces d'écorce.
  function bois(tris, points, rayons, cotes = 6, bouchon = tris) {
    const anneaux = [], axes = [], normales = [];
    let u;
    for (let i = 0; i < points.length; i++) {
      const t = unitaire(moins(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]));
      if (!u) u = unitaire(croix(t, Math.abs(t[1]) < .9 ? [0,1,0] : [1,0,0]));
      else u = unitaire(moins(u, fois(t, produit(t, u))));
      const v = croix(t, u), ns = [], ring = [];
      for (let j = 0; j < cotes; j++) {
        const a = TAU * j / cotes, n = plus(fois(u, Math.cos(a)), fois(v, Math.sin(a)));
        ns.push(n); ring.push(plus(points[i], fois(n, rayons[i])));
      }
      axes.push(t); anneaux.push(ring); normales.push(ns);
    }
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes, a = anneaux[i][j], b = anneaux[i][k], c = anneaux[i+1][k], d = anneaux[i+1][j];
      face(tris, a, b, c, false, [normales[i][j], normales[i][k], normales[i+1][k]]);
      face(tris, a, c, d, false, [normales[i][j], normales[i+1][k], normales[i+1][j]]);
    }
    for (const i of [0, points.length - 1]) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes;
      if (i === 0) face(bouchon, points[i], anneaux[i][k], anneaux[i][j]);
      else face(bouchon, points[i], anneaux[i][j], anneaux[i][k]);
    }
  }

  // Limbe à nervure centrale saillante, bord asymétrique et pointe retournée.
  // Au sol chaque sommet suit la nappe ; en l'air D/U forment le plan du pétiole.
  function feuille(tris, p, a, l, w, pente, roulis, pli, lobes, niveau, sol) {
    const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pente), sp = Math.sin(pente);
    const D = [ca*cp, sp, sa*cp], U0 = [-sa,0,ca], N0 = [-ca*sp,cp,-sa*sp];
    const U = plus(fois(U0, Math.cos(roulis)), fois(N0, Math.sin(roulis)));
    const N = plus(fois(N0, Math.cos(roulis)), fois(U0, -Math.sin(roulis)));
    const ts = niveau === 0 ? [0,.5,1] : niveau === 2
      ? (lobes ? [0,.17,.32,.49,.66,.82,1] : [0,.16,.35,.60,.82,1]) : [0,.28,.66,1];
    const milieu = [], gauche = [], droite = [];
    function point(t, u, h) {
      const q = plus(p, plus(fois(D, l*t), plus(fois(U, u), fois(N, h))));
      if (sol) q[1] = sol(q[0], q[2]) + .002 + Math.max(.0005, q[1] - p[1]);
      return q;
    }
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i], extremite = i === 0 || i === ts.length - 1;
      const profil = extremite ? 0 : Math.pow(Math.sin(PI*t), .8) * (lobes ? (i % 2 ? 1 : .65) : 1);
      const courbe = pli*l*t*t + l*.018*Math.sin(TAU*t), h = Math.abs(pli)*l*.32;
      milieu.push(point(t, 0, courbe + (extremite ? 0 : w*.075)));
      gauche.push(extremite ? milieu[i] : point(t, w*.5*profil, courbe + h*(.3+t)));
      droite.push(extremite ? milieu[i] : point(t, -w*.5*profil*(.87+.09*Math.sin(i*2.7)), courbe + h*(.7-t*.3)));
    }
    for (let i = 0; i < ts.length - 1; i++) {
      quad(tris, milieu[i], gauche[i], gauche[i+1], milieu[i+1], true);
      quad(tris, milieu[i+1], droite[i+1], droite[i], milieu[i], true);
    }
  }

  function creer(options = {}) {
    const o = options && typeof options === 'object' ? options : {};
    const graine = (Number.isFinite(o.graine) ? o.graine : Number.isFinite(o.seed) ? o.seed : 130612) >>> 0;
    const longueur = nombre(o.longueur, 24, 0, 80), largeur = nombre(o.largeur, 3.2, 0, 12);
    const bord = nombre(o.bord, 3.8, 0, 100), debut = nombre(o.debut, -2, -100000, 100000);
    const densite = nombre(o.densite, 1, 0, 2), niveau = o.detail === 'leger' ? 0 : o.detail === 'moyen' ? 1 : 2;
    const cap = nombre(o.cap, 0, -TAU*1000, TAU*1000), origine = [0,1,2].map(i => nombre(o.origine && o.origine[i], 0, -1e6, 1e6));
    if (longueur === 0 || largeur === 0) return [];
    const terrain = typeof o.terrain === 'function' ? o.terrain : () => 0;
    const pieces = [], ca = Math.cos(cap), sa = Math.sin(cap), phase = hasard(graine)() * TAU;
    const cotes = o.cote === 'gauche' ? [-1] : o.cote === 'droite' ? [1] : [-1,1];

    for (const cote of cotes) {
      const lots = new Map(), prefixe = 'sousbois-' + (cote < 0 ? 'gauche-' : 'droite-');
      const germe = melanger(graine, cote < 0 ? 731 : 1297);
      function lot(famille, teinte = 0) {
        const i = ((teinte|0) % TEINTES[famille].length + TEINTES[famille].length) % TEINTES[famille].length;
        const cle = famille + '-' + i;
        if (!lots.has(cle)) lots.set(cle, {nom: prefixe + cle, tri: [], color: TEINTES[famille][i].slice(), mat: 0,
          rugosite: famille === 'humus' ? .98 : famille === 'branches' ? .94 : .88});
        return lots.get(cle).tri;
      }

      // Une seule nappe indexée implicitement ; même diagonale pour le maillage et
      // l'interpolation : pas de feuilles enterrées entre quatre sommets non coplanaires.
      const nx = Math.max(1, Math.ceil(largeur / .38)), nz = Math.max(1, Math.ceil(longueur / .42));
      const dx = largeur / nx, dz = longueur / nz, grille = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = cote*(bord+i*dx), z = debut+j*dz, h = terrain(x, z);
        if (!Number.isFinite(h)) throw new TypeError('sousbois : terrain doit rendre une hauteur finie');
        grille.push([x, h + .009*Math.sin(x*1.7+z*.41+phase) + .006*Math.sin(x*5.3-z*.93+phase*1.3), z]);
      }
      const sommet = (i,j) => grille[j*(nx+1)+i];
      function sol(x,z) {
        const u = borne((cote*x-bord)/dx, 0, nx), v = borne((z-debut)/dz, 0, nz);
        const i = Math.min(nx-1, Math.floor(u)), j = Math.min(nz-1, Math.floor(v)), a = u-i, b = v-j;
        const h00 = sommet(i,j)[1], h10 = sommet(i+1,j)[1], h01 = sommet(i,j+1)[1], h11 = sommet(i+1,j+1)[1];
        return a >= b ? h00*(1-a)+h10*(a-b)+h11*b : h00*(1-b)+h11*a+h01*(b-a);
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = sommet(i,j), b = sommet(i+1,j), c = sommet(i+1,j+1), d = sommet(i,j+1);
        const t = Math.floor(borne(1.6 + Math.sin(a[0]*2.1+a[2]*.74+phase) + .55*Math.sin(a[2]*2.9-phase), 0, 3.999));
        if (cote > 0) quad(lot('humus',t), a,d,c,b); else quad(lot('humus',t), a,b,c,d);
      }

      const aire = longueur*largeur, rayonMax = Math.min(.72, largeur*.42, longueur*.42);
      const rayer = (famille, i) => hasard(melanger(germe, famille*8191 + i));
      function position(r, marge, groupe = false) {
        const m = Math.min(marge, largeur*.45, longueur*.45);
        let u, z;
        for (let k = 0; k < (groupe ? 8 : 1); k++) {
          u = m + r()*(largeur-2*m); z = debut+m+r()*(longueur-2*m);
          const poche = .43 + .26*Math.sin(z*.93+phase) + .22*Math.cos(u*2.1+z*.29-phase);
          if (!groupe || r() < Math.max(.08,poche)) break;
        }
        const x = cote*(bord+u);
        return [x, sol(x,z), z];
      }

      // Litière tassée : ovales asymétriques, bouts déchirés et petits débris.
      // Leur échelle varie davantage que celle des feuilles intactes. Les contours
      // convexes se triangulent en éventail sans carré ni plaque croisée.
      for (let i = 0, n = Math.ceil(aire*110*densite); i < n; i++) {
        const r = rayer(6,i), garde = r();
        if (garde > [.38,.68,1][niveau]) continue;
        const forme = r(), petit = forme < .20;
        const l = Math.min((.075+r()*.115)*(petit ? .48 : 1), largeur*.3, longueur*.3), w = l*(.40+r()*.45);
        const p = position(r,l*1.1,i%3 !== 0), a = r()*TAU, caL = Math.cos(a), saL = Math.sin(a);
        const c = lot('feuilles',8+Math.floor(r()*3)), pli = .0006+r()*.0015;
        function fragment(t,u,h) {
          const x = p[0]+caL*l*t-saL*w*u, z = p[2]+saL*l*t+caL*w*u;
          return [x,sol(x,z)+.0015+h,z];
        }
        const contour = petit ? [[.08,-.2],[.3,.38],[.94,-.12]] : forme < .30
          ? [[0,-.08],[.16,.45],[.72,.35],[.88,-.15],[.44,-.38]]
          : [[0,0],[.18+r()*.08,.34+r()*.10],[.57+r()*.14,.38+r()*.08],
            [1,(r()-.5)*.09],[.65+r()*.08,-.36-r()*.10],[.20+r()*.1,-.35-r()*.07]];
        const points = contour.map(([t,u],k) => fragment(t,u,pli*(.4+.3*Math.sin(k*1.7+t))));
        for (let j = 1; j < points.length-1; j++) face(c,points[0],points[j],points[j+1],true);
      }

      // Feuilles intactes : majorité plaquée, quelques pointes retroussées dans les
      // amas. Le contour plus arrondi et les lobes distinguent les essences tombées.
      const nFeuilles = Math.ceil(aire*20*densite);
      for (let i = 0; i < nFeuilles; i++) {
        const r = rayer(1,i), garde = r();
        if (garde > [ .28, .58, 1 ][niveau]) continue;
        const l = Math.min(.065 + r()*.105, largeur*.3, longueur*.3), a = r()*TAU;
        const p = position(r, l*1.15, i%3 === 0), couleur = Math.floor(r()*8);
        const relevee = i%7 === 0;
        feuille(lot('feuilles',couleur), p, a, l, l*(.34+r()*.28), r()*(relevee ? .11 : .018),
          (r()-.5)*(relevee ? .7 : .16), .005+r()*(relevee ? .13 : .028), i%4 === 0, niveau, sol);
      }

      // Fougères : couronnes de frondes arquées, pennes opposées décalées, pointe
      // fine et rachis réellement volumique ; aucune plaque croisée de substitution.
      for (let i = 0, n = rayonMax < .08 ? 0 : Math.ceil(aire*.22*densite); i < n; i++) {
        const r = rayer(2,i), rayon = rayonMax*(.52+r()*.40), p = position(r, rayon+.025, true);
        const h = Math.min(.62, rayon*(.65+r()*.4)), angle = r()*TAU, teinte = Math.floor(r()*3);
        const frondes = [4,5,7][niveau] + Math.floor(r()*2);
        for (let f = 0; f < frondes; f++) {
          const a = angle+f*TAU/frondes+(r()-.5)*.45, caF = Math.cos(a), saF = Math.sin(a);
          const portee = rayon*(.64+r()*.3), hauteur = h*(.65+r()*.35);
          const pt = t => {
            const x = p[0]+caF*portee*t, z = p[2]+saF*portee*t;
            return [x, Math.max(sol(x,z)+.014, p[1]+.018+hauteur*Math.sin(t*PI*.85)), z];
          };
          const etapes = niveau === 2 ? [0,.125,.25,.375,.5,.625,.75,.875,1] : [0,.23,.47,.70,.9,1];
          bois(lot('fougeres',teinte), etapes.map(pt), etapes.map(t => .0027*(1-t)+.00045*t), niveau ? 5 : 4);
          const pennes = [6,8,11][niveau];
          for (let j = 1; j <= pennes; j++) for (const sens of [-1,1]) {
            const t = .13 + j/(pennes+1)*.79 + (sens > 0 ? .013 : 0), depart = pt(t);
            const taille = Math.min(portee*.26, rayon-portee*t) * Math.pow(Math.sin(PI*t), .7);
            const az = a+sens*(1.15-.38*t), largeurPenne = taille*(.22+r()*.07), pente = -.16-t*.18;
            const limbes = lot('fougeres',(teinte+(j%5 === 0 ? 1 : 0))%4);
            feuille(limbes, depart, az, taille, niveau === 2 ? largeurPenne*.3 : largeurPenne,
              pente, sens*.24, -.1, false, 0);
            // Pennes composées : le vide entre les petites pinnules fait la silhouette
            // découpée d'une fougère, au lieu de grandes feuilles de palmier pleines.
            if (niveau === 2) for (let k = 0; k < 5; k++) for (const main of [-1,1]) {
              const s = .17+k*.15+(main > 0 ? .022 : 0), cp = Math.cos(pente), sp = Math.sin(pente);
              const D = [Math.cos(az)*cp,sp,Math.sin(az)*cp], U = [-Math.sin(az),0,Math.cos(az)];
              const base = plus(depart,fois(D,taille*s));
              base[1] -= .1*taille*s*s;
              const lobe = taille*.25*Math.pow(Math.sin(PI*s),.7), avance = taille*.08;
              const pointe = plus(base,plus(fois(U,main*lobe),fois(D,avance)));
              pointe[1] -= lobe*.18;
              face(limbes,base,plus(base,fois(D,taille*.095)),pointe,true);
            }
          }
        }
      }

      // Buissons ramifiés bas, clairsemés en feuilles dans leur cœur. Les jeunes
      // rejets gardent quelques limbes seulement : on lit les tiges derrière le rail.
      for (const jeune of [false,true]) {
        const famille = jeune ? 'tiges' : 'buissons', dens = jeune ? .105 : .095;
        for (let i = 0, n = rayonMax < .08 ? 0 : Math.ceil(aire*dens*densite); i < n; i++) {
          const r = rayer(jeune ? 4 : 3,i), rayon = rayonMax*(jeune ? .40 : .8);
          const p = position(r, rayon+.04, true), h = jeune ? .65+r()*.48 : .22+r()*.36;
          const angle = r()*TAU, branches = jeune ? 3 : [4,5,7][niveau], couleur = Math.floor(r()*4);
          for (let b = 0; b < branches; b++) {
            const az = angle+b*TAU/branches+(r()-.5)*.8, d = [Math.cos(az),0,Math.sin(az)];
            const extension = rayon*(.45+r()*.45), haut = h*(.57+r()*.43);
            const courbe = t => plus(p,[d[0]*extension*t*t, haut*t, d[2]*extension*t*t]);
            const tronc = [0,.28,.62,1].map(courbe);
            bois(lot(famille,jeune ? 0 : 4), tronc, [jeune ? .005 : .008,.004,.0024,.0008], niveau ? 6 : 4);
            const rameaux = jeune ? 2 : [2,3,4][niveau];
            for (let j = 0; j < rameaux; j++) {
              const t = .38+j/rameaux*.5, depart = courbe(t), a = az+(j%2 ? -1 : 1)*(1+r()*.5);
              const ext = extension*.38, fin = plus(depart,[Math.cos(a)*ext,haut*.16,Math.sin(a)*ext]);
              bois(lot(famille,jeune ? 1 : 4), [depart,plus(fois(depart,.35),fois(fin,.65)),fin], [.0024,.0016,.00055], 4);
              const n = jeune ? [1,2,3][niveau] : [3,5,8][niveau];
              for (let k = 0; k < n; k++) {
                const s = .25+k/n*.75, base = plus(fois(depart,1-s),fois(fin,s));
                const taille = Math.min((jeune ? .055 : .045)+r()*.045, rayon*.25);
                feuille(lot(famille,jeune ? 2 : (couleur+k%2)%4), base,
                  a+(k%2 ? -1 : 1)*(.7+r()*.7), taille, taille*(.46+r()*.20),
                  -.18+r()*.6, (r()-.5)*1.3, .04+r()*.13, false, niveau === 2 ? 1 : 0);
              }
            }
          }
        }
      }

      // Bois mort couché avec fourches, cicatrices claires et fins éclats. Son axe
      // suit le terrain : une branche en pente ne reste pas suspendue à son point haut.
      for (let i = 0, n = rayonMax < .08 ? 0 : Math.ceil(aire*.055*densite); i < n; i++) {
        const r = rayer(5,i), l = Math.min(.65+r()*1.25, largeur*.72, longueur*.55);
        const rayon = Math.min(.018+r()*.031, l*.06), p = position(r,l*.55+rayon+.035,true), a = r()*TAU;
        const d = [Math.cos(a),0,Math.sin(a)], lateral = [-d[2],0,d[0]], pts = [];
        for (let j = 0; j <= 6; j++) {
          const t = j/6, q = plus(p, plus(fois(d,(t-.5)*l),fois(lateral, Math.sin(t*PI)*l*.075)));
          q[1] = sol(q[0],q[2]) + rayon*(1-j/8)*.9; pts.push(q);
        }
        const rs = pts.map((_,j)=>rayon*(1-j/8));
        bois(lot('branches',i%2),pts,rs,niveau === 2 ? 9 : 6,lot('branches',2));
        for (let j = 0; j < (niveau ? 3 : 1); j++) {
          const base = pts[2+j], sens = j%2 ? 1 : -1;
          const direction = plus(fois(d,.15),fois(lateral,sens*.26));
          const bout = plus(base,fois(direction,l)); bout[1] = Math.max(sol(bout[0],bout[2])+.007,base[1]-.015);
          bois(lot('branches',1),[base,plus(fois(base,.45),fois(bout,.55)),bout],[rayon*.38,rayon*.2,.0014],5,lot('branches',2));
        }
        if (niveau === 2) for (let j = 0; j < 5; j++) {
          const t = .15+j*.14, q = plus(fois(pts[1],1-t),fois(pts[5],t));
          q[1] += rayon*.82;
          const fin = plus(q,fois(d,l*.12));
          bois(lot('branches',j%3 === 0 ? 3 : 1),[q,fin],[.0016,.00065],4);
        }
      }

      for (const piece of lots.values()) if (piece.tri.length) pieces.push(piece);
    }

    // Rotation propre, donc orientation et normales conservées ; tableaux toujours
    // neufs pour qu'un assembleur puisse normaliser ou recolorer sans contaminer un appel.
    if (cap !== 0 || origine.some(v => v !== 0)) {
      const rotate = v => [ca*v[0]+sa*v[2],v[1],-sa*v[0]+ca*v[2]];
      for (const p of pieces) p.tri = p.tri.map(t => t.map((v,i) => i < 3 ? plus(rotate(v),origine) : rotate(v)));
    }
    return pieces;
  }

  B.poste.sousbois = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
