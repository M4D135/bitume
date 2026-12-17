/* Route sans fin p65. Le générateur a déjà construit le circuit du jeu et
   les triangles de la scène Metal. La VM de conduite conserve le châssis,
   la boîte et les pneus pendant le montage du prochain décor. */
(function(B) {
  'use strict';
  const DT=1/120, PAS=1500, TAILLE=512;
  const indices=Uint32Array.from({length:3*TAILLE},(_,i)=>i);
  const genres=['chaussee','chaussee','terrain','glissiere','portique'];
  const surfaces=['piste','vibreur','herbe'];
  let suite=null, chocsRail=0, chocsCivil=0, bloque=0, horsPiste=0;

  function preparer([description,colonnes,...faces]){
    if(suite)throw Error('Plusieurs tronçons PhysX en attente');
    const {infos:c,noms}=JSON.parse(description), n=c.n;
    if(colonnes.length!==n*noms.length || faces.length!==5 || !faces[0]?.length)
      throw Error('Profil p65 de la route incomplet');
    noms.forEach((nom,i)=>{c[nom]=colonnes.subarray(i*n,(i+1)*n);});
    const world=FPhysX.createWorld({fixedStep:DT,maxSubSteps:8,ccdMaxPasses:8,contacts:true,maxContactPoints:512});
    const solids=B.solidesPhysX.creerMontage(world);
    suite={c,world,solids,faces,i:0,debut:0};
  }

  // Au plus un petit maillage à chaque pas de conduite, plusieurs milliers
  // de pas avant la bascule. Finir en ligne uniquement au départ ou si la
  // fenêtre préparée en arrière-plan est livrée trop tard.
  function avancer(){
    if(!suite?.faces)return false;
    const {world,solids,faces,i,debut}=suite;
    if(faces[i]?.length){
      const terrain=i<3, groupe=terrain?B.physique.GROUPES.SOL:B.physique.GROUPES.OBSTACLE;
      const xyz=faces[i].subarray(debut,debut+9*TAILLE);
      const id=world.addTriangleMesh(xyz,indices.subarray(0,xyz.length/3),{
        type:'static',group:groupe,queryGroup:groupe,mask:B.physique.GROUPES.VOITURE|B.physique.GROUPES.DEBRIS,
        friction:terrain?.8:.6,restitution:0
      });
      solids.ids.push(id);
      solids.acteurs.set(id,{genre:genres[i],groupe,surface:surfaces[i]});
      if(terrain)solids.statistiques.trianglesSol+=xyz.length/9;
      else solids.statistiques.trianglesObstacles+=xyz.length/9;
      suite.debut+=xyz.length;
      if(suite.debut<faces[i].length)return true;
    }
    suite.debut=0;
    if(++suite.i<faces.length)return true;
    suite.faces=null;
    world.step(DT);
    return false;
  }
  function prendre(longueur,origine){
    if(!suite || suite.c.longueur!==longueur || suite.c.sansFinFenetre.sOrigine!==origine)
      throw Error('Fenêtres Metal et PhysX différentes');
    while(avancer()){}
    const f=suite;
    suite=null;
    return f;
  }
  function liberer(){
    if(suite)suite.world.dispose();
    suite=null;
    chocsRail=chocsCivil=bloque=horsPiste=0;
  }
  function ajouterPortes(co){
    const cps=co.sansFin.checkpoints;
    const bord=co.c.sansFinFenetre.sOrigine+co.c.longueur;
    while(cps.length*PAS<bord){
      const id=cps.length;
      cps.push({id,s:(id+1)*PAS,nom:'checkpoint '+(id+1)});
    }
  }
  function station(c,s){
    // Tous les accès de la fenêtre sont déjà maillés. Changer de station
    // ne déplace ni le monde PhysX ni son véhicule, y compris au recul.
    c.stands=c.stationsMetal.find(st=>st.fin>s) || null;
    return c.stands;
  }
  function depart(c,graine,difficulte){
    station(c,0);
    const co=B.course.creer(c,{mode:'sans-fin',graine,difficulte,rivaux:0,departLance:true,
      humains:{noms:['J1'],locaux:[0],hote:true,enLigne:false}});
    co.joueur.ia.hab=.965;
    ajouterPortes(co);
    return co;
  }
  function basculer(co,longueur,origine){
    const f=prendre(longueur,origine);
    const e=co.joueur.etat, ph=e._physx, ancien=co.physique;
    const etat={pose:ph.world.readPose(ph.id),velocity:ph.world.readVelocity(ph.id),
                angular:ph.world.readAngularVelocity(ph.id)};
    // Le tracé se recouvre à l'identique. La translation ne concerne que
    // l'abscisse locale, jamais la pose ni le mouvement dans le monde.
    const delta=origine-co.c.sansFinFenetre.sOrigine;
    e.s-=delta;
    if(e.stands?.phase==='service')e.stands.sService-=delta;
    station(f.c,e.s);
    co.sAvant[0]-=delta;
    B.physique.liberer(co);
    co.c=f.c;
    delete co._obstacleMemo;
    ajouterPortes(co);
    const p=B.physique.installer(co,null,{montagePrepare:f,continuite:[etat]});
    p.pas=ancien.pas;
    p.temps=ancien.temps;
    B.traficCivil.actualiser(co);
    if(FPhysX.status().worlds!==1)throw Error('Ancienne scène PhysX non libérée');
  }
  // Mêmes délais de secours que suivreJoueur() de jeu.js. Au tout début,
  // conserver également les roues arrière sur la fenêtre ouverte.
  function suivre(co,auto){
    const j=co.joueur,e=j.etat;
    if(j.abandon||j.fini||e.recuperation||e.stands){bloque=horsPiste=0;return;}
    const coince=e.rapport>=0 && e.v>=0 &&
      ((e.v<1.5 && e.gaz>.5) || (Math.cos(e.psi)<-.5 && e.v<3));
    bloque=!auto&&coince?bloque+DT:0;
    horsPiste=Math.abs(e.d)>co.c.largeur*.5+5.5?horsPiste+DT:0;
    if(e.s<2 || bloque>3 || horsPiste>2.2){
      e.s=Math.max(3,e.s);
      B.course.replacer(co,j);
      B.physique.replacerVoiture(co,j);
      bloque=horsPiste=0;
    }
  }
  function contacts(ev){
    for(const e of ev)if(e.type==='choc'){
      if(e.obstacle==='glissiere')chocsRail++;
      if(e.obstacle==='vehicule-civil')chocsCivil++;
    }
  }
  // 32..46, autrement réservés aux stands. Les lignes libres de la grille
  // sont celles des acteurs civils vus par PhysX, dans les deux sens.
  function transmettre(co,table){
    const j=co.joueur, s=j.sansFin, p=co.physique, t=p.traficCivil;
    if(!co.horloge)s.sMax=j.etat.s;
    table[33]=s.sMax;
    table[34]=s.restant;
    table[35]=co.lance.reste;
    table[36]=s.checkpoint+1;
    table[37]=co.sansFin.checkpoints[s.checkpoint+1].s;
    table[38]=chocsRail;
    table[39]=chocsCivil;
    table[40]=suite && !suite.faces ? 1:0;
    const e=j.etat, st=station(co.c,e.s);
    const suivante=st && co.c.stationsMetal[co.c.stationsMetal.indexOf(st)+1];
    table[41]=st?st.debut-e.s:5000;
    table[42]=st?st.sBox-e.s:5000;
    table[43]=st?st.dBox-e.d:0;
    table[44]=st?st.cote:0;
    table[45]=suivante?suivante.sBox-e.s:5000;
    table[46]=s.cause==='panne'?1:s.cause==='feu'?2:s.cause==='temps'?3:0;
    for(let i=1;i<=10;i++)table[48+i*40]=0;
    for(const v of t.voitures.values()){
      if(!v.visible)continue;
      const i=1+2*((v.k%5+5)%5)+(v.sens>0),k=48+i*40;
      table[k]=1+Number(v.familial);
      table[k+1]=v.sAbsolu-co.c.sansFinFenetre.sOrigine;
      table[k+2]=v.d;
      table[k+3]=t.vitesses[(v.sens+1)/2];
    }
  }
  B.routePhysique={preparer,avancer,prendre,liberer,depart,basculer,suivre,contacts,transmettre};
})(BITUME);
