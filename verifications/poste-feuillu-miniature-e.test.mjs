import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='feuillu-miniature-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,99,20261214,-17,0x7fffffff,0xffffffff,'forêt',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,saison,placement){
  const noms=new Set();let nb=0,minY=Infinity,maxY=-Infinity,radius=0,lisses=0,feuilles=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;if(p.mat===27)feuilles++;
    // Chaque volume fermé : deux arêtes opposées, volume signé positif.
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,na,nn,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,'triangle non dégénéré');
      for(const n of [na,nn,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0,'normale extérieure');}
      if(Math.hypot(...sub(na,nn))>1e-5)lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);radius=Math.max(radius,Math.hypot(v[0],v[2]));}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),key=u<v?u+'|'+v:v+'|'+u;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);}
    }
    for(const [count,sens] of edges.values()){assert.equal(count,2,'volume fermé');assert.equal(sens,0,'orientation cohérente');}
    assert.ok(volume>0,'volume orienté positivement');
  }
  assert.ok(lisses>0);assert.ok(noms.has('poste-'+nom+'-tronc'));
  assert.equal(nb,saison==='hiver'?(niveau?36:144):(niveau?72:444));
  assert.ok(nb<=(niveau?75:450));assert.ok(Math.abs(minY)<1e-9&&Math.abs(maxY-1)<1e-9);
  assert.ok(radius<=placement.rayon,'rayon '+radius);assert.equal(feuilles>0,saison!=='hiver');
}
test('enveloppe autonome, registre et placement',()=>{
  const p=charger(),a=p.placement;assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]&&a.pas>=2*a.rayon&&a.souplesse>=0&&a.souplesse<=1&&a.raccord===0);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import|export)\b/);
});
for(const niveau of [0,1])test('géométrie, saisons, vent et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison,p.placement);
});
test('déterminisme, valeurs hors domaine, absence de mutation',()=>{
  const p=charger(),q=charger();const def=hash(p.creer());
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine})),def);
  assert.equal(hash(p.creer({saison:'inconnue',niveau:'1',vent:NaN})),def);
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau,saison:'automne',vent:.5}),a=p.creer(o),b=q.creer(o),h=hash(b);
    p.creer({graine:99,niveau:1-niveau,saison:'hiver'});assert.equal(hash(p.creer(o)),h);assert.equal(hash(a),h);
    a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer(o)),h);assert.equal(hash(b),h);
    assert.equal(new Set(graines.map(graine=>hash(p.creer({graine,niveau})))).size,graines.length);
    assert.equal(new Set(saisons.map(saison=>hash(p.creer({saison,niveau})))).size,4);
    assert.notEqual(hash(p.creer({...o,vent:-1})),h);
  }
});
