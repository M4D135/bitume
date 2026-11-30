// Essai de la page assemblée. La bascule doit réellement adopter le monde PhysX du Worker.
(async () => {
  const J = BITUME_JEU, B = BITUME;
  J.reference({ graine: 18496, circuit: 8, qualite: 'low', vitesse: 0, pilote: false, vue: 'cockpit' });
  const moteur = J.rendu.stats.backend;
  J.reglages.vehicule = '205';
  await J.preparer({ type: 'sans-fin', conditions: { saison: 'ete', moment: 'jour', meteo: 'soleil' } });
  const S = J.session, co = S.course, avant = S.c;
  co.phase = 'course'; co.feux.vert = true;
  const placer = s => {
    const e = co.joueur.etat; e.s = s; e.d = e.psi = e.beta = e.v = 0;
    B.physique.repositionner(co);
  };
  const attendre = async (condition, message, preparer = false) => {
    const fin = performance.now() + 120000;
    while (!condition()) {
      if (performance.now() > fin) {
        const f = S.fluxSansFin;
        throw Error(message + ' ' + JSON.stringify({ ecran:J.ecran, phase:co.phase, graine:S.seance.graine,
          horloge:co.horloge, s:co.joueur.etat.s, station:S.seance.cleStation, fenetre:S.c.sansFinFenetre,
          worker:!!f.worker, cible:f.enVol?.cle, boite:f.boite.length, etape:f.cuisson?.etape, stats:f.stats }));
      }
      // En rastérisation logicielle, le rendu peut prendre plusieurs secondes.
      // Donner des tranches supplémentaires au même flux de préparation entre deux dessins.
      if (preparer) for (let i = 0; i < 6 && !S.fluxSansFin.pret; i++)
        B.routeSansFinFlux.avancerCadre(S.fluxSansFin, S, 1.5);
      await new Promise(r => setTimeout(r, 40));
    }
  };
  // Laisser le premier pas de la séance installer sa station avant de placer le pilote.
  await attendre(() => !!S.seance.station, 'Station initiale absente');
  placer(avant.longueur - 2050);
  await attendre(() => !!S.fluxSansFin.pret, 'La prochaine route ne termine pas sa préparation', true);
  const prepare = S.fluxSansFin.pret;
  placer(Math.max(avant.longueur - 1350, S.seance.station.finAbs - avant.sansFinFenetre.sOrigine + 15));
  await attendre(() => S.c !== avant, 'Le pilote ne rejoint pas la fenêtre suivante');
  if (S.c !== prepare.c || !S.fluxSansFin.worker || !J.rendu.stats.triangles)
    throw Error('Le raccord a perdu sa préparation ou le rendu de course');
  return { moteur, graine: S.seance.graine, mondePrepare: prepare.cle, triangles: J.rendu.stats.triangles };
})()
