// Les chemins et leurs raccords sont mesurés dans le monde, indépendamment de la distance latérale au tracé principal.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import {createRequire} from 'node:module';
import {catalogueJeu,creerCircuitCatalogue} from '../tools/qualification/circuit-catalogue.mjs';
const req=createRequire(import.meta.url);
for(const f of ['circuit','rallye','bords','route-sans-fin','route-sans-fin-fenetre']) req('../src/'+f+'.js');
const B=globalThis.BITUME, R=B.rallye;

function controleCircuit(c) {
  assert.ok(c.rallye.chemins.length>=3);
  if(c.stands?.detachee) for(let s=c.stands.debut+2;s<c.stands.fin;s+=2) {
    const voie=B.circuit.bandeStands(c,s);
    for(const d of [voie.min,(voie.min+voie.max)/2,voie.max]) {
      const [x,,z]=B.circuit.point(c,s,d);
      assert.equal(R.emprise(c)(x,z,1),false,'voie des boxes traversée à '+s);
    }
  }
  for(const p of c.rallye.chemins) {
    assert.ok(p.distance>300,'distance réellement roulée '+p.distance);
    for(const s of [p.debut,p.fin]) {
      const f=B.circuit.echantillon(c,s), d=p.cote*(B.circuit.largeurA(c,s,p.cote)-1.7);
      const xyz=B.circuit.point(c,s,d), q=R.point(c,p,s);
      assert.ok(Math.hypot(q.x-xyz[0],q.y-xyz[1],q.z-xyz[2])<1e-6);
      assert.ok(Math.cos(q.cap-f.cap)>1-1e-9);
    }
    const ecarts=[];
    for(let n=13;n<=87;n+=2) {
      const s=p.debut+p.longueur*n/100, q=R.point(c,p,s);
      const sortie={};
      assert.equal(R.projeter(c,q.x,q.z,q.y,sortie,0),sortie);
      assert.equal(sortie.chemin,p);
      assert.ok(Math.abs(sortie.s-s)<1e-6 && Math.abs(sortie.d)<1e-6 && Number.isFinite(sortie.courbure));
      assert.ok(R.emprise(c)(q.x,q.z));
      const dx=-Math.sin(q.cap),dz=Math.cos(q.cap),d=p.largeur/2-.6;
      const bord=R.projeter(c,q.x+d*dx,q.z+d*dz,q.y);
      assert.ok(Math.abs(bord.d-d)<.12,JSON.stringify({nom:c.nom,id:p.id,s,da:d,db:bord.d,sb:bord.s,cb:q.courbure}));
      // Distance au bitume de TOUT le circuit, y compris les branches revenant en parallèle ou en huit.
      let m=Infinity;
      for(let i=0;i<c.n;i+=2) {
        const bord=B.circuit.largeurA(c,i*c.pas,1);
        m=Math.min(m,Math.hypot(c.x[i]-q.x,c.z[i]-q.z)-bord);
      }
      ecarts.push(m);
    }
    assert.ok(Math.min(...ecarts)>5,'intersection inattendue avec le bitume '+p.id);
    assert.ok(ecarts.sort((a,b)=>a-b)[ecarts.length>>1]>35,'chemin trop proche du circuit '+p.id);
  }
}
for(const k of catalogueJeu) controleCircuit(creerCircuitCatalogue(B,k));
const initial=B.routeSansFinFenetre.creer(18496).c;
controleCircuit(initial);
assert.ok(initial.rallye.chemins[0].debut>=270);
assert.equal(R.emprise(initial)(84.15,-15.49,1.5),false,'pilier des tribunes du départ');

// Deux ouvriers indépendants peuvent construire le même tronçon avec un voisinage différent, sans cache partagé.
const code=readFileSync(new URL('../src/rallye.js',import.meta.url),'utf8');
function construire(k0,k1,graine) {
  let sOrigine=0;
  for(let k=0;k<k0;k++) sOrigine+=B.routeSansFin.pointsSegment(k,graine).profil.L;
  const c=B.routeSansFinFenetre.construire({k0,k1,graine,sOrigine});
  const local={...B}; vm.runInNewContext(code,{BITUME:local}); delete c.rallye;
  const stations=B.routeSansFin.stationsEntre(Math.max(0,sOrigine-700),sOrigine+c.longueur+700,graine);
  return local.rallye.installer(c,sOrigine,stations).chemins;
}
for(const graine of [10,31,18496]) {
  const anciens=construire(0,3,graine), nouveaux=construire(2,4,graine);
  const origine=[0,1].reduce((s,k)=>s+B.routeSansFin.pointsSegment(k,graine).profil.L,0);
  for(const p of anciens.filter(p=>p.id>=4)){
    const q=nouveaux.find(q=>q.id===p.id);
    assert.equal(q.trace.length,p.trace.length);
    for(let i=0;i<p.trace.length;i++){
      const a=p.trace[i],b=q.trace[i];
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)<1e-7,'point monde déplacé');
      assert.ok(Math.abs(a.s-b.s-origine)<1e-7,'progression absolue déplacée');
    }
  }
}
