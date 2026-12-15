// Contrats DOM de FerroView ; ce banc ne simule ni CSS, ni pixels, ni rendu GPU.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
require('../src/ferroview-ui.js');
require('../src/ferroview-geometrie.js');
const UI = globalThis.BITUME.ferroviewUi;

function page() {
  const elements = [], doc = { activeElement: null };
  const ecoutes = () => {
    const listeners = new Map();
    return {
      addEventListener(nom, fn) { if (!listeners.has(nom)) listeners.set(nom, new Set()); listeners.get(nom).add(fn); },
      removeEventListener(nom, fn) { listeners.get(nom)?.delete(fn); },
      dispatchEvent(evt) { evt.target ||= this; for (const fn of listeners.get(evt.type) || []) fn.call(this, evt); }
    };
  };
  function element(tag, id = '') {
    const attributs = new Map(), proprietes = new Map();
    let contenu = '';
    const el = {
      ...ecoutes(), ownerDocument: doc, tagName: tag.toUpperCase(), parentElement: null,
      children: [], dataset: {}, className: '', disabled: false,
      get textContent() { return contenu + this.children.map(e => e.textContent).join(''); },
      set textContent(v) { contenu = String(v); for (const e of this.children) e.parentElement = null; this.children = []; },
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
        if (k === 'class') this.className = '';
        if (k.startsWith('data-')) delete this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
      },
      toggleAttribute(k, oui) { if (oui) this.setAttribute(k, ''); else this.removeAttribute(k); },
      append(enfant) { enfant.remove(); enfant.parentElement = this; this.children.push(enfant); },
      before(enfant) {
        const parent = this.parentElement; if (!parent) return;
        enfant.remove(); enfant.parentElement = parent; parent.children.splice(parent.children.indexOf(this), 0, enfant);
      },
      replaceWith(enfant) { this.before(enfant); this.remove(); },
      remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(e => e !== this); this.parentElement = null; },
      contains(cible) { return cible === this || this.children.some(c => c.contains(cible)); },
      click() { if (!this.matches(':disabled')) this.dispatchEvent({ type: 'click' }); },
      matches(s) {
        if (s === ':hover') return false;
        if (s === ':disabled') return this.disabled || !!this.parentElement?.closest('fieldset')?.disabled;
        return s.split(',').some(sel => {
          sel = sel.trim();
          const descendant = sel.match(/^(.*?)\s+(>\s+)?([^\s]+)$/);
          if (descendant) return this.matches(descendant[3]) && (descendant[2] ? !!this.parentElement?.matches(descendant[1]) : !!this.parentElement?.closest(descendant[1]));
          if (sel.endsWith(':checked')) { if (!this.checked) return false; sel = sel.slice(0, -8); }
          let juste = true;
          sel = sel.replace(/\[([\w-]+)(?:(\^?=)"([^"]*)")?\]/g, (_, nom, op, valeur) => {
            const v = this.getAttribute(nom);
            juste &&= op === '=' ? v === valeur : op === '^=' ? !!v?.startsWith(valeur) : v !== null;
            return '';
          });
          sel = sel.replace(/#([\w-]+)/g, (_, id) => { juste &&= this.id === id; return ''; });
          sel = sel.replace(/\.([\w-]+)/g, (_, nom) => { juste &&= this.classList.contains(nom); return ''; });
          return juste && (!sel || /^[a-z]+$/.test(sel) && this.tagName === sel.toUpperCase());
        });
      },
      closest(s) { for (let e = this; e; e = e.parentElement) if (e.matches(s)) return e; return null; },
      querySelectorAll(s) { return elements.filter(e => e !== this && this.contains(e) && e.matches(s)); },
      querySelector(s) { return this.querySelectorAll(s)[0] || null; },
      getClientRects() { return this.closest('[hidden],[inert]') ? [] : [this.rect]; },
      getBoundingClientRect() { return this.rect; },
      get isConnected() { return this === doc.body || !!this.parentElement?.isConnected; },
      get hidden() { return this.hasAttribute('hidden'); },
      set hidden(v) { this.toggleAttribute('hidden', !!v); },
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
  doc.createComment = () => element('#comment');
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
  const stands = element('div', 'pneus-stands'), joueurs = element('div'); joueurs.className = 'options';
  doc.getElementById('pause').append(stands); stands.append(joueurs);
  const pneus = [], zones = [];
  for (let n = 0; n < 4; n++) {
    const zone = element('fieldset', 'ps-pilote-' + n); zone.hidden = n > 0; joueurs.append(zone); zones.push(zone);
    zone.append(element('legend'));
    for (const value of ['slicks', 'inter', 'pluie', 'neige']) {
      const label = element('label'), input = element('input');
      input.setAttribute('type', 'radio'); input.setAttribute('name', 'pneusStand' + n); input.value = value; input.checked = value === 'inter';
      label.append(input); label.append(element('span')); zone.append(label);
      if (!n) pneus.push(input);
    }
    for (const [prefixe, texte] of [['ps-avaries-', 'Aucune avarie.'], ['ps-etat-', 'Montés : Intermédiaires · prochain arrêt : Pluie.']]) {
      const note = element('p', prefixe + n); note.className = 'note-pneus'; note.setAttribute('role', 'status');
      if (prefixe === 'ps-etat-') note.setAttribute('aria-live', 'polite');
      note.textContent = texte; zone.append(note);
    }
  }
  const preparation = doc.getElementById('preparation'), piste = element('div', 'p-piste');
  preparation.append(piste);
  const rotation = element('button', 'p-rotation'); rotation.textContent = 'Rotation désactivée';
  rotation.disabled = true; rotation.setAttribute('aria-pressed', 'true'); rotation.setAttribute('title', 'Mouvement réduit demandé dans le système');
  piste.append(rotation);
  for (const [id, texte] of [['b-precedent', 'Précédent'], ['b-suivant', 'Pilotes →'], ['b-depart', 'Départ →']]) {
    const bouton = element('button', id); bouton.textContent = texte; preparation.append(bouton);
  }
  const conditions = element('div', 'p-conditions'); preparation.append(conditions);
  const modes = new Map();
  for (const nom of ['saison', 'moment', 'meteo']) {
    const zone = element('fieldset', 'o-' + nom); conditions.append(zone); zone.append(element('legend'));
    modes.set(nom, ['manuel', 'aleatoire', 'reel'].map(value => {
      const label = element('label'), radio = element('input'); radio.setAttribute('type', 'radio');
      radio.setAttribute('name', nom + 'Mode'); radio.value = value; radio.checked = value === 'manuel'; label.append(radio); zone.append(label); return radio;
    }));
  }
  const actualiser = element('button', 'p-actualiser-conditions'); actualiser.textContent = 'Tirer à nouveau'; actualiser.hidden = true; conditions.append(actualiser);
  const mode = (nom, valeur) => modes.get(nom).forEach(r => { r.checked = r.value === valeur; });
  return { doc, jeu, piste, rotation, taille, pneus, zones, actualiser, mode, $: doc.getElementById };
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

verifier('Actualiser reste la commande native en mode manuel et retrouve son unique icône après une réécriture du jeu', () => {
  const p = page(); let clics = 0;
  p.actualiser.addEventListener('click', () => { clics++; });
  const api = UI.installer(p.jeu, { actif: true }), etat = { ecran: 'preparation', etape: 1 };
  api.update(etat);
  assert.equal(p.actualiser.hidden, false);
  assert.equal(p.actualiser.textContent, 'Actualiser les conditions');
  assert.equal(api.panels().find(v => v.id === 'p-actualiser-conditions').element, p.actualiser);
  const icone = p.actualiser.querySelector('svg');
  assert.ok(icone); assert.equal(icone.getAttribute('aria-hidden'), 'true');
  p.actualiser.click(); assert.equal(clics, 1, 'le clic atteint exactement le gestionnaire natif');
  for (let i = 0; i < 3; i++) {
    p.actualiser.textContent = 'Tirer à nouveau'; p.actualiser.hidden = true;
    assert.equal(icone.isConnected, false, 'textContent retire les enfants comme dans le DOM');
    api.update(etat);
    assert.equal(p.actualiser.querySelectorAll('svg').length, 1);
    assert.equal(p.actualiser.querySelector('svg'), icone, 'le SVG est réutilisé après chaque réécriture');
    assert.equal(p.actualiser.hidden, false);
  }
  p.actualiser.disabled = true; api.update(etat); p.actualiser.click();
  assert.equal(clics, 1, 'un disabled natif ne peut pas être contourné');
  assert.equal(api.panels().find(v => v.id === 'p-actualiser-conditions').state.disabled, true);
  assert.ok(['saison', 'moment', 'meteo'].every(nom => p.$('p-conditions').querySelector('input[name="' + nom + 'Mode"]:checked').value === 'manuel'));
  api.dispose();
  assert.equal(p.actualiser.hidden, true);
  assert.equal(p.actualiser.textContent, 'Tirer à nouveau');
  assert.equal(p.actualiser.disabled, true);
  assert.equal(p.actualiser.querySelector('svg'), null);
});

verifier('Actualiser restaure les modes courants en compact et au démontage, sans rétablir un ancien tirage', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true }), etat = { ecran: 'preparation', etape: 1 };
  api.update(etat); p.mode('meteo', 'aleatoire'); api.update(etat);
  p.taille(800, 700); api.update(etat);
  assert.equal(p.actualiser.hidden, false); assert.equal(p.actualiser.textContent, 'Tirer à nouveau');
  p.taille(1672, 941); api.update(etat); p.mode('meteo', 'reel');
  p.taille(800, 700); api.update(etat);
  assert.equal(p.actualiser.hidden, false); assert.equal(p.actualiser.textContent, 'Actualiser les conditions');
  p.taille(1672, 941); api.update(etat); p.mode('meteo', 'manuel');
  api.update({ ...etat, etape: 0 });
  assert.equal(p.actualiser.hidden, true, 'hors Conditions, la visibilité manuelle redevient native');
  api.update(etat); p.mode('saison', 'reel'); api.dispose();
  assert.equal(p.actualiser.hidden, false, 'le mode réel choisi après installation reste la source');
  assert.equal(p.actualiser.textContent, 'Actualiser les conditions');
  assert.equal(p.actualiser.querySelector('svg'), null);
});

