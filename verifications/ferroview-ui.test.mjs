// Contrats DOM de FerroView ; ce banc ne simule ni CSS, ni pixels, ni rendu GPU.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../src/ferroview-ui.js');
require('../src/ferroview-geometrie.js');
const UI = globalThis.BITUME.ferroviewUi;
const G = globalThis.BITUME.ferroviewGeometrie;

function page() {
  const elements = [], doc = { activeElement: null };
  const ecoutes = () => ({ addEventListener() {}, removeEventListener() {} });
  function element(tag, id = '') {
    const attributs = new Map(), proprietes = new Map();
    const el = {
      ...ecoutes(), ownerDocument: doc, tagName: tag.toUpperCase(), parentElement: null,
      children: [], dataset: {}, className: '', disabled: false, textContent: '',
      rect: { left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40 },
      style: { getPropertyValue: k => proprietes.get(k) || '', setProperty: (k, v) => proprietes.set(k, v) },
      getAttribute: k => attributs.has(k) ? attributs.get(k) : null,
      hasAttribute: k => attributs.has(k),
      setAttribute(k, v) {
        attributs.set(k, String(v));
        if (k === 'class') this.className = String(v);
        if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v);
      },
      removeAttribute(k) {
        attributs.delete(k);
        if (k.startsWith('data-')) delete this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
      },
      toggleAttribute(k, oui) { if (oui) this.setAttribute(k, ''); else this.removeAttribute(k); },
      append(enfant) { enfant.parentElement = this; this.children.push(enfant); },
      remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(e => e !== this); this.parentElement = null; },
      contains(cible) { return cible === this || this.children.some(c => c.contains(cible)); },
      matches(s) {
        if (s === ':hover') return false;
        if (s === ':disabled') return this.disabled;
        return s.split(',').some(sel => {
          const descendant = sel.trim().match(/^#([\w-]+)\s+(\[[\w-]+\])$/);
          if (descendant) {
            if (!this.matches(descendant[2])) return false;
            for (let parent = this.parentElement; parent; parent = parent.parentElement) if (parent.id === descendant[1]) return true;
            return false;
          }
          const attr = sel.trim().match(/^\[([\w-]+)\]$/);
          return !!attr && this.hasAttribute(attr[1]);
        });
      },
      closest(s) { for (let e = this; e; e = e.parentElement) if (e.matches(s)) return e; return null; },
      querySelectorAll(s) { return elements.filter(e => e !== this && this.contains(e) && e.matches(s)); },
      querySelector(s) { return this.querySelectorAll(s)[0] || null; },
      getClientRects() { return this.closest('[hidden],[inert]') ? [] : [this.rect]; },
      getBoundingClientRect() { return this.rect; },
      get isConnected() { return this === doc.body || !!this.parentElement?.isConnected; },
      get id() { return this.getAttribute('id') || ''; },
      set id(v) { this.setAttribute('id', v); }
    };
    el.classList = { contains: nom => el.className.split(/\s+/).includes(nom) };
    if (id) el.id = id;
    elements.push(el); return el;
  }
  doc.body = element('body');
  doc.createElement = tag => element(tag);
  doc.createElementNS = (_, tag) => element(tag);
  doc.getElementById = id => elements.find(e => e.id === id && e.isConnected) || null;
  doc.defaultView = { ...ecoutes(), location: { search: '' }, innerWidth: 1672, innerHeight: 941,
    getComputedStyle: e => ({ display: e.closest('[hidden],[inert]') ? 'none' : 'block', visibility: 'visible' }) };
  const jeu = element('main', 'jeu'); doc.body.append(jeu);
  function taille(w, h) {
    jeu.rect = { left: 0, top: 0, width: w, height: h, right: w, bottom: h };
    doc.defaultView.innerWidth = w; doc.defaultView.innerHeight = h;
  }
  taille(1672, 941);
  for (const id of ['titre', 'preparation', 'reglages', 'pause']) jeu.append(element('section', id));
  doc.getElementById('pause').append(element('div', 'pneus-stands'));
  for (const [id, texte] of [['b-reprendre', 'Reprendre'], ['pause-vers-stands', 'Stratégie de stand'], ['pause-vers-options', 'Options de séance']]) {
    const bouton = element('button', id); bouton.textContent = texte; doc.getElementById('pause').append(bouton);
  }
  const preparation = doc.getElementById('preparation'), piste = element('div', 'p-piste');
  preparation.append(piste);
  for (const id of ['p-piste', 'p-conditions', 'p-pilotes', 'p-bilan']) {
    const onglet = element('button', 'onglet-' + id); onglet.setAttribute('data-menu-tab', id); preparation.append(onglet);
  }
  const rotation = element('button', 'p-rotation'); rotation.textContent = 'Rotation désactivée';
  rotation.disabled = true; rotation.setAttribute('aria-pressed', 'true'); rotation.setAttribute('title', 'Mouvement réduit demandé dans le système');
  piste.append(rotation);
  for (const [id, texte] of [['b-precedent', 'Précédent'], ['b-suivant', 'Pilotes →'], ['b-depart', 'Départ →']]) {
    const bouton = element('button', id); bouton.textContent = texte; preparation.append(bouton);
  }
  return { doc, jeu, piste, rotation, taille, $: doc.getElementById };
}

