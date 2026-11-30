import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {chargerPhysX} from './helpers/physx-runtime.mjs';
const charge=createRequire(import.meta.url);
const formes=new Map();
globalThis.window={FRender:{forme:(n,faces)=>formes.set(n,faces)}};
for(const m of ['carene','circuit','conduite','degats','contacts','obstacles','course','solides-physx','physique',
  'route-sans-fin','rallye','route-sans-fin-fenetre','trafic-civil'])charge('../src/'+m+'.js');
const B=globalThis.BITUME, T=B.traficCivil, DT=1/120, graine=18496;

function fenetre(k0,k1) {
  const sOrigine=Array.from({length:k0},(_,k)=>B.routeSansFin.pointsSegment(k,graine).profil.L).reduce((s,v)=>s+v,0);
  return B.routeSansFinFenetre.construire({graine,k0,k1,sOrigine});
}
function simulation(c,s,temps) {
  const pos=B.circuit.point(c,s,0);
  const v={id:0,joueur:true,humain:true,etat:{s}}, ph={v,pose:pos}, acteurs=new Map(), appels=[];
  const world={addCompound(a,formes,options){appels.push(['ajout',a.slice(),formes,options]);return appels.length;},
    setKinematicTarget(id,pose){appels.push(['pose',id,pose.slice()]);},remove(id){appels.push(['retrait',id]);}};
  return {voitures:[v],horloge:temps,c,physique:{voitures:[ph],world,solids:{acteurs}},appels};
}
test('mêmes rencontres et mêmes poses monde sur deux fenêtres, voies de droite dans les deux sens',()=>{
  const c=fenetre(0,4), decale=fenetre(1,5), sa=2300, temps=31.25;
  const prises=[c,decale].map(p=>{
    const co=simulation(p,sa-p.sansFinFenetre.sOrigine,temps); T.actualiser(co);
    const a=co.physique.traficCivil;
    assert(a.voitures.size<=12);assert.equal(co.voitures.length,1);
    assert.deepEqual(new Set([...a.voitures.values()].map(q=>q.sens)),new Set([-1,1]));
    const lignes=[];
    for(const [k,v] of a.voitures) {
      if(!v.visible) continue;
      const route=v.route, d=-(v.p[0]-route.x)*Math.sin(route.cap)+(v.p[2]-route.z)*Math.cos(route.cap);
      assert(v.sens*d>1.5 && v.sens*d<B.circuit.largeurA(p,v.sAbsolu-p.sansFinFenetre.sOrigine,v.sens)-.85);
      lignes.push({k,s:v.sAbsolu,x:v.p[0],y:v.p[1],z:v.p[2],familial:v.familial,sens:v.sens});
    }
    const dessin=[];T.dessiner(co.physique,()=>false,dessin);assert.equal(dessin.length,0);
    T.dessiner(co.physique,()=>true,dessin);assert.equal(dessin.length,lignes.length*6);
    assert.deepEqual(dessin.slice(0,6).map(o=>o.mat),[17.125,18,7,1,16,16]);
    assert.equal(dessin[1].window,true);assert.equal(dessin[1].fx,true);
    assert(dessin[1].alpha>0 && dessin[1].alpha<1);
    co.horloge+=DT;T.actualiser(co);
    for(const l of lignes) assert((a.voitures.get(l.k).sAbsolu-l.s)*l.sens>0);
    return lignes;
  });
  assert.equal(prises[0].length,prises[1].length);
  for(let i=0;i<prises[0].length;i++) {
    const a=prises[0][i],b=prises[1][i];assert.equal(a.k,b.k);assert.equal(a.s,b.s);
    assert.equal(a.familial,b.familial);assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6);
  }
  assert.equal(formes.size,12);
  for(const m of ['compacte','break']) {
    const n=[...formes].filter(([k])=>k.includes(m)).reduce((a,[,f])=>a+f.length,0);
    assert(n>100 && n<450);
  }
});
test('le rallye n’entraîne aucun véhicule civil hors goudron ou au contact fictif de la même abscisse',()=>{
  const c=fenetre(0,4), chemin=c.rallye.chemins[1], s=(chemin.debut+chemin.fin)/2, co=simulation(c,s,15);
  const route=B.circuit.echantillon(c,s), pos=B.rallye.point(c,chemin,s);
  assert(Math.hypot(route.x-pos.x,route.z-pos.z)>12);
  co.physique.voitures[0].pose=[pos.x,pos.y,pos.z];T.actualiser(co);
  for(const v of co.physique.traficCivil.voitures.values())if(v.visible) {
    assert(Math.abs(Math.hypot(v.p[0]-v.route.x,v.p[2]-v.route.z))<4);
    if(v.id!==null) assert(Math.hypot(v.p[0]-pos.x,v.p[2]-pos.z)<=68);
  }
  co.physique.voitures[0].pose=[pos.x+3000,pos.y,pos.z+3000];co.horloge+=DT;T.actualiser(co);
  assert.equal(co.physique.solids.acteurs.size,0);
});
const X=globalThis.FPhysX=await chargerPhysX();
after(()=>{assert.equal(X.status().worlds,0);X.dispose();});
function ligne() {
  const n=1001,pas=2,c={n,pas,longueur:(n-1)*pas,largeur:12,graine,theme:'foret',depart:0,
    ouvert:true,arrivee:(n-1)*pas,sansFinFenetre:{k0:0,k1:1,sOrigine:0}};
  for(const k of ['x','y','z','cap','courbure','pente','devers','ligne','vitesse','limiteG','limiteD'])c[k]=new Float64Array(n);
  c.vibreur=new Uint8Array(n);
  for(let i=0;i<n;i++){c.x[i]=i*pas;c.vitesse[i]=55;c.limiteG[i]=c.limiteD[i]=12}
  c.obstacles=B.obstacles.creer([]);return c;
}
function sol(c) {
  const sommets=[],indices=[], n=101;
  for(let i=0;i<n;i++){
    for(const z of [-35,35]) sommets.push(i*c.longueur/(n-1),0,z,0,1,0,0,0,0,14,.16,.16,.17);
    if(i){const a=2*i-2;indices.push(a,a+1,a+2,a+2,a+1,a+3);}
  }
  return {nappes:[{sommets:new Float32Array(sommets),indices:new Uint32Array(indices),surfaceType:'accotement'}],lots:[],obstacles:[]};
}
test('le contact PhysX frontal donne un choc au joueur et ne crée aucun concurrent',()=>{
 const c=ligne(), co=B.course.creer(c,{mode:'sans-fin',vehicule:'205',rivaux:0,graine,checkpoints:[{s:1500}]});
 const e=co.joueur.etat;
 co.phase='course';co.horloge=30;
 const sonde=simulation(c,900,co.horloge);T.actualiser(sonde);
 const car=[...sonde.physique.traficCivil.voitures.values()].find(v=>v.sens===-1 && v.sAbsolu>700 && v.sAbsolu<1200);
 assert(car);const nombre=co.classement.length;
 e.s=car.sAbsolu-19;e.d=car.p[2];e.v=18;e.rapport=2;
 B.physique.installer(co,sol(c));const ev=[];
 try {
   for(let i=0;i<180;i++){
     co.horloge+=DT;B.physique.pas(co,DT,ev);
     if(ev.some(e=>e.type==='choc'&&e.obstacle==='vehicule-civil'))break;
   }
   assert(ev.some(e=>e.type==='choc'&&e.obstacle==='vehicule-civil'&&e.id===0));
   assert(!ev.some(e=>e.type==='contact'));
   assert.equal(co.classement.length,nombre);assert.equal(co.voitures.length,1);
 } finally {B.physique.liberer(co)}
});
test('le pilote automatique laisse les deux voies libres au croisement, y compris près du raccord',()=>{
 const c=fenetre(1,4),co=simulation(c,200,31);T.actualiser(co);
 const t=co.physique.traficCivil;
 for(const sens of [-1,1]){
  const civ=[...t.voitures.values()].find(v=>v.sens===sens && v.visible);assert(civ);
  const e={s:civ.sAbsolu-c.sansFinFenetre.sOrigine-12,d:civ.d,v:32};
  const vise=T.eviter(co,e,civ.d);
  assert((civ.d-vise)*sens>=2.34);
  e._physx={rallye:{}};assert.equal(T.eviter(co,e,civ.d),civ.d);
 }
});
test('un plein complet reste accessible à côté du trafic, sans choc ni élimination',()=>{
 const c=ligne();c.stands={debut:730,fin:938,garage0:804,garage1:856,cote:1,vitesse:11};B.circuit.preparerStands(c);
 const co=B.course.creer(c,{mode:'sans-fin',vehicule:'205',rivaux:0,graine,checkpoints:[{s:1500}],sansFin:{temps:160,bonus:25}});
 co.phase='course';co.temps=10;co.horloge=10;
 const e=co.joueur.etat, stand=c.stands;Object.assign(e,{s:stand.sBox,d:stand.dBox,v:0,carburant:3});
 B.physique.installer(co,sol(c));let service=false,repare=false,passants=0,ecart=Infinity;
 const rencontres=new Set();
 try {
  for(let i=0;i<55*120&&!repare;i++){
    const ev=B.course.pas(co,{gaz:0,frein:1,volant:0},DT);
    assert(!ev.some(x=>x.type==='elimine'||(x.type==='choc'&&x.obstacle==='vehicule-civil')));
    for(const x of ev)if(x.type==='stand'){service ||= x.phase==='service';repare ||= x.phase==='repare';}
    for(const v of co.physique.traficCivil.voitures.values())if(v.visible && Math.abs(v.sAbsolu-e.s)<3) {
     rencontres.add(v.cle);ecart=Math.min(ecart,Math.abs(v.d-e.d));
    }
  }
  passants=rencontres.size;assert(service&&repare);assert(e.carburant>70);
  assert(passants>=2);assert(ecart>9);assert.equal(co.joueur.sansFin.elimine,false);
 } finally {B.physique.liberer(co);}
});
