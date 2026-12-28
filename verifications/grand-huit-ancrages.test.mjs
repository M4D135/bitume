// Régression de la cabane volante et des dessous ouverts du saut : géométrie
// réellement cuite dans PhysX, passage inférieur et envol des deux véhicules.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {chargerPhysX} from './helpers/physx-runtime.mjs';
const require=createRequire(import.meta.url);
for (const f of ['circuit','conduite','degats','contacts','obstacles','course','solides-physx','physique','carene','saisons','decor']) require('../src/'+f+'.js');
const B=globalThis.BITUME;
globalThis.FPhysX=await chargerPhysX();
const c=B.circuit.creer(359,{partition:'grand-huit'});
let rayons=0, postes=0;
for (const [qualite,saison] of [['low','ete'],['high','hiver']]) {
  const decor=B.decor.construire(c,{qualite,saison,organique:true,vegetation:false});
  const co=B.course.creer(c,{mode:'chrono',rivaux:0}), p=B.physique.installer(co,decor);
  try {
    const objets=decor.lots.flatMap(l=>l.objets), cabanes=objets.filter(o=>o.collision==='cabane');
    assert.equal(cabanes.length,3,'les trois postes sont conservés');
    for (const cabane of cabanes) {
      const socle=objets.find(o=>o.fondationCommissaires && o.p[0]===cabane.p[0] && o.p[2]===cabane.p[2]);
      assert(socle,'fondation sous chaque poste');
      const basCabane=cabane.p[1]-cabane.s[1]/2, hautSocle=socle.p[1]+socle.s[1]/2;
      assert(Math.abs(basCabane-hautSocle)<1e-8,'aucun jour entre poste et socle');
      const sol=p.world.raycast([socle.p[0],hautSocle+1,socle.p[2]],[0,-1,0],20,{mask:1,staticOnly:true});rayons++;
      assert(sol.hit,'sol rendu présent sous le poste');
      assert(socle.p[1]-socle.s[1]/2 <= sol.y+.03,'socle enfoui dans le terrain');
      assert(basCabane-sol.y<.35,'plancher voisin du sol, pas quatre mètres dans les airs');
      postes++;
    }
    // Les triangles de route basse restent à zéro et aucun bâtiment ne surplombe
    // sa largeur roulable, y compris là où flottait le poste à s=220 m.
    for (let ds=-35;ds<=35;ds+=2.5) for (const d of [-4.5,0,4.5]) {
      const q=B.circuit.point(c,c.croisement.bas+ds,d);
      const sol=p.world.raycast([q[0],.35,q[2]],[0,-1,0],2,{mask:1,staticOnly:true});rayons++;
      assert(sol.hit && Math.abs(sol.y)<.06,'route basse sans marche au croisement');
      const obstacle=p.world.raycast([q[0],.10,q[2]],[0,1,0],8,{mask:2,staticOnly:true});rayons++;
      assert(!obstacle.hit,'aucun poste ni toit au-dessus de la route basse');
    }
    const cap=B.circuit.echantillon(c,c.croisement.haut).cap;
    for (const sens of [-1,1]) {
      const hit=p.world.raycast([0,1.25,0],[sens*Math.cos(cap),0,sens*Math.sin(cap)],17,{mask:1,staticOnly:true});rayons++;
      assert(hit.hit && Math.hypot(hit.x,hit.z)>8 && Math.hypot(hit.x,hit.z)<12,'face de remblai fermée sous la lèvre');
    }
    for (const n of decor.nappes) for (let i=0;i<n.sommets.length;i+=13) {
      const v=n.sommets;
      assert(Math.hypot(v[i]-n.centre[0],v[i+1]-n.centre[1],v[i+2]-n.centre[2])<=n.rayon+.002,'bornes de visibilité à jour');
    }
  } finally { B.physique.liberer(co); }
}
const decor=B.decor.construire(c,{qualite:'low',vegetation:false}), dt=1/120, passages=[];
for (const kmh of [80,105]) {
  const co=B.course.creer(c,{mode:'chrono',rivaux:0}), e=co.joueur.etat;
  const p=B.physique.installer(co,decor), ph=p.voitures[0];
  try {
    e.s=c.croisement.haut-53;e.d=e.psi=e.beta=0;e.v=kmh/3.6;e.rapport=3;
    B.physique.repositionner(co);
    let air=0,maxAir=0,hauteur=0,reception=false;
    for (let i=0;i<900;i++) {
      B.physique.avant(co,dt,false);
      B.conduite.pas(e,{gaz:.42,frein:0,volant:0,boite:'auto',aide:0},c,dt);
      B.physique.pas(co,dt,[]);
      if (!ph.groundCount) {air+=dt;maxAir=Math.max(maxAir,air);} else {
        if (air>.2 && e.s>c.croisement.reception-ph.wheelbase && ph.contacts.some(w=> {
          if (!(w.load>0 && w.surface==='piste')) return false;
          const q=B.physique.projeter(c,w.point[0],w.point[2],e.s,{},w.point[1]);
          return q.s>c.croisement.reception-2 && Math.abs(w.point[1]-B.circuit.point(c,q.s,q.d)[1])<.08;
        })) reception=true;
        air=0;
      }
      if (Math.abs(e.s-c.croisement.haut)<2) hauteur=Math.max(hauteur,ph.y);
      if (e.s>c.croisement.haut+110) break;
    }
    assert(maxAir>.25 && hauteur>2.2 && reception,JSON.stringify({kmh,maxAir,hauteur,reception,s:e.s}));
    passages.push({kmh,vol:maxAir,hauteur,reception});
  } finally { B.physique.liberer(co); }
}
// Un départ sans élan manque réellement le saut. Le rival doit revenir
// avant la rampe et franchir le mur en conduisant, sans tour gagné.
for (const depart of [c.croisement.envol-3, c.croisement.bas-35]) {
  const bas=depart>c.croisement.haut;
  const co=B.course.creer(c,{mode:'course',rivaux:1,difficulte:0,graine:777});
  co.phase='course';co.feux.vert=true;co.temps=20;
  const rival=co.voitures[1],e=rival.etat;
  Object.assign(e,{s:depart,d:0,v:bas?25:0});
  Object.assign(co.joueur.etat,{s:c.croisement.haut+340,d:0,v:0});
  B.physique.installer(co,decor);
  try {
    let tombe=false,retours=0;
    const fin=(bas?c.croisement.bas:c.croisement.reception)+50;
    for(let i=0;i<1200&&e.s<fin;i++){
      const ev=B.course.pas(co,{gaz:0,frein:1,volant:0,boite:'auto'},dt);
      if(e.s>c.croisement.envol&&e.s<c.croisement.reception&&e.y<2)tombe=true;
      if(ev.some(x=>x.type==='retour'&&x.id===rival.id)){
        retours++;
        assert(e.s<c.croisement.envol-40 && !rival.tourValide,'retour en amont et tour invalidé');
      }
    }
    assert.equal(tombe,!bas);assert.equal(retours,bas?0:1);
    assert(e.s>=fin&&rival.tours===0,'le rival franchit le croisement sans changer de tour');
  } finally {B.physique.liberer(co);}
}
// Deux retours simultanés alors qu'une troisième voiture circule à l'endroit
// prévu. Ni superposition des châssis, ni gain de terrain ou de tour.
{
  const co=B.course.creer(c,{mode:'course',rivaux:2,graine:777});
  const [a,b,occupant]=co.voitures;
  const s=c.croisement.envol-55;
  Object.assign(occupant.etat,{s,d:0});
  Object.assign(a.etat,{s:c.croisement.haut,d:0});
  Object.assign(b.etat,{s:c.croisement.envol-1,d:1});
  B.physique.installer(co,decor);
  try {
    const avant=occupant.etat.s;
    for(const v of [a,b]){
      const passages=v.passages;
      Object.assign(v.ia,{degagement:1,degagementEssais:2,bloque:1,cible:occupant.id,decalDep:3});
      B.course.replacer(co,v);
      assert.equal(v.ia.degagement,0);assert.equal(v.ia.degagementEssais,0);
      assert.equal(v.ia.cible,-1);assert.equal(v.ia.decalDep,0);
      assert.equal(v.passages,passages);
      assert(!v.tourValide && v.etat.s<s && v.etat.s>0);
      assert(co.voitures.every(o=>o===v||Math.abs(o.etat.s-v.etat.s)>=6));
    }
    assert.equal(occupant.etat.s,avant);
    a.etat.s=c.croisement.bas;
    B.course.replacer(co,a);
    assert.equal(a.etat.s,c.croisement.bas);
  } finally {B.physique.liberer(co);}
}
console.log(JSON.stringify({rayons,postes,passages}));
console.log('Grand Huit : postes ancrés, deux fronts fermés, voie basse libre et deux sauts PhysX valides.');
