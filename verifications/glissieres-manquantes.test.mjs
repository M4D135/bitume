import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// On teste le code reel : la fonction pure est extraite telle quelle de la source de src/decor.js.
const source = readFileSync(new URL('../src/decor.js', import.meta.url), 'utf8');
const depart = source.indexOf('const moduleGlissiere');
assert.ok(depart >= 0, 'constantes de glissiere absentes de src/decor.js');
const decoupe = source.slice(depart);
const finCorps = decoupe.indexOf('return sortie;');
assert.ok(finCorps >= 0, 'corps de garnitureGlissiere introuvable dans src/decor.js');
const corps = decoupe.slice(0, finCorps + 'return sortie;\n  }'.length);
const garnitureGlissiere = new Function(corps + '\nreturn garnitureGlissiere;')();

describe('garnitureGlissiere', () => {

  it('découpe le tronçon 0 à 9.03 en trois modules', () => {
    const a = { sansBord: [{ debut: 0, fin: 9.03, cote: 1 }] };
    const attendu = [[0, 4, 1], [4.02, 8.02, 1], [8.04, 9.03, 1]];
    const r = garnitureGlissiere(a, () => false);
    assert.equal(r.length, 3);
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(r[i].debut - attendu[i][0]) < 1e-9, 'debut du module ' + i);
      assert.ok(Math.abs(r[i].fin - attendu[i][1]) < 1e-9, 'fin du module ' + i);
      assert.equal(r[i].cote, attendu[i][2]);
    }
  });

  it('aucun module ne dépasse 4 m, aucun chevauchement, joints de 0.02 m', () => {
    const a = { sansBord: [{ debut: 0, fin: 9.03, cote: 1 }] };
    const r = garnitureGlissiere(a, () => false);
    for (let i = 0; i < r.length; i++) {
      assert.ok(r[i].fin - r[i].debut <= 4 + 1e-9, 'module ' + i + ' plus long que 4 m');
      if (i > 0) {
        const joint = r[i].debut - r[i - 1].fin;
        assert.ok(joint >= -1e-9, 'chevauchement entre les modules ' + (i - 1) + ' et ' + i);
        if (r[i].cote === r[i - 1].cote) {
          assert.ok(Math.abs(joint - 0.02) < 1e-9, 'joint de ' + joint + ' m au lieu de 0.02');
        }
      }
    }
  });

  it('present vrai sur [0, 4] ne laisse que les deux modules suivants', () => {
    const a = { sansBord: [{ debut: 0, fin: 9.03, cote: 1 }] };
    const r = garnitureGlissiere(a, (arc) => arc >= 0 && arc < 4);
    assert.equal(r.length, 2);
    assert.ok(Math.abs(r[0].debut - 4.02) < 1e-9, 'debut du premier module restant');
    assert.ok(Math.abs(r[0].fin - 8.02) < 1e-9, 'fin du premier module restant');
    assert.equal(r[0].cote, 1);
    assert.ok(Math.abs(r[1].debut - 8.04) < 1e-9, 'debut du second module restant');
    assert.ok(Math.abs(r[1].fin - 9.03) < 1e-9, 'fin du second module restant');
    assert.equal(r[1].cote, 1);
  });

  it('a vide ou sansBord vide donne un tableau de longueur 0', () => {
    const vide = () => false;
    assert.equal(garnitureGlissiere(null, vide).length, 0);
    assert.equal(garnitureGlissiere(undefined, vide).length, 0);
    assert.equal(garnitureGlissiere({}, vide).length, 0);
    assert.equal(garnitureGlissiere({ sansBord: [] }, vide).length, 0);
  });

  it('deux tronçons de côtés différents conservent leur cote', () => {
    const a = { sansBord: [{ debut: 0, fin: 5, cote: 1 }, { debut: 0, fin: 5, cote: -1 }] };
    const r = garnitureGlissiere(a, () => false);
    assert.equal(r.length, 4);
    assert.equal(r[0].cote, 1);
    assert.equal(r[1].cote, 1);
    assert.equal(r[2].cote, -1);
    assert.equal(r[3].cote, -1);
    assert.ok(Math.abs(r[0].debut) < 1e-9);
    assert.ok(Math.abs(r[0].fin - 4) < 1e-9);
    assert.ok(Math.abs(r[1].debut - 4.02) < 1e-9);
    assert.ok(Math.abs(r[1].fin - 5) < 1e-9);
    assert.ok(Math.abs(r[2].debut) < 1e-9);
    assert.ok(Math.abs(r[2].fin - 4) < 1e-9);
    assert.ok(Math.abs(r[3].debut - 4.02) < 1e-9);
    assert.ok(Math.abs(r[3].fin - 5) < 1e-9);
  });

  it('appel répété : mêmes longueurs et mêmes valeurs', () => {
    const a = { sansBord: [{ debut: 0, fin: 9.03, cote: 1 }] };
    const r1 = garnitureGlissiere(a, () => false);
    const r2 = garnitureGlissiere(a, () => false);
    assert.equal(r1.length, r2.length);
    for (let i = 0; i < r1.length; i++) {
      assert.ok(Math.abs(r1[i].debut - r2[i].debut) < 1e-12);
      assert.ok(Math.abs(r1[i].fin - r2[i].fin) < 1e-12);
      assert.equal(r1[i].cote, r2[i].cote);
    }
  });

});
