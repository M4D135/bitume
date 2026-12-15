/* BITUME — garage ouvert, équipe de douze et intervention au point d'arrêt réel. Sur la Route sans fin, deux
   pompiers de plus attendent avec leurs extincteurs (David, 28/11 : « arrivé au stand on a des mécanos qui viennent
   éteindre avec des extincteurs ») : ils accourent quand la voiture arrive en feu (src/feu-moteur.js) et la poudre
   jaillit tant que st.poudre le dit. Les pompiers sont de tous les box depuis les feux des gros chocs ; un mécanicien
   peut prendre feu quand la voiture arrive en feu (bloc « mécaniciens en feu ») ; le pilote en sort, et un retour de
   flamme peut le projeter (bloc « pilote qui sort de sa voiture en feu »). */
(function (B) {
  'use strict';
  if(!B.mouvementsStand&&typeof module!=='undefined'&&module.exports)require('./mouvements-stand.js');

  const PI = Math.PI, TAU = 2 * PI;
  const acier = [.37,.42,.45], anthracite = [.085,.10,.12], gomme = [.075,.077,.081];
  const ivoire = [.85,.85,.77], atelier = [.045,.20,.24], orange = [.94,.35,.095], laiton = [.52,.43,.27];
  const rouge = [.96,.075,.045], vert = [.12,.97,.35], ambre = [1,.62,.12];
  const rougeEteint=[.18,.025,.02],vertEteint=[.025,.12,.045];
  const rougeExtincteur=[.72,.04,.03],poudreJet=[.97,.97,.95],BOUFFEES_JET=6;
  const TENUES = [[.09,.24,.28],[.15,.28,.31],[.12,.21,.25],[.18,.27,.28]];
  const RETARD = [0,.012,.025,.038], DEPOSE = .38, REPOSE = .625;
  const clamp = x => Math.max(0, Math.min(1,x));
  const lisse = (a,b,x) => { const u=clamp((x-a)/(b-a)); return u*u*(3-2*u); };
  const lerp = (a,b,u) => a+(b-a)*u;
  const vec = () => [0,0,0];
  function xyz(p,x,y,z) { p[0]=x; p[1]=y; p[2]=z; return p; }
  function melanger(p,a,b,u) { return xyz(p,lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)); }
  function copie(p,a) { return xyz(p,a[0],a[1],a[2]); }
  function virer(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;}
  function emettre(out,o){out[out.compte++]=o;}

  // Profils de combinaison et de chaussure. La section [hauteur, déport avant,
  // demi-profondeur, demi-largeur] permet un thorax à épaules larges, un pantalon
  // resserré à la cheville et une semelle plate. L'axe longitudinal est Y comme pour les os.
  function profil(nom,sections) {
    const R=globalThis.FRender||globalThis.window?.FRender;
    if(!R?.forme)return 'bevel';
    const n=10,faces=[],rings=sections.map((s,i)=>{
      const lo=sections[Math.max(0,i-1)],hi=sections[Math.min(sections.length-1,i+1)],dy=hi[0]-lo[0];
      return Array.from({length:n},(_,j)=>{
        const c=Math.cos(TAU*j/n),b=Math.sin(TAU*j/n);
        const dx=hi[1]-lo[1]+(hi[2]-lo[2])*c,dz=(hi[3]-lo[3])*b;
        const nx=dy*s[3]*c,ny=-dx*s[3]*c-dz*s[2]*b,nz=dy*s[2]*b,l=Math.hypot(nx,ny,nz)||1;
        return {p:[s[1]+s[2]*c,s[0],s[3]*b],n:[nx/l,ny/l,nz/l]};
      });
    });
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i][j],b=rings[i+1][j],c=rings[i+1][k],d=rings[i][k];
      faces.push([a.p,b.p,c.p,a.n,b.n,c.n],[a.p,c.p,d.p,a.n,c.n,d.n]);
    }
    for(const i of [0,rings.length-1])for(let j=0;j<n;j++){
      const k=(j+1)%n,s=sections[i],normal=[0,i?1:-1,0];
      faces.push([[s[1],s[0],0],rings[i][i?k:j].p,rings[i][i?j:k].p,normal,normal,normal]);
    }
    R.forme(nom,faces);return nom;
  }
  const formeTorse=profil('bitume-stand-combinaison',[[-.5,0,.39,.39],[-.23,0,.47,.40],[.12,.025,.49,.48],[.34,0,.44,.51],[.45,-.04,.34,.43],[.50,-.04,.26,.23]]);
  const formeBassin=profil('bitume-stand-bassin',[[-.5,0,.38,.35],[-.23,-.025,.49,.46],[.13,0,.48,.50],[.5,0,.40,.42]]);
  const formeCuisse=profil('bitume-stand-cuisse',[[-.5,0,.37,.38],[-.22,-.02,.41,.42],[.18,.02,.50,.49],[.5,0,.45,.44]]);
  const formeManche=profil('bitume-stand-manche',[[-.5,0,.34,.37],[-.31,0,.39,.42],[.1,0,.48,.48],[.39,0,.50,.49],[.5,0,.43,.43]]);
  // Gants de travail : doigts réunis vers l'outil et paume plus pleine que le poignet.
  const formeGant=profil('bitume-stand-gant',[[-.5,.02,.22,.27],[-.40,.03,.37,.43],
    [-.17,.04,.48,.48],[.09,.02,.47,.45],[.29,-.02,.37,.37],[.5,0,.32,.33]]);
  const formeBotte=profil('bitume-stand-bottine',[[-.5,.015,.485,.48],[-.28,.015,.49,.49],[.02,-.04,.43,.45],[.32,-.17,.29,.39],[.5,-.21,.23,.38]]);
  function ancrage(c,s,d) {
    const f=B.circuit.echantillon(c,s), tx=Math.cos(f.cap), tz=Math.sin(f.cap);
    const largeur=c.largeur/2;
    return { x:f.x-tz*d,y:f.y-Math.max(-largeur,Math.min(largeur,d))*Math.tan(f.devers||0),z:f.z+tx*d,
      cap:f.cap,tx,tz,pente:f.pente||0 };
  }
  function centre(c) {
    const S=c.stands;
    return { s:Number.isFinite(S.sBox)?S.sBox:(S.garage0+S.garage1)/2,d:Number.isFinite(S.dBox)?S.dBox:S.d };
  }
  function voie(c,s) {
    const d=B.circuit.axeStands?.(c,s);
    return Number.isFinite(d)?d:c.stands.d;
  }
  function segment(o,a,b) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dz);
    xyz(o.p,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    o.s[1]=Math.max(.001,Math.hypot(h,dy)); xyz(o.r,Math.atan2(h,dy),Math.atan2(dx,dz),0);
  }
  function piece(shape,s,mat,color) {
    return {shape,p:vec(),s:s.slice(),r:vec(),mat,color,surface:'object'};
  }
  function construireDecors(c,terrain,ajouter) {
    if(!c||!c.stands||!ajouter)return null;
    const S=c.stands, cote=S.cote||1, box=centre(c), objets=[],loin=[], f=ancrage(c,box.s,box.d);
    // Chaque station prend l'altitude réelle de la chaussée à sa propre abscisse,
    // notamment les portiques, indépendants du plat du box.
    function bloc(s,d,y,shape,sx,sy,sz,col,mat,lointain=false,partie='atelier') {
      const rep=ancrage(c,s,d),o=piece(shape,[sx,sy,sz],mat,col);
      xyz(o.p,rep.x,rep.y+y,rep.z); o.r[1]=-rep.cap; o.architecture='box-service'; o.partie=partie;
      if (partie === 'pied-portique' || partie === 'fond' || partie === 'retour' || partie === 'poteau')
        B.decor?.marquerSolide?.(o, 'box-' + partie);
      objets.push(o); if(lointain)loin.push(o); return o;
    }
    function garage(x,z,y,shape,sx,sy,sz,col,mat,loin=false,partie) {
      return bloc(box.s+x,box.d+cote*z,y,shape,sx,sy,sz,col,mat,loin,partie);
    }
    function livrer(x,z) {
      if(objets.length)ajouter(objets.slice(),loin.slice(),x,z);
      inventaire.push(...objets); objets.length=loin.length=0;
    }
    const inventaire=[];
    // Seul le bras haut passe au-dessus de la voie ; les pieds sont plantés à l'extérieur de l'enrobé.
    for(const entree of [true,false]){
      const s=entree?S.debut+2:S.fin-2,d=voie(c,s),bord=B.circuit.bordStands?.(c,s,cote);
      const pied=cote*(Math.max(d*cote+S.demi,Number.isFinite(bord)?bord:c.largeur/2)+.95),rep=ancrage(c,s,pied);
      // Aluminium brossé pour les portiques, béton banché pour leur socle. Le panneau de voie garde sa peinture uniforme.
      bloc(s,pied,2.66,'box',.26,5.32,.29,acier,.375,true,'pied-portique');
      bloc(s,pied,.23,'bevel',.56,.46,.56,anthracite,22.375,true);
      bloc(s,(pied+d)/2,5.09,'box',.25,.25,Math.abs(pied-d)+.27,acier,.375,true);
      bloc(s,d,4.83,'bevel',.32,.68,2.4,anthracite,24,true,'panneau-voie');
      const couleur=entree?ambre:vert,texte=entree?'PIT IN':'PIT OUT';
      // Même alphabet que les portiques de course, devant le support et face à l'arrivée.
      if(B.signalisationCourse&&(globalThis.FRender||globalThis.window?.FRender)?.forme){
        for(let i=0;i<texte.length;i++)if(texte[i]!==' '){
          const signe=bloc(s-.19,d+(i-(texte.length-1)/2)*.29,4.89,'bitume-portique-'+texte[i],.04,.35,.235,ivoire,16,true,'inscription');
          signe.emissive=.6;
        }
      }
      bloc(s-.17,d,4.595,'box',.025,.042,1.84,couleur,16,true);
      livrer(rep.x,rep.z);
    }
    // Atelier ouvert vers le box. La poutre de rive est en porte-à-faux : aucune colonne entre l'équipe et la roue.
    let bas=-.16;
    if(terrain?.sol)for(const x of [-7,0,7])for(const z of [3.2,6.45,9.9]){
      const pied=ancrage(c,box.s+x,box.d+cote*z),sol=terrain.sol(pied.x,pied.z);
      if(Number.isFinite(sol))bas=Math.min(bas,sol-pied.y-.05);
    }
    // Dalles calcaires (22.125) pour la dalle de sol du box des stands.
    const dalle=garage(0,6.54,(bas+.018)*.5,'box',14.4,.018-bas,6.82,[.32,.34,.34],22.125,true,'socle-atelier');
    const pente=Math.atan(f.pente),sy=Math.sin(-f.cap),cy=Math.cos(f.cap),sp=Math.sin(pente),cp=Math.cos(pente);
    xyz(dalle.r,Math.atan2(sy*sp,cy),Math.asin(sy*cp),Math.atan2(sp,cy*cp));
    // Couverture en zinc à joints debout et rive en aluminium brossé. La peinture de la baie abritée reste intacte.
    garage(0,6.45,3.54,'box',14.6,.24,7.0,atelier,24.375,true,'couverture');
    garage(0,3.02,3.54,'box',14.65,.32,.16,ivoire,.375,true,'rive');
    garage(0,3.0,3.37,'box',14.64,.075,.17,orange,24,true);
    garage(0,9.78,1.74,'box',14.35,3.48,.18,anthracite,24,true,'fond');
    // Ossature en acier galvanisé pour les poteaux et les traverses exposés.
    for(const x of [-7,7]){
      garage(x,8.52,1.7,'box',.18,3.4,2.62,atelier,24,true,'retour');
      for(const z of [3.65,9.5])garage(x,z,1.73,'box',.18,3.46,.18,acier,.25,true,'poteau');
    }
    for(const x of [-4.7,0,4.7]){
      garage(x,6.45,3.32,'box',.10,.19,6.55,acier,.25,true);
      const lampe=garage(x,4.35,3.34,'box',2.4,.04,.12,ivoire,16); lampe.emissive=.75;
    }
    // Contraste à distance : un seul numéro de box, formé de deux traits, et une baie de matériel à sa droite.
    garage(4.9,2.90,3.53,'box',1.45,.42,.06,atelier,24,true,'enseigne');
    for(const x of [4.70,5.08])garage(x,2.856,3.54,'box',.075,.28,.025,ivoire,16,true);
    // Peinture écaillée sur le bâti exposé aux chocs de l'outillage, acier galvanisé sur le plateau.
    garage(.45,8.7,.58,'bevel',4.35,1.12,.92,atelier,24.125,true,'etabli');
    garage(.45,8.7,1.17,'box',4.5,.1,1.04,acier,.25);
    for(const x of [-.65,.85]){
      garage(x,8.94,1.71,'box',1.25,.74,.15,anthracite,0);
      garage(x,8.85,1.71,'box',1.10,.58,.035,[.075,.32,.34],16);
      for(let n=0;n<3;n++)garage(x-.2,8.826,1.55+n*.11,'box',.36+n*.15,.021,.015,ivoire,16);
    }
    // Tôle peinte écaillée (24.125) et poignées en aluminium brossé (.375) sur les servantes d'atelier.
    for(const x of [-4.65,4.4]){
      garage(x,7.55,.58,'bevel',1.5,.9,.72,orange,24.125,true,'servante');
      for(let j=0;j<3;j++)garage(x,7.17,.38+.22*j,'box',1.23,.035,.04,acier,.375);
      for(const h of [-.53,.53])garage(x+h,7.50,.14,'bevel',.16,.22,.46,anthracite,7);
    }
    for(const x of [-5.7,-4.7])for(let n=0;n<3;n++)
      garage(x,8.86,.16+n*.29,'cylinder',.76,.28,.76,gomme,7,n===2,'stock-pneus');
    // Tourelle incendie, enrouleur et alimentation par le haut : aucune conduite en travers de la voie rapide.
    // Acier galvanisé sur la tête des extincteurs et la potence. La peinture de sécurité reste lisible.
    for(const x of [-2.4,-1.96]){
      garage(x,8.05,.48,'cylinder',.29,.89,.29,rouge,24,false,'extincteur');
      garage(x,8.05,.98,'bevel',.21,.12,.15,acier,.25);
    }
    garage(-.85,4.0,2.1,'box',.22,4.2,.22,acier,.25,true,'colonne-flexible');
    garage(-.85,2.75,4.05,'box',.2,.22,2.70,acier,.25,true,'fleche-flexible');
    garage(-.85,1.53,3.89,'sphere',.42,.42,.42,orange,24);
    for(const x of [-2.65,2.65])garage(x,0,.022,'box',.13,.027,2.58,ivoire,24,false,'repere-arret');
    for(const z of [-1.23,1.23])garage(0,z,.022,'box',5.18,.027,.10,orange,24,false,'repere-arret');
    livrer(f.x,f.z);
    return {objets:inventaire,sBox:box.s};
  }

  // Abscisse d'attente et déport derrière la rive ouverte. Les postes à gauche
  // contournent chacun leur extrémité de la voiture pour accéder à la roue.
  const POSTES=[
    ['pistolet',0,4.15,3.8],['pistolet',1,1.8,3.85],['pistolet',2,-4.05,3.85],['pistolet',3,-1.85,3.85],
    ['pneu',0,5.25,4.75],['pneu',1,2.95,4.75],['pneu',2,-5.15,4.73],['pneu',3,-3.0,4.76],
    ['cric',0,5.9,3.85],['cric',2,-5.85,3.85],['essence',1,-.30,4.63],['chef',1,.83,3.80],
    // pompiers de la Route sans fin, en retrait des autres : un par côté du moteur (roues arrière 2 et 3)
    ['extincteur',2,-1.25,5.45],['extincteur',3,-2.4,5.45]
  ];
  // Arrivée des pompiers (s) : côté garage, puis côté opposé par le couloir derrière la boîte. Le feu (feu-moteur.js)
  // commence à céder à 1,2 s.
  const ACCOURIR=1.1,ACCOURIR_LOIN=1.6;
  const rouesDefaut=[{x:1.35,z:-.85,r:.29,l:.28},{x:1.35,z:.85,r:.29,l:.28},{x:-1.35,z:-.8075,r:.335,l:.46},{x:-1.35,z:.8075,r:.335,l:.46}];
  function progression(st) { return st && st.phase==='service' && st.duree>0 ? clamp(st.t/st.duree) : -1; }
  function cycleRoues(st) {
    return st?.phase==='service'&&st.duree>0 ? clamp(st.t/Math.min(st.duree,7)) : -1;
  }
  function hauteurCric(st) {
    const u=cycleRoues(st);
    return .11*lisse(.27,.34,u)*(1-lisse(.69,.75,u));
  }
  function rouesDeposees(st,out,perdues) {
    const u=cycleRoues(st);
    for(let i=0;i<4;i++){
      const p=u-RETARD[i];
      out[i]=p<REPOSE&&(p>=DEPOSE||!!perdues?.[i]);
    }
    return out;
  }
  // options.extincteurs : les deux pompiers de la Route sans fin
  function creer(c,decor,options) {
    if(!c||!c.stands)return {actif:false,objets:[]};
    const postes=options?.extincteurs?POSTES:POSTES.filter(p=>p[0]!=='extincteur');
    const cote=c.stands.cote||1,box=centre(c),f=ancrage(c,box.s,box.d),mecs=postes.map(([role,coin,x,z],i)=>({
      role,coin,i,parc:ancrage(c,box.s+x,box.d+cote*z),pieces:null
    }));
    return {actif:true,c,stands:c.stands,cote,box,fBox:f,mecs,objets:[],points:Array.from({length:10},vec),angles:new Float32Array(8),
      squat:new Float32Array(8),appuis:new Float32Array(2),car:{},moyeux:Array.from({length:4},vec),
      arrivee:ancrage(c,box.s-.85,box.d+cote*1.53),lampes:null,
      // incendie au box : allumages prévus pour l'arrêt en cours, état, repère de calcul
      allumages:[{m:null,t:0,g:0,fait:true},{m:null,t:0,g:0,fait:true}],nAllumages:0,arretFeu:null,incendie:false,
      visible:false,ravitaille:false,q:new Float64Array(4),
      // repère du service pour l'assistant du pilote (mis à jour par cadrerCar) et options persistantes de
      // l'assemblage du pilote (dessinerFigure) : aucune allocation par image
      rep:{x:0,z:0,tx:1,tz:0,hy:0,hx:0,hz:0,pente:0,cote:cote||1},
      optsPilote:{rot:0,theta:0,phi:0,qx:0,qy:0,qz:0,brule:false,F:0,vx:0,vz:0,fumee:0},
      // pilote qui sort de sa voiture en feu : sa figure et son plan ; la voiture dont il est sorti (-1 : aucune) ;
      // retour de flamme à faire sauter par src/jeu.js (fait : déjà parti)
      pilote:creerPilote(),piloteDehors:-1,flash:{x:0,y:0,z:0,t:0,graine:0,rayon:0,fait:true}};
  }
  function pneuPorte(m,neuf,roue) {
    const liste=[],essieu=roue.x>0?'av':'ar', J=B.voiture?.JANTES_FORMES?.[essieu];
    function relever(shape,s,col,mat,cle) {
      const o=piece(shape,s,mat,col); liste.push(o); o.cle=cle; return o;
    }
    const enveloppe=relever('cylinder',[2*roue.r,roue.l,2*roue.r],gomme,7.25,'pneu');
    relever('cylinder',[.34,roue.l+.008,.34],laiton,0,'fut');
    if(J)relever('box',[1,1,1],laiton,0,'rayons');
    const flanc=relever('ring',[roue.r*1.72,.045,roue.r*1.72],ivoire,7,'bague');
    if(neuf){m.flanc=flanc;m.roue=enveloppe;}
    return {liste,essieu,neuf,type:null,niveau:-1};
  }
  function habiller(m,roue) {
    const parts=[],tissu=TENUES[m.i%TENUES.length],cuir=[.12,.115,.105];
    // Combinaison ignifugée et bottes en cuir grainé du catalogue FERRO (src/cockpit-matieres.js) ; 24 sans lui.
    const combi=B.cockpitMatieres?.tissu??24,bottes=B.cockpitMatieres?.cuirGraine??24;
    function p(shape,s,col,mat=24,detail=0) {
      const o=piece(shape,s,mat,col); o.detailStand=detail; parts.push(o); return o;
    }
    m.pieces=parts;
    // Le bassin, la cage thoracique et les membres ont des volumes indépendants ;
    // genoux et coudes conservent une silhouette continue dans la pose basse.
    m.bassin=p(formeBassin,[.25,.25,.365],tissu,combi);
    m.torse=p(formeTorse,[.275,.53,.45],tissu,combi);
    m.plastron=p('bevel',[.045,.22,.30],m.role==='chef'?orange:ivoire,24,1);
    m.ceinture=p('bevel',[.244,.066,.366],anthracite,7,1);
    m.casquette=p('sphere',[.27,.315,.27],m.role==='essence'?orange:m.role==='chef'?rouge:ivoire);
    m.visiere=p('bevel',[.13,.098,.25],[.055,.083,.09],0,1);
    m.lisere=p('bevel',[.035,.035,.23],orange,24,1);
    const F=B.voiture?.FORMES;
    if(F?.['pilote-casque']&&F['pilote-visiere']&&F['pilote-bande']){
      m.casques=[[m.casquette,F['pilote-casque']],[m.visiere,F['pilote-visiere']],[m.lisere,F['pilote-bande']]];
      // Les anneaux du joint ferment la coque uniquement au niveau détaillé.
      if(F['pilote-joint'])m.casques.push([p('bevel',[1,1,1],anthracite,7,1),F['pilote-joint']]);
      if(F['pilote-attaches'])m.casques.push([p('bevel',[1,1,1],[.46,.43,.39],0,1),F['pilote-attaches']]);
      for(const [o] of m.casques){o.alternative=o.shape;o.tailleSimple=o.s.slice();}
    }
    m.membres=[];
    for(const signe of [-1,1])m.membres.push({
      signe,cuisse:p(formeCuisse,[.186,.44,.173],tissu,combi),tibia:p(formeManche,[.142,.43,.139],tissu,combi),
      botte:p(formeBotte,[.265,.17,.138],cuir,bottes),bras:p(formeManche,[.135,.30,.143],tissu,combi),
      avantBras:p(formeManche,[.105,.27,.113],tissu,combi),gant:p(formeGant,[.093,.132,.093],B.main?.couleurGant || ivoire,B.cockpitMatieres?.tissu ?? 18,1)
    });
    m.nCorps=parts.length;   // pièces du corps, avant les outils
    if(m.role==='pistolet'){
      m.pistolet=p('bevel',[.25,.12,.118],anthracite,0); m.douille=p('cylinder',[.061,.12,.061],acier,0,1);
      m.poignee=p('bevel',[.076,.12,.07],orange,7,1);
    }else if(m.role==='pneu'){
      m.neuf=pneuPorte(m,true,roue); m.use=pneuPorte(m,false,roue);
    }else if(m.role==='cric'){
      m.patin=p('bevel',[.55,.09,.40],orange,0); m.manche=p('cylinder',[.048,1,.048],acier,0);
      m.galets=[p('sphere',[.115,.115,.095],gomme,7.25,1),p('sphere',[.115,.115,.095],gomme,7.25,1)];
    }else if(m.role==='essence'){
      m.buse=p('cylinder',[.11,.25,.11],acier,0); m.collier=p('bevel',[.15,.13,.18],orange,7);
      m.tuyau=Array.from({length:4},()=>p('cylinder',[.082,1,.082],anthracite,7));
      for(const o of [m.buse,m.collier,...m.tuyau])o.ravitaillement=true;
    }else if(m.role==='extincteur'){
      // bouteille de 9 kg, tête et poignée, flexible et lance ; le jet de poudre est à part (effet translucide)
      m.bouteille=p('cylinder',[.17,.5,.17],rougeExtincteur,16); m.tete=p('cylinder',[.075,.1,.075],anthracite,0,1);
      m.flexible=p('cylinder',[.028,1,.028],gomme,7.25,1); m.lance=p('cylinder',[.045,1,.045],anthracite,7);
      // jet en matériau fumée de FERRO, éclairé par le soleil : la poudre moutonne en sortant de la lance
      m.jet=Array.from({length:BOUFFEES_JET},()=>({shape:'sphere',p:vec(),s:[.2,.3,.2],r:vec(),fx:true,fxSmoke:true,lit:true,alpha:0,color:poudreJet.slice(),emissive:0}));
    }else if(m.role==='pilote'){
      // le pilote sorti de sa voiture, sans outil : couleurs propres, celles de la livrée de la voiture servie (vetirPilote)
      for(const o of parts){o.teinte=o.color===tissu?'combi':o===m.casquette?'casque':o===m.lisere||o===m.plastron?'couleur':null;o.color=o.color.slice();}
    }else{
      // Aluminium brossé (.375) pour la perche de la sucette du chef de stand.
      m.perche=p('cylinder',[.04,1,.04],acier,.375); m.disque=p('cylinder',[.45,.055,.45],rouge.slice(),16);
      m.barre=p('bevel',[.021,.045,.29],ivoire,16,1);
    }
    // incendie au box (mécaniciens en feu, plus bas) : ceux qui peuvent prendre feu, les pompiers qui les secourent
    m.vise=vec();
    if(m.role==='extincteur'||m.role==='essence'||m.role==='pistolet'&&m.coin>=2||m.role==='pilote')preparerFeu(m);
    if(m.role==='extincteur')m.secours={victime:null,t0:0,d0:0,n:0,P:new Float64Array(8),L:new Float64Array(4),longueur:0};
  }
  function rouesService(v) {
    return B.voiture?.ROUES || B.pneus?.ROUES || rouesDefaut;
  }
  function cadrerCar(eq,v,pose,t) {
    const c=eq.car,f=eq.fBox,e=v?.etat,st=e?.stands;
    eq.rouesService=rouesService(st?.phase==='service'?v:eq.derniereVoiture||v);
    let x=f.x,y=f.y,z=f.z,cap=f.cap,pitch=Math.atan(f.pente),roll=0;
    if(st?.phase==='service'){
      const poseValide=Number.isFinite(pose?.x),altitudeValide=poseValide&&Number.isFinite(pose.y);
      const ph=e._physx,levage=hauteurCric(st);
      if(!poseValide||!altitudeValide){
        // La géométrie des emplacements est fixe ; ce chemin sert aussi aux hôtes sans pose interpolée.
        if(eq.service!==st||eq.serviceS!==st.sService||eq.serviceD!==st.dService){
          eq.service=st;eq.serviceS=st.sService;eq.serviceD=st.dService;
          eq.arret=ancrage(eq.c,Number.isFinite(st.sService)?st.sService:eq.box.s,Number.isFinite(st.dService)?st.dService:eq.box.d);
        }
      }
      if(poseValide){
        x=pose.x;z=pose.z;cap=pose.cap;pitch=pose.tangage||0;roll=pose.roulis||0;
      }else{
        const a=eq.arret;
        x=ph?.x??a.x;z=ph?.z??a.z;
        cap=ph?.cap??(a.cap+(e.psi||0)+(e.beta||0));pitch=e.tangage||0;roll=e.roulis||0;
      }
      // La pose de rendu inclut déjà la levée. Borner seulement le déplacement de l'altitude de base.
      let cible=altitudeValide?pose.y-levage:Number.isFinite(ph?.y)?ph.y:Number.isFinite(e.y)?e.y:eq.arret.y;
      const u=progression(st);
      if(u>=0&&u<.16)cible=lerp(f.y,cible,lisse(0,.16,u));
      if(eq.altitudeService!==st||eq.voitureAltitude!==v||u<eq.progressionAltitude){
        eq.altitudeService=st;eq.voitureAltitude=v;
        eq.yService=f.y;eq.tAltitude=t;
      }
      const dt=Number.isFinite(t-eq.tAltitude)?Math.max(0,t-eq.tAltitude):0;
      const pas=Math.min(.05,1.5*dt);
      eq.yService+=Math.max(-pas,Math.min(pas,cible-eq.yService));
      eq.tAltitude=t;eq.progressionAltitude=u;
      y=eq.yService+levage;
    }else{
      eq.altitudeService=null;
      eq.voitureAltitude=null;
    }
    c.x=x;c.y=y;c.z=z;c.tx=Math.cos(cap);c.tz=Math.sin(cap);c.cp=Math.cos(pitch);c.sp=Math.sin(pitch);c.cr=Math.cos(roll);c.sr=Math.sin(roll);
    c.rebond=pose?.rebond||e?._physx?.offsets;
    if(st?.phase==='service') {
      if(eq.arretActif!==st){
        eq.rouesPerdues=0;
        for(let i=0;i<4;i++)if(v.degats?.roues?.[i])eq.rouesPerdues|=1<<i;
      }
      eq.derniereVoiture=v;eq.arretActif=st;eq.tempsRetour=0;eq.imageRetour=null;eq.voieLibre=false;
      Object.assign(eq.repereSortie||(eq.repereSortie={}),c);
    } else if(eq.repereSortie&&eq.derniereVoiture) {
      // Garder le repère du service, même si la voiture démarre ou si la caméra change.
      Object.assign(c,eq.repereSortie);
    }
    // Le repère du service pour l'assistant du pilote (figure.placerSol, figure.capRepere) : origine et axes de
    // la voiture, hauteur du plan du box. Mis à jour une fois par image, sans allocation.
    const rep=eq.rep;
    rep.x=c.x;rep.z=c.z;rep.tx=c.tx;rep.tz=c.tz;rep.hy=f.y;rep.hx=f.x;rep.hz=f.z;rep.pente=f.pente;rep.cote=eq.cote;
  }
  function viserMoteur(p,eq){
    const cible=B.feuMoteur?.foyers(eq.derniereVoiture)[0]||FOYER_DEFAUT;
    return surCar(p,eq.car,cible[0],cible[1],cible[2]);
  }
  function surCar(p,c,x,y,z) {
    const h=y*c.cr-z*c.sr,l=y*c.sr+z*c.cr,a=x*c.cp-h*c.sp;
    return xyz(p,c.x+c.tx*a-c.tz*l,c.y+x*c.sp+h*c.cp,c.z+c.tz*a+c.tx*l);
  }
  function rouesMobiles(jeu,type,detail,w) {
    const niveau=detail?1:3;
    if(jeu.type===type&&jeu.niveau===niveau&&jeu.roueService===w)return;
    const source=(B.voiture?.ROUES||B.pneus?.ROUES||rouesDefaut)[w.x>0?0:2],rayon=w.r/source.r,largeur=w.l/source.l;
    const roues=B.voiture?.ROUES_FORMES?.[jeu.essieu],jantes=B.voiture?.JANTES_FORMES?.[jeu.essieu];
    const couleur=B.pneus?.lire(type).cercle||ivoire;
    for(const o of jeu.liste){
      const f=o.cle==='pneu'?roues?.[type]?.[niveau]:jantes?.[o.cle]?.[niveau];
      if(f){
        o.shape=f.nom;xyz(o.s,f.taille[0]*rayon,f.taille[1]*largeur,f.taille[2]*rayon);
        o.centre=o.centre||vec();xyz(o.centre,f.centre[0]*rayon,f.centre[1]*largeur,f.centre[2]*rayon);
      }else if(o.cle==='pneu')xyz(o.s,2*w.r,w.l,2*w.r);
      else if(o.cle==='fut')xyz(o.s,.34*rayon,w.l+.008,.34*rayon);
      else if(o.cle==='bague')xyz(o.s,1.72*w.r,.045,1.72*w.r);
      if(o.cle==='bague')o.color=couleur;
    }
    jeu.type=type;jeu.niveau=niveau;jeu.roueService=w;
  }
  function poserPneu(jeu,p,c,type,detail,out,w) {
    rouesMobiles(jeu,type,detail,w);
    for(const o of jeu.liste){
      if(!detail&&(o.cle==='bague'||o.cle==='rayons'))continue;
      // Axe Y des roues enregistrées orienté sur l'essieu ; le centre de normalisation
      // de chaque sous-pièce accompagne la roue et non la main du porteur.
      const k=o.centre,dx=k?k[0]:0,dy=k?k[1]:0,dz=k?k[2]:0;
      xyz(o.p,p[0]+c.tx*dx-c.tz*dy,p[1]-dz,p[2]+c.tz*dx+c.tx*dy);
      xyz(o.r,PI/2,-Math.atan2(c.tz,c.tx),0);emettre(out,o);
    }
  }
  // Résolution de deux segments sur un plan déterminé par le pôle du coude/genou.
  function articulation(joint,a,b,px,py,pz,L1,L2) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],dist=Math.hypot(dx,dy,dz)||.001;
    const ux=dx/dist,uy=dy/dist,uz=dz/dist,k=px*ux+py*uy+pz*uz;
    let vx=px-ux*k,vy=py-uy*k,vz=pz-uz*k;
    const len=Math.hypot(vx,vy,vz)||1;vx/=len;vy/=len;vz/=len;
    const d=Math.min(L1+L2,Math.max(Math.abs(L1-L2)+.0001,dist));
    const tang=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-tang*tang));
    xyz(joint,a[0]+ux*tang+vx*h,a[1]+uy*tang+vy*h,a[2]+uz*tang+vz*h);
  }
  function corps(p,m,a,y,z) {
    return xyz(p,m.x+m.fx*a-m.fz*z,m.y+y,m.z+m.fz*a+m.fx*z);
  }
  function orienter(o,p,m) { copie(o.p,p);xyz(o.r,0,-Math.atan2(m.fz,m.fx),0); }
  function placerCorps(o,m,a,y,z) { corps(o.p,m,a,y,z);o.r[1]=-Math.atan2(m.fz,m.fx); }
  function parcours(m,eq,u) {
    const c=eq.car,roue=(eq.rouesService||rouesDefaut)[m.coin],side=Math.sign(roue.z),bout=Math.sign(roue.x);
    const ax=(m.parc.x-c.x)*c.tx+(m.parc.z-c.z)*c.tz,az=-(m.parc.x-c.x)*c.tz+(m.parc.z-c.z)*c.tx;
    const cric=m.role==='cric',carburant=m.role==='essence',chef=m.role==='chef',porteur=m.role==='pneu';
    const pompier=m.role==='extincteur';
    // le pompier se poste à un mètre du flanc, à hauteur du moteur
    const bx=cric?bout*3.25:chef?2.45:carburant?-.64:pompier?-.95:roue.x+bout*(porteur?1.12:-.36);
    const bz=cric?.05:chef?eq.cote*2.65:carburant?1.19:pompier?roue.z+side*.95:roue.z+side*(porteur?1.32:.79);
    const retard=carburant||chef||cric||pompier?0:RETARD[m.coin];
    const accourir=pompier?(side*eq.cote<0?ACCOURIR_LOIN:ACCOURIR)/Math.max(1,eq.duree||10):.276;
    const arrive=lisse(.005+retard,accourir+retard,u);
    // Avant le vert, chacun recule du côté où il travaille. Seuls les crics doivent
    // quitter l'axe de la voiture. La traversée vers l'atelier a lieu après son départ.
    const repli=lisse(.76,.97,u);
    const abriZ=cric?eq.cote*2.35:bz+(chef?0:(carburant?1:side)*.58);
    const retour=u<0?0:eq.retour||0;
    const av=arrive*(1-retour);
    // Un couloir devant le nez ou derrière la boîte de vitesses dessert le côté opposé.
    // Les intervenants proches du garage ont leur propre trajet direct. Longueurs réelles
    // de chaque tronçon pour piloter la foulée, y compris au retour.
    const contour=carburant ? eq.cote<0 : !chef&&!cric&&side*eq.cote<0;
    const couloir=carburant?-3.3:bout*(porteur?3.58:3.06),lx=contour?couloir:bx,lz=contour?bz:az;
    const d1=Math.hypot(lx-ax,lz-az),d2=Math.hypot(bx-lx,bz-lz);
    // Sur le côté opposé, garder l'abscisse extrême pendant toute la traversée.
    const d0=contour?Math.abs(couloir-ax):0;
    const etape1=contour?Math.abs(bz-az):d1,total=Math.max(.001,d0+etape1+d2),distance=av*total;
    let x,z,dx,dz;
    if(contour&&distance<d0){dx=Math.sign(couloir-ax);dz=0;x=ax+dx*distance;z=az;}
    else if(distance<d0+etape1){
      const vx=contour?0:lx-ax,vz=contour?bz-az:lz-az,part=(distance-d0)/Math.max(.001,etape1);
      x=(contour?couloir:ax)+vx*part;z=az+vz*part;dx=vx;dz=vz;
    }else{
      const k=clamp((distance-d0-etape1)/Math.max(.001,d2));
      x=lerp(lx,bx,k);z=lerp(lz,bz,k);dx=bx-lx;dz=bz-lz;
    }
    if(m.role==='pistolet'){
      // Le porteur sort la roue dans l’axe du moyeu. Le desserreur lui cède
      // cet espace avec ses pieds comme avec la douille, puis revient au serrage.
      const echange=lisse(DEPOSE-.055,DEPOSE,u-retard)*(1-lisse(REPOSE,REPOSE+.055,u-retard));
      z+=side*.68*echange;
    }
    if(repli>0) {
      // Le chemin de retour part de l'abri. Les postes de l'autre côté gardent
      // leur déport latéral jusqu'au couloir de contournement.
      const poids=repli*(contour?lisse(d0,d0+etape1,distance):av);
      z+=(abriZ-bz)*poids;
    }
    const depart=(arrive>0&&arrive<1)||(retour>0&&retour<1);
    m.marche=depart?Math.min(lisse(0,.12,av),1-lisse(.88,1,av)):0;
    m.distance=(retour>0?(2-av)*total:distance)+repli*Math.abs(abriZ-bz);
    if(repli>0&&repli<1)m.marche=Math.sin(PI*repli);
    // Regarder l'écrou, la vanne ou le pilote au poste ; pendant la marche, tourner vers le trajet.
    const cibleX=chef?-1:cric?-bout:carburant?.16:pompier?0:roue.x-bx,cibleZ=chef?-.45*eq.cote:cric?0:carburant?-1:pompier?-side:roue.z-bz;
    const f=eq.fBox,delta=retour>0?-1:1,capTravail=Math.atan2(cibleZ,cibleX),capPas=Math.atan2(dz*delta,dx*delta);
    m.veille=1-lisse(0,.15,av);
    const versTravail=lisse(.80,1,av),regardEntree=-2.68+m.i*.035;
    const accueil=eq.entree?regardEntree:m.role==='chef'?-2.65:m.role==='essence'?-.62:-1.6+Math.sin(m.i*2.7)*1.02;
    const direction=virer(virer(accueil*eq.cote,capPas,lisse(0,.18,av)),capTravail,versTravail);
    const cs=Math.cos(direction),sn=Math.sin(direction);
    m.fx=c.tx*cs-c.tz*sn; m.fz=c.tz*cs+c.tx*sn;
    m.x=c.x+c.tx*x-c.tz*z; m.z=c.z+c.tz*x+c.tx*z;
    const pente=(m.x-f.x)*f.tx+(m.z-f.z)*f.tz;
    m.y=lerp(m.parc.y,f.y+f.pente*pente,av);
    if(pompier)return .28*av;   // légèrement fléchi, la lance pointée
    return lisse(.245+retard,.365+retard,u)*(1-lisse(.69+retard,.81+retard,u));
  }
  function mecanicien(eq,m,t,pli,detail,main) {
    const pt=eq.points,A=eq.angles,Q=eq.squat,appuis=eq.appuis,clips=B.mouvementsStand;
    // Dans le garage un servant bas inspecte sa roue, un autre vérifie le pistolet.
    // À l'annonce d'une voiture ils se redressent sans avancer sur la voie.
    const veilleBasse=(m.i===2?.62:m.i===6?.45:0)*m.veille*(eq.entree?.34:1);
    const posture=Math.max(pli,veilleBasse);
    // m.foulee, m.ampli : la course d'un mécanicien en feu (foulée plus longue, gestes amples)
    const foulee=m.foulee||1,phase=clips?m.distance*clips.periodeMarche/(clips.longueurFoulee*foulee)+m.i*.062:m.distance*.73/foulee+m.i*.062;
    if(clips){
      clips.lireMarche(phase,A);clips.lireAppuis(phase,appuis);clips.lireAccroupissement(posture,Q);
    }else{
      for(let j=0;j<2;j++){const v=Math.sin(phase*TAU+j*PI);A[j*2]=v*.43;A[j*2+1]=Math.max(0,-v)*.64;
        A[4+j*2]=-v*.30;A[5+j*2]=.34;appuis[j]=v<0?1:0;Q[j*2]=pli*.84;Q[j*2+1]=pli*1.52;}
    }
    if(m.ampli)for(let k=0;k<4;k++)A[k]*=m.ampli;
    const roue=m.role==='pneu'||m.role==='pistolet',tablier=m.role==='essence';
    const besoin=roue||m.role==='pilote'?1:m.role==='cric'?.59:tablier?.45:.06;
    const flex=posture*besoin,taille=1+Math.sin(m.i*11.44)*.03,rythme=Math.sin(t*1.5+m.i*1.9);
    const genouMoyen=(Math.abs(Q[1])+Math.abs(Q[3]))*.5,hancheMoyenne=(Math.abs(Q[0])+Math.abs(Q[2]))*.5;
    const hautHanche=taille*(.92-flex*(.18+.63*(1-Math.cos(genouMoyen*.5))))-m.marche*.025;
    const penche=.055+flex*(.12+.14*Math.sin(hancheMoyenne))+(m.penche||0);
    placerCorps(m.bassin,m,-.085*flex,hautHanche,0);
    placerCorps(m.torse,m,penche*.48,hautHanche+.245*taille-flex*.055,0);
    // La coque se penche dans le plan sagittal, même si le mécanicien travaille face à la caméra.
    const p0=pt[0],p1=pt[1];
    // Orienter le thorax avec la largeur suivant les épaules (rotation de Rodrigues locale Y puis cap).
    const lean=Math.atan2(penche+.085*flex,.525*taille-flex*.11),yaw=m.torse.r[1];
    const sp=Math.sin(lean),cp=Math.cos(lean),sy=Math.sin(yaw),cy=Math.cos(yaw);
    xyz(m.torse.r,Math.atan2(-sy*sp,cy),Math.asin(Math.max(-1,Math.min(1,sy*cp))),Math.atan2(-sp,cy*cp));
    if(detail){
      placerCorps(m.plastron,m,penche*.54+.122,hautHanche+.32*taille-flex*.06,0);
      copie(m.plastron.r,m.torse.r);placerCorps(m.ceinture,m,-.025*flex,hautHanche+.055,0);
    }
    const tete=hautHanche+.66*taille-flex*.128+.007*rythme;
    if(m.casques&&detail){
      const regard=m.veille*(.14*Math.sin(t*.61+m.i*2.2)+.18*Math.sin(t*.31+m.i));
      const cg=Math.cos(regard),sg=Math.sin(regard),fx=m.fx*cg-m.fz*sg,fz=m.fz*cg+m.fx*sg;
      const bx=m.x+m.fx*(penche+.035),bz=m.z+m.fz*(penche+.035);
      for(const [o,forme] of m.casques){
        o.shape=forme.nom;copie(o.s,forme.taille);
        const x=forme.centre[0]-.018,z=forme.centre[2];
        xyz(o.p,bx+fx*x-fz*z,m.y+tete+forme.centre[1]-.914,bz+fz*x+fx*z);
        o.r[1]=-Math.atan2(fz,fx);
      }
    }else{
      if(m.casques){m.casquette.shape=m.casquette.alternative;copie(m.casquette.s,m.casquette.tailleSimple);}
      placerCorps(m.casquette,m,penche+.035,tete,0);
      if(detail){placerCorps(m.visiere,m,penche+.130,tete+.014,0);placerCorps(m.lisere,m,penche+.190,tete+.066,0);}
    }
    for(let j=0;j<2;j++){
      const l=m.membres[j],s=l.signe,mv=m.marche,hanche=A[2*j],genou=A[2*j+1];
      // Hanche et flexion du genou donnent la position du pied de la capture. L'appui
      // mesuré le maintient au sol ; les mêmes chaussures terminent sur place au poste.
      const avance=(.43*Math.sin(hanche)+.42*Math.sin(hanche-genou))*mv;
      const souleve=(1-appuis[j])*(.055+.080*Math.max(0,Math.sin(genou)))*mv;
      const repos=s*(.038+flex*.075);
      corps(p0,m,-.085*flex,hautHanche,.115*s);
      corps(p1,m,repos+avance,.12+souleve,s*(.142+flex*.078));
      const pole=.72+Math.max(0,Q[2*j])*flex;
      articulation(pt[2],p0,p1,m.fx*pole-m.fz*s*.12,-.12,m.fz*pole+m.fx*s*.12,.43*taille,.44*taille);
      segment(l.cuisse,pt[2],p0);segment(l.tibia,p1,pt[2]);
      placerCorps(l.botte,m,repos+avance+.052,.086+souleve,s*(.142+flex*.078));
      corps(p0,m,penche,hautHanche+.46*taille-flex*.10,s*.182);
      const bras=A[4+2*j],coude=A[5+2*j],bal=(.29*Math.sin(bras)+.26*Math.sin(bras+coude))*mv;
      const service=!!main,portage=m.role==='pneu'||m.role==='essence';
      corps(p1,m,(portage?.29:.12)+bal,hautHanche+(portage?.03:-.16)+.035*rythme,s*(portage?.22:.24));
      if(service){
        const ecarte=m.role==='pneu'?.19:m.role==='chef'?.06:.083;
        const prise=pt[3];
        xyz(prise,main[0]-m.fz*s*ecarte,main[1]+(s<0?.035:-.035),main[2]+m.fx*s*ecarte);
        melanger(p1,p1,prise,portage||m.role==='chef'?1:Math.max(.20,pli));
      }
      // mains imposées (repère du corps : avant, hauteur sur la hanche, écart) : le mécanicien en feu ; coudes en dehors
      // m.mainsPoids (pilote sorti de sa voiture) : de la pose libre (0) à la pose imposée (1), main et pôle du coude
      const haut=m.mainsHaut,poids=haut?m.mainsPoids??1:0;
      if(poids>=1){
        corps(p1,m,haut[3*j],hautHanche+haut[3*j+1],s*haut[3*j+2]);
        articulation(pt[2],p0,p1,-m.fx*.3-m.fz*s,.25,-m.fz*.3+m.fx*s,.305*taille,.285*taille);
      }else if(poids>0){
        const hx=p1[0],hy=p1[1],hz=p1[2];
        corps(p1,m,haut[3*j],hautHanche+haut[3*j+1],s*haut[3*j+2]);
        // la main passe devant la poitrine, jamais par l'épaule (le coude ne se retourne pas)
        const bosse=.22*Math.sin(PI*poids)*clamp((p1[1]-hy)/.5);
        xyz(p1,lerp(hx,p1[0],poids)+m.fx*bosse,lerp(hy,p1[1],poids),lerp(hz,p1[2],poids)+m.fz*bosse);
        articulation(pt[2],p0,p1,lerp(-m.fx*.52-m.fz*s,-m.fx*.3-m.fz*s,poids),lerp(-.65,.25,poids),
          lerp(-m.fz*.52+m.fx*s,-m.fz*.3+m.fx*s,poids),.305*taille,.285*taille);
      }else articulation(pt[2],p0,p1,-m.fx*.52-m.fz*s,-.65,-m.fz*.52+m.fx*s,.305*taille,.285*taille);
      segment(l.bras,pt[2],p0);segment(l.avantBras,p1,pt[2]);
      if(detail){orienter(l.gant,p1,m);l.gant.r[0]=.27;}
    }
  }
  function outils(eq,m,st,u,t,pli,detail,out,typeAvant,typeApres) {
    const c=eq.car,pt=eq.points,w=(eq.rouesService||rouesDefaut)[m.coin],side=Math.sign(w.z),bout=Math.sign(w.x);
    const hub=eq.moyeux[m.coin],main=pt[9],a=pt[4],b=pt[5],d=pt[6],e=pt[7];
    const v=u-RETARD[m.coin],sortie=st?.phase==='sortie';
    if(m.role==='pistolet'){
      corps(main,m,.34,.92,0);
      // L'outil à choc est posé sur l'écrou pendant les deux serrages. Pas d'étincelles de meuleuse.
      xyz(a,hub[0]-c.tz*side*(w.l*.5+.225),hub[1]-.023,hub[2]+c.tx*side*(w.l*.5+.225));
      const choc=((v>.30&&v<DEPOSE)||(v>REPOSE&&v<.71))?Math.sin(83*t+m.i)*.004:0;
      // Pendant l'échange, le pistolet et sa douille sortent du passage du pneu.
      const ecrou=1-lisse(DEPOSE-.045,DEPOSE,v)+lisse(REPOSE,REPOSE+.055,v);
      const appui=pli*ecrou;
      a[1]+=choc; melanger(main,main,a,appui);
      const cap=virer(Math.atan2(m.fz,m.fx),Math.atan2(-c.tx*side,c.tz*side),appui);
      const fx=Math.cos(cap),fz=Math.sin(cap);
      copie(m.pistolet.p,main);xyz(m.pistolet.r,0,-cap,0);
      if(detail){
        xyz(a,main[0]+fx*.09,main[1]+.023,main[2]+fz*.09);
        xyz(b,a[0]+fx*.135,a[1],a[2]+fz*.135);segment(m.douille,a,b);
        xyz(m.poignee.p,main[0]-m.fx*.045,main[1]-.085,main[2]-m.fz*.045);m.poignee.r[1]=m.pistolet.r[1];
      }
    }else if(m.role==='pneu'){
      const deployee=st?.phase==='service',apres=deployee&&v>=REPOSE;
      corps(a,m,.67,.70-pli*.27,0); // l'enveloppe sur l'avant du corps
      // Sortir d'abord le pneu suivant l'axe du moyeu. Le neuf attend devant
      // l'essieu, l'ancien se range derrière : leurs enveloppes ne se croisent pas.
      xyz(d,hub[0]-c.tz*side*.73,hub[1],hub[2]+c.tx*side*.73);
      const avance=bout*(2*w.r+.25),lateral=side*.51;
      xyz(e,hub[0]+c.tx*avance-c.tz*lateral,hub[1]+.06,hub[2]+c.tz*avance+c.tx*lateral);
      melanger(b,a,e,deployee?lisse(.20,.30,v):0);
      if(deployee)melanger(b,b,d,lisse(.49,.555,v));
      if(deployee)melanger(b,b,hub,lisse(.555,REPOSE,v));
      melanger(e,hub,d,lisse(DEPOSE,.445,v));
      xyz(d,d[0]-c.tx*bout*(2*w.r+.15),m.y+w.r,d[2]-c.tz*bout*(2*w.r+.15));
      melanger(e,e,d,lisse(.445,.49,v));
      melanger(e,e,a,lisse(REPOSE+.015,.76,v));
      if(!apres&&!sortie)poserPneu(m.neuf,b,c,typeApres,detail,out,w);
      if(!m.perdue&&(deployee&&v>=DEPOSE||sortie))poserPneu(m.use,sortie?a:e,c,typeAvant,detail,out,w);
      const tientAncien=!m.perdue&&deployee&&v>=DEPOSE&&(v<.485||apres);
      copie(main,sortie?a:tientAncien?e:b);
      main[1]+=.14;
    }else if(m.role==='cric'){
      const levage=lisse(.27,.34,u)*(1-lisse(.69,.75,u));
      corps(a,m,.60,.075,0);surCar(b,c,bout*(bout>0?2.45:2.37),.075,0);
      melanger(a,a,b,pli);orienter(m.patin,a,m);
      corps(main,m,.22,1.02-pli*.16-levage*.26,0);
      segment(m.manche,a,main);
      if(detail)for(let k=0;k<2;k++){
        const s=(k-.5)*.32;xyz(m.galets[k].p,a[0]-m.fx*.11-m.fz*s,a[1]-.012,a[2]-m.fz*.11+m.fx*s);
      }
    }else if(m.role==='essence'){
      if(!m.ravitaille)return null;
      const debut=B.course?.STANDS?.branchement??.27,fin=B.course?.STANDS?.debranchement??.72;
      const branche=lisse(.16,debut,u)*(1-lisse(fin,.80,u));
      corps(main,m,.29,1.02,0);surCar(a,c,-.63,.66,.54);melanger(main,main,a,branche);
      xyz(a,main[0]+m.fx*.13,main[1],main[2]+m.fz*.13);
      xyz(b,main[0]-m.fx*.14,main[1]+.045,main[2]-m.fz*.14);segment(m.buse,a,b);
      orienter(m.collier,b,m);
      const source=eq.arrivee;xyz(a,source.x,source.y+3.89,source.z);
      // Alimentation suspendue : extrémité fixe sur l'enrouleur et courbe libre sur le dernier mètre.
      for(let j=0;j<4;j++){
        const k=(j+1)/4;
        xyz(d,lerp(source.x,b[0],k),lerp(source.y+3.89,b[1],k)-Math.sin(k*PI)*.57,lerp(source.z,b[2],k));
        segment(m.tuyau[j],a,d);copie(a,d);
      }
    }else if(m.role==='extincteur'){
      // poignée et tête devant le ventre, bouteille pendue dessous ; lance vers le moteur quand le jet part
      corps(main,m,.36,.98-pli*.12,0);
      xyz(a,main[0],main[1]-.29,main[2]);copie(m.bouteille.p,a);xyz(m.bouteille.r,0,0,0);
      xyz(m.tete.p,main[0],main[1]-.02,main[2]);
      // le moteur, ou le camarade en feu qu'il arrose (m.cibleJet, poseSecours)
      if(m.cibleJet)copie(d,m.cibleJet);else viserMoteur(d,eq);
      const jet=m.cibleJet?m.marche<.05:eq.feu&&st?.phase==='service'&&st.poudre>0&&m.marche<.05;
      let dx=d[0]-main[0],dy=d[1]-main[1],dz=d[2]-main[2];
      const L=Math.max(.001,Math.hypot(dx,dy,dz));dx/=L;dy/=L;dz/=L;
      // au repos la lance pend le long de la bouteille ; au jet, elle part de la poignée vers le moteur
      if(jet)xyz(b,main[0]+dx*.42,main[1]+dy*.42+.02,main[2]+dz*.42);
      else xyz(b,main[0]+m.fx*.10,main[1]-.40,main[2]+m.fz*.10);
      segment(m.lance,main,b);
      if(detail){xyz(e,main[0]+m.fx*.05,main[1]-.06,main[2]+m.fz*.05);segment(m.flexible,e,main);}
      if(jet){
        // une gerbe, pas un tuyau (relecture des images du 28/11 : trois bouffées alignées et étirées se lisaient comme
        // un tuyau d'arrosage) : six bouffées courtes filent de la lance au moteur en s'élargissant, chacune écartée
        // d'un côté qui change à chaque passage ; avance et écart sont fonction du seul temps
        const reste=Math.max(.3,L-.42),h=Math.hypot(dx,dz)||1,rx=Math.atan2(h,dy),ry=Math.atan2(dx,dz);
        for(let k=0;k<BOUFFEES_JET;k++){
          const o=m.jet[k],u=t*2.6+k/BOUFFEES_JET+m.i*.37,q=u-Math.floor(u),tour=Math.floor(u);
          const ec=.04+.3*q,ca=ec*Math.sin(k*2.3+tour*1.7+m.i),va=ec*.6*Math.cos(k*1.9+tour*2.1);
          xyz(o.p,b[0]+dx*reste*q-dz/h*ca,b[1]+dy*reste*q+va,b[2]+dz*reste*q+dx/h*ca);
          xyz(o.r,rx,ry,0);
          o.s[0]=o.s[2]=.07+.3*q;o.s[1]=o.s[0]*1.35;
          o.alpha=.8*Math.min(1,q*6)*(1-.55*q);
          emettre(out,o);
        }
      }
    }else{
      const lever=sortie?1:0;
      corps(main,m,.24,1.14+lever*.32,0);corps(a,m,lerp(.75,.38,lever),lerp(1.34,2.38,lever),0);
      segment(m.perche,main,a);copie(m.disque.p,a);xyz(m.disque.r,PI/2,Math.atan2(c.tx,c.tz),0);
      m.disque.color=sortie?vert:st?.phase==='service'?rouge:ambre;
      m.disque.emissive=sortie||st?.phase==='service'?1.5:.36;
      if(detail){
        xyz(m.barre.p,a[0]-c.tx*.035,a[1],a[2]-c.tz*.035);xyz(m.barre.r,0,-Math.atan2(c.tz,c.tx),0);
        // Une barre horizontale pour l'arrêt, verticale pour la libération, également lisible sans couleur.
        if(sortie){m.barre.s[1]=.29;m.barre.s[2]=.045;}else{m.barre.s[1]=.045;m.barre.s[2]=.29;}
      }
    }
    return main;
  }
  // ------------------------------------------------------------------ mécaniciens en feu
  // David, 29/11 : « parfois même le pompier prend feu et part en panique en flammes, puis tombe et meurt, lui ou
  // d'autres membres de l'équipe ». Une voiture arrive en feu au box (src/feu-moteur.js) : pendant que la poudre
  // l'étouffe, un pompier, le ravitailleur ou le serveur de pistolet d'une roue arrière, du côté du garage, peut prendre
  // feu, parfois un second. Il recule, s'embrase, fuit vers le fond du garage les bras au-dessus de la tête, tourne,
  // tombe face au sol, se tord, ne bouge plus. Ses voisins reculent ; la voiture éteinte, un pompier resté debout court
  // l'arroser de poudre. Le feu du corps s'éteint (poudre, sinon seul), la fumée monte, la combinaison est noircie. Le
  // corps reste tant que la caméra est près du box ; quand elle s'en éloigne, il est évacué et l'équipe est de nouveau
  // complète. Tout est fonction du temps de l'image depuis l'allumage (mêmes flammes à 30 ou 144 images par seconde) ;
  // rien n'est alloué après l'habillage des mécaniciens.
  const INCENDIE = Object.freeze({
    seuil: .15,                  // feu à l'arrêt sous lequel personne ne prend feu
    chance: .3, chanceFeu: .5,   // chance d'une victime : .3 + .5 × feu à l'arrêt
    second: .45,                 // chance d'une seconde victime : .45 × feu à l'arrêt
    recul: .35,                  // s : il recule, le feu le prend
    vitesse: 3.6,                // m/s en moyenne pendant la fuite
    chute: .6, agonie: 1.8,      // s : la chute, puis au sol avant l'immobilité
    seul: 7, finSeul: 4,         // sans poudre, le feu du corps baisse 7 s après la chute, en 4 s
    poudre: 1.4,                 // s de poudre pour éteindre un corps
    noircir: 5,                  // s de feu pour noircir la combinaison
    fumee: 14,                   // s de fumée après la dernière flamme
    reaction: .6,                // s avant que le pompier lâche tout pour un camarade en feu
    secours: 4.2, retour: 1.6,   // m/s : le pompier qui accourt, puis qui rentre au garage
    veille: 4,                   // s près du corps éteint
    loin: 150                    // m : caméra au-delà, le corps est évacué
  });
  const POINTS_FUITE = 40, LANGUES_CORPS = 8, BRAISES_CORPS = 4, FUMEES_CORPS = 8;
  const charbon = [.045,.038,.033], fumeeNoire = [.07,.062,.056], fumeeGrise = [.5,.49,.47];
  // Repère du box : x le long de la voie, w vers le fond du garage. Obstacles de la fuite (x, w, rayon) : colonne du
  // flexible et mât des feux ; l'atelier s'arrête à 7 m de part et d'autre, les servantes à w = 7,2.
  const OBSTACLES_FUITE = [[-.85,4.0,.6],[3.35,2.42,.55]], FUITE_X = 6.3, FUITE_W = 6.9;
  // Corps couché : du bout du chemin aux mains, glissade comprise, 2,3 m dans le sens de la chute, 40 cm de part et
  // d'autre ; il reste dans l'atelier, devant les servantes (w = 7,2) et à l'écart des obstacles (relecture des
  // images du 29/11 : un corps traversait une servante)
  const CORPS_L = 2.3, CORPS_LARGE = .4, CORPS_X = 6.6, CORPS_W = [2.8,7.0];
  function corpsDedans(x,w,dx,dw) {
    for(let i=0;i<5;i++)for(let j=-1;j<=1;j++){
      const s=CORPS_L*i/4,px=x+dx*s-dw*CORPS_LARGE*j,pw=w+dw*s+dx*CORPS_LARGE*j;
      if(Math.abs(px)>CORPS_X||pw<CORPS_W[0]||pw>CORPS_W[1])return false;
      for(const ob of OBSTACLES_FUITE)if(Math.hypot(px-ob[0],pw-ob[1])<ob[2])return false;
    }
    return true;
  }
  // Langues du corps : torse (deux), bassin, cuisses, avant-bras, tête ; longueur et largeur de chacune
  // (relecture des images du 29/11 : à la taille d'une flamme de moteur, le corps semblait à peine roussi)
  const LANGUES_L = [1.25,.95,.75,.6,.6,.55,.55,.85], LANGUES_D = [.44,.36,.3,.22,.22,.2,.2,.3];
  function siege(m,i) { return i<2?m.torse:i===2?m.bassin:i<5?m.membres[i-3].cuisse:i<7?m.membres[i-5].avantBras:m.casquette; }
  // Hasard sans état : g, graine de l'arrêt ; k, numéro du tirage
  function alea(g,k) {
    let x=(g^Math.imul(k+1,0x9E3779B1))>>>0;
    x=Math.imul(x^(x>>>16),0x85EBCA6B); x=Math.imul(x^(x>>>13),0xC2B2AE35);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  // Prépare un mécanicien qui peut prendre feu : couleurs propres (les tenues sont partagées), langues, braises,
  // fumée, lampe, chemin de fuite.
  function preparerFeu(m) {
    for(let i=0;i<m.nCorps;i++){const o=m.pieces[i];o.couleur0=o.color;o.couleurFeu=o.color.slice();}
    const langues=[],braises=[],fumees=[];
    for(let i=0;i<2*LANGUES_CORPS;i++)langues.push({shape:'sphere',p:vec(),s:[1,1,1],r:vec(),fx:true,fxFire:true,alpha:0,color:[1,.08,.01],emissive:0});
    for(let i=0;i<BRAISES_CORPS;i++)braises.push({shape:'octa',p:vec(),s:[.02,.1,.02],r:vec(),fx:true,fxSpark:true,alpha:0,color:[1,.3,.03],emissive:0});
    for(let i=0;i<FUMEES_CORPS;i++)fumees.push({shape:'sphere',p:vec(),s:[.3,.3,.3],r:vec(),fx:true,fxSmoke:true,lit:true,alpha:0,color:fumeeNoire.slice(),emissive:0});
    m.brule={actif:false,t0:0,g:0,sens:1,tPoudre:Infinity,finFlammes:Infinity,secouru:null,F:0,theta:0,vx:0,vz:0,
      departX:0,departZ:0,lacheX:0,lacheY:0,lacheZ:0,lacheCap:0,cap0:0,mains:new Float64Array(6),
      points:new Float64Array(8),chemin:new Float64Array(2*POINTS_FUITE),cumul:new Float64Array(POINTS_FUITE),longueur:0,duree:0,
      langues,braises,fumees,lampe:{p:vec(),color:[1,.36,.08],power:0,range:7}};
  }
  // Qui peut prendre feu, du côté du garage seulement (la fuite y trouve de la place) : pompier 3, ravitailleur 2
  // (s'il ravitaille), serveur de pistolet d'une roue arrière 1.
  function poidsVictime(eq,m) {
    if(!m.brule||m.brule.actif)return 0;
    const z=m.role==='essence'?1:Math.sign((eq.rouesService||rouesDefaut)[m.coin].z);
    if(z*eq.cote<=0)return 0;
    return m.role==='extincteur'?3:m.role==='essence'?(eq.ravitaille?2:0):m.role==='pistolet'&&m.coin>=2?1:0;
  }
  function choisirVictime(eq,u,sauf) {
    let total=0;
    for(const m of eq.mecs)if(m!==sauf)total+=poidsVictime(eq,m);
    if(!(total>0))return null;
    let x=u*total;
    for(const m of eq.mecs){if(m===sauf)continue;const w=poidsVictime(eq,m);if(w>0&&(x-=w)<0)return m;}
    return null;
  }
  // Une fois par arrêt d'une voiture en feu : qui prendra feu, et quand (st.t, secondes depuis l'arrêt). La poudre part
  // à `arrivee` et étouffe le feu en `eteindre` × feu (src/feu-moteur.js) : l'allumage tombe pendant ce temps-là.
  function prevoirIncendie(eq,v,st) {
    const A=eq.allumages;eq.nAllumages=0;
    const feu=Math.min(1,st?.feuAvant||0),PF=B.feuMoteur?.PARAMS;
    if(!(feu>=INCENDIE.seuil))return 0;
    const g=(Math.round((st.sService||0)*977)^Math.imul((v?.id|0)+1,0x27D4EB2D)^Math.round(feu*65521))>>>0;
    if(alea(g,0)>=INCENDIE.chance+INCENDIE.chanceFeu*feu)return 0;
    let m=choisirVictime(eq,alea(g,1),null);
    if(!m)return 0;
    const debut=(PF?.arrivee??1.2)+(.15+.6*alea(g,2))*(PF?.eteindre??2.2)*feu;
    A[0].m=m;A[0].t=debut;A[0].g=g;A[0].fait=false;eq.nAllumages=1;
    if(alea(g,3)<INCENDIE.second*feu&&(m=choisirVictime(eq,alea(g,4),m))){
      A[1].m=m;A[1].t=debut+.45+.6*alea(g,5);A[1].g=(g^0x5BD1E995)>>>0;A[1].fait=false;eq.nAllumages=2;
    }
    return eq.nAllumages;
  }
  // repère du box ↔ monde
  function versBox(eq,x,z,q) {
    const f=eq.fBox,dx=x-f.x,dz=z-f.z;
    q[0]=dx*f.tx+dz*f.tz;q[1]=eq.cote*(dz*f.tx-dx*f.tz);return q;
  }
  function placerBox(eq,m,bx,bw) {
    const f=eq.fBox,d=eq.cote*bw;
    m.x=f.x+f.tx*bx-f.tz*d;m.z=f.z+f.tz*bx+f.tx*d;m.y=f.y+f.pente*bx;
  }
  function orienterBox(eq,m,dx,dw) {
    const f=eq.fBox,d=eq.cote*dw,wx=f.tx*dx-f.tz*d,wz=f.tz*dx+f.tx*d,l=Math.hypot(wx,wz);
    if(l>1e-6){m.fx=wx/l;m.fz=wz/l;}
  }
  // Le mécanicien m prend feu à l'instant t0 (temps de l'image) : départ, chemin de fuite, outil lâché, couleurs.
  function allumer(eq,m,t0,g=0) {
    const b=m.brule;
    if(!b||b.actif||!Number.isFinite(m.x))return false;
    b.actif=true;b.t0=t0;b.g=g>>>0;b.tPoudre=Infinity;b.finFlammes=Infinity;b.secouru=null;b.F=0;b.theta=0;
    b.departX=m.x;b.departZ=m.z;b.cap0=Math.atan2(m.fz,m.fx);
    b.lacheX=m.x+m.fx*.38;b.lacheY=m.y;b.lacheZ=m.z+m.fz*.38;b.lacheCap=b.cap0;
    tracerFuite(eq,m,b.g);
    for(let i=0;i<m.nCorps;i++){const o=m.pieces[i];copie(o.couleurFeu,o.couleur0);o.color=o.couleurFeu;}
    eq.incendie=true;
    return true;
  }
  // Chemin de fuite dans le repère du box, échantillonné en POINTS_FUITE points d'une courbe de Catmull-Rom : élan vers
  // le garage, loin du foyer ; course de côté ; crochet de panique ; chute au fond, entre les postes d'attente et les
  // servantes. Il contourne la colonne du flexible et le mât des feux, et reste sous le toit de l'atelier. Un second
  // mécanicien en feu fuit de l'autre côté : les deux corps ne tombent pas l'un sur l'autre.
  function tracerFuite(eq,m,g) {
    const b=m.brule,W=b.points,P=b.chemin,L=b.cumul,q=eq.q,pt=eq.points[0];
    versBox(eq,m.x,m.z,q);
    const x0=q[0],w0=q[1];
    viserMoteur(pt,eq);versBox(eq,pt[0],pt[2],q);
    const ux=x0-q[0];
    let sens=Math.abs(ux)>.25?Math.sign(ux):alea(g,6)<.5?-1:1;
    for(const o of eq.mecs)if(o!==m&&o.brule?.actif){sens=-o.brule.sens;break;}
    b.sens=sens;
    const borne=x=>Math.max(-FUITE_X,Math.min(FUITE_X,x));
    W[0]=x0;W[1]=w0;
    W[2]=borne(x0+sens*(.6+.8*alea(g,7)));W[3]=Math.min(4.7,Math.max(3.4,w0+2.4));
    W[4]=borne(W[2]+sens*(2.8+2.4*alea(g,8)));W[5]=5+alea(g,9);
    W[6]=borne(W[4]-sens*(.6+.8*alea(g,10)));W[7]=5.8+.6*alea(g,11);
    const n=POINTS_FUITE;
    for(let i=0;i<n;i++){
      const u=3*i/(n-1),k=Math.min(2,Math.floor(u)),s=u-k,a=Math.max(0,k-1),c=k+1,d=Math.min(3,k+2);
      for(let j=0;j<2;j++){
        const p0=W[2*a+j],p1=W[2*k+j],p2=W[2*c+j],p3=W[2*d+j];
        P[2*i+j]=.5*(2*p1+(p2-p0)*s+(2*p0-5*p1+4*p2-p3)*s*s+(3*p1-p0-3*p2+p3)*s*s*s);
      }
      for(let o=0;o<OBSTACLES_FUITE.length;o++){
        const ob=OBSTACLES_FUITE[o],dx=P[2*i]-ob[0],dw=P[2*i+1]-ob[1],dd=Math.hypot(dx,dw);
        if(dd<ob[2]){if(dd<1e-6){P[2*i+1]=ob[1]+ob[2];}else{P[2*i]=ob[0]+dx*ob[2]/dd;P[2*i+1]=ob[1]+dw*ob[2]/dd;}}
      }
      P[2*i]=borne(P[2*i]);P[2*i+1]=Math.min(FUITE_W,P[2*i+1]);
    }
    L[0]=0;for(let i=1;i<n;i++)L[i]=L[i-1]+Math.hypot(P[2*i]-P[2*i-2],P[2*i+1]-P[2*i-1]);
    b.longueur=L[n-1];b.duree=Math.max(1.6,b.longueur/INCENDIE.vitesse);
    // sens de la chute : la tangente au bout du chemin, tournée de 10° en 10°, d'un côté puis de l'autre, tant que le
    // corps couché sortirait de l'atelier ; il se tourne en tombant
    const ex=P[2*n-2],ew=P[2*n-1],a0=Math.atan2(ew-P[2*n-3],ex-P[2*n-4]);
    let a=a0;
    for(let k=0;k<19;k++){
      const ak=a0+(k&1?1:-1)*Math.ceil(k/2)*PI/18;
      if(corpsDedans(ex,ew,Math.cos(ak),Math.sin(ak))){a=ak;break;}
    }
    b.chuteX=Math.cos(a);b.chuteW=Math.sin(a);
  }
  // point du chemin à la distance s : q = [x, w, dx, dw] (direction unitaire), repère du box
  function surChemin(b,s,q) {
    const L=b.cumul,P=b.chemin,n=POINTS_FUITE;
    s=Math.max(0,Math.min(b.longueur,s));
    let i=1;while(i<n-1&&L[i]<s)i++;
    const l=L[i]-L[i-1]||1e-6,u=Math.min(1,(s-L[i-1])/l);
    q[0]=lerp(P[2*i-2],P[2*i],u);q[1]=lerp(P[2*i-1],P[2*i+1],u);
    const dx=P[2*i]-P[2*i-2],dw=P[2*i+1]-P[2*i-1],dl=Math.hypot(dx,dw)||1;
    q[2]=dx/dl;q[3]=dw/dl;return q;
  }
  function capBox(eq,dx,dw) { const f=eq.fBox,d=eq.cote*dw;return Math.atan2(f.tz*dx+f.tx*d,f.tx*dx-f.tz*d); }
  // bras qui battent au-dessus de la tête (repère du corps : avant, hauteur sur la hanche, écart)
  function brasEnFeu(M,tau,g) {
    for(let j=0;j<2;j++){
      const ph=j*2.4+(g%11)*.3;
      M[3*j]=.12+.16*Math.sin(tau*14.5+ph);M[3*j+1]=.78+.17*Math.sin(tau*18.1+ph*1.7);M[3*j+2]=.33+.12*Math.sin(tau*9.4+ph);
    }
  }
  // Pose du mécanicien en feu à l'instant t, fonction du seul temps depuis l'allumage : position et cap, foulée, bras,
  // bascule (b.theta), vitesse de course (b.vx, b.vz, pour coucher les flammes) et intensité du feu (b.F).
  function poseBrule(eq,m,t) {
    const b=m.brule,I=INCENDIE,tau=t-b.t0,q=eq.q,M=b.mains;
    const tChute=I.recul+b.duree,tSol=tChute+I.chute;
    let glisse=0,cap,vitesse=0;
    m.veille=0;m.ampli=0;m.foulee=0;m.penche=0;m.mainsHaut=M;b.theta=0;
    if(tau<I.recul){
      // il recule d'un pas hors du feu, les mains devant le visage
      const k=lisse(0,I.recul,tau);
      surChemin(b,.3*k,q);cap=virer(b.cap0,capBox(eq,q[2],q[3]),k);
      m.marche=.6*k;m.distance=.3*k;m.penche=-.05*k;
      for(let j=0;j<2;j++){M[3*j]=.3;M[3*j+1]=.56;M[3*j+2]=.11;}
    }else if(tau<tChute){
      // fuite : élan, puis une course qui faiblit ; bras au-dessus de la tête, qui battent
      const u=(tau-I.recul)/b.duree,s=b.longueur*(.7*u+.3*(1-(1-u)*(1-u)));
      surChemin(b,s,q);cap=capBox(eq,q[2],q[3])+.16*Math.sin(tau*9.7+(b.g%7));
      vitesse=b.longueur*(.7+.6*(1-u))/b.duree;
      m.marche=1;m.distance=s;m.ampli=1.45;m.foulee=1.85;m.penche=.15+.04*Math.sin(tau*13);
      brasEnFeu(M,tau,b.g);
    }else{
      // chute face au sol avec une glissade, puis au sol : il se tord, puis plus rien
      const k=clamp((tau-tChute)/I.chute);
      glisse=.55*(1-(1-k)*(1-k));
      surChemin(b,b.longueur,q);cap=virer(capBox(eq,q[2],q[3]),capBox(eq,b.chuteX,b.chuteW),lisse(0,.5,k));
      q[2]=b.chuteX;q[3]=b.chuteW;
      if(tau<tSol){
        b.theta=PI/2*Math.pow(k,2.2);vitesse=2.4*(1-k);
        m.marche=1-k;m.distance=b.longueur+glisse;m.penche=.15*(1-k)+.06*k;
        for(let j=0;j<2;j++){M[3*j]=.3+.1*k;M[3*j+1]=.5+.4*k;M[3*j+2]=.26;}
      }else{
        const e=tau-tSol,a=1-lisse(0,I.agonie,e);
        b.theta=PI/2+(e<.22?.07*Math.sin(PI*e/.22):0);
        m.marche=.4*a;m.distance=b.longueur+glisse+.9*Math.min(e,I.agonie);m.penche=.06;
        for(let j=0;j<2;j++){
          const ph=j*2.1+(b.g%5);
          M[3*j]=.18+.16*a*Math.sin(e*5.3+ph);M[3*j+1]=.86+.1*a*Math.sin(e*7.1+ph);M[3*j+2]=.3+.08*a*Math.sin(e*4.2+ph);
        }
      }
    }
    placerBox(eq,m,q[0]+q[2]*glisse,q[1]+q[3]*glisse);
    m.fx=Math.cos(cap);m.fz=Math.sin(cap);
    const vc=Math.cos(cap-.16*Math.sin(tau*9.7+(b.g%7))),vs=Math.sin(cap-.16*Math.sin(tau*9.7+(b.g%7)));
    b.vx=vitesse*(tau<tChute?vc:m.fx);b.vz=vitesse*(tau<tChute?vs:m.fz);
    // feu du corps : il prend en une demi-seconde ; la poudre l'éteint, sinon il baisse seul après la chute
    const fin=b.t0+tSol+I.seul+I.finSeul;
    b.finFlammes=b.tPoudre<Infinity?Math.min(fin,b.tPoudre+I.poudre):fin;
    const poudre=b.tPoudre<Infinity?1-lisse(b.tPoudre,b.tPoudre+I.poudre,t):1;
    b.F=lisse(0,.5,tau)*poudre*(1-lisse(tSol+I.seul,tSol+I.seul+I.finSeul,tau));
  }
  // Bascule du corps posé debout : rotation d'angle theta autour de l'axe horizontal du côté, au ras des pieds (20 cm,
  // l'épaisseur du corps couché). Positions et angles de chaque pièce, convention du moteur (Rz · Ry · Rx).
  const MR=new Float64Array(9),MO=new Float64Array(9),MN=new Float64Array(9);
  function matriceAxe(M,kx,ky,kz,a) {
    const c=Math.cos(a),s=Math.sin(a),u=1-c;
    M[0]=c+kx*kx*u;M[1]=kx*ky*u-kz*s;M[2]=kx*kz*u+ky*s;
    M[3]=ky*kx*u+kz*s;M[4]=c+ky*ky*u;M[5]=ky*kz*u-kx*s;
    M[6]=kz*kx*u-ky*s;M[7]=kz*ky*u+kx*s;M[8]=c+kz*kz*u;
  }
  function versMatrice(r,M) {
    const ca=Math.cos(r[0]),sa=Math.sin(r[0]),cb=Math.cos(r[1]),sb=Math.sin(r[1]),cc=Math.cos(r[2]),sc=Math.sin(r[2]);
    M[0]=cc*cb;M[1]=cc*sb*sa-sc*ca;M[2]=cc*sb*ca+sc*sa;
    M[3]=sc*cb;M[4]=sc*sb*sa+cc*ca;M[5]=sc*sb*ca-cc*sa;
    M[6]=-sb;M[7]=cb*sa;M[8]=cb*ca;
  }
  function versAngles(M,r) {
    const sb=-M[6];
    if(Math.abs(sb)<.999999){r[1]=Math.asin(sb);r[0]=Math.atan2(M[7],M[8]);r[2]=Math.atan2(M[3],M[0]);}
    else{r[1]=sb>0?PI/2:-PI/2;r[2]=0;r[0]=Math.atan2(-M[5],M[4]);}
  }
  function produit(C,A,Bm) {
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[3*i+j]=A[3*i]*Bm[j]+A[3*i+1]*Bm[3+j]+A[3*i+2]*Bm[6+j];
  }
  // rotation M (3 × 3) du corps posé autour du point (px, py, pz)
  function tournerCorps(m,M,px,py,pz) {
    for(let i=0;i<m.nCorps;i++){
      const o=m.pieces[i],x=o.p[0]-px,y=o.p[1]-py,z=o.p[2]-pz;
      o.p[0]=px+M[0]*x+M[1]*y+M[2]*z;o.p[1]=py+M[3]*x+M[4]*y+M[5]*z;o.p[2]=pz+M[6]*x+M[7]*y+M[8]*z;
      versMatrice(o.r,MO);produit(MN,M,MO);versAngles(MN,o.r);
    }
  }
  function basculer(m,theta) {
    matriceAxe(MR,m.fz,0,-m.fx,theta);   // l'axe du côté : la tête part vers l'avant
    tournerCorps(m,MR,m.x+m.fx*.1,m.y+.2,m.z+m.fz*.1);
  }
  // combinaison noircie par le feu, de sa couleur au charbon
  function noircir(m,t) {
    const b=m.brule,c=.88*clamp((Math.min(t,b.finFlammes)-b.t0-.3)/INCENDIE.noircir);
    for(let i=0;i<m.nCorps;i++){const o=m.pieces[i];melanger(o.couleurFeu,o.couleur0,charbon,c);}
  }
  // Langues de feu sur le corps posé (matériau feu de FERRO, comme celles des voitures), couchées par la course,
  // vacillantes, fonction du seul temps ; braises qui montent et filent à l'opposé de la course.
  function flammesCorps(m,t,out) {
    const b=m.brule,F=b.F,vx=b.vx,vz=b.vz;
    if(!(F>.005))return;
    const fondu=Math.min(1,F*1.6);
    for(let i=0;i<LANGUES_CORPS;i++){
      const g=clamp((F-i*.05)/.45);
      if(g<=0)continue;
      const o=siege(m,i),ph=i*1.7+m.i*.61;
      const sc=1+.18*Math.sin(t*(11+3*i)+ph)+.12*Math.sin(t*(23+5*i)+2.4*ph),h=clamp((sc-.72)/.56);
      const L=LANGUES_L[i]*sc*(.45+.55*g),D=LANGUES_D[i]*(1.12-.12*sc)*(.55+.45*g);
      let dx=-vx*.15+.22*Math.sin(t*7.3+ph),dy=1,dz=-vz*.15+.22*Math.sin(t*8.9+2*ph);
      const nd=Math.hypot(dx,dy,dz);dx/=nd;dy/=nd;dz/=nd;
      const bx=o.p[0],by=o.p[1]+(i===1?.18:0),bz=o.p[2];
      const ol=b.langues[2*i+1];
      ol.s[0]=ol.s[2]=D;ol.s[1]=L;xyz(ol.p,bx+dx*L*.38,by+dy*L*.38,bz+dz*L*.38);
      xyz(ol.r,Math.acos(Math.max(-1,Math.min(1,dy))),Math.atan2(dx,dz),0);
      ol.color[1]=.05+.08*h;ol.color[2]=.006+.01*h;ol.alpha=.72*(.4+.6*g)*fondu;ol.emissive=.95+.65*h;
      emettre(out,ol);
      const oc=b.langues[2*i],Lc=.58*L,Dc=.52*D;
      oc.s[0]=oc.s[2]=Dc;oc.s[1]=Lc;xyz(oc.p,bx+dx*Lc*.38,by+dy*Lc*.38,bz+dz*Lc*.38);
      copie(oc.r,ol.r);
      oc.color[1]=.45+.2*h;oc.color[2]=.1+.08*h;oc.alpha=.85*g*fondu;oc.emissive=1.7+.9*h;
      emettre(out,oc);
    }
    for(let j=0;j<BRAISES_CORPS;j++){
      const o=b.braises[j],s=siege(m,2*j),cycle=.6+.15*(j%3),u=t/cycle+j*.37+m.i*.23,f=u-Math.floor(u);
      const ec=.35*Math.sin(j*2.1+Math.floor(u)*2.4);
      xyz(o.p,s.p[0]+(-vx*.25+ec)*f,s.p[1]+.1+(2.2-.4*f)*f,s.p[2]+(-vz*.25+ec*.6)*f);
      const wx=-vx*.25+ec,wy=2.2-.8*f,wz=-vz*.25+ec*.6,n=Math.hypot(wx,wy,wz)||1;
      xyz(o.r,Math.acos(Math.max(-1,Math.min(1,wy/n))),Math.atan2(wx,wz),0);
      o.s[0]=o.s[2]=.016+.01*F;o.s[1]=.06+.05*F;
      o.alpha=.9*(1-f)*F;o.emissive=1.8+1.6*(1-f);
      emettre(out,o);
    }
  }
  // Fumée du corps : noire tant qu'il brûle, puis grise, qui s'éclaircit et s'éteint en `duree` secondes (INCENDIE.fumee
  // pour un mécanicien). Sous le toit de l'atelier (w au-delà de 2,95 m, sous-face à 3,42 m), elle s'étale sous la tôle et
  // sort par l'avant.
  function fumeeCorps(eq,m,t,out,duree=INCENDIE.fumee) {
    const b=m.brule,apres=t-b.finFlammes;
    const dens=b.F>.005?.5+.4*b.F:apres<duree?.6*(1-apres/duree):0;
    if(!(dens>.01))return;
    const noir=b.F>.005?1:Math.max(0,1-apres/3),base=m.torse.p,f=eq.fBox,q0=versBox(eq,m.x,m.z,eq.q)[1];
    const plafond=!eq.sansToit&&q0>2.95?f.y+f.pente*eq.q[0]+3.25:Infinity,sx=f.tz*eq.cote,sz=-f.tx*eq.cote;   // vers l'avant du box ; eq.sansToit : la scène en piste (src/pilote-piste.js) n'a pas de toit d'atelier
    // pas de boules (David, 28/11 : « ces ronds de fumées c'est nase ça fait vieille 3D ») : huit voiles qui se
    // chevauchent, hauts et minces en montant, une colonne ; aplatis et élargis sous le toit, une nappe
    for(let j=0;j<FUMEES_CORPS;j++){
      const o=b.fumees[j],u=t/2.6+j/FUMEES_CORPS+m.i*.17,q=u-Math.floor(u),tour=Math.floor(u);
      let y=base[1]+.3+2.9*q,x=base[0]+.3*Math.sin(j*1.9+tour*2.3)*q,z=base[2]+.3*Math.cos(j*2.7+tour*1.3)*q;
      let l=.22+1.1*q,h=l*(2.3-1.3*q);
      if(y>plafond){const reste=Math.min(y-plafond,q0-2.6);x+=sx*reste;z+=sz*reste;y=plafond+(y-plafond-reste)*.4;l*=1.4;h=l*.35;}
      xyz(o.p,x,y,z);xyz(o.r,0,j*.7+tour*1.3,0);
      o.s[0]=o.s[2]=l;o.s[1]=h;
      o.alpha=.55*dens*Math.min(1,q*4)*(1-q);
      melanger(o.color,fumeeGrise,fumeeNoire,noir);
      // éteint à la poudre : le nuage blanc retombe pendant deux secondes et demie avant la fumée grise
      if(b.tPoudre<Infinity&&b.F<=.005&&apres<2.5)melanger(o.color,o.color,poudreJet,1-apres/2.5);
      emettre(out,o);
    }
  }
  // Outils lâchés là où le feu l'a pris : bouteille et lance du pompier, pistolet ; la buse du ravitailleur reste
  // verrouillée dans la voiture tant que dure le plein, puis pend sous la flèche.
  function outilsLaches(eq,m,st,u,t,detail,out) {
    const b=m.brule,pt=eq.points,a=pt[4],c=pt[5],e=pt[6],dx=Math.cos(b.lacheCap),dz=Math.sin(b.lacheCap),y=b.lacheY;
    if(m.role==='extincteur'){
      xyz(m.bouteille.p,b.lacheX,y+.085,b.lacheZ);xyz(m.bouteille.r,PI/2,Math.atan2(dx,dz),0);emettre(out,m.bouteille);
      if(detail){xyz(m.tete.p,b.lacheX+dx*.29,y+.085,b.lacheZ+dz*.29);copie(m.tete.r,m.bouteille.r);emettre(out,m.tete);}
      xyz(a,b.lacheX-dz*.17,y+.03,b.lacheZ+dx*.17);xyz(c,a[0]+dx*.42,y+.03,a[2]+dz*.42);segment(m.lance,a,c);emettre(out,m.lance);
    }else if(m.role==='pistolet'){
      xyz(m.pistolet.p,b.lacheX,y+.06,b.lacheZ);xyz(m.pistolet.r,PI/2,-b.lacheCap,0);emettre(out,m.pistolet);
    }else if(m.role==='essence'){
      const src=eq.arrivee,haut=src.y+3.89;
      const debut=B.course?.STANDS?.branchement??.27,fin=B.course?.STANDS?.debranchement??.72;
      const verrou=st?.phase==='service'&&u>=debut&&u<fin;
      if(verrou){surCar(a,eq.car,-.63,.66,.54);surCar(c,eq.car,-.63,.66,.81);}
      else{xyz(a,src.x+.05*Math.sin(t*1.3),haut-2.45,src.z+.05*Math.cos(t*1.1));xyz(c,a[0],a[1]+.27,a[2]);}
      segment(m.buse,a,c);emettre(out,m.buse);
      copie(m.collier.p,c);copie(m.collier.r,m.buse.r);emettre(out,m.collier);
      xyz(a,src.x,haut,src.z);
      for(let j=0;j<4;j++){
        const k=(j+1)/4;
        xyz(e,lerp(src.x,c[0],k),lerp(haut,c[1],k)-(verrou?Math.sin(k*PI)*.57:0),lerp(src.z,c[2],k));
        segment(m.tuyau[j],a,e);copie(a,e);emettre(out,m.tuyau[j]);
      }
    }
  }
  function dessinerBrule(eq,m,st,u,t,detail,out) {
    poseBrule(eq,m,t);
    // angles des pièces posées par leur seul cap : la bascule de l'image précédente ne doit pas rester
    for(let i=0;i<m.nCorps;i++){const r=m.pieces[i].r;r[0]=0;r[2]=0;}
    mecanicien(eq,m,t,0,detail,null);
    if(m.brule.theta>0)basculer(m,m.brule.theta);
    noircir(m,t);
    for(let i=0;i<m.nCorps;i++){const o=m.pieces[i];if(detail||!o.detailStand)emettre(out,o);}
    outilsLaches(eq,m,st,u,t,detail,out);
    flammesCorps(m,t,out);
    fumeeCorps(eq,m,t,out);
  }
  // Un pompier encore debout, la voiture éteinte, court vers le camarade en feu le plus proche que personne n'arrose.
  function victimeLibre(eq,m,t) {
    let meilleur=null,d2=Infinity;
    for(const v of eq.mecs){
      const b=v.brule;
      if(!b?.actif||b.secouru||!(t<b.finFlammes)||t-b.t0<INCENDIE.reaction)continue;
      const d=(v.x-m.x)**2+(v.z-m.z)**2;
      if(d<d2){d2=d;meilleur=v;}
    }
    return meilleur;
  }
  function chercherVictime(eq,m,t,st) {
    if(st?.phase==='service'&&st.poudre>0)return;
    const v=victimeLibre(eq,m,t);
    if(v)partirSecours(eq,m,v,t);
  }
  // Trajet du pompier, repère du box : du côté de la voie, il contourne la voiture par l'arrière ; il s'arrête à 1,5 m
  // du corps au sol (bout du chemin de fuite, glissade comprise, 85 cm devant les pieds).
  function partirSecours(eq,m,v,t) {
    const sec=m.secours,b=v.brule,q=eq.q,P=sec.P;
    b.secouru=m;sec.victime=v;sec.t0=t;sec.d0=m.distance||0;
    surChemin(b,b.longueur,q);
    const ex=q[0]+b.chuteX*1.4,ew=q[1]+b.chuteW*1.4;
    versBox(eq,m.x,m.z,q);
    let n=1;P[0]=q[0];P[1]=q[1];
    if(q[1]<.6){
      const cx=versBox(eq,eq.car.x,eq.car.z,q)[0]-3.3;
      P[2]=cx;P[3]=P[1];P[4]=cx;P[5]=1.9;n=3;
    }
    const lx=P[2*n-2],lw=P[2*n-1],ux=lx-ex,uw=lw-ew,l=Math.hypot(ux,uw)||1;
    P[2*n]=ex+ux/l*1.5;P[2*n+1]=ew+uw/l*1.5;n++;
    sec.n=n;sec.L[0]=0;
    for(let i=1;i<n;i++)sec.L[i]=sec.L[i-1]+Math.hypot(P[2*i]-P[2*i-2],P[2*i+1]-P[2*i-1]);
    sec.longueur=sec.L[n-1];
  }
  // Pose du pompier qui secourt, après celle de son parcours d'arrêt : course vers le corps, poudre tant qu'il brûle
  // une fois à terre (on ne rattrape pas un homme qui court en feu : il l'attend, lance pointée), veille, retour au pas
  // à son poste d'attente, où il reste jusqu'à la fin de l'arrêt. Rend son pli.
  function poseSecours(eq,m,t,pli) {
    const sec=m.secours,v=sec.victime,b=v.brule,I=INCENDIE,P=sec.P,q=eq.q,auRepos=m.veille>.999;
    m.cibleJet=null;
    const s=(t-sec.t0)*I.secours;
    if(s<sec.longueur){
      let i=1;while(i<sec.n-1&&sec.L[i]<s)i++;
      const l=sec.L[i]-sec.L[i-1]||1e-6,k=(s-sec.L[i-1])/l;
      placerBox(eq,m,lerp(P[2*i-2],P[2*i],k),lerp(P[2*i-1],P[2*i+1],k));
      orienterBox(eq,m,P[2*i]-P[2*i-2],P[2*i+1]-P[2*i-1]);
      m.marche=Math.min(1,(t-sec.t0)/.2);m.distance=sec.d0+s;m.veille=0;
      return .1;
    }
    const n=sec.n,bx=P[2*n-2],bw=P[2*n-1],tVeille=b.finFlammes+I.veille;
    if(t<tVeille){
      placerBox(eq,m,bx,bw);
      const dx=v.torse.p[0]-m.x,dz=v.torse.p[2]-m.z,l=Math.hypot(dx,dz);
      if(l>1e-6){m.fx=dx/l;m.fz=dz/l;}
      m.marche=0;m.veille=0;m.distance=sec.d0+sec.longueur;
      if(t<b.finFlammes){
        if(t<b.t0+I.recul+b.duree+I.chute-.15)return .2;
        if(!(b.tPoudre<Infinity))b.tPoudre=t;
        copie(m.vise,v.torse.p);m.cibleJet=m.vise;
        return .28;
      }
      // éteint : un autre camarade brûle encore, il y court sans attendre
      const autre=victimeLibre(eq,m,t);
      if(autre){partirSecours(eq,m,autre,t);return .1;}
      return .12;
    }
    versBox(eq,m.parc.x,m.parc.z,q);
    const px=q[0],pw=q[1],dRet=Math.hypot(px-bx,pw-bw),sr=(t-tVeille)*I.retour;
    if(sr<dRet){
      const k=sr/dRet;
      placerBox(eq,m,lerp(bx,px,k),lerp(bw,pw,k));m.y=lerp(m.y,m.parc.y,k);
      orienterBox(eq,m,px-bx,pw-bw);
      m.marche=Math.min(1,(t-tVeille)/.3);m.distance=sec.d0+sec.longueur+sr;
      return 0;
    }
    // à son poste : la fin de l'arrêt rend la main au parcours (même position, au repos)
    if(auRepos){sec.victime=null;return pli;}
    m.x=m.parc.x;m.y=m.parc.y;m.z=m.parc.z;m.marche=0;
    return 0;
  }
  // Les voisins reculent quand un camarade s'embrase près d'eux (2,6 m) : jusqu'à 60 cm, une seconde et demie ; et quand
  // le retour de flamme part du moteur (3,5 m) : jusqu'à 80 cm.
  function reculer(eq,m,t) {
    for(const v of eq.mecs){
      const b=v.brule;
      if(v===m||!b?.actif)continue;
      const tau=t-b.t0;
      if(tau<0||tau>1.6)continue;
      const dx=m.x-b.departX,dz=m.z-b.departZ,d=Math.hypot(dx,dz);
      if(d>2.6||d<.05)continue;
      const e=.6*(1-d/2.6)*lisse(0,.25,tau)*(1-lisse(.7,1.6,tau));
      m.x+=dx/d*e;m.z+=dz/d*e;
    }
    const P=eq.pilote?.plan;
    if(P?.actif&&P.flash){
      const tau=t-P.t0-P.tFlash,dx=m.x-P.flashX,dz=m.z-P.flashZ,d=Math.hypot(dx,dz);
      if(tau>=0&&tau<=1.6&&d<3.5&&d>=.05){const e=.8*(1-d/3.5)*lisse(0,.2,tau)*(1-lisse(.8,1.6,tau));m.x+=dx/d*e;m.z+=dz/d*e;}
    }
  }
  function incendieFini(eq,t) {
    for(const m of eq.mecs)if(m.brule?.actif&&!(t>m.brule.finFlammes+3))return false;
    return true;
  }
  // Corps évacués, équipe complète : couleurs et pièces rendues, secours terminés.
  function evacuer(eq) {
    for(const m of eq.mecs){
      const b=m.brule;
      if(b?.actif){
        b.actif=false;b.F=0;
        for(let i=0;i<m.nCorps;i++){const o=m.pieces[i];o.color=o.couleur0;o.r[0]=0;o.r[2]=0;}
      }
      if(m.secours)m.secours.victime=null;
      m.mainsHaut=null;m.ampli=0;m.foulee=0;m.penche=0;m.cibleJet=null;
    }
    eq.incendie=false;eq.nAllumages=0;
  }
  // Lampes des mécaniciens et du pilote en feu (format des lumières de FERRO), au-dessus du torse ; rend le nombre poussé.
  function lampeCorps(m,t,sortie) {
    const b=m.brule,l=b.lampe;copie(l.p,m.torse.p);l.p[1]+=.5;
    l.power=11*b.F*(.85+.15*Math.sin(t*17+m.i)*Math.sin(t*7.3+2*m.i));
    sortie.push(l);
  }
  function lumieres(eq,t,sortie) {
    if(!eq?.actif||!eq.visible||!sortie)return 0;
    let n=0;
    if(eq.incendie)for(const m of eq.mecs){
      const b=m.brule;
      if(!b?.actif||!(b.F>.01))continue;
      lampeCorps(m,t,sortie);n++;
    }
    const p=eq.pilote;
    if(p?.plan.dessine&&p.brule.F>.01){lampeCorps(p,t,sortie);n++;}
    return n;
  }
  // ------------------------------------------------------------------ pilote qui sort de sa voiture en feu
  // David, 29/11 : « le pilote aussi sort du véhicule en feu s'il arrive, et si explosion, il est projeté et prend
  // feu ; bref, vraie scène de panique et réalisme ». La voiture arrive en feu au box (feu de .3 au moins à l'arrêt) :
  // le pilote défait ses harnais, se lève dans la cuve, enjambe le ponton du côté du garage et saute à terre. Il
  // s'écarte au trot vers l'avant de la
  // voiture, loin du chemin des mécaniciens en feu (qui fuient vers le fond de l'atelier depuis l'arrière), et la
  // regarde brûler, les mains sur le casque ; la dernière flamme éteinte, il revient au pas (plus vite si l'arrêt
  // s'achève) et se rassoit. Au-delà de .6 de feu, un retour de flamme peut le cueillir pendant qu'il sort : boule de
  // feu au moteur, il est projeté, retombe sur le dos, en feu, se roule au sol (la combinaison ignifugée étouffe les
  // flammes), reste couché, se relève et revient. Dehors, il n'est plus dessiné dans la voiture (eq.piloteDehors, lu
  // par src/jeu.js), dont les vues de bord passent dehors. Tout est fonction du temps depuis l'arrêt et le tirage est
  // fixé par l'arrêt ; rien n'est alloué après l'habillage, sauf l'ancrage de l'arrêt.
  const SORTIE = Object.freeze({
    seuil: .3,                                  // feu à l'arrêt à partir duquel le pilote sort
    flash: .6, chanceFlash: .25, chanceFlashFeu: 1.25,   // retour de flamme : chance .25 + 1.25 × (feu − .6)
    depart: .35, departAlea: .15,               // s après l'arrêt : il défait ses harnais
    lever: .45, enjamber: .4, sauter: .32,      // monoplace : debout dans la cuve, sur le ponton, à terre
    trot: 2.8, marche: 1.5, presse: 4.2,        // m/s : il s'écarte au trot, revient au pas, plus vite s'il le faut
    apres: 1.2,                                 // s après la dernière flamme de la voiture avant de revenir
    remonter: 1.1,                              // s pour se rasseoir
    marge: .3,                                  // assis au plus tard .3 s avant la fin de l'arrêt
    vol: .75, fleche: .8,                       // retour de flamme : vol (s), flèche de la trajectoire (m)
    rouler: 1.6, couche: .8, relever: 1,        // s : il se roule au sol, reste couché, se relève
    fumee: 4,                                   // s de fumée après ses dernières flammes
    rayonFlash: 2.2                             // m : la boule de feu (src/feu-moteur.js, exploser)
  });
  // Points du pilote dans le repère de la voiture (x vers l'avant, hauteur, w vers le garage) : monoplace, pieds dans la
  // cuve (assise à x = .68, POSTE_126CK de src/voiture.js), sur le ponton (dessus à .46 m), à terre.
  // Il attend à w = 2,8, devant le poste du pistolet avant (premier x
  // dont le trajet évite la colonne et le mât). Retour de flamme : point de chute des hanches (w = 3,2, premier x libre),
  // puis un demi-tour roulé (rayon de 17 cm) vers l'avant, sinon vers l'arrière ; il se relève 80 cm en arrière.
  const CUVE=[.68,.12],PONTON=[.55,.46,.55],SOL_MONO=[.5,1.2];
  const COINS_X=[1.1,.9,1.35,.65,1.6],COIN_W=2.8,CHUTES_X=[1.15,.85,1.45],CHUTE_W=3.2;
  const ROULE=.17*PI,RELEVE=.8,FOYER_DEFAUT=[-.95,.64,-.05];
  const MP=new Float64Array(9),MQ=new Float64Array(9);
  function creerPilote() {
    return {role:'pilote',coin:0,i:14,parc:null,pieces:null,
      plan:{st:null,actif:false,v:-1,t0:0,g:0,type:'monoplace',ancre:null,foyer:FOYER_DEFAUT,
        t1:0,tLeve:0,tPonton:0,tSol:0,tCoin:0,tFlash:Infinity,tVol:0,tRoule:0,tCouche:0,tPret:0,tRetour:0,tArrive:0,tAssis:0,
        Lx:0,Lw:0,Sx:0,Sw:0,Wx:0,Ww:0,Dx:0,Dy:0,Dw:0,Gx:0,Gw:0,Rpx:0,Rpw:0,sensRoule:1,dSol:0,dE:0,dR:0,vR:0,
        flash:false,flashFait:false,flashX:0,flashY:0,flashZ:0,dessine:false,
        rot:0,theta:0,phi:0,qx:0,qy:0,qz:0,F:0,vx:0,vz:0,mains:new Float64Array(6)}};
  }
  // couleurs de la livrée : combinaison, casque, couleur de la voiture (bande, plastron)
  function vetirPilote(m,liv) {
    for(let i=0;i<m.nCorps;i++){
      const o=m.pieces[i],k=o.teinte;
      const src=k==='combi'?liv?.combinaison||liv?.couleur:k==='casque'?liv?.casque||liv?.seconde:k==='couleur'?liv?.couleur:null;
      if(src&&src.length>=3)copie(o.couleur0,src);
      o.color=o.couleur0;
    }
  }
  // ------------------------------------------------------------------ assistant du pilote (box et piste)
  // Parties communes de la scène du box (bloc « pilote qui sort de sa voiture en feu », plus bas) et de la scène
  // en piste (src/pilote-piste.js, mission X3 partie C) : la figure (creerPilote, habiller, vetirPilote), les
  // gestes (brasEnFeu, mainsSurCasque, mainsAttente, pencheAttente), l'assemblage (dessinerFigure), la frise des
  // temps (frise) et le feu (flammesCorps, fumeeCorps, lampeCorps — ceux des mécaniciens en feu). L'assistant est
  // paramétré par un repère : placerSol et capRepere lisent un repère (origine, axes, hauteur du sol) ; le box
  // donne son repère eq.rep, la scène en piste le sien (chaussée et terrain du décor). Le comportement du box est
  // inchangé : mêmes formules, mêmes ordres d'opérations (verifications/pilote-en-feu.test.mjs, « box inchangé »).
  // repère : { x, z, tx, tz, cote, sol? } — sol(px, pz) facultatif ; sinon le plan (hy, hx, hz, pente).
  function placerSol(p,rep,x,w) {
    const d=rep.cote*w;
    p[0]=rep.x+rep.tx*x-rep.tz*d;p[2]=rep.z+rep.tz*x+rep.tx*d;
    p[1]=rep.sol?rep.sol(p[0],p[2]):rep.hy+rep.pente*((p[0]-rep.hx)*rep.tx+(p[2]-rep.hz)*rep.tz);
    return p;
  }
  function capRepere(rep,dx,dw) { const d=rep.cote*dw;return Math.atan2(rep.tz*dx+rep.tx*d,rep.tx*dx-rep.tz*d); }
  // Frise des temps : index de la dernière borne franchie (−1 avant la première, bornes.length après la dernière).
  function frise(bornes,tau) {
    let i=-1;
    for(let k=0;k<bornes.length;k++)if(tau>=bornes[k])i=k;else break;
    return i;
  }
  // Assemblage d'une figure posée par son appelant : angles des pièces à zéro, pose du corps, rotation du corps
  // (opts.rot : 0 aucune ; 1 autour des hanches opts.qx, opts.qy, opts.qz ; 2 autour des pieds), feu du corps
  // (opts.brule, opts.F, opts.vx, opts.vz — flammes, braises et fumée de celles des mécaniciens en feu, opts.fumee
  // secondes après les dernières flammes, 0 : pas de fumée), pièces rendues. opts est un objet persistant de
  // l'appelant : aucune allocation par image.
  function dessinerFigure(ctx,m,t,pli,detail,out,opts) {
    for(let i=0;i<m.nCorps;i++){const r=m.pieces[i].r;r[0]=0;r[2]=0;}
    mecanicien(ctx,m,t,pli,detail,null);
    if(opts.rot){
      // tangage (la tête vers l'avant) puis roulis autour de la direction du vol
      matriceAxe(MR,m.fz,0,-m.fx,opts.theta);matriceAxe(MP,m.fx,0,m.fz,opts.phi);produit(MQ,MP,MR);
      if(opts.rot===1)tournerCorps(m,MQ,opts.qx,opts.qy,opts.qz);else tournerCorps(m,MQ,m.x+m.fx*.1,m.y+.2,m.z+m.fz*.1);
    }
    const b=m.brule;
    b.F=opts.brule?opts.F:0;b.vx=opts.vx;b.vz=opts.vz;
    if(opts.brule){noircir(m,t);for(let i=0;i<m.nCorps;i++)m.pieces[i].color=m.pieces[i].couleurFeu;}
    for(let i=0;i<m.nCorps;i++){const o=m.pieces[i];if(detail||!o.detailStand)emettre(out,o);}
    if(opts.brule){flammesCorps(m,t,out);if(opts.fumee)fumeeCorps(ctx,m,t,out,opts.fumee);}
  }
  // repère de la voiture ↔ monde : point (x, w) au sol du box ; cap d'une direction (dx, dw). L'assistant porte
  // la même formule, paramétrée par le repère eq.rep (mis à jour par cadrerCar).
  function solVoiture(eq,x,w,p) { return figure.placerSol(p,eq.rep,x,w); }
  function capVoiture(eq,dx,dw) { return figure.capRepere(eq.rep,dx,dw); }
  // au moment du plan : point (x, w) de la voiture arrêtée (ancrage a) dans le repère du box, et place libre
  function boxPlan(eq,a,x,w) { const d=eq.cote*w;return versBox(eq,a.x+a.tx*x-a.tz*d,a.z+a.tz*x+a.tx*d,eq.q); }
  function auLarge(eq,a,x,w,marge) {
    const q=boxPlan(eq,a,x,w);
    if(Math.abs(q[0])>FUITE_X)return false;
    for(const ob of OBSTACLES_FUITE)if(Math.hypot(q[0]-ob[0],q[1]-ob[1])<ob[2]+marge)return false;
    return true;
  }
  function trajetLibre(eq,a,x0,w0,x1,w1) {
    for(let i=0;i<=8;i++)if(!auLarge(eq,a,lerp(x0,x1,i/8),lerp(w0,w1,i/8),.35))return false;
    return true;
  }
  // Une fois par arrêt : sort-il, par où, attend-il où, un retour de flamme, et l'heure de chaque geste (secondes depuis
  // l'arrêt). Il revient la voiture éteinte, assis au plus tard SORTIE.marge avant la fin de l'arrêt.
  function prevoirSortie(eq,v,st,t) {
    const m=eq.pilote,P=m.plan,S=SORTIE;
    P.st=st;P.actif=false;P.flash=false;P.flashFait=false;P.tFlash=Infinity;
    const feu=Math.min(1,st?.feuAvant||0);
    if(!v||!(feu>=S.seuil)||!(st.duree>0))return false;
    if(!m.pieces)habiller(m,rouesDefaut[0]);
    const g=(Math.round((st.sService||0)*631)^Math.imul((v.id|0)+1,0x165667B1)^Math.round(feu*40503))>>>0;
    P.v=v.id;P.t0=t-(st.t||0);P.g=g;P.type='monoplace';
    P.foyer=B.feuMoteur?.foyers?.(v)?.[0]||FOYER_DEFAUT;
    const a=P.ancre=ancrage(eq.c,Number.isFinite(st.sService)?st.sService:eq.box.s,Number.isFinite(st.dService)?st.dService:eq.box.d);
    const L=SOL_MONO;
    P.Lx=L[0];P.Lw=L[1];P.Sx=COINS_X[0];P.Sw=COIN_W;
    for(const x of COINS_X)if(trajetLibre(eq,a,P.Lx,P.Lw,x,COIN_W)){P.Sx=x;break;}
    P.t1=S.depart+S.departAlea*alea(g,1);
    P.tLeve=P.t1+S.lever;P.tPonton=P.tLeve+S.enjamber;P.tSol=P.tPonton+S.sauter;P.dSol=1.3;
    P.dE=Math.hypot(P.Sx-P.Lx,P.Sw-P.Lw);
    P.flash=feu>=S.flash&&alea(g,2)<S.chanceFlash+S.chanceFlashFeu*(feu-S.flash);
    if(P.flash){
      P.tFlash=P.tLeve+.5*S.enjamber;
      // départ du vol : là où la sortie l’a mené à cet instant (mêmes formules que posePilote)
      P.Dx=lerp(CUVE[0],PONTON[0],.5);P.Dy=lerp(CUVE[1],PONTON[1],.5)+.12;P.Dw=PONTON[2]*.5;
      // point de chute, sens du roulé et place où il se relève : premiers libres
      let pris=false;
      for(const x of CHUTES_X){
        const dx=x-P.Dx,dw=CHUTE_W-P.Dw,l=Math.hypot(dx,dw);
        for(const sens of [1,-1]){
          const rx=x+sens*ROULE,px=rx-RELEVE*dx/l,pw=CHUTE_W-RELEVE*dw/l;
          if(!auLarge(eq,a,x,CHUTE_W,.45)||!auLarge(eq,a,rx,CHUTE_W,.45)||!auLarge(eq,a,px,pw,.45)||!trajetLibre(eq,a,px,pw,P.Lx,P.Lw))continue;
          P.Gx=x;P.sensRoule=sens;P.Rpx=px;P.Rpw=pw;pris=true;break;
        }
        if(pris)break;
      }
      if(!pris){const x=CHUTES_X[0],dx=x-P.Dx,dw=CHUTE_W-P.Dw,l=Math.hypot(dx,dw);
        P.Gx=x;P.sensRoule=1;P.Rpx=x+ROULE-RELEVE*dx/l;P.Rpw=CHUTE_W-RELEVE*dw/l;}
      P.Gw=CHUTE_W;
      P.tVol=P.tFlash+S.vol;P.tRoule=P.tVol+S.rouler;P.tCouche=P.tRoule+S.couche;P.tPret=P.tCouche+S.relever;
      P.Wx=P.Rpx;P.Ww=P.Rpw;
      const fo=P.foyer;
      P.flashX=a.x+a.tx*fo[0]-a.tz*fo[2];P.flashY=a.y+fo[1];P.flashZ=a.z+a.tz*fo[0]+a.tx*fo[2];
    }else{
      P.tCoin=P.tSol+P.dE/S.trot;P.tPret=P.tCoin;P.Wx=P.Sx;P.Ww=P.Sw;
    }
    // retour : la voiture éteinte (src/feu-moteur.js : la poudre part à `arrivee`, étouffe le feu en `eteindre` × feu)
    const PF=B.feuMoteur?.PARAMS,eteint=(PF?.arrivee??1.2)+(PF?.eteindre??2.2)*feu;
    const tRem=S.remonter,tMax=st.duree-S.marge,dR=P.dR=Math.hypot(P.Wx-P.Lx,P.Ww-P.Lw);
    let tRetour=Math.max(eteint+S.apres,P.tPret),vR=S.marche;
    if(tRetour+dR/vR+tRem>tMax){
      vR=dR/Math.max(1e-3,tMax-tRem-tRetour);
      if(!(vR<=S.presse)){vR=S.presse;tRetour=Math.max(P.tPret,tMax-tRem-dR/vR);}
      vR=Math.max(vR,S.marche);
    }
    P.tRetour=tRetour;P.vR=vR;P.tArrive=tRetour+dR/vR;P.tAssis=P.tArrive+tRem;
    vetirPilote(m,v.livree);
    const b=m.brule;
    b.F=0;b.vx=b.vz=0;b.tPoudre=Infinity;b.t0=P.t0+P.tFlash;b.finFlammes=P.flash?P.t0+P.tVol+.95*S.rouler:Infinity;
    P.actif=true;
    return true;
  }
  // Avant tout dessin, même caméra loin du box (la voiture se voit ailleurs, dans les glaces) : plan de chaque arrêt,
  // pilote dehors ou dans sa voiture, retour de flamme à son heure (eq.flash, que src/jeu.js fait sauter).
  function suivrePilote(eq,t,course) {
    const P=eq.pilote.plan;
    eq.piloteDehors=-1;
    const v=cibleService(course),st=v?.etat.stands;
    if(st?.phase!=='service'){P.actif=false;P.st=null;return;}
    if(P.st!==st)prevoirSortie(eq,v,st,t);
    if(!P.actif||P.v!==v.id)return;
    const tau=t-P.t0;
    if(tau>=P.t1&&tau<P.tAssis)eq.piloteDehors=v.id;
    if(P.flash&&!P.flashFait&&tau>=P.tFlash){
      const f=eq.flash;P.flashFait=true;
      f.x=P.flashX;f.y=P.flashY;f.z=P.flashZ;f.t=P.t0+P.tFlash;f.graine=(P.g^0x2C1B3C6D)>>>0;f.rayon=SORTIE.rayonFlash;f.fait=false;
    }
  }
  // Mains du pilote (repère du corps : avant, hauteur sur la hanche, écart). Chaque geste prend GESTE secondes.
  const GESTE=.35;
  function mainsSurCasque(M) { for(let j=0;j<2;j++){M[3*j]=.05;M[3*j+1]=.68;M[3*j+2]=.17;} return M; }
  // e secondes après s'être arrêté pour regarder le feu : sur le casque, puis sur les hanches, puis libres. Remplit M et
  // rend le poids de la pose imposée (m.mainsPoids).
  function mainsAttente(M,e,flash) {
    const T1=flash?3.2:2.2,T2=flash?4.4:3.8,k=lisse(T1-GESTE,T1,e);
    // du casque aux hanches, les mains passent devant la poitrine
    for(let j=0;j<2;j++){M[3*j]=lerp(.05,-.03,k)+.25*Math.sin(PI*k);M[3*j+1]=lerp(.68,.02,k);M[3*j+2]=lerp(.17,.28,k);}
    return lisse(0,GESTE,e)*(1-lisse(T2-GESTE,T2,e));
  }
  function pencheAttente(P,e) { return lerp(P.flash?0:.08,P.flash?.07:.02,lisse(0,.4,e)); }
  // cap du pilote qui attend : de là d'où il vient vers le feu, depuis sa place
  function capAttente(eq,P,cible,pt,capVenu,e) {
    solVoiture(eq,P.Wx,P.Ww,pt);
    return virer(capVenu,Math.atan2(cible[2]-pt[2],cible[0]-pt[0]),lisse(0,.5,e));
  }
  // Le pilote à terre s'écarte d'un mécanicien à moins de 70 cm, d'un corps couché à moins d'un mètre (de l'un à l'autre
  // à mesure qu'il tombe) ; poids : de 0 en l'air à 1 au sol. Rien n'est gardé d'une image à l'autre.
  function ecarterPilote(eq,m,P,poids) {
    const x=P.rot===1?P.qx:m.x,z=P.rot===1?P.qz:m.z;
    let dx=0,dz=0;
    for(const o of eq.mecs){
      if(!o.pieces||!Number.isFinite(o.x))continue;
      const c=o.brule?.actif?lisse(.6,1.1,o.brule.theta):0,ox=lerp(o.x,o.torse.p[0],c),oz=lerp(o.z,o.torse.p[2],c),r=.7+.3*c;
      const ex=x-ox,ez=z-oz,d=Math.hypot(ex,ez);
      if(d<r){
        // Deux trajectoires presque superposées ne doivent pas inverser d'un coup
        // le déport latéral du pilote évacué.
        const force=1-lisse(0,r,d);
        dx+=ex*force;dz+=ez*force;
      }
    }
    dx*=poids;dz*=poids;
    m.x+=dx;m.z+=dz;P.qx+=dx;P.qz+=dz;
  }
  // Pose du pilote à tau secondes de l'arrêt : pieds, cap, foulée et bras de la figure ; rotation du corps (P.rot : 0
  // aucune ; 1 autour des hanches P.q, en vol, roulé, couché ; 2 autour des pieds, quand il se relève), feu du corps.
  // Chaque geste part de la pose où le précédent s'arrête (aucun raccord d'une image à l'autre). Rend le pli des jambes.
  function posePilote(eq,m,P,tau) {
    const S=SORTIE,c=eq.car,pt=eq.points[8],cible=eq.points[7],M=P.mains,cote=eq.cote,mono=P.type==='monoplace';
    m.veille=0;m.marche=0;m.ampli=0;m.foulee=0;m.penche=0;m.mainsHaut=null;m.mainsPoids=1;
    P.rot=0;P.theta=0;P.phi=0;P.F=0;P.vx=0;P.vz=0;
    const capAv=capVoiture(eq,1,0),capG=capVoiture(eq,0,1),capCar=capVoiture(eq,0,-1);
    // le feu de la voiture, qu'il regarde
    surCar(cible,c,P.foyer[0],P.foyer[1],P.foyer[2]);
    let pli=0,cap=capG,sol=0,fx=1,fz=0,x0=0,y0=0,z0=0,x1=0,y1=0,z1=0;
    if(P.flash){
      // vol : des pieds au départ (plus 90 cm, les hanches) aux hanches couchées au point de chute (30 cm du sol)
      if(mono)surCar(pt,c,P.Dx,P.Dy,cote*P.Dw);else solVoiture(eq,P.Dx,P.Dw,pt);
      x0=pt[0];y0=pt[1]+.9;z0=pt[2];
      solVoiture(eq,P.Gx,P.Gw,pt);
      x1=pt[0];y1=pt[1]+.3;z1=pt[2];
      const lf=Math.hypot(x1-x0,z1-z0)||1;fx=(x1-x0)/lf;fz=(z1-z0)/lf;
    }
    const capVenu=P.flash?Math.atan2(fz,fx):capVoiture(eq,P.Sx-P.Lx,P.Sw-P.Lw);
    let fxR=fx,fzR=fz;
    if(P.flash&&tau>=P.tFlash-1e-9){
      // roulé : +φ autour de la direction du vol fait avancer le corps selon (−fz, fx)
      const sg=P.sensRoule*(c.tx*-fz+c.tz*fx)>=0?1:-1,e=tau-P.tFlash;
      // la sortie au moment du retour de flamme (mi-chemin du ponton), que le vol prolonge
      const kS=.5,d0=.35;
      if(tau<P.tVol){
        const k=clamp(e/S.vol),kf=lisse(0,.12,e),cv=virer(capG,capVenu,kf);
        P.qx=lerp(x0,x1,k);P.qy=lerp(y0,y1,k)+S.fleche*4*k*(1-k);P.qz=lerp(z0,z1,k);
        P.theta=PI/2*lisse(0,1,k);P.phi=sg*PI*lisse(.15,1,k);P.rot=1;fxR=Math.cos(cv);fzR=Math.sin(cv);
        // il court dans le vide, les jambes se figent avant le sol
        m.marche=lerp(mono?.8:.5*Math.sin(PI*kS),.9,kf)*(1-lisse(.7,1,k));m.distance=d0+5*e;m.ampli=1+.5*kf;m.foulee=1;
        m.mainsHaut=M;m.mainsPoids=kf;brasEnFeu(M,tau,P.g);
        pli=(mono?.15:1-lisse(P.t1,P.tSol-.1,P.tFlash))*(1-kf);
        P.F=kf;P.vx=(x1-x0)/S.vol;P.vz=(z1-z0)/S.vol;sol=lisse(.5,1,k);
      }else if(tau<P.tRoule){
        const k=(tau-P.tVol)/S.rouler,kr=lisse(0,1,k),kc=lisse(0,.25,tau-P.tVol);
        solVoiture(eq,P.Gx+P.sensRoule*ROULE*kr,P.Gw,pt);
        P.qx=pt[0];P.qy=pt[1]+.3;P.qz=pt[2];P.theta=PI/2;P.phi=sg*PI*(1+kr);P.rot=1;
        // les bras qui battaient retombent sur le casque
        brasEnFeu(M,P.tVol,P.g);
        for(let j=0;j<2;j++){M[3*j]=lerp(M[3*j],.05,kc);M[3*j+1]=lerp(M[3*j+1],.68,kc);M[3*j+2]=lerp(M[3*j+2],.17,kc);}
        m.mainsHaut=M;
        P.F=1-lisse(.05,.95,k);sol=1;
      }else if(tau<P.tCouche){
        solVoiture(eq,P.Gx+P.sensRoule*ROULE,P.Gw,pt);
        P.qx=pt[0];P.qy=pt[1]+.3+.008*Math.sin(tau*5.1);P.qz=pt[2];P.theta=PI/2;P.rot=1;
        m.mainsHaut=mainsSurCasque(M);m.mainsPoids=1-lisse(0,GESTE,tau-P.tRoule);sol=1;
      }else if(tau<P.tPret){
        // il se relève : pieds plantés 80 cm en arrière des hanches, il se redresse en passant accroupi
        const k=(tau-P.tCouche)/S.relever;
        solVoiture(eq,P.Rpx,P.Rpw,pt);m.x=pt[0];m.y=pt[1];m.z=pt[2];
        P.theta=PI/2*(1-lisse(.05,.75,k));P.rot=2;pli=.95*lisse(0,.3,k)*(1-lisse(.55,1,k));sol=1;
      }
      if(P.rot===1){m.x=P.qx;m.y=P.qy-.9;m.z=P.qz;}
    }
    if(P.rot){
      m.fx=fxR;m.fz=fzR;
    }else{
      if(tau<P.tSol){
        if(mono){
          if(tau<P.tLeve){
            // debout dans la cuve, de face puis tourné vers le garage
            surCar(pt,c,CUVE[0],CUVE[1],0);
            pli=1-lisse(P.t1,P.tLeve,tau);cap=virer(capAv,capG,lisse(P.t1+.15,P.tLeve,tau));
          }else if(tau<P.tPonton){
            const k=lisse(P.tLeve,P.tPonton,tau);
            surCar(pt,c,lerp(CUVE[0],PONTON[0],k),lerp(CUVE[1],PONTON[1],k)+.12*Math.sin(PI*k),cote*PONTON[2]*k);
            m.marche=.8*Math.sin(PI*k);m.distance=.7*k;pli=.15*Math.sin(PI*k);
          }else{
            // il saute du ponton
            const k=clamp((tau-P.tPonton)/S.sauter);
            surCar(pt,c,PONTON[0],PONTON[1],cote*PONTON[2]);
            const ax=pt[0],ay=pt[1],az=pt[2];
            solVoiture(eq,SOL_MONO[0],SOL_MONO[1],pt);
            xyz(pt,lerp(ax,pt[0],k),lerp(ay,pt[1],k)+.25*Math.sin(PI*k),lerp(az,pt[2],k));
            m.marche=.35*Math.sin(PI*k);m.distance=.7+.6*k;pli=.35*lisse(.65,1,k);sol=lisse(.5,1,k);
          }
        }
        m.x=pt[0];m.y=pt[1];m.z=pt[2];
      }else if(!P.flash&&tau<P.tCoin){
        // il s'écarte au trot
        const s=Math.min(P.dE,S.trot*(tau-P.tSol)),k=P.dE>1e-6?s/P.dE:1;
        solVoiture(eq,lerp(P.Lx,P.Sx,k),lerp(P.Lw,P.Sw,k),pt);m.x=pt[0];m.y=pt[1];m.z=pt[2];
        cap=virer(capG,capVenu,lisse(0,.3,tau-P.tSol));
        m.marche=Math.min(1,(tau-P.tSol)/.2)*(1-lisse(P.dE-.25,P.dE,s));m.distance=P.dSol+s;
        m.ampli=1.15;m.foulee=1.3;m.penche=.08*lisse(0,.25,tau-P.tSol);pli=mono?.35*(1-lisse(0,.25,tau-P.tSol)):0;sol=1;
      }else if(tau<P.tRetour){
        // il regarde la voiture brûler, les mains sur le casque, puis sur les hanches
        const e=tau-P.tPret;
        cap=capAttente(eq,P,cible,pt,capVenu,e);
        solVoiture(eq,P.Wx,P.Ww,pt);m.x=pt[0];m.y=pt[1];m.z=pt[2];
        m.mainsHaut=M;m.mainsPoids=mainsAttente(M,e,P.flash);
        m.veille=.6*lisse(.5,1.5,e);m.penche=pencheAttente(P,e);sol=1;
      }else if(tau<P.tArrive){
        // il revient : il quitte le feu des yeux, ses mains retombent
        const eR=P.tRetour-P.tPret,u=tau-P.tRetour,kq=lisse(0,.3,u),presse=P.vR>2.2;
        cap=virer(capAttente(eq,P,cible,pt,capVenu,eR),capVoiture(eq,P.Lx-P.Wx,P.Lw-P.Ww),kq);
        const w=mainsAttente(M,eR,P.flash)*(1-lisse(0,GESTE,u));
        if(w>0){m.mainsHaut=M;m.mainsPoids=w;}
        const s=Math.min(P.dR,P.vR*u),k=P.dR>1e-6?s/P.dR:1;
        solVoiture(eq,lerp(P.Wx,P.Lx,k),lerp(P.Ww,P.Lw,k),pt);m.x=pt[0];m.y=pt[1];m.z=pt[2];
        m.marche=Math.min(1,u/.3)*(1-lisse(P.dR-.2,P.dR,s));m.distance=P.dSol+P.dE+s;
        m.ampli=presse?1.15:0;m.foulee=presse?1.3:0;
        m.penche=lerp(pencheAttente(P,eR),presse?.08:0,kq);m.veille=.6*lisse(.5,1.5,eR)*(1-kq);sol=1;
      }else{
        // il se rassoit
        const e=tau-P.tArrive,capR=capVoiture(eq,P.Lx-P.Wx,P.Lw-P.Ww);
        m.penche=(P.vR>2.2?.08:0)*(1-lisse(0,.2,e));
        if(mono){
          if(e<.35){
            const k=e/.35;
            solVoiture(eq,SOL_MONO[0],SOL_MONO[1],pt);const ax=pt[0],ay=pt[1],az=pt[2];
            surCar(pt,c,PONTON[0],PONTON[1],cote*PONTON[2]);
            xyz(pt,lerp(ax,pt[0],k),lerp(ay,pt[1],k)+.2*Math.sin(PI*k),lerp(az,pt[2],k));
            cap=virer(capR,capCar,lisse(0,.2,e));pli=.3*Math.sin(PI*k);m.marche=.35*Math.sin(PI*k);
            m.distance=P.dSol+P.dE+P.dR+.5*k;sol=1-lisse(0,.5,k);
          }else if(e<.7){
            const k=lisse(.35,.7,e);
            surCar(pt,c,lerp(PONTON[0],CUVE[0],k),lerp(PONTON[1],CUVE[1],k)+.12*Math.sin(PI*k),cote*PONTON[2]*(1-k));
            cap=virer(capCar,capAv,k);m.marche=.8*Math.sin(PI*k);m.distance=P.dSol+P.dE+P.dR+.5+.7*k;
          }else{
            surCar(pt,c,CUVE[0],CUVE[1],0);cap=capAv;pli=lisse(.7,S.remonter,e);
          }
        }
        m.x=pt[0];m.y=pt[1];m.z=pt[2];
      }
      m.fx=Math.cos(cap);m.fz=Math.sin(cap);
    }
    if(sol>0)ecarterPilote(eq,m,P,sol);
    return pli;
  }
  function dessinerPilote(eq,m,t,detail,out) {
    const P=m.plan,tau=t-P.t0,O=eq.optsPilote;
    const pli=posePilote(eq,m,P,tau);
    O.rot=P.rot;O.theta=P.theta;O.phi=P.phi;O.qx=P.qx;O.qy=P.qy;O.qz=P.qz;
    O.brule=P.flash&&tau>=P.tFlash;O.F=P.F;O.vx=P.vx;O.vz=P.vz;O.fumee=SORTIE.fumee;
    dessinerFigure(eq,m,t,pli,detail,out,O);
    P.dessine=true;
  }
  function cibleService(course) {
    let v=null,meilleur=0;
    if(!course?.voitures)return null;
    for(const voiture of course.voitures){
      const et=voiture.etat,st=et?.stands;
      if(!st||voiture.fini||voiture.abandon)continue;
      let rang=st.phase==='sortie'?2:1;
      if(st.phase==='service'){
        if(!Number.isFinite(et.v)||Math.abs(et.v)>=(B.course?.STANDS?.arret??.35)||st.interrompu)continue;
        rang=3;
      }
      if(rang>meilleur){meilleur=rang;v=voiture;if(rang===3)break;}
    }
    return v;
  }
  function animer(eq,t,ctx,sortie) {
    if(!eq?.actif)return;
    suivrePilote(eq,t,ctx?.course);
    eq.pilote.plan.dessine=false;
    const f=eq.fBox,oeil=ctx?.cameraPos,out=eq.objets;
    const d2=oeil?(oeil[0]-f.x)**2+(oeil[1]-f.y)**2+(oeil[2]-f.z)**2:0;
    if(d2>190*190||ctx?.visible&&!ctx.visible(f.x,f.y+1.6,f.z,14)){
      // caméra loin du box : les corps des mécaniciens en feu sont évacués, l'équipe est de nouveau complète
      if(eq.incendie&&d2>INCENDIE.loin*INCENDIE.loin&&incendieFini(eq,t))evacuer(eq);
      out.length=0;eq.imageLointaine=null;eq.visible=false;return;
    }
    eq.visible=true;
    const v=cibleService(ctx?.course),st=v?.etat.stands,u=progression(st);
    const detail=d2<62*62||(st?.phase==='service'&&d2<98*98);
    const ancien=st?.pneusAvant||v?.etat.pneus||'slicks',nouveau=st?.pneus||v?.etat.pneusProchainArret||ancien;
    const reposLointain=d2>98*98&&(!st||st.phase==='voie')&&!eq.incendie,imageLointaine=reposLointain?Math.floor(t*8):null;
    const entree=st?.phase==='voie';
    if(reposLointain&&eq.imageLointaine===imageLointaine&&eq.entree===entree&&eq.monteAttente===nouveau){
      if(sortie)for(const o of out)sortie.push(o);
      return;
    }
    eq.imageLointaine=imageLointaine;eq.entree=entree;eq.monteAttente=nouveau;
    cadrerCar(eq,v,ctx?.poses?.[v?.id],t);
    const servie=eq.derniereVoiture;
    // Un instantané réseau remplace l'objet « service » par un nouvel objet de
    // sortie. La même voiture garde la priorité, même si son arrêt est interrompu.
    const finie=!!servie&&(servie.etat.stands?.phase!=='service'||servie.etat.stands.interrompu);
    eq.retour=0;
    if(finie) {
      const origine=eq.sArret ?? eq.box.s;
      const avance=B.circuit.ecart(eq.c,origine,servie.etat.s);
      const libre=avance>8 && !(servie.etat.v<-.35);
      // Si le pilote revient sur ses pas, rejoindre le côté où l’on travaillait.
      // L’animation repart de la pose courante, même après un instantané réseau.
      const dt=eq.imageRetour==null?0:Math.max(0,t-eq.imageRetour);
      if(!libre)eq.tempsRetour=Math.max(0,eq.tempsRetour-2*dt);
      else if(eq.voieLibre)eq.tempsRetour=Math.min(2.1,eq.tempsRetour+dt);
      eq.imageRetour=t;eq.voieLibre=libre;eq.retour=lisse(0,2.1,eq.tempsRetour);
      if(eq.retour===1){eq.derniereVoiture=null;eq.repereSortie=null;}
    } else if(st?.phase==='service')eq.sArret=st.sService ?? eq.box.s;
    const roues=eq.rouesService;
    for(let i=0;i<4;i++){const w=roues[i];surCar(eq.moyeux[i],eq.car,w.x,w.r+(eq.car.rebond?.[i]||0),w.z);}
    out.compte=0;
    const ravitaille=Number.isFinite(st?.carburantAvant)&&st.carburantAvant<(B.course?.STANDS?.reservoir??72)-.001;
    if(!finie){
      eq.feu=st?.feuAvant>0;eq.ravitaille=ravitaille;
    }
    eq.duree=st?.duree||10;
    for(const m of eq.mecs)if(!m.pieces)habiller(m,roues[m.coin]);
    // incendie au box : décidé une fois par arrêt d'une voiture en feu ; chaque allumage à son heure (st.t)
    if(st?.phase==='service'){
      if(eq.arretFeu!==st){eq.arretFeu=st;prevoirIncendie(eq,v,st);}
      for(let i=0;i<eq.nAllumages;i++){
        const a=eq.allumages[i];
        if(a.fait||st.t<a.t)continue;
        a.fait=true;
        if(!Number.isFinite(a.m.x))parcours(a.m,eq,u);
        allumer(eq,a.m,t-(st.t-a.t),a.g);
      }
    }
    const P=eq.pilote.plan,flash=P.actif&&P.flash;
    const rouesU=cycleRoues(st);
    for(const m of eq.mecs){
      m.ravitaille=eq.ravitaille;
      m.perdue=eq.derniereVoiture?!!(eq.rouesPerdues&(1<<m.coin)):!!v?.degats?.roues?.[m.coin];
      if(m.brule?.actif){dessinerBrule(eq,m,st,u,t,detail,out);continue;}
      if(m.secours&&!m.secours.victime&&eq.incendie)chercherVictime(eq,m,t,st);
      const rapide=m.role==='pistolet'||m.role==='pneu'||m.role==='cric';
      const phase=finie&&eq.derniereVoiture?1:rapide?rouesU:u;
      let pli=parcours(m,eq,m.role==='essence'&&!m.ravitaille||m.role==='extincteur'&&!eq.feu?-1:phase);
      if(m.secours?.victime)pli=poseSecours(eq,m,t,pli);
      else{m.cibleJet=null;if(eq.incendie||flash)reculer(eq,m,t);}
      const main=outils(eq,m,st,phase,t,pli,detail,out,ancien,nouveau);
      mecanicien(eq,m,t,pli,detail,main);
      for(const o of m.pieces)if((detail||!o.detailStand)&&(!o.ravitaillement||m.ravitaille))emettre(out,o);
    }
    // le pilote hors de sa voiture en feu, après l'équipe (il s'écarte d'elle)
    if(eq.piloteDehors>=0&&v?.id===eq.piloteDehors)dessinerPilote(eq,eq.pilote,t,detail,out);
    if(!eq.lampes){
      const pied=ancrage(eq.c,eq.box.s+3.35,eq.box.d+eq.cote*2.42);
      // Aluminium brossé (.375) pour le mât du feu de sortie de stand.
      eq.lampes=[piece('bevel',[.19,.53,.26],0,anthracite),piece('sphere',[.10,.14,.14],16,rouge),piece('sphere',[.10,.14,.14],16,vert),
        piece('cylinder',[.065,1.72,.065],.375,acier)];
      eq.lampes.forEach((o,j)=>{
        const dep=j===1||j===2?-.10:0;
        xyz(o.p,pied.x+pied.tx*dep,pied.y+[1.95,2.08,1.83,.88][j],pied.z+pied.tz*dep);o.r[1]=-pied.cap;
      });
    }
    const stop=st?.phase==='service',go=st?.phase==='sortie';
    eq.lampes[1].color=stop?rouge:rougeEteint;eq.lampes[1].emissive=stop?2:0;
    eq.lampes[2].color=go?vert:vertEteint;eq.lampes[2].emissive=go?2:0;
    for(const o of eq.lampes)emettre(out,o);
    out.length=out.compte;
    if(sortie)for(const o of out)sortie.push(o);
  }
  // L'assistant du pilote, partagé avec la scène en piste (src/pilote-piste.js) : figure, livrée, gestes,
  // assemblage, frise des temps et feu, paramétrés par un repère (origine, axes, hauteur du sol).
  const figure={creerPilote,habiller,vetirPilote,placerSol,capRepere,dessinerFigure,frise,GESTE,
    brasEnFeu,mainsSurCasque,mainsAttente,pencheAttente,flammesCorps,fumeeCorps,lampeCorps};
  B.equipeStands={construireDecors,creer,animer,cycleRoues,rouesDeposees,hauteurCric,lumieres,allumer,prevoirIncendie,INCENDIE,
    prevoirSortie,SORTIE,figure};
})(globalThis.BITUME=globalThis.BITUME||{});
if(typeof module!=='undefined'&&module.exports)module.exports=globalThis.BITUME.equipeStands;
