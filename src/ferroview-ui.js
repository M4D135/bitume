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
    const volumes = new Map(), pagesMasquees = new Map(), iconesNatives = new Map(), textesRubans = new Map();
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
    function texteRuban(el) {
      if (!el || textesRubans.has(el)) return;
      // remplirPreparation renumérote le premier span : il doit rester la puce
      // native, pas devenir cette enveloppe du numéro et de son intitulé.
      const libelle = doc.createElement('i'); libelle.className = 'fv-ruban-texte';
      textesRubans.set(el, libelle);
    }
    function orienterTextes() {
      for (const [parent, libelle] of textesRubans) {
        if (!grand) {
          if (libelle.parentNode === parent) libelle.replaceWith(...libelle.childNodes);
        } else if (libelle.parentNode !== parent) {
          // Garder les vrais nœuds, dont les numéros aria-hidden. Une mise à jour
          // native de textContent fournit le nouveau libellé, jamais une copie ancienne.
          const enfants = Array.from(parent.childNodes).filter(n => n.nodeType === 3 || n.nodeType === 1 && !n.classList.contains('fv-icone'));
          if (!enfants.length) continue;
          libelle.replaceChildren(); enfants[0].before(libelle); libelle.append(...enfants);
        }
      }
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
      parent.append(svg); ajouts.push(svg); iconesNatives.set(parent, svg);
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
    function decor(parent, id, boite, points, type = 'ribbon') {
      const el = ajouter(parent, 'div', 'fv-decoration fv-' + id, '', 'fv-' + id);
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'left:' + boite[0] + 'px;top:' + boite[1] + 'px;width:' + boite[2] + 'px;height:' + boite[3] + 'px';
      const couche = { 'reglages-tete': 1, 'camera-tete': 1, 'camera-milieu': 1.4, 'camera-bas': 1.8 }[id] || 0;
      return volume(el, type, { points, layer: couche });
    }
    // Les points de dessin décrivent une courbe continue, avant l'échantillonnage
    // commun au volume et au pointeur. Les extrémités restent dans le rectangle
    // du contrôle : ni débordement cliquable, ni déplacement du texte.
    function courbe(points) {
      const sortie = [], n = points.length;
      for (let i = 0; i < n; i++) {
        const a = points[(i + n - 1) % n], b = points[i], c = points[(i + 1) % n], d = points[(i + 2) % n];
        for (let j = 0; j < 8; j++) {
          const t = j / 8, t2 = t * t, t3 = t2 * t;
          sortie.push(b.map((v, k) => Math.max(0, Math.min(1, .5 * (2 * v + (-a[k] + c[k]) * t +
            (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * v - 3 * c[k] + d[k]) * t3)))));
        }
      }
      return sortie;
    }
    // Contours normalisés, parcourus dans le même sens. La scène en fait des
    // carènes biseautées ; les rectangles DOM restent la source du cadrage.
    // Seuls les boutons adoptent le contour au pointeur : les panneaux, labels
    // et champs qu'ils contiennent gardent leur saisie et leur focus natifs.
    const rubanGauche = courbe([[0,.38],[.06,.19],[.17,.07],[.35,.02],[.74,0],[.94,.03],[1,.12],[.98,.35],[.94,.53],[.77,.57],[.5,.63],[.23,.78],[.07,.93],[0,1]]);
    const onglet = courbe([[.08,.06],[.37,0],[.95,.03],[1,.13],[.91,.87],[.85,.97],[.04,1],[0,.86],[.04,.33]]);
    // Trois hauteurs par bord : montée à gauche, sommet central, descente à droite.
    // Les boîtes restent fixes ; seule la silhouette suit la bande de référence.
    function ongletArque(haut, bas) {
      return courbe([[.10,haut[0]],[.42,haut[1]],[.94,haut[2]],[.99,haut[2]+.035],[1,haut[2]+.12],
        [.94,bas[2]-.08],[.90,bas[2]],[.54,bas[1]],[.035,bas[0]],[0,bas[0]-.055],[.025,bas[0]-.19],[.075,haut[0]+.12]]);
    }
    const arcsTitre = [ongletArque([.30,.12,0],[1,.82,.64]), ongletArque([.09,0,.08],[1,.89,.84]),
      ongletArque([.01,.04,.20],[.80,.88,1]), ongletArque([.01,.16,.34],[.74,.88,1])];
    const arcsPreparation = [ongletArque([.31,.11,0],[1,.83,.66]), ongletArque([.10,0,.06],[1,.90,.87]),
      ongletArque([0,.04,.22],[.80,.87,1]), ongletArque([0,.15,.33],[.73,.87,1])];
    const arcsConditions = [ongletArque([.27,.10,0],[1,.88,.76]), ongletArque([.10,0,.04],[1,.93,.87]),
      ongletArque([0,.03,.19],[.83,.89,1]), ongletArque([0,.13,.30],[.75,.88,1])];
    const arcsReglages = [ongletArque([.30,.12,0],[1,.90,.79]), ongletArque([.10,0,.04],[1,.91,.87]),
      ongletArque([0,.03,.16],[.84,.90,1]), ongletArque([0,.11,.27],[.76,.88,1])];
    const rubansPause = [
      courbe([[0,.85],[.08,.49],[.18,.25],[.35,.07],[.60,0],[.90,.005],[.98,.05],[1,.12],[.98,.39],[.94,.49],[.67,.55],[.4,.66],[.21,.82],[.08,.96],[0,1]]),
      courbe([[0,.93],[.08,.60],[.2,.24],[.38,.075],[.67,.018],[.92,0],[.99,.04],[1,.11],[.98,.25],[.94,.42],[.89,.48],[.65,.50],[.41,.57],[.21,.74],[.08,.94],[0,1]]),
      courbe([[0,.95],[.08,.64],[.2,.32],[.39,.12],[.68,.03],[.93,0],[.99,.04],[1,.12],[.99,.25],[.96,.36],[.92,.43],[.66,.52],[.42,.65],[.22,.80],[.08,.97],[0,1]])
    ];
    const fondPilotage = courbe([[0,.18],[.03,.07],[.11,.01],[.7,0],[.97,.02],[1,.08],[.94,.32],[.92,.48],[.94,.65],[.96,.88],[.93,.96],[.85,1],[.62,.94],[.3,.9],[.12,.91],[.03,.96],[0,1]]);
    const bandeCondition = courbe([[0,.47],[.04,.25],[.1,.1],[.22,.02],[.65,0],[.91,.04],[1,.17],[.99,.4],[.96,.74],[.94,.86],[.84,.89],[.6,.84],[.36,.86],[.17,.92],[.05,1],[0,1]]);
    const bandePneus = courbe([[0,.12],[.15,.02],[.47,0],[.84,.04],[.97,.16],[1,.28],[.98,.65],[.96,.82],[.89,.92],[.66,1],[.37,.96],[.11,.88],[0,.79]]);
    const pied = courbe([[0,.4],[.05,.15],[.15,0],[.31,.02],[.53,.14],[.75,.22],[.88,.39],[1,.84],[1,1],[0,1]]);
    const tetePreparation = courbe([[0,.90],[.035,.77],[.08,.50],[.15,.36],[.25,.27],[.38,.12],[.50,.018],[.64,0],[.78,.07],[.93,.20],[1,.31],
      [1,.58],[.93,.49],[.78,.37],[.64,.32],[.50,.33],[.38,.40],[.25,.50],[.15,.51],[.08,.64],[.035,.88],[0,1]]);
    const teteConditions = courbe([[0,.94],[.04,.77],[.09,.53],[.17,.44],[.29,.31],[.40,.11],[.54,0],[.68,.005],[.83,.065],[.96,.20],[1,.27],
      [1,.55],[.96,.48],[.83,.37],[.68,.34],[.54,.34],[.40,.42],[.29,.46],[.17,.55],[.09,.63],[.04,.90],[0,1]]);
    const teteReglages = courbe([[0,.90],[.07,.62],[.20,.24],[.34,.14],[.48,.05],[.66,0],[.82,.08],[.98,.28],[1,.38],
      [.99,.64],[.96,.76],[.79,.66],[.59,.66],[.40,.77],[.22,.85],[.08,.96],[0,1]]);
    const piedPreparation = courbe([[0,.76],[.08,.51],[.2,.46],[.38,.47],[.56,.43],[.75,.32],[.9,.13],[1,0],
      [1,.65],[.85,.79],[.64,.83],[.45,.85],[.27,.87],[.12,.93],[0,1]]);
    const brancheSolo = courbe([[0,.76],[.08,.48],[.20,.34],[.29,.29],[.36,.11],[.47,.025],[.62,0],[.79,.045],[.93,.15],[1,.29],
      [1,.49],[.93,.40],[.79,.31],[.62,.30],[.47,.36],[.36,.52],[.29,.64],[.20,.75],[.08,.94],[0,1]]);

    attribut(racine, 'data-fv-ui', 'oui');
    for (const id of ['titre', 'preparation', 'reglages', 'pause']) classe($(id), 'fv-ecran');
    const titre = $('titre'), preparation = $('preparation'), reglages = $('reglages'), pause = $('pause');
    ajouter(titre, 'p', 'fv-sous-marque', 'COURSE PROCÉDURALE');
    for (const parent of [preparation, reglages, pause]) ajouter(parent, 'p', 'fv-logo', 'BITUME');
    const sousPrepa = ajouter(preparation, 'p', 'fv-sous-marque', 'CHOISIR LE CIRCUIT');
    const aideTitre = ajouter(titre, 'p', 'fv-aide-bas', 'Entrée · Choisir     Échap · Retour');
    const aidePause = ajouter(pause, 'p', 'fv-aide-bas', 'Échap · Reprendre');
    for (const parent of [titre, preparation, reglages, pause]) ajouter(parent, 'small', 'fv-signature-moteur', 'FERRO · CONCEPT');
    // Le choix Solo ouvre une seule carène continue sous ses quatre destinations.
    // Les boutons restent séparés, avec leurs propres contours et gestionnaires.
    decor(titre, 'titre-branche-solo', [-80, 155, 1630, 290], brancheSolo);
    decor(titre, 'titre-pied', [-50, 836, 1090, 170], pied);
    decor(pause, 'pause-pied', [-35, 848, 770, 160], pied);
    const titres = titre?.querySelectorAll('#titre-modes > button') || [];
    for (const el of titres) volume(el, el.dataset.pageTitre === 'accueil' ? 'ribbon' : 'button', { points: el.dataset.pageTitre === 'accueil' ? rubanGauche : onglet });
    for (const [i, cible] of ['course', 'championnat', 'chrono', 'sans-fin'].entries()) volume(titre?.querySelector('[data-aller="' + cible + '"]'), 'button', { points: arcsTitre[i] });
    for (const [i, el] of Array.from(preparation?.querySelectorAll('[data-menu-tab]') || []).entries()) {
      volume(el, 'button', { points: arcsPreparation[i] || onglet, pointsConditions: arcsConditions[i] || onglet }); texteRuban(el);
    }
    for (const [i, el] of Array.from(reglages?.querySelectorAll('[data-menu-tab]') || []).entries()) {
      volume(el, 'button', { points: arcsReglages[i] || onglet }); texteRuban(el);
    }
    for (const id of ['b-suivant', 'b-depart']) {
      volume($(id), 'button', { points: ongletArque([.34,.13,0],[1,.84,.65]), pointsConditions: ongletArque([.19,.05,0],[1,.96,.83]) }); texteRuban($(id));
    }
    for (const id of ['p-apercu-prec', 'p-apercu-suiv']) volume($(id), 'button', { points: onglet });
    // Le commutateur conserve son témoin et son texte natifs ; un volume autour
    // de tout le libellé faisait une deuxième plaque sans rapport avec l'aperçu.
    const entetePreparation = decor(preparation, 'preparation-tete', [-60, 65, 1660, 250], tetePreparation);
    volumes.get(entetePreparation).pointsConditions = teteConditions;
    decor(preparation, 'preparation-pied', [-80, 650, 1830, 310], piedPreparation);
    decor(preparation, 'conditions-pied', [-60, 815, 1480, 200], pied);
    volume($('p-trace-3d'), 'circuit');
    const voisinGauche = ajouter($('p-piste'), 'p', 'fv-voisin fv-voisin-gauche', '', 'fv-circuit-precedent');
    const voisinDroite = ajouter($('p-piste'), 'p', 'fv-voisin fv-voisin-droite', '', 'fv-circuit-suivant');
    const familleCircuit = ajouter($('p-circuit-nom')?.parentElement, 'p', 'fv-circuit-famille', '', 'fv-circuit-famille');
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
    decor(reglages, 'reglages-tete', [-70, 47, 1470, 167], teteReglages);
    decor(reglages, 'camera-tete', [-65, 463, 1215, 108], bandeCondition);
    decor(reglages, 'camera-milieu', [-75, 621, 1210, 105], bandeCondition);
    decor(reglages, 'camera-bas', [-70, 704, 1220, 138], bandeCondition);
    const apercu = ajouter(reglages, 'span', 'fv-apercu-label', 'Aperçu'); volume(apercu, 'button', { points: onglet });
    for (const id of ['v-champ', 'v-secousses', 'v-gouttes']) volume($(id), 'slider');
    for (const id of ['v-champ-valeur', 'v-secousses-valeur', 'v-gouttes-valeur']) volume($(id), 'button', { points: onglet });

    // Pause : chaque pneu a son espace de maillage, à l'intérieur du vrai label.
    for (const [i, id] of ['b-reprendre', 'pause-vers-stands', 'pause-vers-options'].entries()) { volume($(id), 'ribbon', { points: rubansPause[i] }); texteRuban($(id)); }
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
        synchroniserCommandesPreparation(false);
        for (const zone of [preparation, reglages]) {
          const onglet = zone?.querySelector('[data-menu-tab][aria-selected="true"]');
          if (onglet) B.navigationMenu?.ouvrirOnglet(zone, onglet.dataset.menuTab);
        }
      }
      orienterTextes();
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
    function synchroniserCommandesPreparation(grande = grand) {
      if (!etat.reglages) return;
      const etape = Number(etat.etape) || 0, premiere = $('onglet-p-piste')?.hidden ? 1 : 0;
      texte($('b-precedent'), grande ? '← Retour' : etape > premiere ? 'Précédent' : 'Menu');
      texte($('b-suivant'), grande && etape === 1 ? 'Garage et pilotes →' : ['Conditions →', 'Pilotes →', 'Récapitulatif →'][etape] || 'Continuer');
      const modes = ['saison', 'moment', 'meteo'].map(nom => etat.reglages[nom + 'Mode']);
      const reel = modes.includes('reel'), aleatoire = modes.includes('aleatoire'), manuel = modes.every(mode => mode === 'manuel');
      // Le cache natif _t peut déjà contenir le libellé restauré. Recalculer
      // texte ET visibilité évite de garder une présentation grand écran en
      // compact, ou « Actualiser » après un passage manuel → aléatoire.
      attribut($('p-actualiser-conditions'), 'hidden', reel || aleatoire || grande && manuel ? null : '');
      texte($('p-actualiser-conditions'), reel || grande && manuel ? 'Actualiser les conditions' : 'Tirer à nouveau');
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
      if (ecran === 'preparation') synchroniserCommandesPreparation();
      if (grand && ecran === 'preparation') {
        texte(sousPrepa, ['CHOISIR LE CIRCUIT', 'CONDITIONS DE COURSE', 'GARAGE ET PILOTES', 'PRÊT AU DÉPART'][etat.etape || 0]);
        // La famille vient du catalogue natif actualisé par le jeu. Son lieu
        // reste intact pour le repli compact et les autres présentations.
        texte(familleCircuit, ($('p-famille')?.textContent || '').replace(/\s*·\s*\d+\s*\/\s*\d+\s*$/, '').trim());
        const cat = etat.catalogue || [], i = Number(etat.circuitIndex) || 0;
        if (cat.length) {
          let precedent = cat[(i + cat.length - 1) % cat.length], suivant = cat[(i + 1) % cat.length];
          const ordre = options.ordreCircuits;
          if (Array.isArray(ordre) && ordre.length) {
            // Même ordre et même bouclage que les flèches de l'aperçu natif.
            const position = ordre.indexOf(cat[i]?.id);
            const idPrecedent = ordre[position < 0 ? ordre.length - 1 : (position + ordre.length - 1) % ordre.length];
            const idSuivant = ordre[position < 0 ? 0 : (position + 1) % ordre.length];
            precedent = cat.find(c => c.id === idPrecedent);
            suivant = cat.find(c => c.id === idSuivant);
          }
          texte(voisinGauche, precedent?.nom || '');
          texte(voisinDroite, suivant?.nom || '');
        }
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
      // Des mises à jour natives remplacent textContent (météo, intensité,
      // actualisation). Réattacher le même SVG préserve le texte et évite de
      // perdre silencieusement son pictogramme après le premier changement.
      for (const [parent, svg] of iconesNatives) if (parent.isConnected && !svg.isConnected) parent.append(svg);
      orienterTextes();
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
        const dessin = Number(etat.etape) === 1 && spec.pointsConditions ? spec.pointsConditions : spec.points;
        if (element.tagName === 'BUTTON' && dessin) {
          const cle = r.width + 'x' + r.height;
          if (spec.contourDimensions !== cle || spec.contourSource !== dessin) {
            const pixels = dessin.map(([x, y]) => [x * r.width, y * r.height]);
            const contour = B.ferroviewGeometrie?.echantillonnerContour?.(pixels) || pixels;
            contourPointer(element, contour.map(([x, y]) => [x / r.width, y / r.height]));
            spec.contourDimensions = cle;
            spec.contourSource = dessin;
          }
        }
        const radio = element.querySelector('input[type="radio"],input[type="checkbox"]') || (spec.type === 'tyre' ? element.closest('label')?.querySelector('input') : null);
        const actif = element.dataset.fvActive === 'true' || element.getAttribute('aria-selected') === 'true' || element.getAttribute('aria-pressed') === 'true' || element.getAttribute('aria-checked') === 'true' || !!radio?.checked;
        const interaction = spec.type === 'tyre' ? element.closest('label') || element : element;
        const survol = interaction.matches(':hover') || interaction === documentActif || interaction.contains(documentActif);
        let y = r.top, hauteur = r.height;
        if (spec.faceBasse) { hauteur = Math.min(r.height, 60 * (r.width / 220)); y = r.bottom - hauteur; }
        const points = dessin?.map(([x, py]) => [r.left + x * r.width, y + py * hauteur]);
        const layer = spec.layer ?? (element.classList.contains('fv-decoration') ? 0 :
          element.tagName === 'FIELDSET' || spec.type === 'circuit' ? 1 :
          spec.type === 'tyre' || spec.type === 'slider' ? 4 : 3);
        resultat.push({ id: spec.id, type: NOMS[spec.type] || spec.type, element, x: r.left, y,
          width: r.width, height: hauteur, rect: { left: r.left, top: y, width: r.width, height: hauteur },
          points, tyre: spec.tyre, layer, radius: 12, depth: spec.type === 'ribbon' ? 28 : 12,
          state: { active: actif, hover: survol, focus: interaction === documentActif || interaction.contains(documentActif), disabled: !!(element.disabled || radio?.matches(':disabled')) },
          actif, survol });
      }
      return resultat;
    }
    function dispose() {
      if (detruit) return; detruit = true;
      ecoutes.forEach(f => f()); observateur?.disconnect(); restaurerPages();
      grand = false; orienterTextes();
      for (const { el, repere } of deplacements.reverse()) { repere.replaceWith(el); }
      for (const el of ajouts.reverse()) el.remove();
      for (const [el, original] of textes) if (el.isConnected) el.textContent = original;
      for (const [el, noms] of attributs) for (const [nom, valeur] of noms) { if (valeur == null) el.removeAttribute(nom); else el.setAttribute(nom, valeur); }
      // Les sources météo et l'étape peuvent avoir changé depuis installer().
      // Les commandes retrouvent leur état natif courant, pas le snapshot ancien.
      synchroniserCommandesPreparation(false);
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
