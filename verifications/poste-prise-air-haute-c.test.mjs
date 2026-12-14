import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-air-haute-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'carbone',''];
function charger(){
  const interdit=()=>{throw Error('dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,2);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-prise-air-haute-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,16].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);total++;
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle degenere');
      for(const v of [na,nb,nc])assert.ok(dot(v,n)/aire>1e-8,'normale opposee');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]),sens=u<v?1:-1;
        const cle=u<v?u+'|'+v:v+'|'+u;
        const val=aretes.get(cle)||[0,0];val[0]++;val[1]+=sens;aretes.set(cle,val);
      }
    }
    assert.ok(volume>0,'volume oriente');
    for(const v of aretes.values())assert.deepEqual(v,[2,0],'arete fermee et orientee');
  }
  assert.equal(total,niveau===0?2940:440);assert.ok(total<=(niveau===0?3000:450));
  assert.ok(lisses>0);assert.ok(Math.abs(min[0]+.25)<1e-9);assert.ok(Math.abs(max[0]-.25)<1e-9);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.28&&max[1]<.35);
  assert.ok(max[2]-min[2]>.25&&max[2]-min[2]<.30);
  // Chaque coupe aux deux extremites ne touche pas le centre de l'ouverture.
  const carbone=pieces.find(p=>p.mat===7.125);
  for(const [x,y] of [[.25,.225],[-.25,.056]]){
    const bord=carbone.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0]-x)<1e-9);
    assert.ok(bord.length>=10);
    assert.ok(bord.every(p=>Math.hypot(p[1]-y,p[2])>.045),'ouverture non obturee');
    // Rayon axial : aucune face ne coupe le coeur de la bouche a moins de 5 mm.
    for(const [a,b,c] of carbone.tri){
      const d=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
      if(Math.abs(d)<1e-14)continue;
      const u=((y-a[1])*(c[2]-a[2])+a[2]*(c[1]-a[1]))/d;
      const v=(-(b[1]-a[1])*a[2]-(b[2]-a[2])*(y-a[1]))/d;
      if(u>=0&&v>=0&&u+v<=1)assert.ok(Math.abs(a[0]+u*(b[0]-a[0])+v*(c[0]-a[0])-x)>.005);
    }
  }
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|require|importScripts)\s*\(/);
  assert.deepEqual(Array.from(p.placement.recul),[0,0]);assert.equal(p.placement.pas,.5);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.29);
});
for(const niveau of [0,1])test('maillage, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('determinisme, entre contextes et appels intercalés',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('options invalides, saisons invariantes et tableaux independants',()=>{
  const p=charger(),h=hash(p.creer());for(const o of [null,false,{}, {graine:NaN},{niveau:'1'},{niveau:Infinity}])assert.equal(hash(p.creer(o)),h);
  for(const niveau of [0,1]){
    const attendu=hash(p.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({niveau,saison,vent:.9})),attendu);
    const a=p.creer({niveau}),b=p.creer({niveau});a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(b),attendu);assert.equal(hash(p.creer({niveau})),attendu);
  }
});
