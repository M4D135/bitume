import { readFileSync } from 'node:fs';

// Le menu de préparation n'offre plus de choix de voiture ni de teinte : plus aucune trace de ces réglages.
const interditJeu = ['majChoixVoiture', 'o-voiture', 'p-teinte-205', 'o-teinte-205', 'reglages.teinte205', 'reglages.vehicule'];
const interditPage = ['o-voiture', 'p-teinte-205', 'o-teinte-205', 'teinte205', 'name="vehicule"'];

const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const echecs = [];
for (const s of interditJeu) if (jeu.includes(s)) echecs.push('« ' + s + ' » encore présent — src/jeu.js');
for (const s of interditPage) if (page.includes(s)) echecs.push('« ' + s + ' » encore présent — src/index.html');
if (echecs.length) {
  for (const e of echecs) console.error('ÉCHEC : ' + e);
  process.exit(1);
}
console.log('OK : le menu de préparation ne parle plus de voiture ni de teinte.');
