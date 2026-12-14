import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='retro-ovale-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,489,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function bornes(p){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}return {min,max};}
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+" != "+b);
function verifier(pieces,niveau){
  assert.ok(pieces.length>=5&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.25,7.25,16].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+": triangle dégénéré");
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+": normale retournée");}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a;const e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);}
    }
    assert.ok(volume>0,p.nom+": volume orienté");for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+": arête fermée");
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?3500:500));
  const get=s=>pieces.find(p=>p.nom==='poste-'+nom+'-'+s);
  const coque=get('coque-chromee'),miroir=get('miroir'),bras=get('bras-laque'),joint=get('joint-optique');
  assert.ok(coque&&miroir&&bras&&joint);assert.equal(coque.mat,1.25);assert.equal(miroir.mat,1.25);assert.equal(bras.mat,16);
  const c=bornes(coque),m=bornes(miroir),j=bornes(joint),b=bornes(bras);
  proche(c.max[2]-c.min[2],.20);proche(c.max[1]-c.min[1],.13);
  assert.ok(c.min[0]<m.min[0]-.0015&&m.min[0]<-.019&&m.min[0]>-.023);
  assert.ok(m.max[2]-m.min[2]>.18&&m.max[2]-m.min[2]<.20);
  assert.ok(j.min[0]>c.min[0]&&j.min[0]<m.min[0]);
  const points=bras.tri.flatMap(t=>t.slice(0,3));
  assert.ok(points.some(v=>Math.abs(v[1]-.003)<1e-8&&Math.abs(v[2])<1e-8));
  assert.ok(points.some(v=>Math.abs(v[1]-.103)<1e-8&&Math.abs(v[2]-.16*Math.sqrt(1-.625**2))<1e-8));
  assert.ok(b.max[1]>.10&&b.max[2]>.12);
  proche(Math.min(...pieces.map(p=>bornes(p).min[1])),0);
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))assert.ok(Math.hypot(v[0],v[2])<=.29);
  return total;
}
test('module autonome et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.recul.length,2);
  assert.ok(poste.placement.pas>0&&poste.placement.rayon>=.28);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau===0?3256:488);
});
test('déterminisme, saisons et vent sans effet sur la carrosserie',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:489,niveau});const ref=hash(a.creer(options));a.creer({graine:0,niveau:1-niveau});
    assert.equal(hash(a.creer(options)),ref);assert.equal(hash(b.creer(options)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:1})),ref);
    assert.notEqual(hash(a.creer({graine:1,niveau})),ref);
  }
  const def=hash(a.creer());for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  for(const niveau of [null,undefined,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),def);
});
test('créations indépendantes et niveau réduit',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));
});
