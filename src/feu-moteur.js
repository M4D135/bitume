/* BITUME — chauffe du moteur et feu (Route sans fin). David, 28/11 : « la voiture peut prendre feu si on est toujours
   à fond, si on s'arrête pas du tout ; fais des belles flammes, d'abord fumée, puis petite flamme, puis ça progresse ;
   arrivé au stand, on a des mécanos qui viennent éteindre avec des extincteurs ».
   - Simulation (src/course.js, à chaque pas, pour la voiture d'un joueur sur la Route sans fin) : la chauffe monte pied
     au plancher (du froid au feu en 50 s), redescend pied levé et à l'arrêt. Au plein, le feu prend : petite flamme,
     puis brasier en une vingtaine de secondes. La puissance tombe d'abord à 55 %, puis l'intégrité continue à baisser.
     Sur la Route sans fin, un plein brasier tenu 15 s perd la voiture. Rien ne l'éteint sur la route : à l'arrêt au box, les mécaniciens arrivent avec leurs extincteurs, la
     poudre l'étouffe en un peu plus de 2 s, puis le moteur refroidit pendant le service.
   - Dessin (src/jeu.js, à chaque image) : langues de flamme au-dessus du moteur, une de plus à chaque palier du feu,
     couchées par le vent de la course et vacillantes, fonction du seul temps de l'image (la même flamme à 30, 60 ou
     120 images par seconde). La fumée (claire quand le moteur chauffe, noire quand il brûle) et la poudre des
     extincteurs passent par src/traces.js, les mécaniciens par src/equipe-stands.js. Rien n'est alloué par image.
   - Matières d'EMPRISE (David, 28/11 : « on a fait le système fumée, flamme, explosion dans le jeu Emprise ») : les
     langues prennent le matériau feu du moteur commun (fxFire : chaleur qui monte en bruit, du rouge sombre au jaune),
     des braises (fxSpark) s'échappent du brasier, le feu éclaire la caisse et la piste (lampe orange, comme les
     véhicules en feu d'EMPRISE, urban.js et game.js), et le brasier qui perd la voiture la fait sauter avec
     l'explosion de FERRO (src/ferro/effects.js : boule de feu, onde de choc, fumée, braises, éclair et lumière).
   - Feu qui dure (David, 22/12 : « si la voiture est trop abimé ou crash trop violent elle doit prendre feu et exploser
     ou exploser direct ») : sur circuit aussi, un feu que le box n'a pas éteint à temps fait sauter la voiture. Une
     caisse à bout de fatigue (src/degats.js) s'enflamme comme après une casse franche.
   - Gros chocs (David, 29/11 : « lors de gros crash aussi ça doit péter bruler etc ») : la casse franche d'une voiture,
     quelle qu'elle soit et dans tous les modes (src/degats.js, 30 m/s), met le feu ; plus le choc est violent, plus
     le feu est grand, et le plus violent fait sauter la voiture. Une fois pris, tout feu gagne hors du box, même à l’arrêt. Sur circuit,
     un moteur endommagé garde une puissance de secours pour rentrer ; seul le service terminé le répare.
   Logique pure, testée dans Node (verifications/feu-moteur.test.mjs). */
