// Tableau de bord (lot L6, idées LibreCorsa « HUD radar » et « colour-blind palettes », réécrites) :
// radar de proximité, bandeau des drapeaux, placement des blocs et palette daltonienne. Les vraies fonctions
// de src/jeu.js sont extraites et exercées avec un canvas 2D et un DOM simulés ; la mise en page réelle et
// WebGL ne sont pas qualifiés ici.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/circuit.js';
import '../src/virages.js';
import '../src/conduite.js';
import '../src/degats.js';
import '../src/contacts.js';
import '../src/course.js';

const B = globalThis.BITUME;
const source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
function extrait(debut, fin) {
  const a = source.indexOf(debut), b = source.indexOf(fin, a);
  assert.ok(a >= 0 && b > a, 'bloc de production disponible : ' + debut);
  return source.slice(a, b);
}

// ------------------------------------------------------------------ palette daltonienne
const codeCouleur = extrait("  const couleursCss = new WeakMap();", "  // Écart d'une ligne de la tour");
function chargerCouleur(reglages) {
  return new Function('reglages', `"use strict"; ${codeCouleur}; return couleurCss;`)(reglages);
}
let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); } catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

verifier('sans réglages chargés, la couleurCss rend la livrée pure', () => {
  const couleurCss = chargerCouleur(undefined);
  const v = { id: 0, couleur: [.1, .25, .75] };
  assert.equal(couleurCss(v), 'rgb(26,64,191)');
});

verifier('chaque palette daltonienne donne douze teintes distinctes, indexées sur la voiture', () => {
  for (const mode of ['deuteranopie', 'protanopie', 'tritanopie']) {
    const couleurCss = chargerCouleur({ daltonisme: mode });
    const vues = new Set();
    for (let id = 0; id < 12; id++) vues.add(couleurCss({ id, couleur: [.5, .5, .5] }));
    assert.equal(vues.size, 12, 'douze livrées distinctes en ' + mode);
    // la même voiture garde la même teinte, et le choix est mémorisé par voiture
    const v = { id: 3, couleur: [.5, .5, .5] };
    assert.equal(couleurCss(v), couleurCss(v));
  }
});

verifier('une valeur de palette inconnue retombe sur la livrée', () => {
  const couleurCss = chargerCouleur({ daltonisme: 'augmente' });
  assert.equal(couleurCss({ id: 1, couleur: [.9, .1, .1] }), 'rgb(230,26,26)');
});

// ------------------------------------------------------------------ radar et bandeau
const codeHud = extrait('  const RADAR_PORTAE', '  function majHud(S, x = HUD1');
function chargerHud(reglages) {
  const creations = [];
  const document = {
    body: { nom: 'body' },
    createElement: tag => {
      const el = { tag, hidden: false, attributs: {}, style: {}, enfants: [],
        setAttribute(n, v) { this.attributs[n] = v; },
        appendChild(e) { this.enfants.push(e); return e; },
        getContext: () => ctx2d } ;
      creations.push(el);
      return el;
    }
  };
  const ctx2d = {
    appels: [], fillStyle: '', strokeStyle: '', lineWidth: 1,
    clearRect() { this.appels.push(['clearRect']); },
    beginPath() { this.appels.push(['beginPath']); },
    arc(x, y, r) { this.appels.push(['arc', x, y, r]); },
    moveTo(x, y) { this.appels.push(['moveTo', x, y]); },
    lineTo(x, y) { this.appels.push(['lineTo', x, y]); },
    closePath() { this.appels.push(['closePath']); },
    fill() { this.appels.push(['fill', this.fillStyle]); },
    stroke() { this.appels.push(['stroke', this.strokeStyle]); }
  };
  const texte = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } };
  const nomCourt = v => v.nom;
  const couleurCss = v => 'rgb(' + Math.round(v.couleur[0] * 255) + ',' + Math.round(v.couleur[1] * 255) + ',' + Math.round(v.couleur[2] * 255) + ')';
  const m = new Function('B', 'reglages', 'deps', `"use strict";
    const { texte, document, nomCourt, couleurCss } = deps;
    let horlogeReelle = 0;
    const PERIODE_PLAN = 1 / 15;
    ${codeHud}
    return { majRadar, majBandeauDrapeaux, placerRadar, heure: t => { horlogeReelle = t; } };
  `)(B, reglages, { texte, document, nomCourt, couleurCss });
  return { ...m, ctx2d, creations };
}

