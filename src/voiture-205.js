/* BITUME — Peugeot 205 GTI 1.9 de 1989, conduite à gauche, garnissage Ramier : le modèle de David
   (modeles/peugeot-205-gti/, révision 6, la définitive : « c ok modele gti terminé par chatgpt », 29/11), réduit pour
   le jeu par tools/preparer-205.mjs dans src/voiture-205-data.js. Ce module en tire les formes FERRO et le modèle de
   rendu que voiture.js compile et pose : vue du siège, niveaux complet, moyen et lointain, roues qui tournent et
   braquent, volant et aiguilles des six cadrans qui tournent en vue cockpit, rétroviseurs et œil du conducteur relevés
   sur le modèle. Repère du modèle et du jeu : x vers l'avant, y vers le haut,
   z vers la droite ; origine au sol, au milieu de l'empattement.
   Le feu moteur prend à l'avant, sur le capot (FOYERS_FEU, 0.2.364).
   Les trois miroirs disposent de leur propre champ réfléchi. */
(function (B) {
  'use strict';
  const D = B.donnees205, V = B.voiture;
  if (!D || !V || !V.enregistrerVehicule) return;
  const LAQUE = 16, PEINTURE = 17;

  // ---------------------------------------------------------------- formes
  function octets(b64) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64).buffer;
    const s = atob(b64), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }
  // Direction octaédrique. La normalisation a lieu après le changement d’échelle du maillage.
  function normale(a, b, sortie) {
    const u = a / 32767, v = b / 32767;
    let x = u, y = v;
    const z = 1 - Math.abs(u) - Math.abs(v);
    if (z < 0) { x = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1); y = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); }
    sortie[0] = x; sortie[1] = y; sortie[2] = z;
  }
  // Une pièce des données en forme libre de FERRO : triangles [p0, p1, p2, n0, n1, n2] dans le cube [−0,5 ; 0,5]
  // (centre et taille rendus), normales multipliées par la taille puis unitaires (comme B.carene.normaliser), sommets
  // partagés entre triangles (tableaux figés). roue : passage au repère du cylindre de voiture.js (ROUE_AXE porte y
  // sur z : un point (x, y, z) du moyeu y devient (x, z, −y)). axe : forme centrée sur l'origine de son repère (moyeu,
  // pivot du volant), pour tourner sur elle-même.
  function forme(nom, pc, roue, axe) {
    const q = new Uint16Array(octets(pc.p)), c = new Int16Array(octets(pc.n)), I = pc.i32 ? new Uint32Array(octets(pc.i)) : new Uint16Array(octets(pc.i));
    const n = pc.sommets, lo = pc.lo, hi = pc.hi;
    const minimum = [65535, 65535, 65535], maximum = [0, 0, 0];
    // La quantification est monotone. Les bornes occupent six nombres par pièce.
    for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) {
      const v = q[i + k];
      if (v < minimum[k]) minimum[k] = v;
      if (v > maximum[k]) maximum[k] = v;
    }
    const position = (k, v) => lo[k] + (hi[k] - lo[k]) * v / 65535;
    const centre = [0, 0, 0], taille = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const source = roue && k !== 0 ? 3 - k : k, inverse = roue && k === 2;
      const a = inverse ? -position(source, maximum[source]) : position(source, minimum[source]);
      const b = inverse ? -position(source, minimum[source]) : position(source, maximum[source]);
      if (axe) taille[k] = Math.max(1e-4, 2 * Math.max(Math.abs(a), Math.abs(b)));
      else { centre[k] = (a + b) / 2; taille[k] = Math.max(1e-4, b - a); }
    }
    const ps = new Array(n), ns = new Array(n), m = [0, 0, 0];
    for (let v = 0; v < n; v++) {
      const x = position(0, q[3*v]), y = position(1, q[3*v+1]), z = position(2, q[3*v+2]);
      ps[v] = Object.freeze([(x - centre[0]) / taille[0], ((roue ? z : y) - centre[1]) / taille[1],
        ((roue ? -y : z) - centre[2]) / taille[2]]);
      normale(c[2*v], c[2*v+1], m);
      const a = m[0] * taille[0], b = (roue ? m[2] : m[1]) * taille[1], d = (roue ? -m[1] : m[2]) * taille[2];
      const l = Math.hypot(a, b, d) || 1;
      ns[v] = Object.freeze([a / l, b / l, d / l]);
    }
    const nf = I.length / 3, nd = pc.doubles || 0, tri = new Array(nf + nd);
    for (let f = 0; f < nf; f++) { const a = I[3 * f], b = I[3 * f + 1], d = I[3 * f + 2]; tri[f] = [ps[a], ps[b], ps[d], ns[a], ns[b], ns[d]]; }
    // Surfaces ouvertes (les pc.doubles premières faces) : le modèle est à double face et FERRO élimine les faces
    // arrière ; chacune est donc doublée, retournée, normales opposées (tools/preparer-205.mjs, facesOuvertes).
    if (nd) {
      const inv = new Array(n), oppose = v => inv[v] || (inv[v] = Object.freeze([-ns[v][0], -ns[v][1], -ns[v][2]]));
      for (let f = 0; f < nd; f++) { const a = I[3 * f], b = I[3 * f + 1], d = I[3 * f + 2]; tri[nf + f] = [ps[a], ps[d], ps[b], oppose(a), oppose(d), oppose(b)]; }
    }
    const R = globalThis.window && globalThis.window.FRender;
    if (R && R.forme) R.forme(nom, tri);
    return { nom, centre, taille, triangles: tri.length, tri };
  }
  // FORMES[niveau][partie] : une forme par groupe de matière (niveaux cockpit, complet, moyen, simple ; parties caisse,
  // vitres, habitacle, volant, roue)
  const FORMES = {};
  for (const pc of D.pieces) {
    const propre = pc.partie === 'roue' || pc.partie === 'volant' || pc.partie.startsWith('aiguille_');   // tourne sur elle-même
    const f = forme('bitume-205-' + pc.niveau + '-' + pc.partie + '-' + pc.groupe, pc, pc.partie === 'roue', propre);
    Object.assign(f, { groupe: pc.groupe, mat: pc.mat, couleur: pc.couleur || null, livree: !!pc.livree, fx: !!pc.fx, alpha: pc.alpha, feuStop: !!pc.feuStop });
    const niveau = FORMES[pc.niveau] || (FORMES[pc.niveau] = {});
    (niveau[pc.partie] || (niveau[pc.partie] = [])).push(f);
  }

  // ---------------------------------------------------------------- cotes relevées sur le modèle
  const arrondi = v => Math.round(v * 1e5) / 1e5;
  const RAYON = D.roue.rayon;
  // AVG, AVD, ARG, ARD : l'ordre de pneus.js (ROUES), que suivent suspensions, braquage et roues arrachées. Les roues de
  // droite sont celle de gauche retournée d'un demi-tour autour de la verticale (le modèle aussi les construit ainsi) :
  // même forme, repère AXE_RETOURNE, rayon négatif (voir compiler dans voiture.js).
  const ROUES = [[1, -1], [1, 1], [-1, -1], [-1, 1]].map(([sx, sz]) => ({ o: [arrondi(sx * D.roue.x), arrondi(D.roue.y), sz * (sx > 0 ? .691 : .6695)], droite: sz > 0 }));
  const AXE = V.euler(Math.PI / 2, 0, 0);    // les nombres de ROUE_AXE (voiture.js)
  const AXE_RETOURNE = [AXE[0].map(v => -v), AXE[1].map(v => -v), AXE[2].slice()];   // AXE · Rz(π)
  const PHASES = [0, 2.1, 4.3, 1.2];   // rayons des jantes décalés d'une roue à l'autre
  // Volant : pivot et repère de repos du nœud steering_wheel (son axe y suit la colonne, vers le conducteur)
  const unitaire = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const VOLANT_O = D.volant.pivot.map(arrondi);
  const VOLANT_M = (() => {
    const x = unitaire(D.volant.m[0]), y0 = D.volant.m[1], d = x[0] * y0[0] + x[1] * y0[1] + x[2] * y0[2];
    const y = unitaire([y0[0] - d * x[0], y0[1] - d * x[1], y0[2] - d * x[2]]);
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    return [x, y, z].map(c => c.map(v => Math.round(v * 1e6) / 1e6 + 0));
  })();
  // Direction à crémaillère sans assistance : essai Autopista 1444, rapport 22,1 et 3,85 tours de butée à butée.
  const RAPPORT_DIRECTION = 22.1, BUTEE = 3.85 * Math.PI;
  // Œil du conducteur (repos) et inclinaison de son regard vers le point visé du modèle
  const OEIL = D.oeil.slice(), INCLINAISON = Math.atan2(D.cible[1] - D.oeil[1], Math.hypot(D.cible[0] - D.oeil[0], D.cible[2] - D.oeil[2]));

  const RD = D.retroviseurs.droit;
  const GABARIT_RETRO = { x:RD.centre[0], y:RD.centre[1], z:RD.centre[2], l:RD.l, h:RD.h,
    angle:Math.atan2(-RD.normale[2],-RD.normale[0]), inclinaison:Math.asin(RD.normale[1]) };
  // Les coins épousent le verre importé. Le réglage optique vise la même voie au
  // centre et le côté de dépassement dans chaque glace de portière.
  const GLACES = ['gauche','droit','interieur'].map((nom, i) => {
    const R = D.retroviseurs[nom], k = [-1,1,0][i];
    const modele = { x:R.centre[0], y:R.centre[1], z:Math.abs(R.centre[2]),
      l:R.l*.94, h:R.h*.89, angle:Math.atan2(-Math.sign(k)*R.normale[2],-R.normale[0]),
      inclinaison:Math.asin(R.normale[1]) };
    const glace = V.glacesDe(modele, k === -1 ? [-1] : [])[k < 0 ? 0 : 1];
    glace.k = k;
    const vers = cible => unitaire(cible.map((v,j) => v - glace.c[j]));
    const oeil = vers(OEIL), route = vers([-18,1.02,k*3.4]);
    glace.optique = unitaire(oeil.map((v,j) => v + route[j]));
    return glace;
  });

  // La coque, la lèvre et la face argentée pivotent ensemble autour du pied d’origine.
  const miroirCentral = GLACES[2], nRetro = miroirCentral.optique;
  const droiteRetro = unitaire([nRetro[2],0,-nRetro[0]]);
  const hautRetro = [nRetro[1]*droiteRetro[2],nRetro[2]*droiteRetro[0]-nRetro[0]*droiteRetro[2],-nRetro[1]*droiteRetro[0]];
  const repereRetro = [nRetro.map(v=>-v),hautRetro,droiteRetro];
  miroirCentral.w = droiteRetro;
  const pointRetro = (largeur, hauteur, profondeur) => miroirCentral.c.map((v,k)=>
    v+droiteRetro[k]*largeur+hautRetro[k]*hauteur-nRetro[k]*profondeur);
  miroirCentral.coins = [[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>pointRetro(x*.102,y*.026,-.0015));
  function coqueRetro(nom, profils) {
    const C = B.carene;
    const tri = C.transformer(C.carene(profils.map(([x,l,h])=>({x,l,y0:-h,y1:h,n:7})),
      {cotes:48,pas:2}),repereRetro,miroirCentral.c);
    const f = C.normaliser(tri), shape='bitume-205-retro-'+nom;
    globalThis.window?.FRender?.forme(shape,f.triangles);
    return {shape,o:f.centre,s:f.taille};
  }
  const CADRE_RETRO = coqueRetro('cadre',[[0,.107,.030],[.003,.112,.034],[.011,.114,.035],[.024,.109,.031],[.032,.086,.022]]);
  const FACE_RETRO = coqueRetro('face',[[-.00125,.1035,.02675],[0,.104,.0273]]);
  function garnitureRetro(piece) {
    return [piece(CADRE_RETRO.shape,CADRE_RETRO.o,CADRE_RETRO.s,7,[.020,.023,.026]),
      piece(FACE_RETRO.shape,FACE_RETRO.o,FACE_RETRO.s,0,[.24,.29,.31]),
      piece('bevel',pointRetro(0,-.035,.012),[.019,.009,.034],7,[.026,.029,.030])];
  }

  // ---------------------------------------------------------------- aiguilles des cadrans (révision 6)
  // Règle du modèle (integration.py, instrument_rotation) : l'aiguille tourne autour de son axe, sens direct, de
  // projeté(angle visé) − projeté(angle de repos). L'angle imprimé se lit entre les graduations (linéaire, borné) ;
  // projeté le ramène dans le vrai plan du cadran, que la planche penchée étire en hauteur (echelle).
  const RAD = Math.PI / 180;
  function angleImprime(a, v) {
    const X = a.valeurs, Y = a.angles, n = X.length - 1;
    if (!(v > X[0])) return Y[0];
    for (let i = 0; i < n; i++) if (v <= X[i + 1]) return Y[i] + (v - X[i]) / (X[i + 1] - X[i]) * (Y[i + 1] - Y[i]);
    return Y[n];
  }
  function projete(a, angle) {
    const r = angle * RAD, p = Math.atan2(a.echelle * Math.sin(r), Math.cos(r)) / RAD;
    return p + 360 * Math.round((angle - p) / 360);
  }
  const angleAiguille = (a, v) => (projete(a, angleImprime(a, v)) - projete(a, a.repos)) * RAD;
  // Ce que lit chaque cadran dans l'état du cockpit (kmh, regime). Depuis le lot G4, la 205 a sa mécanique (conduite.js,
  // PARAMS_205) : le compte-tours lit son régime, du ralenti à 900 tr/min à la coupure de 6 900, au-delà du début de la
  // zone rouge de son cadran Veglia (6 200). Pression d'huile selon le régime ; températures et essence fixes, moteur
  // chaud et réservoir aux trois quarts.
  const RALENTI = 900, ZONE_ROUGE = 6200;
  function regime205(r) { return Math.max(RALENTI, +r || 0); }
  const LECTURES = {
    speedometer: e => +e.kmh || 0,
    tachometer: e => regime205(e.regime),
    oil_pressure: e => { const u = Math.min(1, (regime205(e.regime) - RALENTI) / 2600); return 1.2 + 3.3 * u * u * (3 - 2 * u); },
    oil_temperature: () => 95, water_temperature: () => 88, fuel: () => .75,
  };
  // o : pivot (repère de la voiture) ; m : repère de repos (colonnes, à plat) ; axe : unitaire, dans ce repère
  const AIGUILLES = (D.aiguilles || []).filter(a => LECTURES[a.id] && FORMES.cockpit && FORMES.cockpit[a.partie]).map(a => Object.freeze({
    id: a.id, partie: a.partie, unite: a.unite, valeurs: a.valeurs, angles: a.angles, repos: a.repos, echelle: a.echelle,
    o: a.pivot.map(arrondi), m: Float64Array.from(a.m.flat()), axe: a.axe.slice(), lire: LECTURES[a.id] }));

  // Centre de la bouche « exhaust_dark_bore » (pavillon.py), dans les axes FERRO (+X avant, +Y haut, +Z droite).
  const SORTIE_ECHAPPEMENT = Object.freeze({ x: -1.808, y: .225, z: -.49, r: .026, haut: false });

  // ---------------------------------------------------------------- couleurs
  const srvb = l => l <= .0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - .055;
  // couleur : albédo linéaire de la caisse ; srvb : la même pour l'interface (carte, classement)
  const COULEURS = D.couleurs.map(c => Object.freeze({ id: c.id, nom: c.nom, couleur: Object.freeze(c.couleur.slice()), srvb: Object.freeze(c.couleur.map(srvb)), metal: c.metal }));
  const teinteDe = id => COULEURS.find(c => c.id === id) || COULEURS.find(c => c.id === D.couleurDefaut) || COULEURS[0];
  // livree : { vehicule: '205', teinte (id de couleurs.json) } ; ou couleur (linéaire) et metal donnés à la main
  function peintureDe(livree) {
    if (Array.isArray(livree.couleur) && !livree.teinte) return { couleur: livree.couleur, metal: +livree.metal || 0 };
    const t = teinteDe(livree.teinte);
    return { couleur: t.couleur.slice(), metal: t.metal };
  }

  // ---------------------------------------------------------------- feu
  // Foyers du feu moteur et du feu d'un gros choc (src/feu-moteur.js), dans le repère de la voiture : le moteur est à
  // l'avant, sous le capot, qui descend de 0,94 m au pied du pare-brise (x = 0,8) à 0,80 m au-dessus des phares
  // (x = 1,7), relevé sur la caisse du modèle. Le premier s'allume seul au milieu du capot ; les autres le rejoignent
  // quand le feu grandit. La fumée et la poudre des extincteurs partent du premier (src/traces.js).
  const FOYERS_FEU = Object.freeze([[1.2, .87, -.04], [1.42, .84, .22], [1.0, .9, -.24], [1.58, .82, -.2], [1.08, .89, .27],
    [1.32, .86, .03]].map(a => Object.freeze(a)));

  // Les points sont dans le repère de la 205. Le casque est aligné sur l’œil du modèle,
  // la colonne et la jante fixent les deux poignets. Le passager reste libre.
  // Une peau continue, de la manchette au bout des cinq doigts. Les poses partagent
  // leurs indices. Points et plis de flexion sont précalculés à l’import, jamais en course.
  const RAYON_PRISE = .1525;
  // Patron souple sans joint transversal : les derniers 8 cm passent de l’axe
  // de l’avant-bras à celui de la manchette. La rotation de la pièce oriente la flexion.
  function manches205() {
    const C=B.carene, noms=[],longueur=.285, profils=C.monotone([.038,.049,.052,.048,.041,.034,.028,.020]);
    for(let deg=0;deg<=150;deg+=5) {
      const angle=deg*Math.PI/180, sinus=Math.sin(angle), cosinus=Math.cos(angle);
      const anneaux=[], faces=[], N=20,H=22;
      for(let i=0;i<=H;i++) {
        const t=i/H, h=Math.max(0,(t-.68)/.32), hermite=h*h*(h-1), derivee=h*(3*h-2);
        const x=.32*hermite*sinus,y=t-.5+.32*hermite*(cosinus-1);
        const dx=derivee*sinus,dy=1+derivee*(cosinus-1),l=Math.hypot(dx,dy);
        const centre=[x,y,0], anneau=[];
        for(let k=0;k<N;k++) {
          const a=k*2*Math.PI/N,pli=1-.022*Math.sin(Math.PI*t)*(1+Math.cos(18*t+Math.sin(a)));
          const r=profils(7*t)*pli/longueur, rayon=r*Math.cos(a);
          anneau.push([x+dy/l*rayon,y-dx/l*rayon,.96*r*Math.sin(a)]);
        }
        anneaux.push(anneau);
        for(let k=0;k<N;k++) {
          const j=(k+1)%N;
          if(i) {const prev=anneaux[i-1];faces.push([prev[k],anneau[k],anneau[j]],[prev[k],anneau[j],prev[j]]);}
          if(i===0) faces.push([centre,anneau[k],anneau[j]]);
          if(i===H) faces.push([centre,anneau[j],anneau[k]]);
        }
      }
      const nom='bitume-205-manche-avant-bras-'+deg;
      globalThis.window?.FRender?.forme(nom,C.lisser(faces,58));noms.push(nom);
    }
    return noms;
  }
  const MANCHES = manches205();
  const coinsGant = new Uint16Array(octets(D.coinsGantMoyen));
  function gant205(cote, phase) {
    const f = B.main.peauCourse(cote, phase), moyen = f.shape + '-205-moyen', tri = [];
    for (let i = 0; i < coinsGant.length; i += 3) {
      const t = new Array(6);
      for (let k = 0; k < 3; k++) {
        // Les triangles de la main gauche ont aussi leur enroulement inversé.
        const coin = coinsGant[i + (cote > 0 || k === 0 ? k : 3-k)];
        const face = f.tri[Math.floor(coin/3)], n = coin%3;
        const j = cote > 0 || n === 0 ? n : 3-n;
        t[k] = face[j]; t[k+3] = face[j+3];
      }
      tri.push(t);
    }
    globalThis.window?.FRender?.forme(moyen, tri);
    return { ...f, moyen };
  }
  const GANTS = [-1,1].map(cote=>Array.from({length:9},(_,i)=>gant205(cote,i/8)));
  function conducteur(piece, livree) {
    const tissu = livree.combinaison || [.055, .08, .13], casque = livree.casque || [.85, .81, .70];
    const tenue = [], tete = [], mains = [];
    const ajouter = (liste, forme, centre, taille, mat, couleur, extra = {}) =>
      liste.push(piece(forme, centre, taille, mat, couleur, { pilote: true, ...extra }));
    const torse = V.FORMES['pilote-buste-205'];
    const epaules = [-1,1].map(cote => [-.366, .922, OEIL[2] + cote*.162]);
    ajouter(tenue, torse.nom, [torse.centre[0], torse.centre[1], OEIL[2]], torse.taille, B.cockpitMatieres?.tissu ?? 18, tissu);
    for (const [nom, mat, couleur] of [['casque', LAQUE, casque], ['bande', LAQUE, [.55, .06, .035]],
      ['visage', 7, [.55, .29, .18]], ['visiere', 0, [.055, .08, .11]]]) {
      const f = V.FORMES['pilote-' + nom];
      if (!f) continue;
      const c = f.centre.map((x, k) => OEIL[k] + (x - [.12, .93, 0][k]) * .88);
      ajouter(tete, f.nom, c, f.taille.map(v => v * .88), mat, couleur,
        nom === 'visiere' ? { tetePilote: true, fx: true, alpha: .68 } : { tetePilote: true });
    }
    for (const cote of [-1, 1]) {
      const z = OEIL[2] + cote * .115;
      ajouter(tenue, 'sphere', [-.17, .49, z], [.56, .16, .16], 18, tissu);
      ajouter(tenue, 'sphere', [.16, .34, z], [.17, .34, .13], 18, tissu);
      const prises=GANTS[cote>0?1:0], pose=prises[0];
      mains.push({...pose,cote,prises,
        couleur:B.main.couleurGant,mat:B.cockpitMatieres?.tissu ?? 18});
    }
    // La manche se termine dans l’ouverture de la manchette, sur son axe fléchi.
    const axeManche=[Math.cos(.64),-Math.sin(.64)], raccordManche=[.108*axeManche[0],.108*axeManche[1],-.027];
    return { tenue, tete, mains, tissu, epaules, manches:MANCHES, raccordManche, axeManche, priseLevier:[-.91,.20,-.36, .35,.70,-.62], pommeau: [-.04,.647,-.004] };
  }

  // Tringlerie avant, réglée sur les deux pivots de pavillon.py. Les longueurs
  // sont mesurées dans le plan développé du verre, puis plaquées sur son galbe.
  const BALAIS = [[-.3421,.135,.535],[.2565,.102,.421]];
  const DEPART_BALAI = .10, COURSE_BALAI = 1.72, LONG_VERRE = .73;
  function avancerBalais(e, dt, intensite) {
    if (!(dt > 0)) return;
    const t = e.cycleBalais || 0, frequence = .56 + .89*Math.min(1,intensite);
    if (intensite > .025) {
      e.cycleBalais = t + dt*frequence; e.secBalais = 0;
    } else if (t % 1 > 1e-8) e.cycleBalais = Math.min(Math.ceil(t), t + dt*.96);
    else if ((e.secBalais = (e.secBalais || 0) + dt) > 5) e.cycleBalais = 0;
  }
  function verreAvant(p, z, hauteur, ecart) {
    const v = .065 + hauteur/LONG_VERRE, t = Math.max(0,(v-.82)/.18);
    const montee = v<=.82 ? v : .82+.18*(t+t*t-t*t*t);
    const u = -z/(.718-.096*montee+.004*Math.sin(Math.PI*montee)), u2 = u*u;
    const pied = .896 + .025*(1-u2);
    const sommet = 1.303 + .038*(Math.sqrt(Math.max(0,1-.99975*u2*u2))-.0158)/.9842;
    p[0]=.765-.590*v+(.020+.005*Math.sin(Math.PI*v))*(1-u2)+ecart*.60;
    p[1]=pied+montee*(sommet-pied)+ecart*.80;
    p[2]=z;
  }
  const PATRON_BALAI = [
    // Rayon de départ/arrivée (fraction entre les deux bouts de la lame), déport du verre, largeur et épaisseur.
    [null,.44,.008,.020,.012,.007],[.44,.50,.020,.014,.015,.009],
    [.50,.20,.014,.007,.008,.005],[.50,.80,.014,.007,.008,.005],
    [0,.33,.0035,.0035,.007,.004],[.33,.67,.0035,.0035,.007,.004],[.67,1,.0035,.0035,.007,.004]
  ];
  function creerBalais(moyen = false) {
    // Du niveau moyen ne se distinguent que le bras et la lame. Ils balaient le même arc.
    const patron = moyen ? [PATRON_BALAI[0], [0,1,.0035,.0035,.007,.004]] : PATRON_BALAI;
    return BALAIS.flatMap(([pivot,r0,r1]) => patron.map(([a,b,ha,hb,l,h],i) => ({
      pivot, debut:a===null ? 0 : r0+a*(r1-r0), fin:r0+b*(r1-r0), ha,hb,
      largeur:l, epaisseur:h, couleur:(moyen ? i===0 : i<4) ? [.030,.034,.037] : [.012,.015,.016]
    })));
  }
  function segmentBalai(piece, angle, a, b) {
    const c=Math.cos(angle), s=Math.sin(angle);
    verreAvant(a,piece.pivot+piece.debut*c,piece.debut*s,piece.ha);
    verreAvant(b,piece.pivot+piece.fin*c,piece.fin*s,piece.hb);
  }
  function angleBalais(cycle) {
    return DEPART_BALAI + COURSE_BALAI*(.5-.5*Math.cos(2*Math.PI*(cycle%1)));
  }

  // L’ampoule, son cabochon et les prismes moulés réfléchissent encore la lumière
  // ambiante lorsque le circuit est éteint. La veilleuse et le stop partagent la
  // même optique rouge. La marche arrière et les projecteurs ont leur propre verre.
  const OPTIQUES = {
    stop: { veille: .36, frein: 1.65, couleur: [.77,.012,.017] },
    striesStop: { veille: .61, frein: 2.8, couleur: [1,.026,.011] },
    phare: { veille: 2.1, couleur: [1,.78,.40] },
    recul: { recul: 1.9, couleur: [1,.91,.74] },
  };
  // ---------------------------------------------------------------- modèle de rendu
  function modele(livree, piece) {
    const peinture = peintureDe(livree), matPeinture = (peinture.metal >= .5 ? LAQUE : PEINTURE) + .125;
    const P = (f, o, extra) => piece(f.nom, o || f.centre, f.taille, f.livree ? matPeinture : f.mat, f.livree ? peinture.couleur : f.couleur,
      Object.assign({}, f.livree ? { salissable: .68 } : null, f.fx ? { fx: true, alpha: f.alpha } : null, OPTIQUES[f.groupe] ? { optique: OPTIQUES[f.groupe] } : null, extra));
    const fixes = (niveau, parties) => parties.flatMap(partie => (FORMES[niveau][partie] || []).map(f => P(f)));
    const direction = { o: VOLANT_O, m: Float64Array.from(VOLANT_M.flat()), rapport: RAPPORT_DIRECTION, butee: BUTEE, rayonPrise:RAYON_PRISE };
    const volant = niveau => (FORMES[niveau].volant || []).map(f => P(f, VOLANT_O, { direction }));
    const roues = niveau => ROUES.flatMap((w, i) => (FORMES[niveau].roue || []).map(f => P(f, w.o,
      { m: w.droite ? AXE_RETOURNE : AXE, roue: i, tourne: w.droite ? -PHASES[i] : PHASES[i], rayon: w.droite ? -RAYON : RAYON })));
    const pilote = conducteur(piece, livree);
    const surfaceVerre = { cycleBalais:0, id: livree.numero || 0, pareBrise: true, vitesse: 0, mouillage: 0, neige: 0 };
    const vitres = niveau => FORMES[niveau].vitres.map(f => f.groupe === 'pareBrise'
      ? P(FORMES.complet.vitres.find(g => g.groupe === 'pareBrise'), null, { surfaceVerre }) : P(f));
    const retroCentral = garnitureRetro(piece);
    const coque = [...retroCentral, ...fixes('complet', ['caisse', 'optiquesArriere']), ...vitres('complet')], rouesMoyennes = roues('moyen');
    const corps = [...coque, ...pilote.tenue, ...pilote.tete, ...fixes('complet', ['habitacle', 'aiguilles']), ...volant('complet'), ...roues('complet')];
    const moyens = [...retroCentral, ...fixes('moyen', ['caisse', 'optiquesArriere', 'habitacle']), ...vitres('moyen'), ...pilote.tenue, ...pilote.tete, ...volant('moyen'), ...rouesMoyennes];
    const simples = [...fixes('simple', ['caisse']), ...roues('simple')];
    // vue du siège : habitacle détaillé ; le volant y est posé à part (il tourne), les roues au niveau moyen (ombres)
    // Les plaques, les optiques et leurs stries sont à l'extérieur du volume fermé, sous les baies.
    // Leurs ombres sont déjà contenues dans celles de la caisse. Garder la peinture, les joints des
    // vitres et les rétroviseurs de près, même lorsque le conducteur regarde de côté ou en arrière.
    const caisseSiege = FORMES.complet.caisse.filter(f =>
      f.groupe === 'peinture' || f.groupe === 'noir' || f.groupe === 'chrome').map(f => P(f));
    const interieur = [...retroCentral, ...caisseSiege, ...vitres('complet'), ...pilote.tenue,
      ...fixes('cockpit', ['habitacle', 'inscriptions']), ...rouesMoyennes];
    // après casse, la coque reste ; les roues sont des débris
    const epave = corps.filter(p => p.roue === undefined && !p.pilote);
    const pieces = (FORMES.cockpit.volant || []).map(f => P(f, VOLANT_O));
    // vue du siège : chaque aiguille posée à part, tournée de angle(etat) radians autour de son axe (voiture.js)
    const aiguilles = AIGUILLES.map(a => ({ pieces: FORMES.cockpit[a.partie].map(f => P(f, a.o)), o: a.o, m: a.m, axe: a.axe,
      angle: etat => angleAiguille(a, a.lire(etat)) }));
    return { vehicule: '205', corps, moyens, simples, epave, interieur, livree, conducteur: pilote, surfaceVerre, balais:creerBalais(), balaisMoyens:creerBalais(true), sansRetro: true,
      oeil: OEIL, inclinaisonCockpit: INCLINAISON, glaces: GLACES, foyersFeu: FOYERS_FEU,
      volant: { ...direction, pieces },
      aiguilles };
  }
  V.enregistrerVehicule('205', modele);

  B.voiture205 = { SORTIE_ECHAPPEMENT, modele: livree => V.modele(Object.assign({}, livree, { vehicule: '205' })), COULEURS, teinteDe, FORMES, ROUES, AXE, AXE_RETOURNE,
    avancerBalais, angleBalais, segmentBalai, BALAIS, DEPART_BALAI, COURSE_BALAI, LONG_VERRE, VOLANT_O, VOLANT_M, GABARIT_RETRO, OEIL, INCLINAISON, RAYON, RAPPORT_DIRECTION, AIGUILLES, FOYERS_FEU, angleImprime, projete, angleAiguille, regime205,
    pareBrise: FORMES.complet.vitres.find(f => f.groupe === 'pareBrise'), source: D.source, triangles: D.triangles, dimensions: D.dimensions };
})(globalThis.BITUME = globalThis.BITUME || {});
