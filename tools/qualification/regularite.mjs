export function environnementWebGL2(moteur) {
  const gl=moteur?.gl;
  if(!gl || moteur.stats.backend!=='webgl2' || gl.isContextLost()) throw Error('FERRO WebGL2 matériel requis');
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  return {navigateur:navigator.userAgent,gpu,backend:'webgl2',webgpu:false,
    logiciel:/swiftshader|llvmpipe|software/i.test(gpu),chronoGpu:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};
}

// Exécuté dans Chrome. Le rendu principal est l'appel draw du moteur de la course.
// Les rétroviseurs ont leur propre moteur. Les intervalles sont datés à l'entrée
// du draw, les coûts CPU par horloge monotone et les coûts GPU par timestamp WebGPU.
export async function mesurerRegularite(scenario) {
  const J = globalThis.BITUME_JEU, B = globalThis.BITUME, moteur = J.rendu;
  const infini = scenario.circuit === 'sans-fin';
  const traversee = infini && scenario.parcours === 'preparation';
  const circuit = infini ? 0 : J.CATALOGUE.findIndex(c => c.id === scenario.circuit);
  if (circuit < 0) throw Error('Circuit inconnu '+scenario.circuit);
  const attente = ms => new Promise(r => setTimeout(r,ms));
  const modele = scenario.voiture === '205' ? '205' : 'f1';
  const conditions = {saison:scenario.saison,meteo:scenario.meteo,moment:'jour'};
  J.reglages.vehicule = modele;
  J.reglages.qualite = scenario.qualite;
  document.querySelector('input[name="cadence"][value="ecran"]')?.click();
  const avant = performance.now();
  const ref = J.reference({...conditions,circuit,qualite:scenario.qualite,depart:scenario.depart,
    vitesse:scenario.voiture === '205' ? 28 : 44,vue:'cockpit',retro:scenario.retro ?? 'oui',pilote:true,graine:18496});
  let franchir = null;
  if (infini) {
    await J.preparer({type:'sans-fin',conditions});
    J.pilotageAuto = false;
    const S=J.session,c=S.c,co=S.course,e=co.joueur.etat,origine=c.sansFinFenetre.sOrigine;
    co.phase='course';co.feux.vert=true;
    const placer=(s,v)=>{
      e.s=s;e.d=e.psi=e.beta=0;e.v=v;e.rapport=3;
      co.sAvant[co.joueur.id]=s;
      B.physique.repositionner(co);
    };
    if (traversee) {
      // Positionner une seule fois, en amont du premier appel utile au Worker.
      let anticipation=0;
      while(anticipation<c.longueur && !B.routeSansFinSeance.anticiper(S.seance,[anticipation]))anticipation+=5;
      const debut=anticipation-35;
      if(debut<0 || anticipation>=c.longueur)throw Error('Seuil d’anticipation introuvable');
      franchir=()=>{
        if(S.fluxSansFin.enVol || S.fluxSansFin.cuisson || S.fluxSansFin.pret || S.fluxSansFin.stats.messages)
          throw Error('Préparation déjà commencée au point de départ');
        placer(debut,26);J.pilotageAuto=true;
      };
    } else {
      // Attendre la vraie préparation CPU/GPU avant la traversée mesurée.
      const station=S.seance.station?.finAbs ?? Infinity;
      placer(Math.max(5,Math.min(c.longueur-2060,station+450-550-origine)),0);
      const limite=performance.now()+60000;
      while(!S.fluxSansFin?.pret && performance.now()<limite)await attente(80);
      const pret=S.fluxSansFin?.pret;
      if(!pret)throw Error('Préparation de la fenêtre infinie trop longue');
      let seuil=null;
      for(let s=Math.max(20,e.s);s<c.longueur-450;s+=4){
        const essai={...S.seance,checkpoints:S.seance.checkpoints.slice(),fenetre:{...S.seance.fenetre}};
        B.routeSansFinSeance.avancer(essai,[s],1,{pret});
        if(essai.cPorteur===pret.c){seuil=s;break;}
      }
      if(seuil===null)throw Error('Seuil de bascule infini introuvable');
      franchir=()=>{placer(seuil-20,26);J.pilotageAuto=true;};
    }
  }
  const S=J.session,co=S.course,e=co.joueur.etat, debutPreparations=performance.now()-avant;
  if ((e.vehicule === '205') !== (modele === '205')) throw Error('Voiture inattendue');
  if (scenario.meteo === 'variable') {
    // Le même front naturel atteint l'orage dans chaque fenêtre courte.
    for(let i=0;i<Math.round((26+12+22-2)*120);i++) B.meteo.avancer(S,1/120);
  }
  const phaseDebut=S.meteo.phase;
  const position=()=>e.s+(S.c.sansFinFenetre?.sOrigine||0);
  const situation=()=>({s:position(),phase:S.meteo.phase,pluie:S.meteo.pluie,neigeSaison:!!S.nature?.saison?.neige,
    theme:S.saisonLocale?.theme || S.nature?.saison?.theme,fenetre:S.c.sansFinFenetre || null});
  const interruptions=[];
  const observerVisibilite=()=>{if(document.hidden)interruptions.push(performance.now());};
  document.addEventListener('visibilitychange',observerVisibilite);
  const draw=moteur.draw,imageFin=B.mesures.imageFin;
  const frames=[],cpu=[],soumissions=[],longues=[],incidents=[],zones=[];
  let dernierCircuit=S.c,dernierePose=null,rafPrecedent=null,dernierRaf=null,raf=0;
  const compterRaf=t=>{rafPrecedent=dernierRaf;dernierRaf=t;raf=requestAnimationFrame(compterRaf);};
  function etatFlux() {
    const flux=S.fluxSansFin;
    return flux ? {etapes:{...flux.stats?.etapes},messages:flux.stats?.messages,reception:flux.stats?.reception,
      preparationRendu:flux.stats?.preparationRendu ?? null,bascule:J.chronoBascule,pret:!!flux.pret,
      enVol:!!flux.enVol,cuisson:flux.cuisson?.etape ?? null} : null;
  }
  const travail=B.routeSansFinFlux?.avancerCadre;
  const groupes=new Map();
  let phaseTravail=null;
  function groupe(nom){
    if(!groupes.has(nom))groupes.set(nom,{intervalles:[],cpuFlux:[],gpu:[],premierMetre:position()});
    return groupes.get(nom);
  }
  function phaseFlux(f){
    if(f.boite.length || f.recu)return 'réception';
    if(f.cuisson)return 'cuisson '+f.cuisson.etape;
    if(f.pret)return f.pret.preparationRendu && !f.pret.renduPret?'préchargement rendu':'prêt';
    return f.enVol?'worker':'conduite';
  }
  function imageLongue(e) {
    return {debut:e.startTime,ms:e.duration,bloque:e.blockingDuration,
      scripts:(e.scripts || []).map(s=>({fonction:s.sourceFunctionName,appel:s.invoker,ms:s.duration,
        styleMs:s.forcedStyleAndLayoutDuration})).sort((a,b)=>b.ms-a.ms).slice(0,3)};
  }
  const journal=PerformanceObserver.supportedEntryTypes.includes('long-animation-frame') ? new PerformanceObserver(liste=>{
    for (const e of liste.getEntries()) longues.push(imageLongue(e));
  }) : null;
  let mesurer=false;
  // Certains HTML disposent des requêtes WebGL2 sans embarquer le profileur facultatif de FERRO.
  const gl=moteur.gl, extension=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
  let chronoGL=false, pertesGL=0;
  const demandes=[], tempsGL=[], phasesGL=new WeakMap();
  function lireGL(){
    if(!demandes.length)return;
    if(gl.getParameter(extension.GPU_DISJOINT_EXT)){
      pertesGL+=demandes.length;
      while(demandes.length)gl.deleteQuery(demandes.pop());
      return;
    }
    while(demandes.length && gl.getQueryParameter(demandes[0],gl.QUERY_RESULT_AVAILABLE)){
      const q=demandes.shift(), ns=gl.getQueryParameter(q,gl.QUERY_RESULT);
      if(Number.isFinite(ns)){
        tempsGL.push(ns/1e6);
        if(phasesGL.has(q))groupe(phasesGL.get(q)).gpu.push(ns/1e6);
      }else pertesGL++;
      gl.deleteQuery(q);
    }
  }
  try {
    J.pauseAuto=false;
    B.mesures.afficher({gpu:false},moteur);
    await attente(scenario.chauffe*1000);
    if(franchir)franchir();
    const initiale=situation(), circuitInitial=S.c;
    let profilGL=null;
    if(moteur.setProfiling) await moteur.setProfiling(true);
    else if(moteur.profile) profilGL=moteur.profile({});
    chronoGL=!!(extension && !profilGL && !moteur.setProfiling);
    if(traversee){
      B.routeSansFinFlux.avancerCadre=function(f,seance,...suite){
        if(!mesurer || seance!==S)return travail.call(this,f,seance,...suite);
        const phase=phaseFlux(f), t=performance.now();
        try{return travail.call(this,f,seance,...suite);}
        finally{
          phaseTravail=phase==='conduite' && f.enVol?'lancement worker':phase;
          groupe(phaseTravail).cpuFlux.push(performance.now()-t);
        }
      };
    }
    journal?.observe({type:'long-animation-frame'});
    moteur.draw=function(...args) {
      const t=performance.now();
      const phase=traversee?(S.c!==dernierCircuit?'adoption':phaseTravail || 'conduite'):null;
      let requete=null;
      if(mesurer && chronoGL){
        lireGL();
        if(demandes.length<16)requete=gl.createQuery();
        if(requete){if(phase)phasesGL.set(requete,phase);gl.beginQuery(extension.TIME_ELAPSED_EXT,requete);}else pertesGL++;
      }
      let r;
      try{r=draw.apply(this,args);}finally{if(requete){gl.endQuery(extension.TIME_ELAPSED_EXT);demandes.push(requete);}}
      if(mesurer){
        const cout=performance.now()-t, precedent=frames.at(-1);
        if(phase && precedent!==undefined)groupe(phase).intervalles.push(t-precedent);
        const pose=scenario.diagnostic ? {t,s:position(),temps:co.horloge,v:e.v,cam:args[0]?.pos?Array.from(args[0].pos):null,
          x:e._physx?.x,z:e._physx?.z,raf:dernierRaf,visibilite:document.visibilityState} : null;
        if(precedent!==undefined && t-precedent>50) {
          performance.mark('bitume-intervalle-long-'+incidents.length);
          incidents.push({intervalle:t-precedent,t,phaseFlux:phase,position:position(),phase:S.meteo.phase,avant:dernierePose,apres:pose,
            rafPrecedent,dernierRaf,fenetre:S.c.sansFinFenetre || null,flux:etatFlux(),cpuSoumission:cout});
        }
        dernierePose=pose;
        if(S.c!==dernierCircuit){zones.push({t,position:position(),flux:etatFlux()});dernierCircuit=S.c;}
        frames.push(t);soumissions.push(cout);
      }
      return r;
    };
    B.mesures.imageFin=function(t,dt) {
      if(mesurer)cpu.push(performance.now()-t);
      return imageFin.call(this,t,dt);
    };
    if(scenario.diagnostic)raf=requestAnimationFrame(compterRaf);
    mesurer=true;
    const debut=performance.now();
    await attente(1000*scenario.duree);
    mesurer=false;
    const fin=performance.now(), finale=situation(), profil=J.profil;
    let gpu=await moteur.setProfiling?.(false);
    if(chronoGL){
      for(let i=0;i<5 && demandes.length;i++){await new Promise(requestAnimationFrame);lireGL();}
      gpu={samples:tempsGL,dropped:pertesGL+demandes.length};
    }
    if(profilGL) {
      const donnees=moteur.profile();
      gpu={samples:(donnees.history||[]).filter(r=>r.valid && r.queries && r.queries===r.completed)
        .map(r=>Object.values(r.gpu).reduce((a,b)=>a+b,0)),dropped:donnees.discarded+donnees.overflow};
      moteur.profile(false);
    }
    if(journal)for(const e of journal.takeRecords())longues.push(imageLongue(e));
    const dt=frames.slice(1).map((t,i)=>t-frames[i]);
    const stats=valeurs=>{
      if(!valeurs.length)return null;
      const a=[...valeurs].sort((a,b)=>a-b),q=p=>+a[Math.ceil(p*a.length)-1].toFixed(3);
      return {n:a.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),plus50:a.filter(v=>v>50).length,plus100:a.filter(v=>v>100).length};
    };
    if(document.hidden || interruptions.length || J.session!==S || dt.length<3 || Math.abs(finale.s-initiale.s)<1 ||
       moteur.stats.deviceLost || moteur.gl?.isContextLost() || moteur.stats.errorEvents?.length) throw Error('Scénario non qualifiable '+JSON.stringify({frames:dt.length,initiale,finale,cache:document.hidden,interruptions}));
    if(traversee && (!S.fluxSansFin?.worker || !groupes.has('lancement worker') || !groupes.has('réception') || !groupes.has('cuisson -1')))
      throw Error('Préparation par le Worker absente de la traversée');
    if(infini && S.c===circuitInitial)throw Error('Aucune traversée de fenêtre '+JSON.stringify({initiale,finale}));
    if(scenario.saison==='hiver' && (!finale.neigeSaison || finale.pluie<.25 || finale.theme==='cote')) throw Error('Neige non exercée');
    const principales=stats(dt), canvas=moteur.gl?.canvas || moteur.gpu.context.canvas;
    return {scenario,version:document.querySelector('.version-jeu')?.textContent,modele,phaseDebut,initiale,finale,
      dureeMs:fin-debut,preparationMs:debutPreparations,principal:principales,ips:1000*dt.length/(frames.at(-1)-frames[0]),
      vuesDepuisChauffe:J.mesures.vues,
      cpuBoucle:stats(cpu),cpuSoumission:stats(soumissions),gpuPrincipal:stats(gpu?.samples || []),requetesGpuPerdues:gpu?.dropped??null,
      phasesFlux:traversee?Object.fromEntries([...groupes].map(([phase,g])=>[phase,{premierMetre:g.premierMetre,
        intervalles:stats(g.intervalles),cpuFlux:stats(g.cpuFlux),gpu:stats(g.gpu)}])):null,
      graineInfini:S.seance?.graine,etatFluxFinal:infini?etatFlux():null,incidents,zones,longues:journal?longues.filter(e=>e.debut>=debut && e.debut<fin):null,
      fenetre:[innerWidth,innerHeight,devicePixelRatio],image:[canvas.width,canvas.height],profil:profil.palier,reglages:ref,
      ouvrier:infini?!!S.fluxSansFin?.worker:null,zoneChangee:infini?S.c!==circuitInitial:null,bruts:dt.map(ms=>+ms.toFixed(3))};
  }finally{
    while(demandes.length)gl.deleteQuery(demandes.pop());
    if(traversee)B.routeSansFinFlux.avancerCadre=travail;
    cancelAnimationFrame(raf);mesurer=false;moteur.draw=draw;B.mesures.imageFin=imageFin;journal?.disconnect();
    document.removeEventListener('visibilitychange',observerVisibilite);
    B.mesures.afficher(false,moteur);
  }
}
