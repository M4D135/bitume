import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='tribune-bois-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,46,-17,0xffffffff,'bois','',NaN];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,BITUME:{poste:{temoin}}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisse=false;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tribune-bois-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,23,7,1.125,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    let volume=0;const edges=new Map();assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(n,v)/area>0);}
      lisse ||= ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-5);
      volume+=dot(a,cross(b,c))/6;
      for(const v of [a,b,c])for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);
      }
    }
    assert.ok(volume>0,p.nom+' volume positif');
    for(const [count,sens] of edges.values()){assert.equal(count,2,p.nom+' arête fermée');assert.equal(sens,0,p.nom+' arête orientée');}
  }
  assert.ok(lisse);assert.ok(total<=(niveau===1?900:6000));assert.equal(total,niveau===1?896:5216);
  assert.ok(Math.abs(lo[0]+4)<1e-8&&Math.abs(hi[0]-4)<1e-8,'longueur 8 m');assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>=3.3&&hi[1]<3.6);
  assert.ok(lo[2]>=-2.2&&hi[2]<=1.7);assert.ok(pieces.some(p=>p.nom.endsWith('-toile')));
  // Vérification des quatre rangées d'assises, en excluant l'ossature.
  for(let j=0;j<4;j++){
    const y=.32+.38*j+(niveau===1?.39+.075/2:.395+.065/2);
    assert.ok(pieces.filter(p=>p.nom.includes('planche')).some(p=>p.tri.some(t=>t.slice(0,3).some(v=>Math.abs(v[1]-y)<1e-7))),'assise '+j);
  }
}
test('registre autonome, taille et placement',()=>{
  const m=charger(),p=m.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=4&&p.raccord===0&&p.souplesse===0);
  assert.equal(hash(m.creer()),hash(m.creer({})));assert.equal(hash(m.creer({niveau:'1'})),hash(m.creer()));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau,vent:graine===46?1:-1}),niveau);
});
test('déterminisme, saisons sans effet pour une construction, vent borné',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'bois',niveau,vent:.4});const h=hash(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison})),h);
    assert.equal(hash(a.creer({...o,vent:100})),hash(a.creer({...o,vent:1})));assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);
    const premier=a.creer(o),second=a.creer(o);premier[0].tri[0][0][0]=200;premier[0].couleur[0]=200;assert.equal(hash(second),h);
  }
});
