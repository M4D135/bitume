// Mesures sur les triangles et les articulations réellement affichés dans la F1.
import assert from 'node:assert/strict';
import test from 'node:test';
import {preparerBanc} from '../tools/qualification/pilote-thorax.mjs';
import {surface,trianglesObjet,mesurerContacts} from '../tools/qualification/pilote-surfaces.mjs';

const {V,contexte,maillages}=preparerBanc(), M=contexte.BITUME.main;
const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:20,pilote:{volant:0,rapportAvant:2,rapport:3,passage:1}};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0)/Math.hypot(...a)/Math.hypot(...b))))*180/Math.PI;

// Le poignet se plie. Mesurer le raccord local entre l’anneau de la manche
// et l’ourlet du gant, indépendamment de la direction générale du coude.
// Les bornes de la partie évasée donnent son centre sans surpondérer les plis.
function centreOurlet(triangles,poignet,axes){
 const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
 for(const tri of triangles)for(const p of tri){
  const x=p[0]-poignet[0], y=p[1]-poignet[1], z=p[2]-poignet[2];
  for(let i=0;i<3;i++){
   const a=axes[i], d=x*a[0]+y*a[1]+z*a[2];
   if(i===0&&d<=0)break;
   min[i]=Math.min(min[i],d);max[i]=Math.max(max[i],d);
  }
 }
 assert(max[0]>.010 && max[0]<.015,'ourlet à l’intérieur des 15 mm de recouvrement');
 for(const k of [1,2])assert(max[k]>.018 && min[k]<-.018,'le gant entoure le pivot de manche');
 return max.map((v,k)=>(v+min[k])/2);
}

for(const robe of ['maquette','ancienne'])test(robe+' — les manchettes des gants partagés enveloppent le poignet et suivent le départ de la manche',()=>{
 const modele=V.modele({couleur:[.8,.12,.1],combinaison:[.9,.85,.7],numero:27,robe});
 assert.equal(!!modele.robe,robe==='maquette','carrosserie rendue : '+robe);
 let maximum=0,neutre=0;
 for(const [detail,indice] of [['complet',0],['moyen',6],['simple',2]])for(let n=0;n<=100;n++){
  ev.pilote.volant=-1+n/50;const sortie=[];V.poser(modele,ev,sortie,{detail});
  const R=modele.objetsRendu.pilote,A=R.articulations;
  for(let h=0;h<2;h++){
   const j=h*9,k=h?1:-1,piece=R.variantes[indice].pieces.find(p=>p.role==='gant-'+h+'-0');
   assert(piece && sortie.includes(piece.objet));
   assert.equal(piece.objet.shape,M.peauCourse(k,0).shape);
   const manche=R.variantes[indice].pieces.find(p=>p.role==='avant-bras-'+h);
   assert(manche?.segment && sortie.includes(manche.objet));
   const o=manche.objet, axeBras=V.euler(...o.r)[1], f=V.FORMES[o.shape.slice('bitume-'.length)];
   const poignet=Array.from(o.p,(v,i)=>v+axeBras[i]*(.27-f.centre[1]));
   for(let i=0;i<3;i++)assert(Math.abs(poignet[i]+(i===1?R.abaisse:0)-A[j+6+i])<1e-12);
   const rotation=V.euler(...piece.objet.r), c=Math.cos(.64), s=Math.sin(.64);
   const axes=[V.mul(rotation,[c,-s,0]),V.mul(rotation,[s,c,0]),rotation[2]];
   const triangles=trianglesObjet(piece.objet,maillages,V);
   const raccord=centreOurlet(triangles,poignet,axes), cassure=angle([1,0,0],raccord);
   maximum=Math.max(maximum,cassure);if(n===50)neutre=Math.max(neutre,cassure);
   // os avant-bras 0,27 (articulationPilote : haut .33, avant .27 depuis le lot cockpit-b du 10/12/2026) ;
   // la distance coude-poignet est exactement l'os, mesurée < 1e-9 aux 21 braquages par cockpit-bras.
   assert(Math.abs(Math.hypot(...Array.from(A.slice(j+3,j+6),(v,i)=>v-poignet[i]-(i===1?R.abaisse:0)))-.27)<1e-8);
   if(n%25===0) {
    const gant=surface(triangles);
    assert(mesurerContacts(trianglesObjet(manche.objet,maillages,V),gant).croisement,'la manche rejoint la manchette rendue');
   }
  }
 }
 console.log(JSON.stringify({angleNeutreMaxDeg:neutre,angleCourseMaxDeg:maximum}));
 assert(maximum<18 && neutre<6,'angle de raccord manchette/manche : '+JSON.stringify({maximum,neutre}));
});
