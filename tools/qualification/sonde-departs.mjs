// Sonde : meilleurs départs (hors grille, géométrie propre) pour les captures 5bis des circuits 9 et 5.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'couverts', 'destinations', 'conduite', 'degats', 'contacts', 'obstacles', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bosquets', 'bords', 'carene', 'larche-vinadio-decor', 'marseille-decor', 'decor', 'meteo', 'strategie-stands', 'course', 'solides-physx', 'physique']) require('/Users/david/Documents/Codex/2026-12-02/files-pasted-by-the-user-tu/work/bitume-spark-fine-x10/src/' + f + '.js');
const { catalogueJeu, creerCircuitCatalogue } = await import('/Users/david/Documents/Codex/2026-12-02/files-pasted-by-the-user-tu/work/bitume-spark-fine-x10/tools/qualification/circuit-catalogue.mjs');
const B = globalThis.BITUME;
for (const id of ['grand-huit', 'route-des-cimes']) {
  const k = catalogueJeu.find(c => c.id === id);
  const c = creerCircuitCatalogue(B, k);
  const L = c.longueur, n = c.courbure.length, ds = L / n;
  console.log(`\n${id} · longueur ${L.toFixed(1)} m · ${n} échantillons · pas ${ds.toFixed(2)} m · theme ${c.theme}`);
  const candidats = [];
  for (let s = 250; s < L - 400; s += 50) {
    let maxK = 0, maxP = 0, sommeK = 0;
    for (let j = 0; j < 8; j++) { // 400 m devant
      const i = Math.floor((s + j * 50) / ds) % n;
      maxK = Math.max(maxK, Math.abs(c.courbure[i]));
      maxP = Math.max(maxP, Math.abs(c.pente ? c.pente[i] : 0));
      sommeK += Math.abs(c.courbure[i]) * 50;
    }
    candidats.push({ s, maxK, maxP, sommeK });
  }
  candidats.sort((a, b) => (a.maxK * 100 + a.maxP * 10 + a.sommeK * 0.01) - (b.maxK * 100 + b.maxP * 10 + b.sommeK * 0.01));
  console.log('  meilleurs départs (400 m devant) :');
  for (const cnd of candidats.slice(0, 6)) console.log(`    s=${String(cnd.s).padStart(4)}  |k|max=${cnd.maxK.toFixed(5)}  |pente|max=${(cnd.maxP * 100).toFixed(1)} %  ∫|k|=${cnd.sommeK.toFixed(2)}`);
  // Profil des virages : où sont les virages forts
  console.log('  virages |k| > 1/150 :');
  const zones = [];
  let debut = -1;
  for (let i = 0; i < n; i++) {
    const fort = Math.abs(c.courbure[i]) > 1 / 150;
    if (fort && debut < 0) debut = i;
    if (!fort && debut >= 0) { zones.push([debut * ds, i * ds]); debut = -1; }
  }
  console.log('   ', zones.map(z => `${z[0].toFixed(0)}–${z[1].toFixed(0)}`).join('  ') || '(aucun)');
}