function course() {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const co = B.course.creer(c, { graine: 2048, rivaux: 4 });
  co.phase = 'course'; co.feux.vert = true;
  return { c, co, j: co.joueur };
}

verifier('radar : créé une fois par affichage, appendu à son DOM, dessiné à 15 Hz', () => {
  const h = chargerHud({ radar: 'oui', radarPosition: 'bas-droite' });
  const { co, j } = course();
  const dom = { enfants: [], appendChild(e) { this.enfants.push(e); return e; } };
  const x = { dom };
  j.etat.s = 1000;
  co.voitures[1].etat.s = 1030;      // à 30 m devant
  co.voitures[2].etat.s = 990;       // à 10 m derrière
  co.voitures[3].etat.s = 1400;      // hors portée (400 m)
  h.majRadar(x, co, j);
  assert.equal(dom.enfants.length, 1, 'une seule toile ajoutée au DOM de l’affichage');
  const cv = dom.enfants[0];
  assert.equal(cv.tag, 'canvas');
  assert.equal(cv.hidden, false);
  assert.equal(cv.style.bottom, '120px');
  assert.equal(cv.style.right, '14px');
  assert.ok(h.ctx2d.appels.some(a => a[0] === 'arc'), 'le radar trace des cercles');
  const avant = h.ctx2d.appels.length;
  h.majRadar(x, co, j);
  assert.equal(h.ctx2d.appels.length, avant, 'à la même heure réelle, pas de redessin (15 Hz)');
  h.heure(1);
  h.majRadar(x, co, j);
  assert.ok(h.ctx2d.appels.length > avant, 'une heure plus tard, l’image est redessinée');
  assert.equal(dom.enfants.length, 1, 'jamais une seconde toile');
});

verifier('radar : désarmé ou chrono, il se tait ; la tête et les voitures en danger sont cerclées', () => {
  const h = chargerHud({ radar: 'oui', radarPosition: 'haut-gauche' });
  const { co, j } = course();
  const dom = { enfants: [], appendChild(e) { this.enfants.push(e); return e; } };
  const x = { dom };
  j.etat.s = 500; co.voitures[1].etat.s = 520;
  B.conduite.declencherAccident(co.voitures[1].etat, {});
  h.majRadar(x, co, j);
  const cerclage = h.ctx2d.appels.filter(a => a[0] === 'stroke' && a[1] === '#FFD500');
  assert.ok(cerclage.length >= 1, 'la voiture en danger porte un anneau jaune');
  const x2 = { dom: { enfants: [], appendChild(e) { this.enfants.push(e); return e; } } };
  h.majRadar(x2, co, j);
  assert.equal(x2.dom.enfants[0].style.top, '320px');
  assert.equal(x2.dom.enfants[0].style.left, '14px');
  // désarmé : rien
  const h2 = chargerHud({ radar: 'non' });
  const x3 = { dom };
  h2.majRadar(x3, co, j);
  assert.equal(dom.enfants.length, 1, 'radar « non » : aucune toile créée');
  // chrono : rien
  const h3 = chargerHud({ radar: 'oui' });
  co.mode = 'chrono';
  const x4 = { dom: { enfants: [], appendChild(e) { this.enfants.push(e); return e; } } };
  h3.majRadar(x4, co, j);
  assert.equal(x4.dom.enfants.length, 0, 'en chrono, pas de radar');
});

verifier('radar : absent sans voisine proche, apparaît au corps à corps, s’efface 1,2 s après', () => {
  const h = chargerHud({ radar: 'oui', radarPosition: 'bas-droite' });
  const { co, j } = course();
  const dom = { enfants: [], appendChild(e) { this.enfants.push(e); return e; } };
  const x = { dom };
  j.etat.s = 1000;
  for (const [k, v] of co.voitures.entries()) if (v !== j) v.etat.s = 1500 + 100 * k;
  h.majRadar(x, co, j);
  assert.equal(dom.enfants.length, 0, 'personne à moins de 35 m : aucune toile posée sur le cockpit');
  const v = co.voitures.find(o => o !== j);
  v.etat.s = 1002; v.etat.d = j.etat.d + 2.5;          // flanc contre flanc, à droite
  h.heure(1); h.majRadar(x, co, j);
  assert.equal(dom.enfants.length, 1);
  assert.equal(dom.enfants[0].style.opacity, '.9', 'voisine au contact : radar visible');
  assert.ok(h.ctx2d.appels.some(a => a[0] === 'fill' && /230,40,30/.test(a[1])), 'contact latéral signalé en rouge');
  v.etat.s = 1500;
  h.heure(1.5); h.majRadar(x, co, j);
  assert.equal(dom.enfants[0].style.opacity, '.9', 'maintenu juste après la sortie');
  h.heure(2.5); h.majRadar(x, co, j);
  assert.equal(dom.enfants[0].style.opacity, '0', 'effacé après 1,2 s sans voisine');
  assert.equal(dom.enfants.length, 1, 'toujours une seule toile');
});

