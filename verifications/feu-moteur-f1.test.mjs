import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const texte = readFileSync(new URL('../src/feu-moteur.js', import.meta.url), 'utf8');

assert.ok(!/205/.test(texte), 'feu-moteur sans 205');
assert.ok(!/GTI/.test(texte));
assert.ok(!/voiture205/.test(texte));
assert.ok(texte.includes("// sans[k] = 1 : voiture dont le feu n'est pas dessiné."));

console.log('feu-moteur-f1 ok');
