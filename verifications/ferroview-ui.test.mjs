// Contrats DOM de FerroView ; ce banc ne simule ni CSS, ni pixels, ni rendu GPU.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../src/ferroview-ui.js');
const UI = globalThis.BITUME.ferroviewUi;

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
          sel = sel.trim();
          if (/^[a-z]+$/.test(sel)) return this.tagName === sel.toUpperCase();
          const debutNom = sel.match(/^input\[name\^="([^"]+)"\]$/);
          if (debutNom) return this.tagName === 'INPUT' && (this.getAttribute('name') || '').startsWith(debutNom[1]);
          const type = sel.match(/^input\[type="([^"]+)"\]$/);
          if (type) return this.tagName === 'INPUT' && this.getAttribute('type') === type[1];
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
  const pneus = ['slicks', 'inter', 'pluie', 'neige'].map(value => {
    const label = element('label'), input = element('input');
    input.setAttribute('type', 'radio'); input.setAttribute('name', 'pneusStand'); input.value = value; input.checked = value === 'inter';
    label.append(input); label.append(element('span')); doc.getElementById('pneus-stands').append(label);
    return input;
  });
  const preparation = doc.getElementById('preparation'), piste = element('div', 'p-piste');
  preparation.append(piste);
  const rotation = element('button', 'p-rotation'); rotation.textContent = 'Rotation désactivée';
  rotation.disabled = true; rotation.setAttribute('aria-pressed', 'true'); rotation.setAttribute('title', 'Mouvement réduit demandé dans le système');
  piste.append(rotation);
  for (const [id, texte] of [['b-precedent', 'Précédent'], ['b-suivant', 'Pilotes →'], ['b-depart', 'Départ →']]) {
    const bouton = element('button', id); bouton.textContent = texte; preparation.append(bouton);
  }
  return { doc, jeu, piste, rotation, taille, pneus, $: doc.getElementById };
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

verifier('le volume pneu reçoit la sélection et le focus de son vrai label', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true });
  const etat = { ecran: 'pause', pagePause: 'stands' };
  api.update(etat);
  const volumes = () => api.panels().filter(v => v.type === 'tyre');
  assert.equal(volumes().length, 4);
  assert.ok(volumes().every(v => v.etatDelegue && v.element.getAttribute('aria-hidden') === 'true'));
  assert.deepEqual(volumes().map(v => v.state.active), [false, true, false, false]);
  p.pneus.forEach(input => { input.checked = input.value === 'pluie'; });
  p.doc.activeElement = p.pneus[2]; p.pneus[2].disabled = true;
  api.update(etat);
  assert.deepEqual(volumes().map(v => v.state.active), [false, false, true, false]);
  assert.equal(volumes()[2].state.focus, true); assert.equal(volumes()[2].state.disabled, true);
  api.dispose();
  assert.ok(p.pneus.every(input => input.isConnected));
  assert.equal(p.pneus[2].checked, true, 'les radios restent les commandes natives');
});

console.log(controles + ' contrôles UI FerroView réussis (DOM simulé, aucune mesure de pixels)');
