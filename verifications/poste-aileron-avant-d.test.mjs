import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-avant-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+" != "+b);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'aileron','',...Array.from({length:16},(_,i)=>i*137)];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
  }
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,17,18.125,7.25].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;let volume=0;
    const aretes=new Map();
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of ns){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],'volume ferme, orientation des aretes');
    assert.ok(volume>0);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?4500:700));
  const principal=pieces.find(p=>p.nom.endsWith('-plan-principal')),volet=pieces.find(p=>p.nom.endsWith('-volet'));
  const a=bornes([principal]),b=bornes([volet]),c=bornes(pieces);
  proche(a.max[2]-a.min[2],1.9);proche(b.max[2]-b.min[2],1.9);
  proche(a.max[0]-a.min[0],.30);proche(b.max[0]-b.min[0],.17);
  proche(a.max[1]-a.min[1],.03);proche(a.min[0]-b.max[0],.011);
  proche(c.min[1],0);assert.ok(c.max[1]<.06);assert.ok(c.min[2]>=-.95&&c.max[2]<=.95);
  // La fente est libre de tout triangle, y compris les petites traces.
  for(const p of pieces)for(const t of p.tri)assert.ok(t.slice(0,3).every(v=>v[0]>=a.min[0]-1e-8)||t.slice(0,3).every(v=>v[0]<=b.max[0]+1e-8));
  return total;
}
test('module autonome, placement et taille',()=>{
  const m=charger(),p=m.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.95&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('normales, volumes, cotes, fente et budget N'+niveau,()=>{
  const m=charger();for(const graine of graines)assert.equal(verifier(m.creer({graine,niveau}),niveau),niveau===0?3496:340);
});
test('determinisme, variation des traces, options et saisons inertes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'essai',niveau}),h=hash(a.creer(o));
    assert.notEqual(hash(a.creer({graine:47,niveau})),h);
    assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
});
