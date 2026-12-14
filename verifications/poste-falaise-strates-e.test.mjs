import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='falaise-strates-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'schiste','',...Array.from({length:24},(_,i)=>i*7919)];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const MathLocal=Object.create(Math);
  Object.defineProperty(MathLocal,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(MathLocal),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const c=JSON.stringify(p);if(!sommets.has(c))sommets.set(c,sommets.size);return sommets.get(c);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const e=aretes.get(cle);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=root(i);if(!comp.has(r))comp.set(r,{origine:tri[0],v:0});
    const c=comp.get(r),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>1e-10,'volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=6);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisse=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite),'NaN/Inf');
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}
          assert.ok(Math.hypot(t[i][0],t[i][2])<=2.35,'rayon annoncé');}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-10,'triangle non dégénéré');
      for(const u of t.slice(3))assert.ok(dot(f,u)/aire>1e-8,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
    }
    volumes(p);
  }
  assert.ok(lisse>0,'interpolation');assert.equal(n,niveau===1?224:1476);
  assert.ok(n<=(niveau===1?225:1500),'demi-budget E');
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8,'longueur 4 m');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-2)<1e-8,'hauteur 2 m, sol');
  assert.ok(max[2]-min[2]<2.65&&max[2]-min[2]>1,'profondeur');
}
test('enveloppe, placement et absence de dépendances',()=>{
  const p=charger(),a=p.placement;
  assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]&&a.pas>=4&&a.rayon===2.35);
  assert.equal(a.souplesse,0);assert.equal(a.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et demi-budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('graine, saisons minérales, vent et options invalides',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines.slice(0,9)){
      const o=Object.freeze({graine,niveau}),a=hash(p.creer(o));h.add(a);
      for(const saison of saisons)assert.equal(hash(p.creer({...o,saison,vent:1})),a,'roche inerte');
      p.creer({graine:79,niveau:1-niveau});assert.equal(hash(p.creer(o)),a);assert.equal(hash(q.creer(o)),a);
    }assert.equal(h.size,9);
  }
  const d=hash(p.creer());for(const o of [null,false,{},NaN,{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(p.creer(o)),d);
});
test('créations indépendantes et données mutables non partagées',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
  }
});
