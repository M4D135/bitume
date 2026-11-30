// Parcours d'un détour du Grand Huit avec le solveur PhysX sur les triangles de collision du décor.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chargerPhysX } from './helpers/physx-runtime.mjs';
const require = createRequire(import.meta.url);
for (const f of ['circuit','rallye','conduite','degats','contacts','obstacles','course','solides-physx','physique','carene','decor','reseau']) require('../src/'+f+'.js');
const B=globalThis.BITUME, X=globalThis.FPhysX=await chargerPhysX(), c=B.circuit.creer(359,{partition:'grand-huit'});
const chemin=B.rallye.installer(c).chemins[0], decor=B.decor.construire(c,{qualite:'low',vegetation:false});
const dt=1/120, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ramener=a=>Math.atan2(Math.sin(a),Math.cos(a));
for (const [vehicule,meteo,sol,vise] of [['205',{pluie:.75},'boue',10],['f1',{neigeSol:.65},'neige',5]]) {
  B.meteo={actuel:meteo};
  const co=B.course.creer(c,{mode:'chrono',vehicule,rivaux:0}), e=co.joueur.etat;
  const physique=B.physique.installer(co,decor), ph=e._physx;
  try {
    if(sol==='neige') e.pneus='neige';
    e.s=chemin.debut; e.d=chemin.cote*(B.circuit.largeurA(c,e.s,chemin.cote)-1.7);
    e.psi=e.beta=0; e.v=6; B.physique.repositionner(co);
    let dernierS=e.s, derniereTerre=0, ecart=0, nombre=0, distanceInitiale=e.distance, freine=false, reseauVerifie=false;
    for(let i=0;i<160/dt && e.s<chemin.fin+12;i++){
      B.physique.avant(co,dt,false);
      const s=e.s, suivant=s+Math.max(4,Math.abs(e.v)*.8)*(chemin.longueur/chemin.distance);
      let x,z;
      if(suivant < chemin.fin) ({x,z}=B.rallye.point(c,chemin,suivant));
      else {
        const a=B.circuit.point(c,suivant,chemin.cote*(B.circuit.largeurA(c,suivant,chemin.cote)-1.7));
        x=a[0];z=a[2];
      }
      const erreur=ramener(Math.atan2(z-ph.z,x-ph.x)-ph.cap), distance=Math.hypot(x-ph.x,z-ph.z);
      const courbure=2*Math.sin(erreur)/Math.max(2,distance);
      const cmd={gaz:clamp(.45+(vise-e.v)*.5,0,1),frein:clamp((e.v-vise-1)*.4,0,1),
        volant:clamp(B.conduite.volantPour(e,courbure),-1,1),boite:'auto',aide:.2,guidage:0};
      if(vehicule==='f1') {
        cmd.directionDirecte=true;cmd.volant=clamp(Math.atan(ph.wheelbase*courbure)/.36,-1,1);
        cmd.aide=.8;cmd.gaz=Math.min(cmd.gaz,.65);
      }
      if(vehicule==='205' && ph.rallye && !freine && s>chemin.debut+chemin.longueur*.35){ cmd.freinMain=true;freine=true; }
      B.conduite.pas(e,cmd,c,dt); B.physique.pas(co,dt,[]);
      assert(Math.abs(e.s-dernierS)<8,'rupture de progression '+(e.s-dernierS)); dernierS=e.s;
      if(s>chemin.debut+35 && s<chemin.fin-35) {
        assert.equal(ph.rallye?.chemin,chemin,'identité du chemin au mètre '+s);
        ecart=Math.max(ecart,Math.abs(ph.rallye.d));
        if(!reseauVerifie && s>chemin.debut+chemin.longueur*.4) {
          const paquet=B.reseau.emballer(600,[co.joueur]), distant=B.reseau.deballer(paquet).voitures[0];
          const predit=B.reseau.prolonger(distant,.08,c);
          const x=ph.x+ph.velocity[0]*.08,z=ph.z+ph.velocity[2]*.08;
          assert(Math.hypot(predit.xRallye-x,predit.zRallye-z)<1e-6);
          assert(Math.abs(predit.s-B.rallye.projeter(c,x,z,ph.y).s)<1e-5);
          reseauVerifie=true;
        }
        if(ph.contacts.every(w=>w.surface==='terre' && w.load>0)){assert.equal(e.solRallye,sol);nombre++;}
        derniereTerre=Math.max(derniereTerre,e.salissure);
      }
    }
    assert(e.s>=chemin.fin+12,'la voiture atteint la route de sortie, dernier s='+e.s);
    assert.equal(ph.rallye,null); assert.equal(e.repositionnements,0);
    assert(reseauVerifie && nombre>600 && derniereTerre>.2 && ecart<chemin.largeur/2);
    assert(e.distance-distanceInitiale>chemin.distance*.92,'distance effectivement parcourue sur le détour');
    console.log(vehicule,sol,Math.round(e.distance-distanceInitiale)+' m',nombre+' pas à quatre appuis sur terre',ecart.toFixed(2)+' m d’écart maximal');
  } finally { B.physique.liberer(co); }
}
X.dispose();
