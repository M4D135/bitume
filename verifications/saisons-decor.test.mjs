// Décor de saison (lots S2/S3/S4 et fanions d'été) : présence par saison, déterminisme à graine
// égale, comptes bornés par palier, aucune collision, densité des fleurs selon la saison et
// palettes automne monotone / printemps fleuri. Tout est procédural et sans hasard partagé.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
for (const f of ['ferro/render-shared', 'circuit', 'couverts', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bosquets', 'bords', 'decor']) charger(f);
const B = globalThis.BITUME, C = B.circuit, D = B.decor, S = B.saisons;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };
const foret = C.creer(11, { theme: 'foret', longueur: 4200 });
const montagne = C.creer(47, { theme: 'montagne', longueur: 5200 });
const cote = C.creer(29, { theme: 'cote', longueur: 3600 });
const lotsSaison = d => d.lots.filter(l => l.saisonDecor);
const formes = d => {
  const compte = {};
  for (const l of lotsSaison(d)) for (const o of l.objets) compte[o.shape] = (compte[o.shape] || 0) + 1;
  return compte;
};
const empreinte = d => JSON.stringify(lotsSaison(d).map(l => ({
  saison: l.saison, objets: l.objets.map(o => [o.shape, o.p, o.s, o.r, o.mat, o.color, o.emissive || 0]),
  loin: (l.loin || []).length })));

verifier('décor de saison : jamais sans saison explicite, jamais en collision', () => {
  for (const [c, nom] of [[foret, 'foret'], [montagne, 'montagne'], [cote, 'cote']]) {
    const sans = D.construire(c, {});
    assert.equal(lotsSaison(sans).length, 0, nom + ' : un lot de saison sans saison demandée');
    for (const id of S.IDS) {
      const d = D.construire(c, { saison: id });
      for (const l of lotsSaison(d)) for (const o of l.objets.concat(l.loin || [])) {
        assert(!o.collision, nom + ' ' + id + ' : décor de saison en collision');
        assert(!o.solidePhysX, nom + ' ' + id + ' : décor de saison en solide');
      }
      assert.equal(D.construire(c, { saison: id, vegetation: false }).obstacles.length, sans.obstacles.length,
        nom + ' ' + id + ' : les obstacles changent avec la saison');
    }
  }
});

verifier('été : fanions de fête sur la ligne droite, bornés et colorés', () => {
  for (const c of [foret, montagne]) {
    for (const qualite of ['low', 'medium', 'high']) {
      const d = D.construire(c, { saison: 'ete', qualite });
      const sa = lotsSaison(d);
      assert(sa.length <= 1, 'plus d’un lot de fanions');
      const n = sa.reduce((total, l) => total + l.objets.length, 0);
      const attendu = { low: 3, medium: 4, high: 5 }[qualite] * 17;
      assert(n <= attendu, qualite + ' : trop de fanions ' + n);
      assert(n > 0, qualite + ' : aucun fanion posé');
      const compte = formes(d);
      assert.equal(compte.wedge, 7 * n / 17, 'sept fanions par travée, un par creux du câble');
      for (const l of sa) for (const o of l.objets) if (o.shape === 'wedge') assert(o.color && o.color[0] + o.color[1] + o.color[2] > .5, 'fanion sombre');
    }
  }
});

verifier('hiver : bonhommes et sapins illuminés hors du Sud, comptes par palier', () => {
  const precedent = { low: 0, medium: 0, high: 0 };
  for (const qualite of ['low', 'medium', 'high']) {
    const d = D.construire(foret, { saison: 'hiver', qualite });
    const compte = formes(d);
    const boules = compte.sphere || 0, anneaux = compte.ring || 0, ampoules = compte.octa || 0;
    assert(boules >= 3 * 3, qualite + ' : bonhommes absents');
    assert(anneaux >= 2 * 2 && ampoules >= 12 * 2, qualite + ' : sapins sans guirlandes');
    for (const l of lotsSaison(d)) for (const o of l.objets) if (o.shape === 'octa' && o.mat === 5)
      assert(o.emissive > 0, 'ampoule sans émission : les guirlandes ne brillent pas la nuit');
    assert(boules >= precedent[qualite], 'compte hivernal non croissant');
    precedent[qualite] = boules;
  }
  assert.equal(lotsSaison(D.construire(cote, { saison: 'hiver' })).length, 0, 'neige inventée sur Port-Sable');
});

verifier('déterminisme : la même graine redonne le même décor de saison, au bit près', () => {
  for (const id of ['ete', 'hiver']) {
    const a = D.construire(foret, { saison: id }), b = D.construire(foret, { saison: id });
    assert.equal(empreinte(a), empreinte(b), id + ' : deux constructions diffèrent');
    const autre = D.construire(C.creer(12, { theme: 'foret', longueur: 4200 }), { saison: id });
    assert.notEqual(empreinte(a), empreinte(autre), id + ' : la graine ne change rien');
  }
});

verifier('printemps : le tapis de fleurs suit la saison ; automne plus clair ; l’été sert de référence', () => {
  const options = { qualite: 'high', organique: true, vegetation: true, vegetationQualite: 'high' };
  const ete = D.construire(foret, { ...options, saison: 'ete' }).vegetation.fleurs;
  const printemps = D.construire(foret, { ...options, saison: 'printemps' }).vegetation.fleurs;
  const automne = D.construire(foret, { ...options, saison: 'automne' }).vegetation.fleurs;
  assert(printemps > ete, 'printemps pas plus fleuri que l’été : ' + printemps + ' contre ' + ete);
  assert(automne < ete, 'automne pas moins fleuri que l’été : ' + automne);
  // Sans saison explicite ni organique, la densité historique fixe reste exactement la même.
  const historique = D.construire(foret, { qualite: 'high', organique: true, vegetation: true, vegetationQualite: 'high' }).vegetation.fleurs;
  assert.equal(historique, ete, 'la densité historique a bougé');
});

verifier('automne monotone et printemps fleuri dans teinte()', () => {
  const base = [.17, .31, .09], sortie = [0, 0, 0];
  const lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  let moyenne = 0, n = 0, plusClair = 0, plusSombre = 1;
  for (let i = 0; i < 60; i++) {
    const x = (i % 10) * 37 - 180, z = Math.floor(i / 10) * 53 - 120;
    const c = S.teinte(S.profil('automne', 'foret'), 'feuillage-caduque', base, x, z, null, sortie.slice());
    assert(c[0] > .4 && c[0] > c[1] * 1.2 && c[1] > c[2] * 1.5, 'automne hors gamme cuite : ' + c);
    moyenne += lum(c); n++;
    plusClair = Math.max(plusClair, lum(c)); plusSombre = Math.min(plusSombre, lum(c));
  }
  moyenne /= n;
  assert((plusClair - plusSombre) / moyenne < .18, 'palette automne pas monotone : étendue ' + ((plusClair - plusSombre) / moyenne).toFixed(2));
  // Printemps : les caducs florissent blanc et rose dans tous les biomes arborés.
  for (const theme of ['foret', 'asie', 'montagne', 'baikal']) {
    const p = S.profil('printemps', theme);
    let fleuries = 0;
    for (let i = 0; i < 40; i++) {
      const c = S.teinte(p, 'feuillage-caduque', base, i * 61 - 300, i * 47 - 200, null, [0, 0, 0]);
      if ((c[0] > .6 && c[2] > .5 && c[1] < .8) || (c[0] > .8 && c[2] > .7)) fleuries++;
    }
    assert(fleuries > 5, theme + ' : printemps pas fleuri (' + fleuries + '/40)');
  }
});

console.log('saisons-decor : ' + controles + ' contrôles passés');