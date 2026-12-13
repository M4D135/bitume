/* BITUME — présentation FerroView sur le renderer FERRO principal, réservée à l'essai URL. */
(function (B) {
  'use strict';
  const G = () => B.ferroviewGeometrie;
  const COULEURS = Object.freeze({ graphite: [.105, .115, .125], clair: [.185, .19, .20], ambre: [.95, .32, .035], focus: [.98, .56, .14], bord: [.40, .31, .22], pneu: [.033, .030, .025] });
  // Direction de midi de la présentation : soleil bas à droite, avec le minimum vertical de FERRO.
  const AMBIANCE = Object.freeze({ sunDirection: [-.685, .12, -.724], sunColor: [2.1, 1.30, .54], ambient: [.37, .35, .29],
    skyTop: [.15, .19, .20], skyBottom: [.75, .53, .29], fog: [.30, .24, .15], fogDensity: .006, wind: 0,
    outdoorZones: [{ x: 0, z: 0, w: 320, d: 320 }] });
  const matriceFois = (a, b) => b.map(v => v.map((_, k) => a[0][k] * v[0] + a[1][k] * v[1] + a[2][k] * v[2]));
  const appliquer = (m, p) => p.map((_, k) => m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2]);
  function euler(x, y, z) {
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
  }
  function hasardFixe(graine) {
    let n = graine >>> 0;
    return () => { n = n + 0x6D2B79F5 >>> 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function decorPresentation() {
    const objets = [], r = hasardFixe(0xFE22013);
    const objet = (shape, p, s, color, mat = 18, rotation) => objets.push({ shape, p, s, r: rotation || [0, 0, 0], color, mat, outdoor: true, surface: 'object' });
    objet('box', [0, -.22, 0], [220, .36, 220], [.075, .087, .034], 25);
    // Courbe bornée derrière la voiture ; position et tangente communes en x = 0.
    const axe = x => x < 0 ? -55 * (1 - Math.exp(-((x / 27) ** 2))) : 9 * (Math.sin(x * .025) - x * .025);
    // Une petite scène de présentation autonome ; elle ne crée ni séance, ni circuit de course.
    for (let i = 0; i < 72; i++) {
      const x0 = -90 + i * 2.5, x1 = x0 + 2.5, z0 = axe(x0), z1 = axe(x1), cap = Math.atan2(z1 - z0, x1 - x0);
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, longueur = Math.hypot(x1 - x0, z1 - z0);
      objet('box', [x, -.025, z], [longueur + .08, .05, 10.6], [.095, .088, .076], 21, [0, -cap, 0]);
      for (const cote of [-1, 1]) {
        const nx = -Math.sin(cap) * cote, nz = Math.cos(cap) * cote;
        objet('box', [x + nx * 5.42, .015, z + nz * 5.42], [longueur + .02, .065, .4], i % 2 ? [.59, .11, .065] : [.67, .61, .48], 22, [0, -cap, 0]);
        if (i % 2 === 0) {
          objet('box', [x + nx * 7.0, .49, z + nz * 7.0], [longueur * 2 + .1, .26, .075], [.25, .25, .21], 0, [0, -cap, 0]);
          objet('box', [x + nx * 7.0, .27, z + nz * 7.0], [.11, .7, .14], [.16, .17, .14], 0);
        }
      }
    }
    for (let i = 0; i < 96; i++) {
      const x = -88 + r() * 147, cote = i % 2 ? -1 : 1, z = axe(x) + cote * (9.5 + r() * 37);
      const h = 9 + r() * 13, diametre = 6.0 + r() * 6.7;
      const pose = { p: [x, h / 2 - .08, z], s: [diametre, h, diametre], r: [0, r() * Math.PI * 2, 0], outdoor: true, surface: 'object' };
      if (B.botanique?.modeles) {
        const proche = Math.abs(x) < 22;
        const modeles = B.botanique.modeles(i % 5 ? 'feuillu' : 'conifere', proche ? 'medium' : 'high', pose,
          { variante: i % 3, couleur: [.13 + r() * .12, .14 + r() * .12, .032 + r() * .03], ecorce: [.17, .12, .071] });
        objets.push(...(proche ? modeles.proche : modeles.loin));
      } else {
        objet('cylinder', [x, h * .36, z], [.35, h * .72, .35], [.16, .11, .065], 26);
        objet('foliage', [x, h * .72, z], [diametre, h * .68, diametre], [.16, .22, .065], 27);
      }
    }
    return objets;
  }
  function cameraPresentation(ecran, largeur, hauteur) {
    // Enveloppes projetées des vrais sommets : accueil 640–1595 / 360–725,
    // conditions 998–1648 / 392–662 à 1672×941 ; la silhouette reste à vérifier sur PNG.
    if (ecran === 'titre' || ecran === 'conditions') return {
      pos: ecran === 'titre' ? [5.441150, 1.137561, 3.503987] : [7.627824, 2.304955, 7.064241],
      yaw: -1.103902, pitch: ecran === 'titre' ? -.081043 : -.154279, roll: 0,
      fov: Math.min(78, 35 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
    // Candidat Pilotage : cadrage calculé sur les pièces du vrai modèle posé,
    // à recevoir sur PNG ; ne change aucune caméra ni préférence de conduite.
    if (ecran === 'pilotage') return { pos: [9.233, 3.103, 7.843], yaw: -1.201, pitch: -.2012, roll: 0,
      fov: Math.min(78, 35 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
    const circuit = ecran === 'circuit', cible = circuit ? [-1.2, 1.2, .4] : [-1.75, .55, .4];
    const pos = circuit ? [5.9, 2.2, 5.1] : [4.4, 1.7, 3.5];
    const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2];
    // Le portrait élargit le champ sans déplacer la voiture ni inventer une deuxième pose.
    return { pos, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), roll: 0,
      fov: Math.min(78, 35 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
  }
  function installer(options = {}) {
    const racine = options.racine, doc = options.document || globalThis.document;
    const actif = options.actif === true;
    const geometrie = G();
    const mouvementReduit = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const slots = new Map(), libres = Array.from({ length: geometrie.PANNEAUX }, (_, i) => i);
    const sorties = [], voiture = [];
    const teintesInitiales = new WeakMap(), posesPneus = new Map(), gouttes = [], grainesPluie = hasardFixe(0xA6B2E);
    let detruit = false, proprietaire = false, moteur = null, decor = null, modele = null, dernierTrace = null, trace = null, circuitTrace = null;
    let framesMenu = 0, framesOverlay = 0, largeur = 0, hauteur = 0, pixelsLargeur = 0, pixelsHauteur = 0, meshes = 0, panneaux = 0, ecran = null, cameraVue = null;
    let erreur = null, enAttente = false, compteUploads = 0, fauteSignalee = false, cleImage = null;
    let cleConditions = null, saisonPresentee = null, conditionsPresentees = null, environnement = AMBIANCE, meteo = null, effetMeteo = null;
    let rotationTrace = -.24, tempsRotationTrace = null, prochaineRotationTrace = 0, traceFigee = false, traceAnimee = false;
    const etatVoiture = { p: [0, .045, 0], cap: 0, tangage: 0, roulis: 0, braquage: -.05, roule: 0, v: 0 };
    function suspendreRotationTrace() { tempsRotationTrace = null; prochaineRotationTrace = 0; traceAnimee = false; }
    doc?.addEventListener?.('visibilitychange', suspendreRotationTrace);
    function tenirRotationTrace(temps, visible, figee) {
      traceFigee = !!figee || !!mouvementReduit?.matches;
      if (!visible || traceFigee || doc?.hidden) { suspendreRotationTrace(); return; }
      traceAnimee = true;
      if (tempsRotationTrace === null || temps < tempsRotationTrace || temps - tempsRotationTrace > 250) {
        tempsRotationTrace = temps; prochaineRotationTrace = temps + 1000 / 24; return;
      }
      if (temps < prochaineRotationTrace) return;
      rotationTrace = (rotationTrace + (temps - tempsRotationTrace) / 1000 * .19) % (2 * Math.PI);
      tempsRotationTrace = temps; prochaineRotationTrace = temps + 1000 / 24;
    }
    function vue(toile = options.canvas) {
      const r = toile?.getBoundingClientRect?.() || racine?.getBoundingClientRect?.();
      return { x: r?.left || 0, y: r?.top || 0, width: r?.width || globalThis.innerWidth || 1672, height: r?.height || globalThis.innerHeight || 941 };
    }
    function contours() {
      if (typeof options.contours === 'function') return options.contours() || [];
      return Array.from(racine?.querySelectorAll?.('[data-fv-volume]') || [], (element, i) => {
        const r = element.getBoundingClientRect();
        return { id: element.id || 'fv-' + i, x: r.left, y: r.top, width: r.width, height: r.height, type: element.dataset.fvVolume, element, tyre: element.dataset.fvPneu };
      });
    }
    function descriptor(p, i) {
      const r = p.rect || p;
      const x = Number(p.x ?? r.x ?? r.left), y = Number(p.y ?? r.y ?? r.top), width = Number(p.width ?? r.width), height = Number(p.height ?? r.height);
      if (![x, y, width, height].every(Number.isFinite) || width <= 1 || height <= 1 || p.hidden) return null;
      return { ...p, id: p.id || p.element?.id || 'fv-' + i, x, y, width, height };
    }
    function selection(p) {
      const e = p.element, s = p.state;
      return p.actif || p.selected || s === 'selected' || s === 'active' || s?.selected || s?.active ||
        e?.getAttribute?.('aria-selected') === 'true' || e?.getAttribute?.('aria-checked') === 'true' || e?.matches?.(':checked') || !!e?.querySelector?.('input:checked');
    }
    function survol(p) {
      const e = p.element, s = p.state;
      return !!(s === 'hover' || s === 'focus' || s?.hover || s?.focus || e && (e === doc?.activeElement || e.contains?.(doc?.activeElement) || e.matches?.(':hover')));
    }
    function focus(p) {
      const e = p.element, s = p.state;
      return !!(s === 'focus' || s?.focus || e && (e === doc?.activeElement || e.contains?.(doc?.activeElement)));
    }
    function profondeurPanneau(p, pause, camera, v) {
      // Chaque couche garde sa projection CSS, mais les commandes passent
      // réellement devant les supports, eux-mêmes devant les grands fonds.
      const decoratif = p.element?.getAttribute?.('aria-hidden') === 'true';
      const conteneur = p.element?.tagName === 'FIELDSET' || p.type === 'panel' || p.type === 'panneau';
      const couche = Number.isFinite(p.layer) ? Math.max(0, Math.min(5, p.layer)) : decoratif ? 0 : conteneur ? 1 : 3;
      const relief = couche >= 3 && survol(p) ? .35 : 0, base = pause ? .115 : 1.8;
      const focale = v.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360)), q = 28 / focale;
      const devant = 1 - q / 2, derriere = (1 + q / 2) * (1 + .52 * q) / devant;
      // Le liseré entier reste derrière son dos ; les couches gardent 0,5 mm en pause, 5 mm en menu, survol compris.
      const intervalle = Math.min(3 * devant - 2 * derriere, derriere - .35 * devant);
      const pas = Math.max(pause ? .005 : .065, (base * (derriere - devant) + (pause ? .0005 : .005)) / Math.max(.2, intervalle));
      return base + (3 - couche - relief) * pas;
    }
    function mettreEnForme(p, renderer, epaisseur, projection) {
      let slot = slots.get(p.id);
      if (!slot) {
        if (!libres.length) throw new RangeError('Budget de volumes FerroView dépassé');
        slot = { numero: libres.shift(), cle: null, forme: null }; slots.set(p.id, slot);
      }
      const points = p.points?.map(q => [q[0] - p.x, q[1] - p.y]);
      const cle = JSON.stringify([p.width, p.height, p.radius || 0, points || null, epaisseur, projection]);
      if (cle !== slot.cle) {
        slot.forme = geometrie.ruban({ width: p.width, height: p.height, radius: p.radius, points, depth: epaisseur, projection });
        renderer.updateShape(geometrie.PREFIXE + 'panneau-' + slot.numero, geometrie.aplatir(slot.forme));
        slot.cle = cle; compteUploads++;
      }
      return slot;
    }
    function ajouterPanneau(p, renderer, camera, v, liste, pause) {
      const choisi = selection(p), survole = survol(p), focalise = focus(p);
      const profondeur = profondeurPanneau(p, pause, camera, v);
      const f = geometrie.cadre(p, camera, v, profondeur);
      const pixelsEpaisseur = Math.max(3, Math.min(28, Number(p.depth || p.profondeur) || (p.type === 'ribbon' ? 28 : 12)));
      const epaisseur = pixelsEpaisseur * f.unite;
      const projection = { ratio: pixelsEpaisseur * 2 * Math.tan((camera.fov || 60) * Math.PI / 360) / v.height,
        x: (p.x + p.width / 2 - (v.x || 0) - v.width / 2) / p.width,
        y: (v.height / 2 - p.y - p.height / 2 + (v.y || 0)) / p.height };
      const slot = mettreEnForme(p, renderer, pixelsEpaisseur, projection), forme = geometrie.PREFIXE + 'panneau-' + slot.numero;
      const cadre = slot.forme.cadre;
      // La lumière suit le même volume que le pointeur. Le focus garde un
      // liseré plus large et plus clair que la seule sélection, même sans halo.
      const contour = (focalise ? 3 : choisi || survole ? 2.3 : 1.6) * f.unite;
      const poser = (dimensions, distance, mat, color, emissive) => {
        const decalage = appliquer(f.matrice, cadre.centre.map((x, k) => x * dimensions[k]));
        liste.push({ shape: forme, p: camera.pos.map((x, k) => x + (f.p[k] - x) * distance + decalage[k]),
          s: dimensions.map((x, k) => x * cadre.taille[k]), r: f.r, mat, color, emissive, overlay: true, outdoor: true, surface: 'object' });
      };
      // Recul et échelle communs gardent le liseré aligné avec la face, sans deuxième silhouette décalée.
      const recul = (1 + .52 * projection.ratio) / (1 - .5 * projection.ratio);
      poser([(f.s[0] + contour * 2) * recul, (f.s[1] + contour * 2) * recul, epaisseur * recul], recul,
        0, focalise ? COULEURS.focus : choisi || survole ? COULEURS.ambre : COULEURS.bord, focalise ? 5 : choisi ? 3.2 : survole ? 1.8 : .12);
      poser([f.s[0], f.s[1], epaisseur], 1, 28, choisi || survole ? COULEURS.clair : COULEURS.graphite, 0);
    }
    function ajouterCurseur(p, renderer, camera, v, liste, pause) {
      ajouterPanneau(p, renderer, camera, v, liste, pause);
      const el = p.element, minimum = Number(el?.min) || 0, maximum = Number(el?.max) || 100;
      const valeur = Number(el?.value ?? p.value ?? minimum);
      const fraction = Math.max(0, Math.min(1, (valeur - minimum) / Math.max(.000001, maximum - minimum)));
      const largeurPoignee = Math.min(p.width, p.height * 68 / 35);
      const x = p.x + largeurPoignee / 2 + fraction * (p.width - largeurPoignee);
      const profondeur = profondeurPanneau(p, pause, camera, v) - (pause ? .002 : .025);
      if (fraction > 0) {
        const rail = { x: p.x + largeurPoignee / 2, y: p.y + p.height * .43, width: x - p.x - largeurPoignee / 2, height: Math.max(2, p.height * .14) };
        const f = geometrie.cadre(rail, camera, v, profondeur);
        liste.push({ shape: 'bevel', p: f.p, s: [f.s[0], f.s[1], f.unite * 2], r: f.r, mat: 0, color: COULEURS.ambre, emissive: .8, overlay: true, outdoor: true, surface: 'object' });
      }
      const rect = { x: x - largeurPoignee / 2, y: p.y - p.height * .035, width: largeurPoignee, height: p.height * 1.07 };
      const f = geometrie.cadre(rect, camera, v, profondeur - (pause ? .001 : .012));
      const rotation = geometrie.angles(matriceFois(f.matrice, euler(Math.PI / 2, 0, 0))), epaisseur = f.unite * 9;
      liste.push({ shape: 'cylinder', p: f.p, s: [f.s[0] + f.unite * 3, epaisseur, f.s[1] + f.unite * 3], r: rotation,
        mat: 0, color: COULEURS.ambre, emissive: survol(p) ? 1.1 : .6, overlay: true, outdoor: true, surface: 'object' });
      liste.push({ shape: 'cylinder', p: f.p.map((x, k) => x + f.matrice[2][k] * epaisseur * .13), s: [f.s[0], epaisseur, f.s[1]], r: rotation,
        mat: 18, color: [.27, .20, .14], emissive: .02, overlay: true, outdoor: true, surface: 'object' });
    }
    function ajouterPneu(p, camera, v, liste, pause) {
      const type = ['slicks', 'inter', 'pluie', 'neige'].includes(p.tyre) ? p.tyre : 'slicks';
      const forme = B.voiture?.ROUES_FORMES?.ar?.[type]?.[0];
      if (!forme) return;
      const profondeur = pause ? .105 : 1.7, choisi = !!selection(p);
      const f = geometrie.cadre(p, camera, v, profondeur);
      const cle = JSON.stringify([p.x - v.x, p.y - v.y, p.width, p.height, v.width, v.height, camera.fov, profondeur, choisi]);
      let pose = posesPneus.get(type);
      if (pose?.cle !== cle) {
        const focale = v.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360));
        const cx = (v.x || 0) + v.width / 2, cy = (v.y || 0) + v.height / 2;
        const largeur = p.width * (choisi ? 1.1 : 1.02), hauteur = p.height * (choisi ? .98 : .86);
        const gauche = (p.x + (p.width - largeur) / 2 - cx) / focale, droite = gauche + largeur / focale;
        const bas = (cy - p.y - p.height + 2) / focale, haut = bas + hauteur / focale;
        const sx = (p.x + p.width / 2 - cx) / focale, sy = (bas + haut) / 2;
        // Trois quarts vers le rayon de vue : la bande reste lisible même au bord de l'écran.
        const angle = Math.max(.12, Math.min(.48, .5 - .4 * Math.abs(sx)));
        const rotation = matriceFois(euler(Math.atan2(sy, Math.hypot(1, sx)), -Math.atan(sx), 0),
          matriceFois(euler(0, -angle, 0), euler(0, 0, -Math.PI / 2)));
        let g = Infinity, d = -Infinity, b = Infinity, h = -Infinity, z = -Infinity;
        // Les quatre plans du cadre bornent les vrais sommets ; même échelle sur les trois axes.
        for (const face of forme.tri) for (let i = 0; i < 3; i++) {
          const q = appliquer(rotation, face[i].map((x, k) => x * forme.taille[k]));
          g = Math.min(g, q[0] + gauche * q[2]); d = Math.max(d, q[0] + droite * q[2]);
          b = Math.min(b, q[1] + bas * q[2]); h = Math.max(h, q[1] + haut * q[2]); z = Math.max(z, q[2]);
        }
        const taille = Math.min(profondeur * (droite - gauche) / (d - g), profondeur * (haut - bas) / (h - b), (profondeur - .012) / Math.max(.000001, z));
        pose = { cle, rotation, taille, x: ((gauche + droite) * profondeur - taille * (g + d)) / 2, y: bas * profondeur - taille * b };
        posesPneus.set(type, pose);
      }
      const position = camera.pos.map((x, k) => x - f.matrice[2][k] * profondeur + f.matrice[0][k] * pose.x + f.matrice[1][k] * pose.y);
      liste.push({ shape: forme.nom, p: position, s: forme.taille.map(x => x * pose.taille), r: geometrie.angles(matriceFois(f.matrice, pose.rotation)), mat: 7,
        color: COULEURS.pneu, emissive: 0, overlay: true, outdoor: true, surface: 'object' });
    }
    function ajouterTrace(p, renderer, camera, v, liste, circuit) {
      if (!circuit) return;
      if (dernierTrace !== circuit) {
        if (circuitTrace !== circuit) {
          trace = geometrie.traceCircuit(circuit);
          circuitTrace = circuit;
        }
        for (const partie of geometrie.PARTIES_TRACE) {
          renderer.updateShape(geometrie.PREFIXE + 'trace-' + partie, geometrie.aplatir(trace[partie])); compteUploads++;
        }
        if (!trace.objets) trace.objets = trace.ile.arbres.flatMap(arbre => {
          const pose = { p: [arbre.p[0], arbre.p[1] + arbre.hauteur / 2, arbre.p[2]],
            s: [arbre.rayon * 2, arbre.hauteur, arbre.rayon * 2], r: [0, arbre.angle, 0], outdoor: true, surface: 'object' };
          const couleur = (arbre.essence === 'conifere' ? [.12, .19, .052] : [.19, .24, .055]).map(v => v * arbre.nuance);
          // Squelette Fine et bouquets du modèle lointain : la couronne complète
          // tient dans la miniature avec deux maillages par arbre, sans image.
          const objets = B.botanique?.modeles ? B.botanique.modeles(arbre.essence, 'high', pose,
            { variante: arbre.variante, couleur, ecorce: [.21, .145, .08] }).loin : [
              { ...pose, shape: 'cylinder', p: [arbre.p[0], arbre.p[1] + arbre.hauteur * .35, arbre.p[2]], s: [arbre.rayon * .19, arbre.hauteur * .70, arbre.rayon * .19], mat: 26, color: [.21, .145, .08] },
              { ...pose, shape: 'foliage', p: [arbre.p[0], arbre.p[1] + arbre.hauteur * .66, arbre.p[2]], s: [arbre.rayon * 2, arbre.hauteur * .68, arbre.rayon * 2], mat: 27, color: couleur }
            ];
          return objets.map(o => ({ ...o, sourceP: o.p.slice(), sourceS: o.s.slice(), sourceR: euler(...o.r),
            sourceColor: o.color.slice(), persistant: arbre.essence === 'conifere', overlay: true }));
        });
        dernierTrace = circuit;
      }
      // Tourner autour de l'axe propre du plateau avant de l'incliner : la face
      // supérieure reste tournée vers la caméra pendant toute la rotation.
      const f = geometrie.cadre(p, camera, v, 6), local = matriceFois(euler(.32, 0, -.04), euler(0, rotationTrace, 0)), rotation = matriceFois(f.matrice, local);
      const points = trace.cadrage.map(pt => appliquer(local, pt));
      const cadre = geometrie.cadreVolume(points, camera, v, p, 6, 14), echelle = cadre.echelle, position = cadre.p;
      const profil = B.saisons?.profil(saisonPresentee || 'ete', circuit.theme || 'foret');
      const sol = profil && B.saisons?.teinte ? B.saisons.teinte(profil, 'sol', [.24, .27, .095], 0, 0) : [.24, .27, .095];
      for (const [partie, mat, color] of [['base', 0, [.14, .10, .065]], ['roches', 23, [.29, .25, .19]],
        ['terrain', 25, sol], ['socle', 23, [.18, .13, .067]], ['bordures', 25, sol], ['route', 21, [.09, .078, .061]], ['liseres', 0, COULEURS.ambre]]) {
        liste.push({ shape: geometrie.PREFIXE + 'trace-' + partie, p: position, s: [echelle, echelle, echelle], r: geometrie.angles(rotation), mat, color, overlay: true, outdoor: true, surface: 'object' });
      }
      liste.at(-1).emissive = 1.2;
      for (const objet of trace.objets) {
        const pos = appliquer(rotation, objet.sourceP);
        objet.p = position.map((x, k) => x + pos[k] * echelle);
        objet.s = objet.sourceS.map(x => x * echelle);
        objet.r = geometrie.angles(matriceFois(rotation, objet.sourceR));
        if (trace.saisonArbres !== saisonPresentee) objet.color = objet.mat === 27 && profil && B.saisons?.teinte
          ? B.saisons.teinte(profil, objet.persistant ? 'feuillage-persistant' : 'feuillage-caduque', objet.sourceColor, objet.sourceP[0], objet.sourceP[2]) : objet.sourceColor.slice();
        liste.push(objet);
      }
      trace.saisonArbres = saisonPresentee;
    }
    function volumes(renderer, camera, v, liste, circuit, pause, elements) {
      const presents = new Set(elements.map(p => p.id));
      for (const [id, slot] of slots) if (!presents.has(id)) { libres.push(slot.numero); slots.delete(id); }
      panneaux = elements.length;
      for (const p of elements) {
        if (p.x + p.width < v.x || p.x > v.x + v.width || p.y + p.height < v.y || p.y > v.y + v.height) continue;
        if (p.type === 'slider' || p.type === 'curseur') ajouterCurseur(p, renderer, camera, v, liste, pause);
        else if (p.type === 'tyre' || p.type === 'pneu') ajouterPneu(p, camera, v, liste, pause);
        else if (p.type === 'circuit') ajouterTrace(p, renderer, camera, v, liste, circuit);
        else ajouterPanneau(p, renderer, camera, v, liste, pause);
      }
    }
    function conditions(etat) {
      const k = etat.conditions || etat.reglages || {}, saison = B.saisons?.normaliser(k.saison) || k.saison || 'ete';
      const moment = B.ambiance?.normaliser(k.moment) || k.moment || 'jour';
      const cle = [saison, moment, k.meteo || 'soleil', k.forcePluie || 'forte', k.mReelle?.pluie, k.mReelle?.nuage, k.mReelle?.mouille, k.mReelle?.neige].join('|');
      if (cle === cleConditions) return false;
      cleConditions = cle;
      const profil = B.saisons?.profil(saison, 'foret');
      meteo = B.meteo?.depuisReel(k.mReelle) || B.meteo?.pour(k.meteo) || B.meteo?.initial(0xFE22013, saison) || { pluie: 0, nuage: .12, mouille: 0, eclair: 0 };
      if (!k.mReelle && k.meteo === 'pluie') meteo.pluie = B.conditionsCourse?.FORCES_PLUIE?.[k.forcePluie] ?? .75;
      // Le menu présente l'état déjà humide annoncé par la météo choisie ; il
      // n'avance aucune horloge de course pour obtenir cette chaussée.
      meteo.mouille = k.mReelle ? meteo.mouille : Math.max(0, Math.min(1, meteo.pluie * .95));
      meteo.precipitationsNeige = !!(profil?.neige || k.mReelle?.neige);
      effetMeteo = B.meteo?.ambiance(meteo) || { pluie: meteo.pluie, nuage: meteo.nuage, mouille: meteo.mouille, eclair: 0 };
      const base = profil && B.saisons?.atmosphere ? B.saisons.atmosphere(profil, AMBIANCE) : { ...AMBIANCE };
      let presentation = { palette: 'saison', repereSecondes: null, facteurBrume: 1, nuageColorimetrique: false };
      if (B.ambiance?.creer && B.ambiance?.appliquer) {
        const ambiance = B.ambiance.creer(base, false);
        B.ambiance.appliquer(ambiance, moment, moment === 'cycle' ? 115 : 0, undefined, meteo.nuage);
        environnement = ambiance.atmosphere;
        presentation = { palette: moment, repereSecondes: moment === 'cycle' ? 115 : null, facteurBrume: 1, nuageColorimetrique: true };
        const orSoir = B.ambiance.REPERES?.find(repere => repere[1] === 'orSoir')?.[0];
        if (moment === 'crepuscule' && Number.isFinite(orSoir)) {
          // Palette native réservée à ce décor de présentation ; la direction basse
          // reste celle du crépuscule choisi. La météo réelle reste transmise à draw,
          // sans ajouter ici la diffusion nuageuse qui neutralise cette heure dorée.
          const direction = environnement.sunDirection.slice();
          B.ambiance.appliquer(ambiance, 'cycle', orSoir);
          environnement = { ...ambiance.atmosphere, sunDirection: direction, fogDensity: ambiance.atmosphere.fogDensity * .55 };
          presentation = { palette: 'orSoir', repereSecondes: orSoir, facteurBrume: .55, nuageColorimetrique: false };
        }
      } else environnement = base;
      if (saison !== saisonPresentee && decor && profil && B.saisons?.teinte) {
        for (const objet of decor) {
          const famille = objet.mat === 25 ? 'sol' : objet.mat === 27 ? (objet.shape.includes('conifere') ? 'feuillage-persistant' : 'feuillage-caduque') : null;
          if (!famille) continue;
          if (!teintesInitiales.has(objet)) teintesInitiales.set(objet, objet.color.slice());
          objet.color = B.saisons.teinte(profil, famille, teintesInitiales.get(objet), objet.p[0], objet.p[2]);
        }
      }
      saisonPresentee = saison;
      conditionsPresentees = { saison, moment, meteo: k.meteo || 'aleatoire', forcePluie: k.forcePluie || 'forte', pluie: meteo.pluie, mouille: meteo.mouille, neige: meteo.precipitationsNeige, presentation };
      return true;
    }
    function prendre(renderer, etat) {
      if (!decor) decor = decorPresentation();
      const change = conditions(etat);
      if (proprietaire && moteur === renderer) {
        if (change) renderer.setWorld(decor, [], environnement, { staticBounds: true, immutable: true });
        return;
      }
      renderer.setNappes([], { immutable: true }); renderer.setLots([], { immutable: true });
      renderer.setWorld(decor, [], environnement, { staticBounds: true, immutable: true });
      renderer.resize(etat.profil?.rendu?.resolution || 'high');
      moteur = renderer; proprietaire = true;
    }
    function precipitations(camera, temps, liste) {
      if (!(meteo?.pluie > 0)) return;
      const neige = meteo.precipitationsNeige, nombre = Math.min(192, Math.ceil(40 + meteo.pluie * 152));
      const axes = geometrie.axes(camera), tan = Math.tan(camera.fov * Math.PI / 360), aspect = largeur / hauteur;
      for (let i = 0; i < nombre; i++) {
        let goutte = gouttes[i];
        if (!goutte) {
          goutte = { u: grainesPluie(), v: grainesPluie(), distance: 3 + grainesPluie() * 20,
            objet: { shape: 'box', p: [0, 0, 0], s: [1, 1, 1], r: [.12, 0, -.11], fx: true, alpha: .23, color: [.72, .77, .78], emissive: .1, outdoor: true } };
          gouttes.push(goutte);
        }
        const profondeur = goutte.distance, champ = profondeur * tan;
        const x = (goutte.u * 2 - 1) * champ * aspect;
        const phase = ((goutte.v + temps * (neige ? .055 : .48) / (1 + profondeur * .08)) % 1 + 1) % 1;
        const y = (1 - phase * 2) * champ;
        const o = goutte.objet;
        for (let k = 0; k < 3; k++) o.p[k] = camera.pos[k] + axes.forward[k] * profondeur + axes.right[k] * x + axes.up[k] * y;
        o.shape = neige ? 'sphere' : 'box';
        o.s[0] = o.s[2] = neige ? .018 : .006;
        o.s[1] = neige ? .018 : .12 + profondeur * .008;
        o.alpha = neige ? .54 : .13 + meteo.pluie * .18;
        liste.push(o);
      }
    }
    function liberer(renderer, restaurer) {
      if (!proprietaire) return false;
      proprietaire = false; cleImage = null; suspendreRotationTrace();
      if (typeof restaurer === 'function') restaurer(renderer || moteur);
      moteur = null;
      return true;
    }
    function confirmer(renderer, etat = {}) {
      if (!enAttente || detruit) return;
      enAttente = false;
      if (etat.mode === 'overlay') framesOverlay++; else framesMenu++;
      erreur = null;
      if (racine?.dataset) racine.dataset.fvRendu = 'pret';
    }
    function frame(etat = {}) {
      if (!actif || detruit || !etat.renderer || etat.renderer.stats?.contextLost || etat.renderer.stats?.deviceLost) return false;
      const renderer = etat.renderer, pause = etat.mode === 'overlay';
      const v = vue(etat.canvas);
      largeur = v.width; hauteur = v.height; ecran = etat.ecran;
      pixelsLargeur = etat.canvas?.width || options.canvas?.width || 0; pixelsHauteur = etat.canvas?.height || options.canvas?.height || 0;
      const circuitVisible = etat.ecran === 'preparation' && Number(etat.etape) === 0;
      const conditionsVisibles = etat.ecran === 'preparation' && Number(etat.etape) === 1;
      const pilotageVisible = etat.ecran === 'reglages' && etat.ongletReglages === 'r-pilotage';
      const camera = pause ? etat.camera : cameraPresentation(circuitVisible ? 'circuit' : conditionsVisibles ? 'conditions' : pilotageVisible ? 'pilotage' : etat.ecran, largeur, hauteur);
      if (!camera) return false;
      cameraVue = { pos: camera.pos.slice(), yaw: camera.yaw, pitch: camera.pitch, fov: camera.fov };
      try {
        if (typeof renderer.updateShape !== 'function') throw new Error('Mise à jour des volumes FERRO indisponible');
        const liste = pause ? etat.objets : sorties;
        if (!liste) return false;
        const elements = contours().map(descriptor).filter(Boolean);
        tenirRotationTrace(Number(etat.temps) || 0, !pause && circuitVisible && elements.some(p => p.type === 'circuit'), etat.traceFigee);
        const temps = mouvementReduit?.matches ? 0 : Math.max(0, Number(etat.temps) || 0) / 1000 % 360;
        const depart = pause ? liste.length : 0;
        let cle = null;
        if (!pause) {
          prendre(renderer, etat);
          cle = JSON.stringify([ecran, etat.etape, etat.circuitIndex, circuitVisible ? rotationTrace : null, etat.pageTitre, etat.ongletReglages, cleConditions, v, etat.canvas?.width, etat.canvas?.height,
            etat.profil?.rendu, etat.profil?.effets, meteo?.pluie > 0 && !mouvementReduit?.matches ? Math.floor(temps * 24) : 0,
            elements.map(p => [p.id, p.x, p.y, p.width, p.height, p.layer, p.points, !!selection(p), !!survol(p), !!focus(p), p.element?.value])]);
          // Une scène sèche immobile ne repasse pas sur le GPU au repos. Les
          // précipitations sont bornées à 24 images/s et figées en mouvement réduit.
          if (cleImage === cle && (!circuitVisible || dernierTrace === etat.circuit)) return false;
          liste.length = 0;
          if (!circuitVisible) {
            if (!modele && B.voiture) {
              modele = B.voiture.modele({ couleur: [.82, .055, .025], seconde: [.90, .88, .78], casque: [.90, .85, .73], combinaison: [.84, .075, .025], numero: 1, pneus: 'slicks' }, { peintureSRVB: true });
              B.voiture.poser(modele, etatVoiture, voiture, { detail: 'complet', rouesDetail: 1 });
            }
            liste.push(...voiture);
          }
        } else camera.overlayNear = Math.min(camera.overlayNear || camera.near || .04, .008);
        if (!pause) precipitations(camera, temps, liste);
        volumes(renderer, camera, v, liste, etat.circuit, pause, elements);
        meshes = liste.length - depart;
        enAttente = meshes > 0;
        if (!pause) {
          const ombres = etat.profil?.effets?.ombres ?? true;
          // Même choix que B.ombres.preparer pour le profil résolu, sans sa tuile de proximité.
          const pcss = etat.profil?.effets?.pcss || (etat.profil?.palier === 'high' && B.ombres?.reglages?.pcssFine);
          renderer.draw(camera, liste, { time: temps, weather: effetMeteo,
            shadows: ombres, shadowMapScale: etat.profil?.rendu?.shadowMapScale, penombre: ombres ? pcss ? 'pcss' : 'meteo' : null,
            sunOnly: true, msaa: etat.profil?.rendu?.msaa === undefined || etat.profil.rendu.msaa === 4,
            reflections: !!meteo?.mouille && (etat.profil?.effets?.reflets ?? !['non', 'off'].includes(etat.reglages?.reflets)),
            torch: false, bloom: etat.profil?.effets?.halo ?? true, brightness: 1, adaptive: false, photo: 1 });
          confirmer(renderer, { mode: 'menu' });
          cleImage = cle;
        }
        return enAttente || !pause && meshes > 0;
      } catch (e) {
        enAttente = false; erreur = String(e?.message || e);
        if (racine?.dataset) delete racine.dataset.fvRendu;
        if (!fauteSignalee) { console.warn('FerroView : le menu garde son rendu DOM.', erreur); fauteSignalee = true; }
        return false;
      }
    }
    function invalider() { for (const slot of slots.values()) slot.cle = null; dernierTrace = null; cleImage = null; }
    function detruire() {
      detruit = true; sorties.length = voiture.length = 0; slots.clear(); posesPneus.clear(); decor = modele = trace = circuitTrace = null;
      doc?.removeEventListener?.('visibilitychange', suspendreRotationTrace);
      if (racine?.dataset) delete racine.dataset.fvRendu;
    }
    function stats() {
      const { presentation, ...conditionsObservees } = conditionsPresentees || {};
      return { actif: actif && !detruit, proprietaire, framesMenu, framesOverlay, backend: moteur?.stats?.backend || options.renderer?.stats?.backend || null,
        width: largeur, height: hauteur, renderWidth: pixelsLargeur, renderHeight: pixelsHauteur, meshes, panneaux, formesReservees: actif ? geometrie.PANNEAUX + geometrie.PARTIES_TRACE.length : 0, uploads: compteUploads,
        ecran, camera: cameraVue, mouvementReduit: !!mouvementReduit?.matches, conditions: conditionsPresentees ? conditionsObservees : null,
        // Valeurs locales fournies à setWorld/draw, jamais l'atmosphère de la course
        // qui reprend le renderer, notamment derrière le menu Pause.
        atmospherePresentation: proprietaire && !detruit ? { source: 'presentation', ...presentation,
          sunDirection: environnement.sunDirection.slice(), sunColor: environnement.sunColor.slice(), ambient: environnement.ambient.slice(),
          skyTop: environnement.skyTop.slice(), skyBottom: environnement.skyBottom.slice(), fog: environnement.fog.slice(),
          fogDensity: environnement.fogDensity, night: environnement.night || 0, meteo: effetMeteo && { ...effetMeteo } } : null,
        erreur, trace: trace ? { points: trace.source.n, reliefMetres: trace.source.altitudeMax - trace.source.altitudeMin,
          diametreMetres: trace.source.diametre, echelleAltitude: 1, rotation: rotationTrace, pause: traceFigee, animee: traceAnimee,
          presentationRoute: { ...trace.presentationRoute },
          ile: { origineSol: trace.ile.origineSol, triangles: trace.ile.triangles, arbres: trace.ile.arbres.length, budgetArbres: trace.ile.budgetArbres,
            facteurArbres: trace.ile.facteurArbres } } : null };
    }
    return { frame, confirmer, liberer, invalider, detruire, stats };
  }
  B.ferroviewScene = { installer };
})(globalThis.BITUME = globalThis.BITUME || {});
