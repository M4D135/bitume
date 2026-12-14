import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='siege-baquet-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x),noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,7.375,28,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    p.tri.forEach((tri,j)=>{
      assert.equal(tri.length,6);
      tri.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const [a,b,c,na,nb,nc]=tri,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(face,n)/area>1e-8,p.nom+' : normale inversée');
      if(na.some((x,k)=>Math.abs(x-nb[k])+Math.abs(x-nc[k])>1e-5))lisses++;
      const ids=[a,b,c].map(id);
      for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(j)]=root(e[0][0]);e.push([j,sens]);}
    });
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,p.nom+' : orientation');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const vol=volumes.get(r);const [a,b,c]=t.slice(0,3).map(v=>sub(v,vol.o));vol.v+=dot(a,cross(b,c))/6;});
    for(const {v} of volumes.values())assert.ok(v>0,p.nom+' : volume négatif '+v);
    // Coque connexe, genre quatre : les 4 ouvertures traversent véritablement.
    if(p.nom.endsWith('-coque')){assert.equal(volumes.size,1);assert.equal(vertices.size-edges.size+p.tri.length,-6);}
  }
  assert.ok(total<=(niveau===1?700:4500));assert.ok(lisses>0);
  const [dx,dy,dz]=max.map((x,i)=>x-min[i]);assert.ok(dx>.60&&dx<.80);assert.ok(dy>.65&&dy<.85);assert.ok(dz>.39&&dz<.49);
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(min[2]+max[2])<1e-9);
  return total;
}
test('enveloppe, taille, autonomie et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=charger(),v=p.placement;
  assert.equal(v.souplesse,0);assert.equal(v.raccord,0);assert.equal(v.recul.length,2);assert.ok(v.pas>0&&v.rayon>0);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'bitume'])verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), options invalides, indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'bitume',niveau}),p=a.creer(o),attendu=hash(p);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);
    assert.equal(hash(b.creer(o)),attendu);assert.notEqual(hash(a.creer({...o,graine:47})),attendu);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
  const h=hash(a.creer());for(const o of [null,false,0,{}, {graine:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
