import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/position-badge.js', import.meta.url), 'utf8');
const script = new vm.Script(source);
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
const compte = p => p.reduce((n,x)=>n+x.tri.length,0);
function charger() {
  const interdit = () => { throw Error('Dépendance interdite'); };
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,require:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['position-badge','temoin']);
  return c.BITUME.poste['position-badge'];
}
function verifier(pieces,niveau,position) {
  assert.ok(pieces.length >= 2 && pieces.length <= 14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.equal(pieces.filter(p=>p.nom.endsWith('digit-wheel')).length,1);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-position-badge-/); assert.equal(p.groupe,'position-badge');
    assert.ok([1.125,7,7.375,17,18.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(); let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t, n=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...n);
      assert.ok(aire>1e-12);
      for(const v of ns) {proche(Math.hypot(...v),1);assert.ok(dot(v,n)>aire*1e-8);}
      if(ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-5))lisses++;
      for(const v of [a,b,c]) for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      for(const [u,v] of [[a,b],[b,c],[c,a]]) {
        const x=JSON.stringify(u),y=JSON.stringify(v),cle=x<y?x+'|'+y:y+'|'+x;
        const r=aretes.get(cle)||[0,0];r[0]++;r[1]+=x<y?1:-1;aretes.set(cle,r);
      }
    }
    for(const [n,sens] of aretes.values()){assert.equal(n,2);assert.equal(sens,0);}
    assert.ok(volume>0);
  }
  assert.ok(lisses>0);
  proche(min[1],0);proche(max[1],.015);proche(max[2]-min[2],.025);
  assert.ok(max[0]-min[0]<.003);
  assert.ok(compte(pieces)<=(niveau===1?130:1000));
  const fond=pieces.find(p=>p.nom.endsWith('-fond'));
  assert.equal(fond.mat,position<=3?17:7.375);
  if(position<=3) assert.ok(fond.couleur[0]>fond.couleur[1]&&fond.couleur[1]>fond.couleur[2]);
  else assert.ok(fond.couleur.every(v=>v<.05));
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);
  assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.0125);
  assert.deepEqual(Array.from(p.placement.recul),[0,0]);assert.ok(p.placement.pas>=.025);
});
for(const niveau of [0,1])test(`P1 à P20 : volumes, normales, cotes, fond, budget LOD ${niveau}`,()=>{
  const p=charger(), valeurs=new Set();
  for(let position=1;position<=20;position++){
    const pieces=p.creer({position,niveau});verifier(pieces,niveau,position);valeurs.add(hash(pieces));
    if(niveau===1)assert.ok(compte(pieces)<compte(p.creer({position,niveau:0})));
  }
  assert.equal(valeurs.size,20);
});
test('déterminisme, saisons sans effet, options invalides et valeurs bornées',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) for(const position of [1,3,4,8,18,20]){
    const o=Object.freeze({position,niveau,graine:'badge'}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:10,graine:NaN})),h);
    a.creer({position:9,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const x=a.creer(o);x[0].couleur[0]=99;x[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{position:NaN},{position:Infinity},{position:'1'},{position:-4}])assert.equal(hash(a.creer(o)),h);
  assert.equal(hash(a.creer({position:21})),hash(a.creer({position:20})));
  assert.equal(hash(a.creer({rang:9})),hash(a.creer({position:9})));
});
