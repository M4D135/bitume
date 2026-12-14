import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/jante-ailette.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jante-ailette.js'});
const nom='jante-ailette', saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste[nom];
  return {c,poste,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["jante-ailette"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,2);
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-jante-ailette-/);assert.equal(p.groupe,nom);
    assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const aretes=new Map(), sommets=new Map(), voisins=new Map();let volume=0;
    function id(v){const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...nn]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of nn){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(nn.some(n=>Math.hypot(...sub(n,nn[0]))>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=t.slice(0,3).map(id);
      for(let i=0;i<3;i++){
        const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);
        if(!voisins.has(a))voisins.set(a,new Set());if(!voisins.has(b))voisins.set(b,new Set());voisins.get(a).add(b);voisins.get(b).add(a);
      }
    }
    for(const [n,sens] of aretes.values()){assert.equal(n,2,'arête fermée');assert.equal(sens,0,'arête orientée');}
    assert.ok(volume>0,'volume orienté vers extérieur');
    const vus=new Set([0]),pile=[0];while(pile.length)for(const v of voisins.get(pile.pop()))if(!vus.has(v)){vus.add(v);pile.push(v);}
    assert.equal(vus.size,sommets.size,'une seule composante connexe par pièce');
    // Genre 6 : cinq ouvertures du voile + alésage central traversant.
    assert.equal(sommets.size-aretes.size+p.tri.length,p.mat===1.125?-10:2,'topologie de la fonderie ou de l’écrou');
    total+=p.tri.length;
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?400:3200));
  const pts=pieces.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
  const min=[0,1,2].map(i=>Math.min(...pts.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...pts.map(p=>p[i])));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.4)<1e-9);
  assert.ok(Math.abs(min[0]+.2)<1e-9);assert.ok(Math.abs(max[0]-.2)<1e-9);
  assert.ok(pts.every(p=>Math.hypot(p[0],p[1]-.2)<=.2+1e-9));
  assert.ok(min[2]>=-.085&&max[2]<=.09);assert.ok(max[2]-min[2]>.15);
  return total;
}
test('registre isolé, placement rigide et source autonome',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(typeof poste.creer,'function');assert.equal(JSON.stringify(poste.placement),JSON.stringify({recul:[0,0],pas:.45,souplesse:0,rayon:.2,raccord:0}));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b|\bimport\s*\(/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('maillage fermé, cinq ailettes, diamètre, normales et budget : niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'magnésium',NaN,Infinity])verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'jante',niveau}),h=hash(a.creer(o));
    for(const saison of saisons)for(const vent of [0,1])assert.equal(hash(a.creer({...o,saison,vent})),h);
    assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);
    const x=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
test('repli des options invalides et LOD réduit',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [null,false,0,'1',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),h);
  const n=verifier(creer({niveau:0}),0),l=verifier(creer({niveau:1}),1);assert.ok(l<n);console.log('Triangles LOD0 / LOD1 :',n,l);
});
