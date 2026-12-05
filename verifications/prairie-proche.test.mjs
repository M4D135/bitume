import assert from 'node:assert/strict';
import '../src/ferro/render-shared.js';
import '../src/vegetation.js';
import '../src/prairie-proche.js';
const {avecLots,masque}=BITUME.prairieProche;
const o={shape:'prairie-val-128-a',p:[0,.16,0],r:[0,0,0],s:[2,.32,2],groundCover:true,groundShear:.4,mat:27,color:[.1,.2,.1]};
const parent=objet=>({tapis:true,vegetation:true,centre:objet.p,rayon:2,objets:[objet]});
const decor={vegetation:{},lots:[parent(o)]};
const camera={pos:[0,.4,3],fov:70,yaw:0,pitch:0}, pool={};
const lots=avecLots(decor,decor.lots),glace=avecLots(decor,[],true);
assert.equal(lots.length,5);assert.equal(glace.length,4);assert.equal(decor.lots.length,1);
assert.deepEqual(lots.slice(1).map(l=>l.centre),glace.map(l=>l.centre));
assert(lots.slice(1).every(l=>l.ombre===false&&!l.objets.length&&!l.loin.length));
const m=masque(decor,camera,1.6,'ultra',false,pool);
const proches=lots.slice(2);
assert(proches.every((l,i)=>m[i+2]===0));
const cacheGlace={};
const g=masque(decor,camera,1.6,'high',true,cacheGlace);
assert.equal(g.filter(v=>!v).length,2);
assert(!glace.some(l=>l.objets.length||l.loin.length));
const tuiles=proches.flatMap(l=>l.preparerDetail().objets);
assert(proches.every(l=>l.loin.length),'le premier chargement proche fournit les deux buffers WebGPU');
assert.equal(tuiles.length,100);
assert.equal(tuiles.reduce((s,o)=>s+o.brins,0),12800);
import '../src/forets-octa.js';
const {seuilPrairie,poidsLointain}=BITUME.prairieProche;
assert.equal(seuilPrairie(),143);
assert.equal(poidsLointain(133),0);
assert.equal(poidsLointain(143),0.5);
assert.equal(poidsLointain(153),1);
assert.equal(poidsLointain(0),0);
assert.equal(poidsLointain(500),1);
{let prec=-Infinity;for(let d=0;d<=300;d+=.5){const v=poidsLointain(d);assert(v>=prec&&v>=0&&v<=1,`monotonie/plage à d=${d}`);prec=v;}}
{for(let d=120;d<=170;d+=.5)assert.ok(Math.abs(poidsLointain(d)-BITUME.foretsOcta.lumiere.poidsImposteur(d,1))<1e-12,`alignement arbres à d=${d}`);}
const pieds=new Set();
for(const tile of tuiles){
  const tri=FRender.shared.shapes.get(tile.shape);
  assert.equal(tri.length,2*tile.brins);
  for(const [a,b] of tri.filter((_,i)=>!(i%2))){
    const z=tile.p[2]+(a[2]+b[2])*.5*tile.s[2],v=z/2+.5;
    const x=tile.p[0]+(a[0]+b[0])*.5*tile.s[0]+(a[2]+b[2])*.5*tile.groundShear;
    const u=(x-.4*(v-.5))/2+.5;
    assert(u>=0&&v>=0&&u+v<=1.0000001);
    pieds.add(x.toFixed(7)+','+z.toFixed(7));
  }
}
assert.equal(pieds.size,12800);
assert.equal(lots[1].preparerDetail().objets[0].brins,600);
assert.equal(lots[1].preparerLoin()[0].brins,200);
assert(!glace.some(l=>l.objets.length||l.loin.length));
for(const [cam,q,occlus] of [[{...camera,yaw:Math.PI},'high'],[camera,'off'],[camera,'high',new Uint8Array([1])]]){
  assert(masque(decor,cam,1.6,q,false,pool,occlus).subarray(1).every(Boolean));
}
assert.deepEqual(avecLots(decor,decor.lots),lots);
for(const espece of ['fougeres-val','fleurs-val','taillis-val']){
  const d={vegetation:{},lots:[parent({...o,shape:espece,groundCover:false})]};
  const l=avecLots(d,d.lots)[1];assert.equal(l.ombre,false);
  for(const [objets,nb] of [[l.preparerDetail().objets,100],[l.preparerLoin(),25]]){
    assert.equal(objets.length,1);
    const triangles=FRender.shared.shapes.get(objets[0].shape);
    const pieds=new Set(triangles.flatMap(t=>t.slice(0,3).filter(v=>v[1]===-.5).map(v=>v[0]+','+v[2])));
    assert.equal(pieds.size,espece==='fleurs-val'?2*nb:nb);
  }
  const hiver={...d,saison:{neige:true}};assert.equal(avecLots(hiver,hiver.lots).length,1);
}
for(const [nom,faces] of FRender.shared.shapes){
  if(!nom.startsWith('prairie-touffue-')&&!nom.startsWith('prairie-parcelle-'))continue;
  const cellule=p=>Math.floor((p[0]+.5)*32)+','+Math.floor((p[2]+.5)*32);
  for(const [a,b,c] of faces){
    assert.equal(cellule(a),cellule(b),nom);assert.equal(cellule(a),cellule(c),nom);
  }
}
console.log('12 800 pieds uniques sur le triangle cisaillé, détails 100/25, lots statiques sans ombre, frustums et budgets indépendants, masque de terrain et hiver.');
