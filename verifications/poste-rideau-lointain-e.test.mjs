import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='rideau-lointain-e', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,652,-17,0xffffffff,20261214,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin={};
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], plans=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-rideau-lointain-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;const sols=[];
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}if(v[1]===0)sols.push(v[2]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-10);
      for(const nn of [na,nb,nc])assert.ok(dot(nn,n)/aire>0);
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),k=a<b?a+'|'+b:b+'|'+a;const e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);}
    }
    for(const e of aretes.values())assert.ok(e[0]===2&&e[1]===0,'arête fermée orientée');
    assert.ok(volume>0,'volume orienté vers extérieur');
    if(p.mat===26){assert.ok(sols.length>0);plans.push(sols.reduce((s,v)=>s+v,0)/sols.length);}
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?1750:250));assert.equal(min[1],0);
  assert.ok(max[1]>=12.5&&max[1]<=14.001);assert.ok(min[0]>=-15.15&&max[0]<=15.15);assert.ok(max[0]-min[0]>=25);
  assert.equal(plans.length,3);plans.sort((a,b)=>a-b);assert.ok(plans[1]-plans[0]>2.5&&plans[2]-plans[1]>2.5);
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');return total;
}
test('module autonome, placement et limite de taille',()=>{
  const p=charger(), a=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.equal(typeof p.creer,'function');
  assert.ok(a.recul[0]<=80&&a.recul[1]>=80&&a.pas>0&&a.rayon>=15&&a.souplesse>=0&&a.souplesse<=1&&a.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, volumes, trois plans et demi-budget N'+niveau,()=>{
  const p=charger();for(const saison of saisons)for(const graine of graines)verifier(p.creer({graine,niveau,saison,vent:.7}),niveau,saison);
});
test('saisons, déterminisme entre VM, vent et repli',()=>{
  const p=charger(), q=charger();for(const niveau of [0,1]){
    const v=saisons.map(saison=>empreinte(p.creer({niveau,saison})));assert.equal(new Set(v).size,4);
    assert.equal(v[2],empreinte(p.creer({niveau})));assert.notEqual(empreinte(p.creer({niveau,vent:-1})),empreinte(p.creer({niveau,vent:1})));
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}), h=empreinte(p.creer(o));p.creer({graine:'autre'});assert.equal(h,empreinte(p.creer(o)));assert.equal(h,empreinte(q.creer(o)));}
  }
  assert.equal(empreinte(p.creer({graine:NaN,vent:Infinity,niveau:NaN,saison:'inconnue'})),empreinte(p.creer()));
  const a=p.creer(), b=p.creer(), h=empreinte(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(p.creer()),h);
  assert.equal(verifier(p.creer(),0,'automne'),1680);assert.equal(verifier(p.creer({niveau:1}),1,'automne'),240);
});
