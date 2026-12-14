(function(B){'use strict';B.poste=B.poste||{};
  // Coordonnées locales en pixels, origine en haut à gauche, temps en ms.
  // Un état et un échantillon par zone, réutilisables par le moteur.
  const PI = Math.PI, AMBRE = Object.freeze([1, .30, .025]);
  const COEUR = Object.freeze([1, .67, .23]);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const lisse = x => { x = clamp(x, 0, 1); return x*x*(3-2*x); };
  const modulo = (x, p) => ((x % p) + p) % p;
  const coord = x => clamp(fini(x,0),-1e6,1e6);

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const largeur = clamp(fini(o.largeur, 320), 1, 16384);
    const hauteur = clamp(fini(o.hauteur, 180), 1, 16384);
    const rayon = clamp(fini(o.rayon, 12), 0, Math.min(largeur, hauteur)/2);
    const horizontal = largeur-2*rayon, vertical = hauteur-2*rayon;
    const quart = PI*rayon/2, perimetre = 2*horizontal+2*vertical+4*quart;
    // Nombre entier de tirets : aucune couture ni tiret tronqué au départ.
    const periode = perimetre/Math.max(1, Math.round(perimetre/16));
    const zone = {largeur, hauteur, rayon, horizontal, vertical, quart, perimetre,
      periode, tiret: periode*.625, vitesse: clamp(fini(o.vitesse, 32), 0, 240),
      couleur: AMBRE, couleurCoeur: COEUR, dureePulse: 550,
      etat: {decalage:0, plein:0, opaciteContour:0, epaisseur:0, remplissage:0,
        halo:0, rayonHalo:0, pulse:0, distancePulse:0},
      echantillon: {contour:0, remplissage:0, halo:0, anneau:0}};
    evaluer(zone, 0, false, -1, zone.etat);
    return zone;
  }

  // Fonction sans horloge interne : le temps depuis le dernier dépôt est fourni
  // par l'appelant (-1 sans dépôt). Un dragover accepté allume tout le contour.
  // Toute sortie est écrite sur l'objet déjà alloué, sans état temporel caché.
  function evaluer(z, temps, dragover, depuisAcceptation, sortie) {
    const s = sortie || z.etat;
    const t = Math.max(0, fini(temps, 0));
    const age = fini(depuisAcceptation, -1);
    const u = age >= 0 && age < z.dureePulse ? age/z.dureePulse : 1;
    const p = (1-u)*(1-u);
    const h = dragover === true ? 1 : 0;
    const v = z.vitesse;
    s.decalage = v ? (t % (1000*z.periode/v))*v/1000 : 0;
    s.plein = Math.max(h, p);
    s.opaciteContour = .68+.32*Math.max(h,p);
    s.epaisseur = 1.6+.6*Math.max(h,p);
    s.remplissage = .085*h+.12*p*(1-.5*h);
    s.halo = .11+.22*h+.18*p;
    s.rayonHalo = 3.5+2.5*h+1.5*p;
    s.pulse = p;
    s.distancePulse = age >= 0 && age < z.dureePulse ? 14*(1-(1-u)*(1-u)) : 0;
    return s;
  }

  // Distance signée au bord du rectangle arrondi, négative à l'intérieur.
  function distanceContour(z,x,y) {
    x=coord(x); y=coord(y);
    const a=Math.abs(x-z.largeur/2)-z.horizontal/2;
    const b=Math.abs(y-z.hauteur/2)-z.vertical/2;
    return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-z.rayon;
  }

  // Abscisse curviligne continue dans le sens horaire. Elle suit les quarts
  // de cercle réels et conserve une vitesse linéaire uniforme aux angles.
  function abscisseContour(z,x,y) {
    x=coord(x); y=coord(y);
    const r=z.rayon, w=z.largeur, h=z.hauteur, H=z.horizontal, V=z.vertical, A=z.quart;
    if(y<r) {
      if(x>w-r) return H+r*(Math.atan2(y-r,x-w+r)+PI/2);
      if(x<r) return 2*H+2*V+3*A+r*(Math.atan2(y-r,x-r)+PI);
      return x-r;
    }
    if(y>h-r) {
      if(x>w-r) return H+V+A+r*Math.atan2(y-h+r,x-w+r);
      if(x<r) return 2*H+V+2*A+r*(Math.atan2(y-h+r,x-r)-PI/2);
      return H+V+2*A+w-r-x;
    }
    if(x>w-r) return H+A+y-r;
    if(x<r) return 2*H+V+3*A+h-r-y;
    const d=Math.min(y,w-x,h-y,x);
    if(d===y) return x-r;
    if(d===w-x) return H+A+y-r;
    if(d===h-y) return H+V+2*A+w-r-x;
    return 2*H+V+3*A+h-r-y;
  }

  // Couvertures séparées pour composer en RGB linéaire. Anticrénelage sur
  // 1 px, tirets arrondis par distance capsule et halo doux, sans textures.
  function echantillonner(z,x,y,etat,sortie) {
    const s=etat||z.etat, o=sortie||z.echantillon;
    const d=distanceContour(z,x,y), a=Math.abs(d), e=s.epaisseur/2;
    o.remplissage=s.remplissage*clamp(.5-d,0,1)*(.68+.32*(1-lisse(-d/28)));
    o.anneau=s.pulse*.62*clamp(1.05-Math.abs(d-s.distancePulse),0,1);
    if(a>e+s.rayonHalo) { o.contour=0; o.halo=0; return o; }
    const phase=modulo(abscisseContour(z,x,y)-s.decalage,z.periode);
    const demi=Math.max(0,z.tiret/2-e);
    const axial=Math.max(0,Math.abs(phase-z.periode/2)-demi);
    const dd=Math.hypot(a,axial);
    const tiret=clamp(.5+e-dd,0,1), plein=clamp(.5+e-a,0,1);
    o.contour=s.opaciteContour*(tiret+(plein-tiret)*s.plein);
    const lueurTiret=1-lisse((dd-e)/s.rayonHalo);
    const lueurPleine=1-lisse((a-e)/s.rayonHalo);
    o.halo=s.halo*(lueurTiret+(lueurPleine-lueurTiret)*s.plein);
    return o;
  }

  B.poste['drop-zone']={creer,evaluer,distanceContour,abscisseContour,echantillonner};
})(globalThis.BITUME=globalThis.BITUME||{});
