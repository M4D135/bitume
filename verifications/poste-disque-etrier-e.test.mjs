import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='disque-etrier-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('appel interdit');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function ferme(tris){
  // Soudure à 1 nm : la jonction 0/2pi n'est pas identique bit à bit.
  const cle=p=>p.map(x=>Math.round(x*1e9)).join(',');
  const edges=new Map();let volume=0;
  for(const [a,b,c] of tris){
    const k=[cle(a),cle(b),cle(c)];volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){const u=k[i],v=k[(i+1)%3],id=u<v?u+'|'+v:v+'|'+u;const e=edges.get(id)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(id,e);}
  }
  for(const [id,[count,sens]] of edges){assert.equal(count,2,'arête '+id);assert.equal(sens,0,'orientation '+id);}
  assert.ok(volume>0,'volume orienté positif');
}
const grains=[0,46,-17,0xffffffff,'ferro','',NaN,Infinity,null];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
for(const niveau of [0,1])test('géométrie, cotes, normales et budget E : niveau '+niveau,()=>{
  const poste=charger();
  for(const graine of grains){
    const p=poste.creer({graine,niveau});assert.ok(p.length<=14&&p.length>=6);
    assert.equal(compter(p),niveau?348:2248);assert.ok(compter(p)<=(niveau?350:2250));
    const names=new Set();let lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const q of p){
      assert.match(q.nom,/^poste-disque-etrier-e-.+$/);assert.ok(!names.has(q.nom));names.add(q.nom);
      assert.equal(q.groupe,nom);assert.ok([1.125,1.25,7,17].includes(q.mat));
      assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(q.tri.length);
      for(const t of q.tri){
        assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
        const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
        for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)/aire>1e-8,q.nom+' : normale extérieure');}
        if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
        for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      }
    }
    assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.28)<1e-8);
    assert.ok(min[0]>=-.1402&&max[0]<=.158&&min[2]>=-.045&&max[2]<=.045);
    const piste=p.find(q=>q.nom.endsWith('pistes-percees')),usine=p.find(q=>q.nom.endsWith('usinage-creux'));
    const sommets=piste.tri.flatMap(t=>t.slice(0,3));
    assert.ok(Math.abs(Math.max(...sommets.map(v=>v[0]))-Math.min(...sommets.map(v=>v[0]))-.28)<1e-8);
    ferme([...piste.tri,...usine.tri]);
    ferme(p.find(q=>q.nom.endsWith('bol-moyeu')).tri);
    ferme(p.find(q=>q.nom.endsWith('quatre-pistons')).tri);
    ferme(p.find(q=>q.nom.endsWith('durite')).tri);
    if(!niveau){assert.ok(p.some(q=>q.nom.endsWith('tresse')));assert.ok(p.some(q=>q.nom.endsWith('ailettes')));}
  }
});
test('enveloppe autonome, placement, longueur source',()=>{
  const poste=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.157);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|require|XMLHttpRequest|WebSocket|Image)\b/);
});
test('déterminisme, valeurs invalides, saisons et vent inertes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of grains){
    const opt=Object.freeze({niveau,graine}),h=hash(a.creer(opt));a.creer({niveau:1-niveau,graine:99});assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opt,saison,vent:.9})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:'1'})));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const a=charger();for(const niveau of [0,1]){const p=a.creer({niveau}),q=a.creer({niveau}),h=hash(q);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);}
});