let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

verifier('le mode inactif ne transforme aucune commande', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: false });
  api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(p.jeu.hasAttribute('data-fv-ui'), false);
  assert.equal(p.rotation.textContent, 'Rotation désactivée');
  assert.deepEqual(api.panels(), []);
});

verifier('l’étape, son action suivante et le gel du tracé utilisent les vrais contrôles', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true });
  api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(p.jeu.dataset.fvEtape, '1');
  assert.equal(p.$('b-suivant').textContent, 'Garage et pilotes →');
  assert.equal(p.rotation.textContent, 'Figer le tracé');
  assert.equal(p.rotation.disabled, true);
  assert.equal(p.rotation.getAttribute('title'), 'Mouvement réduit demandé dans le système');
  assert.equal(p.rotation.getAttribute('aria-pressed'), 'true');
  assert.equal(p.jeu.dataset.fvTraceFigee, 'oui');
  assert.equal(api.panels().some(x => x.element === p.rotation), false, 'aucun panneau sous toute la phrase');
  const poignee = api.panels().find(x => x.id === 'fv-rotation-poignee');
  assert.equal(poignee.state.active, true); assert.equal(poignee.state.disabled, true);
  assert.equal(poignee.radius, 14); assert.equal(poignee.depth, 5);
  assert.equal(p.$('fv-rotation-rail').parentElement, p.piste);
  p.rotation.disabled = false; p.rotation.setAttribute('aria-pressed', 'false');
  api.update({ ecran: 'preparation', etape: 0 });
  assert.equal(p.jeu.dataset.fvTraceFigee, 'non');
  assert.equal(api.panels().find(x => x.id === 'fv-rotation-poignee').state.active, false);
  api.dispose();
});

verifier('les actions principales sont décrites sans fabriquer un focus ou une sélection', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true });
  const principales = ['b-depart', 'b-suivant'];
  for (const etat of [{ ecran: 'preparation', etape: 0 }, { ecran: 'preparation', etape: 3 }, { ecran: 'pause', pagePause: 'stands' }]) {
    api.update(etat);
    assert.deepEqual(api.panels().filter(x => x.primary).map(x => x.id).sort(), principales);
    for (const id of principales) {
      const panneau = api.panels().find(x => x.id === id);
      assert.equal(panneau.element, p.$(id));
      assert.equal(panneau.state.active, false);
      assert.equal(panneau.state.focus, false);
      assert.equal(p.$(id).hasAttribute('aria-selected'), false);
    }
  }
  p.doc.activeElement = p.$('pause-vers-stands');
  const secondaire = api.panels().find(x => x.id === 'pause-vers-stands');
  assert.equal(secondaire.state.focus, true); assert.equal(secondaire.primary, false);
  const reprendre = api.panels().find(x => x.id === 'b-reprendre');
  assert.equal(reprendre.primary, false, 'Reprendre reste sans accent primaire sur la page Stratégie');
  assert.equal(reprendre.state.active, false); assert.equal(reprendre.state.focus, false);
  assert.equal(p.$('b-reprendre').textContent, 'Reprendre');
  api.dispose();
});

verifier('large → compact → large rend les libellés natifs et préserve le mouvement réduit', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true });
  api.update({ ecran: 'preparation', etape: 1 });
  p.taille(800, 700); api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(p.jeu.dataset.fvLayout, 'compact');
  assert.equal(p.rotation.textContent, 'Rotation désactivée');
  assert.equal(p.$('b-suivant').textContent, 'Pilotes →');
  assert.deepEqual(api.panels(), []);
  p.rotation.disabled = false; api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(p.rotation.textContent, 'Reprendre la rotation');
  p.rotation.setAttribute('aria-pressed', 'false'); api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(p.rotation.textContent, 'Figer le tracé');
  p.taille(1672, 941); api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(p.jeu.dataset.fvLayout, 'large');
  assert.equal(p.$('b-suivant').textContent, 'Garage et pilotes →');
  assert.equal(p.rotation.getAttribute('aria-pressed'), 'false');
  api.dispose();
  assert.equal(p.jeu.hasAttribute('data-fv-ui'), false);
  assert.equal(p.$('fv-rotation-rail'), null);
  assert.equal(p.$('fv-rotation-poignee'), null);
  assert.equal(p.rotation.getAttribute('aria-pressed'), 'false', 'le démontage ne remplace pas l’état natif');
});