(function (B) {
  'use strict';

  const PARAMS = Object.freeze({
    monte: 1 / 50,          // par seconde, gaz au-delà de `plein` : du froid au feu en 50 s
    plein: .9, mi: .6,      // entre mi et plein la chauffe monte en proportion ; sous mi, elle redescend
    refroidit: 1 / 30,      // par seconde, pied levé (0 de gaz), en proportion de l'écart sous mi
    arret: 1 / 20,          // par seconde en plus, voiture arrêtée
    fumee: .8,              // au-delà, le moteur fume
    feuInitial: .06,        // la petite flamme du début
    feuCroit: 1 / 22, feuLent: .45,   // par seconde, gaz au-delà de mi ; pied levé, le feu grandit moins vite
    perte: .45,             // part de la puissance perdue en plein brasier
    brasier: 15,            // secondes de plein brasier avant que la voiture soit perdue, sur la Route sans fin
    brasierCircuit: 8,      // sur circuit, où le box revient à chaque tour, avant que la voiture saute
    arrivee: 1.2,           // au box : les mécaniciens arrivent avec leurs extincteurs
    eteindre: 2.2,          // secondes de poudre pour étouffer un plein brasier
    poudre: .8,             // la poudre continue un instant après la dernière flamme
    refroidir: 6,           // secondes pour que la chauffe retombe de 1 à 0, au box
    // feu d'un gros choc : de feuChoc à la violence chocFeu (m/s, la casse de src/degats.js) au plein feu à
    // chocExplosion, où la voiture saute
    chocFeu: 30, chocExplosion: 36, feuChoc: .35,
    secours: .25            // puissance résiduelle pour rejoindre le box sur circuit
  });
  const P = PARAMS;
  const borne = (x, a, b) => x < a ? a : x > b ? b : x;

  // Un pas de chauffe, sur la route (pas pendant le service au box). gaz : accélérateur appliqué, 0 à 1 ; vitesse en m/s.
  function chauffer(e, gaz, vitesse, dt) {
    if (!(dt > 0)) return;
    if (e.feu > 0) { bruler(e, dt, gaz, true); return; }
    const g = borne(+gaz || 0, 0, 1);
    let c = e.chauffe || 0;
    if (g >= P.plein) c += dt * P.monte;
    else if (g > P.mi) c += dt * P.monte * (g - P.mi) / (P.plein - P.mi);
    else c -= dt * P.refroidit * (P.mi - g) / P.mi;
    if (Math.abs(vitesse) < 1) c -= dt * P.arret;
    if (c >= 1) { e.chauffe = 1; e.feu = P.feuInitial; e.brasier = 0; return; }
    e.chauffe = c > 0 ? c : 0;
  }
  // Au service : st.t, secondes depuis l'arrêt au box ; st.feuAvant, le feu à l'arrêt (posé par course.js). st.poudre
  // (0 ou 1) dit à l'affichage quand les extincteurs crachent.
  function eteindre(e, st, dt) {
    st.poudre = 0;
    if (!(st.feuAvant > 0) && !(e.chauffe > 0)) return;
    if (st.t < P.arrivee) return;
    if (e.feu > 0) {
      st.poudre = 1;
      e.feu = Math.max(0, e.feu - dt / P.eteindre);
      if (e.feu === 0) { e.brasier = 0; e.feuChoc = false; st.finFeu = st.t; }
      return;
    }
    if (st.feuAvant > 0 && st.t < (st.finFeu ?? P.arrivee) + P.poudre) st.poudre = 1;
    e.chauffe = Math.max(0, (e.chauffe || 0) - dt / P.refroidir);
  }
  // Gros choc de `force` m/s (src/degats.js, événement 'casse') : la voiture prend feu ; rend vrai si elle saute. Un feu
  // moteur déjà pris reste un feu moteur, grandi s'il le faut ; sinon le feu est celui du choc (e.feuChoc).
  function enflammer(e, force) {
    const f = +force || 0;
    if (!e || !(f >= P.chocFeu)) return false;
    const explose = f >= P.chocExplosion;
    const feu = explose ? 1 : P.feuChoc + (1 - P.feuChoc) * (f - P.chocFeu) / (P.chocExplosion - P.chocFeu);
    if (!(e.feu > 0)) { e.feuChoc = true; e.brasier = 0; }
    e.feu = Math.max(e.feu || 0, feu);
    return explose;
  }
  // L’intégrité mémorisée survit à la poudre, à un replacement et à un service interrompu.
  const sante = e => Math.min(e.integriteMoteur ?? 1, e.feu > 0 ?
    borne((1 - P.perte*Math.min(1,e.feu)) * (1 - (e.brasier || 0)/P.brasier), 0, 1) : 1);
  const puissance = e => Math.max(P.secours, sante(e));
  // Ce que montrent les jauges. Sur circuit la voiture saute après brasierCircuit secondes : la jauge arrive à zéro
  // avec elle. La puissance garde la loi de `sante`, partagée par les séances en ligne.
  const jauge = (e, sansFin = false) => e.feu > 0 && !sansFin ? Math.min(sante(e),
    borne((1 - P.perte*Math.min(1,e.feu)) * (1 - (e.brasier || 0)/P.brasierCircuit), 0, 1)) : sante(e);
  // Un pas de feu. Rend vrai quand le brasier a trop duré : la voiture saute.
  function bruler(e, dt, gaz=0, sansFin=false) {
    if (!(e?.feu > 0) || !(dt > 0)) return false;
    e.chauffe = 1;
    e.feu = Math.min(1, e.feu + dt * P.feuCroit * (gaz >= P.mi ? 1 : P.feuLent));
    if (e.feu >= 1) {
      const limite = sansFin ? P.brasier : P.brasier * (1 - P.secours/(1-P.perte));
      e.brasier = Math.min(limite, (e.brasier || 0) + dt);
    }
    e.integriteMoteur = sante(e);
    return e.brasier >= (sansFin ? P.brasier : P.brasierCircuit);
  }
  // Voiture neuve après une explosion qui ne la perd pas (arcade, chrono, en ligne) : plus de feu, moteur entier.
  function renaitre(e) {
    e.feu = e.brasier = e.chauffe = 0; e.feuChoc = false; e.integriteMoteur = 1;
  }
  function reparer(e) {
    if (e.integriteMoteur !== undefined) e.integriteMoteur=1;
  }
  // 0 : rien ; sinon la force de la fumée, 0 à 1 (claire quand il chauffe, noire avec le feu : voir `noire`)
  function fumee(e) {
    if (e.feu > 0) return .45 + .55 * Math.min(1, e.feu);
    const c = e.chauffe || 0;
    return c >= P.fumee ? .15 + .85 * (c - P.fumee) / (1 - P.fumee) : 0;
  }
  const noire = e => e.feu > 0;

  // ------------------------------------------------------------------ dessin
  // Foyers dans le repère de la voiture (x vers l'avant, y vers le haut, z vers la droite) : la monoplace a son moteur
  // derrière le pilote, entre le plateau de l'arceau et les sorties d'échappement (B.voiture.ARRIERE_126CK). Le
  // premier s'allume seul ; les autres le rejoignent quand le feu grandit.
  const FOYERS_MONOPLACE = Object.freeze([
    [-.95, .64, -.05], [-1.12, .62, .17], [-.74, .69, -.15], [-1.30, .59, -.19], [-.58, .73, .11], [-1.22, .63, .02]
  ].map(a => Object.freeze(a)));
  // Foyers d'une voiture : ceux de la monoplace, une liste par voiture.
  const foyers = () => FOYERS_MONOPLACE;
  // Par voiture : deux objets par langue (enveloppe et cœur), puis les braises.
  const LANGUES = 6, BRAISES = 5, OBJETS_PAR_VOITURE = 2 * LANGUES + BRAISES;
  // Lampe du feu (EMPRISE : 24 × la chaleur, sur 9 m, orange) : plus faible quand le feu naît.
  const LAMPE = Object.freeze({ couleur: Object.freeze([1, .30, .04]), puissance: 24, portee: 9, naissance: .25 });
  const M = new Float64Array(9);
  // Flamme : ellipsoïde en matériau feu de FERRO, comme les véhicules en feu d'EMPRISE. Son grand axe est l'axe y de
  // l'objet, orienté selon la langue : le bruit de chaleur du matériau y monte de la base à la pointe, la flamme lèche
  // vers le haut à l'arrêt et vers l'arrière lancée.
  function flamme() {
    return { shape: 'sphere', p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0], fx: true, fxFire: true, alpha: 0, color: [1, .08, .01], emissive: 0 };
  }
  // Braise : matériau étincelle de FERRO, un fuseau orienté selon sa course (la tête claire devant).
  function braise() { return { shape: 'octa', p: [0, 0, 0], s: [.02, .1, .02], r: [0, 0, 0], fx: true, fxSpark: true, alpha: 0, color: [1, .3, .03], emissive: 0 }; }
  // n voitures ; objets préparés une fois
  function creer(n) {
    const objets = [], lampes = [];
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 2 * LANGUES; i++) objets.push(flamme());
      for (let i = 0; i < BRAISES; i++) objets.push(braise());
      lampes.push({ p: [0, 0, 0], color: LAMPE.couleur, power: 0, range: LAMPE.portee });
    }
    // sans[k] = 1 : voiture dont le feu n'est pas dessiné.
    // anneaux : deux objets par explosion possible (l'anneau du sol et celui de l'air), préparés une fois.
    return { n, objets, lampes, sans: new Uint8Array(n), dessines: 0, explosions: [],
      anneaux: Array.from({ length: 2 * EXPLOSION.max }, anneau), etatFx: { explosions: null, time: 0, player: { x: 0, y: 0, z: 0 } } };
  }
  // point (x, y, z) de la caisse, dans le monde
  function caisse(q, p, x, y, z) {
    q[0] = p.x + M[0] * x + M[3] * y + M[6] * z;
    q[1] = p.y + M[1] * x + M[4] * y + M[7] * z;
    q[2] = p.z + M[2] * x + M[5] * y + M[8] * z;
    return q;
  }
  // angles du moteur (Rz·Ry·Rx) qui portent l'axe y de l'objet sur la direction (x, y, z) de la caisse, unitaire
  function axeY(r, x, y, z) {
    const wx = M[0] * x + M[3] * y + M[6] * z, wy = M[1] * x + M[4] * y + M[7] * z, wz = M[2] * x + M[5] * y + M[8] * z;
    r[0] = Math.acos(borne(wy, -1, 1)); r[1] = Math.atan2(wx, wz); r[2] = 0;
  }
  // Pousse dans `sortie` les flammes des voitures en feu à l'instant t. voitures : celles de la course (état e.feu,
  // e.v) ; poses : position et attitude de chacune { x, y, z, cap, tangage, roulis } ; exclure : voiture à ne pas dessiner.
  // Rend le nombre d'objets poussés.
  function dessiner(F, sortie, voitures, poses, t, exclure = -1) {
    const E = B.echappement;
    if (!F || !sortie || !voitures || !poses || !E) { if (F) F.dessines = 0; return 0; }
    let total = 0;
    for (let k = 0, n = Math.min(F.n, voitures.length, poses.length); k < n; k++) {
      if (k === exclure || F.sans[k]) continue;
      const v = voitures[k], e = v && v.etat, feu = e ? e.feu : 0, p = poses[k];
      if (!(feu > 0) || !p) continue;
      E.attitudeDans(p.cap || 0, p.tangage || 0, p.roulis || 0, M);
      // lancée, la flamme se couche et s'allonge un peu ; le vent la déchire plus qu'il ne l'étire (relecture des
      // images du 28/11 : à 270 km/h, une seule masse lisse se lisait comme une tuyère)
      const vit = Math.abs(e.v) || 0, couche = Math.atan2(vit, 6), allonge = 1 + Math.min(.2, vit / 160), vent = Math.min(1, vit / 30);
      const lieux = foyers(v), paliers = feu * LANGUES;
      for (let i = 0; i < LANGUES; i++) {
        const g = borne(paliers - i + (i === 0 ? 1 : 0), 0, 1);   // la langue i naît quand le feu passe i / 6
        if (g <= 0) break;
        const ph = i * 1.7 + k * .61;
        // vacillement : deux battements, fonction du seul temps
        const sc = 1 + .18 * Math.sin(t * (11 + 3 * i) + ph) + .12 * Math.sin(t * (23 + 5 * i) + 2.4 * ph);
        const h = borne((sc - .72) / .56, 0, 1);
        const L = (.3 + 1.05 * feu) * (.7 + .15 * (i % 3)) * sc * allonge * (.35 + .65 * g);
        const D = (.16 + .36 * feu) * (1.12 - .12 * sc) * (.5 + .5 * g);
        // direction de la langue dans la caisse : vers le haut à l'arrêt, couchée vers l'arrière par la vitesse, en
        // éventail (chaque langue se relève un peu plus que la précédente) ; elle ondule d'avant en arrière et de côté
        const a = couche - (.1 + .11 * (i % 3)) * vent + .18 * Math.sin(t * 9.1 + 2 * ph);
        const cote = (.24 + .12 * vent) * Math.sin(t * 7.3 + ph) + .1 * Math.sin(t * 13 + ph);
        let dx = -Math.sin(a), dy = Math.cos(a), dz = cote;
        const nd = Math.hypot(dx, dy, dz); dx /= nd; dy /= nd; dz /= nd;
        const base = k * OBJETS_PAR_VOITURE + 2 * i, b = lieux[i % lieux.length];
        // enveloppe : la base un peu dans le moteur, la pointe vers le ciel ou l'arrière
        const ol = F.objets[base + 1];
        ol.s[0] = ol.s[2] = D; ol.s[1] = L;
        caisse(ol.p, p, b[0] + dx * L * .4, b[1] + dy * L * .4, b[2] + dz * L * .4);
        axeY(ol.r, dx, dy, dz);
        // le matériau feu tire sa couleur de sa chaleur ; la teinte ne sert qu'aux moteurs qui ne l'ont pas
        ol.color[0] = 1; ol.color[1] = .05 + .08 * h; ol.color[2] = .006 + .01 * h;
        ol.alpha = .62 * (.4 + .6 * g); ol.emissive = .95 + .65 * h;
        sortie.push(ol); total++;
        // cœur : plus court, plus mince, plus chaud ; la passe des effets mêle les deux
        const oc = F.objets[base], Lc = .58 * L, Dc = .52 * D;
        oc.s[0] = oc.s[2] = Dc; oc.s[1] = Lc;
        caisse(oc.p, p, b[0] + dx * Lc * .4, b[1] + dy * Lc * .4, b[2] + dz * Lc * .4);
        oc.r[0] = ol.r[0]; oc.r[1] = ol.r[1]; oc.r[2] = 0;
        oc.color[0] = 1; oc.color[1] = .45 + .2 * h; oc.color[2] = .1 + .08 * h;
        oc.alpha = .8 * g; oc.emissive = 1.7 + .9 * h;
        sortie.push(oc); total++;
      }
      // Braises, passé un tiers du feu : chacune naît sur un foyer, monte et file vers l'arrière avec le vent de la
      // course, puis s'éteint ; chacune son cycle, fonction du seul temps.
      const nb = feu > 1 / 3 ? Math.min(BRAISES, Math.ceil((feu - 1 / 3) * 1.5 * BRAISES)) : 0;
      const recul = .9 + .075 * vit;
      for (let j = 0; j < nb; j++) {
        const o = F.objets[k * OBJETS_PAR_VOITURE + 2 * LANGUES + j], b = lieux[(2 * j + 1) % lieux.length];
        const cycle = .62 + .17 * (j % 3), f = (t / cycle + j * .37 + k * .23) % 1;
        const ecart = .5 * Math.sin(j * 2.1 + k * 1.3 + Math.floor(t / cycle + j * .37 + k * .23) * 2.4);
        const montee = 2.4 - .7 * f;   // elles ralentissent en montant
        caisse(o.p, p, b[0] - recul * f, b[1] + .12 + (2.4 - .35 * f) * f, b[2] + ecart * f);
        // direction de la course (dérivée de la position), dans le monde
        const dx = -recul, dy = montee, dz = ecart;
        const wx = M[0] * dx + M[3] * dy + M[6] * dz, wy = M[1] * dx + M[4] * dy + M[7] * dz, wz = M[2] * dx + M[5] * dy + M[8] * dz;
        const n = Math.hypot(wx, wy, wz) || 1;
        o.r[0] = Math.acos(borne(wy / n, -1, 1)); o.r[1] = Math.atan2(wx, wz); o.r[2] = 0;
        o.s[0] = o.s[2] = .018 + .012 * feu; o.s[1] = .07 + .05 * feu + .0025 * vit;
        o.alpha = .9 * (1 - f) * (.5 + .5 * feu); o.emissive = 1.8 + 1.6 * (1 - f);
        sortie.push(o); total++;
      }
    }
    F.dessines = total;
    return total;
  }

  // Lampes des voitures en feu, poussées dans `sortie` (format des lumières de FERRO : p, color, power, range).
  // Une par voiture en feu, au-dessus du premier foyer, qui vacille avec les flammes. Rend le nombre poussé.
  function lumieres(F, voitures, poses, t, sortie) {
    const E = B.echappement;
    if (!F || !sortie || !voitures || !poses || !E) return 0;
    let n = 0;
    for (let k = 0, m = Math.min(F.n, voitures.length, poses.length); k < m; k++) {
      const v = voitures[k], e = v && v.etat, feu = e ? e.feu : 0, p = poses[k];
      if (F.sans[k] || !(feu > 0) || !p) continue;
      E.attitudeDans(p.cap || 0, p.tangage || 0, p.roulis || 0, M);
      // au cœur des flammes : au-dessus du moteur à l'arrêt, derrière lui quand la vitesse les couche
      const b = foyers(v)[0], L = F.lampes[k], a = Math.atan2(Math.abs(e.v) || 0, 6), d = .5 + .6 * Math.min(1, feu);
      caisse(L.p, p, b[0] - Math.sin(a) * d, b[1] + .25 + Math.cos(a) * d, b[2]);
      const vacille = .84 + .1 * Math.sin(t * 17 + k * 1.9) + .06 * Math.sin(t * 31 + k);
      L.power = LAMPE.puissance * (LAMPE.naissance + (1 - LAMPE.naissance) * Math.min(1, feu)) * vacille;
      sortie.push(L); n++;
    }
    return n;
  }

  // ------------------------------------------------------------------ explosion
  // Un brasier qui perd la voiture la fait sauter : l'explosion de FERRO (src/ferro/effects.js, celle d'EMPRISE).
  // Seule partie du feu qui alloue : FEffects.build rend des objets neufs à chaque image, le temps de l'explosion
  // (2,4 s), pour un événement rare.
  const EXPLOSION = Object.freeze({ vie: 2.4, rayon: 4.2, hauteur: .8, max: 4 });
  // Anneau de l'onde de choc (liste F1 de David, 29/11 : « anneau de l'onde de choc des explosions ») : un anneau
  // net qui se dilate au sol, et un second dans l'air autour de la boule de feu, face à l'œil, tous deux avec fondu.
  // Objets du moteur (forme « ring » à innerRatio, matière d'anneau), aucun solide PhysX ajouté, rien n'est alloué
  // par image : deux objets par explosion, préparés dans creer. Chaque anneau est une fonction pure de l'âge, du
  // rayon et de la graine de l'explosion : à pas et graine égaux, la même séquence.
  const ANNEAU = Object.freeze({ vieSol: .95, vieAir: .6, oteSol: .6, oteAir: .42, etireSol: 3, etireAir: 2 });
  function anneau() {
    return { shape: 'ring', p: [0, 0, 0], s: [1, .3, 1], r: [0, 0, 0], fx: true, alpha: 0, color: [1, 1, 1], emissive: 0, innerRatio: .9 };
  }
  // Pousse dans `sortie` les anneaux des explosions de `L` (âge déjà mis à jour par etatExplosions) : l'anneau du
  // sol, aplati au-dessus de la piste (e.sol), et l'anneau de l'air face à `oeil`. Rend le nombre poussé.
  function pousserAnneaux(F, sortie, L, oeil) {
    if (!F || !F.anneaux || !L) return 0;
    const vue = Array.isArray(oeil) && oeil.every(Number.isFinite);
    let n = 0;
    for (let k = 0; k < L.length; k++) {
      const e = L[k], age = e.age;
      if (!(age >= 0)) continue;
      const j = ((Math.imul(e.seed + 1, 2654435761) >>> 0) % 997) / 997;
      const o = F.anneaux[2 * k], duree = ANNEAU.vieSol * (.9 + .2 * j), u = age / duree;
      if (u < 1) {
        const R = e.radius * (.25 + ANNEAU.etireSol * (1 - Math.exp(-age * 3.4))) * (.92 + .16 * j);
        o.p[0] = e.x; o.p[1] = e.sol + .05; o.p[2] = e.z;
        o.s[0] = o.s[2] = 2 * R; o.s[1] = .3;
        o.r[0] = o.r[1] = o.r[2] = 0;
        o.innerRatio = .8 + .16 * u;
        o.color[0] = .72; o.color[1] = .63; o.color[2] = .5;
        o.emissive = .22;
        o.alpha = ANNEAU.oteSol * Math.min(1, age / .06) * Math.pow(1 - u, 1.4);
        if (o.alpha > .004) { sortie.push(o); n++; }
      } else o.alpha = 0;
      const a = F.anneaux[2 * k + 1], j2 = (j * 7.31) % 1;
      const dureeA = ANNEAU.vieAir * (.9 + .2 * j2), ua = age / dureeA;
      if (ua < 1 && vue) {
        const R = e.radius * (.2 + ANNEAU.etireAir * Math.pow(ua, .75)) * (.92 + .16 * j2);
        a.p[0] = e.x; a.p[1] = e.y; a.p[2] = e.z;
        a.s[0] = a.s[2] = 2 * R; a.s[1] = .22;
        const dx = oeil[0] - e.x, dy = oeil[1] - e.y, dz = oeil[2] - e.z, nd = Math.hypot(dx, dy, dz) || 1;
        a.r[0] = Math.acos(Math.max(-1, Math.min(1, dy / nd))); a.r[1] = Math.atan2(dx, dz); a.r[2] = 0;
        a.innerRatio = .86 + .1 * ua;
        a.color[0] = 1; a.color[1] = .74; a.color[2] = .44;
        a.emissive = .85;
        a.alpha = ANNEAU.oteAir * Math.min(1, age / .05) * Math.pow(1 - ua, 1.5);
        if (a.alpha > .004) { sortie.push(a); n++; }
      } else a.alpha = 0;
    }
    return n;
  }
  // (x, y, z) : la voiture ; t : horloge du dessin (celle des flammes) ; graine : le tirage de ses gerbes ; rayon (m) :
  // celui d'une voiture qui saute par défaut, plus petit pour le retour de flamme sur un pilote qui sort
  // (src/equipe-stands.js)
  function exploser(F, x, y, z, t, graine, rayon = EXPLOSION.rayon) {
    if (!F || ![x, y, z, t].every(Number.isFinite)) return null;
    const L = F.explosions;
    if (L.length >= EXPLOSION.max) L.shift();
    const r = Number.isFinite(rayon) && rayon > 0 ? rayon : EXPLOSION.rayon;
    // sol : la hauteur de la voiture au saut, sous la boule de feu ; l'anneau du sol s'aplatit à cette hauteur
    const e = { x, y: y + EXPLOSION.hauteur, sol: y, z, t0: t, age: 0, life: EXPLOSION.vie, radius: r, seed: graine | 0, id: graine | 0 };
    L.push(e);
    return e;
  }
  // âges à l'instant t, explosions finies retirées ; rend l'état que lit FEffects, ou null s'il n'y a rien
  function etatExplosions(F, t, oeil) {
    if (!F || !F.explosions.length) return null;
    const L = F.explosions;
    for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.age = t - e.t0; if (!(e.age < e.life)) L.splice(i, 1); }
    if (!L.length) return null;
    const S = F.etatFx;
    S.explosions = L; S.time = t;
    if (oeil) { S.player.x = oeil[0]; S.player.y = oeil[1] - 1.62; S.player.z = oeil[2]; }
    return S;
  }
  // Pousse dans `sortie` les objets des explosions vues de `oeil` : les anneaux de l'onde de choc, puis ceux de
  // FERRO. qualite : 'low' | 'medium' | 'high'. Les anneaux tiennent sans FERRO : ils n'en dépendent pas.
  function dessinerExplosions(F, sortie, t, oeil, qualite) {
    if (!F || !sortie) return 0;
    const S = etatExplosions(F, t, oeil);
    if (!S) return 0;
    let total = pousserAnneaux(F, sortie, S.explosions, oeil);
    const FX = globalThis.FEffects;
    if (FX) {
      const objets = FX.build(S, null, { pos: oeil }, { quality: qualite || 'medium' });
      for (let i = 0; i < objets.length; i++) sortie.push(objets[i]);
      total += objets.length;
    }
    return total;
  }
  // éclair blanc de l'écran (0 à 0,85), à mêler à celui des chocs
  function eclair(F, t, oeil) {
    const FX = globalThis.FEffects, S = etatExplosions(F, t, oeil);
    return S && FX ? FX.flash(S, { pos: oeil }) : 0;
  }
  // lampes des explosions, poussées dans `sortie` ; rend le nombre poussé
  function lumieresExplosions(F, t, oeil, sortie) {
    const FX = globalThis.FEffects, S = etatExplosions(F, t, oeil);
    if (!S || !FX || !sortie) return 0;
    const l = FX.lights(S);
    for (let i = 0; i < l.length; i++) sortie.push(l[i]);
    return l.length;
  }

  B.feuMoteur = { PARAMS, chauffer, eteindre, enflammer, bruler, reparer, renaitre, puissance, sante, jauge, fumee, noire, foyers, creer, dessiner, lumieres, exploser, dessinerExplosions,
    eclair, lumieresExplosions, pousserAnneaux, FOYERS_MONOPLACE, LANGUES, BRAISES, OBJETS_PAR_VOITURE, LAMPE, EXPLOSION, ANNEAU };
})(globalThis.BITUME = globalThis.BITUME || {});
