import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tapis-aiguilles';
const source=readFileSync(new URL('../src/poste/tapis-aiguilles.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tapis-aiguilles.js'});
const graines=[0,1,76,20261214,-17,0x7fffffff,0xffffffff,'pinède',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=k=>()=>{throw Error('Interdit : '+k);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste[nom],creer(options){c.o=options;try{return vm.runInContext("BITUME.poste['tapis-aiguilles'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie la fermeture, l'orientation cohérente des arêtes et le volume de
// chaque composante, y compris les petites aiguilles indépendantes.
function verifierVolumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});const vol=volumes.get(k);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,vol.o));vol.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tapis-aiguilles-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale côté extérieur');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    if(!p.nom.startsWith('poste-'+nom+'-humus'))verifierVolumes(p);
  }
  verifierVolumes({nom:'humus multiteinte',tri:pieces.filter(p=>p.nom.startsWith('poste-'+nom+'-humus')).flatMap(p=>p.tri)});
  assert.ok(lisses>0);assert.equal(compter(pieces),niveau?288:2980);assert.ok(compter(pieces)<=(niveau?300:3000));
  for(const k of ['humus','cone','ecailles0','ecorce'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok([...noms].some(k=>k.includes('aiguilles0')||k.includes('aiguilles1')));
  for(const k of [0,2]){assert.ok(Math.abs(min[k]+1)<1e-8,'bord minimum');assert.ok(Math.abs(max[k]-1)<1e-8,'bord maximum');}
  assert.ok(Math.abs(min[1])<1e-8,'sol y=0');assert.ok(max[1]>.05&&max[1]<.14,'épaisseur de la litière');
}
test('registre autonome, taille et placement raccordable',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');
  assert.equal(poste.placement.raccord,2);assert.equal(poste.placement.pas,2);assert.equal(poste.placement.souplesse,0);
  assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);
  assert.ok(poste.placement.rayon>=Math.SQRT2);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('raccord : profil de bord identique pour toute graine, saison et LOD',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const graine of graines){
    const p=creer({graine,niveau,saison:'hiver'}),sol=p.filter(x=>x.nom.startsWith('poste-'+nom+'-humus'));
    for(const t of sol.flatMap(x=>x.tri))for(const v of t.slice(0,3))if(Math.abs(v[0])===1||Math.abs(v[2])===1)assert.ok(v[1]===0||Math.abs(v[1]-.009)<1e-12);
    for(const q of p.filter(x=>!sol.includes(x)))for(const t of q.tri)for(const v of t.slice(0,3))assert.ok(Math.abs(v[0])<=1&&Math.abs(v[2])<=1,'pas de débordement au raccord');
  }
});
test('saisons : teintes distinctes, géométrie et budget invariants',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const versions=saisons.map(saison=>creer({graine:76,niveau,saison}));
    assert.equal(new Set(versions.map(hash)).size,4);
    assert.equal(new Set(versions.map(p=>hash(p.map(v=>v.tri)))).size,1);
    for(const p of versions)verifier(p,niveau);
    assert.equal(hash(versions[2]),hash(creer({graine:76,niveau})));
  }
});
test('déterminisme inter-VM, variabilité des graines et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.push(h);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(new Set(hs).size,graines.length);
  }
  const h=hash(a.creer());for(const o of [null,false,42,'pinède',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2},{saison:'constructor'},{saison:NaN}])assert.equal(hash(a.creer(o)),h);
});
test('créations indépendantes sans tableaux mutables partagés',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
