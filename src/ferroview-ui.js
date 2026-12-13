/* FERROVIEW — disposition des vrais contrôles de BITUME, réservée à ?menus=ferroview.
 * Les maquettes restent des références documentaires : aucun pixel importé ici.
 * Les faces et les volumes sont confiés à ferroview-scene ; le DOM garde la saisie.
 */
(function (B) {
  'use strict';
  const LARGEUR = 1672, HAUTEUR = 941, INSTALLATIONS = new WeakMap();
  const TYPES = { ribbon: 'ruban', panel: 'panneau', button: 'bouton', slider: 'curseur', tyre: 'pneu', circuit: 'circuit' };
  const NOMS = Object.fromEntries(Object.entries(TYPES).map(([a, b]) => [b, a]));

  function installer(racine, options = {}) {
    if (!racine || !racine.ownerDocument) return null;
    if (INSTALLATIONS.has(racine)) return INSTALLATIONS.get(racine);
    const doc = racine.ownerDocument, vue = doc.defaultView;
    const actif = options.actif !== false && (options.actif === true || new URLSearchParams(vue.location?.search || '').get('menus') === 'ferroview');
    if (!actif) return Object.freeze({ update() {}, panels: () => [], dispose() {} });
    const $ = id => doc.getElementById(id), ajouts = [], attributs = new Map(), textes = new Map(), deplacements = [], ecoutes = [];
    const volumes = new Map(), pagesMasquees = new Map();
    let detruit = false, etat = {}, grand = false, dimensions = '', prochainId = 0;

    function attribut(el, nom, valeur) {
      if (!el) return;
      const v = valeur == null ? null : String(valeur);
      if (el.getAttribute(nom) === v) return;
      if (!attributs.has(el)) attributs.set(el, new Map());
      const avant = attributs.get(el); if (!avant.has(nom)) avant.set(nom, el.getAttribute(nom));
      if (v == null) el.removeAttribute(nom); else el.setAttribute(nom, v);
    }
    function classe(el, nom) { if (el && !el.classList.contains(nom)) attribut(el, 'class', (el.className + ' ' + nom).trim()); }
    function texte(el, valeur) {
      if (!el || el.textContent === valeur) return;
      if (!textes.has(el)) textes.set(el, el.textContent);
      el.textContent = valeur;
    }
    function ajouter(parent, balise, classeCss, contenu, id) {
      if (!parent) return null;
      const el = doc.createElement(balise); el.className = classeCss;
      // Le navigateur sait activer <summary> ; tabindex le rend aussi visible
      // au parcours existant à la manette, qui recense [tabindex].
      if (balise === 'summary') el.tabIndex = 0;
      if (id) el.id = id;
      if (contenu) el.textContent = contenu;
      parent.append(el); ajouts.push(el); return el;
    }
    function ecouter(el, nom, fn) {
      if (!el) return; el.addEventListener(nom, fn); ecoutes.push(() => el.removeEventListener(nom, fn));
    }
    // Pictogrammes de construction, sans police d'icônes ni ressource image.
    // Tous les sommets et tracés sont définis ici ; le SVG reste transparent
    // aux événements pour que le contrôle DOM d'origine soit toujours ciblé.
    function icone(parent, nom) {
      if (!parent) return;
      const ns = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'fv-icone fv-icone-' + nom); svg.setAttribute('viewBox', '0 0 64 64');
      svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
      function forme(tag, attrs, cible = svg) {
        const el = doc.createElementNS(ns, tag);
        for (const [cle, val] of Object.entries(attrs)) el.setAttribute(cle, String(val));
        cible.append(el); return el;
      }
      const trait = { fill: 'none', stroke: 'currentColor', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      function drapeau(cible = svg) {
        forme('path', { d: 'M16 10L5 58', ...trait, 'stroke-width': 2.6 }, cible);
        const point = (i, j) => [18 + 9 * i - 2 * j, 13 + 9 * j + Math.sin(i * 1.45) * 2.8];
        for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
          const pts = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
          forme('polygon', { points: pts.map(p => p.join(',')).join(' '), fill: 'currentColor', opacity: (i + j) % 2 ? .12 : 1 }, cible);
        }
        const haut = Array.from({ length: 5 }, (_, i) => point(i, 0));
        const bas = Array.from({ length: 5 }, (_, i) => point(4 - i, 3));
        forme('polygon', { points: [...haut, ...bas].map(p => p.join(',')).join(' '), ...trait, 'stroke-width': 1.1 }, cible);
      }
      if (nom === 'drapeau') drapeau();
      else if (nom === 'drapeaux') {
        drapeau(forme('g', { transform: 'translate(4 6) rotate(-29 27 29) scale(.79)' }));
        drapeau(forme('g', { transform: 'translate(62 6) scale(-.79 .79) rotate(-29 27 29)' }));
      } else if (nom === 'personnes') {
        forme('circle', { cx: 23, cy: 19, r: 8, fill: 'currentColor' });
        forme('circle', { cx: 44, cy: 20, r: 7, fill: 'currentColor' });
        forme('path', { d: 'M7 47V40C7 31 14 29 23 29S39 31 39 40V47ZM39 32C42 29 47 29 51 31C57 34 59 38 59 46H43V40C43 37 42 34 39 32Z', fill: 'currentColor' });
      } else if (nom === 'engrenage') {
        const p = [];
        for (let dent = 0; dent < 10; dent++) for (let j = 0; j < 4; j++) {
          const a = (dent + j / 4) * Math.PI / 5 - Math.PI / 2, r = j === 1 || j === 2 ? 28 : 22;
          p.push([32 + Math.cos(a) * r, 32 + Math.sin(a) * r]);
        }
        forme('path', { d: 'M' + p.map(v => v.map(n => n.toFixed(2)).join(',')).join('L') + 'ZM43 32A11 11 0 1 0 21 32A11 11 0 1 0 43 32Z', fill: 'currentColor', 'fill-rule': 'evenodd' });
      } else if (nom === 'feuille') {
        forme('path', { d: 'M30 58L32 43L18 48L20 40L6 31L16 28L11 17L23 23L27 10L32 19L39 4L42 23L54 18L49 30L59 34L45 40L46 48L35 43L33 59Z', fill: 'currentColor' });
      } else if (nom === 'soleil') {
        forme('path', { d: 'M5 49H59M16 43A16 16 0 0 1 48 43Z', ...trait });
        for (let i = 0; i <= 6; i++) {
          const a = Math.PI + i * Math.PI / 6;
          forme('line', { x1: 32 + Math.cos(a) * 24, y1: 43 + Math.sin(a) * 24, x2: 32 + Math.cos(a) * 30, y2: 43 + Math.sin(a) * 30, ...trait });
        }
      } else if (nom === 'pluie') {
        forme('path', { d: 'M15 40C2 40 1 24 14 22C15 13 23 10 29 14C35 3 51 9 51 20C64 22 62 40 49 40Z', ...trait });
        forme('path', { d: 'M17 48L12 57M32 48L27 57M47 48L42 57', ...trait });
      } else if (nom === 'goutte') {
        forme('path', { d: 'M32 5C28 18 15 29 15 40C15 62 49 62 49 40C49 29 36 17 32 5ZM25 37C22 43 24 48 30 49', ...trait });
      } else if (nom === 'boite') {
        forme('path', { d: 'M17 11L9 51M35 10L27 50M53 9L45 49M13 31L49 29', ...trait, 'stroke-width': 5 });
      } else if (nom === 'volant') {
        forme('circle', { cx: 32, cy: 32, r: 25, ...trait });
        forme('circle', { cx: 32, cy: 33, r: 5, fill: 'currentColor' });
        forme('path', { d: 'M10 25C21 19 43 19 54 25M10 28L25 31M39 31L54 28M28 39L25 55M36 39L39 55', ...trait });
      } else if (nom === 'camera') {
        forme('rect', { x: 4, y: 17, width: 35, height: 29, rx: 3, fill: 'currentColor' });
        forme('path', { d: 'M43 24L59 16V48L43 40Z', fill: 'currentColor' });
      } else if (nom === 'lecture') {
        forme('path', { d: 'M16 9Q13 7 13 12V52Q13 57 17 54L51 34Q55 32 51 29Z', fill: 'currentColor' });
      } else if (nom === 'actualiser') {
        forme('path', { d: 'M51 22A21 21 0 0 0 13 20M13 42A21 21 0 0 0 51 44M51 9V23H38M13 55V41H26', ...trait });
      }
      parent.append(svg); ajouts.push(svg);
    }
    function deplacer(el, destination) {
      if (!el || !destination) return;
      const repere = doc.createComment('ferroview : emplacement conservé'); el.before(repere);
      deplacements.push({ el, repere }); destination.append(el);
    }
    function volume(el, type, extra = {}) {
      if (!el) return el;
      attribut(el, 'data-fv-volume', TYPES[type] || type);
      volumes.set(el, { id: el.id || 'fv-volume-' + (++prochainId), type, ...extra });
      if (el.tagName === 'BUTTON' && extra.points) {
        attribut(el, 'data-fv-contour', 'oui');
        contourPointer(el, extra.points);
      }
      if (extra.tyre) attribut(el, 'data-fv-pneu', extra.tyre);
      return el;
    }
    function contourPointer(el, points) {
      const polygone = 'polygon(' + points.map(([x, y]) => (100 * x).toFixed(6) + '% ' + (100 * y).toFixed(6) + '%').join(',') + ')';
      if (el.style.getPropertyValue('--fv-contour') === polygone) return;
      if (!attributs.has(el)) attributs.set(el, new Map());
      const avant = attributs.get(el); if (!avant.has('style')) avant.set('style', el.getAttribute('style'));
      el.style.setProperty('--fv-contour', polygone);
    }
    function cadrerDecor(el, boite) {
      el.style.cssText = 'left:' + boite[0] + 'px;top:' + boite[1] + 'px;width:' + boite[2] + 'px;height:' + boite[3] + 'px';
    }
    function decor(parent, id, boite, points, type = 'ribbon') {
      const el = ajouter(parent, 'div', 'fv-decoration fv-' + id, '', 'fv-' + id);
      el.setAttribute('aria-hidden', 'true');
      cadrerDecor(el, boite);
      const couche = { 'reglages-tete': 1, 'camera-tete': 1, 'camera-milieu': 1.4, 'camera-bas': 1.8 }[id] || 0;
      return volume(el, type, { points, layer: couche });
    }
    // Contours normalisés, parcourus dans le même sens. La scène en fait des
    // carènes biseautées ; les rectangles DOM restent la source du cadrage.
    // Seuls les boutons adoptent le contour au pointeur : les panneaux, labels
    // et champs qu'ils contiennent gardent leur saisie et leur focus natifs.
    const rubanGauche = [[0,.38],[.06,.19],[.17,.07],[.35,.02],[.74,0],[.94,.03],[1,.12],[.98,.35],[.94,.53],[.77,.57],[.5,.63],[.23,.78],[.07,.93],[0,1]];
    const onglet = [[.08,.06],[.37,0],[.95,.03],[1,.13],[.91,.87],[.85,.97],[.04,1],[0,.86],[.04,.33]];
    const fondPilotage = [[0,.18],[.03,.07],[.11,.01],[.7,0],[.97,.02],[1,.08],[.94,.32],[.92,.48],[.94,.65],[.96,.88],[.93,.96],[.85,1],[.62,.94],[.3,.9],[.12,.91],[.03,.96],[0,1]];
    const bandeCondition = [[0,.47],[.04,.25],[.1,.1],[.22,.02],[.65,0],[.91,.04],[1,.17],[.99,.4],[.96,.74],[.94,.86],[.84,.89],[.6,.84],[.36,.86],[.17,.92],[.05,1],[0,1]];
    const bandePneus = [[0,.12],[.15,.02],[.47,0],[.84,.04],[.97,.16],[1,.28],[.98,.65],[.96,.82],[.89,.92],[.66,1],[.37,.96],[.11,.88],[0,.79]];
    const pied = [[0,.4],[.05,.15],[.15,0],[.31,.02],[.53,.14],[.75,.22],[.88,.39],[1,.84],[1,1],[0,1]];
    // Un même support relie les quatre onglets. Son contour suit leurs deux
    // dispositions, dans le repère logique 1672 × 941, derrière les boutons.
    const boiteTetePrepa = [-70, 25, 1710, 310], boitePiedCircuit = [-80, 640, 1830, 341], boitePiedPrepa = [-80, 660, 1830, 390];
    const normaliser = (boite, points) => points.map(([x, y]) => [(x - boite[0]) / boite[2], (y - boite[1]) / boite[3]]);
    const teteCircuit = normaliser(boiteTetePrepa, [
      [-70,277],[-18,228],[30,197],[86,176],[146,161],[217,151],[302,139],[396,120],
      [491,100],[592,84],[699,74],[812,69],[925,68],[1039,70],[1153,76],[1267,86],
      [1381,101],[1493,119],[1574,135],[1584,149],[1580,170],[1568,194],[1553,204],
      [1510,204],[1450,195],[1333,179],[1214,167],[1093,159],[971,155],[849,157],
      [728,166],[610,179],[497,196],[442,205],[413,196],[367,185],[301,176],[219,170],
      [145,178],[78,199],[17,242],[-36,291],[-70,320]
    ]);
    const teteConditions = normaliser(boiteTetePrepa, [
      [-70,270],[-10,197],[42,162],[98,141],[159,128],[234,123],[313,114],[396,97],
      [490,75],[580,55],[684,44],[810,35],[938,29],[1070,27],[1201,29],[1326,37],
      [1443,49],[1544,66],[1613,83],[1630,92],[1616,124],[1592,135],[1524,126],
      [1420,114],[1300,109],[1182,108],[1054,107],[924,109],[802,113],[685,120],
      [570,132],[468,145],[371,158],[290,162],[221,164],[155,166],[100,182],[57,213],
      [22,258],[4,307],[-70,330]
    ]);
    // Le pied Circuit passe sous les jauges vers y=790. Seule son extrémité
    // droite remonte pour porter Conditions ; il ne traverse plus le tracé.
    const piedCircuit = normaliser(boitePiedCircuit, [
      [-80,900],[-35,852],[10,818],[65,798],[133,786],[215,784],[320,789],[452,795],
      [599,798],[749,795],[902,787],[1051,776],[1191,759],[1322,736],[1445,708],
      [1559,678],[1665,649],[1750,640],[1750,751],[1672,810],[1594,845],[1491,867],
      [1367,881],[1229,891],[1076,900],[910,906],[737,910],[561,912],[400,914],
      [257,913],[149,925],[62,947],[-20,978],[-80,981]
    ]);

    attribut(racine, 'data-fv-ui', 'oui');
    for (const id of ['titre', 'preparation', 'reglages', 'pause']) classe($(id), 'fv-ecran');
    const titre = $('titre'), preparation = $('preparation'), reglages = $('reglages'), pause = $('pause');
    ajouter(titre, 'p', 'fv-sous-marque', 'COURSE PROCÉDURALE');
    for (const parent of [preparation, reglages, pause]) ajouter(parent, 'p', 'fv-logo', 'BITUME');
    const sousPrepa = ajouter(preparation, 'p', 'fv-sous-marque', 'CHOISIR LE CIRCUIT');
    const aideTitre = ajouter(titre, 'p', 'fv-aide-bas', 'Entrée · Choisir     Échap · Retour');
    const aidePause = ajouter(pause, 'p', 'fv-aide-bas', 'Échap · Reprendre');
    for (const parent of [titre, preparation, reglages, pause]) ajouter(parent, 'small', 'fv-signature-moteur', 'FERRO');
    decor(titre, 'titre-pied', [-50, 836, 1090, 170], pied);
    decor(pause, 'pause-pied', [-35, 848, 770, 160], pied);
    const tetePreparation = decor(preparation, 'preparation-tete', boiteTetePrepa, teteCircuit);
    const titres = titre?.querySelectorAll('#titre-modes > button') || [];
    for (const el of titres) volume(el, el.dataset.pageTitre === 'accueil' ? 'ribbon' : 'button', { points: el.dataset.pageTitre === 'accueil' ? rubanGauche : onglet });
    for (const el of racine.querySelectorAll('#preparation [data-menu-tab], #reglages [data-menu-tab]')) volume(el, 'button', { points: onglet });
    for (const id of ['b-suivant', 'b-depart', 'p-apercu-prec', 'p-apercu-suiv']) volume($(id), 'button', { points: onglet, primary: id === 'b-suivant' || id === 'b-depart' });
    // Le gel du tracé est un interrupteur, pas une carte sous toute la phrase.
    // Les deux volumes sont voisins du bouton : menuArcade garde le droit de
    // réécrire son texte sans détruire le rail ou la poignée de présentation.
    const rotation = $('p-rotation');
    for (const [nom, rayon, couche] of [['rail', 18, 3], ['poignee', 14, 4]]) {
      const morceau = ajouter($('p-piste'), 'i', 'fv-rotation-' + nom, '', 'fv-rotation-' + nom);
      morceau?.setAttribute('aria-hidden', 'true');
      volume(morceau, 'button', { radius: rayon, depth: 5, layer: couche, stateSource: nom === 'poignee' ? rotation : null });
    }
    const piedPreparation = decor(preparation, 'preparation-pied', boitePiedCircuit, piedCircuit);
    volume($('p-trace-3d'), 'circuit');
    const voisinGauche = ajouter($('p-piste'), 'p', 'fv-voisin fv-voisin-gauche', '', 'fv-circuit-precedent');
    const voisinDroite = ajouter($('p-piste'), 'p', 'fv-voisin fv-voisin-droite', '', 'fv-circuit-suivant');
    // Le catalogue complet garde ses boutons, catégories et gestionnaires.
    const catalogue = preparation?.querySelector('.catalogue-circuits');
    const tiroirCircuits = ajouter($('p-piste'), 'details', 'fv-catalogue', '', 'fv-catalogue');
    ajouter(tiroirCircuits, 'summary', '', 'Tous les circuits');
    deplacer(catalogue, tiroirCircuits);

    // Conditions : les choix restent les radios natifs existants. Le sélecteur
    // compact d'intensité déclenche exactement le clic du radio correspondant.
    for (const id of ['o-tours', 'o-difficulte', 'o-saison', 'o-moment', 'o-meteo']) {
      const fs = $(id); volume(fs, id === 'o-tours' || id === 'o-difficulte' ? 'panel' : 'ribbon', { points: id === 'o-tours' || id === 'o-difficulte' ? onglet : bandeCondition });
      for (const label of fs?.querySelectorAll('label') || []) volume(label, 'button', { points: onglet });
    }
    const force = $('p-force-pluie');
    const selectForce = ajouter(force, 'select', 'fv-force-pluie', '', 'fv-pluie-intensite');
    if (selectForce) {
      selectForce.setAttribute('aria-label', 'Intensité de la pluie');
      for (const radio of force.querySelectorAll('input[name="forcePluie"]')) {
        const option = doc.createElement('option'); option.value = radio.value; option.textContent = radio.nextElementSibling?.textContent || radio.value; selectForce.append(option);
        classe(radio.closest('label'), 'fv-force-originale');
      }
      ecouter(selectForce, 'change', () => force.querySelector('input[value="' + selectForce.value + '"]')?.click());
      volume(force, 'panel', { points: onglet });
    }
    volume($('p-actualiser-conditions'), 'button', { points: onglet });

    // Pilotage : les réglages de la maquette sont sur le premier plan. Tous les
    // autres champs restent les mêmes nœuds, dans un volet accessible au clavier.
    const pilotage = $('r-pilotage'), grille = pilotage?.querySelector('.grille-reglages');
    const realisme = $('reglages-realisme');
    const boite = pilotage?.querySelector('input[name="boite"]')?.closest('fieldset');
    const aide = pilotage?.querySelector('input[name="aide"]')?.closest('fieldset');
    const camera = $('v-champ')?.closest('fieldset');
    const principaux = new Set([realisme, boite, aide, camera].filter(Boolean));
    classe(realisme, 'fv-realisme'); classe(boite, 'fv-boite'); classe(aide, 'fv-aide'); classe(camera, 'fv-camera');
    for (const fs of [realisme, boite, aide]) {
      classe(fs, 'fv-choix-pilotage');
      for (const label of fs?.querySelectorAll('label') || []) volume(label, 'button', { points: onglet });
    }
    const autres = ajouter(pilotage, 'details', 'fv-pilotage-complement', '', 'fv-pilotage-complement');
    ajouter(autres, 'summary', '', 'Autres réglages de pilotage');
    const autresChamps = ajouter(autres, 'div', 'fv-autres-champs');
    for (const fs of Array.from(grille?.children || [])) if (fs.tagName === 'FIELDSET' && !principaux.has(fs)) deplacer(fs, autresChamps);
    decor(reglages, 'reglages-corps', [-60, 173, 1248, 735], fondPilotage);
    decor(reglages, 'reglages-tete', [-70, 47, 1470, 167], bandeCondition);
    decor(reglages, 'camera-tete', [-65, 463, 1215, 108], bandeCondition);
    decor(reglages, 'camera-milieu', [-75, 621, 1210, 105], bandeCondition);
    decor(reglages, 'camera-bas', [-70, 704, 1220, 138], bandeCondition);
    const apercu = ajouter(reglages, 'span', 'fv-apercu-label', 'Aperçu'); volume(apercu, 'button', { points: onglet });
    for (const id of ['v-champ', 'v-secousses', 'v-gouttes']) volume($(id), 'slider');
    for (const id of ['v-champ-valeur', 'v-secousses-valeur', 'v-gouttes-valeur']) volume($(id), 'button', { points: onglet });

    // Pause : chaque pneu a son espace de maillage, à l'intérieur du vrai label.
    for (const id of ['b-reprendre', 'pause-vers-stands', 'pause-vers-options']) volume($(id), 'ribbon', { points: rubanGauche });
    for (const el of pause?.querySelectorAll('#pause-options > button') || []) volume(el, 'button', { points: onglet });
    decor($('pneus-stands'), 'pneus-support', [548, 278, 1060, 178], bandePneus);
    ajouter($('pneus-stands'), 'p', 'fv-pneus-legende', 'Pneus au prochain arrêt');
    for (const label of pause?.querySelectorAll('input[name^="pneusStand"]') || []) {
      const parent = label.closest('label');
      volume(parent, 'button', { points: onglet, faceBasse: true });
      const emplacement = ajouter(parent, 'i', 'fv-pneu-volume'); emplacement.setAttribute('aria-hidden', 'true');
      volume(emplacement, 'tyre', { tyre: label.value });
    }
    icone(titre?.querySelector('[data-ouvrir-titre="solo"] .mode-picto'), 'drapeau');
    icone(titre?.querySelector('[data-ouvrir-titre="multi"] .mode-picto'), 'personnes');
    icone(titre?.querySelector('[data-aller="reglages"] .mode-picto'), 'engrenage');
    for (const [id, nom] of [['o-tours', 'drapeau'], ['o-difficulte', 'personnes'], ['o-saison', 'feuille'], ['o-moment', 'soleil'], ['o-meteo', 'pluie']]) icone($(id)?.querySelector('legend'), nom);
    for (const [fs, nom] of [[realisme, 'drapeau'], [boite, 'boite'], [aide, 'volant'], [camera, 'camera']]) icone(fs?.querySelector('legend'), nom);
    for (const [id, nom] of [['b-reprendre', 'lecture'], ['pause-vers-stands', 'drapeaux'], ['pause-vers-options', 'engrenage'], ['p-actualiser-conditions', 'actualiser'], ['p-force-pluie-titre', 'goutte']]) icone($(id), nom);

    function redimensionner() {
      if (detruit) return;
      const r = racine.getBoundingClientRect(), w = r.width || vue.innerWidth, h = r.height || vue.innerHeight;
      const cle = w + 'x' + h; if (cle === dimensions) return; dimensions = cle;
      const ancien = grand; grand = w >= 1000 && h >= 580 && w / h >= 1.3;
      attribut(racine, 'data-fv-layout', grand ? 'large' : 'compact');
      const s = Math.min(w / LARGEUR, h / HAUTEUR);
      attribut(racine, 'style', (racine.getAttribute('style') || '').replace(/--fv-(?:echelle|gauche|haut)\s*:[^;]+;?/g, '') + ';--fv-echelle:' + s + ';--fv-gauche:' + ((w - LARGEUR * s) / 2) + 'px;--fv-haut:' + ((h - HAUTEUR * s) / 2) + 'px');
      // Un <details> fermé masque réellement ses enfants dans le navigateur,
      // même lorsque son affichage CSS devient « contents » sur téléphone.
      for (const tiroir of [tiroirCircuits, autres]) if (tiroir) tiroir.open = !grand;
      if (ancien && !grand) {
        restaurerPages();
        for (const zone of [preparation, reglages]) {
          const onglet = zone?.querySelector('[data-menu-tab][aria-selected="true"]');
          if (onglet) B.navigationMenu?.ouvrirOnglet(zone, onglet.dataset.menuTab);
        }
      }
    }
    function restaurerPages() {
      for (const [el, masque] of pagesMasquees) el.toggleAttribute('data-page-inactive', masque);
      pagesMasquees.clear();
    }
    function ouvrirChamps() {
      for (const el of racine.querySelectorAll('#p-conditions fieldset, #r-pilotage fieldset')) {
        if (!pagesMasquees.has(el)) pagesMasquees.set(el, el.hasAttribute('data-page-inactive'));
        if (el.hasAttribute('data-page-inactive')) el.removeAttribute('data-page-inactive');
      }
    }
    function update(prochain = {}) {
      if (detruit) return;
      etat = prochain; redimensionner();
      const ecran = etat.ecran || racine.dataset.ecran;
      attribut(racine, 'data-fv-ecran', ecran);
      attribut(racine, 'data-fv-menu', ['titre', 'championnat', 'preparation', 'reglages', 'enligne', 'prets'].includes(ecran) ? 'oui' : null);
      attribut(racine, 'data-fv-etape', etat.etape ?? 0);
      attribut(racine, 'data-fv-onglet', etat.ongletReglages || reglages?.querySelector('[role="tab"][aria-selected="true"]')?.dataset.menuTab || 'r-image');
      attribut(racine, 'data-fv-page-pause', etat.pagePause || 'accueil');
      attribut(racine, 'data-fv-page-titre', etat.pageTitre || 'accueil');
      if (grand) ouvrirChamps();
      if (grand && ecran === 'titre') {
        for (const el of titres) {
          const page = el.dataset.pageTitre, ouvert = etat.pageTitre || 'accueil';
          attribut(el, 'hidden', page === 'accueil' || page === ouvert ? null : '');
          attribut(el, 'data-fv-active', el.dataset.ouvrirTitre === ouvert || (ouvert === 'solo' && el.dataset.aller === 'course') ? 'true' : null);
        }
      } else if (!grand && ecran === 'titre') {
        for (const el of titres) attribut(el, 'hidden', el.dataset.pageTitre === (etat.pageTitre || 'accueil') ? null : '');
      }
      if (grand && ecran === 'pause') {
        attribut($('pause-accueil'), 'hidden', null);
        attribut($('pause-vers-stands'), 'data-fv-active', etat.pagePause === 'stands' ? 'true' : null);
        attribut($('pause-vers-options'), 'data-fv-active', etat.pagePause === 'options' ? 'true' : null);
      } else if (!grand && ecran === 'pause') {
        attribut($('pause-accueil'), 'hidden', !etat.pagePause || etat.pagePause === 'accueil' ? null : '');
      }
      if (grand && ecran === 'preparation') {
        volumes.get(tetePreparation).points = etat.etape === 1 ? teteConditions : teteCircuit;
        const contourPied = (etat.etape || 0) === 0 ? piedCircuit : pied;
        if (volumes.get(piedPreparation).points !== contourPied) {
          volumes.get(piedPreparation).points = contourPied;
          cadrerDecor(piedPreparation, contourPied === piedCircuit ? boitePiedCircuit : boitePiedPrepa);
        }
        texte(sousPrepa, ['CHOISIR LE CIRCUIT', 'CONDITIONS DE COURSE', 'GARAGE ET PILOTES', 'PRÊT AU DÉPART'][etat.etape || 0]);
        texte($('b-precedent'), '← Retour');
        if (etat.etape === 1) texte($('b-suivant'), 'Garage et pilotes →');
        // Un libellé fixe accompagne aria-pressed, comme sur un interrupteur.
        // Le disabled/title natif reste la source du mouvement réduit.
        texte(rotation, 'Figer le tracé');
        attribut(racine, 'data-fv-trace-figee', rotation?.getAttribute('aria-pressed') === 'true' ? 'oui' : 'non');
        const cat = etat.catalogue || [], i = Number(etat.circuitIndex) || 0;
        if (cat.length) {
          texte(voisinGauche, cat[(i + cat.length - 1) % cat.length]?.nom || '');
          texte(voisinDroite, cat[(i + 1) % cat.length]?.nom || '');
        }
      } else if (!grand && ecran === 'preparation') {
        texte($('b-suivant'), ['Conditions →', 'Pilotes →', 'Récapitulatif →'][etat.etape || 0] || 'Continuer');
        texte(rotation, rotation?.disabled ? 'Rotation désactivée' : rotation?.getAttribute('aria-pressed') === 'true' ? 'Reprendre la rotation' : 'Figer le tracé');
      }
      texte(aidePause, etat.pagePause && etat.pagePause !== 'accueil' ? 'Échap · Retour' : 'Échap · Reprendre');
      const radio = force?.querySelector('input[name="forcePluie"]:checked');
      if (radio && selectForce && selectForce.value !== radio.value) selectForce.value = radio.value;
      const pret = $('p-conditions-etat');
      attribut(pret, 'data-fv-discret', !pret?.textContent || /^(Conditions prêtes|Conditions choisies|Prêt)/.test(pret.textContent) ? 'true' : null);
      for (const label of racine.querySelectorAll('[data-fv-volume]')) {
        const choix = label.querySelector?.('input[type="radio"],input[type="checkbox"]');
        if (choix) attribut(label, 'data-fv-active', choix.checked ? 'true' : null);
      }
    }
    function panels() {
      if (detruit || !grand) return [];
      const resultat = [], documentActif = doc.activeElement;
      for (const [element, spec] of volumes) {
        if (!element.isConnected || element.closest('[hidden],[inert],[data-page-inactive]')) continue;
        const style = vue.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || !element.getClientRects().length) continue;
        const r = element.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0) || r.right < 0 || r.bottom < 0 || r.left > vue.innerWidth || r.top > vue.innerHeight) continue;
        if (element.tagName === 'BUTTON' && spec.points) {
          const cle = r.width + 'x' + r.height;
          if (spec.contourDimensions !== cle) {
            const pixels = spec.points.map(([x, y]) => [x * r.width, y * r.height]);
            const contour = B.ferroviewGeometrie?.echantillonnerContour?.(pixels) || pixels;
            contourPointer(element, contour.map(([x, y]) => [x / r.width, y / r.height]));
            spec.contourDimensions = cle;
          }
        }
        const radio = element.querySelector('input[type="radio"],input[type="checkbox"]') || (spec.type === 'tyre' ? element.closest('label')?.querySelector('input') : null);
        const commande = spec.stateSource || element;
        const actif = commande.dataset.fvActive === 'true' || commande.getAttribute('aria-selected') === 'true' || commande.getAttribute('aria-pressed') === 'true' || commande.getAttribute('aria-checked') === 'true' || !!radio?.checked;
        const interaction = spec.stateSource || (spec.type === 'tyre' ? element.closest('label') || element : element);
        const survol = interaction.matches(':hover') || interaction === documentActif || interaction.contains(documentActif);
        let y = r.top, hauteur = r.height;
        if (spec.faceBasse) { hauteur = Math.min(r.height, 60 * (r.width / 220)); y = r.bottom - hauteur; }
        const points = spec.points?.map(([x, py]) => [r.left + x * r.width, y + py * hauteur]);
        const layer = spec.layer ?? (element.classList.contains('fv-decoration') ? 0 :
          element.tagName === 'FIELDSET' || spec.type === 'circuit' ? 1 :
          spec.type === 'tyre' || spec.type === 'slider' ? 4 : 3);
        resultat.push({ id: spec.id, type: NOMS[spec.type] || spec.type, element, x: r.left, y,
          width: r.width, height: hauteur, rect: { left: r.left, top: y, width: r.width, height: hauteur },
          points, tyre: spec.tyre, layer, primary: spec.primary === true, radius: spec.radius ?? 12, depth: spec.depth ?? (spec.type === 'ribbon' ? 28 : 12),
          state: { active: actif, hover: survol, focus: interaction === documentActif || interaction.contains(documentActif), disabled: !!(commande.disabled || radio?.matches(':disabled')) },
          actif, survol });
      }
      return resultat;
    }
    function dispose() {
      if (detruit) return; detruit = true;
      ecoutes.forEach(f => f()); observateur?.disconnect(); restaurerPages();
      for (const { el, repere } of deplacements.reverse()) { repere.replaceWith(el); }
      for (const el of ajouts.reverse()) el.remove();
      for (const [el, original] of textes) if (el.isConnected) el.textContent = original;
      for (const [el, noms] of attributs) for (const [nom, valeur] of noms) { if (valeur == null) el.removeAttribute(nom); else el.setAttribute(nom, valeur); }
      INSTALLATIONS.delete(racine);
    }
    const observateur = typeof vue.ResizeObserver === 'function' ? new vue.ResizeObserver(redimensionner) : null;
    observateur?.observe(racine); ecouter(vue, 'resize', redimensionner);
    const api = Object.freeze({ update, panels, dispose }); INSTALLATIONS.set(racine, api);
    redimensionner();
    return api;
  }
  B.ferroviewUi = Object.freeze({ installer, LARGEUR, HAUTEUR });
})(globalThis.BITUME = globalThis.BITUME || {});
