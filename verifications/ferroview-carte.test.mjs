import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogueJeu, creerCircuitCatalogue } from '../tools/qualification/circuit-catalogue.mjs';
import '../src/circuit.js';
import '../src/couverts.js';
import '../src/circuit-raccords-data.js';
import '../src/destinations.js';
import '../src/menu-arcade.js';
import '../src/ferroview-carte.js';

const B = globalThis.BITUME;
for (const definition of catalogueJeu) {
  test(definition.nom + ' — ruban intégral, centré et cadré sur un tour de maquette', () => {
    const circuit = creerCircuitCatalogue(B, definition);
    const c = B.menuArcade.parcoursChronometre(circuit);
    const { sommets, indices, source, contour, stats } = B.ferroviewCarte.construire(circuit);
    assert.ok(sommets.every(Number.isFinite));
    assert.ok(indices.every(i => i < sommets.length/9));
    assert.ok(sommets.byteLength + indices.byteLength < 2 * 1024 * 1024);
    assert.equal(stats.segments, c.n - (c.ouvert ? 1 : 0));
    const route = [];
    for (let k=0; k<sommets.length; k+=9) if (sommets[k+6] === 3) route.push(k);
    assert.equal(route.length, 2 * (stats.segments + 1));
    for (let i=0; i<=stats.segments; i++){
      const a=route[2*i], b=route[2*i+1];
      const x=source.centre[0]+source.diametre*(sommets[a]+sommets[b])/2;
      const z=source.centre[2]+source.diametre*(sommets[a+2]+sommets[b+2])/2;
      assert.ok(Math.hypot(x-c.x[i%c.n],z-c.z[i%c.n]) < .001);
      const gauche=sommets[a+4],droite=sommets[b+4];
      assert.ok(gauche>=0&&gauche<=1&&droite>=0&&droite<=1);
      assert.equal(gauche*droite,0,'le vibreur accentué reste à l’intérieur du virage');
      assert.equal(sommets[a+5],sommets[b+5]);
      assert.ok(sommets[a+5]>=.5&&sommets[a+5]<=1);
    }
    // Vérifier les deux bords du ruban, et pas seulement la ligne centrale.
    for (let j=0; j<72; j++){
      const f=B.ferroviewCarte.cadrer(contour, Math.PI*j/36,1108,427);
      let maxX=0,maxY=0;
      for (const i of route){
        const x=sommets[i],y=sommets[i+1],z=sommets[i+2];
        maxX=Math.max(maxX,Math.abs((f.dx+x*f.ca+z*f.sa)*f.s));
        maxY=Math.max(maxY,Math.abs((f.dy+y*.91-(z*f.ca-x*f.sa)*f.pente)*f.s));
      }
      assert.ok(maxX < 554 && maxY < 213.5, 'tracé rogné à '+j*5+'°');
    }
    if (c.ouvert) assert.ok(c.arrivee < circuit.longueur, 'le dégagement ne fait pas partie du chronométrage');
  });
}
