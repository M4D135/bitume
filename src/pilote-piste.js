/* BITUME — pilote éjecté en piste (mission X3, partie C, 10 décembre 2026). David, 29/11 : « le pilote aussi sort
   du véhicule en feu s'il arrive, et si explosion il est projeté et prend feu ; bref vraie scène de panique et
   réalisme ». Chocs FATALS uniquement (≥ 36 m/s, src/feu-moteur.js : chocExplosion) : la voiture abandonne et
   devient une épave solide. Contrat du cœur (src/course.js, src/conduite.js — code pas encore dans cet arbre, la
   scène se passe donc de lui avec des états scriptés) : v.abandon = true, v.causeAbandon = 'explosion',
   v.tAbandon = horloge, v.etat.epave = { t0 }, événement { type: 'abandon', id, cause: 'explosion' }. Les
   commissaires dégagent l'épave après 25 s ; la scène active du pilote doit avoir fini avant (elle finit en moins
   de 10 s, mesuré dans verifications/x3-pilote-figure.test.mjs).
   Déroulé : l'explosion projette le pilote hors du cockpit (vol ≈ 0,75 s, flèche de 0,8 à 1,2 m), il retombe EN
   FEU, se roule au sol (la combinaison ignifugée étouffe les flammes), reste couché, se relève, titube, trottine
   vers le bas-côté DU CÔTÉ DE L'ÉPAVE, s'arrête à 3-4 m au-delà du bord de l'asphalte et 4-8 m DEVANT la voiture,
   puis regarde, les mains sur le casque, jusqu'à la fin. Son trajet ne coupe JAMAIS la trajectoire de course
   (c.ligne, le fil idéal des voitures) ; si le côté de l'épave est fermé (rail, parapet, muret ou fossé —
   src/bords.js resserre les limites — ou relief), il prend l'autre. Tous les tirages sont fixés par course.graine
   et l'id de la voiture (mulberry32, jamais Math.random).
   La figure, la livrée (combinaison, casque) et les gestes sont ceux du box : assistant `figure` de
   src/equipe-stands.js (creerPilote, habiller, vetirPilote, dessinerFigure, frise, brasEnFeu, mainsSurCasque,
   flammes, braises et fumée des mécaniciens en feu). Le repère est celui de l'épave : origine, axes, hauteur du
   sol — sur la chaussée B.circuit.echantillon (dévers compris), au-delà le terrain du décor (ctx.sol, que
   src/jeu.js fournit depuis scene.decor.sol) ou, à défaut, la jupe du décor (2 cm par mètre au-delà de l'accotement,
   comme src/bords.js). Le pilote ne flotte ni ne s'enfonce : mesuré aux positions du trajet par la suite.
   Budget : deux scènes simultanées au plus ; au-delà l'épave reste sans scène ; au palier bas (ctx.detail = false)
   figure simplifiée ; aucune allocation par image après l'habillage.
   API pour src/jeu.js (l'agent joueur la branche, détail au rapport) :
     B.pilotePiste.creer(circuit)            une fois par séance ;
     B.pilotePiste.suivre(mgr, t, ctx)       chaque image, avant animer : ouvre/clôut les scènes, tient
                                             mgr.piloteDehors (id de voiture ou −1 — « sorti au box OU sorti en
                                             piste » se lit comme S.equipeStands.piloteDehors) ;
     B.pilotePiste.animer(mgr, t, ctx, sortie)  chaque image : pose et pousse dans sortie les pièces, flammes,
                                             braises et fumée des pilotes dehors (mêmes matériaux que les
                                             mécaniciens en feu) ;
     B.pilotePiste.lumieres(mgr, t, sortie) les lampes des pilotes en feu (même format que
                                             B.equipeStands.lumieres) ;
     B.pilotePiste.terminer(mgr)             fin de séance : ferme toutes les scènes ;
     B.pilotePiste.position(mgr, id)         lecture pour la caméra qui suit : [x, y, z] du pilote (tampon unique,
                                             rendu séquentiel) ou null (pas de scène posée — la caméra reste sur la
                                             voiture) ; lecture de l'état de la dernière image animée, sans recopie ;
     B.pilotePiste.cap(mgr, id)              cap du pilote (atan2 de sa direction), NaN sans scène posée ;
     B.pilotePiste.auBasCote(mgr, id)        vrai quand le pilote a atteint sa place d'arrêt (phase « il regarde
                                             l'épave ») — les résultats s'ouvrent dès ce moment ;
     ctx = { course, sol?, cameraPos?, visible?, detail? } — sol : (x, z) → hauteur du terrain du décor ;
     detail : false impose la figure simplifiée (palier bas), absent : détail selon la distance caméra.
   Logique pure, testée dans Node (verifications/x3-pilote-figure.test.mjs). */
