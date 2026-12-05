import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// ---- reproduction exacte du calcul de decor.js (le module est un IIFE de navigateur) ----

function longueurRoute(c) {
  const n = c.n, fin = c.ouvert ? n - 1 : n;
  let L = 0;
  for (let i = 0; i < fin; i++) {
    const j = (i + 1) % n;
    const dx = c.x[j] - c.x[i], dz = c.z[j] - c.z[i];
    L += Math.sqrt(dx * dx + dz * dz);
  }
  return L;
}

function avanceNappe(c, i) {
  const n = c.n;
  if (i >= n - 1) return 0;
  const L = longueurRoute(c);
  const seg = L / n;
  return Math.min(0.05, seg * 0.25);
}

// ---- petits circuits de test ----

// Polygone régulier fermé à n côtés de 100 m : périmètre L = 100·n (n = 4 → carré 4×100 m, L = 400).
function circuitCarre(n) {
  const R = 50 / Math.sin(Math.PI / n);              // rayon circonscrit d'un n-gone de côté 100
  const x = [], z = [];
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n + Math.PI / n;
    x.push(R * Math.cos(angle));
    z.push(R * Math.sin(angle));
  }
  return { x, z, n };
}

// Tracé ouvert à deux sommets séparés de dist : L = dist, seg = L / n = dist / 2.
function circuitDeuxSommets(dist) {
  return { x: [0, dist], z: [0, 0], n: 2, ouvert: true };
}

describe('avanceNappe', () => {

  it('circuit carré 4×100 m — L = 400, seg = 100, 0.05 puis 0 à l’arrivée', () => {
    const c = circuitCarre(4);
    assert.ok(Math.abs(longueurRoute(c) - 400) < 1e-9, `L = ${longueurRoute(c)}`);
    assert.ok(Math.abs(avanceNappe(c, 0) - 0.05) < 1e-12);
    assert.ok(Math.abs(avanceNappe(c, 1) - 0.05) < 1e-12);
    assert.ok(Math.abs(avanceNappe(c, 2) - 0.05) < 1e-12);
    assert.equal(avanceNappe(c, 3), 0);
  });

  it('circuit très court (2 points séparés de 0.4 m) — seg = 0.2, 25 % du segment = 0.05', () => {
    const c = circuitDeuxSommets(0.4);               // L = 0.4, seg = 0.4 / 2 = 0.2
    assert.ok(Math.abs(longueurRoute(c) - 0.4) < 1e-12, `L = ${longueurRoute(c)}`);
    assert.ok(Math.abs(avanceNappe(c, 0) - 0.05) < 1e-12);
    assert.equal(avanceNappe(c, 1), 0);
  });

  it('segment long — 25 % dépasse le recouvrement, on plafonne à 0.05', () => {
    const c = circuitDeuxSommets(0.8);               // L = 0.8, seg = 0.4, 25 % = 0.1
    assert.equal(avanceNappe(c, 0), 0.05);
    assert.equal(avanceNappe(c, 1), 0);
  });

  it('circuit encore plus court (0.08 m de segment) — borné par 25 % du segment : 0.02', () => {
    const c = circuitDeuxSommets(0.16);              // L = 0.16, seg = 0.08
    assert.ok(Math.abs(avanceNappe(c, 0) - 0.02) < 1e-12);
    assert.equal(avanceNappe(c, 1), 0);
  });

  it('valeurs finies, positives, ≤ 0.05 et identiques à deux appels (déterminisme)', () => {
    const circuits = [circuitCarre(4), circuitCarre(3), circuitDeuxSommets(0.4), circuitDeuxSommets(0.16), circuitDeuxSommets(0.8)];
    for (const c of circuits) {
      for (let i = 0; i < c.n; i++) {
        const a = avanceNappe(c, i);
        const b = avanceNappe(c, i);
        assert.ok(Number.isFinite(a), `pas un nombre fini : i=${i}`);
        assert.ok(typeof a === 'number' && typeof b === 'number');
        assert.ok(a >= 0, `valeur négative : i=${i}`);
        assert.ok(a <= 0.05, `dépasse le recouvrement : i=${i}`);
        assert.ok(a <= (longueurRoute(c) / c.n) * 0.25 + 1e-12, `dépasse 25 % du segment : i=${i}`);
        assert.equal(a, b, `deux appels différents : i=${i}`);
      }
    }
  });

});
