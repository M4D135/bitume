// Lot marseille-relief (13/12/2026) : relief et trait de côte RGE ALTI autour du circuit de Marseille.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { decoder, GRILLE, NIVEAU_MER } from '../tools/preparer-marseille-relief.mjs';
import { chargerJeu } from '../tools/preparer-marseille-bati.mjs';

const RACINE = new URL('../', import.meta.url).pathname;
const { B, c, sol } = chargerJeu();
const D = B.marseilleReliefData;
const meta = JSON.parse(readFileSync(RACINE + 'docs/references/marseille-2026/sources/rge-alti-4m-20261213.json', 'utf8'));
const grille = decoder(D.donnees, D.nx * D.nz);
const reel = (x, z) => {
  const fx = (x - D.x0) / D.pas, fz = (z - D.z0) / D.pas, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * D.nx + i;
  return (grille[k] * (1 - u) + grille[k + 1] * u) * (1 - v) + (grille[k + D.nx] * (1 - u) + grille[k + D.nx + 1] * u) * v;
};
const axe = (x, z) => { let m = Infinity; for (let i = 0; i < c.n; i += 2) m = Math.min(m, Math.hypot(c.x[i] - x, c.z[i] - z)); return m; };

test('provenance : archive RGE ALTI exacte, attribution IGN et grille annoncée', () => {
  const gz = readFileSync(RACINE + 'docs/references/marseille-2026/sources/rge-alti-4m-20261213.bil.gz');
  assert.equal(createHash('sha256').update(gz).digest('hex'), meta.archive.sha256);
  assert.equal(D.provenance.sha256Archive, meta.archive.sha256);
  // Bande ouest accolée (pointe de Malmousque, rocher des Pendus, îles d'Endoume).
  const metaO = JSON.parse(readFileSync(RACINE + 'docs/references/marseille-2026/sources/rge-alti-4m-20261213-ouest.json', 'utf8'));
  const gzO = readFileSync(RACINE + 'docs/references/marseille-2026/sources/rge-alti-4m-20261213-ouest.bil.gz');
  assert.equal(createHash('sha256').update(gzO).digest('hex'), metaO.archive.sha256);
  assert.equal(D.provenance.sha256ArchiveOuest, metaO.archive.sha256);
  assert.match(D.provenance.source, /IGN/);
  assert.match(D.provenance.source, /Licence Ouverte/);
  for (const k of ['x0', 'z0', 'pas', 'nx', 'nz']) assert.equal(D[k], GRILLE[k]);
  assert.equal(D.provenance.noeuds, D.nx * D.nz);
});

test('générateur : src/marseille-relief-data.js et PROFIL_ALT sont à jour (--check)', () => {
  const sortie = execFileSync(process.execPath, [RACINE + 'tools/preparer-marseille-relief.mjs', '--check'], { encoding: 'utf8' });
  assert.match(sortie, /à jour/);
});

test('terrain joué : le relief mesuré hors du bandeau de la chaussée et du môle du MuCEM', () => {
  let n = 0, ecartMax = 0;
  for (let k = 0; k < 4000 && n < 600; k++) {
    const x = -2100 + ((k * 7919) % 3200), z = -700 + ((k * 104729) % 5300);
    if (axe(x, z) < 60 || (Math.abs(x + 1004) < 50 && Math.abs(z + 59) < 50)) continue;
    ecartMax = Math.max(ecartMax, Math.abs(sol(x, z) - reel(x, z)));
    n++;
  }
  assert.ok(n >= 500, 'échantillons : ' + n);
  assert.ok(ecartMax < 1e-3, 'écart au relief mesuré : ' + ecartMax);
});

test('trait de côte réel : Malmousque en terre ferme, mer sous le viaduc, Notre-Dame de la Garde', () => {
  // Côté mer de l'axe entre s = 2300 et 2800, à plus de 150 m : la presqu'île de Malmousque, que
  // l'ancien relief procédural noyait (463 bâtiments BD TOPO rejetés « mer » avant ce lot).
  let terre = 0;
  for (let s = 2300; s <= 2800; s += 20) {
    const i = s / c.pas, tx = c.x[i + 1] - c.x[i - 1], tz = c.z[i + 1] - c.z[i - 1], l = Math.hypot(tx, tz);
    for (const d of [160, 200, 240]) if (sol(c.x[i] - tz / l * d, c.z[i] + tx / l * d) > 2) terre++;
  }
  assert.ok(terre >= 30, 'points terrestres de Malmousque (39 sur 78 mesurés, 0 avant le lot) : ' + terre);
  const p = c.ponts[0], i = Math.round((p.debut + p.fin) / 2 / c.pas);
  assert.ok(sol(c.x[i], c.z[i]) < NIVEAU_MER - 1, 'eau de la calanque sous le viaduc');
  assert.ok(p.fin - p.debut === 88, 'viaduc de culée à culée');
  assert.ok(sol(c.marseille.ndlg.x, c.marseille.ndlg.z) > 140, 'rocher de Notre-Dame de la Garde');
  assert.ok(sol(-400, 200) < -5, 'bassin du Vieux-Port');
  // Pointe de Malmousque et îles d'Endoume, à l'ouest de l'ancien bord du relief (x = −2 200, fondu jusqu'à
  // −2 152) : terre mesurée dans la grille et dans le sol joué, plus de mer procédurale.
  let pointe = 0, iles = 0;
  for (let x = -2250; x <= -2160; x += 10) for (let z = 1480; z <= 1700; z += 20) if (reel(x, z) > 1 && sol(x, z) > 1) pointe++;
  for (let x = -2400; x <= -2300; x += 8) for (let z = 1800; z <= 2150; z += 8) if (reel(x, z) > 1 && sol(x, z) > 1) iles++;
  assert.ok(pointe >= 30, 'terre de la pointe de Malmousque : ' + pointe);
  assert.ok(iles >= 20, 'îles d’Endoume : ' + iles);
});

test('profil en long : la chaussée suit le relief mesuré, pente de 8 % au plus', () => {
  const ecarts = [];
  let penteMax = 0;
  for (let i = 0; i < c.n; i++) {
    const s = i * c.pas, p = c.ponts[0];
    if (s > p.debut - 40 && s < p.fin + 40) continue;
    const h = reel(c.x[i], c.z[i]);
    if (h > 0.2) ecarts.push(Math.abs(c.y[i] - h));
    if (i > 0) penteMax = Math.max(penteMax, Math.abs(c.y[i] - c.y[i - 1]) / c.pas);
  }
  ecarts.sort((a, b) => a - b);
  assert.ok(ecarts[ecarts.length >> 1] < 1.0, 'écart médian chaussée / relief : ' + ecarts[ecarts.length >> 1]);
  assert.ok(penteMax <= 0.08, 'pente max : ' + penteMax);
  for (let i = 0; i < c.n; i++) assert.ok(sol(c.x[i], c.z[i]) <= c.y[i] - 0.35, 'terrain sous la chaussée à i=' + i);
});