verifier('Conditions et Garage et pilotes éclairent la vraie action suivante sans fabriquer de sélection ARIA', () => {
  const p = page(), api = UI.installer(p.jeu, { actif: true }), suivant = p.$('b-suivant');
  const panneau = () => api.panels().find(v => v.id === 'b-suivant');
  for (const [etape, libelle] of [[0, 'Conditions →'], [1, 'Garage et pilotes →'], [0, 'Conditions →']]) {
    api.update({ ecran: 'preparation', etape });
    assert.equal(suivant.textContent, libelle); assert.equal(panneau().state.active, true);
    assert.equal(panneau().element, suivant);
    assert.equal(suivant.hasAttribute('aria-selected'), false);
    assert.equal(suivant.hasAttribute('aria-pressed'), false);
  }
  suivant.disabled = true; api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(panneau().state.disabled, true); assert.equal(panneau().state.active, false);
  suivant.disabled = false; api.update({ ecran: 'preparation', etape: 2 });
  assert.equal(panneau().state.active, false);
  p.taille(800, 700); api.update({ ecran: 'preparation', etape: 1 });
  assert.equal(suivant.hasAttribute('data-fv-active'), false);
  p.taille(1672, 941); api.update({ ecran: 'titre' });
  assert.equal(suivant.hasAttribute('data-fv-active'), false);
  api.dispose(); assert.equal(suivant.hasAttribute('data-fv-active'), false);
});

