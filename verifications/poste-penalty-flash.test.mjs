import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/penalty-flash.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/penalty-flash.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const materiaux=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['penalty-flash','temoin']);
  return contexte.BITUME.poste['penalty-flash'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-penalty-flash-/);assert.equal(p.groupe,'penalty-flash');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(materiaux.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(n,face)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      const pts=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){
        const u=pts[i],v=pts[(i+1)%3],cle=u<v?u+'|'+v:v+'|'+u,info=aretes.get(cle)||[0,0];
        info[0]++;info[1]+=u<v?1:-1;aretes.set(cle,info);
      }
    }
    assert.ok(volume>0,p.nom+' : volume orienté');
    for(const [compte,sens] of aretes.values()){assert.equal(compte,2,p.nom+' : fermeture');assert.equal(sens,0,p.nom+' : orientation');}
  }
  assert.ok(total<=(niveau===1?100:800));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.02)<1e-9);
  assert.ok(Math.abs(min[2]+.03)<1e-9);assert.ok(Math.abs(max[2]-.03)<1e-9);
  assert.ok(min[0]>=0&&max[0]<=.006);assert.ok(niveau===1||lisses>0);
  return total;
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:.065,souplesse:0,rayon:.032,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|require)\b|Math\s*\.\s*random/);
});
test('volumes fermés, cotes, normales et budgets aux deux LOD',()=>{
  const p=charger();
  for(const niveau of [0,1])for(const tempsMs of [-1,0,110,180,200,350,400,600,1100,1600,NaN,Infinity]){
    const n=verifier(p.creer({niveau,tempsMs}),niveau);assert.equal(n,niveau===1?96:472);
  }
});
test('trois éclairs en 600 ms, puis extinction continue en 1 s',()=>{
  const p=charger();let fronts=0,avant=0;
  for(let t=-1;t<=1600;t++){
    const v=p.intensite(t);assert.ok(Number.isFinite(v)&&v>=0&&v<=1);
    if(v>.5&&avant<=.5)fronts++;
    if(t>600)assert.ok(v<=avant+1e-12);
    avant=v;
  }
  assert.equal(fronts,3);
  for(const t of [0,200,400,600])assert.equal(p.intensite(t),1);
  for(const t of [-1,150,350,1600,2000])assert.equal(p.intensite(t),0);
  assert.equal(p.intensite(1100),.5);
  for(const niveau of [0,1]){
    const allume=p.creer({niveau,tempsMs:0}),eteint=p.creer({niveau,tempsMs:1600});
    const rouge=a=>a.find(x=>x.nom.endsWith('-lentille')).couleur[0];
    assert.ok(rouge(allume)>rouge(eteint)*10);
    const geom=hash(allume.map(x=>x.tri)),ref=allume[1].couleur;
    assert.equal(p.animer(allume,1100),.5);assert.equal(allume[1].couleur,ref);
    assert.equal(hash(allume.map(x=>x.tri)),geom);assert.equal(hash(allume),hash(p.creer({niveau,tempsMs:1100})));
    p.animer(allume,1600);assert.equal(hash(allume),hash(eteint));
  }
});
test('déterminisme, saisons sans effet, options invalides et isolation',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const opts=Object.freeze({niveau,graine:42,tempsMs:1000});const a=p.creer(opts),h=hash(a);
    p.creer({niveau:1-niveau,tempsMs:42});assert.equal(hash(p.creer(opts)),h);assert.equal(hash(q.creer(opts)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...opts,saison})),h);
    a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer(opts)),h);
  }
  for(const o of [null,undefined,{},0,'', {tempsMs:NaN},{tempsMs:Infinity},{niveau:'1'}])assert.equal(hash(p.creer(o)),hash(p.creer()));
});
