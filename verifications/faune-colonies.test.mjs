import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
const require=createRequire(import.meta.url);
for(const nom of ['ferro/render-shared','animaux','faune-colonies'])require('../src/'+nom+'.js');
const B=globalThis.BITUME, C=B.colonies;
const G={x0:-320,z0:-160,nx:160,nz:80,N:12800,premier:new Uint16Array(80),fin:new Uint16Array(80).fill(160),
  lignes:Int32Array.from({length:80},(_,i)=>i*160),d:new Float32Array(12800),bords:new Float32Array(12800).fill(5),
  drap:new Uint8Array(12800),h:new Float32Array(12800),ny:new Uint8Array(12800).fill(255),eau:-1000};
for(let i=0;i<G.N;i++)G.d[i]=Math.abs(G.z0+(Math.floor(i/G.nx)+.5)*4);
const etat={c:{graine:751},theme:'foret',nEntites:16,G};
function batir(e){
  const it=C.oiseauxEtapes(e);
  for(;;){const r=it.next();if(r.done)return r.value;}
}
const bande=batir(etat), stats=()=>bande.vues[0].stats;
const camera=(x,z,yaw,qualite='high')=>({qualite,vue:0,hauteur:800,aspect:1.6,camera:{pos:[x,2,z],yaw,pitch:0,fov:66}});
test('en Fine, soixante habitats visibles gardent chacun un essaim avec le même budget',()=>{
  const habitats=Array.from({length:60},(_,i)=>({
    x:i%10-4.5,z:-5-Math.floor(i/10),sols:[1],hauteurHerbe:0,graine:i,abeilles:1,insectes:0,lucioles:0
  }));
  const indice=C.insectes({habitats}), vue=camera(0,0,0,'low'), sortie=[];
  C.dessiner(indice,1,vue,sortie);
  vue.qualite='high';sortie.length=0;
  const s=C.dessiner(indice,1,vue,sortie);
  assert.equal(s.groupes,60);
  assert(sortie.every(o=>Number.isFinite(o.opacity)&&o.opacity>0));
  const positions=sortie.map(o=>o.p.slice());
  for(const site of indice.sites)site.jour=5;
  sortie.length=0;
  C.dessiner(indice,1,vue,sortie);
  assert.deepEqual(sortie.map(o=>o.p),positions);
});
test('population de bandes explicite, domaines distincts et enveloppes dégagées',()=>{
  assert.equal(bande.sites.reduce((n,h)=>n+9*h.n,0)+etat.nEntites,100*etat.nEntites);
  assert.equal(new Set(bande.sites.map(h=>h.x+','+h.z)).size,bande.sites.length);
  for(const h of bande.sites)assert(Math.abs(h.z)>5+13);
  assert.deepEqual(batir(etat).sites,bande.sites);
});
test('les épaules, ailes et corps des membres tiennent dans le volume de culling',()=>{
  for(const espece of ['oiseau','insecte'])for(const loin of [false,true])for(let pose=0;pose<4;pose++) {
    const tri=C.forme(espece,2,pose,loin),n=espece==='oiseau'?9:99;
    assert.equal(tri.length,n*(loin?4:espece==='oiseau'?28:12));
    for(const face of tri) {
      assert(face.slice(0,3).every(p=>p.every(c=>Number.isFinite(c)&&Math.abs(c)<.5)));
      assert(face.slice(3).every(n=>Math.abs(Math.hypot(...n)-1)<1e-8));
    }
  }
});
test('caméra et miroir sélectionnent les cellules avant toute animation et partagent leurs bandes',()=>{
  const actif=camera(0,150,0);const sortie=[];
  C.dessiner(bande,1,actif,sortie); const visibles=sortie.length;
  assert(visibles>0&&visibles<=C.BUDGETS.high[0]);
  assert.equal(stats().individus,9*visibles);
  const a=sortie.map(o=>[o.shape,...o.p,...o.r]);
  sortie.length=0;actif.vuesSecondaires=[actif];C.dessiner(bande,1,actif,sortie);
  assert.deepEqual(sortie.map(o=>[o.shape,...o.p,...o.r]),a);
  const retour=camera(0,150,Math.PI);sortie.length=0;
  C.dessiner(bande,1,retour,sortie);assert.equal(sortie.length,0);
  retour.vuesSecondaires=[camera(0,150,0)];C.dessiner(bande,1,retour,sortie);
  assert.deepEqual(sortie.map(o=>[o.shape,...o.p,...o.r]),a);
  sortie.length=0;retour.qualite='off';C.dessiner(bande,1,retour,sortie);
  assert.equal(stats().cases,0);assert.equal(stats().groupes,0);
  C.dessiner(bande,2,camera(30000,30000,0),sortie);assert.equal(stats().cases,0);assert.equal(sortie.length,0);
});
test('essaims uniquement au-dessus des habitats de prairie, avec cycle jour/nuit et budgets',()=>{
  const h={x:0,z:-5,sols:new Float64Array(32).fill(1),hauteurHerbe:.3,graine:89,insectes:2,abeilles:3,lucioles:6};
  const e=C.insectes({montagne:true,habitats:[h]}), ctx=camera(0,2,0), out=[];
  assert.equal(e.population+e.reference,100*(3+2+6));
  C.dessiner(e,0,ctx,out);assert.equal(out.length,5);assert(out.every(o=>o.p[1]>1&&!o.collision&&!o.emissive));
  const formes=out.map(o=>o.shape), positions=out.map(o=>o.p.slice());
  out.length=0;C.dessiner(e,.17,ctx,out);assert.notDeepEqual(out.map(o=>o.p),positions);assert.notDeepEqual(out.map(o=>o.shape),formes);
  ctx.nuit=1;out.length=0;C.dessiner(e,.17,ctx,out);assert.equal(out.length,6);assert(out.every(o=>o.emissive>0));
  const mobile=C.insectes({circuit:{sansFinFenetre:{}},montagne:true,habitats:[h]});
  assert.equal(mobile.reference,11);assert.equal(mobile.population,13*99);
  const eteint=C.insectes({circuit:{sansFinFenetre:{}},montagne:false,habitats:[{...h,abeilles:0,insectes:0}]});
  assert.equal(eteint.population,0);assert.equal(eteint.sites.length,0);
  const plaine=C.insectes({montagne:false,habitats:[h]});out.length=0;C.dessiner(plaine,2,ctx,out);assert.equal(out.length,0);
});
test('brouteurs au sol par biome, sans recouvrement, en sommeil hors vue et plafonnés en duo',()=>{
  for(const f of ['moteur/renderer','carene','route-des-cimes','circuit','ecologie','saisons','botanique','vegetation','decor','ambiance'])require('../src/'+f+'.js');
  const A=B.animaux,c=B.circuit.creer(11,{theme:'foret',longueur:4200});
  const decor=B.decor.construire(c,{vegetation:false,vegetationQualite:'off',qualite:'low',saison:'ete'});
  const E=A.creer(c,decor,{saison:'ete'}),p=E.colonies.patures,avant=E.cour.slice();
  assert(p.population>0);assert.equal(p.sites.reduce((n,h)=>n+h.n,0),p.population);
  for(const h of p.sites){assert.equal(h.groupe.famille,'troupeau');assert.equal(h.appuis.length,0);}
  const h=p.sites[0],sol=A.solExact(E.G.T,h.x,h.z);
  const vue={qualite:'high',hauteur:800,aspect:1.6,camera:{pos:[h.x,sol+2,h.z+26],yaw:0,fov:66}};
  const vide=camera(30000,30000,0),out=[];
  C.dessiner(p,1,vide,out,E);assert.equal(out.length,0);assert(p.sites.every(h=>!h.appuis.length));
  const stats=C.dessiner(p,1,vue,out,E);assert(stats.individus>0&&stats.individus<=24);
  assert(h.appuis.some(Boolean));assert(out.every(o=>o.forme.triangles&&!o.collision));
  const n=out.length,s0=out[0],ancien=s0.p.slice();
  out.length=0;C.dessiner(p,1,{...vide,vue:1,vuesSecondaires:[vue]},out,E);
  assert.equal(out.length,n);assert.notEqual(out[0],s0);assert.deepEqual(out[0].p,ancien);
  const appuis=h.appuis.filter(Boolean);
  for(let i=0;i<appuis.length;i++){
    const a=appuis[i],k=A.cellule(E.G,a.x,a.z);
    assert(A.praticable(E.G,h.groupe.e.habitat,k,false));assert.equal(a.y,A.solExact(E.G.T,a.x,a.z));
    for(let j=0;j<i;j++)assert(Math.hypot(a.x-appuis[j].x,a.z-appuis[j].z)>2);
  }
  assert(p.sites.some(h=>!h.appuis.length));assert.deepEqual(E.cour,avant);
  out.length=0;assert.equal(C.dessiner(p,2,{...vue,qualite:'off'},out,E).cases,0);
});
