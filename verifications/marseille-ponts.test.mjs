// Lot marseille-relief (13/12/2026) : ponts maçonnés de la Corniche hors viaduc du Vallon des Auffes.
// Emprises BD TOPO de l'IGN, eau réelle sous les arches, ouvertures dégagées, parapets solides.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chargerJeu, indexAxe } from '../tools/preparer-marseille-bati.mjs';

// Le décor générique marque les solides PhysX (parapets) : chargé avant le décor de Marseille.
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'couverts', 'carene', 'botanique', 'ecologie', 'saisons', 'bords', 'virages', 'lieux', 'decor', 'solides-physx'])
  require('../src/' + f + '.js');

const RACINE = new URL('../', import.meta.url).pathname;
const { B, c, sol } = chargerJeu();
const PONTS = B.marseilleDecor.PONTS_MACONNES;
const NIVEAU_MER = -0.35;
const source = JSON.parse(readFileSync(RACINE + 'docs/references/marseille-2026/sources/bdtopo-ponts-20261213.json', 'utf8'));
const kx = 81148.19357771498, kz = 111098.50934829589;
const { axe } = indexAxe(c);
const T = B.marseilleDecor.terrain(c, null, null, {});
const { objets } = B.marseilleDecor.poser(c, { terrain: T, limites: null, interroger: null, qualite: 'high', saison: null, ajouter: () => {}, ajouterArbre: () => {} });
const yAxe = s => { const f = s / c.pas, i = Math.floor(f); return c.y[i] + (c.y[i + 1] - c.y[i]) * (f - i); };
const pointAxe = (s, d) => {
  const f = s / c.pas, i = Math.floor(f), u = f - i, a = c.cap[i];
  return [c.x[i] + (c.x[i + 1] - c.x[i]) * u - Math.sin(a) * d, c.z[i] + (c.z[i + 1] - c.z[i]) * u + Math.cos(a) * d];
};
// Boîtes de décor qui contiennent (x, z) en plan et croisent [y0, y1] en hauteur (lacet seul).
const boitesSur = (x, z, y0, y1) => objets.filter(o => {
  if (o.shape !== 'box' || !o.r || o.r[0] || o.r[2]) return false;
  const cap = -o.r[1], ex = x - o.p[0], ez = z - o.p[2];
  const le = ex * Math.cos(cap) + ez * Math.sin(cap), tr = -ex * Math.sin(cap) + ez * Math.cos(cap);
  return Math.abs(le) <= o.s[0] / 2 && Math.abs(tr) <= o.s[2] / 2 && o.p[1] - o.s[1] / 2 < y1 && o.p[1] + o.s[1] / 2 > y0;
});

test('emprises : chaque pont couvre la construction « Pont » de la BD TOPO projetée sur l’axe', () => {
  const ponts = source.objets.filter(o => o.properties.nature === 'Pont');
  assert.equal(ponts.length, 2);
  for (const o of ponts) {
    let g = o.geometry.coordinates;
    while (Array.isArray(g[0][0])) g = g[0];
    const ss = g.map(q => axe((q[0] - 5.3734) * kx, (43.2962 - q[1]) * kz, 40)).filter(Boolean).map(p => p.s);
    const a = Math.min(...ss), b = Math.max(...ss);
    const p = PONTS.find(p => Math.abs(p.debut - a) < 2 && Math.abs(p.fin - b) < 2);
    assert.ok(p, `aucun pont maçonné sur l’emprise IGN ${o.properties.cleabs} (s = ${a.toFixed(1)} à ${b.toFixed(1)})`);
  }
  assert.ok(source.objets.some(o => o.properties.toponyme === 'Anse de la Fausse Monnaie'), 'toponyme IGN de l’anse');
});

test('eau réelle sous les arches, arches ouvertes, piles pleines', () => {
  for (const p of PONTS) {
    const yN = NIVEAU_MER + p.naissance;
    for (const [sc, portee] of p.arches) {
      const [x, z] = pointAxe(sc, 0);
      assert.ok(sol(x, z) < yN - 2, `${p.nom} : sol sous l’arche s=${sc} à ${sol(x, z).toFixed(2)} m`);
      for (const d of [-8, 0, 8]) {
        const [bx, bz] = pointAxe(sc, d);
        const gene = boitesSur(bx, bz, Math.max(sol(bx, bz), NIVEAU_MER) + 0.3, yN + portee / 2 - 0.4);
        assert.equal(gene.length, 0, `${p.nom} : ouverture de l’arche s=${sc} obstruée à d=${d}`);
      }
      // La clé de voûte et le tablier ferment l’arche au-dessus.
      assert.ok(boitesSur(x, z, yN + portee / 2 + 0.3, yAxe(sc) - 0.6).length >= 1, `${p.nom} : voûte de l’arche s=${sc}`);
    }
    for (let k = 0; k + 1 < p.arches.length; k++) {
      const sPile = (p.arches[k][0] + p.arches[k][1] / 2 + p.arches[k + 1][0] - p.arches[k + 1][1] / 2) / 2;
      const [x, z] = pointAxe(sPile, 0);
      assert.ok(boitesSur(x, z, NIVEAU_MER - 1, yAxe(sPile) - 0.6).some(o => o.p[1] - o.s[1] / 2 < NIVEAU_MER - 1 && o.p[1] + o.s[1] / 2 > yAxe(sPile) - 0.6),
        `${p.nom} : pile pleine à s=${sPile}`);
    }
  }
});

test('tablier : parapets solides des deux côtés, pas d’accotement ni de soutènement générique', () => {
  for (const p of PONTS) {
    for (const cote of [-1, 1]) {
      const n = objets.filter(o => o.solidePhysX && o.solidePhysX.genre === 'muret' && (() => {
        const q = axe(o.p[0], o.p[2], 20);
        return q && q.s >= p.debut - 6 && q.s <= p.fin + 6 && Math.sign(q.d) === cote;
      })()).length;
      assert.ok(n >= Math.floor((p.fin - p.debut) / 4), `${p.nom} : parapet ${cote} (${n} segments)`);
    }
    for (let s = p.debut; s <= p.fin; s += 4) {
      assert.ok(B.marseilleDecor.couperAccotement(c, s, 'jupe') && B.marseilleDecor.couperAccotement(c, s, 'herbe'), `${p.nom} : accotement coupé à s=${s}`);
    }
    assert.ok(B.marseilleDecor.ouvrages(c).some(o => o.debut <= p.debut && o.fin >= p.fin), `${p.nom} déclaré aux soutènements`);
  }
});
