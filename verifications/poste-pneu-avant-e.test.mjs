import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='pneu-avant-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  let nb=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-avant-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,7.25);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map();let volume=0;assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12);
      for(let j=0;j<3;j++){
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-9);
        assert.ok(dot(face,t[j+3])>=-area*1e-5,`${p.nom}: normale orientée`);
        const v=t[j],s=JSON.stringify(v),u=JSON.stringify(t[(j+1)%3]),key=s<u?s+'|'+u:u+'|'+s;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=s<u?1:-1;edges.set(key,e);
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      volume+=dot(a,cross(b,c))/6;
    }
    assert.ok(volume>0);for(const [n,s] of edges.values()){assert.equal(n,2);assert.equal(s,0);}
  }
  assert.ok(nb<=(niveau===1?450:2750));assert.equal(nb,niveau===1?440:2648);
  assert.ok(Math.abs(min[1])<.001);assert.ok(Math.abs(max[1]-.62)<.002);
  assert.ok(Math.abs(max[0]-min[0]-.62)<.002);assert.ok(Math.abs(max[2]-min[2]-.34)<1e-9);
}
test('enveloppe, placement et source autonome',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.equal(p.placement.rayon,.31);
});
test('cotes, normales, volumes, budgets et graines',()=>{
  const p=charger();for(const graine of [0,1,677,-17,0xffffffff,'slick',NaN,undefined])for(const niveau of [0,1])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, détails variables et saison neutre',()=>{
  const p=charger();for(const niveau of [0,1]){
    const base=hash(p.creer({graine:677,niveau}));assert.equal(base,hash(p.creer({graine:677,niveau})));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(base,hash(p.creer({graine:677,niveau,saison})));
    if(niveau===0)assert.notEqual(base,hash(p.creer({graine:678,niveau})));
  }
  verifier(p.creer(),0);
});