(function (B) {
  'use strict';
  if(!B.equipeStands&&typeof module!=='undefined'&&module.exports)require('./equipe-stands.js');
  const figure=B.equipeStands.figure;   // assistant commun au box : figure, livrée, gestes, assemblage, frise, feu
  const PI=Math.PI;
  const clamp=(x,a,b)=>x<a?a:x>b?b:x;
  const lisse=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
  const lerp=(a,b,u)=>a+(b-a)*u;
  const virer=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

  const SCENE=Object.freeze({
    vol:.75,                          // s : vol hors du cockpit
    flecheMin:.8,flecheMax:1.2,       // m : flèche du vol (tirée)
    porteeMin:1.6,porteeMax:2.6,      // m : portée du vol, du côté choisi (tirée)
    rouler:1.6,couche:.8,relever:1,titube:.6,   // s : roulé au sol, couché, relevé, titubi
    roulement:.17*PI,releve:.8,       // m : rayon du roulé et distance pieds-hanches au relevé (comme le box)
    trot:2.8,                         // m/s : allure du trot (celle du box)
    depageMin:3,depageMax:4,          // m au-delà du bord de l'asphalte (tirés)
    avantMin:4,avantMax:8,            // m devant la voiture, dans le sens de la route (tirés)
    fumee:4,                          // s de fumée après les dernières flammes
    maxScenes:2,                      // scènes simultanées au plus ; au-delà l'épave reste sans scène
    margeRail:.5,                     // m : jour minimum entre la limite (rail, parapet, muret, fossé) et la place d'arrêt
    reliefMax:.9,                     // m : montée du terrain au-delà de laquelle le côté est fermé
    portee:190                        // m : caméra au-delà, la scène n'est pas dessinée (comme le box)
  });

  // Hasard sans état, jamais Math.random : mulberry32, graine fixée par course.graine et l'id de la voiture.
  function mulberry32(a) {
    return function () {
      a|=0;a=a+0x6D2B79F5|0;
      let t=Math.imul(a^a>>>15,1|a);
      t=t+Math.imul(t^t>>>7,61|t)^t;
      return ((t^t>>>14)>>>0)/4294967296;
    };
  }
  function graineScene(course,v) {
    return ((((Math.round(Number(course?.graine)||0))>>>0)^Math.imul((v.id|0)+1,2654435761))>>>0);
  }

  // Hauteur du sol sous (s, d) : sur la chaussée le plan de la route, dévers compris (borné aux demi-largeurs) ;
  // au-delà, le terrain du décor (sc.sol, fourni par src/jeu.js depuis scene.decor.sol) ou, à défaut, la jupe du
  // décor (2 cm par mètre au-delà de l'accotement, comme les nappes de src/bords.js). Dans un tunnel, le plan de
  // la chaussée prolongé (pas de terrain). e : échantillon prérempli de l'abscisse s.
  function hauteurSol(sc,s,e,d) {
    const side=d<0?-1:1,w=B.circuit.largeurA(sc.c,s,side);
    const dd=clamp(d,-w,w);
    const y=e.y-dd*Math.tan(e.devers);
    if(Math.abs(d)<=w)return y;
    if(B.circuit.dansTunnel?.(sc.c,s))return y;
    if(sc.sol){
      const sa=Math.sin(e.cap),ca=Math.cos(e.cap);
      const h=sc.sol(e.x-sa*d,e.z+ca*d);
      if(Number.isFinite(h))return h;
    }
    return y-.02*Math.max(0,Math.abs(d)-w-1.2);
  }
  // Point du trajet (s, d) au monde, les pieds au sol ; out : tableau de l'appelant (aucune allocation).
  function point(sc,s,d,out) {
    const e=B.circuit.echantillon(sc.c,s,sc.e);
    const sa=Math.sin(e.cap),ca=Math.cos(e.cap);
    out[0]=e.x-sa*d;out[2]=e.z+ca*d;out[1]=hauteurSol(sc,s,e,d);
    return out;
  }

  function nouvelleScene(mgr) {
    const m=figure.creerPilote();
    figure.habiller(m,null);   // la figure du pilote, sans outil : pièces, casque, langues, braises, fumée, lampe
    return {mgr,actif:false,id:-1,t0:0,pEd:NaN,g:0,v:null,c:mgr.circuit,sol:null,m,
      plan:{bornes:new Float64Array(7),sEpave:0,dEpave:0,cote:1,sensRoule:1,fleche:0,portee:0,depage:0,avant:0,
        sVol:0,dVol:0,sDebout:0,dDebout:0,sArret:0,dArret:0,longueur:0,capVol:0,capPas:0,capRegard:0,dMarche:0,
        tVol:0,tRoule:0,tCouche:0,tPret:0,tTitube:0,tArrive:0,finRel:0},
      opts:{rot:0,theta:0,phi:0,qx:0,qy:0,qz:0,brule:false,F:0,vx:0,vz:0,fumee:0},
      mains:new Float64Array(6),
      // repère de travail du feu (fumeeCorps) : celui de l'épave, sans toit d'atelier
      ctx:{fBox:{x:0,y:0,z:0,tx:1,tz:0,pente:0,cap:0},cote:1,q:new Float64Array(4),sansToit:true,
        points:Array.from({length:10},()=>[0,0,0]),angles:new Float64Array(8),squat:new Float64Array(8),
        appuis:new Float64Array(2)},
      e:{},p0:[0,0,0],p1:[0,0,0]};
  }
  function creer(circuit,options) {
    const mgr={circuit,options:options||null,scenes:[],piloteDehors:-1,terminer:false,objets:[]};
    for(let i=0;i<SCENE.maxScenes;i++)mgr.scenes.push(nouvelleScene(mgr));
    return mgr;
  }
  function trouver(course,id) {
    const v=course.voitures[id];
    return v&&v.id===id?v:null;
  }
  function fermer(sc) {
    sc.actif=false;sc.id=-1;sc.v=null;sc.pEd=NaN;
  }

  // Le trajet (droit en s, d) de (s0, d0) à (s1, d1) coupe-t-il la trajectoire de course (c.ligne) ? Le signe de
  // (d − ligne) est comparé le long du trajet ; les touches (|d − ligne| < 1 µm) ne comptent pas. Sans donnée de
  // ligne (parcours explicites), la traverse est impossible à évaluer : faux.
  function trajetCoupe(sc,s0,d0,s1,d1,n) {
    const c=sc.c;let signe=0;
    for(let i=0;i<=n;i++){
      const u=i/n,e=B.circuit.echantillon(c,lerp(s0,s1,u),sc.e);
      if(!Number.isFinite(e.ligne))return false;
      const g=lerp(d0,d1,u)-e.ligne;
      if(Math.abs(g)<1e-6)continue;
      const s=g<0?-1:1;
      if(!signe)signe=s;else if(s!==signe)return true;
    }
    return false;
  }
  // Un côté est fermé si la limite (rail, parapet, muret, fossé : src/bords.js resserre limiteG/limiteD) est plus
  // proche que la place d'arrêt, ou si le terrain s'élève de plus de reliefMax entre l'accotement et cette place.
  function coteFermes(sc,cote) {
    const c=sc.c,P=sc.plan;
    const w=B.circuit.largeurA(c,P.sArret,cote);
    const lim=B.circuit.limiteA(c,P.sArret,cote);
    if(!(lim>=w+P.depage+SCENE.margeRail))return true;
    if(sc.sol){
      const e=B.circuit.echantillon(c,P.sArret,sc.e);
      const sa=Math.sin(e.cap),ca=Math.cos(e.cap);
      const yBord=sc.sol(e.x-sa*cote*w,e.z+ca*cote*w);
      const yArret=sc.sol(e.x-sa*(w+P.depage)*cote,e.z+ca*(w+P.depage)*cote);
      if(Number.isFinite(yBord)&&Number.isFinite(yArret)&&yArret-yBord>SCENE.reliefMax)return true;
    }
    return false;
  }

  // Une fois par épave : tirages (course.graine + id), côté, place d'arrêt, heures de chaque geste (secondes
  // depuis t0). Le repère est figé à la pose de l'épave au moment de l'ouverture (elle glisse de moins de 3 m avant
  // de s'arrêter, contrat du cœur). Rien n'est alloué ici qui ne le soit une fois par scène.
  function ouvrir(sc,v,t0,t,ctx,course) {
    const c=sc.c,m=sc.m,P=sc.plan;
    sc.actif=true;sc.id=v.id;sc.v=v;
    sc.t0=Number.isFinite(t0)?t0:t;
    sc.sol=typeof ctx?.sol==='function'?ctx.sol:null;
    const rng=mulberry32(graineScene(course,v));
    P.fleche=lerp(SCENE.flecheMin,SCENE.flecheMax,rng());
    P.portee=lerp(SCENE.porteeMin,SCENE.porteeMax,rng());
    P.depage=lerp(SCENE.depageMin,SCENE.depageMax,rng());
    P.avant=lerp(SCENE.avantMin,SCENE.avantMax,rng());
    const e=v.etat;
    P.sEpave=B.circuit.ramener(c,e.s);P.dEpave=e.d;
    // repère du feu : la pose de l'épave (PhysX si présent, sinon le repère de la route à l'épave)
    const f=sc.ctx.fBox,ph=v._physx;
    if(ph&&Number.isFinite(ph.x)){f.x=ph.x;f.y=ph.y;f.z=ph.z;f.cap=ph.cap;}
    else{
      const q=B.circuit.echantillon(c,P.sEpave);
      f.x=q.x-Math.sin(q.cap)*P.dEpave;f.z=q.z+Math.cos(q.cap)*P.dEpave;f.y=q.y;f.cap=q.cap;
    }
    f.tx=Math.cos(f.cap);f.tz=Math.sin(f.cap);f.pente=0;
    figure.vetirPilote(m,v.livree);
    const b=m.brule;
    b.F=0;b.vx=0;b.vz=0;b.theta=0;b.tPoudre=Infinity;
    b.t0=sc.t0;b.finFlammes=sc.t0+SCENE.vol+.95*SCENE.rouler;
    // le côté de l'épave d'abord ; s'il est fermé ou si le trajet y couperait la trajectoire de course, l'autre
    let pref=Math.sign(P.dEpave);
    if(!pref){const e0=B.circuit.echantillon(c,P.sEpave,sc.e);pref=-Math.sign(Number.isFinite(e0.ligne)?e0.ligne:P.dEpave)||1;}
    let best=null;
    for(const cote of pref===1?[1,-1]:[-1,1]){
      const sArret=P.sEpave+P.avant;
      const wArret=B.circuit.largeurA(c,sArret,cote);
      const dArret=cote*(wArret+P.depage);
      const sVol=P.sEpave+.25*P.portee,dVol=P.dEpave+cote*P.portee;
      // pieds après le roulé : 80 cm en arrière de la fin du roulé, vers le point de lancement
      const ds=sVol-P.sEpave,dd=dVol-P.dEpave,l=Math.hypot(ds,dd)||1;
      const sDebout=sVol-SCENE.releve*ds/l;
      const dDebout=dVol+cote*SCENE.roulement-SCENE.releve*dd/l;
      P.cote=cote;P.sArret=sArret;P.dArret=dArret;P.sVol=sVol;P.dVol=dVol;P.sDebout=sDebout;P.dDebout=dDebout;
      const coupe=trajetCoupe(sc,P.sEpave,P.dEpave,sVol,dVol,5)||trajetCoupe(sc,sDebout,dDebout,sArret,dArret,9);
      const ferme=coteFermes(sc,cote);
      // le côté de l'épave l'emporte à égalité ; fermé ou traversant, il cède à l'autre ; à deux défauts, le
      // côté le plus dégagé
      const score=(ferme?0:1)*1e6+(coupe?0:1)*1e3+(cote===pref?.5:0)+(B.circuit.limiteA(c,sArret,cote)-wArret-P.depage);
      if(!best||score>best.score)best={cote,score,coupe,ferme};
    }
    P.cote=best.cote;P.sensRoule=best.cote;
    // géométrie définitive du côté retenu
    const cote=P.cote,sArret=P.sEpave+P.avant;
    const wArret=B.circuit.largeurA(c,sArret,cote);
    P.sArret=sArret;P.dArret=cote*(wArret+P.depage);
    P.sVol=P.sEpave+.25*P.portee;P.dVol=P.dEpave+cote*P.portee;
    const ds=P.sVol-P.sEpave,dd=P.dVol-P.dEpave,l=Math.hypot(ds,dd)||1;
    P.sDebout=P.sVol-SCENE.releve*ds/l;
    P.dDebout=P.dVol+cote*SCENE.roulement-SCENE.releve*dd/l;
    // longueur du trot en mètres de monde, puis heures
    P.longueur=0;
    point(sc,P.sDebout,P.dDebout,sc.p0);
    for(let i=1;i<=9;i++){
      const u=i/9;
      point(sc,lerp(P.sDebout,P.sArret,u),lerp(P.dDebout,P.dArret,u),sc.p1);
      P.longueur+=Math.hypot(sc.p1[0]-sc.p0[0],sc.p1[2]-sc.p0[2]);
      sc.p0[0]=sc.p1[0];sc.p0[2]=sc.p1[2];
    }
    // heures relatives à l'explosion (tau = t − t0) : la frise et chaque geste les lisent
    P.tVol=SCENE.vol;P.tRoule=P.tVol+SCENE.rouler;P.tCouche=P.tRoule+SCENE.couche;
    P.tPret=P.tCouche+SCENE.relever;P.tTitube=P.tPret+SCENE.titube;
    P.tArrive=P.tTitube+P.longueur/SCENE.trot;
    P.finRel=SCENE.vol+.95*SCENE.rouler;
    P.bornes[0]=0;P.bornes[1]=P.tVol;P.bornes[2]=P.tRoule;P.bornes[3]=P.tCouche;
    P.bornes[4]=P.tPret;P.bornes[5]=P.tTitube;P.bornes[6]=P.tArrive;
    P.dMarche=5*SCENE.vol+.4;
    // caps : direction du vol, direction du trot, regard vers le foyer de l'épave
    point(sc,P.sEpave,P.dEpave,sc.p0);point(sc,P.sVol,P.dVol,sc.p1);
    P.capVol=Math.atan2(sc.p1[2]-sc.p0[2],sc.p1[0]-sc.p0[0]);
    point(sc,P.sDebout,P.dDebout,sc.p0);point(sc,P.sArret,P.dArret,sc.p1);
    P.capPas=Math.atan2(sc.p1[2]-sc.p0[2],sc.p1[0]-sc.p0[0]);
    const fo=B.feuMoteur?.foyers?.()[0]||[-.95,.64,-.05];
    const hx=f.x+fo[0]*f.tx-fo[2]*f.tz,hz=f.z+fo[0]*f.tz+fo[2]*f.tx;
    P.capRegard=Math.atan2(hz-sc.p1[2],hx-sc.p1[0]);
    sc.g=graineScene(course,v);
    return true;
  }

  // Pose du pilote à l'instant t : fonction du seul temps depuis l'explosion (mêmes images à 30, 60 ou 120 images
  // par seconde). Rend le pli des jambes. Chaque geste part de la pose où le précédent s'arrête.
  function poser(sc,t) {
    const P=sc.plan,m=sc.m,O=sc.opts,M=sc.mains;
    const tau=t<sc.t0?0:t-sc.t0;
    m.veille=0;m.marche=0;m.ampli=0;m.foulee=0;m.penche=0;m.mainsHaut=null;m.mainsPoids=1;
    O.rot=0;O.theta=0;O.phi=0;O.F=0;O.vx=0;O.vz=0;
    const phase=figure.frise(P.bornes,tau);
    const capVol=P.capVol;
    let pli=0;
    m.distance=P.dMarche-.4;   // continu d'un geste à l'autre ; les phases debout le redéfinissent
    if(phase===0){
      // vol : des pieds au lancement (+90 cm, les hanches) aux hanches couchées au point de chute (30 cm), flèche
      // tirée ; il court dans le vide, les bras au-dessus de la tête, les flammes le prennent
      const k=clamp(tau/SCENE.vol,0,1),kf=lisse(0,.12,tau);
      point(sc,P.sEpave,P.dEpave,sc.p0);point(sc,P.sVol,P.dVol,sc.p1);
      const x0=sc.p0[0],z0=sc.p0[2],y0=sc.p0[1]+.9,x1=sc.p1[0],z1=sc.p1[2],y1=sc.p1[1]+.3;
      O.qx=lerp(x0,x1,k);O.qz=lerp(z0,z1,k);O.qy=lerp(y0,y1,k)+P.fleche*4*k*(1-k);
      O.theta=PI/2*lisse(0,1,k);O.phi=P.sensRoule*PI*lisse(.15,1,k);O.rot=1;
      m.x=O.qx;m.y=O.qy-.9;m.z=O.qz;
      m.fx=Math.cos(capVol);m.fz=Math.sin(capVol);
      m.marche=lerp(.8,.9,kf)*(1-lisse(.7,1,k));m.distance=5*tau;m.ampli=1+.5*kf;m.foulee=1;
      m.mainsHaut=M;m.mainsPoids=kf;figure.brasEnFeu(M,tau,sc.g);
      pli=.15*(1-kf);
      O.brule=true;O.F=kf;O.vx=(x1-x0)/SCENE.vol;O.vz=(z1-z0)/SCENE.vol;
    }else if(phase===1){
      // roulé au sol : les hanches parcourent un demi-rayon du côté opposé à la voiture ; la combinaison
      // ignifugée étouffe les flammes ; les bras qui battaient retombent sur le casque
      const k=(tau-P.tVol)/SCENE.rouler,kr=lisse(0,1,k),kc=lisse(0,.25,tau-P.tVol);
      point(sc,P.sVol,P.dVol+P.sensRoule*SCENE.roulement*kr,sc.p1);
      O.qx=sc.p1[0];O.qy=sc.p1[1]+.3;O.qz=sc.p1[2];
      O.theta=PI/2;O.phi=P.sensRoule*PI*(1+kr);O.rot=1;
      m.x=O.qx;m.y=O.qy-.9;m.z=O.qz;
      m.fx=Math.cos(capVol);m.fz=Math.sin(capVol);
      figure.brasEnFeu(M,P.tVol,sc.g);
      for(let j=0;j<2;j++){M[3*j]=lerp(M[3*j],.05,kc);M[3*j+1]=lerp(M[3*j+1],.68,kc);M[3*j+2]=lerp(M[3*j+2],.17,kc);}
      m.mainsHaut=M;
      O.brule=true;O.F=1-lisse(.05,.95,k);
    }else if(phase===2){
      // couché : il reste au sol, les mains sur le casque, la combinaison fume
      point(sc,P.sVol,P.dVol+P.sensRoule*SCENE.roulement,sc.p1);
      O.qx=sc.p1[0];O.qy=sc.p1[1]+.3+.008*Math.sin(tau*5.1);O.qz=sc.p1[2];
      O.theta=PI/2;O.rot=1;
      m.x=O.qx;m.y=O.qy-.9;m.z=O.qz;
      m.fx=Math.cos(capVol);m.fz=Math.sin(capVol);
      m.mainsHaut=figure.mainsSurCasque(M);m.mainsPoids=1-lisse(0,figure.GESTE,tau-P.tRoule);
      O.brule=true;
    }else if(phase===3){
      // il se relève : pieds plantés 80 cm en arrière des hanches, accroupi puis debout
      const k=(tau-P.tCouche)/SCENE.relever;
      point(sc,P.sDebout,P.dDebout,sc.p1);
      m.x=sc.p1[0];m.y=sc.p1[1];m.z=sc.p1[2];
      m.fx=Math.cos(capVol);m.fz=Math.sin(capVol);
      O.theta=PI/2*(1-lisse(.05,.75,k));O.rot=2;
      pli=.95*lisse(0,.3,k)*(1-lisse(.55,1,k));
      O.brule=true;
    }else if(phase===4){
      // titube : sur pied, le buste chancelle, un pas cloche, il se tourne vers le bas-côté
      const u=clamp((tau-P.tPret)/SCENE.titube,0,1);
      point(sc,P.sDebout,P.dDebout,sc.p1);
      m.x=sc.p1[0];m.y=sc.p1[1];m.z=sc.p1[2];
      const cap=virer(capVol,P.capPas,lisse(0,.6,u));
      m.fx=Math.cos(cap);m.fz=Math.sin(cap);
      m.penche=.1*Math.sin(u*PI*3)*(1-u);
      m.marche=.3*Math.sin(PI*u);m.distance=P.dMarche-.4+.4*u;
      O.brule=true;
    }else if(phase===5){
      // trottine vers la place d'arrêt, du côté choisi, sans jamais couper la trajectoire de course
      const e=tau-P.tTitube,s=Math.min(P.longueur,SCENE.trot*e),k=P.longueur>1e-6?s/P.longueur:1;
      point(sc,lerp(P.sDebout,P.sArret,k),lerp(P.dDebout,P.dArret,k),sc.p1);
      m.x=sc.p1[0];m.y=sc.p1[1];m.z=sc.p1[2];
      m.fx=Math.cos(P.capPas);m.fz=Math.sin(P.capPas);
      m.marche=Math.min(1,e/.2)*(1-lisse(P.longueur-.25,P.longueur,s));
      m.distance=P.dMarche+s;m.ampli=1.15;m.foulee=1.3;m.penche=.08*lisse(0,.25,e);
      O.brule=true;
    }else{
      // au bas-côté : il regarde l'épave brûler, les mains sur le casque, jusqu'à la fin
      const e=tau-P.tArrive;
      point(sc,P.sArret,P.dArret,sc.p1);
      m.x=sc.p1[0];m.y=sc.p1[1];m.z=sc.p1[2];
      const cap=virer(P.capPas,P.capRegard,lisse(0,.5,e));
      m.fx=Math.cos(cap);m.fz=Math.sin(cap);
      m.distance=P.dMarche+P.longueur;
      m.mainsHaut=figure.mainsSurCasque(M);m.mainsPoids=lisse(0,figure.GESTE,e);
      m.veille=.6*lisse(.5,1.5,e);
      m.penche=.015*Math.sin(e*1.3);
      O.brule=true;
    }
    // fumée : tant qu'il brûle, puis elle s'éteint en SCENE.fumee secondes après la dernière flamme ; à l'instant
    // du lancement (flammes pas encore prises) il n'y en a pas
    O.fumee=(O.F>.005||tau>=P.finRel)?SCENE.fumee:0;
    return pli;
  }

  // Chaque image, avant animer : les épaves abandonnées (contrat du cœur) prennent une scène, deux au plus ; une
  // scène s'arrête quand sa voiture quitte la course. Tient mgr.piloteDehors : l'id de la voiture dont le pilote
  // est dehors en piste (−1 : aucune), à lire comme S.equipeStands.piloteDehors.
  function suivre(mgr,t,ctx) {
    if(!mgr||mgr.terminer)return;
    const course=ctx?.course;
    if(!course?.voitures)return;
    mgr.piloteDehors=-1;
    for(const sc of mgr.scenes){
      if(!sc.actif)continue;
      const v=trouver(course,sc.id);
      if(!v||!v.etat?.epave)fermer(sc);
      else{sc.sol=typeof ctx.sol==='function'?ctx.sol:sc.sol;mgr.piloteDehors=sc.id;}
    }
    for(const v of course.voitures){
      if(!v||!v.abandon||v.causeAbandon!=='explosion')continue;
      const ep=v.etat?.epave;
      if(!ep)continue;
      let deja=false;
      for(const sc of mgr.scenes)if(sc.actif&&sc.id===v.id)deja=true;
      if(deja)continue;
      const libre=mgr.scenes.find(sc=>!sc.actif);
      if(!libre)continue;   // deux scènes au plus : l'épave reste sans scène
      ouvrir(libre,v,Number.isFinite(ep.t0)?ep.t0:t,t,ctx,course);
      mgr.piloteDehors=libre.id;
    }
  }
  // Chaque image : pose et dessin des pilotes dehors. detail : ctx.detail impose (palier bas : figure simplifiée),
  // sinon la distance à la caméra, comme au box. Au-delà de SCENE.portee, la scène continue sans être dessinée.
  // Le dessin passe par le tampon du gestionnaire (protocole « compte » de l'assemblage), recopié dans la sortie
  // de l'appelant : aucune allocation par image.
  function animer(mgr,t,ctx,sortie) {
    if(!mgr||mgr.terminer||!sortie)return;
    const out=mgr.objets;
    for(const sc of mgr.scenes){
      if(!sc.actif)continue;
      const pli=poser(sc,t);
      sc.pEd=t;
      const o=ctx?.cameraPos;
      const d2=o?(o[0]-sc.m.x)**2+(o[1]-sc.m.y)**2+(o[2]-sc.m.z)**2:0;
      if(d2>SCENE.portee*SCENE.portee)continue;
      if(ctx?.visible&&!ctx.visible(sc.m.x,sc.m.y+1,sc.m.z,3))continue;
      const detail=ctx?.detail===undefined?d2<62*62:!!ctx.detail;
      out.compte=0;
      figure.dessinerFigure(sc.ctx,sc.m,t,pli,detail,out,sc.opts);
      out.length=out.compte;
      for(const piece of out)sortie.push(piece);
    }
  }
  // Lampes des pilotes en feu (format des lumières de FERRO, comme B.equipeStands.lumieres) ; rend le nombre poussé.
  function lumieres(mgr,t,sortie) {
    if(!mgr||!sortie)return 0;
    let n=0;
    for(const sc of mgr.scenes)if(sc.actif&&sc.m.brule.F>.01){figure.lampeCorps(sc.m,t,sortie);n++;}
    return n;
  }
  // Fin de séance : toutes les scènes ferment (le pilote regarde jusqu'à la fin de la course, pas au-delà).
  function terminer(mgr) {
    if(!mgr)return;
    for(const sc of mgr.scenes)fermer(sc);
    mgr.piloteDehors=-1;mgr.terminer=true;
  }

  // --- Lectures pour src/jeu.js (intégration mission X3) : la caméra qui suit le pilote éjecté et l'ouverture
  // des résultats lisent l'état de la dernière image animée (sc.pEd), sans recopie ni allocation — tampon unique
  // pour position, le rendu étant séquentiel (même protocole que les tampons de jeu.js).
  function sceneDe(mgr,id) {
    if(!mgr)return null;
    for(const sc of mgr.scenes)if(sc.actif&&sc.id===id)return sc;
    return null;
  }
  const LECTURE=[0,0,0];
  function position(mgr,id) {
    const sc=sceneDe(mgr,id);
    if(!sc||!Number.isFinite(sc.pEd))return null;
    const m=sc.m;
    if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||!Number.isFinite(m.z))return null;
    LECTURE[0]=m.x;LECTURE[1]=m.y;LECTURE[2]=m.z;
    return LECTURE;
  }
  function cap(mgr,id) {
    const sc=sceneDe(mgr,id);
    if(!sc||!Number.isFinite(sc.pEd))return NaN;
    const m=sc.m;
    if(!Number.isFinite(m.fx)||!Number.isFinite(m.fz))return NaN;
    return Math.atan2(m.fz,m.fx);
  }
  function auBasCote(mgr,id) {
    const sc=sceneDe(mgr,id);
    if(!sc||!Number.isFinite(sc.pEd))return false;
    const P=sc.plan;
    return Number.isFinite(P.tArrive)&&sc.pEd-sc.t0>=P.tArrive;
  }

  B.pilotePiste={SCENE,creer,suivre,animer,lumieres,terminer,position,cap,auBasCote,mulberry32,graineScene,hauteurSol};
})(globalThis.BITUME=globalThis.BITUME||{});
if(typeof module!=='undefined'&&module.exports)module.exports=globalThis.BITUME.pilotePiste;