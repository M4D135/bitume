import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='pneu-avant-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,398,20261214,-17,0xffffffff,'slick',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,7.25);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,d=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...d);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(d,n)/aire>1e-8,'normale extérieure '+p.nom);}
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(let i=0;i<3;i++){
        const x=JSON.stringify(t[i]),y=JSON.stringify(t[(i+1)%3]),key=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(key,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
    assert.ok(volume>0,'volume orienté '+p.nom);
  }
  assert.ok(total<=(niveau===1?900:5500));
  assert.ok(Math.abs(max[0]-min[0]-.62)<.004);
  assert.ok(Math.abs(max[1]-min[1]-.62)<.004);
  assert.ok(Math.abs(max[2]-min[2]-.34)<.003);
  assert.ok(min[1]>=-1e-8&&min[1]<.001,'sol y=0');
  const corps=pieces.find(p=>p.nom.endsWith('-carcasse'));
  assert.ok(corps.tri.flatMap(t=>t.slice(0,3)).every(([x,y])=>Math.hypot(x,y-.31)>=.179),'alésage libre');
  return total;
}
test('module autonome, placement et taille',()=>{
  const p=charger(),q=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(q.raccord,0);assert.equal(q.souplesse,0);
  assert.ok(q.rayon>=.35&&q.pas>0&&q.recul.length===2);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Math\.random|Date|import|require)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, diversité, indépendance et saisons non applicables',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const opt=Object.freeze({graine,niveau}),m=a.creer(opt),h=hash(m);empreintes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opt,saison})),h);
      m[0].tri[0][0][0]=42;m[0].couleur[0]=42;assert.equal(hash(a.creer(opt)),h);
    }
    assert.equal(empreintes.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
  for(const graine of [NaN,Infinity,null,undefined,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
