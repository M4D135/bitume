/* BITUME — présentation du modèle de course dans le garage de préparation. */
(function (B) {
  'use strict';
  function creer(toile, nom, statut) {
    let actif = null, angle = .75, prise = null, prochaine = 0;
    const reduire = matchMedia('(prefers-reduced-motion: reduce)');
    const sol = { shape: 'box', p: [0, -.16, 0], s: [55, .12, 55], r: [0, 0, 0], mat: 18, color: [.028, .035, .041], outdoor: true };
    const plateau = { shape: 'cylinder', p: [0, -.055, 0], s: [6.4, .10, 6.4], r: [0, 0, 0], mat: 18, color: [.085, .102, .118], outdoor: true };
    const ambiance = { sunDirection: [.65, 1.35, -.9], ambient: [.28,.32,.38], sunColor: [1.42,1.34,1.21], skyTop: [.11,.15,.20], skyBottom: [.055,.083,.112], fog: [.33,.38,.40], fogDensity: .0005, wind: 0, outdoorZones: [{x:0,z:0,w:60,d:60}] };
    const decor = [sol, plateau];
    const segments = 20, rayonMur = 9, largeurMur = 2 * rayonMur * Math.tan(Math.PI / segments);
    for (let i = 0; i < segments; i++) {
      const theta = i * 2 * Math.PI / segments;
      const panneau = (y, rayon, largeur, hauteur, couleur, emissive = 0) => decor.push({
        shape:'box', p:[Math.cos(theta)*rayon, y, Math.sin(theta)*rayon], s:[largeur, hauteur, .08],
        r:[0, Math.PI/2-theta, 0], mat:18, color:couleur, emissive, outdoor:true
      });
      panneau(2.9, rayonMur, largeurMur+.03, 6, [.037,.048,.061]);
      panneau(1.05, rayonMur-.08, largeurMur-.10, .06, [.57,.19,.085]);
      panneau(2.8, rayonMur-.08, largeurMur*.75, .045, [.82,.90,1], 1.6);
    }
    const fx = { shadows: true, sunOnly: true, msaa: true, reflections: false, torch: false, bloom: false, adaptive: false, time: 0 };
    const ev = {p:[0,0,0], cap:0, tangage:0, roulis:0, braquage:0, roule:0, v:0};
    const camera = {pos:[0,0,0], yaw:0, pitch:0, roll:0, fov:33, near:.08, far:90};
    function tourner(delta) { angle += delta; prochaine = 0; if (actif) actif.dessine = false; }
    toile.addEventListener('pointerdown', e => { if (prise || e.button !== 0) return; prise = {id:e.pointerId, x:e.clientX}; toile.setPointerCapture(e.pointerId); });
    toile.addEventListener('pointermove', e => { if (prise?.id === e.pointerId) { tourner((prise.x - e.clientX)*.013); prise.x=e.clientX; } });
    toile.addEventListener('lostpointercapture', () => { prise = null; });
    function fermer() {
      if (!actif) return;
      actif.rendu?.dispose(); actif = null; prise = null;
    }
    function ouvrir(principal) {
      const g = actif = { principal, rendu:null, modele:null, cle:null, objets:[], t:0, dessine:false };
      statut.textContent = 'Chargement du modèle…';
      const creerMoteur = principal.gpu ? window.FRenderWebGPU.create : (el, options) => Promise.resolve().then(() => window.FRender.create(el, options));
      creerMoteur(toile, { vehiclePaint: true, skyIrradiance: true, sharedGpu: principal.gpu, indexRegisteredShapes: true, msaa: principal.plafondInitial && principal.plafondInitial <= 960*540 ? 0 : 4, maxPixels: 640*360, reflections: false, sea:false, allowSoftwareWebGPU: !!principal.gpu?.adapter?.info?.isFallbackAdapter })
        .then(r => {
          if (actif !== g) { r.dispose(); return; }
          g.rendu = r; r.setWorld(decor,[],ambiance); statut.textContent = ''; prochaine=0;
        }).catch(() => { if (actif === g) statut.textContent = 'Aperçu 3D indisponible'; });
      return g;
    }
    function image(t, visible, principal, vehicule, teinte) {
      if (!visible || !principal || document.hidden) { fermer(); return; }
      if (actif && actif.principal !== principal) fermer();
      const g = actif || ouvrir(principal);
      if (!g.rendu) return;
      const cle = vehicule === '205' ? '205/'+teinte : 'monoplace';
      if (g.cle !== cle) {
        const couleur = B.course.LIVREE_JOUEUR;
        const livree = {vehicule, teinte, couleur:couleur[0],seconde:couleur[1],casque:couleur[2],combinaison:couleur[1],numero:1};
        g.modele = B.voiture.modele(livree, { peintureSRVB: true }); g.cle=cle; g.objets.length=0;
        B.voiture.poser(g.modele,ev,g.objets,{detail:'complet'});
        nom.textContent = vehicule === '205' ? '205 GTI 1.9' : 'Monoplace';
        toile.setAttribute('aria-label', 'Vue 3D · '+nom.textContent);
        g.dessine=false; prochaine=0;
      }
      const largeur=toile.clientWidth, hauteur=toile.clientHeight;
      if (!largeur || !hauteur) return;
      const redimensionne = largeur !== g.largeur || hauteur !== g.hauteur;
      if (!redimensionne && (t < prochaine || (reduire.matches || prise) && g.dessine)) return;
      prochaine=t+1000/30;
      if (!prise && !reduire.matches && g.t) angle+=Math.min(.1,(t-g.t)/1000)*.31;
      g.t=t; g.largeur=largeur; g.hauteur=hauteur;
      const distance=Math.max(4.6, 9.7*hauteur/largeur), cible=vehicule==='205'?.66:.47;
      camera.pos[0]=Math.cos(angle)*distance; camera.pos[1]=cible+distance*.28; camera.pos[2]=-Math.sin(angle)*distance;
      camera.yaw=Math.atan2(-camera.pos[0],camera.pos[2]); camera.pitch=-Math.atan(.28);
      fx.time=t*.001; g.rendu.draw(camera,g.objets,fx); g.dessine=true;
    }
    return {image, tourner, fermer};
  }
  B.garage = {creer};
})(globalThis.BITUME = globalThis.BITUME || {});
