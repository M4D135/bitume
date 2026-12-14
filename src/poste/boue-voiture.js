(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Décalcomanies géométriques, en mètres, pour une voiture témoin de 4,2 × 1,72 m.
  // x avant, y haut, z droite. Les deux flancs sont indépendants et orientés
  // vers l'extérieur. Les couches planes sont espacées de quelques dixièmes
  // de millimètre : aucun empilement de faces coplanaires entre matières.
  const TAU = Math.PI * 2;
  const PALETTE = [
    ['film-eau-sale', 17, [.148, .117, .083]],
    ['terre-humide', 7, [.073, .045, .023]],
    ['limon', 18.125, [.143, .095, .052]],
    ['terre-seche', 18.125, [.185, .132, .078]],
    ['gouttes-sombres', 17, [.044, .029, .016]],
    ['grain-clair', 7, [.223, .169, .102]]
  ];
  function entier(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(g) {
    let s = g >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const graine = entier(o.graine), loin = o.niveau === 1;
    // 0 = léger, 1 = ordinaire (défaut), 2 = chargé, 3 = très chargé.
    const usure = Number.isFinite(o.usure) ? Math.min(3, Math.max(0, Math.floor(o.usure))) : 1;
    const pieces = [], parTeinte = [];
    const piece = i => {
      if (!parTeinte[i]) {
        const [nom, mat, couleur] = PALETTE[i];
        parTeinte[i] = { nom: 'poste-boue-voiture-' + nom, mat, couleur: couleur.slice(), groupe: 'boue-voiture', tri: [] };
        pieces.push(parTeinte[i]);
      }
      return parTeinte[i];
    };
    // Polygone étoilé en XY, fan de triangles non dégénérés et sans recouvrement
    // interne. Le rayon varie en corrélation angulaire pour dessiner des lobes,
    // pas une succession de disques identiques. Normales exactes du plan.
    function tache(i, signe, cx, cy, l, h, angle, n, r, rugosite, couche) {
      const p = piece(i), z = signe * (.862 + i * .00035 + couche * .000002);
      const arriere = cx < -1.3, bordG = arriere ? -2.055 : -.22, bordD = arriere ? -1.47 : .99;
      const bas = .241, haut = arriere ? .665 : .80;
      cx = Math.max(bordG+.004, Math.min(bordD-.004,cx));
      cy = Math.max(bas+.004, Math.min(haut-.004,cy));
      const c = [cx, cy, z], normale = [0, 0, signe], points = [];
      const a = Math.cos(angle), b = Math.sin(angle), phase = r() * TAU;
      const phase2 = r() * TAU;
      for (let j = 0; j < n; j++) {
        const t = TAU * (j + .28 * (r() - .5)) / n;
        const k = 1 + rugosite * (.52 * Math.sin(3*t + phase) + .27 * Math.sin(5*t + phase2) + .38 * (2*r()-1));
        // Le côté proche de la roue est plus épais ; l'autre se termine en
        // langues fines, avec des bosses corrélées plutôt que des pointes égales.
        const u = Math.cos(t), v = Math.sin(t);
        const effile = i < 3 ? .78 + .22*u : 1;
        const x = l * k * u, y = h * k * v * effile;
        points.push([cx + a*x - b*y, cy + b*x + a*y, z]);
      }
      // La plaque reste intégralement sur le panneau, même pour les graines
      // extrêmes ; homothétie autour du centre, pas de faces écrasées.
      let e = 1;
      for (const q of points) {
        const dx = q[0]-cx, dy = q[1]-cy;
        if (dx < 0) e = Math.min(e, (cx-bordG)/-dx);
        if (dx > 0) e = Math.min(e, (bordD-cx)/dx);
        if (dy < 0) e = Math.min(e, (cy-bas)/-dy);
        if (dy > 0) e = Math.min(e, (haut-cy)/dy);
      }
      if (e < 1) for (const q of points) { q[0] = cx+(q[0]-cx)*e*.995; q[1] = cy+(q[1]-cy)*e*.995; }
      for (let j = 0; j < n; j++) {
        const q = points[j], v = points[(j+1)%n];
        p.tri.push(signe > 0 ? [c,q,v,normale,normale,normale] : [c,v,q,normale,normale,normale]);
      }
    }
    for (const signe of [-1, 1]) for (let roue = 0; roue < 2; roue++) {
      const wx = roue ? -1.22 : 1.22;
      const r = (famille, j) => alea(graine ^ Math.imul(signe > 0 ? 13 : 7, 0x9e3779b1) ^ Math.imul(roue+1, 0x85ebca6b) ^ Math.imul(famille*193+j+1, 0xc2b2ae35));
      // Origine au bord arrière du passage de roue, non sur le pneu.
      // Les grosses nappes sont basses et les longues traînées s'évasent vers
      // le haut et l'arrière. Chaque famille a son flux aléatoire : les niveaux
      // d'usure ajoutent des traces sans déplacer les précédentes.
      const film = 2+usure, traines = 3+usure*3, gouttes = 12+usure*12, grains = 8+usure*7;
      // À l'avant, les projections s'étendent sur les bas de porte ; à l'arrière,
      // le porte-à-faux est court. Le profil de chaque éventail est différent.
      const portee = roue ? .73 : 1.24;
      for (let j = 0; j < (loin ? 2+Math.floor(usure/2) : film); j++) {
        const q = r(1,j), d = .43 + .07*q() + j*(roue ? .039 : .085);
        tache(0,signe,wx-d,.29+j*.046+.025*q(),.15+.045*q(),.034+.024*q(),-.12-.25*q(),loin?7:19,q,.43,j);
      }
      for (let j = 0; j < (loin ? 2+usure : traines); j++) {
        const q = r(2,j), t = q(), d = .39+(portee-.39)*t;
        const y = .30+(roue ? .25 : .38)*q()*(.42+.58*t);
        tache(j%3===0?2:1,signe,wx-d,y,.07+.095*q(),.012+.022*q(),-.13-.50*q(),loin?6:13,q,.50,j);
      }
      for (let j = 0; j < (loin ? 4+2*usure : gouttes); j++) {
        const q = r(3,j), t = q(), d = .34+(portee-.34)*t;
        const y = .27+(.11+(roue ? .22 : .42)*t)*Math.pow(q(),1.65);
        const s = .005+.024*Math.pow(q(),2.5);
        tache(j%4===0?3:4,signe,wx-d,y,s*(1.05+q()),s*(.55+.45*q()),-.2-.75*q(),loin?4:8,q,.42,j);
      }
      if (!loin) for (let j = 0; j < grains; j++) {
        const q = r(4,j), d = .34+(portee-.34)*q(), y = .26+(roue ? .33 : .46)*q()*q(), s=.0025+.006*q();
        tache(j%3===0?5:2,signe,wx-d,y,s*(1.1+q()),s,-.5*q(),5,q,.35,j+80);
      }
    }
    return pieces;
  }
  B.poste['boue-voiture'] = {
    placement: { recul: [0, 0], pas: 4.2, souplesse: 0, rayon: 2.3, raccord: 0 },
    creer
  };
})(globalThis.BITUME = globalThis.BITUME || {});