verifier('les supports continus restent sous les contrôles et leurs contours sont triangulables', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true });
  api.update({ ecran: 'preparation', etape: 0 });
  // On applique seulement les boîtes inline des deux décors. Les positions
  // CSS des contrôles et le résultat GPU restent à vérifier par les captures.
  const supports = () => {
    for (const id of ['fv-preparation-tete', 'fv-preparation-pied']) {
      const el = p.$(id), valeurs = Object.fromEntries([...el.style.cssText.matchAll(/(left|top|width|height):(-?[\d.]+)px/g)].map(m => [m[1], Number(m[2])]));
      el.rect = { ...valeurs, right: valeurs.left + valeurs.width, bottom: valeurs.top + valeurs.height };
      assert.equal(el.getAttribute('aria-hidden'), 'true');
    }
    return api.panels().filter(x => x.id === 'fv-preparation-tete' || x.id === 'fv-preparation-pied');
  };
  function trianguler() {
    for (const panneau of supports()) {
      assert.equal(panneau.layer, 0);
      assert.ok(panneau.points.every(([x, y]) => Number.isFinite(x + y) && x >= panneau.x && y >= panneau.y && x <= panneau.x + panneau.width && y <= panneau.y + panneau.height));
      assert.doesNotThrow(() => G.ruban({ width: panneau.width, height: panneau.height, points: panneau.points.map(([x, y]) => [x - panneau.x, y - panneau.y]) }));
    }
  }
  trianguler();
  const circuit = supports(), teteCircuit = circuit.find(x => x.id === 'fv-preparation-tete'), piedCircuit = circuit.find(x => x.id === 'fv-preparation-pied');
  assert.deepEqual(piedCircuit.rect, { left: -80, top: 640, width: 1830, height: 341 });
  for (const onglet of api.panels().filter(x => x.id.startsWith('onglet-p-'))) assert.ok(onglet.layer > teteCircuit.layer);
  assert.equal(api.panels().filter(x => x.id.startsWith('onglet-p-')).length, 4);
  function bordSuperieur(points, x) {
    const coupes = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if (Math.min(a[0], b[0]) <= x && x <= Math.max(a[0], b[0]) && a[0] !== b[0]) coupes.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
    }
    return Math.min(...coupes);
  }
  for (const x of [200, 840]) assert.ok(bordSuperieur(piedCircuit.points, x) >= 780 && bordSuperieur(piedCircuit.points, x) <= 800, 'le pied passe sous les jauges, hors du centre du tracé');
  assert.ok(bordSuperieur(piedCircuit.points, 1600) < 680, 'le pied rejoint le bouton à droite');
  api.update({ ecran: 'preparation', etape: 1 });
  assert.notDeepEqual(supports().find(x => x.id === 'fv-preparation-tete').points, teteCircuit.points);
  const piedConditions = supports().find(x => x.id === 'fv-preparation-pied');
  assert.deepEqual(piedConditions.rect, { left: -80, top: 660, width: 1830, height: 390 }, 'les étapes suivantes retrouvent aussi leur boîte inline historique');
  assert.deepEqual(piedConditions.points[0], [-80, 816]);
  assert.deepEqual(piedConditions.points[2], [194.5, 660]);
  trianguler();
  for (const etape of [2, 3]) {
    api.update({ ecran: 'preparation', etape });
    const piedEtape = supports().find(x => x.id === 'fv-preparation-pied');
    assert.deepEqual(piedEtape.rect, piedConditions.rect);
    assert.deepEqual(piedEtape.points, piedConditions.points);
  }
  api.update({ ecran: 'preparation', etape: 1 });
  api.update({ ecran: 'preparation', etape: 0 });
  assert.deepEqual(supports().map(x => ({ rect: x.rect, points: x.points })), circuit.map(x => ({ rect: x.rect, points: x.points })), 'Conditions → Circuit restaure le contour et toutes ses coordonnées');
  api.dispose();
  assert.equal(p.$('fv-preparation-tete'), null);
  assert.equal(p.$('fv-preparation-pied'), null);
});

console.log(controles + ' contrôles UI FerroView réussis (DOM simulé, aucune mesure de pixels)');
