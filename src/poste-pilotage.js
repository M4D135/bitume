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
  const PIECES = [];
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
  const REGLAGES = {
    coque: { metal: .50, noir: [.067, .055, .043] }, cuve: { metal: .5 }, cadrans: { metal: 1.3, noir: [.245, .213, .182] },
    volant: { metal: 1.24, noir: [.12, .09, .07] }, gants: { metal: 1, clair: [2.55, 2.08, 1.72], noir: [.020, .016, .013] },
    retroviseurs: { metal: .62 }, suspension: { metal: .45 }, pneus: { metal: .22 }
  };
  const ABSENTES = /amortisseur|combine|ressort|disque|etrier|vis-bol|roulement|grains-usure/;   // cachées par le capot ou dans l'ombre de la jante sur la maquette
  function regrouper(nom, pieces) {
    const lots = new Map();
    for (let p of pieces) {
      if (!p.tri.length || ABSENTES.test(p.nom)) continue;
      // La coque et le pied suivent la livrée. Seul le jonc du miroir est chromé.
      const r = REGLAGES[nom], metal = p.mat >= 1 && p.mat < 2, noir = p.couleur[0] < .05, gomme = nom === 'pneus' && p.mat === 7.25;
      // Acier laqué noir des bras : le métal brossé renvoyait tout le ciel et les sortait gris clair.
      const laque = metal && (nom === 'pneus' || nom === 'suspension' && p.couleur[0] < .12);
      const bras = nom === 'suspension' && (laque || p.mat === 17.125);
      // Conserver les trois degrés de patine du volant. Un même plancher de noir
      // sur les trois peaux effacerait la trace des mains au sommet de la jante.
      const bandage = nom === 'volant' && p.mat === 28;
      const couleur = p.couleur.map((v, k) => {
        if (bandage) return v * [3, 2.85, 2.75][k];
        if (laque) return [.063, .061, .057][k];
        if (bras) return v * 4.8;
        if (gomme) return v * 8.6;
        if (noir && r.noir) return Math.max(v, r.noir[k]);
        return v * (metal ? r.metal : r.clair ? r.clair[k] : 1);
      });
      const cuir = (nom === 'gants' || nom === 'volant') && (p.mat === 28.125 || p.mat === 28);
      const poli = nom === 'cadrans' && /lunette$/.test(p.nom) || nom === 'volant' && /-vis-/.test(p.nom);
      const moyeu = nom === 'volant' && /-bouchon$/.test(p.nom);
      const brosse = nom === 'volant' && metal || nom === 'coque' && /rivets|vis-creuses/.test(p.nom);
      // Chaque cadran a son propre repère radial pour la glace et l'ombre du rehaut.
      const cadran = nom === 'cadrans' && /^(tours|eau|huile)-fond$/.test(p.nom);
      const mat = cadran ? 18.0625 : moyeu ? 1.4375 : bras || poli ? 17.375 : brosse ? 1.375 : cuir ? 28.25 : laque ? 17 : p.mat === 28.125 ? 28 :
        nom === 'cuve' && p.mat === 16 ? 18.125 : p.mat === 16 && nom !== 'cadrans' ? 17.125 : p.mat;
      // Ivoire et aiguilles se lisent à l'ombre du volant, comme sur la maquette.
      const emissif = p.emissif || (nom === 'cadrans' && /graduations|chiffres|aiguille$/.test(p.nom) ? .32 : 0);
      const cle = [p.groupe || 'caisse', cadran ? p.nom : '', mat, couleur.map(v => v.toFixed(3)), emissif].join('|');
      let l = lots.get(cle);
      if (!l) lots.set(cle, l = { nom: 'poste-' + nom + '-' + lots.size, mat, couleur: /aiguille$/.test(p.nom) ? [.95, .26, .035] : couleur, emissif, livree: p.livree, dedans: nom === 'cuve' && p.mat !== 16, groupe: p.groupe || 'caisse', tri: [] });
      for (const t of p.tri) l.tri.push(t);
    }
    return [...lots.values()];
  }
  const brutes = [];
  for (const nom of NOMS) if (P[nom]) for (const p of regrouper(nom, P[nom].creer({}))) { brutes.push(p); PIECES.push(enregistrer(p)); }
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
    const exposees = brutes.filter(p => /^poste-(coque|retroviseurs|pneus)/.test(p.nom) && !/^glace/.test(p.groupe));
    gouttes = P.gouttes.creer({ surfaces: exposees, graine: 5, oeil: OEIL, echelle: 1.7, densite: 26000, budget: 60000, visibles: true, niveau: 12 }).filter(p => p.tri.length).map((p, i) => enregistrer({ ...p,
      // L'éclat de chaque perle est une lentille vers le soleil bas : une pointe d'or sur la maquette, pas un miroir gris.
      ...(/-eclats$/.test(p.nom) ? { couleur: [1, .86, .65], emissif: .64 } : {}), nom: 'poste-perles-' + i }));
  }

  // ---- glaces : gabarit lu par voiture.js (glacesCockpit), avec une optique réglée pour la route derrière
  const GLACES = P.retroviseurs && P.retroviseurs.glaces ? ['g', 'd'].map((c, i) => {
    const k = i ? 1 : -1, coins = P.retroviseurs.glaces[c].coins.map(q => Array.from(q));
    const milieu = [0, 1, 2].map(j => coins.reduce((s, q) => s + q[j], 0) / 4);
    const moins = (a, b) => a.map((v, j) => v - b[j]), norme = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const w = norme(moins(coins[1], coins[0])), u = norme(moins(coins[0], coins[3]));
    let n = norme([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    if (n[0] > 0) n = n.map(v => -v);
    // Champ horizontal de 32° par miroir. Une ouverture de 7° de chaque côté
    // laisse 18° de recouvrement sur l'axe arrière. Le tiers supérieur garde le ciel.
    const vue = norme(moins(milieu, OEIL)), renvoi = norme([-1, -.043, k * .125]);
    return { k, coins: coins.map(q => q.map((v, j) => v + n[j] * .0015)), c: milieu, n, w, garantie: true, optique: norme(moins(renvoi, vue)) };
  }) : null;

  // Laque profonde : la teinte de la livrée, assombrie et plus saturée, tient sous le soleil rasant sans virer au rose.
  const peindre = c => { const m = Math.max(...c) || 1; return c.map(v => .76 * m * Math.pow(v / m, 2.4)); };
  const pivots = P.cadrans && P.cadrans.pivots || {};
  // Prise de chaque main : le milieu des doigts refermés sur la jante. Passé trente-cinq degrés, la main laisse filer la jante
  // au lieu de tourner avec elle, et l'avant-bras ne suit qu'à moitié : sinon le gant finissait coupé en haut du volant.
  const PRISES = new Map(), PRISE_MAX = .62;
  for (const p of brutes) if (p.groupe && p.groupe.startsWith('main-')) {
    let q = PRISES.get(p.groupe); if (!q) PRISES.set(p.groupe, q = [0, 0, 0, 0]);
    for (const t of p.tri) for (let i = 0; i < 3; i++) if (t[i][0] > .30) { for (let k = 0; k < 3; k++) q[k] += t[i][k]; q[3]++; }
  }
  for (const q of PRISES.values()) if (q[3]) for (let k = 0; k < 3; k++) q[k] /= q[3];
  function creer(livree) {
    const groupes = new Map(), groupe = nom => {
      let g = groupes.get(nom);
      if (!g) groupes.set(nom, g = { nom, m: unite(), pivot: [0, 0, 0], place: [0, 0, 0], r: [0, 0, 0], produit: unite(), visible: true });
      return g;
    };
    const liv = livree || {}, objets = liste => liste.map(p => ({ o: p.centre, g: groupe(p.groupe), objet: {
      shape: p.nom, p: [0, 0, 0], s: p.taille, r: groupe(p.groupe).r, mat: p.mat, surface: 'object', emissive: p.emissif, outdoor: p.dedans ? false : undefined,
      color: p.livree && liv[p.livree] ? peindre(liv[p.livree]) : p.couleur } }));
    const H = { pieces: objets(PIECES), perles: gouttes ? objets(gouttes) : [], groupes, liste: null };
    H.liste = [...groupes.values()];
    return H;
  }
  const GAUCHE = /-g$/, n = new Float64Array(3);
  function braquages(d) {
    if (Math.abs(d) < 1e-5) return [d, d];
    const R = ESSIEU.empattement / Math.tan(Math.abs(d)), i = Math.atan(ESSIEU.empattement / (R - ESSIEU.z)), e = Math.atan(ESSIEU.empattement / (R + ESSIEU.z));
    return d > 0 ? [e, i] : [-i, -e];
  }
  const lisse = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
  const T1 = unite(), T2 = unite(), Z = [0, 0, 1], Y = [0, 1, 0];
  // Bras du pilote en vue pilote : un bras et un avant-bras par côté, posés de l'épaule au poignet à chaque image (deux os, coude
  // vers le bas et l'extérieur). Tubes le long de x, dans le repère de leur groupe ; l'épaule est hors champ, sous l'œil.
  const BRAS = { haut: .44, avant: .40, epaule: [-.50, .50, .25], poignet: { 'main-g': [.161, .475, -.145], 'main-d': [.161, .476, .137] } };
  // Manche de combinaison : surface de révolution le long de x, galbée, fermée par une calotte à chaque bout pour que le coude
  // et le poignet se rejoignent sans jour. profil : [x, rayon, teinte] ; la teinte vaut pour le tronçon qui suit.
  function manche(profil, cotes = 28) {
    // Les plis appartiennent à la manche et suivent le coude. Les anneaux
    // de changement de teinte sont partagés pour ne pas fendre les bandes.
    const lots = new Map(), lignes = [];
    for (let k = 1; k < profil.length; k++) {
      const [x0, r0, teinte] = profil[k - 1], [x1, r1] = profil[k];
      const n = Math.max(1, Math.ceil((x1 - x0) / (x1 > .225 ? .007 : .017)));
      for (let i = 0; i < n; i++) lignes.push([x0 + (x1 - x0) * i / n, r0 + (r1 - r0) * i / n, teinte]);
    }
    lignes.push(profil.at(-1));
    const anneaux = lignes.map(([x, r]) => Array.from({ length: cotes }, (_, i) => {
      const a = i * 2 * Math.PI / cotes, enveloppe = Math.min(1, r * 42);
      const pli = Math.sin(134 * x + 1.65 * Math.sin(a + 11 * x) + .58 * Math.cos(3 * a));
      const couture = .00095 * Math.pow(Math.cos(a + .33), 46);
      const rayon = r + enveloppe * (.00158 * pli + .00075 * Math.cos(a * 4 + x * 22) + couture);
      return [x, rayon * Math.cos(a), rayon * Math.sin(a)];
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
      const teinte = lignes[k][2];
      let tri = lots.get(teinte);
      if (!tri) lots.set(teinte, tri = []);
      const p = anneaux[k], q = anneaux[k + 1], u = normales[k], v = normales[k + 1];
      for (let i = 0; i < cotes; i++) {
        const j = (i + 1) % cotes;
        if (lignes[k][1] > 1e-5) tri.push([p[i], p[j], q[j], u[i], u[j], v[j]]);
        if (lignes[k + 1][1] > 1e-5) tri.push([p[i], q[j], q[i], u[i], v[j], v[i]]);
      }
    }
    return lots;
  }
  const calotte = (x, r, sens, teinte) => [0, .35, .65, .87, 1].map(u => [x + sens * r * .9 * u, r * Math.sqrt(Math.max(0, 1 - u * u)), teinte]);
  // Tissu et bandes de la manche du gant (src/poste/gants.js), éclaircis comme lui : la jonction ne change ni de matière ni de ton.
  const TEINTES_BRAS = { toile: [.72, .56, .40], bande: [.56, .060, .030], ombre: [.50, .39, .28] };
  if (actif && P.gants) for (const cote of ['g', 'd']) {
    // Toile unie (29) : le tissage cuit de la combinaison faisait des carreaux à cette distance.
    const poser = (nom, groupe, profil) => { for (const [teinte, tri] of manche(profil)) PIECES.push(enregistrer({ nom: 'poste-' + nom + '-' + teinte + '-' + cote, tri, mat: 29, couleur: TEINTES_BRAS[teinte], groupe: groupe + '-' + cote })); };
    // Bras : de l'épaule au coude, coude rond.
    poser('bras', 'bras', [...calotte(0, .066, -1, 'toile').reverse(), [.10, .068, 'toile'], [.26, .064, 'toile'], [.38, .059, 'toile'], [BRAS.haut, .057, 'toile'], ...calotte(BRAS.haut, .057, 1, 'toile').slice(1)]);
    // Avant-bras : coude rond, galbe, deux bandes rouges avant le poignet, puis un poignet rond qui entre dans la manche du gant.
    const L = BRAS.avant;
    poser('avant-bras', 'avant-bras', [...calotte(0, .057, -1, 'toile').reverse(), [.07, .058, 'toile'], [.17, .052, 'toile'], [L - .135, .041, 'bande'], [L - .112, .039, 'toile'], [L - .092, .037, 'bande'], [L - .070, .035, 'toile'], [L - .030, .0325, 'ombre'], [L - .012, .031, 'toile'], [L, .0305, 'toile'], ...calotte(L, .0305, 1, 'toile').slice(1)]);
  }
  const versAxe = (m, u, appui) => {   // repère dont l'axe x suit u ; appui fixe le plan des deux autres axes
    const l = Math.hypot(...u) || 1, a = u.map(v => v / l); let b = [a[1] * appui[2] - a[2] * appui[1], a[2] * appui[0] - a[0] * appui[2], a[0] * appui[1] - a[1] * appui[0]]; const lb = Math.hypot(...b) || 1; b = b.map(v => v / lb);
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; for (let k = 0; k < 3; k++) { m[k] = a[k]; m[3 + k] = b[k]; m[6 + k] = c[k]; } };
  const COUDE = [0, 0, 0], POIGNET = [0, 0, 0];
  function poserBras(g, groupes) {
    const droit = !GAUCHE.test(g.nom), main = groupes.get(droit ? 'main-d' : 'main-g'); if (!main || !main.visible) { g.visible = false; return; }
    const q = BRAS.poignet[main.nom], S = [BRAS.epaule[0], BRAS.epaule[1], droit ? BRAS.epaule[2] : -BRAS.epaule[2]], m = main.m;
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
      // Les mains tiennent la jante : elles tournent avec elle, d'un bloc, jusqu'en butée (David, 14/12/2026). Les bras suivent.
      const prise = PRISES.get(nom), tour = -x * VOLANT.course, glisse = tour;
      autour(g.m, VOLANT.axe, glisse);
      for (let k = 0; k < 3; k++) { pivot[k] = VOLANT.centre[k]; place[k] = VOLANT.centre[k]; }
      if (prise) {
        const a = prise[0] - pivot[0], b = prise[1] - pivot[1], c = prise[2] - pivot[2], m = g.m;
        for (let k = 0; k < 3; k++) { place[k] += m[k] * a + m[3 + k] * b + m[6 + k] * c; pivot[k] = prise[k]; }
      }
      if (nom !== 'volant' && ev.pilote && ev.pilote.dehors) g.visible = false;
      // Passage de rapport : la main droite quitte la jante vers le levier, sous le cadre, puis revient.
      const t = etat.passageVisuel !== undefined ? etat.passageVisuel : etat.passage;
      if (nom === 'main-d' && Number.isFinite(t) && t > 0 && t < 1) {
        const f = lisse((t - .08) / .26) * (1 - lisse((t - .66) / .28));
        place[0] -= .035 * f; place[1] -= .125 * f; place[2] += .055 * f;
      }
    } else if (nom.startsWith('bras-') || nom.startsWith('avant-bras-')) {
      poserBras(g, groupes);
    } else if (nom.startsWith('roue-')) {
      const i = GAUCHE.test(nom) ? 0 : 1, rebond = ev.rebond ? ev.rebond[i] || 0 : 0;
      if (etat.roues && etat.roues[i]) g.visible = false;
      const monte = MONTE.exec(nom); if (monte && monte[1] !== pneus) g.visible = false;
      autour(T1, Y, -braquages(ev.braquage || 0)[i]); autour(T2, Z, -(ev.roule || 0) / ESSIEU.y);
      produit(g.m, T1, T2);
      place[0] = ESSIEU.x; place[1] = ESSIEU.y + rebond; place[2] = i ? ESSIEU.z : -ESSIEU.z;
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
    ajouter(H.pieces, M, ev, sortie);
    if (etat.mouille > .05) ajouter(H.perles, M, ev, sortie);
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