verifier('les vrais états du stand sont ancrés et restaurés, seule la marche normale exacte est discrète', () => {
  const p = page(), avant = p.zones.map(z => z.children.slice()), avaries = p.$('ps-avaries-0'), service = p.$('ps-etat-0');
  const api = UI.installer(p.jeu, { actif: true }), etat = { ecran: 'pause', pagePause: 'stands' };
  api.update(etat);
  const support = p.$('fv-pause-etats-0');
  assert.equal(support.parentElement, p.zones[0]);
  assert.deepEqual(support.children, [avaries, service], 'mêmes nœuds, même ordre, pas de copie des annonces');
  // La tablette montre déjà le prochain train : la phrase normale reste dans la page pour les aides techniques, sans s'afficher.
  assert.equal(avaries.dataset.fvDiscret, 'true'); assert.equal(service.dataset.fvDiscret, 'true'); assert.match(service.textContent, /prochain arrêt : Pluie/);
  assert.equal(service.hidden, false); assert.equal(service.hasAttribute('aria-hidden'), false);
  assert.equal(avaries.getAttribute('role'), 'status'); assert.equal(service.getAttribute('aria-live'), 'polite');
  assert.equal(avaries.hasAttribute('aria-hidden'), false); assert.equal(avaries.hidden, false);
  const supports = () => api.panels().filter(v => v.id.startsWith('fv-pause-etats-'));
  assert.equal(support.dataset.fvDiscret, 'true'); assert.equal(supports().length, 0, 'en marche normale, aucune coque ne couvre la tablette');
  service.textContent = 'Service en cours : Pluie.'; api.update(etat);
  assert.equal(service.hasAttribute('data-fv-discret'), false);
  assert.equal(supports().length, 1, 'le champ du pilote masqué ne produit pas de support');
  assert.equal(supports()[0].element, support); assert.equal(supports()[0].type, 'panel');
  for (const message of ['Aucune avarie après le service.', 'Aucune avarie.']) {
    avaries.textContent = message; api.update(etat); assert.equal(avaries.dataset.fvDiscret, 'true');
  }
  for (const message of ['À réparer · aileron avant, suspension droite.', 'Dégâts légers.', 'État des avaries indisponible.', 'Aucune avarie. Remise en piste automatique en cours.']) {
    avaries.textContent = message; api.update(etat);
    assert.equal(avaries.hasAttribute('data-fv-discret'), false); assert.equal(avaries.textContent, message);
  }
  service.textContent = 'Service en cours : Pluie. Choix verrouillé jusqu’à sa fin.'; api.update(etat);
  assert.equal(service.hasAttribute('data-fv-discret'), false);
  avaries.textContent = 'Aucune avarie.'; service.textContent = ''; api.update(etat);
  assert.equal(support.dataset.fvDiscret, 'true'); assert.equal(supports().length, 0, 'aucune coque vide');
  service.textContent = 'Montés : Pluie. Service indisponible pour ce pilote.'; api.update(etat);
  assert.equal(supports().length, 1); assert.equal(service.hasAttribute('data-fv-discret'), false);
  api.dispose();
  for (let i = 0; i < p.zones.length; i++) assert.deepEqual(p.zones[i].children, avant[i], 'démontage à l’emplacement natif du joueur ' + i);
  assert.equal(avaries.hasAttribute('data-fv-discret'), false);
  assert.equal(p.$('fv-pause-etats-0'), null);
  assert.equal(service.textContent, 'Montés : Pluie. Service indisponible pour ce pilote.', 'le message natif courant est conservé');
});

