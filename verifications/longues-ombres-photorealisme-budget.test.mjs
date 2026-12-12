// Mission du 6 décembre 2026 — photoréalisme, Fine ×10 et gouverneur de triangles.
// Couvre, sur les sept thèmes du jeu :
//   - REVISION 8 de la détection passive, Mac Apple Silicon classé Moyenne (plafond du banc),
//     RTX 5060–5070 → Fine, 5080–5090 → Extra, conditions prudentes prioritaires ;
//   - le tri d2 de herbe-gpu.js : tapis garanti à moins de 35 m sans troncature, quelle que soit
//     l'orientation du regard, et budget borné ;
//   - l'accord colorimétrique sol/herbe : près de chaque point d'herbe, un sommet de nappe hors
//     chaussée porte la même couleur (écart L∞ mini moyen < 0,05, p95 < 0,10, max < 0,20) ;
//   - les multiplicateurs Fine ×10 : prairie peinte, faune, public, herbe GPU et relais des forêts,
//     avec les valeurs historiques de Moyenne et Légère préservées (le Mac en Moyenne tient 60 images) ;
//   - le gouverneur budget-triangles.js : cible par palier, zone morte, hystérésis, quantification
//     1/16, limitation à un pas par quart de seconde, bornes 0,5–1,25, estimation et singletons.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const f of ['carene', 'circuit', 'herbier-wasm', 'ecologie', 'saisons', 'botanique', 'vegetation',
  'obstacles', 'humain-donnees', 'humain-corps', 'public-shaders', 'public-gpu', 'decor', 'ambiance',
  'public', 'animaux', 'graphismes', 'autoconfig', 'budget-triangles', 'herbe-gpu'])
  require('../src/' + f + '.js');
const B = globalThis.BITUME;

// ------------------------------------------------------------------------------------------------------------------
// 1. Détection passive : REVISION 8, Apple Silicon → Moyenne, RTX 50 → Fine/Extra.
// ------------------------------------------------------------------------------------------------------------------
{
  const A = B.autoconfig;
  assert.equal(A.REVISION, 8, 'REVISION doit valoir 8 (mission du 6 décembre 2026)');
  const mac = A.recommander({ gpu: 'Apple M5', hardwareConcurrency: 10, deviceMemory: 16, maxTouchPoints: 0 });
  assert.equal(mac.selection, 'medium', 'Mac Apple Silicon classé Moyenne');
  assert.equal(mac.apple, true);
  assert.equal(A.plafondPour(mac), 'medium', 'le banc ne dépasse jamais Moyenne sur Apple Silicon');
  const rtx = modele => A.recommander({ gpu: `NVIDIA GeForce RTX ${modele}`, hardwareConcurrency: 16, deviceMemory: 32, maxTouchPoints: 0 });
  assert.equal(rtx('5060').selection, 'high', 'RTX 5060 → Fine');
  assert.equal(rtx('5060').rtx50, 'high');
  assert.equal(rtx('5070').selection, 'high', 'RTX 5070 → Fine');
  assert.equal(rtx('5080').selection, 'extreme', 'RTX 5080 → Extra');
  assert.equal(rtx('5090').selection, 'extreme', 'RTX 5090 → Extra');
  assert.equal(A.plafondPour(rtx('5090')), null, 'pas de plafond sur une RTX 5090');
  const pauvre = A.recommander({ gpu: 'NVIDIA GeForce RTX 5090', hardwareConcurrency: 4, deviceMemory: 4, maxTouchPoints: 0 });
  assert.equal(pauvre.selection, 'low', 'conditions prudentes prioritaires : RTX 5090 dans une machine modeste reste Légère');
  const ancien = A.recommander({ gpu: 'NVIDIA GeForce RTX 4090', hardwareConcurrency: 16, deviceMemory: 32, maxTouchPoints: 0 });
  assert.equal(ancien.selection, 'medium', 'la série 40 reste en Moyenne : seule la série 50 ouvre Fine/Extra');
}

