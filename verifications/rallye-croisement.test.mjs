// Géométrie visible et collisions du circuit en huit, du tremplin et de ses itinéraires bis.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {verifierCouloir} from './helpers/couloir-rallye.mjs';
import {chargerPhysX} from './helpers/physx-runtime.mjs';
const req = createRequire(import.meta.url);
for (const f of ['circuit','rallye','conduite','degats','contacts','obstacles','course','solides-physx','physique','carene','decor']) req('../src/'+f+'.js');
const B=globalThis.BITUME, X=globalThis.FPhysX=await chargerPhysX(), c=B.circuit.creer(359,{partition:'grand-huit'});
const plan=B.rallye.installer(c);
assert.equal(plan.chemins.length,3);
const decor=B.decor.construire(c,{qualite:'low',vegetation:false}), dt=1/120;
const co=B.course.creer(c,{mode:'chrono',vehicule:'205',rivaux:0,tours:2}), e=co.joueur.etat;
const p=B.physique.installer(co,decor), ph=p.voitures[0];
function sol(q) {
  const h=p.world.raycast([q[0],18+q[1],q[2]],[0,-1,0],40,{mask:1,staticOnly:true});
  assert(h.hit); return {y:h.y,type:B.solidesPhysX.surface(p.solids,h.body,h.faceIndex)};
}
try {
  for (const b of plan.chemins) {
    assert(Math.abs(B.rallye.axe(c,b,b.debut))<c.largeur/2 && Math.abs(B.rallye.axe(c,b,b.fin))<c.largeur/2);
    for (const u of [.15,.3,.5,.7,.85]) {
      const s=b.debut+b.longueur*u,q=B.rallye.point(c,b,s);
      assert.equal(sol([q.x,q.y,q.z]).type,'terre','rayon natif sur le chemin '+b.id+' à '+u);
      assert.equal(sol(B.circuit.point(c,s,0)).type,'piste');
    }
  }
  assert(Math.abs(sol(B.circuit.point(c,c.croisement.bas,0)).y)<.25,'route inférieure dégagée');
  for (const kmh of [80,85,95,105]) {
    e.s=c.croisement.haut-53;e.d=e.psi=e.beta=0;e.v=kmh/3.6;e.rapport=3;
    B.physique.repositionner(co);
    let air=0, maxAir=0, hauteur=0, reception=false, passage=false;
    for (let i=0;i<780;i++) {
      B.physique.avant(co,dt,false);
      const cmd={gaz:.42,frein:0,volant:0,boite:'auto',aide:0};
      B.conduite.pas(e,cmd,c,dt); B.physique.pas(co,dt,[]);
      if (!ph.groundCount) {air+=dt;maxAir=Math.max(maxAir,air);} else {
        // Le pneu avant atteint la lèvre avant le centre de la voiture. Vérifier
        // le point de contact sur le tablier pour exclure une chute sur la route basse.
        if(air>.2 && e.s>c.croisement.reception-ph.wheelbase && ph.contacts.some(w=>w.load>0 && w.surface==='piste' && w.point[1]>.75)) reception=true;
        air=0;
      }
      if (Math.abs(e.s-c.croisement.haut)<2) {passage=true;hauteur=Math.max(hauteur,ph.y);}
      if (e.s>c.croisement.haut+70) break;
    }
    console.log(JSON.stringify({kmh,maxAir,hauteur,reception,passage,s:e.s,haut:c.croisement.haut}));
    assert(passage && hauteur>2.2 && maxAir>.25 && reception,'envol et réception sur la même branche');
  }
} finally { B.physique.liberer(co); }

// Une branche de chaque tiers se détache effectivement de la route, sur les circuits
// composés comme sur la spéciale ouverte. Les rayons lisent les faces cuites.
const { catalogueJeu, creerCircuitCatalogue } = await import('../tools/qualification/circuit-catalogue.mjs');
for (const nom of ['bords','route-sans-fin','route-sans-fin-fenetre','couverts','route-des-cimes-decor','larche-relief','coniferes-alpins',
  'pietraporzio-data','argentera-data','pietraporzio','larche-vinadio-decor','marseille-decor','destinations','virages',
  'botanique','ecologie','saisons','vegetation','bosquets','baikal','batiments','lieux','lagon','ovale-forges-decor','signalisation-course','equipe-stands']) req('../src/'+nom+'.js');
