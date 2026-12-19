/* BITUME — poste de pilotage de la vue cockpit.
   Assemble les pièces de src/poste/ (coque, cadrans, volant, gants, rétroviseurs, suspension, pneus, gouttes) dans la
   caméra relevée sur la maquette FerroView 05-pause : œil à 1,96 m derrière l'essieu avant et à 0,779 m du sol, champ
   vertical de 39,4°. Le poste remplace la caisse de la voiture suivie, en vue cockpit seulement ; vue de dehors et
   véhicules importés gardent leurs propres modèles. Une pièce absente est simplement omise ; sans coque ni volant, le
   poste reste inactif et l'habitacle de voiture.js prend le relais. */
(function (B) {
  'use strict';
  const C = B.carene, P = B.poste || (B.poste = {});
  const OEIL = [-.61, .779, 0], INCLINAISON = .02245, AXE_IMAGE = 840 - 836, FOCALE = 1314, HAUTEUR = 941;
  const CHAMP = 2 * Math.atan(HAUTEUR / 2 / FOCALE), LACET = -Math.atan(AXE_IMAGE / FOCALE);
  // Le réglage du champ (58° par défaut) reste proportionnel : 58 donne exactement le cadre de la maquette.
  const RAPPORT_CHAMP = Math.tan(CHAMP / 2) / Math.tan(58 * Math.PI / 360);
  const VOLANT = { centre: [.308, .513, 0], axe: [-.9605, .2783, 0], course: 1.6 };
  const ESSIEU = { x: 1.35, y: .29, z: .85, empattement: 2.70 };
  const NOMS = ['coque', 'cuve', 'cadrans', 'volant', 'gants', 'retroviseurs', 'suspension', 'pneus'];

  // ---- matrices 3×3 à plat, en colonnes (mêmes conventions que voiture.js)
  const unite = () => Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1);
  function autour(m, n, a) {
    const c = Math.cos(a), s = Math.sin(a), d = 1 - c, x = n[0], y = n[1], z = n[2];
    m[0] = c + x * x * d; m[1] = y * x * d + z * s; m[2] = z * x * d - y * s;
    m[3] = x * y * d - z * s; m[4] = c + y * y * d; m[5] = z * y * d + x * s;
    m[6] = x * z * d + y * s; m[7] = y * z * d - x * s; m[8] = c + z * z * d;
    return m;
  }
  function produit(o, a, b) {
    for (let c = 0; c < 9; c += 3) {
      const x = b[c], y = b[c + 1], z = b[c + 2];
      o[c] = a[0] * x + a[3] * y + a[6] * z; o[c + 1] = a[1] * x + a[4] * y + a[7] * z; o[c + 2] = a[2] * x + a[5] * y + a[8] * z;
    }
    return o;
  }
  function angles(r, m) {
    const s = Math.max(-1, Math.min(1, m[2]));
    r[1] = -Math.asin(s);
    if (Math.abs(s) > 1 - 1e-12) { r[0] = Math.atan2(-s * m[3], m[4]); r[2] = 0; }
    else { r[0] = Math.atan2(m[5], m[8]); r[2] = Math.atan2(m[1], m[0]); }
    return r;
  }

  // ---- formes partagées par toutes les voitures, enregistrées une fois au chargement
  const PIECES = [], POIGNETS = new Map();
  let gouttes = null;
  const couleurLivree = p => {
    if (p.livree) return p.livree;
    const [r, v, b] = p.couleur;
    if (!(p.mat >= 16 && p.mat < 18)) return null;
    return r > .3 && v < .12 && b < .12 ? 'couleur' : r > .5 && v > .5 && b > .4 ? 'seconde' : null;
  };
  function enregistrer(p) {
    const n = C.normaliser(p.tri), nom = 'bitume-' + p.nom, R = globalThis.window && globalThis.window.FRender;
    if (R && R.forme) R.forme(nom, n.triangles);
    return { nom, centre: n.centre, taille: n.taille, mat: p.mat, couleur: p.couleur, emissif: p.emissif, livree: couleurLivree(p), dedans: p.dedans, groupe: p.groupe || 'caisse', triangles: p.tri.length };
  }
  // Les agents livrent une pièce par détail ; à l'affichage, tout ce qui partage groupe, matière et couleur ne fait
  // qu'un objet (une cinquantaine au lieu de plusieurs centaines par image).
  // Valeurs lues à l'écran, zone par zone, sur la maquette 05-pause : ses noirs restent chauds et lisibles (30, 24, 18), son
  // aluminium est un gris moyen. Facteurs par pièce : métal, cuir et tissu clairs, plancher des noirs.
  const BANDE_SECHE = 1.94, BANDE_MOUILLEE = 1.62;
  const REGLAGES = {
    coque: { metal: .71, noir: [.041, .032, .027] }, cuve: { metal: .5, noir: [.114, .087, .069] }, cadrans: { metal: 1.3, noir: [.245, .213, .182] },
    // Le satin des branches reste plus sombre que le bord poli, même en lumière diffuse.
    volant: { metal: .64, noir: [.12, .09, .07] }, gants: { metal: 1, clair: [1.94, 1.53, 1.32], noir: [.020, .016, .013] },
    retroviseurs: { metal: .62 }, suspension: { metal: .45 }, pneus: { metal: .22 }
  };
  const ABSENTES = /amortisseur|combine|ressort|disque|etrier|vis-bol|grains-usure/;   // cachées par le capot ou dans l'ombre de la jante sur la maquette
  function regrouper(nom, pieces) {
    const lots = new Map();
    for (let p of pieces) {
      if (!p.tri.length || ABSENTES.test(p.nom) || (nom === 'suspension' && /roulement/.test(p.nom))) continue;
      if (nom === 'gants' && p.poignet) POIGNETS.set(p.groupe, p.poignet);
      // La coque et le pied suivent la livrée. Seul le jonc du miroir est chromé.
      const r = REGLAGES[nom], metal = p.mat >= 1 && p.mat < 2, noir = p.couleur[0] < .05, gomme = nom === 'pneus' && p.mat === 7.25;
      // Acier laqué noir des bras : le métal brossé renvoyait tout le ciel et les sortait gris clair.
      const laque = metal && (nom === 'pneus' || nom === 'suspension' && p.couleur[0] < .12);
      const bras = nom === 'suspension' && (laque || p.mat === 17.125);
      // Conserver les trois degrés de patine du volant. Un même plancher de noir
      // sur les trois peaux effacerait la trace des mains au sommet de la jante.
      const bandage = nom === 'volant' && p.mat === 28;
      const instrument = nom === 'cadrans';
      const lunette = instrument && p.nom.endsWith('-lunette');
      const vis = instrument && p.nom.endsWith('-tete');
      const cadran = instrument && /^(tours|eau|huile)-fond$/.test(p.nom);
      // La tôle grenée, ses cuvettes et le rehaut étaient ramenés au même
      // noir. La couronne du compte-tours est polie, les satellites sont brunis.
      const tablier = instrument && p.nom.startsWith('planche-grain');
      const couleur = p.couleur.map((v, k) => {
        if (bandage) return v * [2.25, 2.02, 1.86][k];
        if (nom === 'volant' && p.mat === 1.25) return v * 1.24;
        if (lunette) return v * (p.nom === 'tours-lunette' ? 2.15 : .96);
        if (instrument && noir && !cadran) return tablier ? [.34, .27, .21][k] : [.078, .060, .046][k];
        if (laque) return [.037, .033, .030][k];
        if (nom === 'cuve' && p.nom === 'cuve-nervures') return v * 1.82;
        if (bras) return v * 2.4;
        // La gomme 7.25 reçoit déjà le ciel sur les épaules et le film d'eau.
        if (gomme) return v * 3.35;
        // Le sommet reste anthracite sous le soleil direct dans les clairières.
        if (nom === 'pneus' && p.mat === 7 && p.nom.endsWith('-bande-contact')) return v * BANDE_SECHE;
        if (noir && r.noir) return Math.max(v, r.noir[k]);
        return v * (metal ? r.metal : r.clair ? r.clair[k] : 1);
      });
      const cuir = (nom === 'gants' || nom === 'volant') && (p.mat === 28.125 || p.mat === 28);
      const poli = lunette || nom === 'volant' && p.mat === 1.25 ||
        nom === 'retroviseurs' && /-(jonc|collier)-/.test(p.nom);
      const moyeu = nom === 'volant' && /-bouchon$/.test(p.nom);
      const brosse = vis || nom === 'volant' && metal || nom === 'coque' && /rivets|vis-creuses/.test(p.nom);
      // Mat diffus à l'abri des glaces. La recette 7 ajouterait sur l'encre
      // les gouttes et la bande brillante réservées à la gomme des pneus.
      const matInstrument = instrument && !tablier && (p.mat === 7 || p.mat === 7.375);
      const retour = p.nom === 'coque-retour-laque';
      const mat = retour ? 17.25 : cadran ? 18.0625 : matInstrument ? 18 : moyeu ? 1.4375 : bras || poli ? 17.375 : brosse ? 1.375 : cuir ? 28.25 : laque ? 17 : p.mat === 28.125 ? 28 :
        nom === 'cuve' && p.mat === 16 ? 18.125 : p.mat === 16 && nom !== 'cadrans' ? 17.125 : p.mat;
      // Ivoire et aiguilles se lisent à l'ombre du volant, comme sur la maquette.
      const emissif = p.emissif || (nom === 'cadrans' && /graduations|chiffres|zone-rouge|aiguille$/.test(p.nom) ? .44 : 0);
      // Les bandes ivoire ont quatre degrés de patine. La luminance de
      // chacune module la seconde teinte du pilote, y compris au braquage.
      const bande = nom === 'coque' && /^coque-(bande|patine)-/.test(p.nom);
      // Chaque cadran garde son propre centre de réflexion.
      const cle = [p.groupe || 'caisse', cadran ? p.nom : '', mat, couleur.map(v => v.toFixed(3)), emissif].join('|');
      let l = lots.get(cle);
      if (!l) lots.set(cle, l = { nom: 'poste-' + nom + '-' + lots.size, mat, couleur, emissif, livree: bande ? 'seconde' : p.livree, dedans: nom === 'cuve' && p.mat !== 16, groupe: p.groupe || 'caisse', tri: [] });
      for (const t of p.tri) l.tri.push(t);
    }
    return [...lots.values()];
  }
  const brutes = [];
  for (const nom of NOMS) if (P[nom]) for (const p of regrouper(nom, P[nom].creer({}))) {
    p.piece = enregistrer(p);
    brutes.push(p);
    PIECES.push(p.piece);
  }
  const actif = !!(P.coque && P.volant);
  // Sculptures des pneus avant selon la monte (maquette 05 : pneus pluie striés). La carcasse lisse reste la même ; les rainures sont
  // des bandes noires mates posées à un millimètre de la bande de roulement, dans un groupe qui tourne avec sa roue et ne se montre
  // qu'avec sa monte. Repère de la roue : axe de rotation z, rayon .29 au milieu de la bande.
  function sculptures(type) {
    const tri = [], rayon = z => .29 - .0018 * (z / .1) ** 2 + .0011, sur = (a, z) => [rayon(z) * Math.cos(a), rayon(z) * Math.sin(a), z];
    const trait = (a0, z0, a1, z1, w) => { const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / .07));
      for (let i = 0; i < n; i++) { const ua = a0 + (a1 - a0) * i / n, ub = a0 + (a1 - a0) * (i + 1) / n, za = z0 + (z1 - z0) * i / n, zb = z0 + (z1 - z0) * (i + 1) / n, p = sur(ua, za), q = sur(ub, zb), am = (ua + ub) / 2, N = [Math.cos(am), Math.sin(am), 0];
        const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], s = [N[1] * d[2] - N[2] * d[1], N[2] * d[0] - N[0] * d[2], N[0] * d[1] - N[1] * d[0]], l = Math.hypot(...s) || 1, e = s.map(v => v / l * w / 2);
        const A = p.map((v, k) => v - e[k]), Bq = p.map((v, k) => v + e[k]), Cq = q.map((v, k) => v + e[k]), D = q.map((v, k) => v - e[k]); tri.push([A, Bq, Cq, N, N, N], [A, Cq, D, N, N, N], [A, Cq, Bq, N, N, N], [A, D, Cq, N, N, N]); } };
    const tour = (z, w) => trait(0, z, 2 * Math.PI, z, w);
    if (type === 'pluie') { for (let k = 0; k < 26; k++) { const a = k * 2 * Math.PI / 26; for (const c of [-1, 1]) trait(a, c * .016, a - .30, c * .124, .011); } tour(-.044, .006); tour(.044, .006); tour(0, .005); }
    else if (type === 'inter') { for (const z of [-.092, -.046, 0, .046, .092]) tour(z, .007); for (let k = 0; k < 40; k++) { const a = k * 2 * Math.PI / 40; for (const z of [-.084, -.038, .008, .054]) trait(a, z, a + .05, z + .030, .004); } }
    else { for (const z of [-.104, -.052, 0, .052, .104]) tour(z, .010); for (let k = 0; k < 44; k++) { const a = k * 2 * Math.PI / 44; trait(a, -.126, a, .126, .010); } }
    return tri;
  }
  if (actif && P.pneus) for (const type of ['inter', 'pluie', 'neige']) { const tri = sculptures(type); for (const cote of ['g', 'd']) PIECES.push(enregistrer({ nom: 'poste-sculpture-' + type + '-' + cote, tri, mat: 7, couleur: [.004, .004, .004], groupe: 'roue-' + type + '-' + cote })); }
  // Perles et coulures attachées aux surfaces exposées : même groupe que leur support, donc même mouvement.
  if (actif && P.gouttes) {
    // Les têtes de vis et les parties internes des jantes sont déjà
    // réfléchissantes. Réserver les perles à la carrosserie et à la gomme.
    const exposees = brutes.filter(p => !/^glace/.test(p.groupe) && p.mat !== 17.25 &&
      (/^poste-(coque|retroviseurs)/.test(p.nom) && p.mat >= 16 || /^poste-pneus/.test(p.nom) && (p.mat === 7 || p.mat === 7.25)));
    gouttes = P.gouttes.creer({ surfaces: exposees, graine: 5, oeil: OEIL, echelle: 1.52, densite: 23600, budget: 54000, visibles: true, niveau: 12 }).filter(p => p.tri.length).map((p, i) => {
      const nom = 'poste-perles-' + i;
      if (p.support === undefined) return enregistrer({ ...p, nom, couleur: [1, .90, .78], emissif: .52 });
      // L'eau laisse voir la laque ou la gomme sous la lentille. Garder la référence
      // de la pièce pour retrouver sa patine et sa livrée à la création de la voiture.
      const piece = enregistrer({ ...p, nom, mat: 19.375 });
      piece.support = exposees[p.support].piece;
      return piece;
    });
  }

  // ---- glaces : gabarit lu par voiture.js (glacesCockpit), avec une optique réglée pour la route derrière
  const GLACES = P.retroviseurs && P.retroviseurs.glaces ? ['g', 'd'].map((c, i) => {
    const k = i ? 1 : -1, coins = P.retroviseurs.glaces[c].coins.map(q => Array.from(q));
    const milieu = [0, 1, 2].map(j => coins.reduce((s, q) => s + q[j], 0) / 4);
    const moins = (a, b) => a.map((v, j) => v - b[j]), norme = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const w = norme(moins(coins[1], coins[0])), u = norme(moins(coins[0], coins[3]));
    let n = norme([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    if (n[0] > 0) n = n.map(v => -v);
    // Deux champs de 26° décalés de 6° se recouvrent sur 14° à l'arrière.
    // La roue reste en bord de glace. Le point de fuite reste dans le verre.
    const vue = norme(moins(milieu, OEIL)), renvoi = norme([-1, -.022, k * Math.tan(6 * Math.PI / 180)]);
    return { k, coins: coins.map(q => q.map((v, j) => v + n[j] * .0015)), c: milieu, n, w, garantie: true, optique: norme(moins(renvoi, vue)) };
  }) : null;

  // Même conversion sRVB que la coque extérieure de voiture.js. Normaliser après
  // la conversion préserve le pigment des tons sombres et le gain propre à chaque pièce.
  const lineaire = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const peindre = (c, p) => {
    const m = Math.max(...c) || 1;
    const gain = p.mat === 17.25 ? .46 : p.livree === 'seconde' && p.nom.startsWith('bitume-poste-coque-') ? .91 * p.couleur[0] / .42 : .76;
    const echelle = gain * m / lineaire(m);
    return c.map(v => echelle * lineaire(v));
  };
  const pivots = P.cadrans && P.cadrans.pivots || {};
  // Prise de chaque main : les doigts suivent la jante jusqu'en butée.
  const PRISES = new Map();
  for (const p of brutes) if (p.groupe && p.groupe.startsWith('main-')) {
    let q = PRISES.get(p.groupe); if (!q) PRISES.set(p.groupe, q = [0, 0, 0, 0]);
    for (const t of p.tri) for (let i = 0; i < 3; i++) if (t[i][0] > .30) { for (let k = 0; k < 3; k++) q[k] += t[i][k]; q[3]++; }
  }
  for (const q of PRISES.values()) if (q[3]) for (let k = 0; k < 3; k++) q[k] /= q[3];
  function creer(livree, modele) {
    const groupes = new Map(), groupe = nom => {
      let g = groupes.get(nom);
      if (!g) groupes.set(nom, g = { nom, m: unite(), pivot: [0, 0, 0], place: [0, 0, 0], r: [0, 0, 0], produit: unite(), visible: true });
      return g;
    };
    const liv = livree || {};
    const teinte = p => p.livree && liv[p.livree] ? peindre(liv[p.livree], p) : p.couleur;
    const objets = liste => liste.map(p => ({ o: p.centre, g: groupe(p.groupe), objet: {
      shape: p.nom, p: [0, 0, 0], s: p.taille, r: groupe(p.groupe).r, mat: p.mat, surface: 'object', emissive: p.emissif, outdoor: p.dedans ? false : undefined,
      color: p.support ? teinte(p.support).map(v => .006 + .92 * v) : teinte(p) } }));
    // Avec le modèle complet, les deux pneus, les jantes et les bras de
    // suspension sont posés une seule fois par voiture.js. Les perles
    // restent liées à la phase initiale et au gabarit de chaque roue.
    const roues = B.voiture?.ROUES;
    const train = modele?.robe && roues && [0, 1].map(i => modele.corps.find(p => p.roue === i && p.usureRoue === 1));
    const commun = train && train.every(Boolean);
    const pieces = commun ? PIECES.filter(p => !p.groupe.startsWith('roue-') && !p.nom.startsWith('bitume-poste-suspension-')) : PIECES;
    const H = { pieces: objets(pieces), perles: gouttes ? objets(gouttes) : [], groupes, liste: null, train: !!commun };
    if (commun) for (const e of H.perles) {
      if (!e.g.nom.startsWith('roue-')) continue;
      const i = GAUCHE.test(e.g.nom) ? 0 : 1, w = roues[i];
      e.g.roue = w; e.g.phase = train[i].tourne;
      const echelle = [w.r / ESSIEU.y, w.r / ESSIEU.y, w.l / .28];
      e.o = e.o.map((v, k) => v * echelle[k]);
      e.objet.s = e.objet.s.map((v, k) => v * echelle[k]);
    }
    // Même origine, maillage et état d'eau que sur le modèle vu de dehors.
    // Les objets de pose, eux, restent privés à cette caméra.
    H.vitrage = [];
    if (modele?.robe) for (const piece of modele.corps) {
      if (piece.shape !== 'bitume-robe-bulle' && piece.shape !== 'bitume-robe-jonc-bulle') continue;
      const g = groupe('caisse');
      H.vitrage.push({ o: piece.o, g, objet: { shape: piece.shape, p: [0,0,0], r: g.r, s: piece.s,
        mat: piece.mat, color: piece.color, surface: 'object', fx: piece.fx, alpha: piece.alpha,
        surfaceVerre: piece.surfaceVerre } });
    }
    // Isoler le sommet des deux pneus une fois, sans toucher aux sculptures rapportées.
    H.bandes = [];
    for (const { objet } of H.pieces) {
      if (objet.mat !== 7 || !objet.shape.startsWith('bitume-poste-pneus-')) continue;
      // La teinte sèche appartient au maillage partagé. Chaque poste garde
      // son propre tampon de couleur pour la pluie, y compris en écran partagé.
      H.bandes.push({ objet, sec: objet.color });
      objet.color = objet.color.slice();
    }
    H.liste = [...groupes.values()];
    return H;
  }
  const GAUCHE = /-g$/, n = new Float64Array(3);
  function braquage(d, iRoue) {
    if (Math.abs(d) < 1e-5) return d;
    const R = ESSIEU.empattement / Math.tan(Math.abs(d)), i = Math.atan(ESSIEU.empattement / (R - ESSIEU.z)), e = Math.atan(ESSIEU.empattement / (R + ESSIEU.z));
    return d > 0 ? (iRoue ? i : e) : (iRoue ? -e : -i);
  }
  const lisse = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
  const T1 = unite(), T2 = unite(), Z = [0, 0, 1], Y = [0, 1, 0];
  // Bras du pilote en vue pilote : un bras et un avant-bras par côté, posés de l'épaule au poignet à chaque image (deux os, coude
  // vers le bas et l'extérieur). Tubes le long de x, dans le repère de leur groupe ; l'épaule est hors champ, sous l'œil.
  const BRAS = { haut: .40, avant: .365, epaule: [-.445, .49, .24] };
  // La toile s'arrondit sur l'avant-bras puis se resserre sous le revers.
  // La couture et les bandes partagent le même maillage que les plis.
  function manche(profil, avant, cote) {
    const lots = new Map(), lignes = [], pas = avant ? 32 : 20;
    const piqure = .5 * Math.PI, angles = Array.from({ length: pas }, (_, i) => i * 2 * Math.PI / pas);
    if (avant) for (const d of [-.085, -.062, -.038, -.012, .012, .038, .062, .085]) angles.push(piqure + d);
    angles.sort((a, b) => a - b);
    const cotes = angles.length;
    for (let k = 1; k < profil.length; k++) {
      const [x0, r0, teinte] = profil[k - 1], [x1, r1] = profil[k];
      const n = Math.max(1, Math.ceil((x1 - x0) / (!avant ? .018 : x1 > .210 ? .0031 : .0065)));
      for (let i = 0; i < n; i++) lignes.push([x0 + (x1 - x0) * i / n, r0 + (r1 - r0) * i / n, teinte]);
    }
    lignes.push(profil.at(-1));
    const gauss = t => Math.exp(-t*t), signe = cote === 'g' ? 1 : -1;
    const plis = [[.058,.019,.016,.0042],[.102,-.017,.014,.0042],[.141,.028,.011,.0036],
      [.168,.021,.017,.0048],[.195,-.024,.011,.0039],[.222,-.013,.009,.0038],
      [.240,.021,.008,.0029],[.258,.014,.009,.0030],[.288,-.009,.008,.0032],
      [.309,-.005,.006,.0035],[.326,.004,.0046,.0021]];
    const anneaux = lignes.map(([x, r]) => angles.map(a => {
      const u = x / (avant ? BRAS.avant : BRAS.haut), t = lisse(u * 10) * (1 - lisse((u - .88) * 9));
      const angle = a + signe * (.34 - .65 * u + .08 * Math.sin(8 * u)), y = Math.cos(angle), z = Math.sin(angle);
      // Ventre du muscle sur le bord externe et aplatissement du côté du radius.
      const ventre = t * gauss((u - .34) / .32);
      let relief = ventre * (.0037 * signe * y + .0013 * Math.cos(angle * 3 - signe * 4 * u));
      if (avant && t > 0) {
        // Les crêtes courtes se croisent près du poignet. Chaque repli a une
        // lèvre et un creux décalés, sans alternance régulière d'anneaux.
        for (const [centre, pente, largeur, epaisseur] of plis) {
          const d = (x - centre - pente * signe * y - .003 * Math.sin(3 * a + centre * 29)) / largeur;
          relief += t * epaisseur * (.70 + .30 * Math.cos(a + centre * 58)) * (gauss(d + .55) - .70 * gauss((d - .55) * 1.4));
        }
        relief += t * (.0011 * Math.cos(5 * angle + 7 * u) + .0007 * Math.cos(9 * angle - 12 * u));
        relief += t * (.0011 * gauss((Math.abs(a - piqure) - .036) / .028) - .0006 * gauss((a - piqure) / .018));
      }
      return [x, (r * (1 + t * .043) + relief) * y, (r * (1 - t * .048) + relief) * z];
    }));
    const normales = anneaux.map((anneau, k) => anneau.map((p, i) => {
      if (k === 0 || k === anneaux.length - 1) return [k ? 1 : -1, 0, 0];
      const voisin = anneau[(i + 1) % cotes], oppose = anneau[(i + cotes - 1) % cotes];
      const dy = voisin[1] - oppose[1], dz = voisin[2] - oppose[2];
      const u = anneaux[k - 1][i], v = anneaux[k + 1][i], dx = v[0] - u[0];
      const n = [dy * (v[2] - u[2]) - dz * (v[1] - u[1]), dz * dx, -dy * dx];
      const l = Math.hypot(...n) || 1;
      return n.map(t => t / l);
    }));
    for (let k = 0; k < lignes.length - 1; k++) {
      const [x, , fond] = lignes[k];
      const p = anneaux[k], q = anneaux[k + 1], u = normales[k], v = normales[k + 1];
      for (let i = 0; i < cotes; i++) {
        const j = (i + 1) % cotes;
        const couture = avant && x > .03 && x < BRAS.avant - .022 && Math.abs(angles[i] - piqure) < .02 && Math.abs(angles[j] - piqure) < .02;
        // Les deux rangs de fil écru bordent la gorge, sans superposition
        // de triangles ni ligne peinte en coordonnées écran.
        const ecart = Math.abs((angles[i] + angles[j]) * .5 - piqure);
        const point = avant && ecart > .04 && ecart < .06 && x > .03 && x < BRAS.avant - .022 && k % 2 === 0;
        const teinte = couture ? 'couture' : point ? 'fil' : fond;
        let tri = lots.get(teinte);
        if (!tri) lots.set(teinte, tri = []);
        if (lignes[k][1] > 1e-5) tri.push([p[i], p[j], q[j], u[i], u[j], v[j]]);
        if (lignes[k + 1][1] > 1e-5) tri.push([p[i], q[j], q[i], u[i], v[j], v[i]]);
      }
    }
    return lots;
  }
  const calotte = (x, r, sens, teinte) => [0, .35, .65, .87, 1].map(u => [x + sens * r * .9 * u, r * Math.sqrt(Math.max(0, 1 - u * u)), teinte]);
  // Écru, passepoil rouge et surpiqûre en creux. La maille du sous-gant
  // reparaît sur les deux derniers centimètres, au fond de la manchette.
  const TEINTES_BRAS = { toile: [.70, .58, .48], bande: [.44, .050, .030], bord: [.55, .43, .35], couture: [.33, .24, .19], fil: [.81, .70, .57] };
  if (actif && P.gants) for (const cote of ['g', 'd']) {
    const poser = (nom, profil) => {
      for (const [teinte, tri] of manche(profil, nom === 'avant-bras', cote)) PIECES.push(enregistrer({
        nom: 'poste-' + nom + '-' + teinte + '-' + cote, tri, mat: teinte === 'bord' ? 29.125 : 29.25,
        couleur: TEINTES_BRAS[teinte], groupe: nom + '-' + cote }));
    };
    poser('bras', [...calotte(0, .066, -1, 'toile').reverse(), [.10, .068, 'toile'], [.26, .064, 'toile'], [.35, .059, 'toile'], [BRAS.haut, .057, 'toile'], ...calotte(BRAS.haut, .057, 1, 'toile').slice(1)]);
    const L = BRAS.avant;
    poser('avant-bras', [...calotte(0, .057, -1, 'toile').reverse(), [.054, .059, 'toile'], [.105, .055, 'toile'],
      [.16, .049, 'toile'], [.216, .043, 'toile'], [L - .111, .040, 'bande'], [L - .094, .039, 'toile'],
      [L - .084, .038, 'bande'], [L - .079, .0378, 'toile'], [L - .048, .0352, 'toile'],
      [L - .033, .033, 'toile'], [L - .025, .032, 'bord'], [L - .022, .0309, 'toile'],
      [L - .018, .0315, 'toile'], [L - .011, .0283, 'toile'], [L - .006, .026, 'bord'], [L, .0226, 'bord'],
      ...calotte(L, .0226, 1, 'bord').slice(1)]);
  }
  const versAxe = (m, u, appui) => {   // repère dont l'axe x suit u ; appui fixe le plan des deux autres axes
    const l = Math.hypot(...u) || 1, a = u.map(v => v / l); let b = [a[1] * appui[2] - a[2] * appui[1], a[2] * appui[0] - a[0] * appui[2], a[0] * appui[1] - a[1] * appui[0]]; const lb = Math.hypot(...b) || 1; b = b.map(v => v / lb);
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; for (let k = 0; k < 3; k++) { m[k] = a[k]; m[3 + k] = b[k]; m[6 + k] = c[k]; } };
  const COUDE = [0, 0, 0], POIGNET = [0, 0, 0];
  function poserBras(g, groupes) {
    const droit = !GAUCHE.test(g.nom), main = groupes.get(droit ? 'main-d' : 'main-g'); if (!main || !main.visible || !POIGNETS.has(main.nom)) { g.visible = false; return; }
    const q = POIGNETS.get(main.nom), S = [BRAS.epaule[0], BRAS.epaule[1], droit ? BRAS.epaule[2] : -BRAS.epaule[2]], m = main.m;
    const a = q[0] - main.pivot[0], b = q[1] - main.pivot[1], c = q[2] - main.pivot[2];
    for (let k = 0; k < 3; k++) POIGNET[k] = main.place[k] + m[k] * a + m[3 + k] * b + m[6 + k] * c;
    const d = [POIGNET[0] - S[0], POIGNET[1] - S[1], POIGNET[2] - S[2]], L = Math.min(Math.hypot(...d), BRAS.haut + BRAS.avant - .004), u = d.map(v => v / (Math.hypot(...d) || 1));
    const le = (BRAS.haut * BRAS.haut - BRAS.avant * BRAS.avant + L * L) / (2 * L), h = Math.sqrt(Math.max(0, BRAS.haut * BRAS.haut - le * le));
    // Le coude plie vers le bas et vers l'extérieur.
    const pole = [0, -1, droit ? .22 : -.22], s = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2]; let w = pole.map((v, k) => v - s * u[k]); const lw = Math.hypot(...w) || 1; w = w.map(v => v / lw);
    for (let k = 0; k < 3; k++) COUDE[k] = S[k] + u[k] * le + w[k] * h;
    if (g.nom.startsWith('avant-bras-')) { versAxe(g.m, [POIGNET[0] - COUDE[0], POIGNET[1] - COUDE[1], POIGNET[2] - COUDE[2]], w); for (let k = 0; k < 3; k++) { g.place[k] = COUDE[k]; g.pivot[k] = 0; } }
    else { versAxe(g.m, [COUDE[0] - S[0], COUDE[1] - S[1], COUDE[2] - S[2]], w); for (let k = 0; k < 3; k++) { g.place[k] = S[k]; g.pivot[k] = 0; } }
  }
  const MONTE = /^roue-(inter|pluie|neige)-/;
  function poserGroupe(g, ev, etat, pneus, groupes) {
    const nom = g.nom, pivot = g.pivot, place = g.place;
    pivot[0] = pivot[1] = pivot[2] = place[0] = place[1] = place[2] = 0; g.visible = true;
    if (nom === 'volant' || nom.startsWith('main-')) {
      const x = Math.max(-1, Math.min(1, etat.volant || 0));
      // Passage de rapport : la main droite quitte la jante vers le levier, sous le cadre, puis revient.
      // jeu.js fournit passageVisuel = null hors geste interrompu : seul un nombre remplace passage.
      const t = Number.isFinite(etat.passageVisuel) ? etat.passageVisuel : etat.passage;
      const f = nom === 'main-d' && Number.isFinite(t) && t > 0 && t < 1 ? lisse((t - .08) / .26) * (1 - lisse((t - .66) / .28)) : 0;
      // Les mains tiennent la jante : elles tournent avec elle, d'un bloc, jusqu'en butée (David, 14/12/2026). Les bras suivent.
      // Pendant le passage, la rotation de la main droite se résorbe : elle rejoint le même point de la caisse à tout braquage.
      const prise = PRISES.get(nom), tour = -x * VOLANT.course, glisse = tour * (1 - f);
      autour(g.m, VOLANT.axe, glisse);
      for (let k = 0; k < 3; k++) { pivot[k] = VOLANT.centre[k]; place[k] = VOLANT.centre[k]; }
      if (prise || f) {
        // Décalage exprimé dans le repère de la main, avant la rotation : vu de la jante, le trajet est le même à tout braquage.
        // Le terme le long de l'axe fait passer la main devant le boudin, du côté du pilote (même formule que Piste.metal).
        const q = prise || pivot, e = .18 * f * (1 - f) / Math.hypot(...VOLANT.axe);
        const a = q[0] - pivot[0] - .035 * f + VOLANT.axe[0] * e, b = q[1] - pivot[1] - .125 * f + VOLANT.axe[1] * e, c = q[2] - pivot[2] + .055 * f + VOLANT.axe[2] * e, m = g.m;
        for (let k = 0; k < 3; k++) place[k] += m[k] * a + m[3 + k] * b + m[6 + k] * c;
        if (prise) for (let k = 0; k < 3; k++) pivot[k] = prise[k];
      }
      if (nom !== 'volant' && ev.pilote && ev.pilote.dehors) g.visible = false;
    } else if (nom.startsWith('bras-') || nom.startsWith('avant-bras-')) {
      poserBras(g, groupes);
    } else if (nom.startsWith('roue-')) {
      const i = GAUCHE.test(nom) ? 0 : 1, rebond = ev.rebond ? ev.rebond[i] || 0 : 0;
      if (etat.casse || (etat.roues && etat.roues[i])) g.visible = false;
      const monte = MONTE.exec(nom); if (monte && monte[1] !== pneus) g.visible = false;
      const w = g.roue, rayon = w ? w.r : ESSIEU.y;
      autour(T1, Y, -braquage(ev.braquage || 0, i)); autour(T2, Z, (g.phase || 0) - (ev.roule || 0) / rayon);
      produit(g.m, T1, T2);
      place[0] = w ? w.x : ESSIEU.x; place[1] = rayon + rebond; place[2] = w ? w.z : i ? ESSIEU.z : -ESSIEU.z;
    } else if (pivots[nom]) {
      const q = pivots[nom], regime = Math.max(0, Math.min(1, (etat.regime || 0) / 13000));
      const u = nom === 'aiguille-tours' ? regime : nom === 'aiguille-eau' ? .56 : .30 + .42 * Math.sqrt(regime);
      autour(g.m, q.axe, q.angleMin + (q.angleMax - q.angleMin) * u);
      for (let k = 0; k < 3; k++) pivot[k] = place[k] = q.centre[k];
    }
  }
  function ajouter(liste, M, ev, sortie) {
    for (const e of liste) {
      const g = e.g; if (!g.visible) continue;
      const a = e.o[0] - g.pivot[0], b = e.o[1] - g.pivot[1], c = e.o[2] - g.pivot[2], m = g.m, p = e.objet.p;
      for (let k = 0; k < 3; k++) n[k] = g.place[k] + m[k] * a + m[3 + k] * b + m[6 + k] * c;
      p[0] = ev.p[0] + M[0] * n[0] + M[3] * n[1] + M[6] * n[2];
      p[1] = ev.p[1] + M[1] * n[0] + M[4] * n[1] + M[7] * n[2];
      p[2] = ev.p[2] + M[2] * n[0] + M[5] * n[1] + M[8] * n[2];
      sortie.push(e.objet);
    }
  }
  // M : attitude de la voiture, à plat. Les pièces du poste restent des objets ordinaires : elles reçoivent et portent
  // les ombres de la tuile proche, comme la caisse qu'elles remplacent.
  function poser(H, M, ev, sortie, etat, pneus) {
    for (const g of H.liste) { poserGroupe(g, ev, etat, pneus, H.groupes); angles(g.r, produit(g.produit, M, g.m)); }
    // Le film d'eau lisse le grain de la gomme. Les reflets ponctuels viennent alors des perles.
    const eau = Math.min(1, Math.max(0, etat.mouille || 0)), film = eau > .05;
    const gain = 1 - (1 - BANDE_MOUILLEE / BANDE_SECHE) * eau;
    for (const { objet, sec } of H.bandes) {
      objet.mat = film ? 7 : 7.25;
      for (let k = 0; k < 3; k++) objet.color[k] = sec[k] * gain;
    }
    ajouter(H.pieces, M, ev, sortie);
    if (!etat.casse) ajouter(H.vitrage, M, ev, sortie);
    if (film) ajouter(H.perles, M, ev, sortie);
  }
  // Le poste ne remplace que la monoplace : un véhicule importé a son œil et son habitacle.
  const pour = mod => actif && !(mod && (mod.oeil || mod.glaces));
  // La feuille de style arrondit les rétroviseurs quand la vue montre ce poste.
  function marquer(mod) {
    const d = globalThis.document?.getElementById('jeu')?.dataset, etat = mod && pour(mod) ? 'oui' : 'non';
    if (d && d.poste !== etat) d.poste = etat;
  }
  B.postePilotage = { actif, pour, marquer, creer, poser, OEIL, INCLINAISON, LACET, CHAMP, RAPPORT_CHAMP, glaces: GLACES, gabarit: { glaces: GLACES },
    triangles: PIECES.reduce((s, p) => s + p.triangles, 0), perles: gouttes ? gouttes.reduce((s, p) => s + p.triangles, 0) : 0 };
})(globalThis.BITUME = globalThis.BITUME || {});
