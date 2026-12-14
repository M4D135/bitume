import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/baton-directeur.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,174,20261214,0xffffffff,'acier',''];
function charger(){
  const interdit=()=>{throw Error('Dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,document:undefined,fetch:interdit,Image:interdit,require:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste['baton-directeur'];
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-baton-directeur-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'baton-directeur');assert.ok([1.125,1.25,7,7.25].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    function sommet(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
    for(const [idx,t] of p.tri.entries()){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle degenere');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale opposee');
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-6||Math.abs(x-nc[i])>1e-6))lisses++;
      const ids=t.slice(0,3).map(sommet);
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const es=aretes.get(k);if(es.length)parents[root(idx)]=root(es[0].idx);es.push({idx,sens});}
    }
    for(const es of aretes.values()){assert.equal(es.length,2,p.nom+' : arete non fermee');assert.equal(es[0].sens+es[1].sens,0,p.nom+' : winding');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const {v} of volumes.values())assert.ok(v>0,p.nom+' : volume oriente');
  }
  assert.ok(lisses>0);assert.ok(nb<=(niveau===0?1400:180));
  assert.ok(Math.abs(max[2]-min[2]-1.2)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]<=.060000001);
  const chrome=pieces.find(p=>p.nom.endsWith('-chrome'));assert.ok(chrome);
  const axe=chrome.tri.flatMap(t=>t.slice(0,3)).filter(v=>[.55,.16,.155].some(z=>Math.abs(Math.abs(v[2])-z)<1e-10));
  assert.ok(axe.length);for(const v of axe)assert.ok(Math.hypot(v[0],v[1]-.03)<=.012500001);
  assert.ok(axe.some(v=>Math.abs(Math.hypot(v[0],v[1]-.03)-.0125)<1e-9));
  assert.ok(pieces.some(p=>p.nom.endsWith('-denture')));assert.ok(pieces.some(p=>p.nom.endsWith('-carters')));assert.ok(pieces.some(p=>p.nom.endsWith('-graisse')));
  return nb;
}
test('enveloppe autonome, placement et taille',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.6);assert.ok(Buffer.byteLength(source)<=14000);});
for(const niveau of [0,1])test('maillage, cotes, normales, volumes, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('determinisme, variation et saisons sans effet pour une piece mecanique',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(p.creer(o));p.creer({graine:99,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);}assert.notEqual(hash(p.creer({graine:1,niveau})),hash(p.creer({graine:2,niveau})));}assert.equal(hash(p.creer()),hash(p.creer({graine:NaN})));assert.equal(hash(p.creer(null)),hash(p.creer({})));});
test('tableaux independants',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