function contient(points, x, y) {
  let dedans = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

function sansCroisement(points, nom) {
  const cote = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const surSegment = (p, a, b) => Math.abs(cote(a, b, p)) < 1e-8 &&
    p[0] >= Math.min(a[0], b[0]) - 1e-8 && p[0] <= Math.max(a[0], b[0]) + 1e-8 &&
    p[1] >= Math.min(a[1], b[1]) - 1e-8 && p[1] <= Math.max(a[1], b[1]) + 1e-8;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    if (j === i + 1 || i === 0 && j === points.length - 1) continue;
    const a = points[i], b = points[(i + 1) % points.length], c = points[j], d = points[(j + 1) % points.length];
    const croise = cote(a, b, c) * cote(a, b, d) < 0 && cote(c, d, a) * cote(c, d, b) < 0;
    assert.equal(croise || surSegment(a, c, d) || surSegment(b, c, d) || surSegment(c, a, b) || surSegment(d, a, b), false,
      nom + ' : arêtes non voisines ' + i + '/' + j);
  }
}

function maillageSain(triangles, nom) {
  assert.ok(triangles.length > 0);
  for (const triangle of triangles) {
    assert.equal(triangle.length, 6);
    assert.ok(triangle.every(p => p.length === 3 && p.every(Number.isFinite)), nom + ' : maillage fini');
    const [a, b, c] = triangle, u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]);
    assert.ok(Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-12, nom + ' : triangle non dégénéré');
  }
}

