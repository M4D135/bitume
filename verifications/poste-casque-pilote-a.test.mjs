import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'casque-pilote-a';
const source = readFileSync(new URL('../src/poste/casque-pilote-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/casque-pilote-a.js' });
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,46,20261214,-17,0xffffffff,'pit-lane',''];
function charger(){
  const interdit = n => () => { throw Error('Interdit : '+n); };
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['casque-pilote-a'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  assert.ok(pieces.length<=14 && pieces.length>=7);
  for(const p of pieces){
    assert.match(p.nom,/^poste-casque-pilote-a-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([16,7,7.25,7.375,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    const edges=new Map(),parent=p.tri.map((_,i)=>i),ids=new Map();
    function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
    function sommet(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale retournée');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c])v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});
      const s=[a,b,c].map(sommet);for(let j=0;j<3;j++){const a=s[j],b=s[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),e=edges.get(k)||[];
        if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);edges.set(k,e);}
    }
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,p.nom+' : arête inversée');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const q=volumes.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : composante orientée vers intérieur');
  }
  for(const suffixe of ['coque','filets-rouges','visiere-fumee','joint-visiere','garniture-col','mecanismes','axes','entrees-air'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(nb<=(niveau===0?5500:900),'budget : '+nb);assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8,'sol y=0 : '+min[1]);assert.ok(Math.abs(max[1]-.296)<1e-8);
  assert.ok(max[0]-min[0]>.285&&max[0]-min[0]<.315);assert.ok(max[2]-min[2]>.245&&max[2]-min[2]<.275);
  assert.ok(max[0]>Math.abs(min[0]),'mentonnière vers +x');return nb;
}

test('enveloppe, taille, autonomie et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const {poste,creer}=charger();
  assert.deepEqual(Array.from(poste.placement.recul),[0,0]);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.157&&poste.placement.pas>=.30);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('maillages fermés, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, valeurs hors domaine, quatre saisons et rigidité',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
    a.creer({graine:'intercale',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
  const h=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),h);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));assert.notEqual(hash(a.creer({niveau:1})),h);
});
test('absence de tableaux mutables partagés entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