verifier('radar : posé au-dessus du bloc vitesse mesuré, quelle que soit sa taille', () => {
  const r = chargerHud({ radar: 'oui', radarPosition: 'bas-droite' });
  const tableau = { getBoundingClientRect: () => ({ top: 1000, height: 180 }) };
  const dom = { getBoundingClientRect: () => ({ bottom: 1200, height: 1200 }), querySelector: sel => sel === '.hud-bas .tableau' ? tableau : null };
  const el = { style: {} };
  r.placerRadar(el, dom);
  assert.equal(el.style.bottom, '210px', '1200 − 1000 + 10 : au-dessus du nom du pilote et de la vitesse');
  assert.equal(el.style.right, '14px');
  const petit = { getBoundingClientRect: () => ({ top: 1150, height: 50 }) };
  r.placerRadar(el, { ...dom, querySelector: () => petit });
  assert.equal(el.style.bottom, '120px', 'jamais plus bas que le retrait d’origine');
  r.placerRadar(el, { ...dom, querySelector: () => ({ getBoundingClientRect: () => ({ top: 0, height: 0 }) }) });
  assert.equal(el.style.bottom, '120px', 'bloc masqué (tableau réduit) : retrait d’origine');
});

verifier('bandeau : jaune, sécurité, bleu par voiture, et silence à la piste libre', () => {
  const h = chargerHud({ radar: 'non' });
  const { co, j } = course();
  const dom = { enfants: [], appendChild(e) { this.enfants.push(e); return e; } };
  const x = { dom };
  h.majBandeauDrapeaux(x, co, j);
  assert.equal(dom.enfants.length, 0, 'piste libre : pas de bandeau');
  co.drapeaux.etat = 'jaune';
  h.majBandeauDrapeaux(x, co, j);
  assert.equal(dom.enfants.length, 1);
  assert.match(dom.enfants[0].textContent, /DRAPEAU JAUNE/);
  co.drapeaux.etat = 'securite';
  h.heure(.1);
  h.majBandeauDrapeaux(x, co, j);
  assert.match(dom.enfants[0].textContent, /DRAPEAU JAUNE · voiture immobilisée/);
  co.drapeaux.etat = 'vert';
  co.drapeaux.bleu[j.id] = 2;
  h.majBandeauDrapeaux(x, co, j);
  assert.match(dom.enfants[0].textContent, /DRAPEAU BLEU · /);
  assert.equal(dom.enfants[0].style.background, '#0072B2');
  co.drapeaux.bleu[j.id] = -1;
  h.majBandeauDrapeaux(x, co, j);
  assert.equal(dom.enfants[0].hidden, true, 'drapeaux tombés : bandeau masqué');
});

verifier('placement : les quatre coins du radar sont posés aux bons côtés', () => {
  const ATTENDU = { 'bas-gauche': ['bottom', '250px', 'left', '14px'], 'haut-gauche': ['top', '320px', 'left', '14px'],
    'haut-droite': ['top', '120px', 'right', '14px'], 'bas-droite': ['bottom', '120px', 'right', '14px'] };
  for (const [pos, attendu] of Object.entries(ATTENDU)) {
    const r = chargerHud({ radar: 'oui', radarPosition: pos });
    const el = { style: {} };
    r.placerRadar(el);
    for (let k = 0; k < 4; k += 2) assert.equal(el.style[attendu[k]], attendu[k + 1], pos + ' : ' + attendu[k]);
    for (const k of ['top', 'bottom', 'left', 'right'].filter(k => !attendu.includes(k)))
      assert.equal(el.style[k], '', pos + ' : ' + k + ' vidé');
  }
});

console.log('---');
console.log(nbOk + ' vérifications tableau de bord réussies (DOM et canvas simulés, mise en page non qualifiée)');