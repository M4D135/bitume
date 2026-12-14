import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='feu-rectangulaire';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'optique','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const contexte=vm.createContext({BITUME:{poste:{temoin:1}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let nombre=0,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>=5);
  for(const p of pieces){
    assert.match(p.nom,/^poste-feu-rectangulaire-.+/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.ok([1.125,1.25,7.25,16].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map(); let vol=0;
    assert.ok(p.tri.length>0); nombre+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
        if(i<3) v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);
      assert.ok(area>1e-12,p.nom); assert.ok([na,nb,nc].every(n=>dot(n,face)>area*1e-8),p.nom+' normales');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      vol+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]),key=u<v?u+'|'+v:v+'|'+u;
        const e=edges.get(key)||[0,0]; e[0]++; e[1]+=u<v?1:-1; edges.set(key,e);
      }
    }
    for(const e of edges.values())assert.deepEqual(e,[2,0],p.nom+' arête fermée orientée');
    assert.ok(vol>0,p.nom+' volume positif');
  }
  assert.ok(lisses>0); assert.ok(nombre<=(niveau===0?800:120),String(nombre));
  assert.ok(Math.abs(min[1])<1e-9); assert.ok(Math.abs(max[1]-.08)<1e-9);
  assert.ok(Math.abs(max[2]-min[2]-.18)<1e-9); assert.ok(min[0]>=-.03&&max[0]<=.031);
  for(const suffixe of ['boitier-chrome-terni','cerclage','reflecteur-argent','ampoule-jaune'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok([...noms].some(n=>n.includes('lentille')));
  return nombre;
}
test('enveloppe autonome, placement et limite 14 Ko',()=>{
  const p=charger(),q=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(q.recul[0]<=q.recul[1]&&q.pas>=.18&&q.rayon>=.09&&q.souplesse===0&&q.raccord===0);
  const code=source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random|\bimport\b/);
});
for(const niveau of [0,1])test('LOD '+niveau+' : dimensions, normales, volumes, budget',()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('saisons et vent sans effet sur une pièce rigide',()=>{
  const p=charger();for(const niveau of [0,1]){
    const ref=hash(p.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver',null])assert.equal(hash(p.creer({niveau,saison,vent:1})),ref);
  }
});
test('déterminisme, défauts et absence de partage mutable',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const opts=Object.freeze({graine,niveau}),a=p.creer(opts),ref=hash(a);
    p.creer({graine:123,niveau:1-niveau});assert.equal(hash(p.creer(opts)),ref);assert.equal(hash(q.creer(opts)),ref);
    a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(p.creer(opts)),ref);
  }
  for(const o of [null,false,NaN,'x',{}, {graine:Infinity},{niveau:'1'}])assert.equal(hash(p.creer(o)),hash(p.creer()));
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));
});
test('simplification et relief horizontal des lentilles',()=>{
  const p=charger(),a=p.creer(),b=p.creer({niveau:1});
  assert.ok(verifier(b,1)<verifier(a,0));
  const l=a.find(p=>p.nom.endsWith('lentille-gauche'));
  const pts=l.tri.flatMap(t=>t.slice(0,3)).filter(p=>p[0]>.026);
  const lignes=[...new Set(pts.map(p=>p[1]))];assert.equal(lignes.length,22);
  assert.ok(Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0]))>.001);
});
