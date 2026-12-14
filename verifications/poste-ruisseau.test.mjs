import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ruisseau.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ruisseau.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,108,-17,0xffffffff,20261214,'galets','',...Array.from({length:20},(_,i)=>i+2)];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['ruisseau','temoin']);
  return c.BITUME.poste.ruisseau;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-ruisseau-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'ruisseau');assert.ok([7,17,23,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      const [a,b,c,...ns]=t;assert.equal(t.length,6);
      assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
      const vs=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){const u=vs[i],v=vs[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : arête ouverte');assert.equal(sens,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume extérieur');total+=p.tri.length;
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?700:6800),'budget '+total);
  assert.equal(lo[0],-4);assert.equal(hi[0],4);assert.equal(lo[1],0);
  assert.ok(lo[2]>=-1.5-1e-8&&hi[2]<=1.5+1e-8,JSON.stringify([lo,hi]));
  assert.ok(hi[1]>=.35&&hi[1]<.7);assert.equal(lo[2],-1.5);assert.equal(hi[2],1.5);
  for(const nom of ['lit-berges','eau-mince','galets-0','mousse-0','ecume-0'])assert.ok(noms.has('poste-ruisseau-'+nom));
  return total;
}
function section(pieces,x){
  return pieces.filter(p=>/lit-berges|eau-mince/.test(p.nom)).map(p=>{
    const vs=new Set();for(const t of p.tri)for(const v of t.slice(0,3))if(v[0]===x)vs.add(JSON.stringify(v.slice(1)));
    return [...vs].sort();
  });
}
test('registre autonome, taille et placement',()=>{
  const m=charger(),p=m.placement;assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(p.pas,8);assert.equal(p.raccord,8);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.rayon>=Math.hypot(4,1.5)&&p.souplesse>=0&&p.souplesse<=1);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|require|document|window)\s*\(/);
});
for(const niveau of [0,1])test('cotes, maillage fermé, normales, budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('raccord de 8 m invariant entre graines et extrémités, à chaque LOD',()=>{
  const m=charger();for(const niveau of [0,1]){
    const reference=hash(section(m.creer({graine:108,niveau}),-4));
    for(const graine of graines.slice(0,8)){const p=m.creer({graine,niveau});assert.equal(hash(section(p,-4)),reference);assert.equal(hash(section(p,4)),reference);}
  }
});
test('les deux ressauts descendent, la nappe a 23 mm aux raccords',()=>{
  const m=charger(),p=m.creer({graine:108}),e=p.find(q=>q.nom.endsWith('eau-mince'));
  const h=x=>Math.max(...e.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>v[1]));
  assert.ok(h(-1.85)-h(-1.68)>.09);assert.ok(h(1.35)-h(1.53)>.075);
  const bord=e.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===4).map(v=>v[1]);
  assert.ok(Math.abs(Math.max(...bord)-Math.min(...bord)-.023)<1e-10);
});
test('saisons : mousse seule change de teinte, automne par défaut',()=>{
  const m=charger();for(const niveau of [0,1]){
    const o={graine:108,niveau},p=m.creer(o),saisons=['printemps','ete','automne','hiver'].map(saison=>m.creer({...o,saison}));
    assert.equal(hash(p),hash(saisons[2]));assert.equal(new Set(saisons.map(hash)).size,4);
    for(const s of saisons){assert.equal(hash(s.map(q=>q.tri)),hash(p.map(q=>q.tri)));assert.equal(hash(s.filter(q=>q.mat!==27)),hash(p.filter(q=>q.mat!==27)));}
  }
});
test('déterminisme, diversité, entrées hors domaine et indépendance',()=>{
  const m=charger(),n=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:108,niveau}),p=m.creer(o),h=hash(p);
    assert.notEqual(hash(m.creer({graine:109,niveau})),h);assert.equal(hash(n.creer(o)),h);
    p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(m.creer(o)),h);
    assert.equal(hash(m.creer({graine:NaN,niveau,saison:'inconnue'})),h);
  }
  assert.equal(hash(m.creer(null)),hash(m.creer({})));assert.equal(hash(m.creer({niveau:'1'})),hash(m.creer()));
});
