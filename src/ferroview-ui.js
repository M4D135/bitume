/* FERROVIEW — disposition des vrais contrôles de BITUME : par défaut sur écran large, ?menus=classique pour les anciens menus.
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
    const volumes = new Map(), pagesMasquees = new Map(), icones = new Map();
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
    // Le libellé nu d'une commande reçoit sa propre boîte : le relevé peut alors l'incliner sans pencher la commande.
    function etiqueter(el) {
      const nu = Array.from(el?.childNodes || []).find(n => n.nodeType === 3 && n.textContent.trim()); if (!nu) return;
      const b = doc.createElement('b'); b.className = 'fv-etiquette'; el.insertBefore(b, nu); b.append(nu); ecoutes.push(() => { if (b.parentNode) b.replaceWith(...b.childNodes); });
    }
    function icone(parent, nom) {
      if (!parent) return;
      // Le jeu peut réécrire textContent sur une commande native. Réattacher
      // son unique SVG évite de perdre le pictogramme ou d'en allouer un autre.
      const existante = icones.get(parent)?.get(nom);
      if (existante) {
        if (existante.parentElement !== parent) parent.append(existante);
        return existante;
      }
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
      else if (nom === 'damier') {
        // Damier de l'accueil : trois cases sur trois, hampe dorée.
        const point = (i, j) => [19.6 + 14.5 * i - 3.7 * j, 7.4 + 12.2 * j + Math.sin(i * 2.1 + .2) * 2.2 - i * .7];
        const onde = (i0, i1, j) => Array.from({ length: 7 }, (_, k) => point(i0 + (i1 - i0) * k / 6, j));
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) forme('polygon', { points: [...onde(i, i + 1, j), ...onde(i + 1, i, j + 1)].map(p => p.map(v => v.toFixed(2)).join(',')).join(' '), fill: (i + j) % 2 ? 'rgba(40,30,25,.45)' : 'currentColor', stroke: 'currentColor', 'stroke-width': (i + j) % 2 ? .6 : 0 });
        forme('path', { d: 'M19.6 7L1.600 60.500', fill: 'none', stroke: '#e3a767', 'stroke-width': 3.6 });
      }
      else if (nom === 'drapeaux') {
        // Deux fanions distincts autour du croisement des hampes : le damier
        // reste lisible au lieu de superposer les deux drapeaux au centre.
        for (const cote of [-1, 1]) {
          forme('path', { d: `M${32 + cote * 15} 9L${32 - cote * 8} 57`, ...trait, 'stroke-width': 2.5 });
          const point = (i, j) => [32 + cote * (15 + 5 * i - 2.7 * j), 11 + 6 * j + Math.sin(i * 1.3) * 1.8];
          for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
            const p = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
            forme('polygon', { points: p.map(v => v.join(',')).join(' '), fill: 'currentColor', opacity: (i + j) % 2 ? .12 : 1 });
          }
          const bord = [...Array.from({ length: 4 }, (_, i) => point(i, 0)), ...Array.from({ length: 4 }, (_, i) => point(3 - i, 3))];
          forme('polygon', { points: bord.map(v => v.join(',')).join(' '), ...trait, 'stroke-width': 1.1 });
        }
      } else if (nom === 'personnes') {
        forme('circle', { cx: 23, cy: 19, r: 8, fill: 'currentColor' });
        forme('circle', { cx: 44, cy: 20, r: 7, fill: 'currentColor' });
        forme('path', { d: 'M7 47V40C7 31 14 29 23 29S39 31 39 40V47ZM39 32C42 29 47 29 51 31C57 34 59 38 59 46H43V40C43 37 42 34 39 32Z', fill: 'currentColor' });
      } else if (nom === 'engrenage') {
        const p = [];
        for (let dent = 0; dent < 8; dent++) for (let j = 0; j < 4; j++) {
          const a = (dent + [-.27, -.17, .17, .27][j]) * Math.PI / 4 - Math.PI / 2, r = j === 1 || j === 2 ? 28.5 : 20.5;
          p.push([32 + Math.cos(a) * r, 32 + Math.sin(a) * r]);
        }
        forme('path', { d: 'M' + p.map(v => v.map(n => n.toFixed(2)).join(',')).join('L') + 'ZM45 32A13 13 0 1 0 19 32A13 13 0 1 0 45 32Z', fill: 'currentColor', 'fill-rule': 'evenodd' });
      } else if (nom === 'feuille') {
        forme('path', { d: 'M29 61L31.5 47L18.5 48.5L20 44L5.500 34.500L9 32.500L5 22.500L14 24L16.500 20.500L25 29L22.500 13L27.500 15.500L33 4L38.500 15.500L43.500 13L41 29L49.500 20.500L52 24L61 22.500L57 32.500L60.500 34.500L46 44L47.500 48.500L34.500 47L33 61Z', fill: 'currentColor' });
      } else if (nom === 'soleil') {
        forme('path', { d: 'M5 49H59', ...trait }); forme('path', { d: 'M15 47A17 17 0 0 1 49 47Z', fill: 'currentColor' });
        for (let i = 0; i <= 6; i++) {
          const a = Math.PI + i * Math.PI / 6;
          forme('line', { x1: 32 + Math.cos(a) * 24, y1: 43 + Math.sin(a) * 24, x2: 32 + Math.cos(a) * 30, y2: 43 + Math.sin(a) * 30, ...trait });
        }
      } else if (nom === 'pluie') {
        forme('path', { d: 'M15 40C2 40 1 24 14 22C15 13 23 10 29 14C35 3 51 9 51 20C64 22 62 40 49 40Z', ...trait });
        forme('path', { d: 'M17 48L12 57M32 48L27 57M47 48L42 57', ...trait });
      } else if (nom === 'goutte') {
        forme('path', { d: 'M32 5C28 18 15 29 15 40C15 62 49 62 49 40C49 29 36 17 32 5ZM25 37C22 43 24 48 30 49', ...trait });
      } else if (nom === 'vent') {
        forme('path', { d: 'M6 25H38C49 25 49 11 39 11C34 11 31 14 31 18M6 35H50C62 35 61 51 50 51C45 51 42 48 42 44M12 45H29C38 45 37 57 29 57', ...trait });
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
      } else if (nom === 'chevron' || nom === 'chevron-gauche') {
        // 0.2.512 (15/12/2026) : lignes médianes relevées sur la maquette 02, dans la boîte de 41 px que le relevé
        // donne à chaque flèche. Les deux chevrons penchent vers la droite, comme les lettres : le › n'est plus le
        // miroir du ‹ (il penchait vers la gauche) et tous deux montent de 3 à 4 px vers le centre optique de leur face.
        forme('path', { d: nom === 'chevron' ? 'M25.5 5L46 32.5L18 59' : 'M48 5.5L15 31.5L34 59.5', ...trait, 'stroke-width': 9, 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter' });
      } else if (nom === 'fleche' || nom === 'fleche-gauche') {
        forme('path', { d: nom === 'fleche' ? 'M4 32H56M38 13L58 32L38 51' : 'M60 32H8M26 13L6 32L26 51', ...trait, 'stroke-width': 6, 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter' });
      } else if (nom === 'actualiser') {
        forme('path', { d: 'M51 22A21 21 0 0 0 13 20M13 42A21 21 0 0 0 51 44M51 9V23H38M13 55V41H26', ...trait });
      }
      parent.append(svg); ajouts.push(svg);
      if (!icones.has(parent)) icones.set(parent, new Map());
      icones.get(parent).set(nom, svg); return svg;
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
    function decor(parent, id, boite, points, type = 'ribbon', dessous = 16) {
      const el = ajouter(parent, 'div', 'fv-decoration fv-' + id, '', 'fv-' + id);
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'left:' + boite[0] + 'px;top:' + boite[1] + 'px;width:' + boite[2] + 'px;height:' + boite[3] + 'px';
      const couche = { 'reglages-tete': 1, 'camera-tete': 1, 'camera-milieu': 1.4, 'camera-bas': 1.8 }[id] || 0;
      return volume(el, type, { points, layer: couche, dessous });
    }
    // Contours normalisés, parcourus dans le même sens. La scène en fait des
    // carènes biseautées ; les rectangles DOM restent la source du cadrage.
    // Seuls les boutons adoptent le contour au pointeur : les panneaux, labels
    // et champs qu'ils contiennent gardent leur saisie et leur focus natifs.
    // Les références montrent des courbes continues, pas des pans polygonaux.
    // Ces Bézier ne définissent que la géométrie : le renderer et le contour
    // de clic consomment les mêmes points, sans image ni surface CSS dessinée.
    function courbe(debut, ...segments) {
      const points = [debut.slice()];
      let a = debut;
      for (const s of segments) {
        for (let i = 1; i <= 10; i++) {
          const t = i / 10, u = 1 - t;
          points.push([u*u*u*a[0] + 3*u*u*t*s[0] + 3*u*t*t*s[2] + t*t*t*s[4],
            u*u*u*a[1] + 3*u*u*t*s[1] + 3*u*t*t*s[3] + t*t*t*s[5]]);
        }
        a = [s[4], s[5]];
      }
      const fin = points[points.length - 1];
      if (Math.hypot(fin[0] - debut[0], fin[1] - debut[1]) < 1e-9) points.pop();
      return points;
    }
    const rubanGauche = courbe([0,.61],
      [.075,.24,.29,.015,.63,.012], [.84,0,.96,.005,.986,.115],
      [1,.17,.975,.40,.946,.535], [.93,.61,.85,.64,.72,.66],
      [.48,.72,.17,.83,0,1]);
    // Relevés de contour de l'Accueil dans son cadre de référence 1672 × 941.
    // Le même contour normalisé pilote le maillage et le clic du vrai bouton.
    // Chaque branche suit sa courbure propre : un gabarit d'onglet répété
    // aplatissait Course et cassait la continuité de la bande supérieure.
    function dansCadre(boite, debut, ...segments) {
      return courbe(debut, ...segments).map(([x, y]) => [(x - boite[0]) / boite[2], (y - boite[1]) / boite[3]]);
    }
    const rubansAccueil = {
      solo: dansCadre([-75,224,595,280], [-75,466],
        [-50,420,10,335,100,297], [190,263,350,240,442,242],
        [477,241,505,253,505,275], [502,301,489,348,475,366],
        [464,380,442,384,420,388], [230,421,60,462,-75,504]),
      multi: dansCadre([-75,420,540,242], [-75,610],
        [-50,560,15,518,100,489], [180,462,340,438,413,435],
        [440,433,457,437,459,451], [460,467,452,514,441,533],
        [435,543,414,547,385,553], [254,577,95,611,-75,662]),
      reglages: dansCadre([-75,572,535,270], [-75,795],
        [-50,740,10,685,92,649], [180,610,337,579,415,577],
        [440,576,455,585,455,601], [454,623,446,666,432,682],
        [425,689,405,694,381,698], [238,724,82,782,-75,842])
    };
    const ongletsAccueil = {
      course: dansCadre([520,180,292,132], [553,226],
        [563,210,699,188,788,181], [801,180,811,184,806,203],
        [801,219,791,244,784,253], [781,260,773,264,760,265],
        [685,278,585,296,530,307], [524,309,522,305,525,297],
        [533,270,542,239,553,226]),
      championnat: dansCadre([793,168,301,105], [811,178],
        [879,169,1002,169,1073,173], [1088,174,1093,179,1086,197],
        [1080,217,1077,235,1067,241], [1019,245,934,248,796,269],
        [793,264,797,247,802,229], [809,208,813,188,811,178]),
      chrono: dansCadre([1076,176,242,94], [1093,178],
        [1159,179,1245,185,1299,193], [1309,195,1314,200,1308,213],
        [1303,227,1300,242,1292,251], [1288,255,1283,257,1276,256],
        [1218,250,1148,246,1076,245], [1080,229,1089,192,1093,178]),
      'sans-fin': dansCadre([1299,202,240,100], [1314,203],
        [1383,211,1467,226,1516,239], [1528,243,1531,249,1527,262],
        [1525,270,1523,279,1519,288], [1447,273,1376,259,1299,253],
        [1303,237,1311,214,1314,203])
    };
    const onglet = courbe([.115,.13],
      [.25,.035,.73,.005,.935,.018], [.99,.022,1,.075,.982,.18],
      [.955,.36,.928,.68,.903,.81], [.88,.945,.87,.965,.79,.973],
      [.60,.985,.22,.998,.05,.997], [.012,.997,0,.947,.015,.855],
      [.045,.60,.075,.25,.115,.13]);
    const fondPilotage = courbe([0,.27],
      [.035,.08,.10,.015,.25,.005], [.50,0,.90,0,.97,.012],
      [1,.015,1,.04,.99,.11], [.96,.26,.93,.37,.93,.48],
      [.92,.62,.95,.73,.97,.86], [.99,.97,.94,1,.86,1],
      [.64,.98,.40,.92,.23,.92], [.12,.92,.06,.94,0,1]);
    const bandeCondition = courbe([0,.53],
      [.055,.12,.15,.012,.31,.01], [.55,0,.85,0,.94,.065],
      [1,.10,1,.18,.988,.31], [.975,.47,.957,.72,.94,.81],
      [.92,.92,.85,.90,.74,.875], [.47,.82,.17,.85,0,1]);
    const bandePneus = courbe([0,.18],
      [.14,.04,.34,0,.49,.012], [.72,.015,.94,.055,.984,.235],
      [1,.28,1,.37,.99,.50], [.98,.70,.97,.83,.95,.89],
      [.92,.985,.80,.98,.68,.95], [.40,.88,.17,.88,0,1]);
    const pied = courbe([0,.46],
      [.065,.10,.14,.005,.24,.01], [.43,.02,.62,.24,.76,.24],
      [.86,.24,.93,.50,1,.84], [1,.90,1,.97,1,1], [0.7,1,.3,1,0,1]);
    // L'Accueil porte une seule bande épaisse derrière les quatre onglets.
    // Son bord supérieur reprend l'arche ; son bord inférieur rejoint Solo.
    // Le retour concave préserve l'ouverture au-dessus de Solo : élargir
    // toute l'arche remplissait cet intervalle visible dans la référence.
    // Les raccords entre commandes gardent ainsi un vrai support continu,
    // au lieu de quatre plaques séparées devant une mince tige décorative.
    const archeAccueil = courbe([0,.495],
      [.035,.330,.075,.159,.16,.100], [.29,.0324,.49,.0088,.66,.0236],
      [.81,.053,.93,.159,1,.250], [1,.280,.997,.385,.991,.411],
      [.930,.362,.825,.285,.720,.305], [.600,.325,.490,.360,.415,.445],
      [.385,.475,.365,.560,.3506,.6028], [.360,.440,.360,.190,.3872,.1306],
      [.310,.100,.220,.115,.160,.1443], [.075,.2032,.035,.3887,0,.5536]);
    const archePreparation = courbe([0,.91],
      [.065,.62,.13,.46,.28,.355], [.36,.29,.40,.10,.50,.06],
      [.66,.01,.84,.115,1,.44], [1,.46,1,.51,1,.535],
      [.84,.205,.66,.10,.50,.15], [.40,.19,.36,.38,.28,.445],
      [.13,.55,.065,.71,0,1]);
    const entetePilotage = courbe([0,.92],
      [.045,.36,.10,.27,.20,.22], [.28,.17,.33,.035,.43,.03],
      [.64,0,.85,.02,.985,.24], [1,.29,1,.44,.987,.61],
      [.978,.79,.95,.83,.90,.78], [.73,.82,.57,.85,.42,.85],
      [.30,.87,.15,.90,0,1]);
    const piedCircuit = courbe([0,.73],
      [.07,.40,.15,.45,.30,.49], [.55,.59,.78,.35,1,0],
      [1,.25,1,.52,1,.74], [.78,.98,.49,.90,.29,.94],
      [.14,.87,.08,1,0,1]);

    attribut(racine, 'data-fv-ui', 'oui');
    const feuilleReleves = B.ferroviewReleves && ajouter(racine, 'style', '', B.ferroviewReleves.css(), 'fv-releves');
    if (feuilleReleves) feuilleReleves.className = '';
    for (const id of ['titre', 'preparation', 'reglages', 'pause']) classe($(id), 'fv-ecran');
    const titre = $('titre'), preparation = $('preparation'), reglages = $('reglages'), pause = $('pause');
    ajouter(titre, 'p', 'fv-sous-marque', 'COURSE PROCÉDURALE');
    for (const parent of [preparation, reglages, pause]) ajouter(parent, 'p', 'fv-logo', 'BITUME');
    const sousPrepa = ajouter(preparation, 'p', 'fv-sous-marque', 'CHOISIR LE CIRCUIT');
    const aideTitre = ajouter(titre, 'p', 'fv-aide-bas', 'Entrée · Choisir     Échap · Retour');
    const aidePause = ajouter(pause, 'p', 'fv-aide-bas', 'Échap · Reprendre');
    // Le numéro de version reste lisible sur le titre (David, 14/12/2026 : « on ne voit plus la version sur l'écran d'accueil ») :
    // la pastille de l'ancien menu est masquée ici, il s'écrit donc à la place du « CONCEPT » des maquettes, après la signature.
    // David, 19/12/2026 : « le FERRO sur l'ecran titre ça veut rien dire c'est m4d135 mon pseudo, avec pti logo qui est sur
    // mon github ». L'avatar est celui que la page embarque déjà pour le lien m4d135.
    const version = (doc.querySelector?.('.version-jeu')?.textContent || '').trim();
    const avatar = doc.querySelector?.('.signature-avatar');
    for (const parent of [titre, preparation, reglages, pause]) {
      const signature = ajouter(parent, 'small', 'fv-signature-moteur', parent === titre && version ? 'M4D135 · ' + version : 'M4D135');
      if (signature && avatar?.cloneNode) {
        const logo = avatar.cloneNode(false); logo.className = 'fv-signature-avatar'; logo.alt = '';
        signature.insertBefore(logo, signature.firstChild);
      }
    }
    decor(titre, 'titre-arche', [-100, 148, 1640, 360], archeAccueil);
    decor(titre, 'titre-pied', [-50, 836, 1090, 170], pied);
    decor(pause, 'pause-pied', [-35, 848, 770, 160], pied);
    decor(reglages, 'reglages-pied', [-35, 819, 1420, 190], pied);
    const titres = titre?.querySelectorAll('#titre-modes > button') || [];
    for (const el of titres) {
      const gauche = el.dataset.pageTitre === 'accueil', bande = el.dataset.pageTitre === 'solo';
      const nom = el.dataset.ouvrirTitre || el.dataset.aller;
      volume(el, gauche ? 'ribbon' : 'button', { points: gauche ? rubansAccueil[nom] || rubanGauche : ongletsAccueil[nom] || onglet,
        ...(bande ? { depth: 10, layer: 1, dessous: 0 } : { dessous: gauche ? 52 : 5 }) });
    }
    for (const el of racine.querySelectorAll('#preparation [data-menu-tab], #reglages [data-menu-tab]')) volume(el, 'button', { points: onglet });
    for (const id of ['b-suivant', 'b-depart', 'p-apercu-prec', 'p-apercu-suiv']) volume($(id), 'button', { points: onglet });
    // Le gel du tracé est un interrupteur, pas une carte sous toute la phrase.
    // Les deux volumes sont voisins du bouton : menuArcade garde le droit de
    // réécrire son texte sans détruire le rail ou la poignée de présentation.
    const rotation = $('p-rotation');
    for (const [nom, rayon, couche] of [['rail', 18, 3], ['poignee', 14, 4]]) {
      const morceau = ajouter($('p-piste'), 'i', 'fv-rotation-' + nom, '', 'fv-rotation-' + nom);
      morceau?.setAttribute('aria-hidden', 'true');
      volume(morceau, 'button', { radius: rayon, depth: 5, layer: couche, stateSource: nom === 'poignee' ? rotation : null });
    }
    decor(preparation, 'preparation-arche', [-80, 68, 1700, 184], archePreparation);
    decor(preparation, 'preparation-pied', [-80, 650, 1830, 291], piedCircuit);
    decor(preparation, 'conditions-pied', [-60, 815, 1480, 200], pied);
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
    // Vent : même sélecteur compact, dans la bande de la météo.
    const vent = $('p-vent'), selectVent = ajouter(vent, 'select', 'fv-force-pluie', '', 'fv-vent-force');
    if (selectVent) {
      selectVent.setAttribute('aria-label', 'Force du vent');
      for (const radio of vent.querySelectorAll('input[name="vent"]')) {
        const option = doc.createElement('option'); option.value = radio.value; option.textContent = radio.nextElementSibling?.textContent || radio.value; selectVent.append(option);
        classe(radio.closest('label'), 'fv-force-originale');
      }
      ecouter(selectVent, 'change', () => vent.querySelector('input[value="' + selectVent.value + '"]')?.click());
      volume(vent, 'panel', { points: onglet });
    }
    const actualiser = $('p-actualiser-conditions');
    volume(actualiser, 'button', { points: onglet });
    let actualisationExposee = false, actualisationAdaptee = false, retourActualisation = null;
    function actualisationNative() {
      const modes = ['saison', 'moment', 'meteo'].map(nom =>
        $('p-conditions')?.querySelector('input[name="' + nom + 'Mode"]:checked')?.value || etat.reglages?.[nom + 'Mode']);
      if (!modes.every(mode => ['manuel', 'aleatoire', 'reel'].includes(mode))) return retourActualisation;
      const reel = modes.includes('reel');
      return { masque: !reel && !modes.includes('aleatoire'), texte: reel ? 'Actualiser les conditions' : 'Tirer à nouveau' };
    }
    function synchroniserActualiser(ecran) {
      if (!actualiser) return;
      const exposer = grand && ecran === 'preparation' && Number(etat.etape) === 1;
      if (exposer) {
        if (!actualisationExposee) retourActualisation = { masque: actualiser.hasAttribute('hidden'), texte: actualiser.textContent };
        actualisationExposee = actualisationAdaptee = true;
        // La maquette expose aussi l'action en mode Manuel. Le même bouton
        // conserve son gestionnaire, son disabled et ses choix de conditions.
        attribut(actualiser, 'hidden', null);
        texte(actualiser, 'Actualiser les conditions');
        icone(actualiser, 'actualiser');
      } else if (actualisationExposee) {
        const natif = actualisationNative();
        attribut(actualiser, 'hidden', natif.masque ? '' : null);
        texte(actualiser, natif.texte);
        icone(actualiser, 'actualiser');
        actualisationExposee = false;
      }
    }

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
    decor(reglages, 'reglages-tete', [-70, 62, 1470, 154], entetePilotage);
    decor(reglages, 'camera-tete', [-65, 463, 1215, 108], bandeCondition);
    decor(reglages, 'camera-milieu', [-75, 621, 1210, 105], bandeCondition);
    decor(reglages, 'camera-bas', [-70, 704, 1220, 138], bandeCondition);
    const apercu = ajouter(reglages, 'span', 'fv-apercu-label', 'Aperçu'); volume(apercu, 'button', { points: onglet });
    for (const id of ['v-champ', 'v-secousses', 'v-gouttes']) { volume($(id), 'slider'); etiqueter($(id)?.closest('label')); }
    for (const id of ['v-champ-valeur', 'v-secousses-valeur', 'v-gouttes-valeur']) volume($(id), 'button', { points: onglet });

    // Pause : chaque pneu a son espace de maillage, à l'intérieur du vrai label.
    for (const id of ['b-reprendre', 'pause-vers-stands', 'pause-vers-options']) { volume($(id), 'ribbon', { points: rubanGauche }); etiqueter($(id)); }
    for (const el of pause?.querySelectorAll('#pause-options > button') || []) volume(el, 'button', { points: onglet });
    decor($('pneus-stands'), 'pneus-support', [548, 278, 1060, 178], bandePneus);
    ajouter($('pneus-stands'), 'p', 'fv-pneus-legende', 'Pneus au prochain arrêt');
    const etatsPneus = [];
    for (let n = 0; n < 4; n++) {
      const zone = $('ps-pilote-' + n), avaries = $('ps-avaries-' + n), service = $('ps-etat-' + n);
      if (!zone || (!avaries && !service)) continue;
      // Les messages restent les vrais nœuds vivants du jeu, dans le fieldset
      // du pilote. Un support à hauteur automatique garde les avaries longues
      // et le service lisibles ; seul le bilan sans avarie devient discret.
      const support = ajouter(zone, 'div', 'fv-pause-etats', '', 'fv-pause-etats-' + n);
      deplacer(avaries, support); deplacer(service, support);
      volume(support, 'panel', { radius: 14, depth: 8, layer: 2 });
      etatsPneus.push({ support, avaries, service });
    }
    for (const label of pause?.querySelectorAll('input[name^="pneusStand"]') || []) {
      const parent = label.closest('label');
      volume(parent, 'button', { points: onglet, faceBasse: true });
      const emplacement = ajouter(parent, 'i', 'fv-pneu-volume'); emplacement.setAttribute('aria-hidden', 'true');
      volume(emplacement, 'tyre', { tyre: label.value, stateSource: parent });
    }
    icone(titre?.querySelector('[data-ouvrir-titre="solo"] .mode-picto'), 'damier');
    icone(titre?.querySelector('[data-ouvrir-titre="multi"] .mode-picto'), 'personnes');
    icone(titre?.querySelector('[data-aller="reglages"] .mode-picto'), 'engrenage');
    for (const [id, nom] of [['o-tours', 'drapeau'], ['o-difficulte', 'personnes'], ['o-saison', 'feuille'], ['o-moment', 'soleil'], ['o-meteo', 'pluie']]) icone($(id)?.querySelector('legend'), nom);
    for (const [fs, nom] of [[realisme, 'drapeau'], [boite, 'boite'], [aide, 'volant'], [camera, 'camera']]) icone(fs?.querySelector('legend'), nom);
    for (const [id, nom] of [['r-retour', 'fleche-gauche'], ['b-reprendre', 'lecture'], ['pause-vers-stands', 'drapeaux'], ['pause-vers-options', 'engrenage'], ['p-actualiser-conditions', 'actualiser'], ['p-force-pluie-titre', 'goutte'], ['p-vent-titre', 'vent']]) icone($(id), nom);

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
    // Une rotation de la maquette ne change ni les libellés, ni les zones
    // de clic. Seuls le DOM de préparation et les interactions les invalident.
    let panneauxCarte = null, cleCarte = null;
    const oublierCarte = () => { panneauxCarte = null; cleCarte = null; };
    const suiviCarte = preparation && vue.MutationObserver && vue.ResizeObserver
      ? new vue.MutationObserver(oublierCarte) : null;
    if (suiviCarte) {
      suiviCarte.observe(preparation, { attributes: true, childList: true, characterData: true, subtree: true });
      for (const nom of ['pointerover', 'pointerout', 'focusin', 'focusout', 'input', 'change']) ecouter(preparation, nom, oublierCarte);
      ecouter(vue, 'resize', oublierCarte);
    }
    function update(prochain = {}) {
      if (detruit) return;
      etat = prochain; redimensionner();
      const ecran = etat.ecran || racine.dataset.ecran;
      if (suiviCarte && grand && ecran === 'preparation' && Number(etat.etape) === 0) {
        const cle = [dimensions, etat.circuitIndex, etat.traceFigee, rotation?.disabled, rotation?.getAttribute('aria-pressed')].join('|');
        if (cle === cleCarte && panneauxCarte) return;
        cleCarte = cle; panneauxCarte = null;
      } else oublierCarte();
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
        texte(sousPrepa, ['CHOISIR LE CIRCUIT', 'CONDITIONS DE COURSE', 'GARAGE ET PILOTES', 'PRÊT AU DÉPART'][etat.etape || 0]);
        const auReleve = !!B.ferroviewReleves?.ECRANS[B.ferroviewReleves.cle(etat)];   // au relevé, la flèche est un tracé
        texte($('b-precedent'), auReleve ? 'Retour' : '← Retour');
        texte($('b-suivant'), (['Conditions →', 'Garage et pilotes →', 'Récapitulatif →'][etat.etape || 0] || 'Continuer').replace(/ →$/, auReleve ? '' : ' →'));
        if (auReleve) { icone($('p-apercu-prec'), 'chevron-gauche'); icone($('p-apercu-suiv'), 'chevron'); icone($('b-precedent'), 'fleche-gauche'); icone($('b-suivant'), 'fleche'); icone($('p-force-pluie-titre'), 'goutte'); icone($('p-vent-titre'), 'vent'); }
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
      const suivant = $('b-suivant');
      attribut(suivant, 'data-fv-active', grand && ecran === 'preparation' && [0, 1].includes(Number(etat.etape || 0)) && !suivant?.disabled ? 'true' : null);
      synchroniserActualiser(ecran);
      for (const { support, avaries, service } of etatsPneus) {
        // En marche normale, la tablette montre déjà le prochain train : la phrase reste aux aides techniques.
        const bilan = avaries?.textContent.trim() || '', monte = (service?.textContent.trim() || '').replace(/^Montés : [^·]+ · prochain arrêt : [^·]+\.$/, '');
        const bilanDiscret = !bilan || /^Aucune avarie(?: après le service)?\.$/.test(bilan);
        attribut(avaries, 'data-fv-discret', bilanDiscret ? 'true' : null);
        attribut(service, 'data-fv-discret', !monte ? 'true' : null);
        attribut(support, 'data-fv-discret', bilanDiscret && !monte ? 'true' : null);
      }
      texte(aidePause, etat.pagePause && etat.pagePause !== 'accueil' ? 'Échap · Retour' : 'Échap · Reprendre');
      const radio = force?.querySelector('input[name="forcePluie"]:checked');
      if (radio && selectForce && selectForce.value !== radio.value) selectForce.value = radio.value;
      const souffle = vent?.querySelector('input[name="vent"]:checked');
      if (souffle && selectVent && selectVent.value !== souffle.value) selectVent.value = souffle.value;
      const pret = $('p-conditions-etat');
      attribut(pret, 'data-fv-discret', !pret?.textContent || /^(Conditions prêtes|Conditions choisies|Prêt)/.test(pret.textContent) ? 'true' : null);
      for (const label of racine.querySelectorAll('[data-fv-volume]')) {
        const choix = label.querySelector?.('input[type="radio"],input[type="checkbox"]');
        if (choix) attribut(label, 'data-fv-active', choix.checked ? 'true' : null);
      }
    }
    function panels() {
      if (detruit || !grand) return [];
      if (panneauxCarte) return panneauxCarte;
      const resultat = [], documentActif = doc.activeElement, zone = racine.getBoundingClientRect();
      const cadreVue = { x: zone.left || 0, y: zone.top || 0, width: zone.width || vue.innerWidth, height: zone.height || vue.innerHeight };
      for (const [element, spec] of volumes) {
        if (!element.isConnected || element.dataset.fvDiscret === 'true' || element.closest('[hidden],[inert],[data-page-inactive]')) continue;
        const style = vue.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || !element.getClientRects().length) continue;
        const r = element.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0) || r.right < 0 || r.bottom < 0 || r.left > vue.innerWidth || r.top > vue.innerHeight) continue;
        if (element.tagName === 'BUTTON' && spec.points && !B.ferroviewReleves?.coins(element, etat)) {
          spec.contourReleve = null;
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
        const place = B.ferroviewReleves?.coins(element, etat), re = place && B.ferroviewReleves.reperer(cadreVue);
        const coinsReleves = place ? place.coins.map(p => [re.x + p[0] * re.e, re.y + p[1] * re.e]) : undefined;
        if (place && element.tagName === 'BUTTON' && spec.contourReleve !== place) {
          // Le bouton entier suit la pente de son texte : son contour de clic est rendu dans son propre repère.
          const x = place.coins.map(p => p[0]), h = place.coins.map(p => p[1]), g = Math.min(...x), t = Math.min(...h), l = Math.max(...x) - g, m = Math.max(...h) - t;
          contourPointer(element, place.coins.map(p => [(p[0] - g) / l, (p[1] - t) / m])); spec.contourReleve = place; spec.contourDimensions = null;
        }
        if (spec.faceBasse) { hauteur = Math.min(r.height, 60 * (r.width / 220)); y = r.bottom - hauteur; }
        const points = spec.points?.map(([x, py]) => [r.left + x * r.width, y + py * hauteur]);
        const layer = spec.layer ?? (element.classList.contains('fv-decoration') ? 0 :
          element.tagName === 'FIELDSET' || spec.type === 'circuit' ? 1 :
          spec.type === 'tyre' || spec.type === 'slider' ? 4 : 3);
        resultat.push({ id: spec.id, type: NOMS[spec.type] || spec.type, element, x: r.left, y,
          width: r.width, height: hauteur, rect: { left: r.left, top: y, width: r.width, height: hauteur },
          points, coins: coinsReleves, posee: place?.posee, allume: place?.allume, lame: place?.lame, rayons: place?.rayons, tyre: spec.tyre, layer, radius: spec.radius ?? 12, depth: spec.depth ?? (spec.type === 'ribbon' ? 28 : 24), dessous: spec.dessous ?? (spec.type === 'ribbon' ? 30 : spec.type === 'button' ? 5 : 0),
          etatDelegue: !!spec.stateSource,
          state: { active: actif, hover: survol, focus: interaction === documentActif || interaction.contains(documentActif), disabled: !!(commande.disabled || radio?.matches(':disabled')) },
          actif, survol });
      }
      if (cleCarte) panneauxCarte = resultat;
      return resultat;
    }
    function dispose() {
      if (detruit) return; detruit = true;
      const actualisation = actualisationAdaptee && actualisationNative();
      ecoutes.forEach(f => f()); observateur?.disconnect(); suiviCarte?.disconnect(); oublierCarte(); restaurerPages();
      for (const { el, repere } of deplacements.reverse()) { repere.replaceWith(el); }
      for (const el of ajouts.reverse()) el.remove();
      for (const [el, original] of textes) if (el.isConnected) el.textContent = original;
      for (const [el, noms] of attributs) for (const [nom, valeur] of noms) { if (valeur == null) el.removeAttribute(nom); else el.setAttribute(nom, valeur); }
      // Les modes ont pu changer pendant l'habillage : ne pas restaurer une
      // ancienne visibilité ou un ancien libellé à la place de l'état courant.
      if (actualiser && actualisation) {
        actualiser.toggleAttribute('hidden', actualisation.masque);
        actualiser.textContent = actualisation.texte;
      }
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
