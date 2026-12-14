/* BITUME — brume de chaleur (lot S5, 9 décembre 2026).
   David, 28 novembre 2026 : « été publi en tshirt short lunettes de soleil, vagues de chaleur
   deformation au niveau bitume etc ». L'été, soleil haut, bitume sec : l'air qui monte au-dessus
   de la chaussée ondule ce qu'on voit à travers lui.

   La déformation réfractive exacte (dévier l'image de la scène) demande la couleur ET la
   profondeur du monde au-dessus de la route : le crochet de surface du moteur (fx.surfaceGPU,
   src/ferro/webgpu-renderer.js) ne reçoit la couleur de scène (sceneCouleur) que dans la passe
   de superposition, et seulement quand les reflets d'écran sont allumés — or le jeu ne les
   allume que piste mouillée (avecReflets de src/jeu.js), jamais par temps sec d'été. L'étude
   complète et la capacité FERRO manquante sont décrites dans
   docs/reprise/rapports/brume-chaleur-2026-12-09/RAPPORT.md.

   Ce module prend donc la voie sûre et bornée, celle des gerbes d'eau de src/traces.js : des
   cartes d'air chaud en matière fumée de FERRO (fxSmoke, grain de bruit animé par le temps du
   moteur, éclairé par le soleil avec `lit`), dressées sur la chaussée et tournées vers la
   caméra, dessinées par la passe transparente à profondeur testée du moteur (tri arrière-devant,
   profondeur lue, jamais écrite). Identique en WebGPU et en WebGL2 (même code de matière des
   deux moteurs), aucune passe par image, aucune toile, aucun DOM, aucun asset importé.

   Carte verticale et non voile couché : la matière d'effet fond son alpha au bord par
   pow(dot(normale, regard), .65) — un voile à plat, vu de l'œil du pilote à un ou deux degrés
   au-dessus de la route, ne garderait que quelques centièmes d'alpha et disparaîtrait. La carte
   dressée, dont la face large regarde l'œil, garde son alpha ; seule une vue de dessus la
   réduit à une arête, ce qui est juste.

   Ni `surface: 'object'` ni vent : le bruit de la matière fumée se prend sur vSurface, qui vaut
   les coordonnées locales quand l'objet est marqué « objet » — la carte entière y prendrait un
   seul tirage de bruit et deviendrait un panneau uni. Sans ce marqueur, vSurface suit le monde :
   le grain et les trous du billow se lisent à travers toute la carte. Le poids de brouillard est
   à moitié (fog .5) : la brume doit rester lisible au-delà de cent mètres.

   Portes d'intensité : saison été seule, hauteur du soleil (départ .18, plein .32 — la
   composante y de la direction ; la direction de midi du décor est basse, « circuit des Longues
   Ombres »), part de nuit (la lune tient la place de midi), sécheresse (rampe douce sur pluie et
   mouille), nuage ; les cartes sous un ouvrage couvert (tunnel) sont exclues. Budget par palier :
   rien en Légère, 10 cartes sur 68 m en Moyenne, 16 sur 110 m en Fine, 24 sur 160 m en Ultra.

   Lot brume-retro (10 décembre 2026, « oui brume retro ») : les rétroviseurs regardent derrière
   la voiture, or le tapis ne couvre que devant — les glaces restaient nettes. Le contexte gagne
   deux champs : `vue` (0 ou 1 : l'état de la séance ou celui du joueur 2, chacun avec son propre
   tapis — à deux, les deux voitures éloignées de plus d'un quart de circuit se redisposaient
   l'une l'autre chaque image et la brume mourait des deux côtés) et `miroir` (la caméra réfléchie
   d'une glace) : en mode miroir, le même pool de cartes est dessiné sur la BANDE ARRIÈRE du tapis
   de cette vue (derrière la voiture, ce que la glace regarde), tourné vers la caméra de la glace,
   avec son propre réamorcage : une carte passée au-delà de limite·ESPACEMENT + REPRISE derrière
   la voiture réentre à REPRISE derrière et se laisse renaître en 1,2 s, comme devant. Même état
   par séance, même budget par palier par passe, aucune passe par image, aucune allocation.

   Déterminisme : phases et variations tirées au mulberry32 de la graine de la course à la
   création ; animation portée par l'horloge de course donnée à dessiner ; aucun hasard au
   dessin. AUCUNE allocation à la passe : pool d'objets de rendu fixe, objet d'échantillon
   de traction partagé, sorties du dessin réécrites terme à terme. Une carte qui passe derrière
   la caméra est réamorcée devant et se laisse réapparaître en 1,2 s : jamais de saut visible. */