verifier('la bande unique d’Accueil porte les trois raccords et le pied de Réglages est décoratif', () => {
  const p = page(), G = globalThis.BITUME.ferroviewGeometrie, api = UI.installer(p.jeu, { actif: true }); api.update({ ecran: 'titre' });
  const arche = p.$('fv-titre-arche');
  arche.rect = { left: -100, top: 148, width: 1640, height: 360, right: 1540, bottom: 508 };
  const bandes = api.panels().filter(v => v.id === 'fv-titre-arche'); assert.equal(bandes.length, 1);
  assert.equal(arche.tagName, 'DIV'); assert.equal(arche.getAttribute('aria-hidden'), 'true');
  assert.equal(arche.hasAttribute('tabindex'), false); assert.equal(arche.hasAttribute('data-fv-contour'), false);
  assert.equal(bandes[0].layer, 0); assert.equal(bandes[0].state.active, false);
  for (const points of [bandes[0].points, G.echantillonnerContour(bandes[0].points)]) {
    for (const [x, y] of [[810, 230], [1086, 225], [1308, 244]]) assert.ok(contient(points, x, y), 'fond continu au raccord ' + x + '/' + y);
    for (const [x, y] of [[250, 220], [375, 217]]) assert.equal(contient(points, x, y), false, 'ouverture conservée au-dessus de Solo en ' + x + '/' + y);
  }
  const pied = p.$('fv-reglages-pied');
  assert.equal(pied.parentElement, p.$('reglages')); assert.equal(pied.getAttribute('aria-hidden'), 'true');
  assert.equal(api.panels().filter(v => v.id === 'fv-reglages-pied').length, 1);
  assert.equal(pied.hasAttribute('tabindex'), false);
  const entete = p.$('fv-reglages-tete');
  entete.rect = { left: -70, top: 62, width: 1470, height: 154, right: 1400, bottom: 216 };
  api.update({ ecran: 'reglages', ongletReglages: 'r-pilotage' });
  const volumeEntete = api.panels().find(v => v.element === entete);
  assert.ok(volumeEntete);
  for (const points of [volumeEntete.points, G.echantillonnerContour(volumeEntete.points)])
    for (const [x, y] of [[730, 177], [900, 177], [1100, 177]]) assert.ok(contient(points, x, y), 'en-tête Pilotage continu au raccord ' + x + '/' + y);
  for (const v of [bandes[0], volumeEntete]) {
    const points = v.points.map(([x, y]) => [x - v.x, y - v.y]);
    sansCroisement(points, v.id + ' / contour source');
    sansCroisement(G.echantillonnerContour(points), v.id + ' / contour échantillonné');
    maillageSain(G.ruban({ width: v.width, height: v.height, points, depth: v.depth, radius: v.radius }), v.id);
  }
  api.dispose(); assert.equal(p.$('fv-titre-arche'), null); assert.equal(p.$('fv-reglages-pied'), null);
});