function verifierMatiere(decor, neige) {
  let minimum = Infinity, maximum = 0, clair = 0, faces = 0;
  for (const n of decor.nappes) {
    if (!n.surfacesPhysX) continue;
    for (let i=0; i<n.surfacesPhysX.length; i++) if (n.surfacesPhysX[i] === 4) {
      faces++;
      for (let j=0; j<3; j++) {
        const k=n.indices[3*i+j]*13, s=n.sommets;
        assert.equal(s[k+9],25.125);
        minimum=Math.min(minimum,s[k+10]); maximum=Math.max(maximum,s[k+10]);
        if (s[k+12] > .65) clair++;
      }
    }
  }
  assert(faces > 100 && maximum > 1.6*minimum, 'pigments distincts dans les ornières et sur la couronne');
  assert.equal(clair > 0, neige, 'couverture de neige entre les traces');
}
const optionsDecor = {qualite:'high', organique:true, saison:'ete', vegetation:false};
for (const entree of catalogueJeu) {
  const circuit=creerCircuitCatalogue(B,entree);
  assert(circuit.rallye.chemins.length >= 3,entree.id);
  const decor=B.decor.construire(circuit,optionsDecor);
  verifierMatiere(decor,false);
  if (entree.id === 'route-des-cimes') verifierMatiere(B.decor.construire(circuit,{...optionsDecor,saison:'hiver'}),true);
  const co=B.course.creer(circuit,{mode:'chrono',vehicule:'205',rivaux:0}), p=B.physique.installer(co,decor);
  try {
    for (const route of circuit.rallye.chemins) {
      assert(verifierCouloir(B, circuit, route, p) > 0);
      for (const s of [route.debut,route.fin]) assert(Math.abs(B.rallye.axe(circuit,route,s))<circuit.largeur/2,entree.id);
      for (const frac of [.22,.5,.78]) {
        const s=route.debut+frac*route.longueur,v=B.rallye.point(circuit,route,s);
        assert.equal(B.rallye.projeter(circuit,v.x,v.z,v.y).chemin,route,entree.id);
        const h=p.world.raycast([v.x,v.y+15,v.z],[0,-1,0],40,{mask:1,staticOnly:true});
        assert(h.hit && B.solidesPhysX.surface(p.solids,h.body,h.faceIndex)==='terre',entree.id+' chemin '+route.id+' à '+frac+' : '+B.solidesPhysX.surface(p.solids,h.body,h.faceIndex));
      }
    }
  } finally { B.physique.liberer(co); }
  console.log(entree.id+' : trois chemins et neuf contacts PhysX');
}
const F=B.routeSansFinFenetre, f=F.creer(31,{devant:1600,derriere:650,maxSegments:7}), memoire=new Map();
let recouvrements=0;
for(let s=0;s<6500;s+=180) {
  F.avancer(f,[s]);
  for(const p of f.c.rallye.chemins) {
    const raccord=p.debut+f.sOrigine;
    if(memoire.has(p.id)){const a=memoire.get(p.id);assert(Math.abs(a[0]-raccord)<1e-7);assert.equal(a[1],p.cote);recouvrements++;}
    else memoire.set(p.id,[raccord,p.cote]);
    assert(Math.abs(B.rallye.axe(f.c,p,p.fin))<f.c.largeur/2);
  }
}
assert(memoire.size>=9 && recouvrements>20);

for (const graine of [17,31,71]) {
  const fenetre = F.creer(graine,{devant:1600,derriere:650,maxSegments:7});
  for (let distance = 0; distance <= 10500; distance += 3500) {
    F.avancer(fenetre,[distance]);
    const c = fenetre.c, decor = B.decor.construire(c,optionsDecor);
    const co = B.course.creer(c,{mode:'chrono',vehicule:'205',rivaux:0}), p = B.physique.installer(co,decor);
    try {
      let rayons = 0;
      for (const branche of c.rallye.chemins) rayons += verifierCouloir(B,c,branche,p);
      assert(rayons > 0);
    } finally { B.physique.liberer(co); }
  }
}

// La première tribune de cette graine avait un pilier sur le chemin de la 205.
const stade=F.creer(18496,{devant:1600,derriere:650,maxSegments:7}).c;
const decorStade=B.decor.construire(stade,{...optionsDecor,saison:'hiver'});
const coStade=B.course.creer(stade,{mode:'chrono',vehicule:'205',rivaux:0}), pStade=B.physique.installer(coStade,decorStade);
try { assert(verifierCouloir(B,stade,stade.rallye.chemins[0],pStade)>0); }
finally { B.physique.liberer(coStade); }
