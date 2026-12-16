// Témoins positifs et négatifs sur le vrai modèle candidat, sans modifier voiture.js.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {preparerBanc,trianglesThorax,epauleRendue,separerEpaule} from '../tools/qualification/pilote-thorax.mjs';
import {trianglesObjet,surface,mesurerContacts,raccordEpaule,bornes,distanceSurface,interieur} from '../tools/qualification/pilote-surfaces.mjs';

const {V,maillages,modele,empreintes}=preparerBanc(false,'ancienne');
const court=V.modele({couleur:[.8,.12,.1],combinaison:[.9,.85,.7],numero:27,robe:'maquette'});
empreintes['verifications/pilote-thorax.test.mjs']=createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex');
const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:20,pilote:{volant:0,rapportAvant:2,rapport:3,passage:1}};
const temoins={format:'bitume-temoins-thorax-reel-1',robe:'ancienne',empreintes,lod:{},negatifs:{}};
temoins.robeCourte={robe:'maquette',lod:{},negatifs:{}};
function testerRobes(nom,controle){
 for(const [voiture,mesures] of [[modele,temoins],[court,temoins.robeCourte]])
  test(nom+' ('+mesures.robe+')',()=>controle(detail=>pose(detail,voiture,mesures),mesures));
}
test.after(()=>{
 if(process.env.BITUME_RAPPORT_TEMOINS)fs.writeFileSync(process.env.BITUME_RAPPORT_TEMOINS,JSON.stringify(temoins,null,2)+'\n');
});
// Chaque témoin pose le vrai modèle. Une collision décelée au premier
// contrôle ne doit pas empêcher les témoins négatifs de s'exécuter.
function pose(detail='complet',voiture=modele,mesures=temoins){
 const sortie=[];V.poser(voiture,ev,sortie,{detail});
 const R=voiture.objetsRendu.pilote,indice={complet:0,moyen:6,simple:2}[detail];
 const pieces=R.variantes[indice].pieces;
 const thorax=surface(trianglesThorax(sortie,o=>trianglesObjet(o,maillages,V)),{fermee:true});
 mesures.lod[detail]??={topologie:thorax.topologie,bornes:bornes(thorax.triangles),epaules:[]};
 return {sortie,R,pieces,thorax};
}
function raccord(h,etat){
 const {R,pieces,sortie}=etat;
 const epaule=epauleRendue(R,h),bras=pieces.find(p=>p.role==='bras-'+h),rotule=pieces.find(p=>p.role==='epaule-'+h);
 assert(bras&&sortie.includes(bras.objet),'bras entier effectivement dessiné');
 if(rotule)assert(sortie.includes(rotule.objet),'rotule effectivement dessinée');
 const trBras=trianglesObjet(bras.objet,maillages,V);
 return {epaule,...separerEpaule(R,h,trBras,rotule&&surface(trianglesObjet(rotule.objet,maillages,V)))};
}
function echantillons(triangles){
 const points=new Map();
 for(const t of triangles)for(const p of [...t,[0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k])/3)])
  points.set(p.map(x=>Math.round(x*1e8)).join(','),p);
 return [...points.values()];
}
function penetrationSiege(triangles,thorax){
 // Un coussin peut toucher la peau. Les sommets et centres de faces ne doivent
 // pas être à l'intérieur du thorax fermé au-delà de la précision géométrique.
 return echantillons(triangles).find(p=>interieur(p,thorax)&&distanceSurface(p,thorax)>1e-8)||null;
}
testerRobes('le thorax rendu reste fermé dans les trois LOD',pose=>{
 let reference;
 for(const detail of ['complet','moyen','simple']){
  const {thorax}=pose(detail),b=bornes(thorax.triangles);
  // La combinaison couvre le bassin et le dos aux trois niveaux de détail.
  const largeur=b.hi[2]-b.lo[2];
  if(!reference)reference=b;
  assert.ok(Math.abs(largeur-(reference.hi[2]-reference.lo[2]))<1e-6,'largeur du thorax : '+detail);
 }
});
testerRobes('les enveloppes fermées des trois LOD conservent leurs bornes',pose=>{
 const reference=bornes(pose().thorax.triangles);
 for(const detail of ['moyen','simple']){
  const b=bornes(pose(detail).thorax.triangles);
  for(const cle of ['lo','hi'])for(let k=0;k<3;k++)assert(Math.abs(reference[cle][k]-b[cle][k])<1e-6,'silhouette extérieure commune : '+detail+'/'+cle+'/'+k);
 }
});
testerRobes('les deux épaules restent raccordées dans les trois LOD',(pose,temoins)=>{
 for(const detail of ['complet','moyen','simple']){
  const etat=pose(detail);
  for(let h=0;h<2;h++){
   const {epaule,bras,rotule}=raccord(h,etat);
   const r=raccordEpaule(bras,etat.thorax,{epaule,rotule});
   temoins.lod[detail].epaules.push({epaule,chaine:r.chaine,rayonRotuleMax:r.rayonRotuleMax,conforme:r.conforme});
   assert(r.conforme,'peau/rotule/humérus raccordés sans pénétration hors attache : '+detail+'/'+h);
   assert(r.rayonRotuleMax>.02&&r.rayonRotuleMax<.027,'rotule mesurée de taille réelle : '+detail);
  }
 }
});
test('une vraie manche déplacée entièrement dans le thorax est refusée sans traversée de surface',()=>{
 const complet=pose(),p=complet.pieces.find(p=>p.role==='avant-bras-1');
 assert(p&&complet.sortie.includes(p.objet));
 const epaule=epauleRendue(complet.R,1);
 // La manche entière de 27 cm doit suivre l'inclinaison du dossier pour
 // tenir dans le thorax. Sa taille et tous ses triangles restent intacts.
 const centre=[.700,.426,0],clone={...p.objet,p:centre,r:[0,0,.7]};
 const origine=mesurerContacts(trianglesObjet(p.objet,maillages,V),complet.thorax,{epaule,rayonAttache:.035});assert(!origine.horsAttache,'la manche initiale est dégagée');
 const c=mesurerContacts(trianglesObjet(clone,maillages,V),complet.thorax,{epaule,rayonAttache:.035});
 assert(!c.croisement);assert(c.entierementContenu);assert(c.horsAttache);assert(c.interieurHorsAttache);
 temoins.negatifs.mancheEnfouie={refuse:true,role:p.role,forme:p.objet.shape,taille:Array.from(p.objet.s),positionAvant:Array.from(p.objet.p),positionInjectee:centre,rotationInjectee:clone.r,
  croisement:c.croisement,entierementContenu:c.entierementContenu,interieurHorsAttache:c.interieurHorsAttache};
});
testerRobes('le dossier suit le dos rendu et aucun élément du siège ne pénètre le thorax',(pose,temoins)=>{
 for(const detail of ['complet','moyen','simple']){
  const {sortie,thorax}=pose(detail);
  const b=bornes(thorax.triangles),siege={pieces:[],jeuxDosM:[]};
  for(const nom of ['assise-pilote','siege-supports','siege-dossier','siege-stries','siege-coutures']){
   const objet=sortie.find(o=>o.shape==='bitume-'+nom);
   if(!objet){assert(!['assise-pilote','siege-supports','siege-dossier'].includes(nom),'siège porteur présent : '+detail+'/'+nom);continue;}
   const tris=trianglesObjet(objet,maillages,V),point=penetrationSiege(tris,thorax);
   assert(!point,'siège dans le thorax : '+JSON.stringify({detail,nom,point}));
   siege.pieces.push(nom);
   if(nom==='siege-dossier'){
    const points=echantillons(tris);
    for(const fraction of [.25,.55,.80]){
     const y=b.lo[1]+fraction*(b.hi[1]-b.lo[1]),bande=points.filter(p=>Math.abs(p[1]-y)<.035&&Math.abs(p[2])<.04);
     assert(bande.length,'dossier rendu continu devant le dos : '+detail+'/'+fraction);
     const jeu=Math.min(...bande.map(p=>distanceSurface(p,thorax)));siege.jeuxDosM.push(jeu);
     assert(jeu<.01,'dossier proche de la peau dans trois bandes de hauteur : '+JSON.stringify({detail,fraction,jeu}));
    }
    if(detail==='complet'){
     const avance=tris.map(t=>t.map(p=>[p[0]+.05,p[1],p[2]])),pointInjecte=penetrationSiege(avance,thorax);
     assert(pointInjecte,'le vrai dossier avancé de cinq centimètres doit être refusé');
     temoins.negatifs.dossierEnfoui={refuse:true,translation:[.05,0,0],pointInterieur:pointInjecte};
    }
   }
  }
  temoins.lod[detail].siege=siege;
 }
});
testerRobes('le vrai thorax déplacé hors de portée est refusé par le raccord géométrique',(pose,temoins)=>{
 const etat=pose(),complet={...etat,...raccord(1,etat),A:Array.from(etat.R.articulations)};
 const translation=[2,0,0],loin=surface(complet.thorax.triangles.map(t=>t.map(p=>p.map((x,k)=>x+translation[k]))),{fermee:true});
 const r=raccordEpaule(complet.bras,loin,{epaule:complet.epaule,rotule:complet.rotule});
 assert(!r.lie&&!r.conforme);const A=complet.A,j=9,d=(a,b)=>Math.hypot(A[j+a]-A[j+b],A[j+a+1]-A[j+b+1],A[j+a+2]-A[j+b+2]);
 const os=d(0,3)+d(3,6),ecart=distanceSurface(complet.epaule,loin);assert(ecart>os);
 temoins.negatifs.thoraxHorsPortee={refuse:true,translation,distanceEpaulePeauM:ecart,longueurDeuxOsM:os,raccordLie:r.lie,raccordConforme:r.conforme};
});