verifier('les sept vrais boutons d’Accueil triangulent sans croisement et conservent leurs zones de clic', () => {
  const p = page(), G = globalThis.BITUME.ferroviewGeometrie;
  const boites = {
    solo: [-75, 224, 595, 280], multi: [-75, 420, 540, 242], reglages: [-75, 572, 535, 270],
    course: [520, 180, 292, 132], championnat: [793, 168, 301, 105], chrono: [1076, 176, 242, 94], 'sans-fin': [1299, 202, 240, 100]
  };
  // Les attributs des commandes viennent du gabarit réel ; seules leurs boîtes
  // CSS sont fournies au DOM simulé. Aucun contour n'est recopié dans le test.
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  const menu = html.match(/<nav\b[^>]*id="titre-modes"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(menu, 'le menu natif est présent');
  const nav = p.doc.createElement('nav'); nav.id = 'titre-modes'; p.$('titre').append(nav);
  const boutons = new Map();
  for (const [, attributs, contenu] of menu.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const bouton = p.doc.createElement('button');
    for (const [, nom, valeur] of attributs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) bouton.setAttribute(nom, valeur || '');
    const action = bouton.dataset.ouvrirTitre || bouton.dataset.aller;
    if (!boites[action]) continue;
    bouton.textContent = contenu.replace(/<[^>]*>/g, '');
    const [left, top, width, height] = boites[action];
    bouton.rect = { left, top, width, height, right: left + width, bottom: top + height };
    nav.append(bouton); boutons.set(action, bouton);
  }
  assert.equal(boutons.size, 7);
  const api = UI.installer(p.jeu, { actif: true }); api.update({ ecran: 'titre', pageTitre: 'solo' });
  const volumes = api.panels().filter(v => [...boutons.values()].includes(v.element));
  assert.equal(volumes.length, 7);
  for (const [nom, bouton] of boutons) {
    const v = volumes.find(v => v.element === bouton), [left, top, width, height] = boites[nom];
    assert.deepEqual(v.rect, { left, top, width, height });
    const points = v.points.map(([x, y]) => [x - left, y - top]);
    assert.ok(points.every(p => p.every(Number.isFinite) && p[0] >= -1e-8 && p[0] <= width + 1e-8 && p[1] >= -1e-8 && p[1] <= height + 1e-8), nom + ' : contour dans sa boîte');
    sansCroisement(points, nom + ' / forme');
    const triangles = G.ruban({ width, height, points, depth: v.depth, radius: v.radius });
    maillageSain(triangles, nom);
    assert.equal(bouton.dataset.fvContour, 'oui');
    const clic = [...bouton.style.getPropertyValue('--fv-contour').matchAll(/(-?[\d.]+)%\s+(-?[\d.]+)%/g)]
      .map(([, x, y]) => [Number(x) * width / 100, Number(y) * height / 100]);
    const contour = G.echantillonnerContour(points);
    assert.equal(clic.length, contour.length);
    for (let i = 0; i < clic.length; i++) {
      assert.ok(Math.abs(clic[i][0] - contour[i][0]) < 1e-5 && Math.abs(clic[i][1] - contour[i][1]) < 1e-5,
        nom + ' : même bord pour le clic et le maillage');
      assert.ok(clic[i][0] >= -1e-8 && clic[i][0] <= width + 1e-8 && clic[i][1] >= -1e-8 && clic[i][1] <= height + 1e-8);
    }
    sansCroisement(clic, nom + ' / clic');
    for (const x of [.4, .5, .6]) assert.ok(contient(points, width * x, height * .5) && contient(clic, width * x, height * .5), nom + ' : clic intérieur à ' + x);
  }
  api.dispose();
});

// 0.2.512 (15/12/2026) : lignes médianes des chevrons relevées sur la maquette 02 (ajustement des deux bras sur les
// pixels crème, méthode juste à ±1 px, vérifiée sur la capture 0.2.508) : extrémité haute, sommet, extrémité basse.
verifier('les chevrons ‹ › suivent la ligne médiane relevée, penchent comme les lettres et restent dans leur face cliquable', () => {
  require('../src/ferroview-releves.js');
  const R = globalThis.BITUME.ferroviewReleves, E = R.ECRANS['preparation/0'], feuille = R.css();
  const p = page();
  for (const id of ['p-apercu-prec', 'p-apercu-suiv']) { const b = p.doc.createElement('button'); b.id = id; p.piste.append(b); }
  const api = UI.installer(p.jeu, { actif: true });
  api.update({ ecran: 'preparation', etape: 0 });
  const MAQUETTE = { 'p-apercu-prec': [[273.0, 464.2], [253.4, 481.5], [264.3, 499.0]], 'p-apercu-suiv': [[1460.3, 464.8], [1471.8, 481.7], [1455.1, 499.2]] };
  for (const [id, attendu] of Object.entries(MAQUETTE)) {
    const svg = p.$(id).querySelector('svg'), trace = svg?.children.find(e => e.tagName === 'PATH');
    assert.ok(trace, id + ' : pictogramme tracé');
    assert.equal(svg.getAttribute('viewBox'), '0 0 64 64');
    const regle = feuille.match(new RegExp('#' + id + ' \\.fv-icone\\{[^}]*left:([-\\d.]+)px!important;top:([-\\d.]+)px!important;width:([\\d.]+)px!important;height:([\\d.]+)px'));
    assert.ok(regle, id + ' : boîte tirée du relevé');
    const [gauche, haut, largeur, hauteur] = regle.slice(1).map(Number);
    assert.equal(largeur, hauteur);
    const coins = E.commandes.find(c => c[0] === '#' + id)[1], hx = Math.min(...coins.map(q => q[0])), hy = Math.min(...coins.map(q => q[1]));
    const u = trace.getAttribute('d').match(/-?[\d.]+/g).map(Number), e = largeur / 64;
    assert.equal(u.length, 6, id + ' : trois sommets');
    const P = [0, 1, 2].map(k => [hx + gauche + u[2 * k] * e, hy + haut + u[2 * k + 1] * e]);
    P.forEach((q, k) => assert.ok(Math.hypot(q[0] - attendu[k][0], q[1] - attendu[k][1]) < 1.5,
      `${id} : point ${k} à (${q.map(v => v.toFixed(1))}) au lieu de (${attendu[k]})`));
    assert.ok(P[0][0] - P[2][0] > 4, id + ' : penché vers la droite, extrémité haute à droite de la basse');
    if (id === 'p-apercu-prec') assert.ok(P[1][0] < Math.min(P[0][0], P[2][0]) - 8, '‹ pointe à gauche');
    else assert.ok(P[1][0] > Math.max(P[0][0], P[2][0]) + 8, '› pointe à droite');
    // Le trait entier, demi-épaisseur comprise, reste sur la face dont le contour sert de zone de clic.
    const face = E.lames.find(l => l.commande === '#' + id && l.clicEntier).entier, demi = Number(trace.getAttribute('stroke-width')) * e / 2;
    for (const [a, b] of [[P[0], P[1]], [P[1], P[2]]]) {
      const d = [b[0] - a[0], b[1] - a[1]], n = Math.hypot(...d), normale = [-d[1] / n, d[0] / n];
      for (let t = 0; t <= 1; t += .1) for (const s of [-demi, demi]) {
        const x = a[0] + d[0] * t + normale[0] * s, y = a[1] + d[1] * t + normale[1] * s;
        assert.ok(contient(face, x, y), `${id} : trait hors de la face en (${x.toFixed(1)}, ${y.toFixed(1)})`);
      }
    }
  }
  api.dispose();
});

console.log(controles + ' contrôles UI FerroView réussis (DOM simulé, aucune mesure de pixels)');
