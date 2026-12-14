import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-effrite-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'terre','éclat',''];
const saisons=['printemps','ete','automne','hiver'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  math.random=interdit;const temoin={};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  assert.ok(pieces.length<=14&&pieces.length>=7);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,23,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(), pts=new Map();let volume=0;
    function id(v){const k=JSON.stringify(v);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),v=aretes.get(k)||[0,0];v[0]++;v[1]+=a<b?1:-1;aretes.set(k,v);}
    }
    for(const v of aretes.values())assert.ok(v[0]===2&&v[1]===0,p.nom+' : arête ouverte ou inversée');
    assert.ok(volume>0,p.nom+' : volume orienté');
  }
  assert.equal(total,niveau===0?2392:346);assert.ok(total<=(niveau===0?2400:350));assert.ok(lisses>0);
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]<.13);
  assert.equal(min[2],-.32);assert.equal(max[2],.65);
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger();assert.equal(p.placement.raccord,4);assert.equal(p.placement.pas,4);assert.ok(p.placement.rayon>=2&&p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.deepEqual(Array.from(p.placement.recul),[0,0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(/);
  assert.equal(hash(p.creer()),hash(p.creer({graine:46,niveau:0,saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('raccord : profils des abouts identiques entre graines et niveaux',()=>{
  const p=charger();let ref;
  for(const graine of graines)for(const niveau of [0,1]){
    const ps=p.creer({graine,niveau});
    for(const x of [-2,2]){
      const profil=ps.slice(0,2).map(q=>[...new Set(q.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort());
      if(!ref)ref=JSON.stringify(profil);assert.equal(JSON.stringify(profil),ref);
    }
  }
});
test('saisons : les herbes changent, l’enrobé et la terre restent identiques',()=>{
  const p=charger();for(const niveau of [0,1]){
    const ps=saisons.map(saison=>p.creer({graine:1,niveau,saison}));
    const couleurs=ps.map(q=>hash(q.filter(r=>r.mat===27).map(r=>r.couleur)));assert.equal(new Set(couleurs).size,4);
    for(const q of ps){assert.equal(hash(q.filter(r=>r.mat!==27)),hash(ps[0].filter(r=>r.mat!==27)));verifier(q,niveau);}
    assert.equal(hash(p.creer({graine:1,niveau,saison:'inconnue'})),hash(ps[2]));
  }
});
test('déterminisme, diversité des graines et isolation des résultats',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),q=a.creer(o),h=hash(q);hashes.add(h);a.creer({graine:27,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);q[0].tri[0][0][0]=42;q[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(hashes.size,graines.length);
  }
});
