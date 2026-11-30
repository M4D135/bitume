require('../src/carene.js');require('../src/circuit.js');require('../src/decor.js');
const B=globalThis.BITUME, circuit=B.circuit.creer(11,{theme:'foret',longueur:4200,nom:'Val-Brûlé'});
const debut=performance.now(), decor=B.decor.construire(circuit);
console.log(JSON.stringify({variante:process.argv[2],ms:performance.now()-debut,nappes:decor.nappes.length}));
