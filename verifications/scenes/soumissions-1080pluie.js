// Exécuté par tools/page-essai.mjs (lot fluidité 1080p/pluie, 12/12/2026) : compte les soumissions
// et triangles par image du rendu principal (rétroscockpit inclus dans les passes du moteur) sur une
// scène de référence à qualité et populations égales — pluie, rétros par défaut, qualité high,
// 1920×1080 — pour repérer les soumissions/triangles redondants du décor, des arbres et des lots GPU.
// Le circuit se lit dans l'adresse (?circuit=…) ; le relevé part après stabilisation de la séance.
(async () => {
  const jalon = texte => console.info('[BITUME soumissions]', texte);
  const jeu = window.BITUME_JEU;
  const moteur = jeu.rendu;
  const attendu = new URLSearchParams(location.search).get('circuit') || 'forets-du-pacifique';
  const catalogue = jeu.CATALOGUE || jeu.catalogue;
  const idx = catalogue.findIndex(k => k.id === attendu);
  if (idx < 0) throw new Error('Circuit absent du catalogue : ' + attendu);
  jeu.reference({ circuit: idx, qualite: 'high', vue: 'cockpit', vitesse: 0, pilote: false,
    saison: 'ete', moment: 'jour', meteo: 'pluie', retro: 'oui' });
  await jeu.avancer(3, true);
  // Stabilisation : quelques images avant le relevé (chauffe GPU, buffers à jour).
  const stable = () => new Promise(resolve => {
    let n = 0;
    const pas = () => { if (++n >= 30) return resolve(); requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  });
  await stable();
  const echantillons = [];
  for (let f = 0; f < 90; f++) {
    await new Promise(resolve => requestAnimationFrame(resolve));
    echantillons.push({ drawCalls: moteur.stats.drawCalls, triangles: moteur.stats.triangles,
      instances: moteur.stats.instances, chunks: moteur.stats.visibleChunks,
      statiques: moteur.stats.staticVisible, culles: moteur.stats.staticCulled });
  }
  const moitie = echantillons.slice(30);
  const moyenne = cle => +(moitie.reduce((s, e) => s + (e[cle] || 0), 0) / moitie.length).toFixed(1);
  jalon('cles-stats', JSON.stringify(Object.keys(moteur.stats)));
  jalon(JSON.stringify({ circuit: attendu, backend: moteur.stats.backend, pixelRatio: moteur.stats.pixelRatio ?? null,
    drawCalls: moyenne('drawCalls'), triangles: moyenne('triangles'), instances: moyenne('instances'),
    chunks: moyenne('chunks'), statiques: moyenne('statiques'), culles: moyenne('culles'),
    brut: echantillons.map(e => [e.drawCalls, e.triangles, e.instances]) }));
})().catch(e => console.error('[BITUME soumissions] ÉCHEC', e && e.message));