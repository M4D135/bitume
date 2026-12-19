/* Le réseau de BITUME en relais WebSocket. La VM n'a ni DOM, ni minuteur
   indépendant. L'application injecte une horloge monotone à chaque image. */
(function(B) {
  'use strict';
  const CATALOGUE=catalogueMetal, PHYSIQUE='p65';
  const saisons=['printemps','ete','automne','hiver'],vents=Object.keys(B.conditionsCourse.VENTS);
  const moments=['aube','crepuscule','jour','nuit','cycle'];
  const propre=s=>String(s||'Pilote').slice(0,16);
  const ramener=(s,L)=>((s%L)+L)%L;
  let EL={},session=null;
  // Le compilateur insère ici les fonctions pures de la coque web. Elles
  // disposent des mêmes EL, session et catalogue, y compris les versions.
  /* PROTOCOLE */

  // Les seules communications sortent par le transport NSURLSession choisi
  // par l'application. Aucun accès réseau au chargement du module.
  let horloge=0,prochainId=0,socket=null,sortants=[],octets=0;
  const minuteurs=new Map();
  globalThis.setTimeout=(f,delai)=>{
    const id=++prochainId;
    minuteurs.set(id,{f,fin:horloge+delai});
    return id;
  };
  globalThis.clearTimeout=id=>minuteurs.delete(id);
  globalThis.WebSocket=class {
    constructor(){socket=this;this.readyState=0;}
    get bufferedAmount(){return octets;}
    send(x){
      if(this.readyState!==1)return;
      octets+=typeof x==='string'?x.length:x.byteLength;
      // reseau.js réutilise le même Uint8Array en changeant le premier
      // octet pour chaque pair. WebSocket.send le copie avant de revenir.
      sortants.push(typeof x==='string'?x:x.slice());
    }
    close(){this.readyState=3;}
  };
  let annonce=null,confirmation=false,deadline=0,lancement=null,proposition=null;
  let dernierDepart=-Infinity,prets=new Set(),message='',modifie=true;
  const conseil=()=>{
    const k=annonce || proposition;
    if (!k)return 'slicks';
    const profil=B.saisons.profil(k.saison,CATALOGUE[k.i].theme);
    return B.conduite.pneusConseilles(B.chaussee.lire(null,0,
      B.chaussee.preparer({pluie:k.eau,mouille:profil.neige?0:k.eau},profil)));
  };
  const pneusIci=()=>EL.pneus.slice(0,EL.R.joueurs).map(i=>B.pneus.TYPES_JOUABLES[i]||conseil());
  const choix=()=>({versionChoixPneus:VERSION_CHOIX_PNEUS,pneusPilotes:pneusIci(),pneus:pneusIci()[0],
    troll:{schema:1,pilotes:pneusIci().map(()=>paireTroll())}});
  const hote=()=>EL.R.role==='hote';
  const lie=()=>EL.R?.etat==='connecte' && EL.R.membres.length>=2 &&
    EL.R.membres.every(m=>m.id===EL.R.id || EL.R.pretAvec(m.id));
  const complets=()=>confirmation && lie() && EL.R.membres.every(m=>prets.has(m.id));

  function diffuser(){
    modifie=true;
    if (!hote())return;
    EL.R.envoyer({t:'prets',liste:[...prets]});
    // Une mise à jour de profil ou un second avis de disponibilité
    // n'allonge pas une temporisation déjà engagée.
    deadline=complets()?(deadline||horloge+700):0;
  }
  function annuler(){
    confirmation=false;deadline=0;prets.clear();modifie=true;
  }
  function annoncer(i,tours,difficulte,eau,saison,vent,moment) {
    if (!CATALOGUE[i] || session || lancement)return;
    const forcePluie=eau<=.3?'fine':eau<.65?'moderee':eau<.9?'forte':'tres_forte';
    // Un hôte Metal annonce les mêmes intensités que le menu de la page.
    eau=eau>0?B.conditionsCourse.FORCES_PLUIE[forcePluie]:0;
    const k={i,tours,difficulte,vehicule:'monoplace',piste:contratPiste(i),
      versionChoixPneus:VERSION_CHOIX_PNEUS,protocolePneus:VERSION_PNEUS_RESEAU,
      meteo:eau>0?'pluie':'soleil',forcePluie,eau,schemaTroll:1,
      saison:saisons[saison],vent:vents[vent],moment:moments[moment]};
    if (JSON.stringify(k)===JSON.stringify(proposition))return;
    proposition=k;
    if (EL.R && hote())publier();
  }
  function publier(){
    if (confirmation) {annuler();EL.R.envoyer({t:'annuler'});}
    annonce=proposition;
    if (annonce)EL.R.envoyer({t:'course',...annonce});
    modifie=true;
  }
  function recevoir(k){
    if (!compatiblePneusReseau(k) || !Number.isInteger(k.tours) || k.tours<1 || k.tours>99 ||
        !Number.isInteger(k.difficulte) || k.difficulte<0 || k.difficulte>2 ||
        !saisons.includes(k.saison)) {
      annuler();annonce=null;message='Tracé ou version incompatible';return false;
    }
    const eau=Number.isFinite(k.eauMetal)?k.eauMetal:k.meteo==='pluie'?
      B.conditionsCourse.FORCES_PLUIE[k.forcePluie]:k.eau;
    annonce={...k,eau:Math.min(1,Math.max(0,Number.isFinite(eau)?eau:0))};
    modifie=true;message='';return true;
  }
  function pret(pneus) {
    if (!lie() || !annonce || lancement || session)return;
    EL.pneus=pneus;
    const R=EL.R;
    if (!confirmation) {
      if (!hote())return;
      confirmation=true;
      R.envoyer({t:'confirmer',course:annonce});
    }
    const oui=!prets.has(R.id);
    if(oui)prets.add(R.id);else prets.delete(R.id);
    if(hote())diffuser();else R.envoyer({t:'pret',oui,...choix()},0);
    modifie=true;
  }
  function accepter(cfg){
    const R=EL.R;
    if (!confirmation || !prets.has(R.id) || lancement || session ||
        !identiteSeanceValide(cfg?.seance) || !Number.isFinite(cfg.T0) || cfg.T0<=dernierDepart ||
        !Number.isSafeInteger(cfg.graine) || cfg.graine<0 || !humainsDepartValides(cfg.humains) ||
        !Array.isArray(cfg.pneus) || cfg.pneus.length!==cfg.humains.length ||
        !cfg.pneus.every(p=>B.pneus.estJouable(p)) || !recevoir(cfg))return;
    const locaux=cfg.humains.map((h,i)=>h.machine===R.id?i:-1).filter(i=>i>=0);
    if (locaux.length!==R.joueurs)return;
    if(cfg.humains.length!==R.membres.reduce((n,m)=>n+m.joueurs,0))return;
    dernierDepart=cfg.T0;
    lancement={...cfg,locaux,role:R.role};
    annuler();
  }
  function partir(){
    if (!hote() || !complets())return;
    const R=EL.R,humains=pilotesSalle(R,true),graine=Date.now()>>>0;
    const cfg={...annonce,humains,graine,T0:R.horloge()+4000,dateDepart:Date.now()+4000,
      arbitrageBox:1,seance:Date.now().toString(36)+'-'+graine,
      pneus:humains.map(h=>(h.machine===R.id?pneusIci():EL.pneusDe.get(h.machine))[h.local])};
    cfg.troll=trollDepart(humains,{schema:1,pilotes:humains.map(h=>({
      machine:h.machine,local:h.local,...paireTroll(EL.trollDe.get(h.machine)?.pilotes[h.local])}))});
    accepter(cfg);
    if (lancement)R.envoyer({t:'depart',cfg});
  }
  function fiable(m,de){
    const R=EL.R,S=session;
    if(!m || typeof m!=='object' || !R.pretAvec(de) || !R.membres.some(x=>x.id===de))return;
    if (S) {
      if (m.t==='box')recevoirBox(S,m,de);
      else if(['pneus-etat','pneus-service','pneus-relais'].includes(m.t))recevoirPneusReseau(S,m,de);
      else if(hote() && m.t==='demande-pneus' && m.version===VERSION_PNEUS_RESEAU &&
              m.seance===S.enLigne.seance)envoyerPneusReseau(S,true,'pneus-etat',de);
      else if(m.t==='arrivee' && Number.isInteger(m.id) && m.temps>0 && Number.isFinite(m.temps) &&
              S.pneusReseau.autorites[m.id]===de) {
        const v=S.course.voitures[m.id];
        if(v?.distant){v.tempsOfficiel=m.temps;if(v.fini)v.tempsFinal=m.temps;}
      }
      return;
    }
    if (lancement)return;
    if (!hote() && de===0) {
      if (m.t==='course' && recevoir(m)) R.envoyer({t:'pneus',...choix()},0);
      else if (m.t==='confirmer' && recevoir(m.course)) {annuler();confirmation=true;}
      else if (m.t==='annuler')annuler();
      else if (m.t==='prets' && confirmation && Array.isArray(m.liste)) {
        prets=new Set(m.liste.filter(id=>R.membres.some(p=>p.id===id)));
        modifie=true;
      } else if (m.t==='depart')accepter(m.cfg);
    } else if (hote() && (m.t==='pneus' || m.t==='pret')) {
      const pneus=lireChoixPneusMessage(m,de);
      const ancien=EL.pneusDe.get(de);
      const troll=lireChoixTrollMessage(m,de);
      const change=JSON.stringify(troll)!==JSON.stringify(EL.trollDe.get(de));
      EL.trollDe.set(de,troll);
      if (pneus)EL.pneusDe.set(de,pneus);
      if(m.t==='pneus' && pneus && ancien && !change && pneus.every((p,i)=>ancien[i]===p))return;
      if (confirmation) {
        if (m.t==='pret' && m.oui===true && pneus)prets.add(de);else prets.delete(de);
        diffuser();
      }
    }
  }
  function fermer(){
    if (EL.R)EL.R.fermer();
    // Comme dans jeu.js, rendre les voitures distantes à la simulation
    // locale avant de libérer la session. Un pas déjà planifié reste sûr.
    if (session) {
      const co=session.course;
      co.distant=co.admettreStand=null;
      for(const v of co.voitures)if(v.distant){
        B.reseau.stands.reprendre(co,v);
        v.distant=false;v.joueur=false;v.reprise=true;
      }
    }
    EL={};session=lancement=annonce=null;message='';socket=null;dernierDepart=-Infinity;
    sortants=[];octets=0;minuteurs.clear();annuler();
    performance.now=Date.now;
  }
  function ouvrir(nom,code,joueurs,pneus){
    fermer();
    performance.now=()=>horloge;
    const R=B.reseau.creer({url:B.reseau.adresseSalon(),nom:propre(nom),joueurs});
    EL={R,pneus,pneusDe:new Map(),trollDe:new Map(),recus:new Map(),corr:new Map(),pasEnvoi:0,pred:{},vieux:{}};
    R.on('salon',()=>{EL.role=R.role;annonce=hote()?proposition:null;modifie=true;})
      .on('salle',membres=>{
        modifie=true;
        for (const m of membres)if(m.id!==R.id && !R.pretAvec(m.id)) {
          // Le navigateur plus ancien appelle normalement par une offre
          // WebRTC. S'il passe directement en relais, ouvrir aussi notre
          // moitié de paire avant le premier accusé « passer-relais ».
          if(!R.pairs.has(m.id))socket.onmessage({data:JSON.stringify({t:'signal',de:m.id})});
          socket.send(JSON.stringify({t:'signal',a:m.id}));
          socket.send(JSON.stringify({t:'relais',a:m.id,m:{t:'passer-relais'}}));
        }
        // « parti » invalide l'ancienne échéance. Seul « salle » donne
        // l'effectif à jour. L'hôte doit pouvoir repartir avec les invités
        // toujours prêts, ou revenir au salon s'il reste seul.
        if(hote() && confirmation && !lancement && !session){
          if(membres.length<2)annuler();
          else diffuser();
        }
      })
      .on('pair',id=>{
        modifie=true;
        if(!hote()||session||!proposition)return;
        annonce=proposition;
        R.envoyer({t:'course',...annonce},id);
        if(confirmation){R.envoyer({t:'confirmer',course:annonce},id);diffuser();}
      })
      .on('message',fiable)
      .on('etat',(p,de)=>{
        if (!session || !p.voitures.every(v=>Number.isInteger(v.id)&&v.id>=0&&v.id<12 &&
           B.reseau.CHAMPS.every(k=>Number.isFinite(v[k])) && Math.abs(v.v)<500 &&
           Math.abs(v.d)<10000 && v.s>=0 && v.s<=session.course.c.longueur+.01))return;
        recevoirEtatEnLigne(p,de);
      })
      .on('parti',id=>{
        prets.delete(id);EL.pneusDe.delete(id);EL.trollDe.delete(id);deadline=0;
        if(session && hote())reprendrePneusReseau(session,id);
        modifie=true;
      })
      .on('ferme',motif=>{if(motif!=='local'){message=motif==='parti'?'L’hôte a quitté la partie':'Salon fermé';modifie=true;}})
      .on('erreur',s=>{message=String(s).slice(0,120);modifie=true;});
    (code?R.rejoindreSalon(code):R.creerSalon()).catch(()=>{
      if(EL.R===R){message='Salon injoignable';modifie=true;}
    });
  }
  function commencer(course,cfg){
    session={course,enLigne:cfg,locaux:cfg.locaux};
    if (!initialiserPneusReseau(session,cfg))throw new Error('Autorités réseau invalides');
    course.distant=(v,dt)=>appliquerDistant(session,v,dt);
    envoyerPneusReseau(session,true);
    if(!hote())EL.R.envoyer({t:'demande-pneus',version:VERSION_PNEUS_RESEAU,seance:cfg.seance},0);
    lancement=null;modifie=true;
  }
  function apresPas(ev){
    if(!session)return;
    for(const e of ev) {
      const v=session.course.voitures[e.id];
      if(!v || v.distant)continue;
      if(e.type==='arrivee')EL.R.envoyer({t:'arrivee',id:v.id,temps:v.tempsFinal});
      if(e.type==='stand' && e.phase==='repare')envoyerPneusReseau(session,true,'pneus-service');
    }
    if(session.course.physique.pas%2===0)envoyerEtats(session);
  }
  function dater(t){horloge=t;}
  function entree(x){if(socket?.readyState===1)socket.onmessage({data:typeof x==='string'?x:x.buffer});}
  function actualiser(t,ouvert,attente){
    horloge=t;octets=attente;
    if (!EL.R)return;
    if (ouvert && socket?.readyState===0) {socket.readyState=1;socket.onopen();}
    for(const [id,m] of minuteurs)if(m.fin<=t) {minuteurs.delete(id);m.f();}
    if(deadline && t>=deadline) {deadline=0;partir();}
    const synchronise=hote()||EL.R.synchro;
    const rtt=Math.round(EL.R.rtt);
    if(EL.synchronise!==synchronise||EL.rtt!==rtt){EL.synchronise=synchronise;EL.rtt=rtt;modifie=true;}
    if(!modifie)return;
    modifie=false;
    const R=EL.R,k=annonce;
    return {ouvert:true,synchronise,rtt,hote:hote(),connecte:lie(),confirmation,pret:prets.has(R.id),
      code:R.code||'',machines:R.membres.length,joueurs:R.joueurs,
      pilotes:R.membres.reduce((n,m)=>n+m.joueurs,0),prets:prets.size,
      message:message || (!R.code?'Connexion…':!lie()?'En attente des pilotes':
        !k?'En attente du circuit':confirmation?'Confirmation du départ':hote()?'Proposer le départ':'En attente de l’hôte'),
      erreur:!!message,course:!!session,depart:!!lancement,
      circuit:k?.i??0,tours:k?.tours??3,difficulte:k?.difficulte??1,pluie:k?.eau??1,
      saison:Math.max(0,saisons.indexOf(k?.saison)),vent:Math.max(0,vents.indexOf(k?.vent)),
      moment:Math.max(0,moments.indexOf(k?.moment))};
  }
  // Pas dus à l'horloge commune. Négatif quand cette machine est en avance :
  // l'horloge a reculé, ou l'écran bat un peu plus vite qu'annoncé. Zéro tant
  // que la course n'est pas partie.
  function retard(){
    if(!session || session.course.termine)return 0;
    const cible=(EL.R.horloge()-session.enLigne.T0)*.12,faits=session.course.physique.pas;
    return Math.max(faits?-24:0,Math.min(24,Math.floor(cible+1e-6)-faits));
  }
  globalThis.salonMetal={ouvrir,fermer,annoncer,pret,actualiser,entree,commencer,apresPas,retard,
    dater,meteo:k=>meteoPourConditions(k,k.i,k.graine),prochain:()=>lancement,sorties:()=>sortants.splice(0)};
})(BITUME);
