// Exécuté par tools/page-essai.mjs dans un profil Chrome neuf.
(async () => {
  const jalon = texte => console.info('[BITUME qualification]', texte);
  const racine = document.getElementById('jeu');
  const erreur = document.getElementById('erreur');
  const logiciel = ['vulkan-mesa', 'swiftshader'].includes(window.BITUME_WEBGPU_LOGICIEL);
  // L'API d'essai charge PhysX à la première lecture. Un premier rendu
  // logiciel long peut entre-temps lancer la démo (5 s sans interaction).
  // Observer le titre réel et ouvrir Solo dès son apparition, comme un joueur.
  await new Promise((ok, echec) => {
    let precedent = '';
    const observateur = new MutationObserver(verifier);
    const fin = setTimeout(() => finir(new Error('Titre absent après le chargement')), logiciel ? 420000 : 60000);
    function finir(cause) {
      clearTimeout(fin);
      observateur.disconnect();
      if (cause) echec(cause); else ok();
    }
    function verifier() {
      if (!erreur.hidden) return finir(new Error(erreur.textContent));
      const ecran = racine.dataset.ecran;
      const etape = document.getElementById('autodetection').hidden ? (ecran || 'Chargement') : document.getElementById('detection-texte').textContent;
      if (etape !== precedent) { jalon(etape); precedent = etape; }
      if (ecran === 'titre' && typeof window.BITUME?.jeuPret === 'function') finir();
    }
    observateur.observe(racine, { attributes: true, attributeFilter: ['data-ecran'] });
    observateur.observe(erreur, { attributes: true, attributeFilter: ['hidden'] });
    observateur.observe(document.getElementById('autodetection'), { attributes: true, attributeFilter: ['hidden'], subtree: true, childList: true });
    verifier();
  });
  jalon('Titre prêt');
  document.querySelector('[data-ouvrir-titre="solo"]').click();
  document.querySelector('[data-aller="course"]').click();
  if (racine.dataset.ecran !== 'preparation') throw new Error('Menu Solo inaccessible');
  jalon('Course sélectionnée, attente de PhysX');
  await window.BITUME.jeuPret();
  const jeu = window.BITUME_JEU;
  jeu.pauseAuto = false;
  const moteur = jeu.rendu;
  if (moteur.stats.backend !== 'webgpu' || !moteur.gpu?.device) throw new Error('Moteur WebGPU absent');
  const depart = document.getElementById('b-depart');
  // Sur machine sans GPU, le premier rendu compile les variantes de course
  // sur CPU. Les mêmes contrôles et les mêmes commandes doivent aboutir.
  const attendre = async (condition, message) => {
    const limite = performance.now() + (logiciel ? 300000 : 90000);
    while (!condition()) {
      if (!erreur.hidden) throw new Error(erreur.textContent);
      if (moteur.stats.deviceLost) throw new Error('Périphérique WebGPU perdu');
      if (performance.now() > limite) throw new Error(message);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  };
  await attendre(() => jeu.ecran === 'preparation' && !depart.disabled, 'Départ indisponible');
  jalon('Départ disponible');
  depart.click();
  await attendre(() => jeu.ecran === 'course' && jeu.session?.course, 'Course inaccessible');
  jalon('Course ouverte');
  const course = jeu.session.course;
  if (course.voitures.length !== 12) throw new Error('Grille de départ incomplète');
  const debut = course.horloge;
  await attendre(() => course.horloge > debut + 0.1, 'Simulation immobile après le départ');
  const classement = document.getElementById('classement');
  if (!classement.querySelector('.tour-entete')) throw new Error('Classement absent au départ');
  if (classement.querySelector('canvas')) throw new Error('Caméra secondaire dans le classement');
  jalon('Simulation avancée, attente du GPU');
  await moteur.gpu.device.queue.onSubmittedWorkDone();
  jalon('Commandes GPU terminées');
  if (moteur.stats.errorEvents.length) throw new Error(moteur.stats.errorEvents.join(' / '));
  if (window.contextesWebGLDemandes?.length) throw new Error('Le jeu a demandé un contexte WebGL');
  if (moteur.stats.triangles < 1) throw new Error('Aucun triangle dessiné');
  const info = moteur.gpu.adapter.info;
  jalon('Départ contrôlé, ' + course.voitures.length + ' voitures');
  return { ecran: jeu.ecran, voitures: course.voitures.length, horloge: course.horloge, backend: moteur.stats.backend,
    adaptateur: [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' '),
    triangles: moteur.stats.triangles };
})()
