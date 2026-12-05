import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import '../src/controle-bords.js';

const { seuils, profil, auditer } = globalThis.BITUME.CONTROLE_BORDS;

// circuit synthétique fermé : carré de 100 m de côté
function carre() {
  return {
    x: [0, 100, 100, 0],
    z: [0, 0, 100, 100],
    largeur: 14,
    n: 4
  };
}

describe('profil', () => {
  it('échantillonne correctement le carré', () => {
    const p = profil(carre());
    assert.equal(p.n, 200);
    assert.equal(p.s[0], 0);
    assert.equal(p.s[1], 2);
    assert.equal(p.s[199], 398);
    assert.equal(p.d[0], 7);
    for (let k = 0; k < p.n; k++) {
      assert.ok(Math.abs(Math.hypot(p.nx[k], p.nz[k]) - 1) < 1e-9,
        'normale normalisée en ' + k);
    }
  });

  it('réutilise les tampons sans réallocation', () => {
    const p = profil(carre());
    const s100 = p.s[100];
    const nx150 = p.nx[150];
    profil(carre());
    assert.equal(p.s[100], s100);
    assert.equal(p.nx[150], nx150);
  });
});

describe('auditer', () => {
  it('aucune anomalie sur surface plate', () => {
    const r = auditer(carre(), {
      chaussee: function () { return 0; },
      sol: function () { return -0.05; }
    });
    assert.equal(r.dessous.length, 0);
  });

  it('détecte un creux quand x > 50', () => {
    const p = profil(carre());
    const xs = Array.from(p.x);
    const zs = Array.from(p.z);
    // creux limité à la ligne droite de départ (x > 50, z < 50)
    const r = auditer(carre(), {
      chaussee: function () { return 0; },
      sol: function (i) { return (xs[i] > 50 && zs[i] < 50) ? -0.30 : -0.05; }
    });
    assert.ok(r.dessous.length >= 1, 'au moins une anomalie');
    assert.ok(r.dessous[0].debut >= 40, 'debut >= 40');
    assert.ok(r.dessous[0].fin <= 200, 'fin <= 200');
    assert.ok(r.dessous[0].cote === -1 || r.dessous[0].cote === 1, 'cote valide');
    for (let i = 1; i < r.dessous.length; i++) {
      const a = r.dessous[i - 1];
      const b = r.dessous[i];
      if (a.cote !== b.cote) continue;
      assert.ok(b.debut >= a.fin, 'intervalles triés et non chevauchants');
    }
  });
});
