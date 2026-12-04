import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const texte = readFileSync(new URL('../src/garage.js', import.meta.url), 'utf8');

assert.ok(!/205/.test(texte), 'référence à 205 absente');
assert.ok(!/GTI/.test(texte), 'référence à GTI absente');
assert.ok(texte.includes("const cle = 'monoplace/'+teinte;"), 'clé monoplace présente');
assert.ok(texte.includes('cible=.47;'), 'cible fixe .47 présente');
assert.ok(!texte.includes("'205 GTI 1.9'"), 'chaîne 205 GTI 1.9 absente');

console.log('garage-f1 ok');
