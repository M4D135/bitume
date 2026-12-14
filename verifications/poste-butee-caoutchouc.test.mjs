import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'butee-caoutchouc';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source);
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,46,-17,0xffffffff,20261214,'atelier',''];
const saisons = ['printemps','ete','automne','hiver'];
function charger() {
  const interdit = () => { throw Error('API interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau) {
  assert.equal(pieces.length,2);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,rayon=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-butee-caoutchouc-(gomme|boulon)$/);
    assert.equal(p.groupe,nom);
    assert.equal(p.mat,p.nom.endsWith('gomme')?7.25:1.125);
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map(); let volume=0;
    total+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t;
      const f=cross(sub(b,a),sub(c,a)), area=Math.hypot(...f);
      assert.ok(area>1e-12);
      for(const n of [na,nb,nc]) {
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);
        assert.ok(dot(f,n)/area>1e-8, 'normale extérieure à sa face');
      }
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6)) lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(const v of [a,b,c]) {
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        rayon=Math.max(rayon,Math.hypot(v[0],v[2]));
      }
      for(const [u,v] of [[a,b],[b,c],[c,a]]) {
        const x=JSON.stringify(u),y=JSON.stringify(v),key=x<y?x+'|'+y:y+'|'+x;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);
      }
    }
    for(const e of edges.values()) assert.deepEqual(e,[2,0],'arête fermée et orientée');
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.equal(new Set(pieces.map(p=>p.nom)).size,2);
  assert.ok(lisses>0);
  assert.equal(total,niveau===1?20:144);
  assert.ok(total<=(niveau===1?20:150));
  assert.ok(Math.abs(min[1])<1e-10 && Math.abs(max[1]-.020)<1e-10);
  assert.ok(Math.abs(rayon-.015)<1e-10);
  for(const axe of [0,2]) assert.ok(Math.abs(max[axe]-min[axe]-.030)<1e-10);
  const gomme=pieces.find(p=>p.mat===7.25), boulon=pieces.find(p=>p.mat===1.125);
  assert.ok(gomme.couleur.every(c=>c<.03));
  const pts=gomme.tri.flatMap(t=>t.slice(0,3));
  assert.ok(pts.some(v=>v[1]<.008 && Math.hypot(v[0],v[2])>.0149),'bourrelet inférieur');
  assert.ok(pts.some(v=>v[1]>=.019 && Math.hypot(v[0],v[2])<.010),'dôme resserré');
  assert.ok(boulon.tri.some(t=>t.slice(0,3).some(v=>v[1]===0)),'boulon au sol');
}
test('module autonome, taille et placement',()=>{
  const p=charger(), a=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(a.recul.length===2 && a.recul.every(Number.isFinite) && a.recul[0]<=a.recul[1]);
  assert.ok(a.pas>0 && a.rayon===.015 && a.souplesse===0 && a.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1]) test('cotes, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();
  for(const graine of graines) for(const saison of saisons) verifier(p.creer({graine,niveau,saison}),niveau);
});
test('déterminisme, saisons et vent sans effet sur la pièce mécanique',()=>{
  const p=charger(), q=charger();
  for(const niveau of [0,1]) for(const graine of graines) {
    const o=Object.freeze({niveau,graine}); const attendu=hash(p.creer(o));
    p.creer({niveau:1-niveau,graine:'autre'});
    assert.equal(hash(p.creer(o)),attendu);
    assert.equal(hash(q.creer(o)),attendu);
    for(const saison of saisons) assert.equal(hash(p.creer({...o,saison,vent:1})),attendu);
  }
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));
});
test('options invalides et créations indépendantes',()=>{
  const p=charger(), h=hash(p.creer());
  for(const o of [null,undefined,0,false,'',{}, {graine:NaN},{graine:Infinity},{niveau:NaN},{niveau:'1'}]) assert.equal(hash(p.creer(o)),h);
  const a=p.creer(), b=p.creer();
  a[0].tri[0][0][0]=42; a[0].tri[0][3][0]=42; a[0].couleur[0]=42;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