(function (B) {
  'use strict';
  const TAU = 6.283185307179586;
  const ESPACEMENT = 7;                       // m : pas des ancres le long de la chaussée
  const LARGEUR_MARGE = 3.5;                  // m : ajoutés à la largeur de chaussée
  const HAUTEUR = .9;                         // m : la carte d'air chaud se dresse sur la route
  const EPAISSEUR = 3;                        // m : plus profonde que haute, l'alpha fond jusqu'au bord ; à .5, la carte
                                             // gardait une arête franche, lue comme une plaque claire sur la route
  const SUR_EPAISSEUR = .05;                  // m : le pied de la carte ne touche pas l'asphalte
  const A0 = .5;                              // alpha des cartes : la matière les multiplie par edge × grain × billow
                                             // (≈ × 0,35 au pic). Seize cartes se superposent : à 1,3, sous le soleil
                                             // photographique, la brume devenait un voile laiteux sur la route
  const REPRISE = 22;                         // m derrière la caméra : réamorcage devant
  const NAISSE = 1.2;                         // s : fondu à la réapparition, sans saut
  const PORTEE = Object.freeze({ off: 0, low: 0, medium: 68, high: 110, ultra: 160 });
  const NOMBRE = Object.freeze({ off: 0, low: 0, medium: 10, high: 16, ultra: 24 });
  const COULEUR = [.85, .82, .75];           // gris chaud pâle, désaturé (règle anti-cartoon)
  // Hauteur du soleil : la direction de midi du décor est basse (y ≈ 0,34) — le plein régime
  // commence donc juste dessous. La nuit, la lune tient la place de midi : la part de nuit
  // (`nuit`) est la porte honnête.
  const SEUIL_SOLEIL = .18, PLEIN_SOLEIL = .32;
  const NOMBRE_MAX = NOMBRE.ultra;

  const nombre = (v, d = 0) => Number.isFinite(v) && v != null ? Number(v) : d;
  const borner = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const lisse = (a, b, x) => { const t = borner((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // mulberry32 à graine : la même graine de course donne toujours les mêmes phases.
  function mulberry32(graine) {
    let a = (graine | 0) + 0x6D2B79F5;
    return () => {
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Intensité 0..1, pure : saison, soleil, nuit, sécheresse, nuage. Sans direction de soleil ni
  // saison été, rien — un hook d'intégration qui oublierait une entrée ne dessine jamais de brume.
  function intensite(entree) {
    const e = entree || {};
    const saison = typeof e.saison === 'string' ? e.saison : e.saison && e.saison.id;
    if (saison !== 'ete') return 0;
    const soleil = nombre(e.soleil, NaN);
    if (!(soleil >= SEUIL_SOLEIL)) return 0;
    const pluie = 1 - lisse(.02, .18, nombre(e.pluie));   // bitume mouillé : plus de mirage
    const mouille = 1 - lisse(.05, .30, nombre(e.mouille));
    const nuage = 1 - .65 * borner(nombre(e.nuage));      // ciel couvert : soleil faible
    const nuit = 1 - borner(nombre(e.nuit));              // la lune ne fait pas de mirage
    return lisse(SEUIL_SOLEIL, PLEIN_SOLEIL, soleil) * pluie * mouille * nuage * nuit;
  }

  // Un tapis par vue : ancres devant et derrière, naissances et drapeaux « vue ». Le pool des
  // objets de rendu est partagé (les cartes sont réécrites à chaque passe), les ancres non.
  function nouveauTapis() {
    return { c: null, init: false, su: 0,
      ancre: new Float64Array(NOMBRE_MAX), naisse: new Float64Array(NOMBRE_MAX), vu: new Uint8Array(NOMBRE_MAX),
      arriere: new Float64Array(NOMBRE_MAX), arriereNaisse: new Float64Array(NOMBRE_MAX), arriereVu: new Uint8Array(NOMBRE_MAX) };
  }

  function creer(graine) {
    const tirage = mulberry32(nombre(graine));
    const voiles = new Array(NOMBRE_MAX);
    for (let i = 0; i < NOMBRE_MAX; i++) {
      voiles[i] = {
        // Cinq phases (inclinaison, dérive en lacet, houle, respiration, errance latérale) et
        // deux variations de taille et d'alpha : aucune carte deux fois la même, à graine constante.
        phase: [tirage() * TAU, tirage() * TAU, tirage() * TAU, tirage() * TAU, tirage() * TAU],
        haut: HAUTEUR * (.85 + .30 * tirage()),
        a0: A0 * (.8 + .4 * tirage()),
        objet: { shape: 'sphere', p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0], color: COULEUR.slice(),
          fx: true, fxSmoke: true, lit: true, emissive: 0, alpha: 0, outdoor: true, fog: .5 }
      };
    }
    return { voiles, tapis: [nouveauTapis(), nouveauTapis()], libere: false, stats: { force: 0, voiles: 0, dessines: 0, ancrages: 0 } };
  }

  // Objet d'échantillon partagé : la passe ne crée rien (contrat echantillon de circuit.js).
  const LU = { x: 0, y: 0, z: 0, cap: 0, courbure: 0, pente: 0, devers: 0, ligne: 0, vitesse: 0 };

  // Le tapis se redispose autour d'une abscisse : circuit neuf, ou saut de référence trop grand
  // pour le réamorcage courant (bascule de fenêtre, séance, sonde qui épingle une autre place).
  // En conduite normale la référence ne saute jamais 250 m d'une image à l'autre. Devant et
  // derrière : la bande arrière sert aux glaces (lot brume-retro), la bande avant à la vue.
  const SAUT = 250;
  function redemarrer(tapis, c, s, t) {
    tapis.c = c; tapis.init = true; tapis.su = s;
    for (let i = 0; i < NOMBRE_MAX; i++) {
      tapis.ancre[i] = c.ouvert ? s + 4 + i * ESPACEMENT : B.circuit.ramener(c, s + 4 + i * ESPACEMENT);
      tapis.naisse[i] = t; tapis.vu[i] = 0;
      tapis.arriere[i] = c.ouvert ? s - 4 - i * ESPACEMENT : B.circuit.ramener(c, s - 4 - i * ESPACEMENT);
      tapis.arriereNaisse[i] = t; tapis.arriereVu[i] = 0;
    }
  }

  // Pousse dans `sortie` les cartes de chaleur visibles. contexte : {c, s (abscisse de la
  // voiture suivie), pose (œil), axe (regard, unité), qualite (palier), saison, soleil (y de la
  // direction), nuit, pluie, mouille, nuage} ; `force` peut être imposé (sondes) ; `vue` (0 ou 1 :
  // la séance ou le joueur 2, chacun avec son tapis) et `miroir` (la caméra réfléchie d'une glace,
  // qui dessine la bande arrière du tapis de cette vue). temps : horloge de course. Renvoie les
  // stats de l'état, jamais null tant que l'état existe.
  function dessiner(etat, temps, contexte, sortie) {
    if (!etat) return null;
    const stats = etat.stats;
    stats.force = 0; stats.dessines = 0;
    if (etat.libere) return stats;
    if (!contexte || !sortie || !B.circuit || !B.circuit.echantillon) return stats;
    const force = Number.isFinite(contexte.force) ? borner(contexte.force) : intensite(contexte);
    stats.force = force;
    if (!(force > .004)) return stats;
    const c = contexte.c, pose = contexte.pose, axe = contexte.axe;
    const s = nombre(contexte.s, NaN);
    if (!c || !c.x || !pose || !axe || s !== s) return stats;
    const qualite = typeof contexte.qualite === 'string' ? contexte.qualite : 'low';
    const limite = Math.min(NOMBRE[qualite] || 0, NOMBRE_MAX), portee = PORTEE[qualite] || 0;
    stats.voiles = limite;
    if (!limite || !(portee > 0)) return stats;
    const t = nombre(temps);
    const miroir = !!contexte.miroir;
    const tapis = etat.tapis[contexte.vue === 1 ? 1 : 0];
    // Tapis redisposé : circuit neuf, ou saut de référence ; sinon l'abscisse de référence suit la vue.
    if (tapis.c !== c || !tapis.init) redemarrer(tapis, c, s, t);
    else if (Math.abs(B.circuit.ecart(c, tapis.su, s)) > Math.min(SAUT, c.ouvert ? SAUT : c.longueur / 4)) redemarrer(tapis, c, s, t);
    else tapis.su = s;
    const ancres = miroir ? tapis.arriere : tapis.ancre;
    const naisses = miroir ? tapis.arriereNaisse : tapis.naisse;
    const vues = miroir ? tapis.arriereVu : tapis.vu;
    const ox = pose[0], oy = pose[1], oz = pose[2], ax = axe[0], ay = axe[1], az = axe[2];
    // Lacet de la carte : sa face large vers l'œil. Le convention du moteur envoie x local par
    // (cos θ, 0, −sin θ) pour r[1] = θ ; le regard horizontal vaut (sin yaw, −cos yaw) : d'où −yaw.
    const yaw = Math.atan2(ax, -az);
    const largeur = nombre(c.largeur, 12) + LARGEUR_MARGE;
    const loinDebut = portee * .55;
    // La bande arrière se redispose plus loin derrière (limite·ESPACEMENT + REPRISE) et réentre à
    // REPRISE derrière la voiture : la glace, posée sur la voiture, regarde cette bande.
    const SAUT_ARRIERE = limite * ESPACEMENT + REPRISE;
    let dessines = 0;
    for (let i = 0; i < limite; i++) {
      const v = etat.voiles[i], o = v.objet;
      // Tapis roulant : une carte passée derrière la caméra est réamorcée devant le tapis et
      // réapparaît en NAISSE secondes — elle ne saute jamais en pleine vue.
      if (B.circuit.ecart(c, s, ancres[i]) < (miroir ? -SAUT_ARRIERE : -REPRISE)) {
        ancres[i] += limite * ESPACEMENT;
        if (!c.ouvert) ancres[i] = B.circuit.ramener(c, ancres[i]);
        naisses[i] = t; vues[i] = 1;
        stats.ancrages++;
      }
      if (!vues[i]) { vues[i] = 1; naisses[i] = t; }
      const ancre = ancres[i];
      const q = B.circuit.echantillon(c, ancre, LU);
      const sa = Math.sin(q.cap), ca = Math.cos(q.cap), sd = Math.sin(q.devers), cd = Math.cos(q.devers);
      // Ondulation lente et bornée : inclinaison, dérive en lacet, houle verticale, errance
      // latérale de 35 cm. Tout vient de l'horloge et des phases à graine : déterministe.
      const ph = v.phase;
      const d = .35 * Math.sin(t * .5 + ph[4]);
      const h = v.haut * .5 + SUR_EPAISSEUR + .05 * Math.sin(t * .8 + ph[2]);
      const td = Math.tan(q.devers);
      o.p[0] = q.x - sa * d - sd * sa * h;
      o.p[1] = q.y - d * td + cd * h;
      o.p[2] = q.z + ca * d + sd * ca * h;
      o.r[0] = .045 * Math.sin(t * 1.1 + ph[0]);
      o.r[1] = -yaw + .03 * Math.sin(t * .7 + ph[1]);
      o.r[2] = 0;
      o.s[0] = largeur; o.s[1] = v.haut; o.s[2] = EPAISSEUR;
      // Visibilité : jamais derrière le plan de regard, jamais au-delà de la portée, jamais
      // sous un ouvrage couvert (tunnel : ni soleil, ni bitume chaud), fondu proche et lointain.
      const dx = o.p[0] - ox, dy = o.p[1] - oy, dz = o.p[2] - oz;
      if (dx * ax + dy * ay + dz * az < -2) continue;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distance > portee || B.circuit.dansCouvert(c, ancre)) continue;
      const alpha = v.a0 * force
        * lisse(18, 60, distance)   // un mirage se voit au loin, jamais sous le capot
        * (1 - lisse(loinDebut, portee, distance))
        * lisse(0, NAISSE, Math.max(0, t - naisses[i]))
        * (.75 + .25 * Math.sin(t * 1.3 + ph[3]));
      if (!(alpha > .004)) continue;
      o.alpha = alpha;
      sortie.push(o);
      dessines++;
    }
    stats.dessines = dessines;
    return stats;
  }

  function liberer(etat) {
    if (etat) {
      etat.libere = true;
      for (const tapis of etat.tapis) { tapis.c = null; tapis.init = false; }
      etat.stats.force = 0; etat.stats.dessines = 0;
    }
  }

  B.brumeChaleur = { creer, dessiner, liberer, intensite,
    ESPACEMENT, HAUTEUR, EPAISSEUR, LARGEUR_MARGE, A0, REPRISE, NAISSE, COULEUR, SEUIL_SOLEIL, PLEIN_SOLEIL,
    PORTEE, NOMBRE };
})(globalThis.BITUME = globalThis.BITUME || {});