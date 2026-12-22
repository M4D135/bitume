// Adaptateur des objets de l'hôte p65. Les calculs et les décisions de jeu
// sont dans bitume/src/{degats,chocs,pneus,usure,conduite}.rs. Pas de chargement réseau.
(function(B){
  'use strict';
  const module=new WebAssembly.Module(Uint8Array.from(atob('__MODULE_P65__'),c=>c.charCodeAt(0)));
  const rust=new WebAssembly.Instance(module,{}).exports;
  const adresse=rust.p65_tampon();
  let v=new Float64Array(rust.memory.buffer,adresse,256);
  function actualiser(){
    if(v.buffer!==rust.memory.buffer)v=new Float64Array(rust.memory.buffer,adresse,256);
  }
  /* GEOMETRIE_FERRO */
  // Son hors ligne : bitume::son remplit des tampons Float32, copiés pour que
  // l'hôte puisse garder ses banques comme avec son.js. Un seul appel à la fois.
  function sonGroupes(action,sr,nombre,message){
    if(!(Number.isFinite(sr)&&sr>=8000&&sr<=192000))throw new RangeError(message);
    const total=action(sr);
    if(total===0xffffffff)throw new Error(message);
    const entetes=new Float64Array(rust.memory.buffer,rust.p65_son_entetes(),32);
    const donnees=new Float32Array(rust.memory.buffer,rust.p65_son_echantillons(),total);
    const groupes=[];let position=0;
    for(let g=0;g<nombre;g++){
      const longueur=entetes[g]|0;
      groupes.push(donnees.slice(position,position+longueur));
      position+=longueur;
    }
    if(position!==total)throw new Error('Tampon son incohérent');
    return groupes;
  }
  B.sonRust={
    synthEchappement(sr=48000){
      const g=sonGroupes(rust.p65_son_echappement,sr,13,'Fréquence audio invalide');
      return {detonation:g.slice(0,4),crepitement:g.slice(4,10),rate:g.slice(10,13)};
    },
    synthKlaxons(sr=48000){
      const g=sonGroupes(rust.p65_son_klaxons,sr,3,'Fréquence audio invalide');
      return {classique:g[0],ancien:g[1],mariage:g[2]};
    }
  };
  // Transmission et adhérence partagent le tampon de 256 doubles, un appel à la fois.
  const valeurNumerique=x=>typeof x==='number'?x:NaN;
  B.adherenceRust=function(op,type,s,u,e){
    actualiser();
    if(e)for(let i=0;i<4;i++){
      v[i]=valeurNumerique(e.roues?.[i]?.charge);
      v[4+i]=valeurNumerique(e.etatPneus?.[i]?.usure);
    }
    const abri=s?.abri===true||s?.abri===1;
    const indice=typeof type==='string'?B.pneus.TYPES.indexOf(type):-1;
    return rust.p65_adherence(op,indice,+abri,valeurNumerique(typeof s==='number'?s:s?.eau),
      valeurNumerique(s?.neige),valeurNumerique(s?.grele),valeurNumerique(s?.gomme),valeurNumerique(u));
  };
  B.chargesRust=function(e,ph,m,vitesse){
    actualiser();
    if(ph)for(let i=0;i<4;i++)v[i]=ph.contacts[i].load;
    rust.p65_charges(m,vitesse,e.chargeX,e.chargeY,+!!ph);
    for(let i=0;i<4;i++)e.roues[i].charge=v[i];
    return v;
  };
  B.effortsRust=function(e,dg,surf,m,fx,fy,rx,ry,u,w,delta){
    const perdue=!!(dg&&B.degats&&B.degats.uneRouePerdue(dg));
    actualiser();
    v[0]=fx;v[1]=fy;v[2]=rx;v[3]=ry;v[4]=u;v[5]=w;
    v[6]=Math.cos(delta);v[7]=Math.sin(delta);v[8]=Math.hypot(u,w);
    rust.p65_efforts(m,e.aspiration,+(surf==='herbe'),dg?dg.trainee:1,+perdue);
    return v;
  };
  B.tracesRust=function(e,dt,grele,av,ar,fzAv,fzAr){
    actualiser();
    for(let i=0;i<4;i++)v[i]=e.roues[i].charge;
    v[4]=fzAv;v[5]=fzAr;
    rust.p65_traces(e.v,dt,grele,av,ar,e.patinage,e.blocage);
    for(let i=0;i<4;i++)e.roues[i].glisse=v[i];
    e.glisseAv=v[4];e.glisseAr=v[5];e.sousVirage=v[6];e.glisse=v[7];
    return v;
  };
  B.volantRust=rust.p65_volant;
  let dernierPas=NaN;
  const filtres=new Float64Array(7);
  B.moteurRust=function(e,cmd,k,frein,surf,enPiste,dt,gaz,ev){
    actualiser();
    // JavaScriptCore utilise le même arrondi de exp que la cible Rust Mac.
    // Le tampon commun est réutilisé entre deux simulations de voiture.
    if(dt!==dernierPas){
      if(typeof globalThis.ferroAmortissement==='function'){
        filtres.set(globalThis.ferroAmortissement(dt));
      }else{
        rust.p65_filtres(dt);
        filtres.set(v.subarray(64,71));
      }
      dernierPas=dt;
    }
    v.set(filtres,64);
    const d=e.derive,t=e.turbo;
    v[0]=+d.actif;v[1]=d.sens;v[2]=d.duree;v[3]=d.charge;v[4]=d.niveau;v[5]=d.palier;
    v[6]=d.fenetre;v[7]=d.qualite;v[8]=d.contre;v[9]=d.perte;v[10]=d.grace;
    v[11]=d.amorce;v[12]=d.melange;v[13]=d.tirage;v[14]=+d.verrou;v[15]=d.arme;v[16]=d.relache;
    v[17]=t.reste;v[18]=t.niveau;v[19]=+t.parfait;v[20]=t.duree;v[21]=t.ecoule;v[22]=t.poussee;
    v[23]=e.v;v[24]=e.volant;v[25]=e.beta;v[26]=e.rapport;v[27]=e.regime;v[28]=e.coupure;
    v[29]=e.rupteurT;v[30]=e.bondT;v[31]=+(surf==='herbe');v[32]=gaz;v[33]=dt;
    v[34]=frein;v[35]=+!!cmd?.derive;v[36]=+(cmd?.boite==='manuelle');
    v[37]=+!!cmd?.haut;v[38]=+!!cmd?.bas;v[39]=k;v[40]=+!!enPiste;v[41]=+!!e.boiteH;
    v[42]=+cmd?.embrayage||0;v[43]=+!!e._physx;
    rust.p65_moteur(+(cmd===null));
    d.actif=!!v[0];d.sens=v[1];d.duree=v[2];d.charge=v[3];d.niveau=v[4];d.palier=v[5];
    d.fenetre=v[6];d.qualite=v[7];d.contre=v[8];d.perte=v[9];d.grace=v[10];d.amorce=v[11];
    d.melange=v[12];d.tirage=v[13];d.verrou=!!v[14];d.arme=v[15];d.relache=v[16];
    t.reste=v[17];t.niveau=v[18];t.parfait=!!v[19];t.duree=v[20];t.ecoule=v[21];t.poussee=v[22];
    e.v=v[23];e.beta=v[25];e.rapport=v[26];e.regime=v[27];e.coupure=v[28];e.rupteurT=v[29];e.bondT=v[30];
    if(v[50])ev.push({type:'derive',sens:v[50]});
    if(v[51])ev.push({type:'niveau',niveau:v[51]},{type:'fenetre',niveau:v[51]});
    if(v[54])ev.push({type:'turbo',duree:v[53],niveau:v[54],parfait:!!v[55]});
    if(v[52])ev.push({type:'deriveAnnulee'});
    if(v[56])ev.push({type:'rapport',rapport:e.rapport,haut:v[56]>0});
    if(v[57])ev.push({type:'rupteur'});
    return v;
  };
  const zones=['avant','arriere','gauche','droite'];
  function charger(d){
    v[0]=d.adher;v[1]=d.trainee;v[2]=d.chocs;v[3]=d.pire;
    for(let i=0;i<4;i++)v[4+i]=+d.roues[i];
    v[8]=+d.casse;v[9]=d.teinte;v[10]=d.cote;v[11]=+d.avant;
    for(let i=0;i<4;i++)v[12+i]=d.zones[zones[i]];
    v[16]=d.zones.pli;v[31]=+!!d.visuelRust;
  }
  function appliquer(d){
    d.adher=v[0];d.trainee=v[1];d.chocs=v[2];d.pire=v[3];
    for(let i=0;i<4;i++)d.roues[i]=!!v[4+i];
    d.casse=!!v[8];d.teinte=v[9];d.cote=v[10];d.avant=!!v[11];
    for(let i=0;i<4;i++)d.zones[zones[i]]=v[12+i];
    d.zones.pli=v[16];return d;
  }
  function creer(){rust.p65_degats(0);return appliquer({roues:[],zones:{}});}
  function choc(d,force,o={}){
    charger(d);
    v[17]=force;v[18]=zones.indexOf(o.zone??(o.front===undefined?null:o.front?'avant':'arriere'));
    v[19]=+(o.front??d.avant);v[20]=o.cote??d.cote;v[21]=o.oblique||0;v[22]=o.roue??-1;
    rust.p65_degats(1);actualiser();appliquer(d);
    if(!v[23])return null;
    const ev=[];
    for(let i=0;i<v[23];i++){
      const roue=v[24+i];
      ev.push(roue===4?{type:'casse',force:+force,cote:d.cote,avant:d.avant}:{type:'roue',roue});
    }
    return ev;
  }
  function avaries(d,detail=false){
    if(!d)return [];
    charger(d);const n=rust.p65_degats(detail?7:6);actualiser();
    return n?String.fromCharCode(...v.subarray(0,n)).split('\0'):[];
  }
  function pression(imp){
    v[0]=imp.poids;v[1]=imp.px;v[2]=imp.py;v[3]=imp.pz;
    v[4]=imp.nx;v[5]=imp.ny;v[6]=imp.nz;
  }
  function chassis(ph,k){
    v.set(ph.pose,k);v[k+7]=+!!ph.distant;
    v.set(ph.velocity,k+8);v.set(ph.beforeVelocity,k+11);
    v.set(ph.right,k+14);v.set(ph.forward,k+17);v.set(ph.up,k+20);
    v.set(ph.angular,k+23);v[k+26]=ph.airborne||0;
    for(let i=0;i<4;i++)v[k+27+i]=ph.offsets[i]||0;
  }
  B.astreRust=function(operation,a,b,c,entrees){
    if(typeof globalThis.ferroSoleil==='function')
      return globalThis.ferroSoleil(operation,a,b,c,entrees?.[0],entrees?.[1],entrees?.[2],entrees?.[3]);
    actualiser();
    if(entrees)v.set(entrees);
    rust.p65_soleil(operation,a,b,c);
    actualiser();
    return v;
  };
  const sols=['piste','vibreur','herbe','neige'];
  const nombre=n=>typeof n==='number'?n:NaN;
  B.usureRust=function(e,dt,d,eau,neige,frais,sol,exclu){
    if(!Array.isArray(e?.etatPneus)||e.etatPneus.length!==4||!Array.isArray(e.roues))return 0;
    actualiser();
    v[0]=nombre(dt);v[1]=nombre(d);v[2]=nombre(eau);v[3]=nombre(neige);
    v[4]=nombre(e.v);v[5]=nombre(e.patinage);v[6]=+exclu;
    v[7]=sols.indexOf(sol);v[8]=B.pneus.TYPES.indexOf(B.pneus.normaliserType(e.pneus));
    v[9]=frais===true?1:frais==='recul'?2:0;
    for(let i=0;i<4;i++){
      const r=e.roues[i],u=e.etatPneus[i],j=16+10*i;
      v[j]=+(!!r&&!!u&&typeof u==='object');v[j+1]=+(r?.contact!==false);v[j+2]=+!!e.degats?.roues?.[i];
      v[j+3]=nombre(r?.charge);v[j+4]=nombre(r?.glisse);
      v[j+5]=nombre(u?.usure);v[j+6]=nombre(u?.salete);v[j+7]=nombre(u?.grainage);
      v[j+8]=nombre(u?.distance);v[j+9]=nombre(u?.sollicitation);
    }
    const masque=rust.p65_usure();
    let touches=0;
    for(let i=0;i<4;i++)if(masque&(1<<i)){
      const u=e.etatPneus[i],j=21+10*i;
      u.usure=v[j];u.salete=v[j+1];u.grainage=v[j+2];u.distance=v[j+3];u.sollicitation=v[j+4];
      touches++;
    }
    return touches;
  };
  B.pneusRust=function(type,seance,voiture,service,roues){
    const n=seance.length+voiture.length;
    const ptr=rust.p65_identite(n);
    const utf=new Uint16Array(rust.memory.buffer,ptr,n);
    for(let i=0;i<seance.length;i++)utf[i]=seance.charCodeAt(i);
    for(let i=0;i<voiture.length;i++)utf[seance.length+i]=voiture.charCodeAt(i);
    actualiser();
    const champs=['usure','salete','grainage','distance','sollicitation','graine'];
    for(let i=0;i<4;i++){
      const r=roues?.[i];
      for(let j=0;j<6;j++){
        const a=r&&typeof r==='object'?r[champs[j]]:undefined;
        v[i*6+j]=typeof a==='number'?a:NaN;
      }
    }
    rust.p65_pneus(B.pneus.TYPES.indexOf(type),seance.length,typeof service==='number'?service:NaN);
    actualiser();
    const etatPneus=[];
    for(let i=0;i<4;i++){
      const r={};
      for(let j=0;j<6;j++)r[champs[j]]=v[i*6+j];
      etatPneus.push(r);
    }
    return {versionPneus:v[25],pneus:B.pneus.TYPES[v[26]],servicePneus:v[24],etatPneus};
  };
  // Le niveau du menu est transmis par les deux coques au départ.
  // Les décisions de simulation et les masques de contact viennent de Rust.
  B.secoursRust={
    inscrire(pilote,niveau,reseau){
      const e=pilote.etat;
      rust.p65_profil(niveau,!!pilote.joueur,!!reseau);
      e.degats.visuelRust=!!v[0];
      e.sportRust=!!v[1];
      e.ejectionRust=!!v[2];
      e.attenteRust=e.blocageRust=0;
    },
    afficher(d,table,k){
      table[k]=rust.p65_nez(d.zones.avant,d.zones.pli);
      table[k+1]=rust.p65_patine(d.teinte);
    },
    manuel(co,pilote){
      const e=pilote.etat;
      const differe=!rust.p65_retour_possible(!!e.sportRust,!!(e.recuperation||e.accident||e.degats?.casse),e.attenteRust);
      B.course.replacer(co,pilote,differe);
      e.blocageRust=0;
      if(differe){
        e.immunite=0;
        e.recuperation={cause:'choc',t:e.attenteRust};
        if(e._physx)e._physx.poseAttente=null;
      }
    },
    pas(co,pilote,cmd,dt,ev){
      const e=pilote.etat;
      if(!e.sportRust)return null;
      charger(e.degats);
      v[32]=e.attenteRust;v[33]=e.blocageRust;
      v[34]=+(co.phase==='course'||co.phase==='arrivee');
      v[35]=+!!(pilote.abandon||pilote.fini||e.epave);
      v[36]=+!!e.stands;v[37]=+(e.carburant===0);
      v[38]=+!!pilote.distant;
      v[39]=+!!(e.recuperation||e.accident||e.reparation);
      v[40]=e.immunite;v[41]=+!!e.saut;
      v[42]=+(e.feu>0&&!e.feuChoc);
      v[43]=cmd.gaz??0;v[44]=cmd.frein??0;v[45]=e.rapport;v[46]=e.v;
      const action=rust.p65_secours(dt);
      e.attenteRust=v[32];e.blocageRust=v[33];
      switch(action){
        case 0:return null;
        case 1:
          e.recuperation??={cause:'choc'};
          e.recuperation.t=v[32];e.v=e.gaz=e.omega=0;e.frein=1;
          return ev;
        case 2:{
          const vitesse=v[34],protection=v[35],reparer=!!v[36];
          appliquer(e.degats);
          const retour=B.conduite.replacer(e,co.c,true);
          if(reparer)Object.assign(e,{feu:0,feuChoc:false,chauffe:0,brasier:0,integriteMoteur:1});
          e.v=vitesse;e.immunite=protection;e.relanceRust=vitesse;
          return retour;
        }
        default:throw Error('Action de secours p65 inconnue');
      }
    },
    filtrer(ph,groupe){
      const e=ph.e;
      if(!e.sportRust)return;
      const temporaire=!!rust.p65_filtre(e.immunite,e.attenteRust);
      if(temporaire!==!!ph.masqueRust){
        ph.world.masquesBitume(ph.id,groupe,v[0],v[1]);
        ph.masqueRust=temporaire;
      }
    }
  };
  B.physiqueRust={
    zone(ph,imp){
      pression(imp);chassis(ph,8);rust.p65_zone();
      return {zone:zones[v[0]],front:!!v[1],cote:v[2],oblique:v[3],roue:v[4]<0?undefined:v[4]};
    },
    collisions(p,ev){
      p.impacts.clear();
      const contacts=p.world.contacts;
      if(!contacts?.enabled)return;
      const cle=(a,b)=>a<b?a+':'+b:b+':'+a;
      const voitures=new Set(),solides=new Set();
      // Les objets PhysX appartiennent à l'hôte. Seul leur instantané est
      // communiqué au solveur. Un pas peut comporter plusieurs lots.
      if(contacts.count){
        rust.p65_debut();
        let k=0;
        for(let i=0;i<contacts.count;i++){
          const c=contacts.points[i],a=c.a,b=c.b;
          if(!p.byId.has(a)&&!p.byId.has(b))continue;
          for(const id of [a,b]){
            if(p.byId.has(id))voitures.add(id);
            if(p.solids.acteurs.has(id))solides.add(id);
          }
          const key=cle(a,b);
          v.set([a,b,c.ix,c.iy,c.iz,c.x,c.y,c.z,c.nx,c.ny,c.nz,p.collisions.get(key)??-Infinity,p.envols.get(key)??-Infinity],13*k++);
          if(k===19){rust.p65_points(k);actualiser();k=0;}
        }
        if(k){rust.p65_points(k);actualiser();}
      }
      if(voitures.size){
        for(const id of voitures){
          const ph=p.byId.get(id),e=ph.e;
          if(e.degats)charger(e.degats);
          v.set([+!!e.degats,e.psi,e.beta,e.immunite,e.recuperation?.t??-1,
            +!!e.derive.actif,e.turbo.reste,+!!e.auRail,+!!ph.v.joueur,ph.mass],17);
          chassis(ph,32);rust.p65_voiture(id);actualiser();
        }
        for(const id of solides){
          const s=p.solids.acteurs.get(id),genre=s.genre||'';
          if(genre.length>v.length)throw Error('Genre de solide hors format p65');
          for(let j=0;j<genre.length;j++)v[j]=genre.charCodeAt(j);
          rust.p65_solide(id,s.groupe,genre.length);actualiser();
        }
        rust.p65_resoudre(p.temps,p.pas);actualiser();
        const r=new Float64Array(rust.memory.buffer,rust.p65_resultat(),rust.p65_taille());
        const pilote=a=>p.byId.get(a).v.id;
        let j=0;
        while(j<r.length){
          const action=r[j++],a=r[j++];
          switch(action){
            case 1:p.world.setVelocity(a,r.subarray(j,j+3));j+=3;break;
            case 2:p.world.setAngularVelocity(a,r.subarray(j,j+3));j+=3;break;
            case 3:{
              const mem=p.co._obstacleMemo||(p.co._obstacleMemo=[]),id=pilote(a);
              (mem[id]||(mem[id]=new Map())).set(r[j++],r[j++]);break;
            }
            case 4:{
              const b=r[j++],key=cle(a,b);
              p.impacts.set(key,{A:p.byId.get(a),C:p.byId.get(b),a,b,
                x:r[j++],y:r[j++],z:r[j++],poids:r[j++],px:r[j++],py:r[j++],pz:r[j++],
                nx:r[j++],ny:r[j++],nz:r[j++]});
              if(r[j++])p.collisions.set(key,p.temps);
              if(r[j++])p.envols.set(key,p.temps);
              break;
            }
            case 5:ev.push({type:'envol',id:pilote(a),cible:pilote(r[j++]),force:r[j++],roue:r[j++]});break;
            case 6:ev.push({type:'contact',a:pilote(a),b:pilote(r[j++]),force:r[j++]});break;
            case 7:{
              const force=r[j++],obstacleId=r[j++];
              ev.push({type:'choc',id:pilote(a),force,obstacle:p.solids.acteurs.get(obstacleId)?.genre||'debris',obstacleId});break;
            }
            case 8:ev.push({type:'roue',roue:r[j++],id:pilote(a)});break;
            case 9:ev.push({type:'casse',force:r[j++],cote:r[j++],avant:!!r[j++],id:pilote(a)});break;
            case 10:ev.push({type:'turboCoupe',id:pilote(a)});break;
            case 11:ev.push({type:'deriveAnnulee',id:pilote(a)});break;
            case 12:ev.push({type:'retour',id:pilote(a)});break;
            case 13:ev.push({type:'choc',id:pilote(a),force:r[j++]});break;
            default:throw Error('Réponse p65 inconnue');
          }
        }
        for(const id of voitures){
          const ph=p.byId.get(id),e=ph.e;
          rust.p65_etat(id);
          e.auRail=!!v[17];
          if(v[18]<0)continue;
          e.choc=v[18];
          if(e.degats)appliquer(e.degats);
          const arret=v[19]>=0&&!e.recuperation;
          if(arret)Object.assign(e,{v:v[23],gaz:0,frein:v[24],regime:v[22],psi:v[21],omega:0,beta:0,saut:null,
            accident:null,reparation:null,bond:0,bondT:0,glisse:0,immunite:0,freinRecul:0,recuperation:{t:v[19],cause:'choc'}});
          if(arret||ph.v.joueur)Object.assign(e.turbo,{reste:0,niveau:0,parfait:false,duree:0,ecoule:0,poussee:0});
          if(e.derive.actif&&!v[20])Object.assign(e.derive,{actif:false,sens:0,duree:0,charge:0,niveau:0,palier:0,fenetre:0,
              qualite:0,contre:0,perte:0,grace:0,relache:0,verrou:true});
        }
      }
      if(p.pas%120===0)for(const m of [p.collisions,p.envols])for(const [key,t] of m)if(p.temps-t>2)m.delete(key);
    }
  };
  B.degats={
    PARAMS:Object.freeze({adherPar:.0025,adherMin:.92,traineePar:.002,traineeMax:1.08,chocRoue:20,chocCasse:30,roueReparation:0,urgenceAdher:.96}),
    get NOMS_ROUES(){return B.pneus.NOMS_ROUES;},creer,choc,avaries,
    reparer(d){Object.assign(d,creer());},
    reparerUrgence(d){charger(d);rust.p65_degats(2);d.roues=[];return appliquer(d);},
    sante(d){if(!d)return 1;charger(d);return rust.p65_degats(3);},
    chiffrerService(d){if(!d)return 0;charger(d);return rust.p65_degats(4);},
    uneRouePerdue(d){charger(d);return !!rust.p65_degats(5);}
  };
})(globalThis.BITUME=globalThis.BITUME||{});
