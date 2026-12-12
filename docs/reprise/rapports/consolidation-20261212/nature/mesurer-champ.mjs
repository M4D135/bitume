// Mesure CPU ciblée, sans scène, serveur ou rendu. Aucun seuil FPS n'en découle.
// Depuis la racine : node docs/reprise/rapports/consolidation-20261212/nature/mesurer-champ.mjs
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
createRequire(import.meta.url)('../../../../../src/ecologie.js');
const E = globalThis.BITUME.ecologie;
const n = 40000, repetitions = 7, points = new Float64Array(n * 2);
for (let i = 0; i < n; i++) {
  points[i * 2] = (i % 200) * 13.7 - 1370;
  points[i * 2 + 1] = Math.floor(i / 200) * 12.9 - 1290;
}
const sujets = Object.keys(E.DIRECTIONS).map(id => ({ id, champ: E.creer(11, 'foret', id), temps: [], sommes: [] }));
const sortie = Object.seal({ herbe: 0, fleurs: 0, insectes: 0, boisement: 0 });
function parcourir(champ) {
  let somme = 0;
  for (let i = 0; i < n; i++) {
    champ.echantillonner(points[i * 2], points[i * 2 + 1], sortie);
    somme += sortie.herbe + sortie.fleurs + sortie.insectes + sortie.boisement;
  }
  return somme;
}
for (let chauffe = 0; chauffe < 2; chauffe++) for (const sujet of sujets) parcourir(sujet.champ);
for (let tour = 0; tour < repetitions; tour++) for (let j = 0; j < sujets.length; j++) {
  // Alterner l'ordre réduit le biais d'une chauffe ou d'une charge croissante.
  const sujet = sujets[(j + tour) % sujets.length], debut = performance.now();
  const somme = parcourir(sujet.champ);
  sujet.temps.push(performance.now() - debut); sujet.sommes.push(somme);
}
console.log(JSON.stringify({
  format: 'bitume-direction-nature-cpu-v1', environnement: { node: process.version, plateforme: process.platform, architecture: process.arch },
  protocole: { graine: 11, biome: 'foret', echantillonsParPasse: n, repetitions, chauffes: 2, sortieReutilisee: true },
  limites: ['Temps CPU du champ seul sur un hôte partagé ; ni durée de préparation complète, ni FPS, ni mesure matérielle Mac/Spark.',
    'Aucun seuil de performance universel : les nombres varient selon le CPU, V8 et la charge concurrente.'],
  mesures: sujets.map(s => {
    if (!s.sommes.every(v => v === s.sommes[0])) throw new Error('Résultat non déterministe : ' + s.id);
    const tries = [...s.temps].sort((a, b) => a - b), medianeMs = tries[Math.floor(tries.length / 2)];
    return { direction: s.id, signature: s.champ.signatureDirection, medianeMs, microsecondesParEchantillon: medianeMs * 1000 / n,
      passesMs: s.temps, sommeTemoin: s.sommes[0] };
  })
}, null, 2));