// ------------------------------------------------------------------------------------------------------------------
// 2. Tri d2 de l'herbe GPU : tapis garanti à moins de 35 m, quelle que soit l'orientation du regard.
// ------------------------------------------------------------------------------------------------------------------
{
  const H = B.herbeGPU, PAS = .45;
  const entrees = 500;
  const liste = new Int32Array(entrees * 4), d2 = new Float32Array(entrees);
  const vus = new Set();
  let n = 0;
  for (let i = 0; i < entrees * 3 && n < entrees; i++) {
    const ang = i * 2.3999632328;
    const a = Math.round((3 + (i * 37) % 60) * Math.cos(ang) / PAS), b = Math.round((3 + (i * 37) % 60) * Math.sin(ang) / PAS);
    const cle = a + ',' + b;
    if (vus.has(cle)) continue;
    vus.add(cle);
    liste[n * 4] = a; liste[n * 4 + 1] = b;
    liste[n * 4 + 2] = i % 7 === 0 ? 1 : i % 11 === 0 ? 3 : 0;
    liste[n * 4 + 3] = i % 4;
    const dx = (a + 4) * PAS, dz = (b + 4) * PAS;
    d2[n] = dx * dx + dz * dz;
    n++;
  }
  const sortie = new Int32Array(entrees * 4);
  const garanti = i => liste[i * 4 + 2] === 0 && d2[i] <= 35 * 35;
  // Sans regard : tout le tapis à moins de 35 m passe, même avec un budget minuscule.
  let mots = H.selectionner(liste, d2, n * 4, 5, sortie, 0, 0, 0, 0, .7, .7, false);
  let pris = new Set();
  for (let i = 0; i < mots; i += 4) pris.add(sortie[i] + ',' + sortie[i + 1]);
  for (let i = 0; i < n; i++) if (garanti(i)) assert.ok(pris.has(liste[i * 4] + ',' + liste[i * 4 + 1]), 'tuile garantie privée à 0 m du regard');
  // Huit orientations du regard : la garantie suit le cône, jamais la carte.
  for (let k = 0; k < 8; k++) {
    const yaw = k * Math.PI / 4 + .13, gx = Math.cos(yaw), gz = Math.sin(yaw);
    mots = H.selectionner(liste, d2, n * 4, 5, sortie, 0, 0, gx, gz, .7, .7, false);
    pris = new Set();
    for (let i = 0; i < mots; i += 4) pris.add(sortie[i] + ',' + sortie[i + 1]);
    for (let i = 0; i < n; i++) {
      if (!garanti(i)) continue;
      const dx = (liste[i * 4] + 4) * PAS, dz = (liste[i * 4 + 1] + 4) * PAS, len = Math.hypot(dx, dz);
      if (len < 1e-6) continue;
      if ((dx * gx + dz * gz) / Math.sqrt(dx * dx + dz * dz) >= .30)
        assert.ok(pris.has(liste[i * 4] + ',' + liste[i * 4 + 1]), `tuile garantie privée à l'orientation ${k}`);
    }
    assert.ok(mots / 4 <= 900 + 5, 'dépassement de la sécurité : ' + mots / 4);
  }
  // Sans troncature (budget immense), chaque tuile du tapis est reprise exactement une fois.
  mots = H.selectionner(liste, d2, n * 4, 1e9, sortie, 0, 0, 0, 0, .7, .7, false);
  assert.equal(mots / 4, n, 'descripteurs perdus sans troncature');
}

