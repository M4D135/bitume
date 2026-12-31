// Remplace le solveur des contacts et le module de dégâts dans les
// ressources déjà exportées par le jeu, sans modifier la maquette de référence.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const [,,bitume,wasm,ressources,dest]=process.argv
const binaire=readFileSync(wasm),module=new WebAssembly.Module(binaire)
assert.deepEqual(WebAssembly.Module.imports(module),[])
for(const nom of ['p65_geometrie_tampon','p65_geometrie','p65_nez','p65_patine','p65_secours','p65_profil','p65_retour_possible','p65_filtre','p65_charges','p65_efforts','p65_traces','p65_volant','p65_filtres','p65_moteur','p65_adherence','p65_soleil','p65_usure','p65_pneus','p65_identite','p65_degats','p65_debut','p65_points','p65_voiture','p65_solide','p65_resoudre','p65_etat','p65_resultat','p65_taille','p65_zone','p65_tampon']){
  assert(WebAssembly.Module.exports(module).some(e=>e.name===nom))
}
const geometrie=readFileSync(new URL('../bitume-p65/geometrie.js',import.meta.url),'utf8')
const pont=readFileSync(new URL('../bitume-p65/liaison.js',import.meta.url),'utf8').replace('__MODULE_P65__',binaire.toString('base64'))
.replace('/* GEOMETRIE_FERRO */',()=>geometrie+'\n  installerGeometrie(B,rust,actualiser);')
assert(pont.includes('installerGeometrie(B,rust,actualiser);'))
const source=nom=>readFileSync(resolve(bitume,'src',nom+'.js'),'utf8')
const fichier='physique-p65.js'
const original=readFileSync(resolve(ressources,fichier),'utf8')
const physique=source('physique')
const a=physique.indexOf('const PA_ROUE ='),b=physique.indexOf('// X3, mission',a)
assert(a>=0&&b>a)
const fonctions=physique.slice(a,b)
const pneus=source('pneus')
const i=pneus.indexOf('  function borner('),j=pneus.indexOf('  function identifiant(')
const k=pneus.indexOf('  function melanger('),l=pneus.indexOf('  function creerEtat(')
const m=pneus.indexOf('  function normaliserEtat('),n=pneus.indexOf('  B.pneus = Object.freeze(')
assert(i>0&&i<j&&j<k&&k<l&&l<m&&m<n)
const pneusRust=pneus.slice(0,i)+pneus.slice(j,k)+`  function etatNeuf(type,id,service,roues){
    id=id&&typeof id==='object'?id:{};
    return B.pneusRust(type,identifiant(id.seance),identifiant(id.voiture),service,roues);
  }
`+pneus.slice(l,m)+`  function normaliserEtat(source,id={}){
    if(typeof source==='string')return creerEtat(source,id);
    source=source&&typeof source==='object'?source:{};
    return etatNeuf(source.pneus,id,source.servicePneus,Array.isArray(source.etatPneus)?source.etatPneus:[]);
  }
`+pneus.slice(n)
const usure=source('usure-pneus')
const borne=usure.indexOf('  function borne('),exclu=usure.indexOf('  function exclu(')
const action=usure.indexOf('  // distanceSignee'),fin=usure.indexOf('  B.usurePneus =')
assert(borne>0&&borne<exclu&&exclu<action&&action<fin)
const usureRust=usure.slice(0,borne)+usure.slice(exclu,action)+`  function pas(e,dt,d,eau=0,neige=0,frais=true,sol=e?.surface){
    return B.usureRust(e,dt,d,eau,neige,frais,sol,exclu(e));
  }
`+usure.slice(fin)
const soleil=source('soleil')
const debut=soleil.indexOf('  const DECLINAISONS'),angles=soleil.indexOf('  // « Jour »'),publication=soleil.indexOf('  B.soleil =')
assert(debut>=0&&debut<angles&&angles<publication)
const soleilRust=`(function(B){
  'use strict';
`+soleil.slice(debut,angles)+`  const saisons=Object.keys(DECLINAISONS),themes=Object.keys(LATITUDES);
  const index=(table,nom)=>{const i=table.indexOf(nom);return i<0?table.length:i};
  function declinaison(latitude,saison){
    return B.astreRust(0,latitude,index(saisons,saison))[0];
  }
  function coucher(latitude,decl){return B.astreRust(1,latitude,decl)[0];}
  function angleJour(latitude,decl){return B.astreRust(1,latitude,decl)[1];}
  function angleSoir(latitude,decl){return B.astreRust(1,latitude,decl)[2];}
  function ciel(latitude,decl,angle){
    const t=B.astreRust(2,latitude,decl,angle);
    return {hauteur:t[0],azimut:t[1]};
  }
  function lieu(circuit,theme,reference){
    const id=circuit?.id,cap=circuit?.cap?.[0];
    const t=B.astreRust(3,index(themes,theme),id==='marseille'?1:id==='forets-du-pacifique'?2:0,
      Number.isFinite(cap)?cap:NaN,Array.isArray(reference)?[reference[0],reference[2]]:[0,0]);
    return Object.freeze({latitude:t[0],nord:t[1]});
  }
  function course(ou,saison){
    const t=B.astreRust(4,ou.latitude,ou.nord,index(saisons,saison));
    const donnees=[t[0],t[1],t[2],t[3]];
    function direction(op,sortie,u){
      const v=B.astreRust(op,ou.latitude,ou.nord,u,donnees);
      sortie[0]=v[0];sortie[1]=v[1];sortie[2]=v[2];return sortie;
    }
    return Object.freeze({lieu:ou,saison,jour:[t[4],t[5],t[6]],soir:[t[7],t[8],t[9]],
      trajet:(sortie,u)=>direction(5,sortie,u),reel:u=>direction(6,[0,0,0],u)});
  }
`+soleil.slice(publication)
const conduite=source('conduite')
let conduiteRust=conduite
function traduire(debut,fin,texte){
  const i=conduiteRust.indexOf(debut),j=conduiteRust.indexOf(fin,i+1)
  assert(i>0&&j>i,debut)
  conduiteRust=conduiteRust.slice(0,i)+texte+conduiteRust.slice(j)
}
traduire('    const POUSSEE =','    const NR =','')
traduire('    const valeurUnite =','    function eauSurPiste',`    function adherencePneus(t,s,u=0){return B.adherenceRust(0,t,s,u);}
    function pneusConseilles(s){return B.pneus.TYPES[B.adherenceRust(1,null,s)];}
`)
traduire('    function adherenceVoiture(','    function cap(',`    function adherenceVoiture(e,s){return B.adherenceRust(2,e.pneus,s,0,e);}

`)
traduire('    function lacher(','    function changer(','')
traduire('    function retenir(','    function transmis(',`    function retenir(e,gaz,dt,ev){
      B.moteurRust(e,null,0,0,'piste',true,dt,gaz,ev);
      e.omega=e.psi=e.alat=e.along=e.chargeX=e.chargeY=0;
      e.glisse=e.glisseAv=e.glisseAr=e.sousVirage=e.patinage=e.blocage=0;
    }

`)
traduire('      // Dérive au bouton','      // Vitesses dans le repère',`      const traction=B.moteurRust(etat,cmd,k,frein,surf,enPiste,dt,gaz,ev);
      const aMot=traction[44],embrayage=traction[45],bd=traction[46],bt=traction[47];
      const sensD=traction[48],envTurbo=traction[49],aTurbo=etat.turbo.poussee;

`)
conduiteRust=conduiteRust.replace('const ph = etat._physx, dr = etat.derive, m =','const ph = etat._physx, m =')
assert(!conduiteRust.includes('piloterDerive('))

