import assert from 'node:assert/strict';

// Une couleur à bord dur peut dédoubler un sommet sans déplacer un triangle.
// Comparer chaque coin réellement indexé, y compris sa normale et sa matière.
export function comparerVibreurs(avec, sans, matiere) {
  assert.equal(avec.nappes.length, sans.nappes.length);
  let couleurs = 0;
  for (let j = 0; j < avec.nappes.length; j++) {
    const a = avec.nappes[j], b = sans.nappes[j];
    assert.equal(a.surfaceType, b.surfaceType);
    assert.equal(a.indices.length, b.indices.length);
    const av = a.sommets, bv = b.sommets;
    for (let i = 0; i < a.indices.length; i++) {
      const ka = 13 * a.indices[i], kb = 13 * b.indices[i];
      for (let k = 0; k < 10; k++) if (av[ka+k] !== bv[kb+k]) {
        assert.fail('géométrie ou matière différente, nappe ' + j + ', triangle ' + Math.floor(i/3) + ', attribut ' + k);
      }
      if (av[ka+10] === bv[kb+10] && av[ka+11] === bv[kb+11] && av[ka+12] === bv[kb+12]) continue;
      assert.equal(a.surfaceType, 'accotement'); assert.equal(av[ka+9], matiere);
      const rouge = Math.abs(bv[kb+10]-.74)<1e-6 && Math.abs(bv[kb+11]-.09)<1e-6 && Math.abs(bv[kb+12]-.07)<1e-6;
      const blanc = Math.abs(bv[kb+10]-.90)<1e-6 && Math.abs(bv[kb+11]-.90)<1e-6 && Math.abs(bv[kb+12]-.87)<1e-6;
      assert(rouge || blanc, 'couleur modifiée hors du vibreur historique');
      couleurs++;
    }
  }
  return couleurs;
}