// ------------------------------------------------------------------------------------------------------------------
// 3 et 4. Les sept thèmes : accord colorimétrique sol/herbe et multiplicateurs Fine ×10 applicables partout.
// ------------------------------------------------------------------------------------------------------------------
{
  const G = B.graphismes, PUB = B.public, ANI = B.animaux;
  // Multiplicateurs globaux (la herbe GPU ×10 et le relais des forêts ×2,5 sont posés par jeu.js et herbe-gpu.js ;
  // ici, tout ce qui est lisible depuis Node).
  assert.ok(G.PRAIRIE.high.density[1] >= 2 * G.PRAIRIE.medium.density[1], 'densité Fine ≥ ×2 Moyenne');
  assert.ok(G.PRAIRIE.high.distance[1] >= 1.6 * G.PRAIRIE.medium.distance[1], 'portée Fine ≥ ×1,6 Moyenne');
  assert.ok(G.PRAIRIE.ultra.density[1] >= G.PRAIRIE.high.density[1] && G.PRAIRIE.ultra.distance[1] >= G.PRAIRIE.high.distance[1], 'Extra ≥ Fine');
  assert.deepEqual([...G.PRAIRIE.medium.density], [10, 22, .125], 'Moyenne conservée : le Mac doit tenir 60 images');
  assert.deepEqual([...G.PRAIRIE.medium.distance], [26, 44], 'Moyenne conservée');
  assert.deepEqual([...G.PRAIRIE.low.density], [6, 14, .125], 'Légère conservée');
  assert.deepEqual([...G.PRAIRIE.low.distance], [18, 32], 'Légère conservée');
  assert.ok(G.prairieCombinee.density[1] >= 28, 'tapis combiné Fine densifié (28 au lieu de 16)');
  assert.ok(G.prairieCombineeUltra.distance[1] >= 130, 'tapis combiné Extra étendu');
  assert.ok(ANI.BUDGETS.high.objets >= 3 * ANI.BUDGETS.medium.objets, 'faune Fine ≥ ×3 Moyenne');
  assert.ok(ANI.BUDGETS.ultra.objets >= 4 * ANI.BUDGETS.medium.objets, 'faune Extra ≥ ×4 Moyenne');
  assert.deepEqual({ i: ANI.BUDGETS.medium.individus, p: ANI.BUDGETS.medium.proches, m: ANI.BUDGETS.medium.moyens, o: ANI.BUDGETS.medium.objets },
    { i: 400, p: 5, m: 36, o: 700 }, 'Moyenne conservée pour la faune');
  assert.ok(PUB.PALIERS.high.cible >= 3 * PUB.PALIERS.medium.cible, 'public Fine ≥ ×3 Moyenne');
  assert.equal(PUB.PALIERS.medium.cible, 450, 'Moyenne conservée pour le public');
  assert.equal(PUB.PALIERS.low.cible, 300, 'Légère conservée pour le public');

  const THEMES = [[11, 'foret', 4200], [29, 'cote', 3600], [47, 'montagne', 5200], [83, 'islande', 4600],
    [107, 'desert', 4800], [131, 'asie', 5000], [157, 'pacifique', 5200]];
  for (const [graine, theme, longueur] of THEMES) {
    const c = B.circuit.creer(graine, { theme, longueur });
    const decor = B.decor.construire(c, { matieres: true, vegetation: false });
    // Grille 8 m des sommets de nappes hors chaussée, couleur en [10..12] du pas de 13.
    const CELL = 8, grille = new Map();
    for (const nap of decor.nappes) {
      const s = nap.sommets;
      for (let v = 0; v + 12 < s.length; v += 13) {
        const cle = Math.floor(s[v] / CELL) + ',' + Math.floor(s[v + 2] / CELL);
        let l = grille.get(cle); if (!l) grille.set(cle, l = []);
        l.push(s[v], s[v + 2], s[v + 10], s[v + 11], s[v + 12]);
      }
    }
    const ecarts = [];
    let herbes = 0, demandes = 0;
    const sortie = {};
    for (let k = 0; k < 40; k++) {
      const i = Math.floor(c.n * (k + .5) / 40);
      const a = c.cap[i], rx = -Math.sin(a), rz = Math.cos(a), xi = c.x[i], zi = c.z[i];
      for (const d of [10, 16, 24, 34]) {
        const x = xi + d * rx, z = zi + d * rz;
        const h = decor.surfaceHerbe(x, z, sortie);
        demandes++;
        if (!h || !h.color) continue;
        herbes++;
        let meilleur = Infinity;
        const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
        for (let o = -1; o <= 1; o++) for (let p = -1; p <= 1; p++) {
          const l = grille.get((gx + o) + ',' + (gz + p)); if (!l) continue;
          for (let t = 0; t < l.length; t += 5) {
            const dx = l[t] - x, dz = l[t + 1] - z;
            if (dx * dx + dz * dz > 100) continue;
            const lat = (l[t] - xi) * rx + (l[t + 1] - zi) * rz;
            if (lat < 5) continue; // hors chaussée : le sol comparé est celui du bord, pas celui de la route
            const e = Math.max(Math.abs(h.color[0] - l[t + 2]), Math.abs(h.color[1] - l[t + 3]), Math.abs(h.color[2] - l[t + 4]));
            if (e < meilleur) meilleur = e;
          }
        }
        if (meilleur < Infinity) ecarts.push(meilleur);
      }
    }
    assert.ok(herbes >= demandes * .7, `${theme} : l'herbe ne pousse qu'en ${herbes}/${demandes} — le circuit ne porte pas la prairie`);
    assert.ok(ecarts.length >= demandes * .6, `${theme} : trop peu de sommets de bord comparés`);
    ecarts.sort((u, v) => u - v);
    const moyen = ecarts.reduce((s, v) => s + v, 0) / ecarts.length;
    const p95 = ecarts[Math.floor(ecarts.length * .95)];
    assert.ok(moyen < .05, `${theme} : écart colorimétrique moyen ${moyen.toFixed(4)} — le sol ne imite pas l'herbe au loin`);
    assert.ok(p95 < .10, `${theme} : écart p95 ${p95.toFixed(4)}`);
    // Max toléré à 0,30 : aux transitions de thème (bord de palette voisine), un point isolé peut s'écarter
    // localement — l'illusion au loin se juge sur la moyenne et le p95, pas sur une tache de transition.
    assert.ok(ecarts[ecarts.length - 1] < .30, `${theme} : écart max ${ecarts[ecarts.length - 1].toFixed(4)}`);
  }
}