traduire('      // Charges : statique','      const muRoue =',`      // Charges : statique, transferts et contacts.
      const charges=B.chargesRust(etat,ph,m,v);
      const R=etat.roues,fzAv=charges[4],fzAr=charges[5],appui=charges[6];
`)
traduire('      // Forces dans le repère de la caisse','        ph.controle =',`      // Forces dans le repère de la caisse
      const forces=B.effortsRust(etat,dg,surf,m,fxAv,fyAv,fxAr,fyAr,u,w,delta);
      let fx=forces[2],fy=forces[3];
      const axPneus=forces[4],ayPneus=forces[5],mz=forces[8];
      if (ph) {
        ph.forces.avant[0]=forces[0];ph.forces.avant[1]=forces[1];
        ph.forces.arriere[0]=fxAr;ph.forces.arriere[1]=fyAr;
        ph.forces.resistance[0]=forces[6];ph.forces.resistance[1]=forces[7];ph.forces.appui=appui;
`)
traduire('      const distancePneus = Math.abs(etat.v) * dt;', '    // Volant (part',`      // Glisse par essieu et par roue, dépôt et usure.
      const traces=B.tracesRust(etat,dt,chaussee.grele,alphaAv,alphaAr,fzAv,fzAr);
      const depot=traces[8],distanceUsure=traces[9];
      if((surf==='piste'||surf==='vibreur')&&depot>0)B.chaussee.deposerGomme(c,etat.s,etat.d,depot);
      if(B.usurePneus)B.usurePneus.pas(etat,dt,distanceUsure,chaussee.eau,chaussee.neige);
    }

`)
traduire('    function volantPour(', '    function poserAttitude(',`    function volantPour(etat,kp){
      return B.volantRust(etat.v,etat.capAv,kp);
    }

`)
// Les hôtes de BITUME continuent à piloter PhysX. Le module Rust décide du
// niveau de dégâts, des délais, de la réparation et des groupes de contact.
// Chaque point de raccord doit être unique dans la révision témoin.
function raccorder(texte,avant,apres){
  assert.equal(texte.split(avant).length,2,'Raccord p65 introuvable ou ambigu : '+avant)
  return texte.replace(avant,()=>apres)
}
conduiteRust=raccorder(conduiteRust,'function replacer(etat,c) {','function replacer(etat,c,secoursRust=false) {')
conduiteRust=raccorder(conduiteRust,'if(degats&&B.degats)B.degats.reparerUrgence(degats);','if(!secoursRust&&degats&&B.degats)B.degats.reparerUrgence(degats);')
const depart=readFileSync(resolve(bitume,'natif/macos/physique/course.js'),'utf8')
let departRust=raccorder(depart,'    if(enLigne)co.meteo=meteo;',`    if(enLigne)co.meteo=meteo;
    for(const pilote of co.voitures)B.secoursRust.inscrire(pilote,niveau,!!enLigne);`)
