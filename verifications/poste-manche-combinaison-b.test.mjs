import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='manche-combinaison-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,407,20261214,-17,0xffffffff,'tissu','',NaN,Infinity];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),
    WebSocket:interdit('WebSocket'),performance:Object.freeze({now:interdit('performance.now')}),
    crypto:Object.freeze({getRandomValues:interdit('crypto')}),setTimeout:interdit('timeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste[nom];
  return {c,poste,creer(o){c.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  piece.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [key,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+key);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vs=new Map();
  piece.tri.forEach((tr,i)=>{
    const k=root(i);if(!vs.has(k))vs.set(k,{origin:tr[0],v:0});const q=vs.get(k);
    const [a,b,c]=tr.slice(0,3).map(p=>sub(p,q.origin));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);const noms=new Set();
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisse=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,29.125);
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      for(let j=0;j<6;j++){
        const v=tr[j];assert.ok(v.length===3&&v.every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const f=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' dégénérescence');
      for(const n of tr.slice(3))assert.ok(dot(f,n)/a>0,p.nom+' normale inversée');
      if(tr[3].some((v,i)=>Math.abs(v-tr[4][i])>1e-6))lisse++;
    }
    volumes(p);
  }
  assert.ok(lisse>0);assert.equal(total,niveau===1?488:3496);assert.ok(total<=(niveau===1?500:3500));
  assert.ok(Math.abs(min[0])<1e-9&&Math.abs(max[0]-.32)<1e-9);
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.09&&max[1]<.18);
  assert.ok(max[2]-min[2]>.095&&max[2]-min[2]<.17);
  assert.ok(noms.has('poste-'+nom+'-liseret-rouge')&&noms.has('poste-'+nom+'-couture-ivoire'));
  return total;
}
test('module autonome et placement',()=>{
  const {c,poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.16);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);verifier(creer(),0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité et saisons invariantes pour le textile',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines.slice(0,9)){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }
    assert.equal(variantes.size,9);
  }
});
test('options invalides, absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [undefined,null,0,false,'',{}, {graine:NaN},{graine:Infinity},{niveau:2},{niveau:'1'}])assert.equal(hash(creer(o)),def);
  for(const niveau of [0,1]){
    const o={graine:46,niveau},a=creer(o),b=creer(o),h=hash(b);
    a[0].couleur[0]=100;a[0].tri[0][0][0]=100;a[0].tri[0][3][0]=100;
    assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);
  }
});
