// Mesures sur les triangles et les articulations réellement affichés dans la F1.
import assert from 'node:assert/strict';
import test from 'node:test';
import {preparerBanc} from '../tools/qualification/pilote-thorax.mjs';
import {surface,trianglesObjet,mesurerContacts} from '../tools/qualification/pilote-surfaces.mjs';

const {V,contexte,modele,maillages}=preparerBanc(), M=contexte.BITUME.main;
const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:20,pilote:{volant:0,rapportAvant:2,rapport:3,passage:1}};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0)/Math.hypot(...a)/Math.hypot(...b))))*180/Math.PI;

test('les manchettes des gants partagés enveloppent le poignet et suivent le départ de la manche',()=>{
 let maximum=0,neutre=0;
 for(const [detail,indice] of [['complet',0],['moyen',6],['simple',2]])for(let n=0;n<=100;n++){
  ev.pilote.volant=-1+n/50;const sortie=[];V.poser(modele,ev,sortie,{detail});
  const R=modele.objetsRendu.pilote,A=R.articulations;
  for(let h=0;h<2;h++){
   const j=h*9,k=h?1:-1,main=R.habitacle.mains[h],piece=R.variantes[indice].pieces.find(p=>p.role==='gant-'+h+'-0');
   assert(piece && sortie.includes(piece.objet));
   assert.equal(piece.objet.shape,M.peauCourse(k,0).shape);
   const poignet=Array.from(A.slice(j+6,j+9)), axe=V.mul(V.euler(...piece.objet.r),[Math.cos(.64),-Math.sin(.64),0]);
   const raccord=main.boules[0].o.map((v,i)=>v-poignet[i]), cassure=angle(axe,raccord);
   maximum=Math.max(maximum,cassure);if(n===50)neutre=Math.max(neutre,cassure);
   // os avant-bras 0,27 (articulationPilote : haut .33, avant .27 depuis le lot cockpit-b du 10/12/2026) ;
   // la distance coude-poignet est exactement l'os, mesurée < 1e-9 aux 21 braquages par cockpit-bras.
   assert(Math.abs(Math.hypot(...Array.from(A.slice(j+3,j+6),(v,i)=>v-poignet[i]))-.27)<1e-8);
   if(indice===0 && n%25===0) {
    const gant=surface(trianglesObjet(piece.objet,maillages,V));
    const manche=R.variantes[indice].pieces.find(p=>p.source===main.tubes[0]);
    assert(mesurerContacts(trianglesObjet(manche.objet,maillages,V),gant).croisement,'la manche rejoint la manchette rendue');
   }
  }
 }
 console.log(JSON.stringify({angleNeutreMaxDeg:neutre,angleCourseMaxDeg:maximum}));
 assert(maximum<18 && neutre<6,'angle de raccord manchette/manche : '+JSON.stringify({maximum,neutre}));
});