departRust=raccorder(departRust,'    B.course.replacer(co,v);','    B.secoursRust.manuel(co,v);')
departRust=raccorder(departRust,'new Float64Array(VIB + 4 * TAILLE_VIB)','new Float64Array(VIB + 4 * TAILLE_VIB + 24)')
departRust=raccorder(departRust,'      table[k+39]=v.meilleur??0;',`      table[k+39]=v.meilleur??0;
      B.secoursRust.afficher(e.degats,table,VIB+4*TAILLE_VIB+2*i);`)
const course=source('course')
let courseRust=raccorder(course,'if (!w.abandon && ejectionPour(course, w))','if (w.etat.ejectionRust!==false && !w.abandon && ejectionPour(course, w))')
courseRust=raccorder(courseRust,'      const service = v.etat.stands;',`      const commandePilote=cmd;
      const service = v.etat.stands;`)
courseRust=raccorder(courseRust,'const debut = ev.length, rendus = B.conduite.pas(v.etat, cmd, c, dt, retenue, ev);',
  'const debut = ev.length, rendus = B.secoursRust.pas(course,v,commandePilote,dt,ev) ?? B.conduite.pas(v.etat, cmd, c, dt, retenue, ev);')
courseRust=raccorder(courseRust,'function replacer(course,v=course.joueur) {','function replacer(course,v=course.joueur,differe=false) {')
courseRust=raccorder(courseRust,'const ev=B.conduite.replacer(v.etat,c);','const ev=B.conduite.replacer(v.etat,c,differe);')
let physiqueRust=raccorder(physique,'const p = poseDepart(ph); ph.world.setPose(ph.id, p); ph.world.setVelocity(ph.id, [0, 0, 0]); ph.world.setAngularVelocity(ph.id, [0, 0, 0]);',
`const p = poseDepart(ph); ph.world.setPose(ph.id,p);
    if(ph.e.relanceRust){
      lancerSurSol(ph,p,ph.e.relanceRust);
      ph.e.relanceRust=0;
    }else ph.world.setVelocity(ph.id,[0,0,0]);
    ph.world.setAngularVelocity(ph.id,[0,0,0]);`)