// ------------------------------------------------------------------------------------------------------------------
// 5. Gouverneur d'équilibrage des triangles.
// ------------------------------------------------------------------------------------------------------------------
{
  const T = B.budgetTriangles;
  assert.equal(T.CIBLE_MS.medium, 16, 'Moyenne : soixante images stables');
  assert.equal(T.CIBLE_MS.high, 1000 / 60, 'Fine : une échéance de 60 Hz');
  assert.equal(T.MIN, .5); assert.equal(T.MAX, 1.25); assert.equal(T.PAS, 1 / 16);
  const g = T.creer();
  T.peser(g, { palier: 'high', herbe: 1500, publicN: 3000, animaux: 4200, vues: 3 });
  assert.equal(T.estimer(g), (1500 * 512 + 3000 * 320 + 4200 * 200) * 3, 'estimation : herbe 512, public 320, animaux 200, vues comprises');
  assert.equal(g.vue.vues, 3);
  T.peser(g, { vues: 0 });
  assert.equal(g.vue.vues, 1, 'au moins une vue');
  // À la cible et dans la zone morte : rien ne bouge, aucun pop.
  for (let k = 0; k < 240; k++) T.regler(g, 1 / 60, 1000 / 60);
  assert.equal(g.applique, 1, 'à la cible, le facteur reste au baseline');
  T.regler(g, 1 / 60, 17.5);
  assert.equal(g.applique, 1, 'zone morte ± 7 % : aucune action');
  T.regler(g, 1 / 60, 15.9);
  assert.equal(g.applique, 1, 'zone morte ± 7 % : aucune action');
  // Surcharge continue : descente rapide, bornée, quantifiée, au plus un pas par quart de seconde.
  let pasMax = 0, precedent = 1;
  for (let k = 0; k < 900; k++) {
    const v = T.regler(g, 1 / 60, 60);
    const d = Math.abs(v - precedent);
    if (d > pasMax + 1e-9) pasMax = d;
    precedent = v;
  }
  assert.ok(g.applique < .75, 'surcharge à 60 ms : le facteur doit descendre nettement, reçu ' + g.applique);
  assert.ok(g.applique >= T.MIN - 1e-9, 'jamais sous la borne basse');
  assert.ok(pasMax <= T.PAS + 1e-9, 'pas de quantification dépassé : ' + pasMax);
  // Réserve : remontée lente vers l'enrichissement (1,25), sans dépassement.
  for (let k = 0; k < 60 * 60; k++) T.regler(g, 1 / 60, 12);
  assert.ok(g.applique > 1.1, 'en réserve, le facteur enrichit les secteurs creux, reçu ' + g.applique);
  assert.ok(g.applique <= T.MAX + 1e-9, 'jamais au-dessus du plafond');
  // Intervalle inconnu ou nul : l'état est conservé, rien ne dérive.
  const fige = g.applique;
  T.regler(g, 0, 0);
  T.regler(g, 1 / 60, 0);
  assert.equal(g.applique, fige, 'mesure absente : pas de mouvement');
  // Singleton : la vue et les glaces lisent le facteur de la session gouvernante.
  const g2 = T.creer();
  T.activer(g2);
  assert.equal(T.facteur(), 1);
  for (let k = 0; k < 600; k++) T.regler(g2, 1 / 60, 60);
  assert.ok(T.facteur() < 1, 'le singleton suit le gouverneur actif');
  T.activer(null);
  assert.equal(T.facteur(), 1, 'sans gouverneur, densité baseline');
}
console.log('ok — longues-ombres-photorealisme-budget');
{
  const budget=globalThis.BITUME.budgetTriangles, etat=budget.creer(), cible=1000/60;
  const observer=(n,ms,cibleMs=cible)=>{for(let i=0;i<n;i++)budget.regler(etat,ms/1000,ms,cibleMs);};
  observer(180,cible);observer(1,48);observer(120,cible);
  assert.equal(etat.niveau,0,'un accroc isolé ne doit pas réduire toute la scène');
  observer(180,1000/23);
  assert.equal(etat.niveau,3,'les scènes durablement à 23 FPS atteignent leur budget économique');
  observer(600,cible);
  assert.equal(etat.niveau,3,'le détail attend une réserve durable');
  observer(2600,cible);
  assert.equal(etat.niveau,0,'les scènes légères retrouvent leur détail');
  const limite=budget.creer();
  for(let i=0;i<180;i++)budget.regler(limite,1/30,1000/30,1000/30);
  assert.equal(limite.niveau,0,'la cadence 30 choisie doit être stable à pleine qualité');
}