physiqueRust=raccorder(physiqueRust,'        appliquer(ph, dt);',`        B.secoursRust.filtrer(ph,VOITURE);
        if(ph.e.attenteRust){
          ph.poseAttente??=ph.pose.slice();
          ph.world.setVelocity(ph.id,[0,0,0]);
          ph.world.setAngularVelocity(ph.id,[0,0,0]);
        }else{
          ph.poseAttente=null;
          appliquer(ph, dt);
        }`)
physiqueRust=raccorder(physiqueRust,'      lecture(ph); ph.e.auRail = false;',`      if(ph.poseAttente){
        ph.world.setPose(ph.id,ph.poseAttente);
        ph.world.setVelocity(ph.id,[0,0,0]);
        ph.world.setAngularVelocity(ph.id,[0,0,0]);
      }
      lecture(ph); ph.e.auRail = false;`)
physiqueRust=raccorder(physiqueRust,fonctions,'const {collisions}=B.physiqueRust;\n  ')
const insertion='    setVelocity:function(id,vel){'
const liaisonPhysX=`    masquesBitume:function(id,groupe,caisse,roues){
      _alive(this);
      const corps=this._bodies.get(id), filtre=new P.PxFilterData(groupe,caisse,0,0);
      try{
        for(let i=0;i<corps.shapes.length;i++){
          filtre.set_word1(i===0?caisse:roues);
          corps.shapes[i].setSimulationFilterData(filtre);
        }
        this._scene.resetFiltering(corps.actor);
      }finally{P.destroy(filtre);}
    },
`+insertion
let resultat=original
for(const [avant,apres] of [[conduite,conduiteRust],[pneus,pneusRust],[usure,usureRust],[soleil,soleilRust],[source('carene'),pont],[source('degats'),''],[physique,physiqueRust],[course,courseRust],[depart,departRust],[insertion,liaisonPhysX]]){
  resultat=raccorder(resultat,avant,apres)
}
mkdirSync(dest,{recursive:true})
writeFileSync(resolve(dest,fichier),resultat)
writeFileSync(resolve(dest,'liaison-p65.js'),pont)
// Le même binaire alimente l'export hors ligne et la simulation.
writeFileSync(resolve(dest,'carene-p65.js'),`(function(B){
${geometrie}
const octets=Uint8Array.from(atob('${binaire.toString('base64')}'),c=>c.charCodeAt(0));
installerGeometrie(B,new WebAssembly.Instance(new WebAssembly.Module(octets),{}).exports,()=>{});
})(globalThis.BITUME=globalThis.BITUME||{});`)
writeFileSync(resolve(dest,'pneus-p65.js'),pneusRust+'\n'+pont+'\n'+usureRust+'\n'+soleilRust)
writeFileSync(resolve(dest,'conduite-p65.js'),conduiteRust)
console.log('BITUME p65, module Rust',binaire.length,'octets, aucun import, dix remplacements vérifiés')
